import { app, BrowserWindow, clipboard, ipcMain, Menu, nativeImage, shell, Tray } from 'electron';
import * as crypto from 'crypto';
import * as https from 'https';
import * as path from 'path';
import {
  createYoutubeServerlessProfile,
  fetchAnnouncements,
  fetchDonorConfigs,
  fetchFreeConfigs,
  fetchTelegramProxies,
  generateWarpProfile,
} from './mahsaApis';
import { runDnsScanner, runIpScanner, stopDnsScan, stopIpScan } from './scanners';
import { store } from './store';
import { AppSettings, DnsScanOptions, IpScanOptions, ProfileItem, SubscriptionItem } from './types';
import { parseBatchConfigs } from './uriParser';
import {
  disableWindowsSystemProxy,
  enableWindowsSystemProxy,
  isAdministrator,
  relaunchAsAdmin,
} from './windowsProxy';
import { xrayManager } from './xrayManager';

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;

function getIconPath(): string {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'icon.png');
  }
  return path.join(app.getAppPath(), 'resources', 'icon.png');
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1120,
    height: 760,
    minWidth: 900,
    minHeight: 620,
    title: 'MahsaNG',
    icon: getIconPath(),
    backgroundColor: '#252525',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.setMenuBarVisibility(false);

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(app.getAppPath(), 'dist', 'index.html'));
  }

  mainWindow.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      mainWindow?.hide();
    }
  });
}

function setupTray(): void {
  const icon = nativeImage.createFromPath(getIconPath()).resize({ width: 16, height: 16 });
  tray = new Tray(icon);
  tray.setToolTip('MahsaNG Desktop');
  const updateMenu = (connected: boolean) => {
    const menu = Menu.buildFromTemplate([
      { label: 'Show MahsaNG', click: () => mainWindow?.show() },
      { label: connected ? 'Status: Connected' : 'Status: Disconnected', enabled: false },
      { type: 'separator' },
      {
        label: 'Disconnect',
        enabled: connected,
        click: async () => {
          await xrayManager.stop();
          await disableWindowsSystemProxy();
        },
      },
      {
        label: 'Quit MahsaNG',
        click: () => {
          isQuitting = true;
          app.quit();
        },
      },
    ]);
    tray?.setContextMenu(menu);
  };
  updateMenu(false);
  tray.on('double-click', () => mainWindow?.show());

  xrayManager.setCallbacks(
    (line) => mainWindow?.webContents.send('vpn:log', line),
    (connected) => {
      updateMenu(connected);
      mainWindow?.webContents.send('vpn:statusChanged', connected);
    }
  );
}

function fetchUrlText(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    https
      .get(url, { timeout: 12000, headers: { 'User-Agent': 'MahsaNG-Desktop/1.8.5' } }, (res) => {
        if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          fetchUrlText(res.headers.location).then(resolve, reject);
          return;
        }
        let data = '';
        res.setEncoding('utf-8');
        res.on('data', (c) => (data += c));
        res.on('end', () => resolve(data));
      })
      .on('error', reject);
  });
}

function registerIpc(): void {
  // Profiles
  ipcMain.handle('profiles:list', () => store.getProfiles());

  ipcMain.handle('profiles:importText', (_, text: string, subId = '', subRemarks = '') => {
    const imported = parseBatchConfigs(text, subId, subRemarks);
    const existing = store.getProfiles();
    const merged = [...imported, ...existing];
    store.saveProfiles(merged);
    return merged;
  });

  ipcMain.handle('profiles:save', (_, profile: ProfileItem) => {
    const list = store.getProfiles();
    const idx = list.findIndex((p) => p.id === profile.id);
    if (idx >= 0) list[idx] = profile;
    else list.unshift(profile);
    store.saveProfiles(list);
    return list;
  });

  ipcMain.handle('profiles:delete', (_, id: string) => {
    const list = store.getProfiles().filter((p) => p.id !== id);
    store.saveProfiles(list);
    return list;
  });

  ipcMain.handle('profiles:deleteAll', () => {
    store.saveProfiles([]);
    return [];
  });

  ipcMain.handle('profiles:deleteDuplicates', () => {
    const list = store.getProfiles();
    const seen = new Set<string>();
    const deduped: ProfileItem[] = [];
    for (const p of list) {
      const key = `${p.configType}|${p.address}|${p.port}|${p.parsed?.id || p.parsed?.password || p.parsed?.auth || ''}`;
      if (!seen.has(key)) {
        seen.add(key);
        deduped.push(p);
      }
    }
    store.saveProfiles(deduped);
    return deduped;
  });

  ipcMain.handle('profiles:deleteInvalid', () => {
    const list = store.getProfiles().filter((p) => p.delay === null || p.delay > 0);
    store.saveProfiles(list);
    return list;
  });

  ipcMain.handle('profiles:exportAll', () => {
    return store
      .getProfiles()
      .map((p) => p.rawUri)
      .join('\n');
  });

  ipcMain.handle('profiles:testDelay', async (_, id: string) => {
    const list = store.getProfiles();
    const profile = list.find((p) => p.id === id);
    if (!profile) return -1;
    const settings = store.getSettings();
    const delay = await xrayManager.testRealDelay(profile, settings, 20810 + Math.floor(Math.random() * 500));
    profile.delay = delay;
    store.saveProfiles(list);
    mainWindow?.webContents.send('profiles:delayUpdated', { id, delay });
    return delay;
  });

  ipcMain.handle('profiles:testAllDelays', async (_, ids: string[]) => {
    const list = store.getProfiles();
    const settings = store.getSettings();
    const targets = ids.map((id) => list.find((item) => item.id === id)).filter((x): x is ProfileItem => Boolean(x));
    const results = await xrayManager.testBatchDelays(targets, settings, (id, delay) => {
      const item = list.find((p) => p.id === id);
      if (item) item.delay = delay;
      mainWindow?.webContents.send('profiles:delayUpdated', { id, delay });
    });
    store.saveProfiles(list);
    return results;
  });

  ipcMain.handle('profiles:sortByDelay', () => {
    const list = store.getProfiles();
    list.sort((a, b) => {
      const da = a.delay && a.delay > 0 ? a.delay : 999999;
      const db = b.delay && b.delay > 0 ? b.delay : 999999;
      return da - db;
    });
    store.saveProfiles(list);
    return list;
  });

  // Subscriptions
  ipcMain.handle('subs:list', () => store.getSubscriptions());

  ipcMain.handle('subs:save', (_, sub: SubscriptionItem) => {
    const list = store.getSubscriptions();
    const idx = list.findIndex((s) => s.id === sub.id);
    if (idx >= 0) list[idx] = sub;
    else list.push({ ...sub, id: sub.id || crypto.randomUUID() });
    store.saveSubscriptions(list);
    return list;
  });

  ipcMain.handle('subs:delete', (_, id: string) => {
    const subs = store.getSubscriptions().filter((s) => s.id !== id);
    store.saveSubscriptions(subs);
    const profiles = store.getProfiles().filter((p) => p.subId !== id);
    store.saveProfiles(profiles);
    return subs;
  });

  ipcMain.handle('subs:updateAll', async () => {
    const subs = store.getSubscriptions().filter((s) => s.enabled);
    let profiles = store.getProfiles();
    let updated = 0;
    let totalConfigs = 0;
    for (const sub of subs) {
      try {
        const raw = await fetchUrlText(sub.url);
        const parsed = parseBatchConfigs(raw, sub.id, sub.remarks);
        if (parsed.length > 0) {
          profiles = [...parsed, ...profiles.filter((p) => p.subId !== sub.id)];
          sub.lastUpdated = Date.now();
          sub.count = parsed.length;
          updated++;
          totalConfigs += parsed.length;
        }
      } catch {
        // skip failed sub
      }
    }
    store.saveSubscriptions(store.getSubscriptions().map((s) => subs.find((u) => u.id === s.id) || s));
    store.saveProfiles(profiles);
    return { updated, totalConfigs };
  });

  // Settings
  ipcMain.handle('settings:get', () => store.getSettings());
  ipcMain.handle('settings:save', async (_, patch: Partial<AppSettings>) => {
    const prev = store.getSettings();
    const next = store.saveSettings(patch);
    if (patch.proxyMode && patch.proxyMode !== prev.proxyMode && xrayManager.isRunning()) {
      if (patch.proxyMode === 'tun' || prev.proxyMode === 'tun') {
        // Switching to/from TUN requires restarting core
        const sel = store.getProfiles().find((p) => p.id === next.selectedProfileId);
        if (sel) {
          await xrayManager.stop();
          await disableWindowsSystemProxy();
          await xrayManager.start(sel, next).catch(() => {});
        }
      } else if (patch.proxyMode === 'system' && next.httpPort > 0) {
        await enableWindowsSystemProxy(next.httpPort);
      } else if (patch.proxyMode === 'manual') {
        await disableWindowsSystemProxy();
      }
    }
    return next;
  });

  // VPN
  ipcMain.handle('vpn:connect', async (_, profileId: string) => {
    try {
      const profiles = store.getProfiles();
      const profile = profiles.find((p) => p.id === profileId);
      if (!profile) return { ok: false, error: 'Profile not found' };
      const settings = store.getSettings();
      store.saveSettings({ selectedProfileId: profileId });
      await xrayManager.start(profile, settings);
      if (settings.proxyMode === 'system' && settings.httpPort > 0) {
        await enableWindowsSystemProxy(settings.httpPort);
      } else {
        await disableWindowsSystemProxy();
      }
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('vpn:disconnect', async () => {
    await xrayManager.stop();
    await disableWindowsSystemProxy();
  });

  ipcMain.handle('vpn:status', () => ({ connected: xrayManager.isRunning() }));
  ipcMain.handle('vpn:isAdmin', () => isAdministrator());
  ipcMain.handle('vpn:relaunchAdmin', () => {
    isQuitting = true;
    relaunchAsAdmin(app.getAppPath(), app.isPackaged);
    app.quit();
  });

  // Logs
  ipcMain.handle('logs:get', () => xrayManager.getLogs());
  ipcMain.handle('logs:clear', () => xrayManager.clearLogs());

  // MahsaNG APIs
  ipcMain.handle('mahsa:fetchFreeConfigs', async () => {
    const res = await fetchFreeConfigs();
    if (res.profiles.length > 0) {
      const existing = store.getProfiles().filter((p) => p.subId !== 'mahsa-free');
      store.saveProfiles([...res.profiles, ...existing]);
    }
    return res;
  });

  ipcMain.handle('mahsa:fetchAnnouncements', () => fetchAnnouncements());

  ipcMain.handle('mahsa:addYoutubeServerless', () => {
    const yt = createYoutubeServerlessProfile();
    const existing = store.getProfiles();
    const merged = [yt, ...existing];
    store.saveProfiles(merged);
    return merged;
  });

  ipcMain.handle('mahsa:generateWarp', async (_, opts) => {
    const warp = await generateWarpProfile(opts || {});
    const existing = store.getProfiles();
    store.saveProfiles([warp, ...existing]);
    return warp;
  });

  ipcMain.handle('mahsa:fetchTelegramProxies', () => fetchTelegramProxies());

  ipcMain.handle('mahsa:fetchDonorConfigs', async (_, donorInput: string) => {
    const res = await fetchDonorConfigs(donorInput);
    if (res.profiles.length > 0) {
      const existing = store.getProfiles();
      store.saveProfiles([...res.profiles, ...existing]);
    }
    return res;
  });

  // Scanners
  ipcMain.handle('scanner:ipStart', (_, opts: IpScanOptions) =>
    runIpScanner(opts, (data) => mainWindow?.webContents.send('scanner:ipProgress', data))
  );
  ipcMain.handle('scanner:ipStop', () => stopIpScan());

  ipcMain.handle('scanner:dnsStart', (_, opts: DnsScanOptions) =>
    runDnsScanner(opts, (data) => mainWindow?.webContents.send('scanner:dnsProgress', data))
  );
  ipcMain.handle('scanner:dnsStop', () => stopDnsScan());

  // Utils
  ipcMain.handle('clipboard:read', () => clipboard.readText());
  ipcMain.handle('clipboard:write', (_, text: string) => clipboard.writeText(text));
  ipcMain.handle('shell:openExternal', (_, url: string) => shell.openExternal(url));
}

app.whenReady().then(() => {
  registerIpc();
  setupTray();
  createWindow();
});

app.on('before-quit', async () => {
  isQuitting = true;
  await xrayManager.stop();
  await disableWindowsSystemProxy();
});

app.on('window-all-closed', () => {
  // Keep in tray unless quitting
});
