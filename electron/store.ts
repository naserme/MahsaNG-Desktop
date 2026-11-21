import { app } from 'electron';
import * as fs from 'fs';
import * as path from 'path';
import { AppSettings, ProfileItem, SubscriptionItem } from './types';

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  language: 'fa',
  proxyMode: 'system',
  socksPort: 10808,
  httpPort: 10809,
  allowLan: false,
  sniffingEnabled: true,
  muxEnabled: false,
  muxConcurrency: 8,
  fragmentEnabled: false,
  fragmentPackets: 'tlshello',
  fragmentLength: '10-20',
  fragmentInterval: '10-20',
  fakeDnsEnabled: false,
  adsBlockEnabled: true,
  maliciousBlockEnabled: true,
  bypassIranEnabled: true,
  bypassLanEnabled: true,
  routingMode: 'bypass_iran',
  remoteDns: 'https://1.1.1.1/dns-query',
  directDns: '1.1.1.1',
  isp: 'any',
  allowInsecure: false,
  selectedProfileId: null,
  activeSubFilter: 'all',
  customDirectRules: '',
  customBlockRules: '',
  customProxyRules: '',
};

class Store {
  private dataDir: string;
  private profilesPath: string;
  private subsPath: string;
  private settingsPath: string;

  constructor() {
    this.dataDir = path.join(app.getPath('userData'), 'mahsang-data');
    fs.mkdirSync(this.dataDir, { recursive: true });
    this.profilesPath = path.join(this.dataDir, 'profiles.json');
    this.subsPath = path.join(this.dataDir, 'subscriptions.json');
    this.settingsPath = path.join(this.dataDir, 'settings.json');
  }

  private readJson<T>(filePath: string, fallback: T): T {
    try {
      if (!fs.existsSync(filePath)) return fallback;
      const raw = fs.readFileSync(filePath, 'utf-8');
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }

  private writeJson(filePath: string, data: unknown): void {
    const tmp = `${filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(tmp, filePath);
  }

  getProfiles(): ProfileItem[] {
    return this.readJson<ProfileItem[]>(this.profilesPath, []);
  }

  saveProfiles(profiles: ProfileItem[]): void {
    this.writeJson(this.profilesPath, profiles);
  }

  getSubscriptions(): SubscriptionItem[] {
    return this.readJson<SubscriptionItem[]>(this.subsPath, []);
  }

  saveSubscriptions(subs: SubscriptionItem[]): void {
    this.writeJson(this.subsPath, subs);
  }

  getSettings(): AppSettings {
    const saved = this.readJson<Partial<AppSettings>>(this.settingsPath, {});
    return { ...DEFAULT_SETTINGS, ...saved };
  }

  saveSettings(settings: Partial<AppSettings>): AppSettings {
    const merged = { ...this.getSettings(), ...settings };
    this.writeJson(this.settingsPath, merged);
    return merged;
  }
}

export const store = new Store();
