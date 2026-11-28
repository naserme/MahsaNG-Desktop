import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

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
