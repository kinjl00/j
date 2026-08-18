# متغیرهای محیطی

تمام مقادیر واقعی را با `wrangler secret put <NAME>` تنظیم کنید. فایل `.env.example` فقط برای نشان‌دادن نام متغیرها است و نباید به‌عنوان منبع secret استفاده شود.

## ضروری

| متغیر | توضیح |
|---|---|
| `BOT_TOKEN` | توکن ربات تلگرام از BotFather |
| `ADMIN_ID` | شناسه عددی ادمین |
| `BOT_USERNAME` | نام کاربری ربات، بدون `@` |
| `CARD_NUMBER` | شماره کارت پرداخت |
| `CARD_OWNER` | نام صاحب کارت |
| `SUPPORT_USERNAME` | نام کاربری پشتیبانی، بدون `@` |
| `NL_COOKIE` | کوکی پنل master هلند |
| `US_COOKIE` | کوکی پنل آمریکا |
| `SG_COOKIE` | کوکی پنل سنگاپور |
| `NODE_ID_US` | شناسه node پنل آمریکا |
| `NODE_ID_SG` | شناسه node پنل سنگاپور |

## توصیه‌شده

| متغیر | توضیح |
|---|---|
| `TELEGRAM_WEBHOOK_SECRET` | رشته تصادفی برای تأیید وب‌هوک تلگرام |

## اختیاری (V10+)

| متغیر | توضیح |
|---|---|
| `TR_COOKIE` / `NODE_ID_TR` | اعتبارنامه و شناسه node ترکیه |
| `DE_COOKIE` / `NODE_ID_DE` | اعتبارنامه و شناسه node آلمان |

## نمونهٔ تنظیم secret

```bash
wrangler secret put BOT_TOKEN
wrangler secret put TELEGRAM_WEBHOOK_SECRET
```

پس از چرخش token یا cookie، secret را دوباره تنظیم و Worker را redeploy کنید.
