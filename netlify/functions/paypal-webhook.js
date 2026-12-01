/**
 * Netlify Function: PayPal-Webhooks empfangen, prüfen und an Make weiterleiten.
 * Aufruf (von PayPal): POST /.netlify/functions/paypal-webhook
 *
 * Umgebungsvariablen: PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, PAYPAL_ENV,
 *                     PAYPAL_WEBHOOK_ID, MAKE_PAYPAL_EVENTS_URL
 *
 * Antwortverhalten:
 *   200  Ereignis verarbeitet, ignoriert oder Signatur ungültig (PayPal soll nicht wiederholen)
 *   500  vorübergehender Fehler (PayPal oder Make nicht erreichbar), PayPal wiederholt später
 */
const B = require('../lib/bestellung');
const paypal = require('../lib/paypal');

const EREIGNISSE = [
  'BILLING.SUBSCRIPTION.ACTIVATED',
  'BILLING.SUBSCRIPTION.CANCELLED',
  'BILLING.SUBSCRIPTION.SUSPENDED',
  'BILLING.SUBSCRIPTION.EXPIRED',
  'BILLING.SUBSCRIPTION.PAYMENT.FAILED',
  'PAYMENT.SALE.COMPLETED'
];

const ok = (info) => ({ statusCode: 200, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: true, info }) });
const spaeter = (info) => ({ statusCode: 500, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: false, info }) });

function header(headers, name) {
  const h = headers || {};
  return h[name] || h[name.toLowerCase()] || '';
}

// Vereinfachte Felder für Make
function vereinfache(evt) {
  const r = evt.resource || {};
  const istSale = evt.event_type === 'PAYMENT.SALE.COMPLETED';
  let betrag = '';
  if (istSale && r.amount) betrag = r.amount.total || r.amount.value || '';
  else if (r.billing_info && r.billing_info.last_failed_payment && r.billing_info.last_failed_payment.amount) betrag = r.billing_info.last_failed_payment.amount.value || '';
  else if (r.billing_info && r.billing_info.last_payment && r.billing_info.last_payment.amount) betrag = r.billing_info.last_payment.amount.value || '';
  return {
    ereignis: evt.event_type,
    paypal_subscription_id: istSale ? (r.billing_agreement_id || '') : (r.id || ''),
    bestellnummer: (istSale ? r.custom : r.custom_id) || '',
    betrag,
    zeitstempel: B.zeitstempel(evt.create_time ? new Date(evt.create_time) : new Date())
  };
}

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return { statusCode: 405, body: '' };

  const raw = event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString('utf8') : (event.body || '');
  let evt;
  try { evt = JSON.parse(raw); } catch (e) { return ok('kein JSON'); }

  const webhookId = process.env.PAYPAL_WEBHOOK_ID;
  const makeUrl = process.env.MAKE_PAYPAL_EVENTS_URL;
  if (!webhookId || !makeUrl || !paypal.konfiguriert()) {
    console.error('paypal-webhook: PAYPAL_WEBHOOK_ID, MAKE_PAYPAL_EVENTS_URL oder PayPal-Zugang fehlt');
    return spaeter('nicht konfiguriert');
  }

  // Signatur prüfen. Das Ereignis wird als Original-Text eingesetzt, damit die Prüfung nicht
  // an einer veränderten JSON-Formatierung scheitert.
  const h = event.headers;
  const pruefung = '{' +
    `"auth_algo":${JSON.stringify(header(h, 'paypal-auth-algo'))},` +
    `"cert_url":${JSON.stringify(header(h, 'paypal-cert-url'))},` +
    `"transmission_id":${JSON.stringify(header(h, 'paypal-transmission-id'))},` +
    `"transmission_sig":${JSON.stringify(header(h, 'paypal-transmission-sig'))},` +
    `"transmission_time":${JSON.stringify(header(h, 'paypal-transmission-time'))},` +
    `"webhook_id":${JSON.stringify(webhookId)},` +
    `"webhook_event":${raw}` +
  '}';

  let r;
  try {
    r = await paypal.api('POST', '/v1/notifications/verify-webhook-signature', pruefung);
  } catch (err) {
    console.error('paypal-webhook: Prüfung nicht möglich', err.message);
    return spaeter('PayPal nicht erreichbar');
  }
  if (!r.ok) {
    console.error('paypal-webhook: Prüfung fehlgeschlagen', r.status);
    return r.status >= 500 ? spaeter('PayPal-Fehler') : ok('Prüfung abgelehnt');
  }
  if (r.data.verification_status !== 'SUCCESS') {
    console.error('paypal-webhook: ungültige Signatur verworfen', evt.id);
    return ok('ungültig');
  }

  if (!EREIGNISSE.includes(evt.event_type)) return ok('ignoriert');

  const daten = vereinfache(evt);
  try {
    const res = await fetch(makeUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(daten),
      signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) throw new Error(`Make antwortet mit ${res.status}`);
  } catch (err) {
    console.error('paypal-webhook: Weiterleitung an Make fehlgeschlagen', daten.ereignis, daten.bestellnummer, err.message);
    return spaeter('Make nicht erreichbar');
  }
  return ok('weitergeleitet');
};

exports._intern = { vereinfache };
