/**
 * Netlify Function: PayPal-Abo anlegen (JavaScript SDK v6 erwartet, dass der Server das Abo erzeugt).
 * Aufruf: POST /.netlify/functions/create-subscription  (JSON mit den Formulardaten)
 *
 * Prüft vorher das komplette Formular inkl. Liefergebiet, damit kein Abo für eine
 * ungültige Bestellung entsteht. Erzeugt die Bestellnummer und hängt sie als custom_id ans Abo.
 * Antwort: { ok: true, subscriptionId, bestellnummer }
 */
const B = require('../lib/bestellung');
const paypal = require('../lib/paypal');

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return B.json(405, { ok: false, message: 'Methode nicht erlaubt.' });

  const body = B.parseBody(event);
  if (!body) return B.json(400, { ok: false, message: 'Ungültige Anfrage.' });
  if (B.str(body.website)) return B.json(400, { ok: false, message: 'Ungültige Anfrage.' }); // Honeypot

  const d = B.normalisiere({ ...body, zahlungsart: 'paypal' });
  const fehler = B.validiere(d);
  if (Object.keys(fehler).length) {
    return B.json(422, { ok: false, message: 'Bitte prüf die markierten Felder.', fehler });
  }

  const planId = process.env.PAYPAL_PLAN_ID;
  if (!paypal.konfiguriert() || !planId) {
    console.error('PayPal ist nicht konfiguriert (Client ID, Secret oder Plan-ID fehlt)');
    return B.json(503, { ok: false, message: 'PayPal ist gerade nicht verfügbar. Bitte wähl eine andere Zahlungsart.' });
  }

  const nr = B.bestellnummer();

  try {
    const r = await paypal.api('POST', '/v1/billing/subscriptions', {
      plan_id: planId,
      custom_id: nr,
      subscriber: {
        name: { given_name: d.vorname, surname: d.nachname },
        email_address: d.email
      },
      application_context: {
        brand_name: "Söth's Biokiste",
        locale: 'de-DE',
        shipping_preference: 'NO_SHIPPING',
        user_action: 'SUBSCRIBE_NOW'
      }
    }, { Prefer: 'return=representation' });

    if (!r.ok || !r.data.id) {
      console.error('Abo anlegen fehlgeschlagen:', nr, r.status, r.data && r.data.name);
      return B.json(502, { ok: false, message: 'PayPal konnte das Abo gerade nicht anlegen. Bitte versuch es noch einmal.' });
    }
    return B.json(200, { ok: true, subscriptionId: r.data.id, bestellnummer: nr });
  } catch (err) {
    console.error('PayPal nicht erreichbar:', nr, err.message);
    return B.json(502, { ok: false, message: 'PayPal ist gerade nicht erreichbar. Bitte versuch es noch einmal.' });
  }
};
