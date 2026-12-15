# MahsaNG Desktop (Windows)

Windows desktop client built by [naserme](https://github.com/naserme/MahsaNG-Desktop), inspired by [GFW-knocker/MahsaNG](https://github.com/GFW-knocker/MahsaNG), powered by Electron, React, TypeScript, Tailwind CSS, and Xray-core.

## Features
- **Protocols:** VMess, VLESS, Trojan, Shadowsocks, SOCKS5, WireGuard, Hysteria2, and Custom Xray JSON
- **Windows System Proxy:** Automatic Registry + WinINet refresh & System Tray control
- **IP Scanner:** Concurrent Cloudflare / Gcore / Fastly / Custom CIDR scanner with TLS handshake, SNI certificate verification, and `colo` detection
- **DNS Scanner:** Concurrent UDP & DoH resolver tester with live radar ring progress
- **MahsaNG Tools:** Free config fetcher, YouTube Serverless (TLS Fragment), Cloudflare WARP + WireGuard Noise generator, Telegram MTProto proxy fetcher
- **Core Controls:** Real Delay ping tester, TLS Fragment, Mux, FakeDNS, Bypass Iran & Ads Block routing, Subscriptions, and Live Logcat

## Development & Build
Place `xray.exe`, `geoip.dat`, and `geosite.dat` in `resources/bin/` before running:
```bash
npm install
npm run build
npm start
```

To build Windows NSIS installer and Portable `.exe`:
```bash
npm run dist
```
