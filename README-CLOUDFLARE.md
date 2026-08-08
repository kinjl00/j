# آموزش کامل نصب و انتشار پنل JJ روی Cloudflare Workers

این راهنما پروژه را از GitHub روی Cloudflare Workers منتشر می‌کند. خروجی مورد استفاده **`workers.js`** است و به Railway، Python یا Volume نیاز ندارد.

> **قبل از شروع:** برای این روش باید یک حساب Cloudflare داشته باشید. اگر ندارید، در [Cloudflare](https://dash.cloudflare.com/sign-up) حساب بسازید. استفاده از دامنه اختصاصی اختیاری است؛ Cloudflare ابتدا یک آدرس `workers.dev` می‌دهد.

---

## نتیجه‌ای که در پایان می‌گیرید

بعد از اتمام مراحل، آدرس‌هایی شبیه موارد زیر دارید:

- `https://jj.YOUR-SUBDOMAIN.workers.dev/login` — ورود مدیر
- `https://jj.YOUR-SUBDOMAIN.workers.dev/dashboard` — پنل JJ
- `https://jj.YOUR-SUBDOMAIN.workers.dev/health` — بررسی فعال‌بودن سرویس

نام نهایی آدرس ممکن است با توجه به نام حساب Cloudflare شما کمی متفاوت باشد.

---

## مرحله ۱ — نصب Node.js

Wrangler با Node.js اجرا می‌شود.

1. به [nodejs.org](https://nodejs.org/) بروید.
2. نسخه **LTS** را دانلود و نصب کنید.
3. پس از نصب، یک ترمینال جدید باز کنید و این دستور را بزنید:

```bash
node --version
npm --version
```

اگر برای هر دو دستور شماره نسخه نمایش داده شد، این مرحله درست انجام شده است.

### باز کردن ترمینال

| سیستم‌عامل | روش پیشنهادی |
|---|---|
| Windows | منوی Start → جست‌وجوی **PowerShell** → باز کردن آن |
| macOS | Applications → Utilities → **Terminal** |
| Linux | برنامه **Terminal** |

---

## مرحله ۲ — دریافت پروژه از GitHub

اگر هنوز پروژه را روی کامپیوتر ندارید، در ترمینال این دستورها را اجرا کنید. به جای `USERNAME` نام کاربری GitHub خودتان را بگذارید؛ اگر پروژه را Fork کرده‌اید، باید Fork خودتان را دریافت کنید.

```bash
git clone https://github.com/USERNAME/j.git
cd j
```

اگر Git نصب نیست، می‌توانید در صفحه GitHub پروژه روی **Code → Download ZIP** بزنید، فایل را Extract کنید و ترمینال را داخل همان پوشه باز کنید.

### مطمئن شوید در پوشه صحیح هستید

این دستور را اجرا کنید:

```bash
ls
```

در Windows PowerShell هم می‌توانید بزنید:

```powershell
dir
```

باید فایل‌های `workers.js` و `wrangler.toml` را در فهرست ببینید.

---

## مرحله ۳ — نصب Wrangler و ورود به حساب Cloudflare

### نصب Wrangler

دقیقاً این دستور را در ترمینال اجرا کنید:

```bash
npm install -g wrangler
```

معنی آن:

- `npm` ابزار نصب پکیج‌های Node.js است.
- `install -g` یعنی Wrangler برای همه پوشه‌ها روی سیستم نصب شود.
- `wrangler` ابزار رسمی Cloudflare برای انتشار Worker است.

پس از پایان نصب، بررسی کنید که نصب شده است:

```bash
wrangler --version
```

اگر شماره نسخه نمایش داده شد، درست نصب شده است.

### اگر خطای Permission / Access denied دیدید

**Windows:** PowerShell را با گزینه **Run as Administrator** باز کنید و دوباره دستور نصب را اجرا کنید.

**macOS / Linux:** ابتدا این روش بدون نصب سراسری را امتحان کنید؛ در تمام دستورهای بعدی به جای `wrangler` بنویسید `npx wrangler`:

```bash
npx wrangler --version
```

مثلاً `wrangler login` تبدیل می‌شود به:

```bash
npx wrangler login
```

### ورود به Cloudflare

حالا اجرا کنید:

```bash
wrangler login
```

1. مرورگر به‌صورت خودکار باز می‌شود. اگر باز نشد، لینکی که در ترمینال نمایش داده می‌شود را کپی و در مرورگر باز کنید.
2. وارد حساب Cloudflare خود شوید.
3. صفحه اجازه دسترسی Wrangler را تأیید کنید (**Allow**).
4. به ترمینال برگردید؛ باید پیام موفقیت ورود را ببینید.

برای اطمینان از اتصال، این دستور را اجرا کنید:

```bash
wrangler whoami
```

باید ایمیل یا نام حساب Cloudflare شما نمایش داده شود.

> **امنیت:** مرورگر ورود را انجام می‌دهد؛ رمز Cloudflare را در ترمینال، فایل پروژه یا GitHub وارد نکنید.

---

## مرحله ۴ — ساخت فضای ذخیره‌سازی KV

پنل JJ برای نگه‌داشتن لینک‌ها، مصرف و رمز تغییرکرده پنل به یک فضای KV نیاز دارد. در حالی که داخل پوشه پروژه هستید، اجرا کنید:

```bash
wrangler kv namespace create JJ_STORE
```

خروجی شبیه این خواهد بود:

```toml
[[kv_namespaces]]
binding = "JJ_STORE"
id = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
```

فایل `wrangler.toml` را با VS Code یا یک ویرایشگر متن باز کنید و مقدار نمونه را با شناسه واقعی جایگزین کنید:

**قبل از تغییر:**

```toml
id = "REPLACE_WITH_YOUR_KV_NAMESPACE_ID"
```

**بعد از تغییر:**

```toml
id = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
```

نکات مهم:

- فقط مقدار داخل کوتیشن `id` را تغییر دهید.
- `binding = "JJ_STORE"` را تغییر ندهید؛ Worker به همین نام نیاز دارد.
- فایل `wrangler.toml` را ذخیره کنید.

---

## مرحله ۵ — تعیین رمز پنل و کلید نشست

این دو مقدار Secret هستند: روی Cloudflare ذخیره می‌شوند اما داخل GitHub یا فایل‌های پروژه قرار نمی‌گیرند.

### ۵-۱. رمز ورود پنل

اجرا کنید:

```bash
wrangler secret put ADMIN_PASSWORD
```

ترمینال از شما مقدار می‌خواهد. رمز دلخواه ورود به پنل JJ را بنویسید و Enter بزنید. هنگام تایپ، چیزی روی صفحه دیده نمی‌شود؛ این طبیعی است.

### ۵-۲. کلید امنیتی نشست

اجرا کنید:

```bash
wrangler secret put SESSION_SECRET
```

برای این مقدار یک متن تصادفی و طولانی وارد کنید؛ مثلاً حداقل 32 کاراکتر شامل حروف، عدد و نشانه. این مقدار رمز ورود پنل نیست و نباید با کسی به اشتراک گذاشته شود.

نمونه ساخت کلید تصادفی در macOS/Linux:

```bash
openssl rand -base64 48
```

خروجی دستور را کپی کنید و به عنوان مقدار `SESSION_SECRET` وارد کنید.

> این دو دستور را قبل از deploy اجرا کنید. با اجرای مجدد آن‌ها می‌توانید Secret قبلی را جایگزین کنید.

---

## مرحله ۶ — انتشار Worker

حالا فقط این دستور را بزنید:

```bash
wrangler deploy
```

در پایان، Wrangler آدرس Worker را نمایش می‌دهد. آن را باز کنید و به مسیر زیر بروید:

```text
https://YOUR-WORKER.workers.dev/login
```

با رمزی که برای `ADMIN_PASSWORD` تعیین کردید وارد شوید. سپس در `/dashboard` لینک VLESS بسازید.

اگر از شما درباره فعال‌سازی `workers.dev` سؤال شد، آن را تأیید کنید تا Cloudflare یک آدرس آزمایشی رایگان برای Worker بسازد.

---

## مرحله ۷ — اتصال دامنه اختصاصی (اختیاری ولی پیشنهادی)

برای استفاده از دامنه خودتان:

1. دامنه باید در حساب Cloudflare شما اضافه شده باشد و DNS آن از Cloudflare عبور کند.
2. وارد Cloudflare Dashboard شوید.
3. از منوی **Workers & Pages**، Worker با نام **jj** را باز کنید.
4. وارد **Settings → Domains & Routes** شوید.
5. گزینه **Add → Custom Domain** را انتخاب کنید.
6. نام دلخواه، مثلاً `jj.example.com` را وارد و تأیید کنید.

پس از فعال‌شدن TLS، پنل در آدرس `https://jj.example.com/dashboard` در دسترس است و لینک‌های VLESS نیز خودکار با همین دامنه ساخته می‌شوند.

---

## به‌روزرسانی نسخه بعدی از GitHub

هر بار که فایل‌های پروژه را در GitHub یا کامپیوتر تغییر دادید، داخل پوشه پروژه اجرا کنید:

```bash
git pull
wrangler deploy
```

اگر فقط کد تغییر کرده باشد، KV، لینک‌های ساخته‌شده و Secretها حذف نمی‌شوند.

---

## تست محلی قبل از انتشار (اختیاری)

برای اجرای نسخه توسعه روی کامپیوتر:

```bash
wrangler dev
```

Wrangler یک آدرس محلی نمایش می‌دهد. این حالت برای بررسی پنل مناسب است؛ برای اتصال واقعی VLESS و دامنه TLS از نسخه deploy‌شده استفاده کنید.

---

## خطاهای رایج

### `wrangler: command not found`

ترمینال را ببندید و دوباره باز کنید، سپس `wrangler --version` را امتحان کنید. اگر مشکل باقی بود، از این روش استفاده کنید:

```bash
npx wrangler login
npx wrangler kv namespace create JJ_STORE
npx wrangler deploy
```

### خطای `Missing JJ_STORE KV binding`

شناسه KV در `wrangler.toml` تنظیم نشده یا نام binding تغییر کرده است. مرحله ۴ را دوباره انجام دهید و مطمئن شوید `binding = "JJ_STORE"` است.

### خطای ورود به پنل یا رمز اشتباه

رمز را مجدداً تعریف کنید و Worker را دوباره منتشر کنید:

```bash
wrangler secret put ADMIN_PASSWORD
wrangler deploy
```

### تغییرات را در Worker نمی‌بینم

ابتدا مطمئن شوید فایل را ذخیره کرده‌اید، سپس دوباره اجرا کنید:

```bash
wrangler deploy
```

مرورگر را با Ctrl+F5 (Windows/Linux) یا Cmd+Shift+R (macOS) رفرش کنید.

---

## محدودیت‌های نسخه Worker

- VLESS روی WebSocket در `/ws/{uuid}` پشتیبانی می‌شود.
- XHTTP، HTTP Proxy، ربات تلگرام، آمار اتصال زنده، محدودیت IP و محدودیت سرعت از نسخه FastAPI/Railway منتقل نشده‌اند، چون به پردازش دائمی و وضعیت اتصال سمت سرور نیاز دارند.
- KV در سطح جهانی eventual-consistency دارد؛ برای شمارش دقیق سهمیه در ترافیک بسیار بالا، معماری Durable Objects لازم است.
- سیاست‌ها و محدودیت‌های TCP outbound و WebSocket Cloudflare را پیش از استفاده عملی بررسی کنید و فقط به مقصدهای مجاز متصل شوید.
