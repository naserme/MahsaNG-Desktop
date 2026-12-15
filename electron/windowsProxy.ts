import { execFile, spawn } from 'child_process';
import * as dns from 'dns';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);
const dnsLookup = promisify(dns.lookup);

const PROXY_OVERRIDE =
  'localhost;127.*;10.*;172.16.*;172.17.*;172.18.*;172.19.*;172.20.*;172.21.*;172.22.*;172.23.*;172.24.*;172.25.*;172.26.*;172.27.*;172.28.*;172.29.*;172.30.*;172.31.*;192.168.*;<local>';

async function notifyWinInet(): Promise<void> {
  const psScript = `
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class WinInet {
  [DllImport("wininet.dll", SetLastError = true)]
  public static extern bool InternetSetOption(IntPtr hInternet, int dwOption, IntPtr lpBuffer, int dwBufferLength);
}
"@
[WinInet]::InternetSetOption([IntPtr]::Zero, 39, [IntPtr]::Zero, 0) | Out-Null
[WinInet]::InternetSetOption([IntPtr]::Zero, 37, [IntPtr]::Zero, 0) | Out-Null
`;
  try {
    await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psScript], {
      windowsHide: true,
      timeout: 5000,
    });
  } catch {
    // Non-fatal if WinINet refresh fails
  }
}

export async function enableWindowsSystemProxy(httpPort: number): Promise<void> {
  const regKey = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings';
  await execFileAsync('reg.exe', ['add', regKey, '/v', 'ProxyEnable', '/t', 'REG_DWORD', '/d', '1', '/f'], {
    windowsHide: true,
  });
  await execFileAsync(
    'reg.exe',
    ['add', regKey, '/v', 'ProxyServer', '/t', 'REG_SZ', '/d', `127.0.0.1:${httpPort}`, '/f'],
    { windowsHide: true }
  );
  await execFileAsync('reg.exe', ['add', regKey, '/v', 'ProxyOverride', '/t', 'REG_SZ', '/d', PROXY_OVERRIDE, '/f'], {
    windowsHide: true,
  });
  await notifyWinInet();
}

export async function disableWindowsSystemProxy(): Promise<void> {
  const regKey = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings';
  try {
    await execFileAsync('reg.exe', ['add', regKey, '/v', 'ProxyEnable', '/t', 'REG_DWORD', '/d', '0', '/f'], {
      windowsHide: true,
    });
    await notifyWinInet();
  } catch {
    // Ignore on shutdown
  }
}

export async function isAdministrator(): Promise<boolean> {
  try {
    await execFileAsync('net.exe', ['session'], { windowsHide: true, timeout: 3000 });
    return true;
  } catch {
    return false;
  }
}

export function relaunchAsAdmin(appPath: string, isPackaged: boolean): void {
  const exe = process.execPath;
  const args = isPackaged ? '' : ` -ArgumentList '${appPath.replace(/'/g, "''")}'`;
  const cmd = `Start-Process -FilePath '${exe.replace(/'/g, "''")}'${args} -Verb RunAs`;
  spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd], {
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  }).unref();
}

export interface PhysicalInterface {
  alias: string;
  gateway: string;
  ifIndex: number;
}

export async function getDefaultPhysicalInterface(): Promise<PhysicalInterface | null> {
  const ps = `
$r = Get-NetRoute -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue |
  Where-Object { $_.InterfaceAlias -ne 'MahsaTUN' -and $_.NextHop -ne '0.0.0.0' } |
  Sort-Object { $_.RouteMetric + $_.InterfaceMetric } |
  Select-Object -First 1 InterfaceAlias, NextHop, InterfaceIndex
if ($r) { "$($r.InterfaceAlias)|$($r.NextHop)|$($r.InterfaceIndex)" }
`;
  try {
    const { stdout } = await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], {
      windowsHide: true,
      timeout: 5000,
    });
    const line = stdout.trim();
    if (!line) return null;
    const [alias, gateway, idxStr] = line.split('|');
    return { alias, gateway, ifIndex: Number(idxStr) };
  } catch {
    return null;
  }
}

let lastBypassServerIp: string | null = null;

export async function setupTunInterface(
  adapterName: string,
  serverHost: string,
  phys: PhysicalInterface | null
): Promise<void> {
  // Resolve proxy server IP so we can route it directly via physical gateway (avoiding TUN loop)
  let serverIp: string | null = null;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(serverHost)) {
    serverIp = serverHost;
  } else {
    try {
      const res = await dnsLookup(serverHost, { family: 4 });
      serverIp = res.address;
    } catch {
      serverIp = null;
    }
  }

  if (serverIp && phys?.gateway) {
    lastBypassServerIp = serverIp;
    try {
      await execFileAsync('route.exe', ['add', serverIp, 'mask', '255.255.255.255', phys.gateway, 'metric', '5'], {
        windowsHide: true,
      });
    } catch {
      // May already exist
    }
  }

  // Wait up to 4s for MahsaTUN adapter to appear after xray.exe starts
  let tunIfIndex: number | null = null;
  for (let i = 0; i < 20; i++) {
    try {
      const { stdout } = await execFileAsync(
        'powershell.exe',
        [
          '-NoProfile',
          '-NonInteractive',
          '-Command',
          `(Get-NetAdapter -Name '${adapterName}' -ErrorAction SilentlyContinue).ifIndex`,
        ],
        { windowsHide: true, timeout: 3000 }
      );
      const val = Number(stdout.trim());
      if (val > 0) {
        tunIfIndex = val;
        break;
      }
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 200));
  }

  if (!tunIfIndex) {
    throw new Error(`TUN adapter "${adapterName}" did not appear. Ensure MahsaNG is running as Administrator.`);
  }

  await execFileAsync(
    'netsh.exe',
    ['interface', 'ip', 'set', 'address', `name=${adapterName}`, 'static', '172.19.0.1', '255.255.255.252', '172.19.0.2'],
    { windowsHide: true }
  );
  await execFileAsync(
    'netsh.exe',
    ['interface', 'ip', 'set', 'dns', `name=${adapterName}`, 'static', '1.1.1.1', 'register=none'],
    { windowsHide: true }
  );
  // Split-route 0.0.0.0/1 and 128.0.0.0/1 into MahsaTUN so physical default route stays intact
  await execFileAsync('route.exe', ['add', '0.0.0.0', 'mask', '128.0.0.0', '172.19.0.2', 'if', String(tunIfIndex), 'metric', '5'], {
    windowsHide: true,
  });
  await execFileAsync('route.exe', ['add', '128.0.0.0', 'mask', '128.0.0.0', '172.19.0.2', 'if', String(tunIfIndex), 'metric', '5'], {
    windowsHide: true,
  });
}

export async function cleanupTunRoutes(): Promise<void> {
  if (lastBypassServerIp) {
    try {
      await execFileAsync('route.exe', ['delete', lastBypassServerIp], { windowsHide: true });
    } catch {
      // ignore
    }
    lastBypassServerIp = null;
  }
}
