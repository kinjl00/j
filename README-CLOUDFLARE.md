# راه‌اندازی X4G روی Cloudflare Workers

این نسخه در فایل **`workers.js`** برای Cloudflare Workers بازنویسی شده است و جای اجرای Railway/FastAPI را می‌گیرد.

## تفاوت‌های مهم با نسخه Railway

- ترابرد **VLESS روی WebSocket** در مسیر `/ws/{uuid}` پشتیبانی می‌شود و از `cloudflare:sockets` برای اتصال TCP خروجی استفاده می‌کند.
- داده‌های پنل و کانفیگ‌ها در **Cloudflare KV** نگه‌داری می‌شوند؛ دیگر `DATA_DIR` و Volume ندارید.
- رابط مدیریت سبک در `/dashboard` و APIهای ساخت، حذف، فعال/غیرفعال، اشتراک و تغییر رمز وجود دارد.
- **XHTTP، HTTP Proxy، ربات تلگرام، آمار اتصال زنده، محدودیت IP و محدودیت سرعت** عمداً منتقل نشده‌اند. این قابلیت‌ها به پردازش‌های طولانی‌مدت، وضعیت حافظه‌ای و جریان‌های درخواست مستقل FastAPI وابسته‌اند و Workers معمولی محیط معادل و پایدار برای آن‌ها نیست. برای آن‌ها باید معماری جداگانه با Durable Objects/Queue طراحی شود.
- KV در سطح جهانی eventual-consistency دارد؛ بنابراین برای شمارش ترافیک/سهمیه‌ی دقیق در تونل پرترافیک مناسب نیست. این خروجی برای مدیریت لینک و تونل WS ساده است. برای سهمیه‌ی دقیق از Durable Object استفاده کنید.

## ۱. نصب Wrangler و ورود

```bash
npm install -g wrangler
wrangler login
```

## ۲. ساخت KV

```bash
cd /path/to/repository
wrangler kv namespace create X4G_STORE
```

شناسه‌ای که دستور برمی‌گرداند را جای مقدار `id` در `wrangler.toml` بگذارید.

## ۳. تنظیم Secretها

رمز پنل و کلید مستقل امضای نشست را فقط به‌شکل Secret ذخیره کنید:

```bash
wrangler secret put ADMIN_PASSWORD
wrangler secret put SESSION_SECRET
```

برای `SESSION_SECRET` یک رشتهٔ تصادفی طولانی وارد کنید. اگر آن را تنظیم نکنید، رمز پنل به‌عنوان fallback برای امضای کوکی استفاده می‌شود که برای محیط production توصیه نمی‌شود.

## ۴. انتشار

```bash
wrangler deploy
```

بعد از انتشار:

- `https://YOUR-WORKER.workers.dev/login` — ورود به پنل
- `https://YOUR-WORKER.workers.dev/dashboard` — مدیریت لینک‌ها
- `https://YOUR-WORKER.workers.dev/health` — health check

برای دامنهٔ اختصاصی، Worker را در داشبورد Cloudflare به route یا Custom Domain متصل کنید. دامنه باید روی Cloudflare باشد و TLS فعال داشته باشد، زیرا لینک VLESS با `security=tls` ساخته می‌شود.

## توسعه محلی

```bash
wrangler dev
```

برای اجرای محلی هم KV و secretها را از Wrangler تنظیم کنید. فایل‌های Python قبلی حذف نشده‌اند تا نسخه Railway همچنان در دسترس باشد؛ Cloudflare تنها از `workers.js` استفاده می‌کند.

## نکتهٔ شبکه

Cloudflare محدودیت‌ها و سیاست‌های خودش را برای TCP outbound و WebSocket اعمال می‌کند. قبل از استفادهٔ عملی، سازگاری مقصدها و سیاست‌های به‌روز Cloudflare را بررسی کنید. از این Worker فقط برای ترافیک و مقصدهایی استفاده کنید که مجاز به دسترسی به آن‌ها هستید.
