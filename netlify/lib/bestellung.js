/**
 * Gemeinsame Logik für submit.js und create-subscription.js:
 * Angebot, Validierung, Bestellnummer, Zeitstempel.
 * Liegt bewusst außerhalb von netlify/functions, damit Netlify daraus keine eigene Function macht.
 */
const crypto = require('crypto');
const liefergebiet = require('../../liefergebiet.js');

// Preis pro Kiste in Euro (Endpreis inkl. MwSt.). WICHTIG: bei Änderung auch in main.js
// anpassen und für PayPal einen neuen Plan anlegen (scripts/paypal-setup.mjs).
const PREIS_PRO_KISTE = 30;
const BEZAHLTE_KISTEN = 5;
const ANGEBOT = '5+1';
const KISTEN = ['Regionalkiste', 'Mixkiste'];
const ZAHLUNGSARTEN = ['paypal', 'sepa', 'rechnung'];
const ZAHLUNGSART_LABEL = { paypal: 'PayPal', sepa: 'SEPA-Lastschrift', rechnung: 'Rechnung' };

const IBAN_LAENGEN = {
  AD: 24, AT: 20, BE: 16, BG: 22, CH: 21, CY: 28, CZ: 24, DE: 22, DK: 18, EE: 20, ES: 24,
  FI: 18, FR: 27, GB: 22, GR: 27, HR: 21, HU: 28, IE: 22, IS: 26, IT: 27, LI: 21, LT: 20,
  LU: 20, LV: 21, MC: 27, MT: 31, NL: 18, NO: 15, PL: 28, PT: 25, RO: 24, SE: 24, SI: 19,
  SK: 24, SM: 27
};

const BESTELLNUMMER_RE = /^SB-\d{8}-[A-Z2-9]{4}$/;

/* ---------- Helfer ---------- */
const json = (statusCode, body) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  body: JSON.stringify(body)
});

const str = (v, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

function cleanIban(v) { return String(v || '').replace(/[^0-9a-z]/gi, '').toUpperCase(); }

function ibanGueltig(raw) {
  const iban = cleanIban(raw);
  if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]{8,30}$/.test(iban)) return false;
  const len = IBAN_LAENGEN[iban.slice(0, 2)];
  if (!len || iban.length !== len) return false;
  const umgestellt = iban.slice(4) + iban.slice(0, 4);
  let rest = 0;
  for (const ch of umgestellt) {
    const ziffern = /[A-Z]/.test(ch) ? String(ch.charCodeAt(0) - 55) : ch;
    for (const z of ziffern) rest = (rest * 10 + Number(z)) % 97;
  }
  return rest === 1;
}

function berlinTeile(date) {
  const parts = new Intl.DateTimeFormat('de-DE', {
    timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
  }).formatToParts(date);
  const p = {};
  parts.forEach(({ type, value }) => { p[type] = value; });
  return p;
}

function bestellnummer(date = new Date()) {
  const p = berlinTeile(date);
  const zeichen = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // ohne verwechselbare Zeichen
  let suffix = '';
  const bytes = crypto.randomBytes(4);
  for (let i = 0; i < 4; i++) suffix += zeichen[bytes[i] % zeichen.length];
  return `SB-${p.year}${p.month}${p.day}-${suffix}`;
}

function zeitstempel(date = new Date()) {
  const p = berlinTeile(date);
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`;
}

function parseBody(event) {
  try {
    const raw = event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString('utf8') : (event.body || '{}');
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

/* ---------- Formulardaten normalisieren ---------- */
function normalisiere(body) {
  return {
    kiste: str(body.kiste, 40),
    vorname: str(body.vorname, 80),
    nachname: str(body.nachname, 80),
    email: str(body.email, 200).toLowerCase(),
    telefon: str(body.telefon, 40),
    strasse: str(body.strasse, 150),
    plz: str(body.plz, 10),
    ort: str(body.ort, 100),
    zahlungsart: str(body.zahlungsart, 20),
    iban: cleanIban(body.iban).slice(0, 34),
    lieferhinweis: str(body.lieferhinweis, 500),
    agb: str(body.agb, 5),
    utm_source: str(body.utm_source),
    utm_medium: str(body.utm_medium),
    utm_campaign: str(body.utm_campaign),
    utm_content: str(body.utm_content),
    fbclid: str(body.fbclid, 500),
    fbclid_ts: str(String(body.fbclid_ts || ''), 20),
    event_id: str(body.event_id, 64),
    consent_marketing: body.consent_marketing === true,
    fbp: str(body.fbp, 200),
    fbc: str(body.fbc, 600),
    page_url: str(body.page_url, 1000),
    // nur PayPal
    bestellnummer: str(body.bestellnummer, 20),
    paypal_subscription_id: str(body.paypal_subscription_id, 50)
  };
}

/* ---------- Validierung ---------- */
function validiere(d) {
  const f = {};
  if (!KISTEN.includes(d.kiste)) f.kiste = 'Bitte wähl eine Kiste aus.';
  if (!d.vorname) f.vorname = 'Bitte gib deinen Vornamen ein.';
  if (!d.nachname) f.nachname = 'Bitte gib deinen Nachnamen ein.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email)) f.email = 'Bitte gib eine gültige E-Mail-Adresse ein.';
  if (d.telefon.replace(/\D/g, '').length < 6) f.telefon = 'Bitte gib eine gültige Telefonnummer ein.';
  if (!d.strasse) f.strasse = 'Bitte gib Straße und Hausnummer ein.';
  if (!/^\d{5}$/.test(d.plz)) f.plz = 'Die PLZ hat 5 Ziffern.';
  else if (!liefergebiet.beliefert(d.plz)) f.plz = liefergebiet.MELDUNG;
  if (!d.ort) f.ort = 'Bitte gib deinen Ort ein.';
  if (!ZAHLUNGSARTEN.includes(d.zahlungsart)) f.zahlungsart = 'Bitte wähl eine Zahlungsart.';
  if (d.zahlungsart === 'sepa' && !ibanGueltig(d.iban)) f.iban = 'Diese IBAN ist ungültig. Bitte prüf sie noch einmal.';
  if (d.agb !== 'ja') f.agb = 'Bitte bestätige AGB und Datenschutz.';
  return f;
}

module.exports = {
  PREIS_PRO_KISTE, BEZAHLTE_KISTEN, ANGEBOT, KISTEN, ZAHLUNGSARTEN, ZAHLUNGSART_LABEL, BESTELLNUMMER_RE,
  json, str, cleanIban, ibanGueltig, bestellnummer, zeitstempel, parseBody, normalisiere, validiere
};
