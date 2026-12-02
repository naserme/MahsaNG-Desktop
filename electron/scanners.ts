import * as dgram from 'dgram';
import * as https from 'https';
import * as tls from 'tls';
import * as crypto from 'crypto';
import { DnsScanOptions, DnsScanResult, IpScanOptions, IpScanResult } from './types';

const CLOUDFLARE_CIDRS = [
  '104.16.0.0/13',
  '104.24.0.0/14',
  '172.64.0.0/13',
  '162.159.0.0/16',
  '188.114.96.0/20',
  '198.41.128.0/17',
  '141.101.64.0/18',
  '108.162.192.0/18',
];

const GCORE_CIDRS = ['92.223.80.0/20', '92.38.128.0/18', '5.188.0.0/16', '95.85.0.0/16'];
const FASTLY_CIDRS = ['151.101.0.0/16', '199.232.0.0/16', '146.75.0.0/16'];

export const CURATED_DNS_SERVERS: Array<{ server: string; name: string; type: 'udp' | 'doh' }> = [
  { server: '178.22.122.100', name: 'Shecan Primary (IR)', type: 'udp' },
  { server: '185.51.200.2', name: 'Shecan Secondary (IR)', type: 'udp' },
  { server: '78.157.42.100', name: 'Electro Primary (IR)', type: 'udp' },
  { server: '78.157.42.101', name: 'Electro Secondary (IR)', type: 'udp' },
  { server: '10.202.10.202', name: '403.online Primary (IR)', type: 'udp' },
  { server: '10.202.10.102', name: '403.online Secondary (IR)', type: 'udp' },
  { server: '185.55.226.26', name: 'Begzar Primary (IR)', type: 'udp' },
  { server: '185.55.225.25', name: 'Begzar Secondary (IR)', type: 'udp' },
  { server: '10.202.10.10', name: 'Radar Game Primary (IR)', type: 'udp' },
  { server: '10.202.10.11', name: 'Radar Game Secondary (IR)', type: 'udp' },
  { server: '85.15.1.14', name: 'Shatel DNS 1 (IR)', type: 'udp' },
  { server: '85.15.1.15', name: 'Shatel DNS 2 (IR)', type: 'udp' },
  { server: '1.1.1.1', name: 'Cloudflare 1.1.1.1', type: 'udp' },
  { server: '1.0.0.1', name: 'Cloudflare 1.0.0.1', type: 'udp' },
  { server: '8.8.8.8', name: 'Google 8.8.8.8', type: 'udp' },
  { server: '8.8.4.4', name: 'Google 8.8.4.4', type: 'udp' },
  { server: '9.9.9.9', name: 'Quad9 9.9.9.9', type: 'udp' },
  { server: '149.112.112.112', name: 'Quad9 Secondary', type: 'udp' },
  { server: '94.140.14.14', name: 'AdGuard DNS', type: 'udp' },
  { server: '94.140.15.15', name: 'AdGuard Secondary', type: 'udp' },
  { server: '208.67.222.222', name: 'OpenDNS Primary', type: 'udp' },
  { server: '208.67.220.220', name: 'OpenDNS Secondary', type: 'udp' },
  { server: '76.76.2.0', name: 'Control D', type: 'udp' },
  { server: '77.88.8.8', name: 'Yandex DNS', type: 'udp' },
  { server: '185.228.168.9', name: 'CleanBrowsing', type: 'udp' },
  { server: '4.2.2.1', name: 'Level3 4.2.2.1', type: 'udp' },
  { server: '4.2.2.4', name: 'Level3 4.2.2.4', type: 'udp' },
  { server: '156.154.70.1', name: 'Neustar UltraDNS', type: 'udp' },
  { server: 'https://cloudflare-dns.com/dns-query', name: 'Cloudflare DoH', type: 'doh' },
  { server: 'https://dns.google/resolve', name: 'Google DoH', type: 'doh' },
  { server: 'https://dns.quad9.net:5053/dns-query', name: 'Quad9 DoH', type: 'doh' },
  { server: 'https://dns.adguard-dns.com/dns-query', name: 'AdGuard DoH', type: 'doh' },
  { server: 'https://free.shecan.ir/dns-query', name: 'Shecan DoH', type: 'doh' },
];

function ipToInt(ip: string): number {
  const parts = ip.split('.').map(Number);
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}

function intToIp(n: number): string {
  return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
}

function sampleIpsFromCidrs(cidrs: string[], totalCount: number): string[] {
  const ranges: Array<{ start: number; size: number }> = [];
  for (const raw of cidrs) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    if (!trimmed.includes('/')) {
      if (/^\d+\.\d+\.\d+\.\d+$/.test(trimmed)) {
        ranges.push({ start: ipToInt(trimmed), size: 1 });
      }
      continue;
    }
    const [ipStr, prefixStr] = trimmed.split('/');
    const prefix = Math.min(32, Math.max(8, Number(prefixStr)));
    const base = ipToInt(ipStr);
    const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
    const start = (base & mask) >>> 0;
    const size = Math.max(1, Math.pow(2, 32 - prefix));
    ranges.push({ start, size });
  }

  if (ranges.length === 0) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  let guard = 0;
  while (out.length < totalCount && guard < totalCount * 6) {
    guard++;
    const r = ranges[Math.floor(Math.random() * ranges.length)];
    const offset = r.size <= 2 ? 0 : 1 + Math.floor(Math.random() * (r.size - 2));
    const ip = intToIp((r.start + offset) >>> 0);
    if (!seen.has(ip)) {
      seen.add(ip);
      out.push(ip);
    }
  }
  return out;
}

let ipScanAbort = false;
let dnsScanAbort = false;

export function stopIpScan(): void {
  ipScanAbort = true;
}

export function stopDnsScan(): void {
  dnsScanAbort = true;
}

async function testSingleIp(ip: string, opts: IpScanOptions): Promise<IpScanResult | null> {
  return new Promise((resolve) => {
    const start = Date.now();
    let settled = false;
    const done = (res: IpScanResult | null) => {
      if (settled) return;
      settled = true;
      resolve(res);
    };

    const socket = tls.connect(
      {
        host: ip,
        port: opts.port,
        servername: opts.sni || undefined,
        rejectUnauthorized: false,
        timeout: opts.timeoutMs,
      },
      () => {
        let certStatus: IpScanResult['certStatus'] = 'skipped';
        let certDetail = 'TLS OK';

        if (opts.checkCert) {
          const cert = socket.getPeerCertificate();
          if (!cert || !cert.subject) {
            certStatus = 'failed';
            certDetail = 'No cert';
          } else {
            const issuer = cert.issuer?.O || cert.issuer?.CN || 'Unknown';
            const san = String(cert.subjectaltname || '');
            const cn = String(cert.subject?.CN || '');
            const sni = (opts.sni || '').toLowerCase();
            const matchesSni =
              sni &&
              (cn.toLowerCase() === sni ||
                san.toLowerCase().includes(sni) ||
                (sni.includes('.') && san.toLowerCase().includes(`*.${sni.split('.').slice(1).join('.')}`)));
            certStatus = matchesSni ? 'match' : socket.authorized ? 'valid' : 'valid';
            certDetail = `${issuer}`;
          }
        }

        const hostHeader = opts.sni || ip;
        const pathReq = opts.provider === 'cloudflare' ? '/cdn-cgi/trace' : '/';
        socket.write(`GET ${pathReq} HTTP/1.1\r\nHost: ${hostHeader}\r\nConnection: close\r\n\r\n`);

        let resp = '';
        socket.on('data', (chunk) => {
          resp += chunk.toString('utf-8');
          if (resp.includes('\r\n\r\n') && (opts.provider !== 'cloudflare' || resp.includes('colo='))) {
            const latencyMs = Math.max(1, Date.now() - start);
            const coloMatch = resp.match(/colo=([A-Z0-9]+)/);
            socket.destroy();
            done({
              ip,
              port: opts.port,
              latencyMs,
              certStatus,
              certDetail,
              colo: coloMatch?.[1],
            });
          }
        });

        socket.on('end', () => {
          if (resp.startsWith('HTTP/')) {
            const latencyMs = Math.max(1, Date.now() - start);
            const coloMatch = resp.match(/colo=([A-Z0-9]+)/);
            done({
              ip,
              port: opts.port,
              latencyMs,
              certStatus,
              certDetail,
              colo: coloMatch?.[1],
            });
          } else {
            done(null);
          }
        });
      }
    );

    socket.setTimeout(opts.timeoutMs, () => {
      socket.destroy();
      done(null);
    });
    socket.on('error', () => {
      socket.destroy();
      done(null);
    });
  });
}

export async function runIpScanner(
  opts: IpScanOptions,
  onProgress: (data: { scanned: number; total: number; result?: IpScanResult }) => void
): Promise<IpScanResult[]> {
  ipScanAbort = false;
  let cidrs = CLOUDFLARE_CIDRS;
  if (opts.provider === 'gcore') cidrs = GCORE_CIDRS;
  else if (opts.provider === 'fastly') cidrs = FASTLY_CIDRS;
  else if (opts.provider === 'custom') cidrs = opts.customCidrs.split(/\r?\n|,/).filter(Boolean);

  const candidates = sampleIpsFromCidrs(cidrs, opts.maxScanCount);
  const results: IpScanResult[] = [];
  let idx = 0;
  let scanned = 0;

  const worker = async () => {
    while (!ipScanAbort && idx < candidates.length) {
      const ip = candidates[idx++];
      const res = await testSingleIp(ip, opts);
      scanned++;
      if (res) results.push(res);
      onProgress({ scanned, total: candidates.length, result: res || undefined });
    }
  };

  const poolSize = Math.min(Math.max(1, opts.concurrency), Math.max(1, candidates.length));
  await Promise.all(Array.from({ length: poolSize }, () => worker()));
  return results.sort((a, b) => a.latencyMs - b.latencyMs);
}

function buildDnsQuery(domain: string): Buffer {
  const id = crypto.randomBytes(2);
  const flags = Buffer.from([0x01, 0x00]); // standard query, recursion desired
  const counts = Buffer.from([0x00, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]);
  const labels = domain
    .split('.')
    .filter(Boolean)
    .map((part) => {
      const b = Buffer.from(part, 'ascii');
      return Buffer.concat([Buffer.from([b.length]), b]);
    });
  const qname = Buffer.concat([...labels, Buffer.from([0x00])]);
  const qtypeClass = Buffer.from([0x00, 0x01, 0x00, 0x01]); // A, IN
  return Buffer.concat([id, flags, counts, qname, qtypeClass]);
}

function testUdpDns(server: string, name: string, domain: string, timeoutMs: number): Promise<DnsScanResult> {
  return new Promise((resolve) => {
    const start = Date.now();
    const sock = dgram.createSocket('udp4');
    const pkt = buildDnsQuery(domain);
    let settled = false;

    const finish = (ok: boolean, resolvedIp?: string) => {
      if (settled) return;
      settled = true;
      try {
        sock.close();
      } catch {
        // ignore
      }
      resolve({
        server,
        name,
        type: 'udp',
        latencyMs: ok ? Math.max(1, Date.now() - start) : -1,
        status: ok ? 'ok' : 'fail',
        resolvedIp,
      });
    };

    const timer = setTimeout(() => finish(false), timeoutMs);

    sock.on('message', (msg) => {
      clearTimeout(timer);
      if (msg.length < 12) return finish(false);
      const rcode = msg[3] & 0x0f;
      const ancount = msg.readUInt16BE(6);
      if (rcode === 0 && ancount > 0) {
        // Best-effort extract last 4 bytes if A record
        const ip = `${msg[msg.length - 4]}.${msg[msg.length - 3]}.${msg[msg.length - 2]}.${msg[msg.length - 1]}`;
        finish(true, ip);
      } else {
        finish(rcode === 0);
      }
    });

    sock.on('error', () => {
      clearTimeout(timer);
      finish(false);
    });

    sock.send(pkt, 53, server, (err) => {
      if (err) {
        clearTimeout(timer);
        finish(false);
      }
    });
  });
}

function testDohDns(server: string, name: string, domain: string, timeoutMs: number): Promise<DnsScanResult> {
  return new Promise((resolve) => {
    const start = Date.now();
    const pkt = buildDnsQuery(domain);
    const u = new URL(server);
    const isJsonApi = u.pathname.includes('resolve');
    const targetUrl = isJsonApi ? `${server}?name=${encodeURIComponent(domain)}&type=A` : server;

    const req = https.request(
      targetUrl,
      {
        method: isJsonApi ? 'GET' : 'POST',
        headers: isJsonApi
          ? { Accept: 'application/dns-json' }
          : {
              'Content-Type': 'application/dns-message',
              Accept: 'application/dns-message',
              'Content-Length': pkt.length,
            },
        timeout: timeoutMs,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const ok = res.statusCode === 200;
          resolve({
            server,
            name,
            type: 'doh',
            latencyMs: ok ? Math.max(1, Date.now() - start) : -1,
            status: ok ? 'ok' : 'fail',
          });
        });
      }
    );
    req.on('error', () =>
      resolve({ server, name, type: 'doh', latencyMs: -1, status: 'fail' })
    );
    req.on('timeout', () => {
      req.destroy();
      resolve({ server, name, type: 'doh', latencyMs: -1, status: 'fail' });
    });
    if (!isJsonApi) req.write(pkt);
    req.end();
  });
}

export async function runDnsScanner(
  opts: DnsScanOptions,
  onProgress: (data: { scanned: number; total: number; result: DnsScanResult }) => void
): Promise<DnsScanResult[]> {
  dnsScanAbort = false;
  const custom = opts.customServers
    .split(/\r?\n|,/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => ({
      server: s,
      name: s.startsWith('http') ? 'Custom DoH' : 'Custom UDP',
      type: (s.startsWith('http') ? 'doh' : 'udp') as 'udp' | 'doh',
    }));

  const pool = [...custom, ...CURATED_DNS_SERVERS].filter((item) =>
    opts.mode === 'all' ? true : item.type === opts.mode
  );

  const results: DnsScanResult[] = [];
  let idx = 0;
  let scanned = 0;

  const worker = async () => {
    while (!dnsScanAbort && idx < pool.length) {
      const target = pool[idx++];
      const res =
        target.type === 'doh'
          ? await testDohDns(target.server, target.name, opts.testDomain || 'google.com', opts.timeoutMs)
          : await testUdpDns(target.server, target.name, opts.testDomain || 'google.com', opts.timeoutMs);
      scanned++;
      results.push(res);
      onProgress({ scanned, total: pool.length, result: res });
    }
  };

  const workers = Math.min(Math.max(1, opts.concurrency), Math.max(1, pool.length));
  await Promise.all(Array.from({ length: workers }, () => worker()));
  return results.sort((a, b) => {
    if (a.status === 'ok' && b.status !== 'ok') return -1;
    if (a.status !== 'ok' && b.status === 'ok') return 1;
    return a.latencyMs - b.latencyMs;
  });
}
