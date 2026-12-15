import { app } from 'electron';
import { ChildProcess, spawn } from 'child_process';
import * as fs from 'fs';
import * as http from 'http';
import * as https from 'https';
import * as net from 'net';
import * as path from 'path';
import * as tls from 'tls';
import { AppSettings, ProfileItem } from './types';

function getBinDir(): string {
  if (app && app.isPackaged) {
    return path.join(process.resourcesPath, 'bin');
  }
  return path.join(app ? app.getAppPath() : process.cwd(), 'resources', 'bin');
}

function buildStreamSettings(profile: ProfileItem, settings: AppSettings): Record<string, any> {
  const p = profile.parsed;
  const network = p.net || p.type || 'tcp';
  const security = p.tls === 'tls' ? 'tls' : p.security || 'none';
  const stream: Record<string, any> = { network, security };

  if (security === 'tls') {
    stream.tlsSettings = {
      serverName: p.sni || p.host || profile.address,
      allowInsecure: settings.allowInsecure || p.allowInsecure === '1' || p.insecure === '1',
      fingerprint: p.fp || 'chrome',
      ...(p.alpn ? { alpn: String(p.alpn).split(',').map((s) => s.trim()).filter(Boolean) } : {}),
    };
  } else if (security === 'reality') {
    stream.realitySettings = {
      serverName: p.sni || profile.address,
      fingerprint: p.fp || 'chrome',
      publicKey: p.pbk || '',
      shortId: p.sid || '',
      spiderX: p.spx || '',
    };
  }

  if (network === 'ws') {
    stream.wsSettings = {
      path: p.path || '/',
      ...(p.host ? { host: p.host } : {}),
    };
  } else if (network === 'grpc') {
    stream.grpcSettings = {
      serviceName: p.serviceName || p.path || '',
      multiMode: p.mode === 'multi',
    };
  } else if (network === 'httpupgrade') {
    stream.httpupgradeSettings = {
      path: p.path || '/',
      ...(p.host ? { host: p.host } : {}),
    };
  } else if (network === 'xhttp' || network === 'splithttp') {
    stream.xhttpSettings = {
      path: p.path || '/',
      ...(p.host ? { host: p.host } : {}),
      mode: p.mode || 'auto',
    };
  }

  if (settings.fragmentEnabled && security === 'tls') {
    stream.sockopt = { dialerProxy: 'fragment-out' };
  }

  return stream;
}

function buildProxyOutbound(profile: ProfileItem, settings: AppSettings): Record<string, any> {
  const p = profile.parsed;
  const mux = settings.muxEnabled && profile.configType !== 'wireguard' && profile.configType !== 'hysteria2'
    ? { mux: { enabled: true, concurrency: settings.muxConcurrency } }
    : {};

  switch (profile.configType) {
    case 'vmess':
      return {
        tag: 'proxy',
        protocol: 'vmess',
        settings: {
          address: profile.address,
          port: profile.port,
          id: p.id,
          security: p.scy || 'auto',
        },
        streamSettings: buildStreamSettings(profile, settings),
        ...mux,
      };

    case 'vless':
      return {
        tag: 'proxy',
        protocol: 'vless',
        settings: {
          address: profile.address,
          port: profile.port,
          id: p.id,
          encryption: p.encryption || 'none',
          ...(p.flow ? { flow: p.flow } : {}),
        },
        streamSettings: buildStreamSettings(profile, settings),
        ...mux,
      };

    case 'trojan':
      return {
        tag: 'proxy',
        protocol: 'trojan',
        settings: {
          address: profile.address,
          port: profile.port,
          password: p.id || p.password || '',
        },
        streamSettings: buildStreamSettings(profile, settings),
        ...mux,
      };

    case 'shadowsocks':
      return {
        tag: 'proxy',
        protocol: 'shadowsocks',
        settings: {
          address: profile.address,
          port: profile.port,
          method: p.method || 'aes-256-gcm',
          password: p.password || '',
        },
        ...mux,
      };

    case 'socks':
      return {
        tag: 'proxy',
        protocol: 'socks',
        settings: {
          address: profile.address,
          port: profile.port,
          ...(p.user ? { user: p.user, pass: p.pass || '' } : {}),
        },
      };

    case 'wireguard': {
      const addresses = String(p.address_cidr || p.localAddress || '172.16.0.2/32')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      return {
        tag: 'proxy',
        protocol: 'wireguard',
        settings: {
          secretKey: p.secretKey || '',
          address: addresses,
          peers: [
            {
              endpoint: `${profile.address}:${profile.port}`,
              publicKey: p.publickey || p.publicKey || '',
              ...(p.presharedkey ? { preSharedKey: p.presharedkey } : {}),
            },
          ],
          mtu: Number(p.mtu || 1280),
          ...(p.reserved
            ? {
                reserved: String(p.reserved)
                  .split(',')
                  .map((n) => Number(n.trim())),
              }
            : {}),
        },
      };
    }

    case 'hysteria2':
      return {
        tag: 'proxy',
        protocol: 'hysteria',
        settings: {
          address: profile.address,
          port: profile.port,
          version: 2,
        },
        streamSettings: {
          network: 'hysteria',
          security: 'tls',
          tlsSettings: {
            serverName: p.sni || profile.address,
            allowInsecure: settings.allowInsecure || p.insecure === '1',
          },
          hysteriaSettings: {
            version: 2,
            auth: p.auth || '',
          },
          ...(p.obfs === 'salamander' && p['obfs-password']
            ? {
                finalmask: {
                  udp: [{ type: 'salamander', settings: { password: p['obfs-password'] } }],
                },
              }
            : {}),
        },
      };

    default:
      return { tag: 'proxy', protocol: 'freedom' };
  }
}

export function generateXrayConfig(profile: ProfileItem, settings: AppSettings, overridePorts?: { socks: number; http: number }): Record<string, any> {
  if (profile.configType === 'custom' && profile.customJson) {
    try {
      const custom = JSON.parse(profile.customJson);
      if (overridePorts && Array.isArray(custom.inbounds) && custom.inbounds[0]) {
        custom.inbounds[0].port = overridePorts.socks;
      }
      return custom;
    } catch {
      // Fallback
    }
  }

  const socksPort = overridePorts ? overridePorts.socks : settings.socksPort;
  const httpPort = overridePorts ? overridePorts.http : settings.httpPort;
  const listen = settings.allowLan && !overridePorts ? '0.0.0.0' : '127.0.0.1';

  const outbounds: Record<string, any>[] = [
    buildProxyOutbound(profile, settings),
    { tag: 'direct', protocol: 'freedom' },
    { tag: 'block', protocol: 'blackhole' },
  ];

  if (settings.fragmentEnabled && !overridePorts) {
    outbounds.push({
      tag: 'fragment-out',
      protocol: 'freedom',
      settings: {
        fragment: {
          packets: settings.fragmentPackets || 'tlshello',
          length: settings.fragmentLength || '10-20',
          interval: settings.fragmentInterval || '10-20',
        },
      },
    });
  }

  const rules: Record<string, any>[] = [];

  if (!overridePorts) {
    if (settings.adsBlockEnabled) {
      rules.push({ type: 'field', outboundTag: 'block', domain: ['geosite:category-ads-all'] });
    }
    if (settings.bypassLanEnabled) {
      rules.push({ type: 'field', outboundTag: 'direct', ip: ['geoip:private'] });
      rules.push({ type: 'field', outboundTag: 'direct', domain: ['geosite:private'] });
    }
    if (settings.routingMode === 'bypass_iran' || settings.bypassIranEnabled) {
      rules.push({ type: 'field', outboundTag: 'direct', domain: ['domain:ir', 'geosite:category-ir'] });
      rules.push({ type: 'field', outboundTag: 'direct', ip: ['geoip:ir'] });
    } else if (settings.routingMode === 'direct') {
      rules.push({ type: 'field', outboundTag: 'direct', port: '0-65535' });
    }

    const parseLines = (s: string) =>
      s
        .split(/\r?\n|,/)
        .map((x) => x.trim())
        .filter(Boolean);
    const customBlock = parseLines(settings.customBlockRules);
    if (customBlock.length) rules.unshift({ type: 'field', outboundTag: 'block', domain: customBlock });
    const customDirect = parseLines(settings.customDirectRules);
    if (customDirect.length) rules.unshift({ type: 'field', outboundTag: 'direct', domain: customDirect });
    const customProxy = parseLines(settings.customProxyRules);
    if (customProxy.length) rules.unshift({ type: 'field', outboundTag: 'proxy', domain: customProxy });
  }

  const inbounds: Record<string, any>[] = [
    {
      tag: 'socks-in',
      port: socksPort,
      listen,
      protocol: 'socks',
      sniffing: {
        enabled: settings.sniffingEnabled,
        destOverride: settings.fakeDnsEnabled ? ['http', 'tls', 'quic', 'fakedns'] : ['http', 'tls', 'quic'],
      },
      settings: { auth: 'noauth', udp: true },
    },
  ];

  if (httpPort > 0 && !overridePorts) {
    inbounds.push({
      tag: 'http-in',
      port: httpPort,
      listen,
      protocol: 'http',
      sniffing: {
        enabled: settings.sniffingEnabled,
        destOverride: ['http', 'tls'],
      },
    });
  }

  const config: Record<string, any> = {
    log: { loglevel: 'warning' },
    inbounds,
    outbounds,
    routing: {
      domainStrategy: 'IPIfNonMatch',
      rules,
    },
  };

  if (settings.fakeDnsEnabled && !overridePorts) {
    config.fakedns = [{ ipPool: '198.18.0.0/15', poolSize: 65535 }];
    config.dns = {
      servers: ['fakedns', settings.remoteDns || 'https://1.1.1.1/dns-query'],
    };
  }

  return config;
}

class XrayManager {
  private proc: ChildProcess | null = null;
  private logs: string[] = [];
  private onLogCb: ((line: string) => void) | null = null;
  private onStatusCb: ((connected: boolean) => void) | null = null;

  setCallbacks(onLog: (line: string) => void, onStatus: (connected: boolean) => void): void {
    this.onLogCb = onLog;
    this.onStatusCb = onStatus;
  }

  getLogs(): string[] {
    return this.logs;
  }

  clearLogs(): void {
    this.logs = [];
  }

  isRunning(): boolean {
    return this.proc !== null && !this.proc.killed;
  }

  private pushLog(text: string): void {
    const lines = text.split(/\r?\n/).filter(Boolean);
    for (const line of lines) {
      this.logs.push(line);
      if (this.logs.length > 600) this.logs.shift();
      this.onLogCb?.(line);
    }
  }

  async start(profile: ProfileItem, settings: AppSettings): Promise<void> {
    await this.stop();
    const binDir = getBinDir();
    const xrayExe = path.join(binDir, 'xray.exe');
    if (!fs.existsSync(xrayExe)) {
      throw new Error(`xray.exe not found at ${xrayExe}`);
    }

    const cfgDir = path.join(app.getPath('userData'), 'mahsang-data');
    fs.mkdirSync(cfgDir, { recursive: true });
    const cfgPath = path.join(cfgDir, 'running_config.json');
    const config = generateXrayConfig(profile, settings);
    fs.writeFileSync(cfgPath, JSON.stringify(config, null, 2), 'utf-8');

    this.pushLog(`[MahsaNG] Starting Xray-core for "${profile.remarks}" (${profile.configType.toUpperCase()})...`);
    this.proc = spawn(xrayExe, ['run', '-c', cfgPath], {
      cwd: binDir,
      windowsHide: true,
      env: { ...process.env, XRAY_LOCATION_ASSET: binDir },
    });

    this.proc.stdout?.on('data', (d) => this.pushLog(d.toString()));
    this.proc.stderr?.on('data', (d) => this.pushLog(d.toString()));
    this.proc.on('exit', (code) => {
      this.pushLog(`[MahsaNG] Xray-core exited with code ${code}`);
      this.proc = null;
      this.onStatusCb?.(false);
    });

    await new Promise((r) => setTimeout(r, 600));
    if (!this.proc) {
      throw new Error('Xray-core failed to start. Check Logs for details.');
    }
    this.onStatusCb?.(true);
  }

  async stop(): Promise<void> {
    if (this.proc) {
      const p = this.proc;
      this.proc = null;
      p.kill('SIGTERM');
      await new Promise((r) => setTimeout(r, 250));
      if (!p.killed) p.kill('SIGKILL');
      this.onStatusCb?.(false);
    }
  }

  async testRealDelay(profile: ProfileItem, settings: AppSettings, testPort: number): Promise<number> {
    const binDir = getBinDir();
    const xrayExe = path.join(binDir, 'xray.exe');
    const cfgDir = app ? path.join(app.getPath('userData'), 'mahsang-data') : path.join(process.cwd(), 'tmp_data');
    fs.mkdirSync(cfgDir, { recursive: true });
    const cfgPath = path.join(cfgDir, `test_${testPort}.json`);

    // Use HTTP inbound on testPort so Node's http.request can tunnel CONNECT cleanly without extra SOCKS deps
    const config = generateXrayConfig(profile, settings, { socks: testPort + 500, http: testPort });
    config.inbounds = [
      {
        tag: 'http-test',
        port: testPort,
        listen: '127.0.0.1',
        protocol: 'http',
      },
    ];
    fs.writeFileSync(cfgPath, JSON.stringify(config, null, 2), 'utf-8');

    const proc = spawn(xrayExe, ['run', '-c', cfgPath], {
      cwd: binDir,
      windowsHide: true,
      env: { ...process.env, XRAY_LOCATION_ASSET: binDir },
    });

    try {
      // Wait up to 2.5s for xray.exe HTTP inbound to listen
      const deadline = Date.now() + 2500;
      let listening = false;
      while (Date.now() < deadline && proc.exitCode === null) {
        listening = await new Promise<boolean>((res) => {
          const s = net.connect(testPort, '127.0.0.1', () => {
            s.destroy();
            res(true);
          });
          s.on('error', () => res(false));
        });
        if (listening) break;
        await new Promise((r) => setTimeout(r, 80));
      }
      if (!listening) return -1;

      const start = Date.now();
      const ok = await new Promise<boolean>((resolve) => {
        const req = http.request({
          host: '127.0.0.1',
          port: testPort,
          method: 'CONNECT',
          path: 'www.google.com:443',
          timeout: 5000,
        });
        req.on('connect', (res, socket) => {
          if (res.statusCode !== 200) {
            socket?.destroy();
            resolve(false);
            return;
          }
          const tlsSock = tls.connect({ socket, servername: 'www.google.com' }, () => {
            tlsSock.write('GET /generate_204 HTTP/1.1\r\nHost: www.google.com\r\nConnection: close\r\n\r\n');
          });
          tlsSock.setTimeout(5000, () => {
            tlsSock.destroy();
            resolve(false);
          });
          tlsSock.once('data', (chunk) => {
            const firstLine = chunk.toString('utf-8').split('\r\n')[0];
            tlsSock.destroy();
            resolve(firstLine.includes('204') || firstLine.includes('200') || firstLine.startsWith('HTTP/'));
          });
          tlsSock.on('error', () => {
            tlsSock.destroy();
            resolve(false);
          });
        });
        req.on('error', () => resolve(false));
        req.on('timeout', () => {
          req.destroy();
          resolve(false);
        });
        req.end();
      });
      return ok ? Math.max(1, Date.now() - start) : -1;
    } finally {
      proc.kill('SIGKILL');
      try {
        fs.unlinkSync(cfgPath);
      } catch {
        // ignore
      }
    }
  }
}

export const xrayManager = new XrayManager();
