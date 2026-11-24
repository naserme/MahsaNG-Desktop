import * as crypto from 'crypto';
import { ConfigType, ProfileItem } from './types';

function uid(): string {
  return crypto.randomUUID();
}

function tryBase64Decode(input: string): string {
  try {
    const clean = input.trim().replace(/-/g, '+').replace(/_/g, '/');
    const pad = clean.length % 4 === 0 ? clean : clean + '='.repeat(4 - (clean.length % 4));
    return Buffer.from(pad, 'base64').toString('utf-8');
  } catch {
    return input;
  }
}

export function parseShareUri(raw: string, subId = '', subRemarks = ''): ProfileItem | null {
  const line = raw.trim();
  if (!line) return null;

  try {
    if (line.startsWith('{')) {
      const json = JSON.parse(line);
      const out0 = Array.isArray(json.outbounds) ? json.outbounds[0] : {};
      const remarks = json.remarks || out0?.tag || 'Custom Xray Config';
      const addr = out0?.settings?.vnext?.[0]?.address || out0?.settings?.servers?.[0]?.address || out0?.settings?.address || 'custom';
      const port = Number(out0?.settings?.vnext?.[0]?.port || out0?.settings?.servers?.[0]?.port || out0?.settings?.port || 443);
      return {
        id: uid(),
        configType: 'custom',
        remarks,
        address: addr,
        port,
        subId,
        subRemarks,
        delay: null,
        speed: null,
        rawUri: line,
        parsed: { json },
        customJson: line,
        createdAt: Date.now(),
      };
    }

    if (line.startsWith('vmess://')) {
      const payload = tryBase64Decode(line.slice('vmess://'.length));
      const data = JSON.parse(payload);
      return {
        id: uid(),
        configType: 'vmess',
        remarks: data.ps || `${data.add}:${data.port}`,
        address: data.add || '',
        port: Number(data.port || 443),
        subId,
        subRemarks,
        delay: null,
        speed: null,
        rawUri: line,
        parsed: data,
        createdAt: Date.now(),
      };
    }

    if (line.startsWith('vless://') || line.startsWith('trojan://')) {
      const configType: ConfigType = line.startsWith('vless://') ? 'vless' : 'trojan';
      const url = new URL(line);
      const params = Object.fromEntries(url.searchParams.entries());
      const remarks = decodeURIComponent(url.hash.replace(/^#/, '')) || `${url.hostname}:${url.port}`;
      return {
        id: uid(),
        configType,
        remarks,
        address: url.hostname,
        port: Number(url.port || 443),
        subId,
        subRemarks,
        delay: null,
        speed: null,
        rawUri: line,
        parsed: {
          id: decodeURIComponent(url.username),
          address: url.hostname,
          port: Number(url.port || 443),
          ...params,
        },
        createdAt: Date.now(),
      };
    }

    if (line.startsWith('ss://')) {
      const hashIdx = line.indexOf('#');
      const remarks = hashIdx !== -1 ? decodeURIComponent(line.slice(hashIdx + 1)) : 'Shadowsocks';
      let body = (hashIdx !== -1 ? line.slice(5, hashIdx) : line.slice(5)).trim();
      let method = 'aes-256-gcm';
      let password = '';
      let host = '';
      let port = 8388;

      if (body.includes('@')) {
        const [userPart, hostPart] = body.split('@');
        const decodedUser = userPart.includes(':') ? userPart : tryBase64Decode(userPart);
        const colonIdx = decodedUser.indexOf(':');
        method = decodedUser.slice(0, colonIdx);
        password = decodedUser.slice(colonIdx + 1);
        const hostClean = hostPart.split('?')[0];
        const lastColon = hostClean.lastIndexOf(':');
        host = hostClean.slice(0, lastColon).replace(/^\[|\]$/g, '');
        port = Number(hostClean.slice(lastColon + 1));
      } else {
        const decoded = tryBase64Decode(body.split('?')[0]);
        const atIdx = decoded.lastIndexOf('@');
        const userPart = decoded.slice(0, atIdx);
        const hostPart = decoded.slice(atIdx + 1);
        const colonIdx = userPart.indexOf(':');
        method = userPart.slice(0, colonIdx);
        password = userPart.slice(colonIdx + 1);
        const lastColon = hostPart.lastIndexOf(':');
        host = hostPart.slice(0, lastColon).replace(/^\[|\]$/g, '');
        port = Number(hostPart.slice(lastColon + 1));
      }

      if (!host) return null;
      return {
        id: uid(),
        configType: 'shadowsocks',
        remarks: remarks || `${host}:${port}`,
        address: host,
        port,
        subId,
        subRemarks,
        delay: null,
        speed: null,
        rawUri: line,
        parsed: { method, password, address: host, port },
        createdAt: Date.now(),
      };
    }

    if (line.startsWith('socks://') || line.startsWith('socks5://')) {
      const normalized = line.replace(/^socks5:\/\//, 'socks://');
      const url = new URL(normalized);
      let user = decodeURIComponent(url.username);
      let pass = decodeURIComponent(url.password);
      if (user && !pass) {
        const decoded = tryBase64Decode(user);
        if (decoded.includes(':')) {
          [user, pass] = decoded.split(':');
        }
      }
      const remarks = decodeURIComponent(url.hash.replace(/^#/, '')) || `${url.hostname}:${url.port}`;
      return {
        id: uid(),
        configType: 'socks',
        remarks,
        address: url.hostname,
        port: Number(url.port || 1080),
        subId,
        subRemarks,
        delay: null,
        speed: null,
        rawUri: line,
        parsed: { user, pass, address: url.hostname, port: Number(url.port || 1080) },
        createdAt: Date.now(),
      };
    }

    if (line.startsWith('wireguard://')) {
      const url = new URL(line);
      const params = Object.fromEntries(url.searchParams.entries());
      const remarks = decodeURIComponent(url.hash.replace(/^#/, '')) || `WG ${url.hostname}`;
      return {
        id: uid(),
        configType: 'wireguard',
        remarks,
        address: url.hostname,
        port: Number(url.port || 2408),
        subId,
        subRemarks,
        delay: null,
        speed: null,
        rawUri: line,
        parsed: {
          secretKey: decodeURIComponent(url.username),
          address: url.hostname,
          port: Number(url.port || 2408),
          ...params,
        },
        createdAt: Date.now(),
      };
    }

    if (line.startsWith('hysteria2://') || line.startsWith('hy2://')) {
      const normalized = line.replace(/^hy2:\/\//, 'hysteria2://');
      const url = new URL(normalized);
      const params = Object.fromEntries(url.searchParams.entries());
      const remarks = decodeURIComponent(url.hash.replace(/^#/, '')) || `Hy2 ${url.hostname}`;
      return {
        id: uid(),
        configType: 'hysteria2',
        remarks,
        address: url.hostname,
        port: Number(url.port || 443),
        subId,
        subRemarks,
        delay: null,
        speed: null,
        rawUri: line,
        parsed: {
          auth: decodeURIComponent(url.username),
          address: url.hostname,
          port: Number(url.port || 443),
          ...params,
        },
        createdAt: Date.now(),
      };
    }
  } catch {
    return null;
  }

  return null;
}

export function parseBatchConfigs(rawText: string, subId = '', subRemarks = ''): ProfileItem[] {
  let content = rawText.trim();
  if (!content) return [];

  // Auto-decode base64 subscription content if no scheme markers are present
  if (!/^(vmess|vless|trojan|ss|socks|socks5|wireguard|hysteria2|hy2):\/\//m.test(content) && !content.startsWith('{')) {
    const decoded = tryBase64Decode(content);
    if (/^(vmess|vless|trojan|ss|socks|socks5|wireguard|hysteria2|hy2):\/\//m.test(decoded)) {
      content = decoded;
    }
  }

  if (content.startsWith('{')) {
    const single = parseShareUri(content, subId, subRemarks);
    return single ? [single] : [];
  }

  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const items: ProfileItem[] = [];
  for (const line of lines) {
    const parsed = parseShareUri(line, subId, subRemarks);
    if (parsed) items.push(parsed);
  }
  return items;
}
