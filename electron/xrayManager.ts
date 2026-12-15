import { app } from 'electron';
import { ChildProcess, spawn } from 'child_process';
import * as fs from 'fs';
import * as http from 'http';
import * as https from 'https';
import * as net from 'net';
import * as path from 'path';
import * as tls from 'tls';
import { AppSettings, ProfileItem } from './types';
import {
  cleanupTunRoutes,
  getDefaultPhysicalInterface,
  isAdministrator,
  setupTunInterface,
} from './windowsProxy';

function getBinDir(): string {
  if (app && app.isPackaged) {
    return path.join(process.resourcesPath, 'bin');
  }
  return path.join(app ? app.getAppPath() : process.cwd(), 'resources', 'bin');
}

function buildStreamSettings(profile: ProfileItem, settings: AppSettings): Record<string, any> {
  const p = profile.parsed;
  const network = p.net || p.type || 'tcp';
  const rawSec = profile.configType === 'vmess' ? (p.tls || 'none') : (p.tls === 'tls' ? 'tls' : p.security || 'none');
  const security = rawSec === 'tls' || rawSec === 'reality' ? rawSec : 'none';
  const stream: Record<string, any> = { network, security };

  if (security === 'tls') {
    stream.tlsSettings = {
      serverName: p.sni || p.host || profile.address,
      fingerprint: p.fp || 'chrome',
      ...(p.alpn ? { alpn: String(p.alpn).split(',').map((s) => s.trim()).filter(Boolean) } : {}),
      ...(p.pcs ? { pinnedPeerCertSha256: p.pcs } : {}),
      ...(p.vcn ? { verifyPeerCertByName: p.vcn } : {}),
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

export function generateXrayConfig(
  profile: ProfileItem,
  settings: AppSettings,
  overridePorts?: { socks: number; http: number },
  tunPhysAlias?: string
): Record<string, any> {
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

  const proxyOut = buildProxyOutbound(profile, settings);
  if (tunPhysAlias && !overridePorts) {
    proxyOut.streamSettings = proxyOut.streamSettings || {};
    proxyOut.streamSettings.sockopt = { ...(proxyOut.streamSettings.sockopt || {}), interface: tunPhysAlias };
  }

  const directOut: Record<string, any> = tunPhysAlias && !overridePorts
    ? { tag: 'direct', protocol: 'freedom', streamSettings: { sockopt: { interface: tunPhysAlias } } }
    : { tag: 'direct', protocol: 'freedom' };

  const outbounds: Record<string, any>[] = [
    proxyOut,
    directOut,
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

  if (settings.proxyMode === 'tun' && !overridePorts) {
    inbounds.push({
      tag: 'tun-in',
      port: 0,
      protocol: 'tun',
      settings: {
        name: 'MahsaTUN',
        MTU: 1500,
        userLevel: 0,
      },
      sniffing: {
        enabled: true,
        destOverride: settings.fakeDnsEnabled ? ['http', 'tls', 'quic', 'fakedns'] : ['http', 'tls', 'quic'],
      },
    });
  }

  const config: Record<string, any> = {
    log: { loglevel: 'warning' },
    inbounds,
    outbounds,
    routing: {
      domainStrategy: overridePorts ? 'AsIs' : 'IPIfNonMatch',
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

    let phys: Awaited<ReturnType<typeof getDefaultPhysicalInterface>> = null;
    if (settings.proxyMode === 'tun') {
      const admin = await isAdministrator();
      if (!admin) {
        throw new Error('TUN_NEEDS_ADMIN');
      }
      phys = await getDefaultPhysicalInterface();
      this.pushLog(`[MahsaNG] TUN mode physical interface: ${phys?.alias || 'auto'} (gw ${phys?.gateway || '-'})`);
    }

    const cfgDir = path.join(app.getPath('userData'), 'mahsang-data');
    fs.mkdirSync(cfgDir, { recursive: true });
    const cfgPath = path.join(cfgDir, 'running_config.json');
    const config = generateXrayConfig(profile, settings, undefined, phys?.alias);
    fs.writeFileSync(cfgPath, JSON.stringify(config, null, 2), 'utf-8');

    this.pushLog(`[MahsaNG] Starting Xray-core for "${profile.remarks}" (${profile.configType.toUpperCase()}) [${settings.proxyMode.toUpperCase()}]...`);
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
      cleanupTunRoutes().catch(() => {});
      this.onStatusCb?.(false);
    });

    await new Promise((r) => setTimeout(r, 600));
    if (!this.proc) {
      throw new Error('Xray-core failed to start. Check Logs for details.');
    }

    if (settings.proxyMode === 'tun') {
      try {
        await setupTunInterface('MahsaTUN', profile.address, phys);
        this.pushLog('[MahsaNG] MahsaTUN adapter configured (172.19.0.1/30)');
      } catch (err) {
        await this.stop();
        throw err;
      }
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
      await cleanupTunRoutes();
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

      const ok = await new Promise<number>((resolve) => {
        const req = http.request({
          host: '127.0.0.1',
          port: testPort,
          method: 'CONNECT',
          path: 'www.google.com:443',
          timeout: 8000,
        });
        req.on('connect', (res, socket) => {
          if (res.statusCode !== 200) {
            socket?.destroy();
            resolve(-1);
            return;
          }
          const tlsSock = tls.connect(
            { socket, servername: 'www.google.com', ALPNProtocols: ['http/1.1'] },
            () => {
              const start = Date.now();
              tlsSock.write('GET /generate_204 HTTP/1.1\r\nHost: www.google.com\r\nConnection: close\r\n\r\n');
              tlsSock.once('data', (chunk) => {
                const firstLine = chunk.toString('utf-8').split('\r\n')[0];
                const rtt = Date.now() - start;
                tlsSock.destroy();
                resolve(
                  firstLine.includes('204') || firstLine.includes('200') || firstLine.startsWith('HTTP/')
                    ? Math.max(1, rtt)
                    : -1
                );
              });
            }
          );
          tlsSock.setTimeout(8000, () => {
            tlsSock.destroy();
            resolve(-1);
          });
          tlsSock.on('error', () => {
            tlsSock.destroy();
            resolve(-1);
          });
        });
        req.on('error', () => resolve(-1));
        req.on('timeout', () => {
          req.destroy();
          resolve(-1);
        });
        req.end();
      });
      return ok;
    } finally {
      proc.kill('SIGKILL');
      try {
        fs.unlinkSync(cfgPath);
      } catch {
        // ignore
      }
    }
  }

  async testBatchDelays(
    profiles: ProfileItem[],
    settings: AppSettings,
    onResult: (id: string, delay: number) => void
  ): Promise<Record<string, number>> {
    const results: Record<string, number> = {};
    const binDir = getBinDir();
    const xrayExe = path.join(binDir, 'xray.exe');
    const cfgDir = app ? path.join(app.getPath('userData'), 'mahsang-data') : path.join(process.cwd(), 'tmp_data');
    fs.mkdirSync(cfgDir, { recursive: true });

    const chunkSize = 25;
    for (let offset = 0; offset < profiles.length; offset += chunkSize) {
      const chunk = profiles.slice(offset, offset + chunkSize);
      const basePort = 21100 + offset;
      const inbounds: Record<string, any>[] = [];
      const outbounds: Record<string, any>[] = [];
      const rules: Record<string, any>[] = [];
      const customFallbacks: Array<{ p: ProfileItem; port: number }> = [];

      chunk.forEach((p, i) => {
        if (p.configType === 'custom') {
          customFallbacks.push({ p, port: basePort + i });
          return;
        }
        const inTag = `in-${i}`;
        const outTag = `out-${i}`;
        inbounds.push({ tag: inTag, port: basePort + i, listen: '127.0.0.1', protocol: 'http' });
        const ob = buildProxyOutbound(p, settings);
        ob.tag = outTag;
        outbounds.push(ob);
        rules.push({ type: 'field', inboundTag: [inTag], outboundTag: outTag });
      });

      if (inbounds.length > 0) {
        if (settings.fragmentEnabled) {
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
        const cfgPath = path.join(cfgDir, `batch_${basePort}.json`);
        fs.writeFileSync(
          cfgPath,
          JSON.stringify({
            log: { loglevel: 'none' },
            inbounds,
            outbounds,
            routing: { domainStrategy: 'AsIs', rules },
          })
        );

        const proc = spawn(xrayExe, ['run', '-c', cfgPath], {
          cwd: binDir,
          windowsHide: true,
          env: { ...process.env, XRAY_LOCATION_ASSET: binDir },
        });

        try {
          const firstPort = inbounds[0].port;
          const deadline = Date.now() + 3000;
          let listening = false;
          while (Date.now() < deadline && proc.exitCode === null) {
            listening = await new Promise<boolean>((res) => {
              const s = net.connect(firstPort, '127.0.0.1', () => {
                s.destroy();
                res(true);
              });
              s.on('error', () => res(false));
            });
            if (listening) break;
            await new Promise((r) => setTimeout(r, 60));
          }

          if (listening) {
            await Promise.all(
              chunk.map(async (p, i) => {
                if (p.configType === 'custom') return;
                const port = basePort + i;
                const delay = await new Promise<number>((resolve) => {
                  const req = http.request({
                    host: '127.0.0.1',
                    port,
                    method: 'CONNECT',
                    path: 'www.google.com:443',
                    timeout: 8000,
                  });
                  req.on('connect', (res, socket) => {
                    if (res.statusCode !== 200) {
                      socket?.destroy();
                      resolve(-1);
                      return;
                    }
                    const tlsSock = tls.connect(
                      { socket, servername: 'www.google.com', ALPNProtocols: ['http/1.1'] },
                      () => {
                        const start = Date.now();
                        tlsSock.write('GET /generate_204 HTTP/1.1\r\nHost: www.google.com\r\nConnection: close\r\n\r\n');
                        tlsSock.once('data', (d) => {
                          const line = d.toString('utf-8').split('\r\n')[0];
                          const rtt = Date.now() - start;
                          tlsSock.destroy();
                          resolve(
                            line.includes('204') || line.includes('200') || line.startsWith('HTTP/')
                              ? Math.max(1, rtt)
                              : -1
                          );
                        });
                      }
                    );
                    tlsSock.setTimeout(8000, () => {
                      tlsSock.destroy();
                      resolve(-1);
                    });
                    tlsSock.on('error', () => {
                      tlsSock.destroy();
                      resolve(-1);
                    });
                  });
                  req.on('error', () => resolve(-1));
                  req.on('timeout', () => {
                    req.destroy();
                    resolve(-1);
                  });
                  req.end();
                });
                results[p.id] = delay;
                onResult(p.id, delay);
              })
            );
          } else {
            // Batch failed to start (e.g. one malformed config); fall back to individual tests
            for (let i = 0; i < chunk.length; i++) {
              const p = chunk[i];
              if (p.configType !== 'custom') {
                const d = await this.testRealDelay(p, settings, basePort + i);
                results[p.id] = d;
                onResult(p.id, d);
              }
            }
          }
        } finally {
          proc.kill('SIGKILL');
          try {
            fs.unlinkSync(cfgPath);
          } catch {
            // ignore
          }
        }
      }

      for (const item of customFallbacks) {
        const d = await this.testRealDelay(item.p, settings, item.port);
        results[item.p.id] = d;
        onResult(item.p.id, d);
      }
    }

    return results;
  }
}

export const xrayManager = new XrayManager();
