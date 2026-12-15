<div dir="rtl">

# MahsaNG Desktop (نسخه ویندوز)

کلاینت دسکتاپ ویندوزی **MahsaNG** با رابط کاربری الهام‌گرفته از نسخه اندروید [GFW-knocker/MahsaNG](https://github.com/GFW-knocker/MahsaNG)، توسعه‌یافته توسط [naserme](https://github.com/naserme/MahsaNG-Desktop) با استفاده از **Electron، React، TypeScript، Tailwind CSS** و هسته **Xray-core**.

---

## ✨ امکانات اصلی

- **پشتیبانی از پروتکل‌های متنوع:** `VMess`، `VLESS`، `Trojan`، `Shadowsocks`، `SOCKS5`، `WireGuard`، `Hysteria2` و کانفیگ‌های سفارشی `Custom Xray JSON`
- **پروکسی خودکار ویندوز:** تنظیم و پاک‌سازی اتوماتیک **Windows System Proxy** به همراه آیکون **System Tray**
- **تست پینگ واقعی (Real Delay):** تست دسته‌ای سریع درون یک پروسس `xray.exe` با بررسی اتصال واقعی
- **اسکنر IP (IP Scanner):** اسکن همزمان رنج‌های Cloudflare، Gcore، Fastly و رنج دلخواه (Custom CIDR) با بررسی TLS Handshake، تطابق SNI گواهی و نمایش دیتاسنتر (`colo`)
- **اسکنر DNS (DNS Scanner):** اسکن همزمان سرورهای UDP و DoH (ایرانی و بین‌المللی) با نمودار راداری زنده و اعمال سریع‌ترین DNS
- **ابزارهای اختصاصی MahsaNG:**
  - دریافت خودکار کانفیگ‌های رایگان (`get config`)
  - دریافت کانفیگ اهداکننده (**Donor Config**) از طریق کد، لینک سابسکریپشن یا متن کانفیگ
  - ساخت کانفیگ **YouTube Serverless** با `TLS Fragment`
  - تولیدکننده کانفیگ **Cloudflare WARP** همراه با پارامترهای `WireGuard Noise`
  - دریافت لیست پروکسی‌های زنده **Telegram MTProto** (بدون نیاز به فیلترشکن)
- **تنظیمات پیشرفته هسته:** `TLS Fragment`، `Mux`، `FakeDNS`، مسدودسازی تبلیغات (`Ads Block`)، دور زدن سایت‌های ایرانی (`Bypass Iran`)، مدیریت سابسکریپشن‌ها و مشاهده لاگ زنده (`Logcat`)

---

## 📥 دانلود و نصب (ویندوز ۶۴ بیتی)

آخرین نسخه را می‌توانید از بخش **[Releases](https://github.com/naserme/MahsaNG-Desktop/releases/latest)** دریافت کنید:

1. **نسخه نصبی (`MahsaNG Setup x.y.z.exe`):** نصب استاندارد در ویندوز با ایجاد میانبر در دسکتاپ و منوی استارت.
2. **نسخه پرتابل (`MahsaNG x.y.z.exe`):** فایل تک‌اجرایی بدون نیاز به نصب.

---

## 🛠️ اجرا و بیلد از سورس (برای توسعه‌دهندگان)

پیش از اجرا، فایل‌های `xray.exe`، `geoip.dat` و `geosite.dat` را در مسیر `resources/bin/` قرار دهید:

```bash
npm install
npm run build
npm start
```

برای ساخت فایل‌های نصبی (NSIS) و پرتابل (Portable `.exe`):

```bash
npm run dist
```

---

## 🔗 لینک‌ها

- **مخزن نسخه ویندوز:** [naserme/MahsaNG-Desktop](https://github.com/naserme/MahsaNG-Desktop)
- **مخزن نسخه اندروید:** [GFW-knocker/MahsaNG](https://github.com/GFW-knocker/MahsaNG)
- **کانال تلگرام مهسانت:** [@mahsa_net](https://t.me/mahsa_net)

</div>
