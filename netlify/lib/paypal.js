/**
 * Kleiner PayPal-REST-Client für die Netlify Functions und das Setup-Skript.
 * Umgebungsvariablen: PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, PAYPAL_ENV (sandbox | live)
 * PAYPAL_API_BASE ist nur für lokale Tests mit einer Simulation gedacht, in Netlify nicht setzen.
 */
const BASES = {
  sandbox: 'https://api-m.sandbox.paypal.com',
  live: 'https://api-m.paypal.com'
};

function umgebung() {
  return process.env.PAYPAL_ENV === 'live' ? 'live' : 'sandbox';
}

function apiBase() {
  return process.env.PAYPAL_API_BASE || BASES[umgebung()];
}

function konfiguriert() {
  return Boolean(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET);
}

// Token wird zwischengespeichert, solange die Function warm ist
let cache = { token: '', bis: 0 };

async function accessToken() {
  if (cache.token && Date.now() < cache.bis) return cache.token;
  const basic = Buffer.from(`${process.env.PAYPAL_CLIENT_ID}:${process.env.PAYPAL_CLIENT_SECRET}`).toString('base64');
  const res = await fetch(`${apiBase()}/v1/oauth2/token`, {
    method: 'POST',
    headers: { Authorization: `Basic ${basic}`, 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: 'grant_type=client_credentials',
    signal: AbortSignal.timeout(8000)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) throw new Error(`PayPal-Token fehlgeschlagen (${res.status})`);
  cache = { token: data.access_token, bis: Date.now() + Math.max(0, (Number(data.expires_in) || 300) - 60) * 1000 };
  return cache.token;
}

/**
 * Aufruf der PayPal-API. Gibt { status, ok, data } zurück, wirft nur bei Netzwerkfehlern.
 * body: Objekt (wird zu JSON) oder String (wird unverändert gesendet).
 */
async function api(method, pfad, body, extraHeaders = {}) {
  const token = await accessToken();
  const res = await fetch(`${apiBase()}${pfad}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...extraHeaders
    },
    body: body === undefined ? undefined : (typeof body === 'string' ? body : JSON.stringify(body)),
    signal: AbortSignal.timeout(10000)
  });
  const text = await res.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch (e) { data = { raw: text.slice(0, 500) }; }
  return { status: res.status, ok: res.ok, data };
}

module.exports = { umgebung, apiBase, konfiguriert, accessToken, api, _resetCache: () => { cache = { token: '', bis: 0 }; } };
