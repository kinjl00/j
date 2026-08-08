// X4G for Cloudflare Workers
// Bind a KV namespace named X4G_STORE in wrangler.toml.
// Required secret: ADMIN_PASSWORD. Optional secret: SESSION_SECRET.
// Enable the `nodejs_compat` compatibility flag for the Buffer-free Worker below.
import { connect } from 'cloudflare:sockets';

const STATE_KEY = 'x4g:state';
const SESSION_COOKIE = 'x4g_session';
const DAY = 24 * 60 * 60;

const json = (value, status = 200, headers = {}) => new Response(JSON.stringify(value), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', ...headers },
});
const text = (value, status = 200, headers = {}) => new Response(value, {
  status, headers: { 'content-type': 'text/plain; charset=utf-8', ...headers },
});
const b64 = (value) => btoa(String.fromCharCode(...new TextEncoder().encode(value)));
const base64url = (bytes) => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
const unbase64url = (s) => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/') + '='.repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0));
const enc = new TextEncoder();
const dec = new TextDecoder();

function uuid() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`;
}
function now() { return new Date().toISOString(); }
function hostOf(request) { return new URL(request.url).hostname; }
function fmt(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(2)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}
function allowed(link) {
  return !!link && link.active !== false && (!link.expires_at || Date.now() < Date.parse(link.expires_at)) &&
    (!link.limit_bytes || link.used_bytes < link.limit_bytes);
}
async function state(env) {
  return (await env.X4G_STORE.get(STATE_KEY, 'json')) || { links: {}, password: null, updated_at: now() };
}
async function save(env, data) { data.updated_at = now(); await env.X4G_STORE.put(STATE_KEY, JSON.stringify(data)); }
async function hash(value) {
  const a = await crypto.subtle.digest('SHA-256', enc.encode(value));
  return [...new Uint8Array(a)].map(x => x.toString(16).padStart(2, '0')).join('');
}
async function key(env) {
  // SESSION_SECRET should be set in production; password still avoids an unsigned cookie.
  return crypto.subtle.importKey('raw', enc.encode(env.SESSION_SECRET || env.ADMIN_PASSWORD || 'change-me'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}
async function makeSession(env) {
  const payload = base64url(enc.encode(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 365 * DAY, n: crypto.randomUUID() })));
  const sig = base64url(new Uint8Array(await crypto.subtle.sign('HMAC', await key(env), enc.encode(payload))));
  return `${payload}.${sig}`;
}
async function authenticated(request, env) {
  const token = (request.headers.get('cookie') || '').split(';').map(x => x.trim()).find(x => x.startsWith(`${SESSION_COOKIE}=`))?.slice(SESSION_COOKIE.length + 1);
  if (!token || !token.includes('.')) return false;
  const [payload, signature] = token.split('.');
  try {
    const ok = await crypto.subtle.verify('HMAC', await key(env), unbase64url(signature), enc.encode(payload));
    return ok && JSON.parse(dec.decode(unbase64url(payload))).exp > Date.now() / 1000;
  } catch { return false; }
}
function vless(link, id, host) {
  const protocol = link.protocol === 'xhttp' ? 'xhttp' : 'ws';
  const path = protocol === 'ws' ? `/ws/${id}` : `/xhttp-siz10/${id}`;
  const q = new URLSearchParams({ encryption: 'none', security: 'tls', type: protocol, host, path, sni: host, fp: link.fingerprint || 'chrome', alpn: link.alpn || (protocol === 'ws' ? 'http/1.1' : 'h2,http/1.1') });
  if (protocol === 'xhttp') q.set('mode', 'auto');
  return `vless://${id}@${host}:${link.port || 443}?${q.toString()}#${encodeURIComponent(`X4G-${link.label || ''}`)}`;
}
function publicLink(link, id, host) {
  return { uuid: id, ...link, active: allowed(link), expired: !!link.expires_at && Date.now() >= Date.parse(link.expires_at), used_fmt: fmt(link.used_bytes || 0), limit_fmt: link.limit_bytes ? fmt(link.limit_bytes) : '∞', vless_link: vless(link, id, host), raw_sub_url: `https://${host}/sub/${id}`, sub_url: `https://${host}/p/${id}` };
}
function parseVless(data) {
  const b = data instanceof ArrayBuffer ? new Uint8Array(data) : new Uint8Array(data);
  if (b.length < 24) throw new Error('VLESS header is too short');
  let p = 17 + b[17];
  const command = b[p++]; const port = (b[p++] << 8) | b[p++]; const type = b[p++]; let address;
  if (type === 1) { address = `${b[p++]}.${b[p++]}.${b[p++]}.${b[p++]}`; }
  else if (type === 2) { const n = b[p++]; address = dec.decode(b.slice(p, p + n)); p += n; }
  else if (type === 3) { const parts = []; for (let i = 0; i < 8; i++) { parts.push(((b[p++] << 8) | b[p++]).toString(16)); } address = `[${parts.join(':')}]`; }
  else throw new Error('Unsupported address type');
  if (command !== 1) throw new Error('Only TCP VLESS requests are supported');
  return { address, port, payload: b.slice(p) };
}
function wsMessage(ws) { return new Promise((resolve, reject) => { ws.addEventListener('message', e => resolve(e.data), { once: true }); ws.addEventListener('close', () => reject(new Error('WebSocket closed')), { once: true }); ws.addEventListener('error', () => reject(new Error('WebSocket error')), { once: true }); }); }

async function websocketTunnel(request, env, ctx, id) {
  if ((request.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') return text('WebSocket upgrade required', 426);
  const s = await state(env), link = s.links[id];
  if (!allowed(link)) return text('Not authorized', 403);
  const pair = new WebSocketPair(), client = pair[0], server = pair[1]; server.accept();
  ctx.waitUntil((async () => {
    let socket;
    try {
      const first = await wsMessage(server);
      const target = parseVless(first);
      socket = connect({ hostname: target.address.replace(/^\[|\]$/g, ''), port: target.port });
      const writer = socket.writable.getWriter();
      if (target.payload.length) await writer.write(target.payload);
      const readToWs = (async () => { let firstResponse = true; const reader = socket.readable.getReader(); while (true) { const { value, done } = await reader.read(); if (done) break; server.send(firstResponse ? new Uint8Array([0, 0, ...value]).buffer : value); firstResponse = false; } })();
      const wsToWrite = (async () => { while (true) { const data = await wsMessage(server); await writer.write(data instanceof ArrayBuffer ? new Uint8Array(data) : enc.encode(data)); } })();
      await Promise.race([readToWs, wsToWrite]);
      try { await writer.close(); } catch {}
    } catch (error) { try { server.close(1011, String(error.message || error).slice(0, 120)); } catch {} }
    finally { try { socket?.close(); } catch {} }
  })());
  return new Response(null, { status: 101, webSocket: client });
}

function dashboard() { return `<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>X4G · Cloudflare</title><style>body{margin:0;background:#0b1020;color:#e9eeff;font:14px system-ui;padding:24px}main{max-width:980px;margin:auto}button,input,select{padding:10px;border-radius:8px;border:1px solid #334;background:#151d35;color:inherit}button{cursor:pointer;background:#3974ff;border:0}form,.card{background:#121a30;padding:16px;border-radius:12px;margin:14px 0}input{margin:4px;width:150px}.row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}code{display:block;word-break:break-all;color:#9cbcff;margin-top:8px}.muted{color:#9aa7c7}</style><main><h1>⚡ X4G روی Cloudflare Workers</h1><p class="muted">مدیریت کانفیگ‌های VLESS WebSocket</p><form id="create-form" class="row"><input name="label" placeholder="نام لینک" required><input name="limit_value" type="number" min="0" placeholder="حجم GB (۰=نامحدود)"><input name="expires_days" type="number" min="0" placeholder="روز اعتبار"><button>ساخت لینک</button></form><div id="links"></div></main><script>const api=async(u,o={})=>{let r=await fetch(u,{headers:{'content-type':'application/json'},...o});if(!r.ok)throw Error(await r.text());return r.json()};async function load(){let d=await api('/api/links');links.innerHTML=d.links.map(l=>'<div class=card><b>'+l.label+'</b> · '+(l.active?'فعال':'غیرفعال')+' · '+l.used_fmt+' / '+l.limit_fmt+'<code>'+l.vless_link+'</code><div class=row><button onclick="navigator.clipboard.writeText(\\''+l.vless_link.replaceAll("'","\\\\'")+"\\')">کپی</button><a href="/p/'+l.uuid+'" target=_blank>صفحه عمومی</a><button onclick="toggle(\\''+l.uuid+'\\','+(!l.active)+')">'+(l.active?'غیرفعال':'فعال')+'</button><button onclick="del(\\''+l.uuid+'\\')">حذف</button></div></div>').join('')||'<p>هنوز لینکی ساخته نشده است.</p>'}document.getElementById('create-form').onsubmit=async e=>{e.preventDefault();let x=Object.fromEntries(new FormData(e.target));await api('/api/links',{method:'POST',body:JSON.stringify(x)});e.target.reset();load()};async function toggle(id,active){await api('/api/links/'+id,{method:'PATCH',body:JSON.stringify({active})});load()}async function del(id){if(confirm('حذف شود؟')){await api('/api/links/'+id,{method:'DELETE'});load()}}load().catch(()=>location='/login')</script></html>`; }
function loginPage() { return `<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{background:#0b1020;color:#fff;font:16px system-ui;display:grid;place-items:center;height:90vh}form{background:#121a30;padding:30px;border-radius:14px}input,button{display:block;padding:12px;margin:10px 0;border-radius:8px;border:0}button{background:#3974ff;color:#fff;width:100%}</style><form id=f><h2>X4G ورود مدیر</h2><input type=password name=password placeholder="رمز عبور" required><button>ورود</button><div id=e></div></form><script>f.onsubmit=async x=>{x.preventDefault();let r=await fetch('/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(f)))});if(r.ok)location='/dashboard';else e.textContent='رمز اشتباه است'}</script></html>`; }

export default {
  async fetch(request, env, ctx) {
    if (!env.X4G_STORE) return text('Missing X4G_STORE KV binding. See README-CLOUDFLARE.md.', 500);
    const url = new URL(request.url), path = url.pathname, method = request.method;
    if (path.startsWith('/ws/')) return websocketTunnel(request, env, ctx, path.split('/').pop());
    if (path === '/') return json({ service: 'X4G', platform: 'Cloudflare Workers', status: 'active' });
    if (path === '/health') return json({ status: 'ok', platform: 'cloudflare-workers' });
    if (path === '/login') return new Response(loginPage(), { headers: { 'content-type': 'text/html; charset=utf-8' } });
    if (path === '/dashboard') return (await authenticated(request, env)) ? new Response(dashboard(), { headers: { 'content-type': 'text/html; charset=utf-8' } }) : Response.redirect(new URL('/login', request.url), 302);
    if (path === '/api/login' && method === 'POST') { const body = await request.json(); const s = await state(env); const passwordHash = s.password || await hash(env.ADMIN_PASSWORD || 'X4GKING'); if (await hash(String(body.password || '')) !== passwordHash) return json({ detail: 'رمز عبور اشتباه است' }, 401); const token = await makeSession(env); return json({ ok: true }, 200, { 'set-cookie': `${SESSION_COOKIE}=${token}; Max-Age=${365 * DAY}; HttpOnly; Secure; SameSite=Lax; Path=/` }); }
    if (path === '/api/logout' && method === 'POST') return json({ ok: true }, 200, { 'set-cookie': `${SESSION_COOKIE}=; Max-Age=0; HttpOnly; Secure; SameSite=Lax; Path=/` });
    if (path === '/api/me') return json({ authenticated: await authenticated(request, env) });
    if (path.startsWith('/sub/') && method === 'GET') { const id = path.split('/').pop(), s = await state(env), link = s.links[id]; if (!allowed(link)) return json({ detail: 'not found or inactive' }, 404); return text(b64(vless(link, id, hostOf(request))), 200, { 'profile-title': encodeURIComponent(link.label || 'X4G') }); }
    if (path.startsWith('/p/') && method === 'GET') { const id = path.split('/').pop(); return new Response(`<!doctype html><meta charset=utf-8><title>X4G</title><script>fetch('/api/public/sub/${id}').then(r=>r.json()).then(x=>document.body.innerHTML='<pre style="white-space:pre-wrap;word-break:break-all">'+x.links[0].vless_link+'</pre>')</script>`, { headers: { 'content-type': 'text/html; charset=utf-8' } }); }
    if (path.startsWith('/api/public/sub/') && method === 'GET') { const id = path.split('/').pop(), s = await state(env), link = s.links[id]; return link ? json({ name: link.label, links: [publicLink(link, id, hostOf(request))] }) : json({ detail: 'not found' }, 404); }
    if (!(await authenticated(request, env))) return json({ detail: 'unauthorized' }, 401);
    if (path === '/api/links' && method === 'GET') { const s = await state(env), host = hostOf(request); return json({ links: Object.entries(s.links).map(([id, link]) => publicLink(link, id, host)).sort((a,b) => b.created_at.localeCompare(a.created_at)) }); }
    if (path === '/api/links' && method === 'POST') { const body = await request.json(), s = await state(env), id = uuid(), gb = Number(body.limit_value || 0), days = Number(body.expires_days || 0); s.links[id] = { label: String(body.label || 'لینک جدید').slice(0, 60), limit_bytes: gb > 0 ? Math.floor(gb * 1024 ** 3) : 0, used_bytes: 0, active: true, created_at: now(), expires_at: days > 0 ? new Date(Date.now() + days * DAY * 1000).toISOString() : null, protocol: 'vless-ws', fingerprint: 'chrome', port: 443 }; await save(env, s); return json(publicLink(s.links[id], id, hostOf(request)), 201); }
    const match = path.match(/^\/api\/links\/([\w-]+)$/);
    if (match && method === 'PATCH') { const s = await state(env), link = s.links[match[1]]; if (!link) return json({ detail: 'not found' }, 404); const body = await request.json(); for (const k of ['label', 'active', 'note', 'fingerprint', 'alpn']) if (k in body) link[k] = body[k]; if (body.reset_usage) link.used_bytes = 0; await save(env, s); return json({ ok: true }); }
    if (match && method === 'DELETE') { const s = await state(env); if (!s.links[match[1]]) return json({ detail: 'not found' }, 404); delete s.links[match[1]]; await save(env, s); return json({ ok: true }); }
    if (path === '/api/change-password' && method === 'POST') { const body = await request.json(), s = await state(env); const current = s.password || await hash(env.ADMIN_PASSWORD || 'X4GKING'); if (await hash(String(body.current_password || '')) !== current || String(body.new_password || '').length < 4) return json({ detail: 'invalid password' }, 400); s.password = await hash(body.new_password); await save(env, s); return json({ ok: true }); }
    return json({ detail: 'not found' }, 404);
  }
};
