#!/usr/bin/env node
/**
 * Einmaliges Setup: legt bei PayPal das Produkt und den Abo-Plan "5+1" an und gibt die Plan-ID aus.
 * Läuft NUR lokal, nie beim Deploy.
 *
 * Aufruf im Repo-Ordner (eins von beiden):
 *   netlify dev:exec node scripts/paypal-setup.mjs      (holt die Variablen aus Netlify)
 *   node scripts/paypal-setup.mjs                       (liest eine lokale .env)
 *
 * Benötigt: PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, PAYPAL_ENV (sandbox | live)
 * Danach die ausgegebene Plan-ID in Netlify als PAYPAL_PLAN_ID eintragen.
 * Einmal mit Sandbox-Daten ausführen, später einmal mit Live-Daten.
 */
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const hier = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

// .env lesen, falls vorhanden und die Variablen nicht schon gesetzt sind
const envDatei = join(hier, '..', '.env');
if (existsSync(envDatei)) {
  for (const zeile of readFileSync(envDatei, 'utf8').split(/\r?\n/)) {
    const m = zeile.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const paypal = require('../netlify/lib/paypal.js');
const { PREIS_PRO_KISTE, BEZAHLTE_KISTEN } = require('../netlify/lib/bestellung.js');

function abbruch(text, details) {
  console.error(`\n✗ ${text}`);
  if (details) console.error(JSON.stringify(details, null, 2));
  process.exit(1);
}

if (!paypal.konfiguriert()) abbruch('PAYPAL_CLIENT_ID und PAYPAL_CLIENT_SECRET fehlen.');

const env = paypal.umgebung();
console.log(`PayPal-Umgebung: ${env.toUpperCase()} (${paypal.apiBase()})`);
if (env === 'live') console.log('Achtung: LIVE. Der Plan wird im echten PayPal-Konto angelegt.');

// 1. Token holen (Test der Zugangsdaten)
try { await paypal.accessToken(); } catch (e) { abbruch('Anmeldung bei PayPal fehlgeschlagen. Client ID und Secret prüfen.', e.message); }
console.log('✓ Anmeldung bei PayPal ok');

// 2. Produkt anlegen. Kategorie ist optional; lehnt PayPal sie ab, wird ohne Kategorie angelegt.
const produkt = {
  name: "Söth's Biokiste 5+1",
  description: '6 Biokisten, nur 5 bezahlen. Wöchentliche Lieferung.',
  type: 'PHYSICAL',
  category: 'FOOD_RETAIL_AND_SERVICE'
};
let r = await paypal.api('POST', '/v1/catalogs/products', produkt, { Prefer: 'return=representation' });
if (!r.ok && r.status === 400) {
  const { category, ...ohneKategorie } = produkt;
  console.log('Hinweis: Kategorie abgelehnt, lege Produkt ohne Kategorie an.');
  r = await paypal.api('POST', '/v1/catalogs/products', ohneKategorie, { Prefer: 'return=representation' });
}
if (!r.ok) abbruch(`Produkt konnte nicht angelegt werden (${r.status}).`, r.data);
const produktId = r.data.id;
console.log(`✓ Produkt angelegt: ${produktId}`);

// 3. Plan anlegen: 30 € pro Woche, genau 5 Zahlungen, danach endet das Abo. Keine Steuer obendrauf.
const preis = PREIS_PRO_KISTE.toFixed(2);
r = await paypal.api('POST', '/v1/billing/plans', {
  product_id: produktId,
  name: '5+1 Biokiste wöchentlich',
  description: `${BEZAHLTE_KISTEN} Zahlungen à ${preis} €, die 6. Kiste ist gratis`,
  status: 'ACTIVE',
  billing_cycles: [{
    tenure_type: 'REGULAR',
    sequence: 1,
    frequency: { interval_unit: 'WEEK', interval_count: 1 },
    total_cycles: BEZAHLTE_KISTEN,
    pricing_scheme: { fixed_price: { value: preis, currency_code: 'EUR' } }
  }],
  payment_preferences: {
    auto_bill_outstanding: true,
    setup_fee: { value: '0', currency_code: 'EUR' },
    setup_fee_failure_action: 'CONTINUE',
    payment_failure_threshold: 1
  }
}, { Prefer: 'return=representation' });
if (!r.ok) abbruch(`Plan konnte nicht angelegt werden (${r.status}).`, r.data);

console.log(`✓ Plan angelegt: ${r.data.name}, Status ${r.data.status}`);
console.log('\n========================================');
console.log(`PAYPAL_PLAN_ID (${env}):  ${r.data.id}`);
console.log('========================================');
console.log('Diese ID in Netlify unter Environment variables als PAYPAL_PLAN_ID eintragen.\n');
