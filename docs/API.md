# API پنل

این سند قرارداد پیشنهادی لایهٔ اتصال Worker به پنل VPN است. آدرس‌ها و فرمت‌های دقیق به نسخهٔ پنل RVG وابسته‌اند؛ مقادیر واقعی cookie یا نشانی پنل را در این مخزن قرار ندهید.

## اصول اتصال

- درخواست‌ها فقط از Worker به API پنل ارسال می‌شوند.
- اعتبارنامه‌ها از Worker Secrets خوانده می‌شوند.
- برای هر پاسخ ناموفق، وضعیت HTTP و یک شناسهٔ قابل‌ردیابی در KV log شود؛ cookie، لینک اشتراک و دادهٔ شخصی در لاگ ثبت نشود.
- قبل از ایجاد یا تغییر سرویس، شناسهٔ کاربر، پلن، حجم و مدت اعتبارسنجی شوند.

## عملیات موردنیاز V9

| عملیات | روش پیشنهادی | ورودی‌های اصلی | خروجی موردانتظار |
|---|---|---|---|
| ساخت کاربر/اشتراک | `POST` | نام کاربری، حجم، انقضا، node | شناسه سرویس و لینک subscription |
| دریافت سرویس | `GET` | شناسه سرویس | وضعیت، مصرف و تاریخ انقضا |
| تمدید سرویس | `PATCH` یا `POST` | شناسه، مدت | سرویس به‌روزشده |
| افزایش حجم | `PATCH` یا `POST` | شناسه، حجم | سرویس به‌روزشده |
| حذف/غیرفعال‌سازی | `DELETE` یا `PATCH` | شناسه | تأیید عملیات |
| دریافت مصرف | `GET` | شناسه سرویس | مصرف و سقف حجم |

## نمونهٔ امن (شبه‌کد)

```js
const response = await fetch(`${panelBaseUrl}/users`, {
  method: "POST",
  headers: {
    "content-type": "application/json",
    cookie: env.NL_COOKIE,
  },
  body: JSON.stringify(payload),
});

if (!response.ok) throw new Error(`Panel request failed: ${response.status}`);
```

## وب‌هوک تلگرام

مسیر پیش‌فرض Worker: `POST /webhook`

در صورت تنظیم `TELEGRAM_WEBHOOK_SECRET`، همان مقدار را هنگام `setWebhook` با پارامتر `secret_token` بفرستید. Worker باید هدر `X-Telegram-Bot-Api-Secret-Token` را پیش از پردازش هر update بررسی کند.
