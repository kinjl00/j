/**
 * Cloudflare Worker entry point — V9 integration scaffold.
 *
 * The requested V9 business logic was not included with this repository.
 * This worker intentionally provides only safe operational endpoints until
 * Telegram handlers, KV models, and VPN panel client code are supplied.
 */

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/") {
      return json({ service: "vpn-bot", status: "ok" });
    }

    if (request.method === "GET" && url.pathname === "/health") {
      return json({ status: "ok", kvConfigured: Boolean(env.KV) });
    }

    if (request.method === "POST" && url.pathname === "/webhook") {
      const expectedSecret = env.TELEGRAM_WEBHOOK_SECRET;
      const suppliedSecret = request.headers.get("X-Telegram-Bot-Api-Secret-Token");
      if (expectedSecret && suppliedSecret !== expectedSecret) {
        return new Response("Unauthorized", { status: 401 });
      }

      // Acknowledge updates promptly. Implement V9 update dispatch here once
      // its source code and panel API contract are available.
      return json({ ok: true });
    }

    return new Response("Not found", { status: 404 });
  },

  async scheduled(_event, _env, _ctx) {
    // Reserve the configured six-hour cron for expiry and usage notifications.
    // Implement the V9 job after the data model is available.
  },
};

function json(body, init = {}) {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: { "content-type": "application/json; charset=utf-8", ...(init.headers || {}) },
  });
}
