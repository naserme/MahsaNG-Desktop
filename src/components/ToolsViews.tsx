import React, { useEffect, useState } from 'react';
import { Copy, RefreshCw, Plus, Trash2, ExternalLink, Shield, Sparkles } from 'lucide-react';
import { AppSettings, SubscriptionItem } from '../types';

export const WarpGeneratorView: React.FC<{ onCreated: () => void; onNotify: (m: string) => void }> = ({
  onCreated,
  onNotify,
}) => {
  const [endpoint, setEndpoint] = useState('162.159.192.1:2408');
  const [mtu, setMtu] = useState(1280);
  const [wnoise, setWnoise] = useState('quic');
  const [wnoisecount, setWnoisecount] = useState('10-15');
  const [wnoisedelay, setWnoisedelay] = useState('10-20');
  const [wpayloadsize, setWpayloadsize] = useState('1-8');
  const [loading, setLoading] = useState(false);

  const handleGenerate = async () => {
    setLoading(true);
    try {
      const p = await window.mahsaApi.generateWarp({
        endpoint,
        mtu,
        wnoise,
        wnoisecount,
        wnoisedelay,
        wpayloadsize,
      });
      onCreated();
      onNotify(`WARP config created: ${p.remarks}`);
    } catch (e: any) {
      onNotify(`WARP error: ${e?.message || e}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-4 space-y-4 overflow-y-auto h-full">
      <div>
        <h2 className="text-lg font-semibold text-white">WARP / WireGuard Noise Generator</h2>
        <p className="text-xs text-neutral-400">
          Registers a fresh Cloudflare WARP keypair with MahsaNG WireGuard Noise parameters
        </p>
      </div>
      <div className="bg-[#2B2B2B] p-4 rounded border border-neutral-700 grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-neutral-400 mb-1">Endpoint (IP:Port)</label>
          <input
            value={endpoint}
            onChange={(e) => setEndpoint(e.target.value)}
            className="w-full bg-[#1e1e1e] border border-neutral-600 rounded px-3 py-1.5 text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-neutral-400 mb-1">MTU</label>
          <input
            type="number"
            value={mtu}
            onChange={(e) => setMtu(Number(e.target.value))}
            className="w-full bg-[#1e1e1e] border border-neutral-600 rounded px-3 py-1.5 text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-neutral-400 mb-1">Noise Type (wnoise)</label>
          <select
            value={wnoise}
            onChange={(e) => setWnoise(e.target.value)}
            className="w-full bg-[#1e1e1e] border border-neutral-600 rounded px-3 py-1.5 text-sm text-white"
          >
            <option value="quic">quic</option>
            <option value="random">random</option>
            <option value="dns">dns</option>
            <option value="none">none</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-neutral-400 mb-1">Noise Count (wnoisecount)</label>
          <input
            value={wnoisecount}
            onChange={(e) => setWnoisecount(e.target.value)}
            className="w-full bg-[#1e1e1e] border border-neutral-600 rounded px-3 py-1.5 text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-neutral-400 mb-1">Noise Delay ms (wnoisedelay)</label>
          <input
            value={wnoisedelay}
            onChange={(e) => setWnoisedelay(e.target.value)}
            className="w-full bg-[#1e1e1e] border border-neutral-600 rounded px-3 py-1.5 text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-neutral-400 mb-1">Payload Size (wpayloadsize)</label>
          <input
            value={wpayloadsize}
            onChange={(e) => setWpayloadsize(e.target.value)}
            className="w-full bg-[#1e1e1e] border border-neutral-600 rounded px-3 py-1.5 text-sm text-white"
          />
        </div>
      </div>
      <button
        disabled={loading}
        onClick={handleGenerate}
        className="px-4 py-2 rounded bg-[#f97910] hover:bg-orange-500 text-white text-sm font-medium flex items-center gap-2 cursor-pointer disabled:opacity-50"
      >
        <Sparkles className="w-4 h-4" />
        {loading ? 'Registering WARP...' : 'Generate & Import WARP Config'}
      </button>
    </div>
  );
};

export const TelegramProxyView: React.FC<{ onNotify: (m: string) => void }> = ({ onNotify }) => {
  const [proxies, setProxies] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const list = await window.mahsaApi.fetchTelegramProxies();
      setProxies(list);
      onNotify(`Fetched ${list.length} Telegram proxies`);
    } catch (e: any) {
      onNotify(`Failed to fetch Telegram proxies: ${e?.message || e}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="p-4 space-y-4 overflow-y-auto h-full">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">Telegram MTProto Proxies</h2>
          <p className="text-xs text-neutral-400">Live public MTProto proxies for Telegram</p>
        </div>
        <button
          onClick={load}
          disabled={loading}
          className="px-3 py-1.5 rounded bg-[#247BA0] text-white text-xs flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>
      <div className="space-y-2">
        {proxies.map((p, i) => (
          <div
            key={i}
            className="bg-[#2B2B2B] border border-neutral-700 rounded p-3 flex items-center justify-between"
          >
            <div>
              <div className="text-sm font-medium text-white">
                {p.host}:{p.port}{' '}
                <span className="text-xs px-1.5 py-0.5 rounded bg-[#247BA0]/30 text-blue-300 ml-2">
                  {p.country}
                </span>
              </div>
              <div className="text-[11px] font-mono text-neutral-400 truncate max-w-md">{p.secret}</div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={async () => {
                  await window.mahsaApi.writeClipboard(p.link);
                  onNotify('Copied tg://proxy link');
                }}
                className="px-2.5 py-1 rounded bg-neutral-700 text-xs text-white flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" /> Copy
              </button>
              <button
                onClick={() => window.mahsaApi.openExternal(p.link)}
                className="px-2.5 py-1 rounded bg-[#009966] text-xs text-white flex items-center gap-1 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Open TG
              </button>
            </div>
          </div>
        ))}
        {!loading && proxies.length === 0 && (
          <div className="text-center text-neutral-500 py-8 text-sm">No proxies loaded. Click Refresh.</div>
        )}
      </div>
    </div>
  );
};

export const SubscriptionsView: React.FC<{ onUpdated: () => void; onNotify: (m: string) => void }> = ({
  onUpdated,
  onNotify,
}) => {
  const [subs, setSubs] = useState<SubscriptionItem[]>([]);
  const [remarks, setRemarks] = useState('');
  const [url, setUrl] = useState('');
  const [updating, setUpdating] = useState(false);

  const load = async () => setSubs(await window.mahsaApi.listSubscriptions());
  useEffect(() => {
    load();
  }, []);

  const addSub = async () => {
    if (!remarks.trim() || !url.trim()) return;
    const updated = await window.mahsaApi.saveSubscription({
      id: '',
      remarks: remarks.trim(),
      url: url.trim(),
      enabled: true,
      lastUpdated: null,
      count: 0,
    });
    setSubs(updated);
    setRemarks('');
    setUrl('');
    onNotify('Subscription added');
  };

  const updateAll = async () => {
    setUpdating(true);
    try {
      const res = await window.mahsaApi.updateAllSubscriptions();
      await load();
      onUpdated();
      onNotify(`Updated ${res.updated} subscriptions (${res.totalConfigs} configs)`);
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="p-4 space-y-4 overflow-y-auto h-full">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-white">Subscription Settings</h2>
        <button
          onClick={updateAll}
          disabled={updating}
          className="px-3 py-1.5 rounded bg-[#009966] text-white text-xs flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${updating ? 'animate-spin' : ''}`} /> Update All Subscriptions
        </button>
      </div>

      <div className="bg-[#2B2B2B] p-3 rounded border border-neutral-700 flex flex-col md:flex-row gap-2">
        <input
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
          placeholder="Subscription Name"
          className="bg-[#1e1e1e] border border-neutral-600 rounded px-3 py-1.5 text-sm text-white md:w-48"
        />
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://example.com/sub"
          className="flex-1 bg-[#1e1e1e] border border-neutral-600 rounded px-3 py-1.5 text-sm text-white"
        />
        <button
          onClick={addSub}
          className="px-4 py-1.5 rounded bg-[#f97910] text-white text-sm flex items-center gap-1 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Add
        </button>
      </div>

      <div className="space-y-2">
        {subs.map((s) => (
          <div
            key={s.id}
            className="bg-[#2B2B2B] border border-neutral-700 rounded p-3 flex items-center justify-between"
          >
            <div className="min-w-0">
              <div className="text-sm font-semibold text-white">{s.remarks}</div>
              <div className="text-xs text-neutral-400 truncate max-w-xl">{s.url}</div>
              <div className="text-[11px] text-[#247BA0] mt-0.5">
                {s.count} configs •{' '}
                {s.lastUpdated ? new Date(s.lastUpdated).toLocaleString() : 'Never updated'}
              </div>
            </div>
            <button
              onClick={async () => {
                setSubs(await window.mahsaApi.deleteSubscription(s.id));
                onUpdated();
              }}
              className="p-2 text-rose-400 hover:bg-rose-900/30 rounded cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export const GfwAndRoutingView: React.FC<{
  mode: 'gfw' | 'routing' | 'settings';
  settings: AppSettings;
  onSave: (patch: Partial<AppSettings>) => void;
}> = ({ mode, settings, onSave }) => {
  if (mode === 'gfw') {
    return (
      <div className="p-4 space-y-4 overflow-y-auto h-full">
        <h2 className="text-lg font-semibold text-white">GFW & TLS Fragment Settings</h2>
        <div className="bg-[#2B2B2B] p-4 rounded border border-neutral-700 space-y-4">
          <label className="flex items-center justify-between cursor-pointer">
            <div>
              <div className="text-sm font-medium text-white">Enable TLS Fragmentor</div>
              <div className="text-xs text-neutral-400">Splits TLS ClientHello packets to bypass DPI</div>
            </div>
            <input
              type="checkbox"
              checked={settings.fragmentEnabled}
              onChange={(e) => onSave({ fragmentEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#009966]"
            />
          </label>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-neutral-400 mb-1">Fragment Packets</label>
              <select
                value={settings.fragmentPackets}
                onChange={(e) => onSave({ fragmentPackets: e.target.value })}
                className="w-full bg-[#1e1e1e] border border-neutral-600 rounded px-2 py-1.5 text-sm text-white"
              >
                <option value="tlshello">tlshello</option>
                <option value="1-3">1-3</option>
                <option value="1-5">1-5</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-neutral-400 mb-1">Length (bytes)</label>
              <input
                value={settings.fragmentLength}
                onChange={(e) => onSave({ fragmentLength: e.target.value })}
                className="w-full bg-[#1e1e1e] border border-neutral-600 rounded px-2 py-1.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-neutral-400 mb-1">Interval (ms)</label>
              <input
                value={settings.fragmentInterval}
                onChange={(e) => onSave({ fragmentInterval: e.target.value })}
                className="w-full bg-[#1e1e1e] border border-neutral-600 rounded px-2 py-1.5 text-sm text-white"
              />
            </div>
          </div>

          <div className="border-t border-neutral-700 pt-3">
            <label className="block text-xs text-neutral-400 mb-1">Iran ISP Profile</label>
            <select
              value={settings.isp}
              onChange={(e) => onSave({ isp: e.target.value })}
              className="w-full md:w-64 bg-[#1e1e1e] border border-neutral-600 rounded px-2 py-1.5 text-sm text-white"
            >
              {['any', 'mci', 'irancell', 'rightel', 'mokhaberat', 'shatel', 'asiatech', 'hiweb', 'mobinnet', 'parsonline', 'pishgaman'].map(
                (isp) => (
                  <option key={isp} value={isp}>
                    {isp.toUpperCase()}
                  </option>
                )
              )}
            </select>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'routing') {
    return (
      <div className="p-4 space-y-4 overflow-y-auto h-full">
        <h2 className="text-lg font-semibold text-white">Routing Settings</h2>
        <div className="bg-[#2B2B2B] p-4 rounded border border-neutral-700 space-y-3">
          <div>
            <label className="block text-xs text-neutral-400 mb-1">Routing Mode</label>
            <select
              value={settings.routingMode}
              onChange={(e) => onSave({ routingMode: e.target.value as any })}
              className="w-full md:w-72 bg-[#1e1e1e] border border-neutral-600 rounded px-2 py-1.5 text-sm text-white"
            >
              <option value="bypass_iran">Bypass LAN & Iran (.ir / geoip:ir)</option>
              <option value="global">Global Proxy (All traffic via VPN)</option>
              <option value="direct">Direct All</option>
            </select>
          </div>
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-sm text-white">Bypass LAN (geoip:private)</span>
            <input
              type="checkbox"
              checked={settings.bypassLanEnabled}
              onChange={(e) => onSave({ bypassLanEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#009966]"
            />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-sm text-white">Block Ads (geosite:category-ads-all)</span>
            <input
              type="checkbox"
              checked={settings.adsBlockEnabled}
              onChange={(e) => onSave({ adsBlockEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#009966]"
            />
          </label>
          <div>
            <label className="block text-xs text-neutral-400 mb-1">Custom Proxy Domains</label>
            <textarea
              rows={2}
              value={settings.customProxyRules}
              onChange={(e) => onSave({ customProxyRules: e.target.value })}
              placeholder="domain:youtube.com, domain:telegram.org"
              className="w-full bg-[#1e1e1e] border border-neutral-600 rounded p-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-neutral-400 mb-1">Custom Direct Domains</label>
            <textarea
              rows={2}
              value={settings.customDirectRules}
              onChange={(e) => onSave({ customDirectRules: e.target.value })}
              placeholder="domain:ir, geosite:category-ir"
              className="w-full bg-[#1e1e1e] border border-neutral-600 rounded p-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-neutral-400 mb-1">Custom Block Domains</label>
            <textarea
              rows={2}
              value={settings.customBlockRules}
              onChange={(e) => onSave({ customBlockRules: e.target.value })}
              placeholder="geosite:category-ads-all"
              className="w-full bg-[#1e1e1e] border border-neutral-600 rounded p-2 text-xs text-white"
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4 overflow-y-auto h-full">
      <h2 className="text-lg font-semibold text-white">Application & Core Settings</h2>
      <div className="bg-[#2B2B2B] p-4 rounded border border-neutral-700 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs text-neutral-400 mb-1">Windows Proxy Mode</label>
            <select
              value={settings.proxyMode}
              onChange={(e) => onSave({ proxyMode: e.target.value as any })}
              className="w-full bg-[#1e1e1e] border border-neutral-600 rounded px-2 py-1.5 text-sm text-white"
            >
              <option value="system">Auto Set Windows System Proxy</option>
              <option value="manual">Proxy Only (Local SOCKS/HTTP)</option>
              <option value="tun">TUN Mode (Full Device Wintun)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-neutral-400 mb-1">Local SOCKS5 Port</label>
            <input
              type="number"
              value={settings.socksPort}
              onChange={(e) => onSave({ socksPort: Number(e.target.value) })}
              className="w-full bg-[#1e1e1e] border border-neutral-600 rounded px-2 py-1.5 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-neutral-400 mb-1">Local HTTP Port</label>
            <input
              type="number"
              value={settings.httpPort}
              onChange={(e) => onSave({ httpPort: Number(e.target.value) })}
              className="w-full bg-[#1e1e1e] border border-neutral-600 rounded px-2 py-1.5 text-sm text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-neutral-400 mb-1">Remote DNS</label>
            <input
              value={settings.remoteDns}
              onChange={(e) => onSave({ remoteDns: e.target.value })}
              className="w-full bg-[#1e1e1e] border border-neutral-600 rounded px-2 py-1.5 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-neutral-400 mb-1">Direct DNS</label>
            <input
              value={settings.directDns}
              onChange={(e) => onSave({ directDns: e.target.value })}
              className="w-full bg-[#1e1e1e] border border-neutral-600 rounded px-2 py-1.5 text-sm text-white"
            />
          </div>
        </div>

        <div className="space-y-2 pt-2 border-t border-neutral-700">
          {[
            { key: 'sniffingEnabled', label: 'Traffic Sniffing (HTTP / TLS / QUIC)' },
            { key: 'muxEnabled', label: 'Enable Mux Multiplexing' },
            { key: 'fakeDnsEnabled', label: 'Enable FakeDNS' },
            { key: 'allowLan', label: 'Allow Connections from LAN (0.0.0.0)' },
            { key: 'allowInsecure', label: 'Allow Insecure TLS (Skip Cert Verification)' },
          ].map((item) => (
            <label key={item.key} className="flex items-center justify-between cursor-pointer">
              <span className="text-sm text-white">{item.label}</span>
              <input
                type="checkbox"
                checked={Boolean((settings as any)[item.key])}
                onChange={(e) => onSave({ [item.key]: e.target.checked } as any)}
                className="w-4 h-4 accent-[#009966]"
              />
            </label>
          ))}
        </div>
      </div>
    </div>
  );
};

export const LogcatView: React.FC = () => {
  const [logs, setLogs] = useState<string[]>([]);

  useEffect(() => {
    window.mahsaApi.getLogs().then(setLogs);
    return window.mahsaApi.onLog((line) => setLogs((prev) => [...prev.slice(-400), line]));
  }, []);

  return (
    <div className="p-4 flex flex-col h-full space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-white">Xray Core Logcat</h2>
        <div className="flex gap-2">
          <button
            onClick={() => window.mahsaApi.writeClipboard(logs.join('\n'))}
            className="px-3 py-1 rounded bg-neutral-700 text-xs text-white cursor-pointer"
          >
            Copy Logs
          </button>
          <button
            onClick={async () => {
              await window.mahsaApi.clearLogs();
              setLogs([]);
            }}
            className="px-3 py-1 rounded bg-[#C11E1E] text-xs text-white cursor-pointer"
          >
            Clear
          </button>
        </div>
      </div>
      <div className="flex-1 bg-[#161616] border border-neutral-700 rounded p-3 font-mono text-xs text-neutral-300 overflow-y-auto space-y-1">
        {logs.map((l, i) => (
          <div
            key={i}
            className={
              l.includes('[Error]')
                ? 'text-rose-400'
                : l.includes('[Warning]')
                ? 'text-amber-300'
                : 'text-neutral-300'
            }
          >
            {l}
          </div>
        ))}
        {logs.length === 0 && <div className="text-neutral-500">No logs yet. Connect a profile to see core output.</div>}
      </div>
    </div>
  );
};

export const AboutView: React.FC<{ announcementTxt: string; announcementHtml: string }> = ({
  announcementTxt,
  announcementHtml,
}) => (
  <div className="p-4 space-y-4 overflow-y-auto h-full">
    <div className="bg-[#2B2B2B] p-4 rounded border border-neutral-700 flex items-center gap-4">
      <Shield className="w-12 h-12 text-[#f97910]" />
      <div>
        <h2 className="text-xl font-bold text-white">MahsaNG Desktop (v1.10.0)</h2>
        <p className="text-xs text-neutral-400">
          Windows Desktop by Naser Moghbel (naserme) • Based on GFW-knocker/MahsaNG • Xray-core 26.12.15
        </p>
      </div>
    </div>
    {announcementTxt && (
      <div className="bg-[#FFFFB3] text-[#FF0000] p-3 rounded text-sm font-medium text-right" dir="rtl">
        {announcementTxt}
      </div>
    )}
    {announcementHtml && (
      <div
        className="bg-[#2B2B2B] border border-neutral-700 p-4 rounded text-sm text-neutral-200 text-right"
        dir="rtl"
        dangerouslySetInnerHTML={{ __html: announcementHtml }}
      />
    )}
    <div className="flex flex-wrap gap-3">
      <button
        onClick={() => window.mahsaApi.openExternal('https://github.com/naserme/MahsaNG-Desktop')}
        className="px-4 py-2 rounded bg-[#009966] hover:bg-[#00b377] text-xs text-white font-medium cursor-pointer"
      >
        GitHub (Windows): naserme/MahsaNG-Desktop
      </button>
      <button
        onClick={() => window.mahsaApi.openExternal('https://github.com/GFW-knocker/MahsaNG')}
        className="px-4 py-2 rounded bg-neutral-700 hover:bg-neutral-600 text-xs text-white cursor-pointer"
      >
        GitHub (Android): GFW-knocker/MahsaNG
      </button>
      <button
        onClick={() => window.mahsaApi.openExternal('https://t.me/mahsa_net')}
        className="px-4 py-2 rounded bg-[#247BA0] hover:opacity-90 text-xs text-white cursor-pointer"
      >
        Telegram: @mahsa_net
      </button>
    </div>
  </div>
);
