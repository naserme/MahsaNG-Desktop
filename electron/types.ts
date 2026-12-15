export type ConfigType =
  | 'vmess'
  | 'vless'
  | 'trojan'
  | 'shadowsocks'
  | 'socks'
  | 'wireguard'
  | 'hysteria2'
  | 'custom';

export interface ProfileItem {
  id: string;
  configType: ConfigType;
  remarks: string;
  address: string;
  port: number;
  subId: string;
  subRemarks: string;
  delay: number | null; // ms, -1 = timeout/error, null = untested
  speed: string | null;
  rawUri: string;
  parsed: Record<string, any>;
  customJson?: string;
  createdAt: number;
}

export interface SubscriptionItem {
  id: string;
  remarks: string;
  url: string;
  enabled: boolean;
  lastUpdated: number | null;
  count: number;
}

export interface AppSettings {
  theme: 'dark' | 'light';
  language: 'fa' | 'en';
  proxyMode: 'system' | 'manual' | 'tun';
  socksPort: number;
  httpPort: number;
  allowLan: boolean;
  sniffingEnabled: boolean;
  muxEnabled: boolean;
  muxConcurrency: number;
  fragmentEnabled: boolean;
  fragmentPackets: string;
  fragmentLength: string;
  fragmentInterval: string;
  fakeDnsEnabled: boolean;
  adsBlockEnabled: boolean;
  maliciousBlockEnabled: boolean;
  bypassIranEnabled: boolean;
  bypassLanEnabled: boolean;
  routingMode: 'bypass_iran' | 'global' | 'direct';
  remoteDns: string;
  directDns: string;
  isp: string;
  allowInsecure: boolean;
  selectedProfileId: string | null;
  activeSubFilter: string;
  customDirectRules: string;
  customBlockRules: string;
  customProxyRules: string;
}

export interface IpScanOptions {
  provider: 'cloudflare' | 'gcore' | 'fastly' | 'custom';
  customCidrs: string;
  port: number;
  sni: string;
  checkCert: boolean;
  concurrency: number;
  maxScanCount: number;
  timeoutMs: number;
}

export interface IpScanResult {
  ip: string;
  port: number;
  latencyMs: number;
  certStatus: 'match' | 'valid' | 'failed' | 'skipped';
  certDetail: string;
  colo?: string;
}

export interface DnsScanOptions {
  testDomain: string;
  mode: 'udp' | 'doh' | 'all';
  customServers: string;
  concurrency: number;
  timeoutMs: number;
}

export interface DnsScanResult {
  server: string;
  name: string;
  type: 'udp' | 'doh';
  latencyMs: number;
  status: 'ok' | 'fail';
  resolvedIp?: string;
}

export interface TelegramProxyItem {
  host: string;
  port: number;
  secret: string;
  country: string;
  ping?: number;
  link: string;
}
