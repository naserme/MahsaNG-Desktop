import { contextBridge, ipcRenderer } from 'electron';
import type {
  AppSettings,
  DnsScanOptions,
  IpScanOptions,
  ProfileItem,
  SubscriptionItem,
} from './types';

export const api = {
  // Profiles
  listProfiles: (): Promise<ProfileItem[]> => ipcRenderer.invoke('profiles:list'),
  importText: (text: string, subId?: string, subRemarks?: string): Promise<ProfileItem[]> =>
    ipcRenderer.invoke('profiles:importText', text, subId, subRemarks),
  saveProfile: (profile: ProfileItem): Promise<ProfileItem[]> => ipcRenderer.invoke('profiles:save', profile),
  deleteProfile: (id: string): Promise<ProfileItem[]> => ipcRenderer.invoke('profiles:delete', id),
  deleteAllProfiles: (): Promise<ProfileItem[]> => ipcRenderer.invoke('profiles:deleteAll'),
  deleteDuplicates: (): Promise<ProfileItem[]> => ipcRenderer.invoke('profiles:deleteDuplicates'),
  deleteInvalid: (): Promise<ProfileItem[]> => ipcRenderer.invoke('profiles:deleteInvalid'),
  exportAll: (): Promise<string> => ipcRenderer.invoke('profiles:exportAll'),
  testDelay: (id: string): Promise<number> => ipcRenderer.invoke('profiles:testDelay', id),
  testAllDelays: (ids: string[]): Promise<Record<string, number>> => ipcRenderer.invoke('profiles:testAllDelays', ids),
  sortByDelay: (): Promise<ProfileItem[]> => ipcRenderer.invoke('profiles:sortByDelay'),

  // Subscriptions
  listSubscriptions: (): Promise<SubscriptionItem[]> => ipcRenderer.invoke('subs:list'),
  saveSubscription: (sub: SubscriptionItem): Promise<SubscriptionItem[]> => ipcRenderer.invoke('subs:save', sub),
  deleteSubscription: (id: string): Promise<SubscriptionItem[]> => ipcRenderer.invoke('subs:delete', id),
  updateAllSubscriptions: (): Promise<{ updated: number; totalConfigs: number }> => ipcRenderer.invoke('subs:updateAll'),

  // Settings
  getSettings: (): Promise<AppSettings> => ipcRenderer.invoke('settings:get'),
  saveSettings: (patch: Partial<AppSettings>): Promise<AppSettings> => ipcRenderer.invoke('settings:save', patch),

  // VPN / Core
  connect: (profileId: string): Promise<{ ok: boolean; error?: string }> => ipcRenderer.invoke('vpn:connect', profileId),
  disconnect: (): Promise<void> => ipcRenderer.invoke('vpn:disconnect'),
  getVpnStatus: (): Promise<{ connected: boolean }> => ipcRenderer.invoke('vpn:status'),
  isAdmin: (): Promise<boolean> => ipcRenderer.invoke('vpn:isAdmin'),
  relaunchAdmin: (): Promise<void> => ipcRenderer.invoke('vpn:relaunchAdmin'),

  // Logs
  getLogs: (): Promise<string[]> => ipcRenderer.invoke('logs:get'),
  clearLogs: (): Promise<void> => ipcRenderer.invoke('logs:clear'),

  // MahsaNG APIs
  fetchFreeConfigs: (): Promise<{ profiles: ProfileItem[]; sources: string[] }> =>
    ipcRenderer.invoke('mahsa:fetchFreeConfigs'),
  fetchAnnouncements: (): Promise<{ adsHome: string; announcementTxt: string; announcementHtml: string }> =>
    ipcRenderer.invoke('mahsa:fetchAnnouncements'),
  addYoutubeServerless: (): Promise<ProfileItem[]> => ipcRenderer.invoke('mahsa:addYoutubeServerless'),
  generateWarp: (opts: {
    endpoint?: string;
    mtu?: number;
    wnoise?: string;
    wnoisecount?: string;
    wnoisedelay?: string;
    wpayloadsize?: string;
  }): Promise<ProfileItem> => ipcRenderer.invoke('mahsa:generateWarp', opts),
  fetchTelegramProxies: (): Promise<any[]> => ipcRenderer.invoke('mahsa:fetchTelegramProxies'),
  fetchDonorConfigs: (
    donorInput: string
  ): Promise<{ profiles: ProfileItem[]; source: string; error?: string }> =>
    ipcRenderer.invoke('mahsa:fetchDonorConfigs', donorInput),

  // Scanners
  startIpScan: (opts: IpScanOptions): Promise<any[]> => ipcRenderer.invoke('scanner:ipStart', opts),
  stopIpScan: (): Promise<void> => ipcRenderer.invoke('scanner:ipStop'),
  startDnsScan: (opts: DnsScanOptions): Promise<any[]> => ipcRenderer.invoke('scanner:dnsStart', opts),
  stopDnsScan: (): Promise<void> => ipcRenderer.invoke('scanner:dnsStop'),

  // Utils
  readClipboard: (): Promise<string> => ipcRenderer.invoke('clipboard:read'),
  writeClipboard: (text: string): Promise<void> => ipcRenderer.invoke('clipboard:write', text),
  openExternal: (url: string): Promise<void> => ipcRenderer.invoke('shell:openExternal', url),

  // Events
  onLog: (cb: (line: string) => void) => {
    const fn = (_: unknown, line: string) => cb(line);
    ipcRenderer.on('vpn:log', fn);
    return () => ipcRenderer.removeListener('vpn:log', fn);
  },
  onVpnStatus: (cb: (connected: boolean) => void) => {
    const fn = (_: unknown, connected: boolean) => cb(connected);
    ipcRenderer.on('vpn:statusChanged', fn);
    return () => ipcRenderer.removeListener('vpn:statusChanged', fn);
  },
  onIpScanProgress: (cb: (data: any) => void) => {
    const fn = (_: unknown, data: any) => cb(data);
    ipcRenderer.on('scanner:ipProgress', fn);
    return () => ipcRenderer.removeListener('scanner:ipProgress', fn);
  },
  onDnsScanProgress: (cb: (data: any) => void) => {
    const fn = (_: unknown, data: any) => cb(data);
    ipcRenderer.on('scanner:dnsProgress', fn);
    return () => ipcRenderer.removeListener('scanner:dnsProgress', fn);
  },
  onDelayUpdated: (cb: (data: { id: string; delay: number }) => void) => {
    const fn = (_: unknown, data: { id: string; delay: number }) => cb(data);
    ipcRenderer.on('profiles:delayUpdated', fn);
    return () => ipcRenderer.removeListener('profiles:delayUpdated', fn);
  },
};

contextBridge.exposeInMainWorld('mahsaApi', api);
