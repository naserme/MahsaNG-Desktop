export type NavTab =
  | 'home'
  | 'ip_scanner'
  | 'dns_scanner'
  | 'warp'
  | 'tg_proxy'
  | 'subscriptions'
  | 'routing'
  | 'gfw_settings'
  | 'settings'
  | 'logcat'
  | 'about';

export interface ProfileItem {
  id: string;
  configType: 'vmess' | 'vless' | 'trojan' | 'shadowsocks' | 'socks' | 'wireguard' | 'hysteria2' | 'custom';
  remarks: string;
  address: string;
  port: number;
  subId: string;
  subRemarks: string;
  delay: number | null;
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

export interface IpScanResult {
  ip: string;
  port: number;
  latencyMs: number;
  certStatus: 'match' | 'valid' | 'failed' | 'skipped';
  certDetail: string;
  colo?: string;
}

export interface DnsScanResult {
  server: string;
  name: string;
  type: 'udp' | 'doh';
  latencyMs: number;
  status: 'ok' | 'fail';
  resolvedIp?: string;
}

declare global {
  interface Window {
    mahsaApi: {
      listProfiles: () => Promise<ProfileItem[]>;
      importText: (text: string, subId?: string, subRemarks?: string) => Promise<ProfileItem[]>;
      saveProfile: (profile: ProfileItem) => Promise<ProfileItem[]>;
      deleteProfile: (id: string) => Promise<ProfileItem[]>;
      deleteAllProfiles: () => Promise<ProfileItem[]>;
      deleteDuplicates: () => Promise<ProfileItem[]>;
      deleteInvalid: () => Promise<ProfileItem[]>;
      exportAll: () => Promise<string>;
      testDelay: (id: string) => Promise<number>;
      testAllDelays: (ids: string[]) => Promise<Record<string, number>>;
      sortByDelay: () => Promise<ProfileItem[]>;
      listSubscriptions: () => Promise<SubscriptionItem[]>;
      saveSubscription: (sub: SubscriptionItem) => Promise<SubscriptionItem[]>;
      deleteSubscription: (id: string) => Promise<SubscriptionItem[]>;
      updateAllSubscriptions: () => Promise<{ updated: number; totalConfigs: number }>;
      getSettings: () => Promise<AppSettings>;
      saveSettings: (patch: Partial<AppSettings>) => Promise<AppSettings>;
      connect: (profileId: string) => Promise<{ ok: boolean; error?: string }>;
      disconnect: () => Promise<void>;
      getVpnStatus: () => Promise<{ connected: boolean }>;
      isAdmin: () => Promise<boolean>;
      relaunchAdmin: () => Promise<void>;
      getLogs: () => Promise<string[]>;
      clearLogs: () => Promise<void>;
      fetchFreeConfigs: () => Promise<{ profiles: ProfileItem[]; sources: string[] }>;
      fetchAnnouncements: () => Promise<{ adsHome: string; announcementTxt: string; announcementHtml: string }>;
      addYoutubeServerless: () => Promise<ProfileItem[]>;
      generateWarp: (opts: Record<string, any>) => Promise<ProfileItem>;
      fetchTelegramProxies: () => Promise<any[]>;
      fetchDonorConfigs: (
        donorInput: string
      ) => Promise<{ profiles: ProfileItem[]; source: string; error?: string }>;
      startIpScan: (opts: Record<string, any>) => Promise<IpScanResult[]>;
      stopIpScan: () => Promise<void>;
      startDnsScan: (opts: Record<string, any>) => Promise<DnsScanResult[]>;
      stopDnsScan: () => Promise<void>;
      readClipboard: () => Promise<string>;
      writeClipboard: (text: string) => Promise<void>;
      openExternal: (url: string) => Promise<void>;
      onLog: (cb: (line: string) => void) => () => void;
      onVpnStatus: (cb: (connected: boolean) => void) => () => void;
      onIpScanProgress: (cb: (data: any) => void) => () => void;
      onDnsScanProgress: (cb: (data: any) => void) => () => void;
      onDelayUpdated: (cb: (data: { id: string; delay: number }) => void) => () => void;
    };
  }
}
