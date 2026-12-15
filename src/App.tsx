import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ChevronDown,
  ClipboardPaste,
  Copy,
  Download,
  FileText,
  Gift,
  Globe,
  Info,
  Layers,
  Menu,
  Moon,
  Plus,
  Power,
  Radar,
  RefreshCw,
  Router,
  Search,
  Send,
  Settings,
  Shield,
  ShieldAlert,
  Sliders,
  Sparkles,
  Sun,
  Trash2,
  Wifi,
  Youtube,
  Zap,
} from 'lucide-react';
import { AddProfileModal } from './components/AddProfileModal';
import { DonorModal } from './components/DonorModal';
import { DnsScannerView, IpScannerView } from './components/ScannersView';
import {
  AboutView,
  GfwAndRoutingView,
  LogcatView,
  SubscriptionsView,
  TelegramProxyView,
  WarpGeneratorView,
} from './components/ToolsViews';
import { AppSettings, NavTab, ProfileItem } from './types';

const PROTOCOL_BADGE: Record<string, string> = {
  vless: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  vmess: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
  hysteria2: 'bg-purple-500/15 text-purple-400 border-purple-500/30',
  trojan: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
  wireguard: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
  shadowsocks: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
  socks: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  custom: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30',
};

export function App() {
  const [tab, setTab] = useState<NavTab>('home');
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [profiles, setProfiles] = useState<ProfileItem[]>([]);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [search, setSearch] = useState('');
  const [testingAll, setTestingAll] = useState(false);
  const [fetchingFree, setFetchingFree] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [donorModalOpen, setDonorModalOpen] = useState(false);
  const [needsAdminPrompt, setNeedsAdminPrompt] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [announcements, setAnnouncements] = useState({
    adsHome: 'https://t.me/mahsa_net',
    announcementTxt: '',
    announcementHtml: '',
  });
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 3500);
  };

  const refreshProfiles = async () => {
    setProfiles(await window.mahsaApi.listProfiles());
  };

  useEffect(() => {
    refreshProfiles();
    window.mahsaApi.getSettings().then(setSettings);
    window.mahsaApi.getVpnStatus().then((s) => setConnected(s.connected));
    window.mahsaApi.fetchAnnouncements().then(setAnnouncements).catch(() => {});

    const unsubStatus = window.mahsaApi.onVpnStatus((c) => setConnected(c));
    const unsubDelay = window.mahsaApi.onDelayUpdated(({ id, delay }) => {
      setProfiles((prev) => prev.map((p) => (p.id === id ? { ...p, delay } : p)));
    });
    return () => {
      unsubStatus();
      unsubDelay();
    };
  }, []);

  const updateSettings = async (patch: Partial<AppSettings>) => {
    const updated = await window.mahsaApi.saveSettings(patch);
    setSettings(updated);
  };

  const subOptions = useMemo(() => {
    const set = new Set<string>();
    profiles.forEach((p) => {
      if (p.subRemarks) set.add(p.subRemarks);
    });
    return ['all', ...Array.from(set)];
  }, [profiles]);

  const filteredProfiles = useMemo(() => {
    const filter = settings?.activeSubFilter || 'all';
    return profiles.filter((p) => {
      if (filter !== 'all' && p.subRemarks !== filter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          p.remarks.toLowerCase().includes(q) ||
          p.address.toLowerCase().includes(q) ||
          p.configType.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [profiles, settings?.activeSubFilter, search]);

  const selectedId = settings?.selectedProfileId || profiles[0]?.id || null;
  const selectedProfile = profiles.find((p) => p.id === selectedId) || null;

  const toggleConnect = async () => {
    if (connected) {
      await window.mahsaApi.disconnect();
      setConnected(false);
      notify('Disconnected');
      return;
    }
    if (!selectedProfile) {
      notify('Please select or import a config first');
      return;
    }
    setConnecting(true);
    setNeedsAdminPrompt(false);
    try {
      const res = await window.mahsaApi.connect(selectedProfile.id);
      if (res.ok) {
        setConnected(true);
        notify(`Connected to ${selectedProfile.remarks}`);
      } else if (res.error === 'TUN_NEEDS_ADMIN') {
        setNeedsAdminPrompt(true);
        notify('TUN mode requires Administrator privileges');
      } else {
        notify(`Connection failed: ${res.error}`);
      }
    } finally {
      setConnecting(false);
    }
  };

  const handleImportClipboard = async () => {
    const text = await window.mahsaApi.readClipboard();
    if (!text.trim()) return notify('Clipboard is empty');
    const before = profiles.length;
    const list = await window.mahsaApi.importText(text);
    setProfiles(list);
    notify(`Imported ${Math.max(0, list.length - before)} config(s) from clipboard`);
  };

  const handleGetFreeConfigs = async () => {
    setFetchingFree(true);
    try {
      const res = await window.mahsaApi.fetchFreeConfigs();
      await refreshProfiles();
      if (res.profiles.length > 0) {
        notify(`Fetched ${res.profiles.length} free configs (${res.sources.join(', ')})`);
      } else {
        notify('Could not fetch free configs. Check your internet connection.');
      }
    } finally {
      setFetchingFree(false);
    }
  };

  const handleTestAll = async () => {
    if (!filteredProfiles.length) return notify('No configs to test');
    setTestingAll(true);
    try {
      await window.mahsaApi.testAllDelays(filteredProfiles.map((p) => p.id));
      notify('Real delay test completed');
    } finally {
      setTestingAll(false);
    }
  };

  const isLight = settings?.theme === 'light';
  const bgMain = isLight ? 'bg-slate-50 text-slate-900' : 'bg-[#0f1115] text-slate-200';
  const surfaceBg = isLight ? 'bg-white border-slate-200' : 'bg-[#171a21] border-white/10';
  const cardBg = isLight
    ? 'bg-white border-slate-200 hover:border-emerald-500/50 shadow-sm'
    : 'bg-[#171a21]/90 border-white/8 hover:border-white/20';

  const navItems: Array<{ id: NavTab; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: 'Configs (Home)', icon: <Layers className="w-4 h-4" /> },
    { id: 'ip_scanner', label: 'IP Scanner', icon: <Wifi className="w-4 h-4" /> },
    { id: 'dns_scanner', label: 'DNS Scanner', icon: <Radar className="w-4 h-4" /> },
    { id: 'warp', label: 'Add WARP Config', icon: <Sparkles className="w-4 h-4" /> },
    { id: 'tg_proxy', label: 'Telegram Proxy', icon: <Send className="w-4 h-4" /> },
    { id: 'subscriptions', label: 'Subscriptions', icon: <Globe className="w-4 h-4" /> },
    { id: 'routing', label: 'Routing Rules', icon: <Router className="w-4 h-4" /> },
    { id: 'gfw_settings', label: 'GFW / Fragment', icon: <Sliders className="w-4 h-4" /> },
    { id: 'settings', label: 'App Settings', icon: <Settings className="w-4 h-4" /> },
    { id: 'logcat', label: 'Core Logcat', icon: <FileText className="w-4 h-4" /> },
    { id: 'about', label: 'About & News', icon: <Info className="w-4 h-4" /> },
  ];

  return (
    <div className={`flex h-screen w-screen overflow-hidden ${bgMain}`}>
      {/* Modern Sidebar Drawer */}
      {drawerOpen && (
        <aside
          className={`w-64 border-r flex flex-col shrink-0 ${
            isLight ? 'bg-white border-slate-200 text-slate-800' : 'bg-[#13161c] border-white/8 text-slate-200'
          }`}
        >
          {/* Brand Header */}
          <div className="p-4 border-b border-white/8 bg-gradient-to-br from-[#f97910]/15 via-transparent to-[#009966]/15">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#f97910] to-[#009966] p-[1.5px] shadow-lg shadow-[#f97910]/15">
                <div className="w-full h-full rounded-[10px] bg-[#13161c] flex items-center justify-center">
                  <Shield className="w-5 h-5 text-[#f97910]" />
                </div>
              </div>
              <div>
                <div className="font-bold text-base tracking-tight flex items-center gap-1.5">
                  MahsaNG
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#009966]/20 text-[#009966] font-semibold">
                    1.8.5
                  </span>
                </div>
                <div className="text-[11px] text-slate-400">Free Internet for Everyone</div>
              </div>
            </div>
            <div className="flex gap-2 mt-3">
              <button
                onClick={() => window.mahsaApi.openExternal('https://t.me/mahsa_net')}
                className="flex-1 text-[11px] py-1.5 rounded-lg bg-sky-500/15 text-sky-400 hover:bg-sky-500/25 transition font-medium cursor-pointer"
              >
                Telegram
              </button>
              <button
                onClick={() => window.mahsaApi.openExternal('https://github.com/naserme/MahsaNG-Desktop')}
                className="flex-1 text-[11px] py-1.5 rounded-lg bg-white/8 text-slate-300 hover:bg-white/15 transition font-medium cursor-pointer"
              >
                GitHub
              </button>
            </div>
          </div>

          {/* Quick Security Toggles */}
          {settings && (
            <div className="px-3 py-2.5 border-b border-white/8 space-y-2 text-xs">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="flex items-center gap-2 text-slate-400">
                  <ShieldAlert className="w-3.5 h-3.5 text-[#f97910]" /> Ads Block
                </span>
                <input
                  type="checkbox"
                  checked={settings.adsBlockEnabled}
                  onChange={(e) => updateSettings({ adsBlockEnabled: e.target.checked })}
                  className="accent-[#009966] w-3.5 h-3.5 cursor-pointer"
                />
              </label>
              <label className="flex items-center justify-between cursor-pointer">
                <span className="flex items-center gap-2 text-slate-400">
                  <Shield className="w-3.5 h-3.5 text-[#009966]" /> Malicious Block
                </span>
                <input
                  type="checkbox"
                  checked={settings.maliciousBlockEnabled}
                  onChange={(e) => updateSettings({ maliciousBlockEnabled: e.target.checked })}
                  className="accent-[#009966] w-3.5 h-3.5 cursor-pointer"
                />
              </label>
            </div>
          )}

          {/* Quick Actions + Navigation */}
          <nav className="flex-1 overflow-y-auto py-2.5 px-2.5 space-y-1">
            <button
              onClick={handleGetFreeConfigs}
              disabled={fetchingFree}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:opacity-90 shadow-sm cursor-pointer transition"
            >
              <Download className="w-4 h-4" />
              {fetchingFree ? 'Fetching Configs...' : 'Get Free Config'}
            </button>
            <div className="grid grid-cols-2 gap-1.5 pb-1">
              <button
                onClick={() => setDonorModalOpen(true)}
                className="flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] bg-[#f97910]/15 text-[#f97910] hover:bg-[#f97910]/25 font-medium cursor-pointer transition"
              >
                <Gift className="w-3.5 h-3.5" /> Donor
              </button>
              <button
                onClick={async () => {
                  setProfiles(await window.mahsaApi.addYoutubeServerless());
                  setTab('home');
                  notify('Added YouTube Serverless (GFW-knocker) config');
                }}
                className="flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 font-medium cursor-pointer transition"
              >
                <Youtube className="w-3.5 h-3.5" /> YouTube
              </button>
            </div>

            <div className="border-t border-white/8 my-1.5" />

            {navItems.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs transition cursor-pointer ${
                    active
                      ? 'bg-[#009966]/15 text-[#00b377] font-semibold border border-[#009966]/30'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-white/5 border border-transparent'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="p-2.5 border-t border-white/8 text-[10px] text-slate-500 text-center">
            Mahsa-Core / Xray 26.12.15
          </div>
        </aside>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Modern Top Toolbar */}
        <header className={`h-13 border-b px-4 flex items-center justify-between shrink-0 ${surfaceBg}`}>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setDrawerOpen((v) => !v)}
              className="p-1.5 rounded-lg hover:bg-white/10 transition cursor-pointer"
              title="Toggle Sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2">
              <span className="font-bold text-base tracking-tight">MahsaNG</span>
              <span
                className={`text-[11px] px-2 py-0.5 rounded-full flex items-center gap-1.5 font-medium ${
                  connected ? 'bg-emerald-500/15 text-emerald-400' : 'bg-white/8 text-slate-400'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${connected ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'}`} />
                {connected ? 'Connected' : 'Ready'}
              </span>
            </div>
          </div>

          {tab === 'home' && (
            <div className="relative w-64 hidden sm:block">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search configs, IPs, protocols..."
                className={`w-full rounded-lg pl-8 pr-3 py-1.5 text-xs border focus:outline-none focus:border-[#009966] transition ${
                  isLight ? 'bg-slate-100 border-slate-300 text-slate-900' : 'bg-[#0f1115] border-white/10 text-white'
                }`}
              />
            </div>
          )}

          <div className="flex items-center gap-1 relative">
            <button
              onClick={() => setDonorModalOpen(true)}
              title="Get Donor Config (دریافت کانفیگ اهداکننده)"
              className="p-2 rounded-lg hover:bg-[#f97910]/15 text-[#f97910] transition cursor-pointer"
            >
              <Gift className="w-4 h-4" />
            </button>
            <button
              onClick={handleImportClipboard}
              title="Import from Clipboard"
              className="p-2 rounded-lg hover:bg-white/10 transition cursor-pointer"
            >
              <ClipboardPaste className="w-4 h-4" />
            </button>
            <button
              onClick={() => setAddModalOpen(true)}
              title="Add Config"
              className="p-2 rounded-lg hover:bg-white/10 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              onClick={handleTestAll}
              disabled={testingAll}
              title="Real Ping All"
              className="p-2 rounded-lg hover:bg-white/10 transition cursor-pointer"
            >
              <Activity className={`w-4 h-4 ${testingAll ? 'animate-pulse text-[#f97910]' : ''}`} />
            </button>
            <button
              onClick={() => updateSettings({ theme: isLight ? 'dark' : 'light' })}
              title="Toggle Day/Night Theme"
              className="p-2 rounded-lg hover:bg-white/10 transition cursor-pointer"
            >
              {isLight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
            <button
              onClick={() => setMoreMenuOpen((v) => !v)}
              className="p-2 rounded-lg hover:bg-white/10 transition cursor-pointer"
              title="More Actions"
            >
              <ChevronDown className="w-4 h-4" />
            </button>

            {moreMenuOpen && (
              <div
                onMouseLeave={() => setMoreMenuOpen(false)}
                className="absolute right-0 top-11 z-40 w-52 bg-[#1c2029] border border-white/12 rounded-xl shadow-2xl py-1.5 text-xs overflow-hidden"
              >
                <button
                  onClick={async () => {
                    setMoreMenuOpen(false);
                    const res = await window.mahsaApi.updateAllSubscriptions();
                    await refreshProfiles();
                    notify(`Updated ${res.updated} subs (${res.totalConfigs} configs)`);
                  }}
                  className="w-full text-left px-3.5 py-2 hover:bg-white/8 text-slate-200 cursor-pointer"
                >
                  Update Subscriptions
                </button>
                <button
                  onClick={async () => {
                    setMoreMenuOpen(false);
                    setProfiles(await window.mahsaApi.deleteDuplicates());
                    notify('Removed duplicate configs');
                  }}
                  className="w-full text-left px-3.5 py-2 hover:bg-white/8 text-slate-200 cursor-pointer"
                >
                  Delete Duplicates
                </button>
                <button
                  onClick={async () => {
                    setMoreMenuOpen(false);
                    setProfiles(await window.mahsaApi.deleteInvalid());
                    notify('Removed invalid/timeout configs');
                  }}
                  className="w-full text-left px-3.5 py-2 hover:bg-white/8 text-slate-200 cursor-pointer"
                >
                  Delete Invalid Configs
                </button>
                <button
                  onClick={async () => {
                    setMoreMenuOpen(false);
                    const raw = await window.mahsaApi.exportAll();
                    await window.mahsaApi.writeClipboard(raw);
                    notify('Exported all configs to clipboard');
                  }}
                  className="w-full text-left px-3.5 py-2 hover:bg-white/8 text-slate-200 cursor-pointer"
                >
                  Export All to Clipboard
                </button>
                <div className="border-t border-white/8 my-1" />
                <button
                  onClick={async () => {
                    setMoreMenuOpen(false);
                    setProfiles(await window.mahsaApi.deleteAllProfiles());
                    notify('Deleted all configs');
                  }}
                  className="w-full text-left px-3.5 py-2 hover:bg-rose-500/15 text-rose-400 cursor-pointer"
                >
                  Delete All Configs
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Sleek Sponsor / Announcement Strip */}
        <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 py-1.5 flex items-center justify-between text-xs shrink-0">
          <div className="flex items-center gap-2 truncate">
            <span className="bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded-md text-[11px] font-medium" dir="rtl">
              اهدا کننده:
            </span>
            <button
              onClick={() => window.mahsaApi.openExternal(announcements.adsHome)}
              className="text-amber-300 hover:underline font-medium truncate cursor-pointer"
            >
              {announcements.adsHome}
            </button>
          </div>
          {announcements.announcementTxt && (
            <span className="text-[11px] text-slate-400 truncate max-w-md" dir="rtl">
              {announcements.announcementTxt}
            </span>
          )}
        </div>

        {/* Workspace */}
        <main className="flex-1 min-h-0 overflow-hidden relative">
          {tab === 'home' && (
            <div className="flex flex-col h-full">
              {/* Config Cards */}
              <div className="flex-1 overflow-y-auto p-3.5 space-y-2">
                {filteredProfiles.map((p) => {
                  const isSel = p.id === selectedId;
                  const badgeStyle = PROTOCOL_BADGE[p.configType] || PROTOCOL_BADGE.custom;
                  return (
                    <div
                      key={p.id}
                      onClick={() => updateSettings({ selectedProfileId: p.id })}
                      className={`group rounded-xl border flex items-stretch overflow-hidden cursor-pointer transition ${cardBg} ${
                        isSel ? 'ring-1 ring-[#009966] border-[#009966]/60 bg-[#009966]/[0.06]' : ''
                      }`}
                    >
                      <div className={`w-1 shrink-0 transition ${isSel ? 'bg-[#009966]' : 'bg-transparent'}`} />

                      <div className="flex-1 px-3.5 py-2.5 flex items-center justify-between gap-3 min-w-0">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md border ${badgeStyle}`}>
                              {p.configType}
                            </span>
                            <span className="font-medium text-sm truncate">{p.remarks}</span>
                            {p.subRemarks && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-400 font-medium shrink-0">
                                {p.subRemarks}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-400 font-mono mt-1 truncate">
                            {p.address}:{p.port}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {p.delay !== null && (
                            <span
                              className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                                p.delay > 0
                                  ? p.delay < 350
                                    ? 'text-emerald-400 bg-emerald-500/15'
                                    : 'text-amber-400 bg-amber-500/15'
                                  : 'text-rose-400 bg-rose-500/15'
                              }`}
                            >
                              {p.delay > 0 ? `${p.delay} ms` : 'timeout'}
                            </span>
                          )}
                          <button
                            onClick={async (e) => {
                              e.stopPropagation();
                              await window.mahsaApi.testDelay(p.id);
                            }}
                            title="Test Real Delay"
                            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition cursor-pointer"
                          >
                            <Zap className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={async (e) => {
                              e.stopPropagation();
                              await window.mahsaApi.writeClipboard(p.rawUri);
                              notify('Copied config URI');
                            }}
                            title="Copy URI"
                            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={async (e) => {
                              e.stopPropagation();
                              setProfiles(await window.mahsaApi.deleteProfile(p.id));
                            }}
                            title="Delete"
                            className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400 transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {filteredProfiles.length === 0 && (
                  <div className="h-full flex flex-col items-center justify-center text-center py-16 space-y-3">
                    <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
                      <Shield className="w-8 h-8 text-slate-500" />
                    </div>
                    <div className="text-sm text-slate-400 max-w-sm">
                      No configs yet. Click <span className="text-blue-400 font-semibold">Get Config</span> below or
                      paste from clipboard.
                    </div>
                  </div>
                )}
              </div>

              {/* Action Toolbar */}
              <div className={`border-t px-4 py-2 flex flex-wrap items-center gap-2 shrink-0 ${surfaceBg}`}>
                <button
                  onClick={handleGetFreeConfigs}
                  disabled={fetchingFree}
                  className="px-3 py-1.5 rounded-lg bg-blue-500/15 text-blue-400 border border-blue-500/25 text-xs font-semibold hover:bg-blue-500/25 flex items-center gap-1.5 transition cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${fetchingFree ? 'animate-spin' : ''}`} />
                  Get Config
                </button>
                <button
                  onClick={handleTestAll}
                  disabled={testingAll}
                  className="px-3 py-1.5 rounded-lg bg-rose-500/15 text-rose-400 border border-rose-500/25 text-xs font-semibold hover:bg-rose-500/25 transition cursor-pointer"
                >
                  {testingAll ? 'Testing...' : 'Test All'}
                </button>
                <button
                  onClick={async () => {
                    setProfiles(await window.mahsaApi.sortByDelay());
                    notify('Sorted by ping');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 text-xs font-semibold hover:bg-emerald-500/25 transition cursor-pointer"
                >
                  Sort
                </button>
                <select
                  value={settings?.activeSubFilter || 'all'}
                  onChange={(e) => updateSettings({ activeSubFilter: e.target.value })}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                    isLight
                      ? 'bg-slate-100 border-slate-300 text-slate-800'
                      : 'bg-[#0f1115] border-white/10 text-purple-300'
                  }`}
                >
                  {subOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt === 'all' ? 'Filter: All' : opt}
                    </option>
                  ))}
                </select>
              </div>

              {/* Bottom Power Dock + Proxy/System Proxy/TUN Switcher */}
              <div
                className={`border-t px-4 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0 ${
                  isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#13161c] border-white/10'
                }`}
              >
                <div className="text-xs min-w-0">
                  <div className={connected ? 'text-emerald-400 font-semibold truncate' : 'text-slate-400'}>
                    {connected
                      ? `Connected — ${selectedProfile?.remarks || 'Active'} (${
                          settings?.proxyMode === 'tun'
                            ? 'TUN: MahsaTUN'
                            : settings?.proxyMode === 'system'
                            ? `System Proxy :${settings?.httpPort}`
                            : `Proxy :${settings?.socksPort}/:${settings?.httpPort}`
                        })`
                      : 'Not connected'}
                  </div>
                  {connected && selectedProfile && (
                    <button
                      onClick={() => window.mahsaApi.testDelay(selectedProfile.id)}
                      className="text-[11px] text-[#f97910] hover:underline cursor-pointer mt-0.5"
                    >
                      Tap to test real connection delay
                      {selectedProfile.delay && selectedProfile.delay > 0 ? ` (${selectedProfile.delay} ms)` : ''}
                    </button>
                  )}
                  {needsAdminPrompt && (
                    <button
                      onClick={() => window.mahsaApi.relaunchAdmin()}
                      className="mt-1 text-[11px] px-2.5 py-1 rounded-md bg-[#f97910] text-white font-medium hover:bg-orange-500 cursor-pointer"
                    >
                      Restart as Administrator for TUN (اجرای با دسترسی ادمین)
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {settings && (
                    <div
                      className={`flex items-center border rounded-xl p-1 text-[11px] ${
                        isLight ? 'bg-white border-slate-300' : 'bg-[#0f1115] border-white/10'
                      }`}
                    >
                      {(
                        [
                          { id: 'manual', label: 'Proxy' },
                          { id: 'system', label: 'System Proxy' },
                          { id: 'tun', label: 'TUN' },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          onClick={async () => {
                            setNeedsAdminPrompt(false);
                            if (m.id === 'tun') {
                              const admin = await window.mahsaApi.isAdmin();
                              if (!admin) setNeedsAdminPrompt(true);
                            }
                            await updateSettings({ proxyMode: m.id });
                          }}
                          className={`px-3 py-1.5 rounded-lg transition cursor-pointer font-semibold ${
                            settings.proxyMode === m.id
                              ? 'bg-[#009966] text-white shadow-sm'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  )}

                  <button
                    onClick={toggleConnect}
                    disabled={connecting}
                    title={connected ? 'Disconnect' : 'Connect'}
                    className={`w-12 h-12 rounded-full flex items-center justify-center transition transform active:scale-95 cursor-pointer text-white ${
                      connected
                        ? 'bg-gradient-to-br from-[#f97910] to-orange-600 shadow-lg shadow-[#f97910]/35 ring-4 ring-[#f97910]/20'
                        : 'bg-slate-600 hover:bg-slate-500 shadow-md'
                    }`}
                  >
                    <Power className={`w-6 h-6 ${connecting ? 'animate-pulse' : ''}`} />
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'ip_scanner' && <IpScannerView onNotify={notify} />}
          {tab === 'dns_scanner' && (
            <DnsScannerView
              onNotify={notify}
              onApplyDns={async (dns, type) => {
                await updateSettings(type === 'doh' ? { remoteDns: dns } : { directDns: dns });
                notify(`Applied ${dns} as ${type === 'doh' ? 'Remote DoH' : 'Direct'} DNS`);
              }}
            />
          )}
          {tab === 'warp' && <WarpGeneratorView onCreated={refreshProfiles} onNotify={notify} />}
          {tab === 'tg_proxy' && <TelegramProxyView onNotify={notify} />}
          {tab === 'subscriptions' && <SubscriptionsView onUpdated={refreshProfiles} onNotify={notify} />}
          {tab === 'routing' && settings && (
            <GfwAndRoutingView mode="routing" settings={settings} onSave={updateSettings} />
          )}
          {tab === 'gfw_settings' && settings && (
            <GfwAndRoutingView mode="gfw" settings={settings} onSave={updateSettings} />
          )}
          {tab === 'settings' && settings && (
            <GfwAndRoutingView mode="settings" settings={settings} onSave={updateSettings} />
          )}
          {tab === 'logcat' && <LogcatView />}
          {tab === 'about' && (
            <AboutView
              announcementTxt={announcements.announcementTxt}
              announcementHtml={announcements.announcementHtml}
            />
          )}

          {toast && (
            <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 bg-[#1c2029] border border-[#009966]/60 text-white text-xs px-4 py-2.5 rounded-xl shadow-2xl">
              {toast}
            </div>
          )}
        </main>
      </div>

      <AddProfileModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onImport={async (text) => {
          const before = profiles.length;
          const list = await window.mahsaApi.importText(text);
          setProfiles(list);
          notify(`Imported ${Math.max(0, list.length - before)} config(s)`);
        }}
      />
      <DonorModal
        open={donorModalOpen}
        onClose={() => setDonorModalOpen(false)}
        onSuccess={refreshProfiles}
        onNotify={notify}
      />
    </div>
  );
}

export default App;
