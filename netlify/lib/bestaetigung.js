/**
 * Bestellbestätigung an den Kunden, versendet über die Brevo-API (Transactional Email).
 * Wird von submit.js nach erfolgreicher Weitergabe an Make aufgerufen.
 *
 * Umgebungsvariablen:
 *   BREVO_API_KEY    Pflicht für den Versand (fehlt er, wird nichts gesendet, nur geloggt)
 *   URL              setzt Netlify automatisch (Haupt-Adresse der Seite), für das Logo in der Mail
 *   BREVO_API_BASE   nur für lokale Tests mit einer Simulation, in Netlify nicht setzen
 */
const B = require('./bestellung');

const ABSENDER = { name: "Söth's Biokiste", email: 'noreply@soeths-biokiste.de' };
const ANTWORT_AN = { name: "Söth's Biokiste", email: 'kontakt@soeths-biokiste.de' };
const TELEFON = '04847-8094700';
const TELEFON_LINK = '+4948478094700';
const AGB = 'https://soeths-biokiste.de/shop/service/agb/';
const DATENSCHUTZ = 'https://soeths-biokiste.de/shop/service/datenschutz/';

// TODO: konkrete Liefertage von Söth's ergänzen. Rest laut AGB/so-gehts von soeths-biokiste.de
const NAECHSTE_SCHRITTE = 'Wir melden uns in den nächsten Tagen bei dir und sagen dir, an welchem Tag deine erste Kiste kommt. Ab dann bringen wir sie dir jede Woche am gleichen Tag. Bist du nicht zu Hause, stellen wir die Kiste an deinem Wunschplatz ab. Die leere Kiste stellst du am Liefertag einfach vor die Tür, wir nehmen sie wieder mit.';

const GRUEN = '#006000';
const GRUEN_HELL = '#5ab331';
const TEXT = '#534d45';
const GRAU = '#6f6758';
const CREME = '#fffbeb';

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function euro(n) {
  return (Number.isInteger(n) ? String(n) : n.toFixed(2).replace('.', ',')) + ' €';
}

function siteUrl() {
  return (process.env.URL || 'https://soeths-biokiste.netlify.app').replace(/\/$/, '');
}

/* ---------- Inhalt (eine Quelle für HTML und Text) ---------- */
function inhalt(b) {
  // b = die Bestellung, wie sie an Make geht (bestellung-Objekt aus submit.js)
  const preis = euro(B.PREIS_PRO_KISTE);
  let zahlung;
  if (b.zahlungsart === 'PayPal') {
    zahlung = `PayPal-Abo: ${B.BEZAHLTE_KISTEN} Zahlungen à ${preis}, wöchentlich. Danach endet das Abo automatisch.`;
  } else if (b.zahlungsart === 'SEPA-Lastschrift') {
    zahlung = `SEPA-Lastschrift von deinem Konto mit der IBAN-Endung ${String(b.iban || '').slice(-4)}. Abgebucht wird jede Kiste bei Lieferung.`;
  } else {
    zahlung = 'Rechnung. Du bekommst zu jeder Lieferung eine Rechnung.';
  }
  const adresse = [`${b.vorname} ${b.nachname}`, b.strasse, `${b.plz} ${b.ort}`];
  return {
    betreff: `Deine Bestellung bei Söth's Biokiste (Bestellnr. ${b.bestellnummer})`,
    anrede: `Hallo ${b.vorname},`,
    danke: 'danke für deine Bestellung! Wir freuen uns, dass du dabei bist.',
    zeilen: [
      ['Bestellnummer', b.bestellnummer],
      ['Deine Kiste', b.kiste],
      ['Preis', `${preis} pro Lieferung`],
      ['Lieferung', 'jede Woche, die 6. Kiste ist gratis'],
      ['Zahlung', zahlung]
    ],
    adresse,
    lieferhinweis: b.lieferhinweis || '',
    naechste: NAECHSTE_SCHRITTE
  };
}

function textVersion(b) {
  const i = inhalt(b);
  const t = [];
  t.push(i.anrede, '', i.danke, '');
  i.zeilen.forEach(([k, v]) => t.push(`${k}: ${v}`));
  t.push('', 'Lieferadresse:', ...i.adresse);
  if (i.lieferhinweis) t.push(`Hinweis zur Lieferung: ${i.lieferhinweis}`);
  t.push('', 'So geht es weiter:', i.naechste, '');
  t.push(`Fragen? Ruf uns an unter ${TELEFON} oder schreib uns an ${ANTWORT_AN.email}. Du kannst auch einfach auf diese Mail antworten.`, '');
  t.push('Herzliche Grüße', "Dein Team von Söth's Biokiste", 'Ehrlich. Frisch. Von hier.', '');
  t.push(`AGB: ${AGB}`, `Datenschutz: ${DATENSCHUTZ}`);
  t.push("Söth's Biokiste, Hauptstraße 55, 25885 Ahrenviöl");
  return t.join('\n');
}

function htmlVersion(b) {
  const i = inhalt(b);
  const zeilen = i.zeilen.map(([k, v]) => `
              <tr>
                <td style="padding:8px 0;border-bottom:1px solid #eee7d6;color:${GRAU};font-size:14px;width:38%;vertical-align:top;">${esc(k)}</td>
                <td style="padding:8px 0;border-bottom:1px solid #eee7d6;color:${TEXT};font-size:15px;vertical-align:top;">${esc(v)}</td>
              </tr>`).join('');
  const hinweis = i.lieferhinweis
    ? `<p style="margin:8px 0 0;color:${GRAU};font-size:14px;line-height:1.5;">Hinweis zur Lieferung: ${esc(i.lieferhinweis)}</p>` : '';

  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${esc(i.betreff)}</title>
</head>
<body style="margin:0;padding:0;background:${CREME};">
<div style="display:none;max-height:0;overflow:hidden;">Bestellnummer ${esc(b.bestellnummer)}: ${esc(b.kiste)}, jede Woche frisch.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CREME};">
  <tr>
    <td align="center" style="padding:24px 12px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;font-family:Inter,Arial,Helvetica,sans-serif;">
        <tr>
          <td align="center" style="padding:28px 24px 8px;">
            <img src="${siteUrl()}/assets/logo-mail.png" width="80" height="80" alt="Söth's Biokiste" style="display:block;border:0;width:80px;height:80px;">
            <p style="margin:12px 0 0;color:${GRUEN};font-size:14px;font-weight:600;letter-spacing:.02em;">Ehrlich. Frisch. Von hier.</p>
          </td>
        </tr>
        <tr>
          <td style="padding:16px 24px 0;">
            <h1 style="margin:0 0 12px;color:${TEXT};font-size:22px;line-height:1.3;">Deine Bestellung ist eingegangen</h1>
            <p style="margin:0 0 6px;color:${TEXT};font-size:16px;line-height:1.5;">${esc(i.anrede)}</p>
            <p style="margin:0;color:${TEXT};font-size:16px;line-height:1.5;">${esc(i.danke)}</p>
          </td>
        </tr>
        <tr>
          <td style="padding:20px 24px 0;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${zeilen}
            </table>
          </td>
        </tr>
        <tr>
          <td style="padding:20px 24px 0;">
            <p style="margin:0 0 4px;color:${GRAU};font-size:14px;">Lieferadresse</p>
            <p style="margin:0;color:${TEXT};font-size:15px;line-height:1.5;">${i.adresse.map(esc).join('<br>')}</p>
            ${hinweis}
          </td>
        </tr>
        <tr>
          <td style="padding:20px 24px 0;">
            <div style="background:${CREME};border-left:4px solid ${GRUEN_HELL};border-radius:8px;padding:14px 16px;">
              <p style="margin:0 0 4px;color:${GRUEN};font-size:15px;font-weight:700;">So geht es weiter</p>
              <p style="margin:0;color:${TEXT};font-size:15px;line-height:1.5;">${esc(i.naechste)}</p>
            </div>
          </td>
        </tr>
        <tr>
          <td style="padding:20px 24px 0;">
            <p style="margin:0;color:${TEXT};font-size:15px;line-height:1.5;">Fragen? Ruf uns an unter <a href="tel:${TELEFON_LINK}" style="color:${GRUEN};font-weight:600;white-space:nowrap;">${TELEFON}</a> oder schreib uns an <a href="mailto:${ANTWORT_AN.email}" style="color:${GRUEN};font-weight:600;">${ANTWORT_AN.email}</a>. Du kannst auch einfach auf diese Mail antworten.</p>
            <p style="margin:16px 0 0;color:${TEXT};font-size:15px;line-height:1.5;">Herzliche Grüße<br>Dein Team von Söth's Biokiste</p>
          </td>
        </tr>
        <tr>
          <td style="padding:24px;">
            <p style="margin:0;padding-top:16px;border-top:1px solid #eee7d6;color:${GRAU};font-size:12px;line-height:1.6;text-align:center;">
              Söth's Biokiste &middot; Hauptstraße 55 &middot; 25885 Ahrenviöl<br>
              <a href="${AGB}" style="color:${GRAU};">AGB</a> &middot; <a href="${DATENSCHUTZ}" style="color:${GRAU};">Datenschutz</a>
            </p>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
}

/**
 * Bestätigung senden. Wirft nie: Fehler werden nur geloggt (ohne Kundendaten),
 * damit die Bestellung nie am Mailversand scheitert.
 * Rückgabe: true, wenn Brevo die Mail angenommen hat.
 */
async function sendeBestaetigung(b) {
  const key = process.env.BREVO_API_KEY;
  if (!key) {
    console.error('Bestellbestätigung übersprungen: BREVO_API_KEY fehlt', b.bestellnummer);
    return false;
  }
  try {
    const base = (process.env.BREVO_API_BASE || 'https://api.brevo.com').replace(/\/$/, '');
    const res = await fetch(`${base}/v3/smtp/email`, {
      method: 'POST',
      headers: { 'api-key': key, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        sender: ABSENDER,
        to: [{ email: b.email, name: `${b.vorname} ${b.nachname}`.trim() }],
        replyTo: ANTWORT_AN,
        subject: inhalt(b).betreff,
        htmlContent: htmlVersion(b),
        textContent: textVersion(b),
        tags: ['bestellbestaetigung']
      }),
      signal: AbortSignal.timeout(6000)
    });
    if (!res.ok) {
      const t = await res.text().catch(() => '');
      // Brevo-Fehlertext enthält keine Kundendaten (nur code/message)
      console.error('Bestellbestätigung fehlgeschlagen:', b.bestellnummer, res.status, t.slice(0, 200));
      return false;
    }
    return true;
  } catch (err) {
    console.error('Bestellbestätigung fehlgeschlagen:', b.bestellnummer, err.message);
    return false;
  }
}

module.exports = { sendeBestaetigung, _intern: { inhalt, textVersion, htmlVersion, esc } };
