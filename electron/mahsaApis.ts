import * as crypto from 'crypto';
import * as https from 'https';
import { parseBatchConfigs } from './uriParser';
import { ProfileItem, TelegramProxyItem } from './types';

function fetchText(url: string, timeoutMs = 12000): Promise<string> {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        headers: { 'User-Agent': 'MahsaNG-Desktop/1.10.0' },
        timeout: timeoutMs,
      },
      (res) => {
        if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          fetchText(res.headers.location, timeoutMs).then(resolve, reject);
          return;
        }
        if (res.statusCode && res.statusCode >= 400) {
          res.resume();
          reject(new Error(`HTTP ${res.statusCode}`));
          return;
        }
        let body = '';
        res.setEncoding('utf-8');
        res.on('data', (chunk) => (body += chunk));
        res.on('end', () => resolve(body));
      }
    );
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Request timed out'));
    });
  });
}

function postJson(url: string, data: Record<string, any>, timeoutMs = 15000): Promise<any> {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(data);
    const u = new URL(url);
    const req = https.request(
      {
        hostname: u.hostname,
        port: u.port || 443,
        path: u.pathname + u.search,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload),
          'User-Agent': 'okhttp/3.12.1',
          'CF-Client-Version': 'a-6.11-2223',
        },
        timeout: timeoutMs,
      },
      (res) => {
        let body = '';
        res.setEncoding('utf-8');
        res.on('data', (c) => (body += c));
        res.on('end', () => {
          try {
            resolve(JSON.parse(body));
          } catch {
            reject(new Error(`Invalid JSON response (${res.statusCode})`));
          }
        });
      }
    );
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('WARP API timed out'));
    });
    req.write(payload);
    req.end();
  });
}

export const MAHSA_ENDPOINTS = {
  mahsaAccounts: 'https://raw.githubusercontent.com/ircfspace/mahsaNGAd/main/mahsa_accounts.txt',
  tgCollector: 'https://raw.githubusercontent.com/yebekhe/TelegramV2rayCollector/main/json/configs.json',
  adsHome: 'https://raw.githubusercontent.com/ircfspace/mahsaNGAd/main/ads_home.txt',
  adsTxt: 'https://raw.githubusercontent.com/ircfspace/mahsaNGAd/main/ads.txt',
  announcementTxt: 'https://raw.githubusercontent.com/GFW-knocker/MahsaNG/master/txt_announcement.txt',
  announcementHtml: 'https://raw.githubusercontent.com/GFW-knocker/MahsaNG/master/web_announcement.html',
};

export async function fetchFreeConfigs(): Promise<{ profiles: ProfileItem[]; sources: string[] }> {
  const results: ProfileItem[] = [];
  const sources: string[] = [];

  // 1. Mahsa accounts
  try {
    const raw = await fetchText(MAHSA_ENDPOINTS.mahsaAccounts);
    const parsed = parseBatchConfigs(raw, 'mahsa-free', 'MahsaNG Free');
    if (parsed.length > 0) {
      results.push(...parsed);
      sources.push(`mahsa_accounts (${parsed.length})`);
    }
  } catch {
    // continue
  }

  // 2. TelegramV2rayCollector JSON
  try {
    const raw = await fetchText(MAHSA_ENDPOINTS.tgCollector);
    const json = JSON.parse(raw);
    const uris: string[] = [];
    if (Array.isArray(json)) {
      for (const item of json) {
        if (typeof item === 'string') uris.push(item);
        else if (item?.config) uris.push(item.config);
        else if (item?.link) uris.push(item.link);
      }
    }
    const parsed = parseBatchConfigs(uris.slice(0, 60).join('\n'), 'mahsa-free', 'MahsaNG Free');
    if (parsed.length > 0) {
      results.push(...parsed);
      sources.push(`TelegramV2rayCollector (${parsed.length})`);
    }
  } catch {
    // continue
  }

  // 3. Live public V2ray config collectors (VLESS + Hysteria2 priority)
  const fallbacks: Array<{ name: string; url: string }> = [
    {
      name: 'MatinGhanbari-VLESS',
      url: 'https://raw.githubusercontent.com/MatinGhanbari/v2ray-configs/main/subscriptions/filtered/subs/vless.txt',
    },
    {
      name: 'barry-far-VLESS',
      url: 'https://raw.githubusercontent.com/barry-far/V2ray-config/main/Splitted-By-Protocol/vless.txt',
    },
    {
      name: 'MatinGhanbari-Hy2',
      url: 'https://raw.githubusercontent.com/MatinGhanbari/v2ray-configs/main/subscriptions/filtered/subs/hysteria2.txt',
    },
  ];
  if (results.length === 0) {
    const seen = new Set<string>();
    for (const fb of fallbacks) {
      try {
        const raw = await fetchText(fb.url);
        const parsed = parseBatchConfigs(raw, 'mahsa-free', 'MahsaNG Free').slice(0, 35);
        const unique = parsed.filter((p) => {
          const k = `${p.configType}:${p.address}:${p.port}`;
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        });
        if (unique.length > 0) {
          results.push(...unique);
          sources.push(`${fb.name} (${unique.length})`);
        }
      } catch {
        // continue
      }
    }
  }

  return { profiles: results, sources };
}

export async function fetchAnnouncements(): Promise<{
  adsHome: string;
  announcementTxt: string;
  announcementHtml: string;
}> {
  const [adsHome, announcementTxt, announcementHtml] = await Promise.all([
    fetchText(MAHSA_ENDPOINTS.adsHome, 6000).catch(() => 'https://t.me/mahsa_net'),
    fetchText(MAHSA_ENDPOINTS.announcementTxt, 6000).catch(() => ''),
    fetchText(MAHSA_ENDPOINTS.announcementHtml, 6000).catch(() => ''),
  ]);
  return {
    adsHome: adsHome.trim() || 'https://t.me/mahsa_net',
    announcementTxt: announcementTxt.trim(),
    announcementHtml: announcementHtml.trim(),
  };
}

export function createYoutubeServerlessProfile(): ProfileItem {
  const customJson = JSON.stringify(
    {
      remarks: 'MahsaNG YouTube Serverless (TLS Frag)',
      inbounds: [
        {
          tag: 'socks-in',
          port: 10808,
          listen: '127.0.0.1',
          protocol: 'socks',
          sniffing: { enabled: true, destOverride: ['http', 'tls', 'quic'] },
          settings: { auth: 'noauth', udp: true },
        },
        {
          tag: 'http-in',
          port: 10809,
          listen: '127.0.0.1',
          protocol: 'http',
          sniffing: { enabled: true, destOverride: ['http', 'tls'] },
        },
      ],
      outbounds: [
        {
          tag: 'proxy',
          protocol: 'freedom',
          settings: {
            fragment: {
              packets: 'tlshello',
              length: '10-20',
              interval: '10-20',
            },
          },
        },
        { tag: 'block', protocol: 'blackhole' },
      ],
      routing: {
        domainStrategy: 'IPIfNonMatch',
        rules: [],
      },
    },
    null,
    2
  );

  return {
    id: crypto.randomUUID(),
    configType: 'custom',
    remarks: 'YouTube Serverless (GFW-knocker)',
    address: 'gfw.youtube.com',
    port: 443,
    subId: 'gfw-knocker',
    subRemarks: 'GFW-knocker',
    delay: null,
    speed: null,
    rawUri: customJson,
    parsed: { sni: 'gfw.youtube.com' },
    customJson,
    createdAt: Date.now(),
  };
}

function generateWireGuardKeyPair(): { privateKey: string; publicKey: string } {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('x25519');
  const privDer = privateKey.export({ format: 'der', type: 'pkcs8' }) as Buffer;
  const pubDer = publicKey.export({ format: 'der', type: 'spki' }) as Buffer;
  const rawPriv = privDer.subarray(privDer.length - 32);
  const rawPub = pubDer.subarray(pubDer.length - 32);
  return {
    privateKey: rawPriv.toString('base64'),
    publicKey: rawPub.toString('base64'),
  };
}

export async function generateWarpProfile(opts: {
  endpoint?: string;
  mtu?: number;
  wnoise?: string;
  wnoisecount?: string;
  wnoisedelay?: string;
  wpayloadsize?: string;
}): Promise<ProfileItem> {
  const { privateKey, publicKey } = generateWireGuardKeyPair();
  const installId = crypto.randomBytes(11).toString('base64url');
  const fcmToken = `${installId}:APA91b${crypto.randomBytes(32).toString('base64url')}`;

  const res = await postJson('https://api.cloudflareclient.com/v0a2158/reg', {
    key: publicKey,
    install_id: installId,
    fcm_token: fcmToken,
    tos: new Date().toISOString(),
    model: 'PC',
    serial_number: installId,
    locale: 'en_US',
  });

  const cfg = res?.config;
  const peer = cfg?.peers?.[0];
  const clientId = cfg?.client_id;
  let reserved = '0,0,0';
  if (clientId) {
    const b = Buffer.from(clientId, 'base64');
    if (b.length >= 3) reserved = `${b[0]},${b[1]},${b[2]}`;
  }

  const v4 = cfg?.interface?.addresses?.v4 || '172.16.0.2';
  const peerPub = peer?.public_key || 'bmXOC+F1FxEMF9dyiK2H5/1SUtzH0JuVo51h2wPfgyo=';
  const ep = opts.endpoint?.trim() || peer?.endpoint?.host || '162.159.192.1:2408';
  const [host, portStr] = ep.split(':');
  const port = Number(portStr || 2408);
  const mtu = opts.mtu || 1280;

  const uri = `wireguard://${encodeURIComponent(privateKey)}@${host}:${port}?address=${encodeURIComponent(
    `${v4}/32`
  )}&publickey=${encodeURIComponent(peerPub)}&mtu=${mtu}&reserved=${encodeURIComponent(reserved)}#MahsaNG-WARP`;

  return {
    id: crypto.randomUUID(),
    configType: 'wireguard',
    remarks: `MahsaNG WARP (${host})`,
    address: host,
    port,
    subId: 'mahsa-warp',
    subRemarks: 'WARP',
    delay: null,
    speed: null,
    rawUri: uri,
    parsed: {
      secretKey: privateKey,
      publickey: peerPub,
      address_cidr: `${v4}/32`,
      mtu,
      reserved,
      wnoise: opts.wnoise || 'quic',
      wnoisecount: opts.wnoisecount || '10-15',
      wnoisedelay: opts.wnoisedelay || '10-20',
      wpayloadsize: opts.wpayloadsize || '1-8',
    },
    createdAt: Date.now(),
  };
}

export async function fetchTelegramProxies(): Promise<TelegramProxyItem[]> {
  const sources = [
    'https://raw.githubusercontent.com/ALIILAPRO/MTProtoProxy/main/mtproto.txt',
    'https://raw.githubusercontent.com/SoliSpirit/mtproto/master/all_proxies.txt',
    'https://raw.githubusercontent.com/tgmtproxy/telegram-mtproto-proxy-list/main/proxies.txt',
  ];

  for (const url of sources) {
    try {
      const raw = await fetchText(url, 8000);
      const proxies: TelegramProxyItem[] = [];
      for (const line of raw.trim().split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        try {
          const u = new URL(trimmed);
          const host = u.searchParams.get('server') || '';
          const port = Number(u.searchParams.get('port') || 443);
          const secret = u.searchParams.get('secret') || '';
          if (host && secret) {
            proxies.push({
              host,
              port,
              secret,
              country: 'MTProto',
              link: `tg://proxy?server=${encodeURIComponent(host)}&port=${port}&secret=${encodeURIComponent(secret)}`,
            });
          }
        } catch {
          // skip invalid line
        }
        if (proxies.length >= 50) break;
      }
      if (proxies.length > 0) return proxies;
    } catch {
      // try next source
    }
  }

  return [];
}

export async function fetchDonorConfigs(donorInput: string): Promise<{
  profiles: ProfileItem[];
  source: string;
  error?: string;
}> {
  const input = donorInput.trim();
  if (!input) return { profiles: [], source: '', error: 'کد یا لینک اهداکننده خالی است' };

  // 1. Direct share URIs or base64 config bundle
  if (/^(vmess|vless|trojan|ss|socks|socks5|wireguard|hysteria2|hy2):\/\//i.test(input) || input.startsWith('{')) {
    const parsed = parseBatchConfigs(input, 'donor-custom', 'Donor');
    return { profiles: parsed, source: 'Direct Input' };
  }

  // 2. Direct URL (Donor subscription / GitHub raw)
  if (/^https?:\/\//i.test(input)) {
    const raw = await fetchText(input, 12000);
    const label = new URL(input).hostname;
    const parsed = parseBatchConfigs(raw, `donor-${label}`, `Donor: ${label}`);
    return { profiles: parsed, source: label };
  }

  // 3. Donor Code lookup (MahsaServer public/API fallback)
  const cleanCode = encodeURIComponent(input);
  const candidateUrls = [
    `https://www.mahsaserver.com/api/donor/${cleanCode}`,
    `https://www.mahsaserver.com/sub/${cleanCode}`,
  ];
  for (const url of candidateUrls) {
    try {
      const raw = await fetchText(url, 8000);
      const parsed = parseBatchConfigs(raw, `donor-${input}`, `Donor: ${input}`);
      if (parsed.length > 0) {
        return { profiles: parsed, source: `Donor ${input}` };
      }
    } catch {
      // continue
    }
  }

  return {
    profiles: [],
    source: input,
    error: 'کد اهداکننده در API عمومی یافت نشد (احراز هویت اختصاصی MahsaServer در سورس اندروید بسته است). می‌توانید لینک سابسکریپشن اهداکننده یا متن کانفیگ‌ها را مستقیماً وارد کنید.',
  };
}
