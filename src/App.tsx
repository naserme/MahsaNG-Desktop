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
  const bgMain = isLight ? 'bg-white text-black' : 'bg-[#252525] text-[#CCCCCC]';
  const cardBg = isLight ? 'bg-neutral-100 border-neutral-300' : 'bg-[#2B2B2B] border-neutral-700/80';

  const navItems: Array<{ id: NavTab; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: 'Configs (Home)', icon: <Layers className="w-4 h-4" /> },
    { id: 'ip_scanner', label: 'IP Scanner', icon: <Wifi className="w-4 h-4" /> },
    { id: 'dns_scanner', label: 'DNS Scanner', icon: <Radar className="w-4 h-4" /> },
    { id: 'warp', label: 'Add WARP Config', icon: <Sparkles className="w-4 h-4" /> },
    { id: 'tg_proxy', label: 'Get Telegram Proxy', icon: <Send className="w-4 h-4" /> },
    { id: 'subscriptions', label: 'Subscriptions', icon: <Globe className="w-4 h-4" /> },
    { id: 'routing', label: 'Routing Settings', icon: <Router className="w-4 h-4" /> },
    { id: 'gfw_settings', label: 'GFW / Fragment', icon: <Sliders className="w-4 h-4" /> },
    { id: 'settings', label: 'App Settings', icon: <Settings className="w-4 h-4" /> },
    { id: 'logcat', label: 'Logcat', icon: <FileText className="w-4 h-4" /> },
    { id: 'about', label: 'Announcements & About', icon: <Info className="w-4 h-4" /> },
  ];

  return (
    <div className={`flex h-screen w-screen overflow-hidden ${bgMain}`}>
      {/* Left Navigation Drawer (matching menu_drawer.xml) */}
      {drawerOpen && (
        <aside className="w-64 bg-[#2B2B2B] text-[#CCCCCC] border-r border-neutral-800 flex flex-col shrink-0">
          {/* Drawer Header */}
          <div className="bg-[#161616] p-4 border-b border-neutral-800">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#f97910]/20 border border-[#f97910] flex items-center justify-center">
                <Shield className="w-5 h-5 text-[#f97910]" />
              </div>
              <div>
                <div className="font-bold text-white text-base leading-tight">MahsaNG</div>
                <div className="text-[11px] text-neutral-400">Free Internet for Everyone</div>
              </div>
            </div>
            <div className="flex gap-2 mt-3">
              <button
                onClick={() => window.mahsaApi.openExternal('https://t.me/mahsa_net')}
                className="flex-1 text-[11px] py-1 rounded bg-[#247BA0]/30 text-blue-300 hover:bg-[#247BA0]/50 cursor-pointer"
              >
                Telegram
              </button>
              <button
                onClick={() => window.mahsaApi.openExternal('https://github.com/naserme/MahsaNG-Desktop')}
                className="flex-1 text-[11px] py-1 rounded bg-neutral-700/60 text-neutral-300 hover:bg-neutral-700 cursor-pointer"
              >
                GitHub
              </button>
            </div>
          </div>

          {/* Drawer Quick Switches (GFW_ads_block, GFW_malicious_block) */}
          {settings && (
            <div className="px-3 py-2 border-b border-neutral-800 space-y-1.5 text-xs">
              <label className="flex items-center justify-between cursor-pointer py-0.5">
                <span className="flex items-center gap-2 text-neutral-300">
                  <ShieldAlert className="w-3.5 h-3.5 text-[#f97910]" /> Ads Block
                </span>
                <input
                  type="checkbox"
                  checked={settings.adsBlockEnabled}
                  onChange={(e) => updateSettings({ adsBlockEnabled: e.target.checked })}
                  className="accent-[#009966]"
                />
              </label>
              <label className="flex items-center justify-between cursor-pointer py-0.5">
                <span className="flex items-center gap-2 text-neutral-300">
                  <Shield className="w-3.5 h-3.5 text-[#009966]" /> Malicious Block
                </span>
                <input
                  type="checkbox"
                  checked={settings.maliciousBlockEnabled}
                  onChange={(e) => updateSettings({ maliciousBlockEnabled: e.target.checked })}
                  className="accent-[#009966]"
                />
              </label>
            </div>
          )}

          {/* Drawer Quick Actions + Nav */}
          <nav className="flex-1 overflow-y-auto py-2 px-2 space-y-0.5">
            <button
              onClick={handleGetFreeConfigs}
              disabled={fetchingFree}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded text-xs font-medium text-[#1565C0] bg-[#F1F1FF] hover:opacity-90 mb-1 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              {fetchingFree ? 'Fetching Free Configs...' : 'Get Free Config'}
            </button>
            <button
              onClick={() => setDonorModalOpen(true)}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded text-xs text-[#f97910] hover:bg-neutral-700/60 mb-1 cursor-pointer font-medium"
            >
              <Gift className="w-4 h-4" />
              Donor Config (اهداکننده)
            </button>
            <button
              onClick={async () => {
                setProfiles(await window.mahsaApi.addYoutubeServerless());
                setTab('home');
                notify('Added YouTube Serverless (GFW-knocker) config');
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded text-xs text-neutral-200 hover:bg-neutral-700/60 mb-1 cursor-pointer"
            >
              <Youtube className="w-4 h-4 text-red-400" />
              Add YouTube Config
            </button>

            <div className="border-t border-neutral-800 my-1.5" />

            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded text-xs transition cursor-pointer ${
                  tab === item.id
                    ? 'bg-[#009966]/20 text-[#009966] font-semibold'
                    : 'text-neutral-300 hover:bg-neutral-700/50'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </nav>

          {/* Bottom Hardcoded Core Version */}
          <div className="p-2.5 border-t border-neutral-800 text-[11px] text-neutral-500 text-center">
            v13 (Mahsa-Core / Xray 26.12.15)
          </div>
        </aside>
      )}

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Toolbar (#2B2B2B) */}
        <header className="h-12 bg-[#2B2B2B] text-white border-b border-neutral-800 px-3 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setDrawerOpen((v) => !v)}
              className="p-1.5 rounded hover:bg-neutral-700 cursor-pointer"
              title="Toggle Drawer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="font-semibold text-base tracking-wide">MahsaNG</span>
          </div>

          {tab === 'home' && (
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search configs..."
              className="bg-[#1e1e1e] border border-neutral-700 rounded px-3 py-1 text-xs text-white w-56 focus:outline-none focus:border-[#009966]"
            />
          )}

          <div className="flex items-center gap-1.5 relative">
            <button
              onClick={() => setDonorModalOpen(true)}
              title="Get Donor Config (دریافت کانفیگ اهداکننده)"
              className="p-1.5 rounded hover:bg-neutral-700 text-[#f97910] cursor-pointer"
            >
              <Gift className="w-4 h-4" />
            </button>
            <button
              onClick={handleImportClipboard}
              title="Import from Clipboard"
              className="p-1.5 rounded hover:bg-neutral-700 text-neutral-200 cursor-pointer"
            >
              <ClipboardPaste className="w-4 h-4" />
            </button>
            <button
              onClick={() => setAddModalOpen(true)}
              title="Add Config"
              className="p-1.5 rounded hover:bg-neutral-700 text-neutral-200 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              onClick={handleTestAll}
              disabled={testingAll}
              title="Real Ping All"
              className="p-1.5 rounded hover:bg-neutral-700 text-neutral-200 cursor-pointer"
            >
              <Activity className={`w-4 h-4 ${testingAll ? 'animate-pulse text-[#f97910]' : ''}`} />
            </button>
            <button
              onClick={() => updateSettings({ theme: isLight ? 'dark' : 'light' })}
              title="Toggle Day/Night Theme"
              className="p-1.5 rounded hover:bg-neutral-700 text-neutral-200 cursor-pointer"
            >
              {isLight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
            <button
              onClick={() => setMoreMenuOpen((v) => !v)}
              className="p-1.5 rounded hover:bg-neutral-700 text-neutral-200 cursor-pointer"
              title="More Actions"
            >
              <ChevronDown className="w-4 h-4" />
            </button>

            {moreMenuOpen && (
              <div
                onMouseLeave={() => setMoreMenuOpen(false)}
                className="absolute right-0 top-10 z-40 w-48 bg-[#2B2B2B] border border-neutral-700 rounded shadow-xl py-1 text-xs"
              >
                <button
                  onClick={async () => {
                    setMoreMenuOpen(false);
                    const res = await window.mahsaApi.updateAllSubscriptions();
                    await refreshProfiles();
                    notify(`Updated ${res.updated} subs (${res.totalConfigs} configs)`);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-neutral-700 text-neutral-200 cursor-pointer"
                >
                  Update Subscriptions
                </button>
                <button
                  onClick={async () => {
                    setMoreMenuOpen(false);
                    setProfiles(await window.mahsaApi.deleteDuplicates());
                    notify('Removed duplicate configs');
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-neutral-700 text-neutral-200 cursor-pointer"
                >
                  Delete Duplicates
                </button>
                <button
                  onClick={async () => {
                    setMoreMenuOpen(false);
                    setProfiles(await window.mahsaApi.deleteInvalid());
                    notify('Removed invalid/timeout configs');
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-neutral-700 text-neutral-200 cursor-pointer"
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
                  className="w-full text-left px-3 py-2 hover:bg-neutral-700 text-neutral-200 cursor-pointer"
                >
                  Export All to Clipboard
                </button>
                <button
                  onClick={async () => {
                    setMoreMenuOpen(false);
                    setProfiles(await window.mahsaApi.deleteAllProfiles());
                    notify('Deleted all configs');
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-rose-900/40 text-rose-400 cursor-pointer"
                >
                  Delete All Configs
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Top Sponsor / Ads Bar (matching activity_main.xml #FFFFB3 / #FF0000 / #363636) */}
        <div className="bg-[#FFFFB3] text-[#FF0000] px-3 py-1.5 flex items-center justify-between text-xs border-b border-yellow-300 shrink-0">
          <div className="flex items-center gap-2 truncate">
            <span className="bg-[#363636] text-white px-2 py-0.5 rounded text-[11px] font-medium" dir="rtl">
              اهدا کننده:
            </span>
            <button
              onClick={() => window.mahsaApi.openExternal(announcements.adsHome)}
              className="underline font-medium truncate cursor-pointer"
            >
              {announcements.adsHome}
            </button>
          </div>
          {announcements.announcementTxt && (
            <span className="text-[11px] text-[#363636] font-medium truncate max-w-sm" dir="rtl">
              {announcements.announcementTxt}
            </span>
          )}
        </div>

        {/* Main Workspace Body */}
        <main className="flex-1 min-h-0 overflow-hidden relative">
          {tab === 'home' && (
            <div className="flex flex-col h-full">
              {/* Config RecyclerView List */}
              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {filteredProfiles.map((p) => {
                  const isSel = p.id === selectedId;
                  return (
                    <div
                      key={p.id}
                      onClick={() => updateSettings({ selectedProfileId: p.id })}
                      className={`border rounded flex items-stretch overflow-hidden cursor-pointer transition ${cardBg} ${
                        isSel ? 'ring-1 ring-[#009966]' : 'hover:border-neutral-500'
                      }`}
                    >
                      {/* Left Green Selection Bar */}
                      <div className={`w-1.5 shrink-0 ${isSel ? 'bg-[#009966]' : 'bg-transparent'}`} />

                      <div className="flex-1 p-2.5 flex items-center justify-between gap-3 min-w-0">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#f97910]/20 text-[#f97910]">
                              {p.configType}
                            </span>
                            <span className="font-medium text-sm truncate">{p.remarks}</span>
                            {p.subRemarks && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#247BA0]/25 text-[#247BA0] font-medium shrink-0">
                                {p.subRemarks}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-neutral-400 font-mono mt-0.5 truncate">
                            {p.address}:{p.port}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {p.delay !== null && (
                            <span
                              className={`text-xs font-semibold px-2 py-0.5 rounded ${
                                p.delay > 0 ? 'text-[#009966] bg-[#009966]/10' : 'text-[#FF0099] bg-[#FF0099]/10'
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
                            className="p-1.5 rounded hover:bg-neutral-700/60 text-neutral-300 cursor-pointer"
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
                            className="p-1.5 rounded hover:bg-neutral-700/60 text-neutral-300 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={async (e) => {
                              e.stopPropagation();
                              setProfiles(await window.mahsaApi.deleteProfile(p.id));
                            }}
                            title="Delete"
                            className="p-1.5 rounded hover:bg-rose-900/40 text-rose-400 cursor-pointer"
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
                    <Shield className="w-12 h-12 text-[#9C9C9C]" />
                    <div className="text-sm text-neutral-400">
                      No configs yet. Click <span className="text-[#1565C0] font-semibold">get config</span> below or
                      paste from clipboard.
                    </div>
                  </div>
                )}
              </div>

              {/* MahsaNG Signature Footer Toolbox (#575757) */}
              <div className="bg-[#575757] px-3 py-2 flex flex-wrap items-center gap-2 shrink-0">
                <button
                  onClick={handleGetFreeConfigs}
                  disabled={fetchingFree}
                  className="px-3 py-1.5 rounded bg-[#F1F1FF] text-[#1565C0] text-xs font-semibold hover:opacity-90 flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${fetchingFree ? 'animate-spin' : ''}`} />
                  get config
                </button>
                <button
                  onClick={handleTestAll}
                  disabled={testingAll}
                  className="px-3 py-1.5 rounded bg-[#FFF1F1] text-[#C11E1E] text-xs font-semibold hover:opacity-90 cursor-pointer"
                >
                  {testingAll ? 'testing...' : 'test'}
                </button>
                <button
                  onClick={async () => {
                    setProfiles(await window.mahsaApi.sortByDelay());
                    notify('Sorted by ping');
                  }}
                  className="px-3 py-1.5 rounded bg-[#F1FFF1] text-[#2F6D06] text-xs font-semibold hover:opacity-90 cursor-pointer"
                >
                  sort
                </button>
                <select
                  value={settings?.activeSubFilter || 'all'}
                  onChange={(e) => updateSettings({ activeSubFilter: e.target.value })}
                  className="px-2.5 py-1.5 rounded bg-[#E1E1F1] text-[#6C22A6] text-xs font-semibold cursor-pointer"
                >
                  {subOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt === 'all' ? 'filter: All' : opt}
                    </option>
                  ))}
                </select>
              </div>

              {/* Bottom Status Bar + Mode Switcher (Proxy / System Proxy / TUN) + Iconic FAB */}
              <div className="bg-[#161616] border-t border-neutral-800 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="text-xs min-w-0">
                  <div className={connected ? 'text-[#009966] font-semibold truncate' : 'text-neutral-400'}>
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
                      className="text-[11px] text-[#f97910] hover:underline cursor-pointer"
                    >
                      Tap to test real connection delay
                      {selectedProfile.delay && selectedProfile.delay > 0 ? ` (${selectedProfile.delay} ms)` : ''}
                    </button>
                  )}
                  {needsAdminPrompt && (
                    <button
                      onClick={() => window.mahsaApi.relaunchAdmin()}
                      className="mt-1 text-[11px] px-2 py-0.5 rounded bg-[#f97910] text-white font-medium hover:bg-orange-500 cursor-pointer"
                    >
                      Restart as Administrator for TUN (اجرای با دسترسی ادمین)
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {/* 3-Way Mode Selector on Main Screen */}
                  {settings && (
                    <div className="flex items-center bg-[#252525] border border-neutral-700 rounded-md p-0.5 text-[11px]">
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
                          className={`px-2.5 py-1 rounded transition cursor-pointer font-medium ${
                            settings.proxyMode === m.id
                              ? 'bg-[#009966] text-white shadow'
                              : 'text-neutral-400 hover:text-white'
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
                    className={`w-12 h-12 rounded-full flex items-center justify-center shadow-lg transition transform active:scale-95 cursor-pointer ${
                      connected ? 'bg-[#f97910] hover:bg-orange-500' : 'bg-[#9C9C9C] hover:bg-neutral-400'
                    } text-white`}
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
            <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-50 bg-[#161616] border border-[#009966] text-white text-xs px-4 py-2 rounded shadow-xl">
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
