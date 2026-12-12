import React, { useEffect, useRef, useState } from 'react';
import { Copy, Play, Square, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import { DnsScanResult, IpScanResult } from '../types';
import { SegmentedRing } from './SegmentedRing';

export const IpScannerView: React.FC<{ onNotify: (msg: string) => void }> = ({ onNotify }) => {
  const [provider, setProvider] = useState<'cloudflare' | 'gcore' | 'fastly' | 'custom'>('cloudflare');
  const [port, setPort] = useState(443);
  const [sni, setSni] = useState('speed.cloudflare.com');
  const [checkCert, setCheckCert] = useState(true);
  const [concurrency, setConcurrency] = useState(25);
  const [maxScanCount, setMaxScanCount] = useState(120);
  const [customCidrs, setCustomCidrs] = useState('104.16.0.0/16\n172.64.0.0/16');
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState({ scanned: 0, total: 0 });
  const [results, setResults] = useState<IpScanResult[]>([]);

  useEffect(() => {
    return window.mahsaApi.onIpScanProgress((data) => {
      setProgress({ scanned: data.scanned, total: data.total });
      if (data.result) {
        setResults((prev) => [...prev, data.result].sort((a, b) => a.latencyMs - b.latencyMs));
      }
    });
  }, []);

  const startScan = async () => {
    setResults([]);
    setScanning(true);
    setProgress({ scanned: 0, total: maxScanCount });
    try {
      const final = await window.mahsaApi.startIpScan({
        provider,
        customCidrs,
        port,
        sni,
        checkCert,
        concurrency,
        maxScanCount,
        timeoutMs: 3000,
      });
      setResults(final);
      onNotify(`IP Scan completed: ${final.length} clean IPs found`);
    } finally {
      setScanning(false);
    }
  };

  const stopScan = async () => {
    await window.mahsaApi.stopIpScan();
    setScanning(false);
  };

  const copyList = async (items: IpScanResult[], asJson = false) => {
    if (!items.length) return onNotify('No IPs to copy');
    const text = asJson ? JSON.stringify(items, null, 2) : items.map((r) => `${r.ip}:${r.port}`).join('\n');
    await window.mahsaApi.writeClipboard(text);
    onNotify(`Copied ${items.length} IPs to clipboard`);
  };

  const pct = progress.total > 0 ? Math.round((progress.scanned / progress.total) * 100) : 0;

  return (
    <div className="p-4 space-y-4 overflow-y-auto h-full">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">IP Scanner (Cloudflare / CDN)</h2>
          <p className="text-xs text-neutral-400">TLS handshake, SNI certificate check & HTTPS latency probe</p>
        </div>
        <div className="flex gap-2">
          {!scanning ? (
            <button
              onClick={startScan}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded bg-[#009966] hover:bg-[#00b377] text-white text-sm font-medium cursor-pointer"
            >
              <Play className="w-4 h-4" /> Start Scan
            </button>
          ) : (
            <button
              onClick={stopScan}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded bg-[#C11E1E] hover:bg-red-700 text-white text-sm font-medium cursor-pointer"
            >
              <Square className="w-4 h-4" /> Stop
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 bg-[#2B2B2B] p-3 rounded border border-neutral-700">
        <div>
          <label className="block text-[11px] text-neutral-400 mb-1">Provider</label>
          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value as any)}
            className="w-full bg-[#1e1e1e] border border-neutral-600 rounded px-2 py-1.5 text-sm text-white"
          >
            <option value="cloudflare">Cloudflare</option>
            <option value="gcore">Gcore</option>
            <option value="fastly">Fastly</option>
            <option value="custom">Custom CIDR</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] text-neutral-400 mb-1">Scan Port</label>
          <input
            type="number"
            value={port}
            onChange={(e) => setPort(Number(e.target.value))}
            className="w-full bg-[#1e1e1e] border border-neutral-600 rounded px-2 py-1.5 text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-[11px] text-neutral-400 mb-1">SNI Host</label>
          <input
            value={sni}
            onChange={(e) => setSni(e.target.value)}
            className="w-full bg-[#1e1e1e] border border-neutral-600 rounded px-2 py-1.5 text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-[11px] text-neutral-400 mb-1">Max IPs / Threads</label>
          <div className="flex gap-1.5">
            <input
              type="number"
              value={maxScanCount}
              onChange={(e) => setMaxScanCount(Number(e.target.value))}
              className="w-1/2 bg-[#1e1e1e] border border-neutral-600 rounded px-2 py-1.5 text-sm text-white"
            />
            <input
              type="number"
              value={concurrency}
              onChange={(e) => setConcurrency(Number(e.target.value))}
              className="w-1/2 bg-[#1e1e1e] border border-neutral-600 rounded px-2 py-1.5 text-sm text-white"
            />
          </div>
        </div>
        <div className="flex items-end pb-1">
          <label className="flex items-center gap-2 text-sm text-neutral-200 cursor-pointer">
            <input
              type="checkbox"
              checked={checkCert}
              onChange={(e) => setCheckCert(e.target.checked)}
              className="accent-[#009966]"
            />
            Check TLS Cert
          </label>
        </div>
      </div>

      {provider === 'custom' && (
        <textarea
          value={customCidrs}
          onChange={(e) => setCustomCidrs(e.target.value)}
          rows={3}
          placeholder="Enter CIDRs or IPs (one per line)"
          className="w-full bg-[#1e1e1e] border border-neutral-700 rounded p-2 text-xs font-mono text-white"
        />
      )}

      <div className="space-y-1">
        <div className="flex justify-between text-xs text-neutral-400">
          <span>
            Scanned: {progress.scanned} / {progress.total} ({pct}%) — Working: {results.length}
          </span>
          <span className="flex items-center gap-3">
            <span className="flex items-center gap-1 text-emerald-400">
              <CheckCircle2 className="w-3.5 h-3.5" /> Match
            </span>
            <span className="flex items-center gap-1 text-amber-400">
              <AlertTriangle className="w-3.5 h-3.5" /> Valid TLS
            </span>
            <span className="flex items-center gap-1 text-rose-400">
              <XCircle className="w-3.5 h-3.5" /> Failed
            </span>
          </span>
        </div>
        <div className="w-full h-2 bg-[#1e1e1e] rounded overflow-hidden">
          <div className="h-full bg-[#009966] transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => copyList(results.filter((r) => r.certStatus === 'match'))}
          className="px-3 py-1 rounded bg-[#1565C0]/20 text-blue-300 border border-blue-700/40 text-xs flex items-center gap-1 cursor-pointer"
        >
          <Copy className="w-3.5 h-3.5" /> Copy Green
        </button>
        <button
          onClick={() => copyList(results.slice(0, 16))}
          className="px-3 py-1 rounded bg-[#009966]/20 text-emerald-300 border border-emerald-700/40 text-xs flex items-center gap-1 cursor-pointer"
        >
          <Copy className="w-3.5 h-3.5" /> Copy Top 16
        </button>
        <button
          onClick={() => copyList(results)}
          className="px-3 py-1 rounded bg-neutral-700 text-neutral-200 text-xs flex items-center gap-1 cursor-pointer"
        >
          <Copy className="w-3.5 h-3.5" /> Copy All
        </button>
        <button
          onClick={() => copyList(results, true)}
          className="px-3 py-1 rounded bg-[#6C22A6]/25 text-purple-300 border border-purple-700/40 text-xs flex items-center gap-1 cursor-pointer"
        >
          <Copy className="w-3.5 h-3.5" /> Copy JSON
        </button>
      </div>

      <div className="bg-[#2B2B2B] rounded border border-neutral-700 overflow-hidden">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#1e1e1e] text-neutral-400">
            <tr>
              <th className="p-2">IP Address</th>
              <th className="p-2">Latency</th>
              <th className="p-2">Colo</th>
              <th className="p-2">Cert Status</th>
              <th className="p-2">Issuer</th>
            </tr>
          </thead>
          <tbody>
            {results.map((r, i) => (
              <tr
                key={`${r.ip}-${i}`}
                onClick={() => copyList([r])}
                className="border-t border-neutral-700/50 hover:bg-neutral-700/30 cursor-pointer"
              >
                <td className="p-2 font-mono text-white">
                  {r.ip}:{r.port}
                </td>
                <td className="p-2 text-[#009966] font-semibold">{r.latencyMs} ms</td>
                <td className="p-2 text-[#f97910]">{r.colo || '-'}</td>
                <td className="p-2">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] ${
                      r.certStatus === 'match'
                        ? 'bg-emerald-900/60 text-emerald-300'
                        : r.certStatus === 'valid'
                        ? 'bg-amber-900/60 text-amber-300'
                        : 'bg-rose-900/60 text-rose-300'
                    }`}
                  >
                    {r.certStatus}
                  </span>
                </td>
                <td className="p-2 text-neutral-400 truncate max-w-[200px]">{r.certDetail}</td>
              </tr>
            ))}
            {results.length === 0 && (
              <tr>
                <td colSpan={5} className="p-6 text-center text-neutral-500">
                  Press Start Scan to probe clean CDN IPs.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const DnsScannerView: React.FC<{
  onApplyDns: (dns: string, type: 'udp' | 'doh') => void;
  onNotify: (msg: string) => void;
}> = ({ onApplyDns, onNotify }) => {
  const [mode, setMode] = useState<'all' | 'udp' | 'doh'>('all');
  const [testDomain, setTestDomain] = useState('google.com');
  const [customServers, setCustomServers] = useState('');
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState({ scanned: 0, total: 0 });
  const [results, setResults] = useState<DnsScanResult[]>([]);
  const [logs, setLogs] = useState<string[]>(['Ready to scan Iranian & Global DNS / DoH servers...']);
  const startTimeRef = useRef<number>(0);
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    return window.mahsaApi.onDnsScanProgress((data) => {
      setProgress({ scanned: data.scanned, total: data.total });
      const r: DnsScanResult = data.result;
      setResults((prev) => {
        const next = [...prev, r];
        next.sort((a, b) => {
          if (a.status === 'ok' && b.status !== 'ok') return -1;
          if (a.status !== 'ok' && b.status === 'ok') return 1;
          return a.latencyMs - b.latencyMs;
        });
        return next;
      });
      setLogs((prev) => [
        ...prev.slice(-2),
        `[${r.type.toUpperCase()}] ${r.server} -> ${r.status === 'ok' ? `${r.latencyMs}ms (${r.resolvedIp || 'OK'})` : 'FAIL'}`,
      ]);
      setElapsedSec(Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000)));
    });
  }, []);

  const startScan = async () => {
    setResults([]);
    setScanning(true);
    startTimeRef.current = Date.now();
    setElapsedSec(0);
    setLogs(['Starting DNS scan...']);
    try {
      const final = await window.mahsaApi.startDnsScan({
        testDomain,
        mode,
        customServers,
        concurrency: 10,
        timeoutMs: 2500,
      });
      setResults(final);
    } finally {
      setScanning(false);
    }
  };

  const stopScan = async () => {
    await window.mahsaApi.stopDnsScan();
    setScanning(false);
  };

  const working = results.filter((r) => r.status === 'ok');
  const pct = progress.total > 0 ? Math.round((progress.scanned / progress.total) * 100) : 0;
  const hitRate = progress.scanned > 0 ? Math.round((working.length / progress.scanned) * 100) : 0;

  return (
    <div className="p-4 space-y-4 overflow-y-auto h-full">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">DNS Scanner</h2>
          <p className="text-xs text-neutral-400">Test UDP & DoH resolvers for reachability and latency</p>
        </div>
        <div className="flex gap-2">
          {!scanning ? (
            <button
              onClick={startScan}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded bg-[#009966] hover:bg-[#00b377] text-white text-sm font-medium cursor-pointer"
            >
              <Play className="w-4 h-4" /> Start DNS Scan
            </button>
          ) : (
            <button
              onClick={stopScan}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded bg-[#C11E1E] hover:bg-red-700 text-white text-sm font-medium cursor-pointer"
            >
              <Square className="w-4 h-4" /> Stop
            </button>
          )}
        </div>
      </div>

      {/* Radar Ring + Stats Card (matching activity_dns_scanner.xml) */}
      <div className="flex flex-col md:flex-row items-center gap-4 bg-[#2B2B2B] p-4 rounded border border-neutral-700">
        <SegmentedRing progress={pct} label={`${pct}%`} sublabel={`${progress.scanned}/${progress.total}`} />
        <div className="flex-1 grid grid-cols-2 sm:grid-cols-4 gap-3 w-full">
          <div className="bg-[#1e1e1e] p-2.5 rounded border border-neutral-700">
            <div className="text-[11px] text-neutral-400">Working DNS</div>
            <div className="text-lg font-bold text-[#009966]">{working.length}</div>
          </div>
          <div className="bg-[#1e1e1e] p-2.5 rounded border border-neutral-700">
            <div className="text-[11px] text-neutral-400">Hit Rate</div>
            <div className="text-lg font-bold text-[#f97910]">{hitRate}%</div>
          </div>
          <div className="bg-[#1e1e1e] p-2.5 rounded border border-neutral-700">
            <div className="text-[11px] text-neutral-400">Elapsed</div>
            <div className="text-lg font-bold text-white">{elapsedSec}s</div>
          </div>
          <div className="bg-[#1e1e1e] p-2.5 rounded border border-neutral-700">
            <div className="text-[11px] text-neutral-400">Best Latency</div>
            <div className="text-lg font-bold text-blue-400">
              {working[0] ? `${working[0].latencyMs} ms` : '-'}
            </div>
          </div>
        </div>
      </div>

      {/* 3-line monospace log strip */}
      <div className="bg-[#161616] border border-neutral-700 rounded p-2 font-mono text-[11px] text-emerald-400 h-16 overflow-hidden">
        {logs.map((l, i) => (
          <div key={i} className="truncate">
            {l}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-[#2B2B2B] p-3 rounded border border-neutral-700">
        <div>
          <label className="block text-[11px] text-neutral-400 mb-1">Protocol Mode</label>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as any)}
            className="w-full bg-[#1e1e1e] border border-neutral-600 rounded px-2 py-1.5 text-sm text-white"
          >
            <option value="all">All (UDP + DoH)</option>
            <option value="udp">UDP Only</option>
            <option value="doh">DoH Only</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] text-neutral-400 mb-1">Test Domain</label>
          <input
            value={testDomain}
            onChange={(e) => setTestDomain(e.target.value)}
            className="w-full bg-[#1e1e1e] border border-neutral-600 rounded px-2 py-1.5 text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-[11px] text-neutral-400 mb-1">Custom DNS (comma/line separated)</label>
          <input
            value={customServers}
            onChange={(e) => setCustomServers(e.target.value)}
            placeholder="e.g. 9.9.9.9, https://dns.google/resolve"
            className="w-full bg-[#1e1e1e] border border-neutral-600 rounded px-2 py-1.5 text-sm text-white"
          />
        </div>
      </div>

      <div className="flex gap-2">
        <button
          onClick={async () => {
            if (!working.length) return onNotify('No working DNS found yet');
            await window.mahsaApi.writeClipboard(working.map((w) => w.server).join('\n'));
            onNotify(`Copied ${working.length} working DNS servers`);
          }}
          className="px-3 py-1.5 rounded bg-neutral-700 hover:bg-neutral-600 text-xs text-white flex items-center gap-1.5 cursor-pointer"
        >
          <Copy className="w-3.5 h-3.5" /> Copy Working DNS
        </button>
        {working[0] && (
          <button
            onClick={() => onApplyDns(working[0].server, working[0].type)}
            className="px-3 py-1.5 rounded bg-[#009966] hover:bg-[#00b377] text-xs text-white cursor-pointer"
          >
            Apply Fastest ({working[0].server})
          </button>
        )}
      </div>

      <div className="bg-[#2B2B2B] rounded border border-neutral-700 overflow-hidden">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#1e1e1e] text-neutral-400">
            <tr>
              <th className="p-2">Name</th>
              <th className="p-2">Server</th>
              <th className="p-2">Type</th>
              <th className="p-2">Latency</th>
              <th className="p-2">Action</th>
            </tr>
          </thead>
          <tbody>
            {results.map((r, i) => (
              <tr key={`${r.server}-${i}`} className="border-t border-neutral-700/50 hover:bg-neutral-700/30">
                <td className="p-2 text-white">{r.name}</td>
                <td className="p-2 font-mono text-neutral-300">{r.server}</td>
                <td className="p-2 uppercase text-[#f97910]">{r.type}</td>
                <td className="p-2 font-semibold">
                  {r.status === 'ok' ? (
                    <span className="text-[#009966]">{r.latencyMs} ms</span>
                  ) : (
                    <span className="text-[#FF0099]">FAIL</span>
                  )}
                </td>
                <td className="p-2">
                  {r.status === 'ok' && (
                    <button
                      onClick={() => onApplyDns(r.server, r.type)}
                      className="text-blue-400 hover:underline cursor-pointer"
                    >
                      Use DNS
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
