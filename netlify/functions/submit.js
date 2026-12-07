/**
 * Netlify Function: Bestellung annehmen und an Make weiterleiten.
 * Aufruf: POST /.netlify/functions/submit  (JSON)
 *
 * Umgebungsvariablen (Netlify-Dashboard):
 *   MAKE_WEBHOOK_URL       Pflicht
 *   META_PIXEL_ID          optional (Fallback unten)
 *   META_CAPI_TOKEN        optional, wenn leer wird CAPI übersprungen
 *   PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, PAYPAL_ENV, PAYPAL_PLAN_ID   für Zahlungsart PayPal
 *   BREVO_API_KEY          Bestellbestätigung an den Kunden (fehlt er, geht die Bestellung trotzdem durch)
 */
const crypto = require('crypto');
const B = require('../lib/bestellung');
const paypal = require('../lib/paypal');
const { sendeBestaetigung } = require('../lib/bestaetigung');

const META_API_VERSION = 'v23.0'; // TODO: gelegentlich auf aktuelle Graph-API-Version prüfen
const PIXEL_ID_FALLBACK = '1277588763942941';
const TELEFON = '04847 8094700';

const sha256 = (v) => crypto.createHash('sha256').update(v).digest('hex');

function normTelefon(t) {
  let d = String(t || '').replace(/[^\d+]/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  else if (d.startsWith('00')) d = d.slice(2);
  else if (d.startsWith('0')) d = '49' + d.slice(1);
  return d.replace(/\D/g, '');
}

function normText(t) {
  return String(t || '').toLowerCase().trim()
    .replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss')
    .replace(/[^a-z]/g, '');
}

/* ---------- PayPal-Abo prüfen ---------- */
// Ergebnis: { ok: true, status, payerEmail, naechsteZahlung } | { ok: false, grund } | { ok: 'ungeprueft' }
async function pruefePayPal(d) {
  if (!/^I-[A-Z0-9]{6,40}$/.test(d.paypal_subscription_id)) return { ok: false, grund: 'id' };
  if (!B.BESTELLNUMMER_RE.test(d.bestellnummer)) return { ok: false, grund: 'bestellnummer' };
  let r;
  try {
    r = await paypal.api('GET', `/v1/billing/subscriptions/${encodeURIComponent(d.paypal_subscription_id)}`);
  } catch (err) {
    console.error('PayPal nicht erreichbar:', d.bestellnummer, err.message);
    return { ok: 'ungeprueft' };
  }
  if (r.status === 404) return { ok: false, grund: 'unbekannt' };
  if (!r.ok) {
    console.error('PayPal-Prüfung fehlgeschlagen:', d.bestellnummer, r.status);
    return { ok: 'ungeprueft' };
  }
  const s = r.data;
  if (!['ACTIVE', 'APPROVED'].includes(s.status)) return { ok: false, grund: `status ${s.status}` };
  if (process.env.PAYPAL_PLAN_ID && s.plan_id !== process.env.PAYPAL_PLAN_ID) return { ok: false, grund: 'plan' };
  if (s.custom_id !== d.bestellnummer) return { ok: false, grund: 'custom_id' };
  return {
    ok: true,
    status: s.status,
    payerEmail: (s.subscriber && s.subscriber.email_address) || '',
    naechsteZahlung: (s.billing_info && s.billing_info.next_billing_time) || ''
  };
}

/* ---------- Meta Conversions API ---------- */
async function sendeCapi({ token, pixelId, d, eventId, eventTime, ip, ua }) {
  let fbc = d.fbc;
  if (!fbc && d.fbclid) fbc = `fb.1.${Number(d.fbclid_ts) || eventTime * 1000}.${d.fbclid}`;

  const userData = {
    em: [sha256(d.email.toLowerCase())],
    ph: [sha256(normTelefon(d.telefon))],
    fn: [sha256(normText(d.vorname))],
    ln: [sha256(normText(d.nachname))],
    ct: [sha256(normText(d.ort))],
    zp: [sha256(d.plz)],
    country: [sha256('de')],
    client_user_agent: ua || undefined,
    client_ip_address: ip || undefined,
    fbc: fbc || undefined,
    fbp: d.fbp || undefined
  };

  const payload = {
    data: [{
      event_name: 'Lead',
      event_time: eventTime,
      event_id: eventId,
      action_source: 'website',
      event_source_url: d.page_url || undefined,
      user_data: userData,
      custom_data: { value: B.PREIS_PRO_KISTE * B.BEZAHLTE_KISTEN, currency: 'EUR', content_name: d.kiste }
    }]
  };

  const url = `https://graph.facebook.com/${META_API_VERSION}/${pixelId}/events?access_token=${encodeURIComponent(token)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(5000)
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`CAPI ${res.status}: ${text.slice(0, 300)}`);
  }
}

/* ---------- Handler ---------- */
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return B.json(405, { ok: false, message: 'Methode nicht erlaubt.' });

  const body = B.parseBody(event);
  if (!body) return B.json(400, { ok: false, message: 'Ungültige Anfrage.' });

  // Honeypot: Bots bekommen ein "ok", es wird aber nichts weitergeleitet
  if (B.str(body.website)) return B.json(200, { ok: true, bestellnummer: '' });

  const d = B.normalisiere(body);
  const fehler = B.validiere(d);
  if (Object.keys(fehler).length) {
    return B.json(422, { ok: false, message: 'Bitte prüf die markierten Felder.', fehler });
  }

  const webhook = process.env.MAKE_WEBHOOK_URL;
  if (!webhook) {
    console.error('MAKE_WEBHOOK_URL fehlt');
    return B.json(500, { ok: false, message: `Die Bestellung konnte gerade nicht gespeichert werden. Bitte ruf uns an: ${TELEFON}.` });
  }

  const jetzt = new Date();
  const istPayPal = d.zahlungsart === 'paypal';
  const sepa = d.zahlungsart === 'sepa';

  let pp = null;
  if (istPayPal) {
    pp = await pruefePayPal(d);
    if (pp.ok === false) {
      console.error('PayPal-Abo abgelehnt:', d.bestellnummer, pp.grund);
      return B.json(422, { ok: false, message: `Dein PayPal-Abo konnte nicht bestätigt werden. Bitte versuch es noch einmal oder ruf uns an: ${TELEFON}.` });
    }
  }

  // Bei PayPal steht die Bestellnummer schon im Abo (custom_id), sonst wird sie hier erzeugt
  const nr = istPayPal ? d.bestellnummer : B.bestellnummer(jetzt);

  // Flache Feldnamen für Make → Google Sheets. Neue Felder nur hinten anhängen.
  const bestellung = {
    bestellnummer: nr,
    zeitstempel: B.zeitstempel(jetzt),
    kiste: d.kiste,
    vorname: d.vorname,
    nachname: d.nachname,
    email: d.email,
    telefon: d.telefon,
    strasse: d.strasse,
    plz: d.plz,
    ort: d.ort,
    zahlungsart: B.ZAHLUNGSART_LABEL[d.zahlungsart],
    // Kein eigenes Feld: Kontoinhaber = Besteller, Mandat gilt mit dem Absenden als erteilt
    kontoinhaber: sepa ? `${d.vorname} ${d.nachname}` : '',
    iban: sepa ? d.iban : '',
    sepa_mandat: sepa ? 'ja' : '',
    lieferhinweis: d.lieferhinweis,
    preis_pro_kiste: B.PREIS_PRO_KISTE,
    angebot: B.ANGEBOT,
    utm_source: d.utm_source,
    utm_medium: d.utm_medium,
    utm_campaign: d.utm_campaign,
    utm_content: d.utm_content,
    fbclid: d.fbclid,
    // Phase 2: PayPal
    paypal_subscription_id: istPayPal ? d.paypal_subscription_id : '',
    paypal_status: istPayPal ? (pp.ok === true ? pp.status : 'UNGEPRUEFT') : '',
    paypal_payer_email: istPayPal && pp.ok === true ? pp.payerEmail : '',
    paypal_naechste_zahlung: istPayPal && pp.ok === true ? pp.naechsteZahlung : ''
  };

  try {
    const res = await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bestellung),
      signal: AbortSignal.timeout(10000)
    });
    if (!res.ok) throw new Error(`Make antwortet mit ${res.status}`);
  } catch (err) {
    // Keine Kundendaten ins Log schreiben
    console.error('Webhook fehlgeschlagen:', nr, err.message);
    const message = istPayPal
      ? `Dein PayPal-Abo ist angelegt, aber die Bestellung konnte nicht gespeichert werden. Bitte ruf uns kurz an (${TELEFON}) und nenn die Bestellnummer ${nr}.`
      : `Die Bestellung konnte gerade nicht gespeichert werden. Bitte versuch es gleich noch einmal oder ruf uns an: ${TELEFON}.`;
    return B.json(502, { ok: false, message, bestellnummer: istPayPal ? nr : undefined });
  }

  // Ab hier ist die Bestellung gespeichert. Bestellbestätigung und Meta CAPI laufen parallel;
  // keins von beiden darf die Bestellung scheitern lassen (Fehler werden nur geloggt).
  const aufgaben = [sendeBestaetigung(bestellung)];

  // Meta CAPI: nur mit Token und nur, wenn der Kunde dem Tracking zugestimmt hat
  const token = process.env.META_CAPI_TOKEN;
  if (token && d.consent_marketing && d.event_id) {
    const headers = event.headers || {};
    const ip = headers['x-nf-client-connection-ip'] || (headers['x-forwarded-for'] || '').split(',')[0].trim();
    aufgaben.push(sendeCapi({
      token,
      pixelId: process.env.META_PIXEL_ID || PIXEL_ID_FALLBACK,
      d,
      eventId: d.event_id,
      eventTime: Math.floor(jetzt.getTime() / 1000),
      ip,
      ua: headers['user-agent']
    }).catch((err) => console.error('CAPI fehlgeschlagen:', nr, err.message)));
  }

  await Promise.allSettled(aufgaben);

  return B.json(200, { ok: true, bestellnummer: nr });
};

// Für lokale Tests
exports._intern = { ibanGueltig: B.ibanGueltig, bestellnummer: B.bestellnummer, zeitstempel: B.zeitstempel, normTelefon, validiere: B.validiere };
