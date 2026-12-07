# Projekt: Landingpage 5+1 Aktion, Söth's Biokiste

Arbeitsanweisung für Claude. Ursprüngliches Briefing (Phase 1) plus Phase 2 unten.

## Aktueller Stand (Dezember 2026)
- Einziges gültiges Netlify-Projekt: `soeths-biokiste` in Marcels Netlify-Team, live unter https://soeths-biokiste.netlify.app (Subdomain angebot.soeths-biokiste.de folgt). Die Projekte `soeths-biokiste-fv5r` und `soeths-biokiste-7xcb` in Nicks Account sind versehentlich entstanden und werden nicht verwendet.
- Repo `Lectam-Marketing/Soeths-Biokiste`, Branch `main`. Veröffentlicht wird **ausschließlich per Push auf main** (Marcels Projekt deployt automatisch). Kein `netlify deploy`, kein `netlify link`.
- Lokal testen nur mit `netlify dev` bzw. node und der lokalen `.env`.
- Alle Umgebungsvariablen pflegt Marcel in seinem Netlify-Projekt.
- SEPA-Gläubiger-ID von Söth's: `DE95ZZZ00001310281` (steht im Mandatstext in `index.html`).
- SEPA: kein Feld „Kontoinhaber“ und keine Mandats-Checkbox mehr. Kontoinhaber = Besteller, das Mandat gilt mit dem Absenden. Im Sheet bleiben die Spalten `kontoinhaber` (Vor- und Nachname) und `sepa_mandat` („ja“).
- Nach Kistenwahl scrollt die Seite automatisch zum Formular.
- Cookie-Banner: „Cookies akzeptieren“ als Hauptbutton, „Ablehnen“ dezent grau, aber gleich hoch und lesbar. Nicht weiter abschwächen (TDDDG/DSGVO).
- Bilder: vorläufig von soeths-biokiste.de, Mixkiste-Foto kommt noch vom Kunden. Bilder mit `?v=N` im `src` versionieren, wenn sie ausgetauscht werden.
- **Cache:** CSS und JS sind in `index.html` und `danke.html` mit `?v=JJJJMMTT…` eingebunden. Bei jeder Änderung an `styles.css`, `main.js` oder `liefergebiet.js` die Versionsnummer in beiden HTML-Dateien hochzählen, sonst sehen Besucher bis zu 1 Stunde altes CSS/JS zu neuem HTML.

## Kunde
- **Name:** Söth's Biokiste (Schreibweise genau so)
- **Website:** https://soeths-biokiste.de/
- **Sitz:** Hauptstraße 55, 25885 Ahrenviöl, Nordfriesland
- **Kontakt:** 04847-8094700, kontakt@soeths-biokiste.de
- **USPs:** Familienbetrieb seit über 30 Jahren, eigener Bioland-Hof mit eigenem Anbau (u. a. prämierte Kartoffeln), Ware bevorzugt von Partnerhöfen aus der Region, saisonal, Öko-Kontrollstelle DE-ÖKO-006
- **Claim:** „Ehrlich. Frisch. Von hier.“
- **Tonalität:** warm, persönlich, du-Form, „Familienbetrieb mit Herz“
- **Rechtliches (Footer-Links):** Impressum https://soeths-biokiste.de/shop/service/impressum/, Datenschutz https://soeths-biokiste.de/shop/service/datenschutz/, AGB https://soeths-biokiste.de/shop/service/agb/

## Ziel
Extrem schlanke Bestell-Landingpage für ein Neukunden-Angebot. Traffic fast nur über Meta Ads (über 90 % mobil). Einziges Ziel: Formular ausfüllen und abschicken. Keine Navigation, keine Links weg von der Seite (außer Impressum/Datenschutz/AGB im Footer). Bestellungen werden vom Lieferdienst manuell ins Warenwirtschaftssystem übernommen.

## Angebot
- **5+1:** 5 Kisten bezahlen, die 6. gratis
- **Preis:** 30 € pro Kiste (Endpreis inkl. MwSt.). Konstante `PREIS_PRO_KISTE` in `main.js` und `netlify/lib/bestellung.js`. Bei Änderung zusätzlich neuen PayPal-Plan anlegen.
- **Lieferung:** wöchentlich, fester Rhythmus
- **Abrechnung SEPA/Rechnung:** pro Lieferung, nicht im Voraus
- **Kisten:** Regionalkiste (nur regionales Saisongemüse), Mixkiste (regionales Gemüse plus Obst, teils regional, teils Südeuropa)

## Tech-Stack
- Reines HTML, CSS, Vanilla JS. Kein Framework, kein Build-Schritt.
- Dateien: `index.html`, `danke.html`, `styles.css`, `main.js`, `liefergebiet.js`, `assets/`
- Netlify Functions in `netlify/functions/` (`submit.js`, `config.js`, `create-subscription.js`, `paypal-webhook.js`), gemeinsame Logik in `netlify/lib/` (wird mitgebündelt, ist selbst keine Function)
- `netlify.toml`: kein Build Command, Publish Directory `.`, interne Dateien per Redirect gesperrt
- Bilder als WebP, max. ca. 200 KB. Seite muss auf dem Handy in unter 2 Sekunden laden.

## Umgebungsvariablen (nur im Netlify-Dashboard, nie ins Repo)
`MAKE_WEBHOOK_URL`, `META_PIXEL_ID` (1277588763942941), `META_CAPI_TOKEN` (optional), `BREVO_API_KEY` (Bestellbestätigung), PayPal siehe Phase 2. Lokal: `.env` nach Vorlage `.env.example`, `.env` steht in `.gitignore`.

## Formular
Pflicht: Kiste, Vorname, Nachname, E-Mail, Telefon, Straße und Hausnummer, PLZ (Liefergebiet), Ort, Zahlungsart, AGB/Datenschutz. Bei SEPA zusätzlich IBAN (Prüfziffer im Browser und serverseitig, 4er-Blöcke). Optional: Lieferhinweis. Honeypot-Feld `website`, Button nach Klick deaktiviert. Nach Erfolg `danke.html`.

## Feldnamen an Make (flach, für Google Sheets, neue Felder nur hinten anhängen)
`bestellnummer, zeitstempel, kiste, vorname, nachname, email, telefon, strasse, plz, ort, zahlungsart, kontoinhaber, iban, sepa_mandat, lieferhinweis, preis_pro_kiste, angebot, utm_source, utm_medium, utm_campaign, utm_content, fbclid, paypal_subscription_id, paypal_status, paypal_payer_email, paypal_naechste_zahlung`

## Tracking und Consent
Eigener Cookie-Banner, Entscheidung in localStorage. Meta Pixel erst nach Zustimmung. Events: `PageView`, `ViewContent` (Kistenwahl), `Lead` auf `danke.html` (value 150, EUR, content_name, event_id). CAPI nur mit Token und Zustimmung, gleiche `event_id`.

## Texte
du-Form, keine Gedankenstriche (– oder —) in sichtbaren Texten, nicht gendern, kurz und konkret, offene Inhalte mit `<!-- TODO: -->` markieren. Bestell-Button heißt „Zahlungspflichtig bestellen“ (§ 312j BGB).

## Bestellbestätigung an den Kunden
- `netlify/lib/bestaetigung.js`, aufgerufen aus `submit.js` nach erfolgreicher Weitergabe an Make (bei PayPal also erst nach geprüftem Abo).
- Versand über Brevo Transactional Email, Absender `"Söth's Biokiste" <noreply@soeths-biokiste.de>`, Reply-To `kontakt@soeths-biokiste.de`, Key aus `BREVO_API_KEY`.
- Schlägt der Versand fehl oder fehlt der Key, geht die Bestellung trotzdem durch (nur Log).
- HTML mit Inline-CSS plus Textversion; Logo als `assets/logo-mail.png` (absolute URL über Netlifys `URL`). Bei SEPA nur die letzten 4 Stellen der IBAN.
- TODO: Text „So geht es weiter“ von Söth's bestätigen lassen (Liefertage).

## Nicht Teil dieses Repos
Make-Szenarien (Bestellung → Google Sheet → Mail an Söth's; PayPal-Ereignisse → Status im Sheet). Das Sheet enthält IBANs.

## Arbeitsweise
Vor jeder Session `git pull`. Kleine, beschreibende Commits auf Deutsch. Vor dem Push lokal testen (`netlify dev`, Ansicht 375 px). Pushen nur nach Rückfrage, jeder Deploy kostet Credits.

# Phase 2: PayPal-Abo und PLZ-Prüfung

Diesen Abschnitt an die CLAUDE.md im Repo anhängen. Er ergänzt die bestehende Landingpage, ohne SEPA und Rechnung zu verändern.

## Ziel
Dritte Zahlungsart **PayPal** für das 5+1-Angebot. Umsetzung als **PayPal-Abo mit genau 5 Zahlungen**:
- 30 € pro Woche (Endpreis inkl. MwSt.), 5 Zahlungen, danach endet das Abo automatisch
- Erste Zahlung sofort beim Abschluss, danach alle 7 Tage
- Die 6. Kiste wird ohne Zahlung geliefert (Gratiskiste am Ende, nicht am Anfang)
- Kein eigenes Zahlungs-Backend, nur Netlify Functions

## Umgebungsvariablen (in Netlify bereits angelegt bzw. noch anzulegen)
- `PAYPAL_CLIENT_ID`: vorhanden (aktuell Sandbox)
- `PAYPAL_CLIENT_SECRET`: vorhanden (aktuell Sandbox)
- `PAYPAL_ENV`: vorhanden, `sandbox` oder `live`. Steuert die API-Basis-URL: `https://api-m.sandbox.paypal.com` bzw. `https://api-m.paypal.com`
- `PAYPAL_PLAN_ID`: **noch anlegen**, kommt aus Schritt 1
- `PAYPAL_WEBHOOK_ID`: **noch anlegen**, kommt aus Schritt 4
- `MAKE_PAYPAL_EVENTS_URL`: **noch anlegen**, zweiter Make-Webhook nur für PayPal-Ereignisse (Kündigung, fehlgeschlagene Zahlung usw.)

Lokal mit `netlify dev` testen, dann werden die Variablen automatisch geladen. Keine Zugangsdaten ins Repo.

## Schritt 1: Produkt und Abo-Plan anlegen (einmalig)
Skript `scripts/paypal-setup.mjs` schreiben, das per PayPal REST API:
1. Access Token holen (`POST /v1/oauth2/token`, Basic Auth mit Client ID und Secret)
2. Produkt anlegen (`POST /v1/catalogs/products`): Name „Söth's Biokiste 5+1“, Typ `PHYSICAL`, Kategorie passend zu Lebensmitteln
3. Plan anlegen (`POST /v1/billing/plans`):
   - Name „5+1 Biokiste wöchentlich“
   - ein Billing Cycle: `tenure_type: REGULAR`, `frequency: { interval_unit: WEEK, interval_count: 1 }`, `total_cycles: 5`, `pricing_scheme.fixed_price: { value: "30.00", currency_code: "EUR" }`
   - `payment_preferences`: `auto_bill_outstanding: true`, keine Setup Fee, `payment_failure_threshold: 1`
   - keine zusätzliche Steuer aufschlagen, die 30 € sind bereits der Endpreis
4. Die Plan-ID in der Konsole ausgeben

Das Skript wird **lokal** ausgeführt (`netlify dev:exec node scripts/paypal-setup.mjs` oder mit lokaler `.env`), einmal mit Sandbox-Daten und später einmal mit Live-Daten. Die ausgegebene Plan-ID trägt Marcel in Netlify als `PAYPAL_PLAN_ID` ein. Das Skript darf nicht automatisch bei jedem Deploy laufen.

## Schritt 2: Frontend
- Neue Netlify Function `config.js`, die `PAYPAL_CLIENT_ID`, `PAYPAL_PLAN_ID` und `PAYPAL_ENV` als JSON zurückgibt (nur diese drei, nie das Secret). Das Frontend lädt sie beim Seitenaufruf.
- Zahlungsart erweitern auf drei Optionen, **PayPal als erste Option**: PayPal, SEPA-Lastschrift, Rechnung.
- Bei PayPal:
  - SEPA-Felder ausblenden
  - kurzer Hinweis unter der Option: „30 € pro Lieferung, erste Zahlung heute, danach wöchentlich. Nach 5 Zahlungen endet das Abo automatisch, die 6. Kiste ist gratis.“
  - der normale Absenden-Button wird durch den offiziellen **PayPal-Abo-Button** ersetzt
- PayPal JavaScript SDK nur laden, wenn PayPal ausgewählt ist und Cookie-Consent keine Rolle spielt (PayPal ist für die Zahlung technisch notwendig). Parameter: `client-id`, `vault=true`, `intent=subscription`, `currency=EUR`, `locale=de_DE`. Vorher in der aktuellen PayPal-Doku prüfen, welche SDK-Version Abos unterstützt, und die passende verwenden.
- **Vor dem PayPal-Fenster** alle Pflichtfelder prüfen (`onClick` des Buttons). Ist das Formular unvollständig, PayPal nicht öffnen und die Fehler am Feld anzeigen.
- `createSubscription`: Abo mit `plan_id` erzeugen, als `custom_id` die vorab im Browser erzeugte Bestellnummer mitgeben.
- `onApprove`: `subscriptionID` übernehmen, Formular mit `zahlungsart: "paypal"` und `paypal_subscription_id` an `submit.js` schicken, dann auf `danke.html` weiterleiten.
- `onCancel` / `onError`: freundliche Meldung, Formulardaten bleiben erhalten.
- Meta Pixel `Lead`-Event wie bei den anderen Zahlungsarten erst nach erfolgreichem Absenden.

## Schritt 3: `submit.js` erweitern
Bei `zahlungsart === "paypal"`:
1. Abo serverseitig prüfen: `GET /v1/billing/subscriptions/{id}`. Gültig sind `ACTIVE` und `APPROVED`. Andernfalls Fehler zurückgeben.
2. Zusätzliche Felder an Make senden: `paypal_subscription_id`, `paypal_status`, `paypal_payer_email`, `paypal_naechste_zahlung`
3. SEPA-Felder (`kontoinhaber`, `iban`, `sepa_mandat`) leer lassen

Die Feldnamen der bestehenden Bestellungen nicht verändern, damit das Google Sheet weiter passt. Neue Felder nur anhängen.

## Schritt 4: PayPal-Webhooks
Neue Netlify Function `paypal-webhook.js`:
- Empfängt diese Ereignisse:
  - `BILLING.SUBSCRIPTION.ACTIVATED`
  - `BILLING.SUBSCRIPTION.CANCELLED`
  - `BILLING.SUBSCRIPTION.SUSPENDED`
  - `BILLING.SUBSCRIPTION.EXPIRED`
  - `BILLING.SUBSCRIPTION.PAYMENT.FAILED`
  - `PAYMENT.SALE.COMPLETED`
- Prüft jede Nachricht über `POST /v1/notifications/verify-webhook-signature` mit `PAYPAL_WEBHOOK_ID`. Ungültige Nachrichten verwerfen.
- Leitet gültige Ereignisse vereinfacht an `MAKE_PAYPAL_EVENTS_URL` weiter: `ereignis`, `paypal_subscription_id`, `bestellnummer` (aus `custom_id`), `betrag`, `zeitstempel`
- Antwortet PayPal immer schnell mit 200, damit keine Wiederholungen ausgelöst werden

Die Webhook-URL lautet nach dem Deploy `https://soeths-biokiste.netlify.app/.netlify/functions/paypal-webhook`. Marcel trägt sie im PayPal Developer Dashboard bei der App unter „Webhooks“ ein, wählt die Ereignisse aus und übernimmt die angezeigte Webhook-ID als `PAYPAL_WEBHOOK_ID` in Netlify. Einmal für Sandbox, später einmal für Live.

**Make (nicht Teil des Repos):** Szenario für `MAKE_PAYPAL_EVENTS_URL` sucht die Zeile im Google Sheet über `paypal_subscription_id`, trägt den Status ein und schickt bei `CANCELLED`, `SUSPENDED` und `PAYMENT.FAILED` sofort eine Mail an Söth's Biokiste.

## Schritt 5: PLZ-Prüfung
- Liste der belieferten Postleitzahlen als Array in `liefergebiet.js` (Platzhalter, bis Söth's die Liste liefert: `// TODO: PLZ-Liste vom Kunden`)
- Prüfung beim Verlassen des PLZ-Feldes und vor dem Absenden bzw. vor dem Öffnen von PayPal
- Außerhalb des Liefergebiets: klare Meldung („Leider liefern wir noch nicht in deine PLZ.“), Bestellung nicht möglich
- Dieselbe Prüfung serverseitig in `submit.js`

## Testen (Sandbox)
- Test-Käuferkonto: PayPal Developer Dashboard, „Testing Tools“, „Sandbox Accounts“, dort das Personal-Konto verwenden
- Testfälle:
  1. Bestellung mit PayPal komplett durchspielen, Zeile im Sheet prüfen
  2. Abbruch im PayPal-Fenster
  3. Formular unvollständig, PayPal darf sich nicht öffnen
  4. Abo im Sandbox-Konto kündigen, Webhook kommt in Make an
  5. SEPA und Rechnung funktionieren unverändert
  6. PLZ außerhalb des Liefergebiets wird abgelehnt
- Möglichst lokal mit `netlify dev` testen und erst dann gesammelt pushen. Jeder Deploy kostet Netlify-Credits.

## Umstieg auf live (macht Marcel)
1. Im PayPal Developer Dashboard auf „Live“ umschalten und eine App anlegen
2. In Netlify `PAYPAL_CLIENT_ID` und `PAYPAL_CLIENT_SECRET` durch die Live-Werte ersetzen, `PAYPAL_ENV` auf `live`
3. `scripts/paypal-setup.mjs` einmal mit Live-Daten ausführen, neue `PAYPAL_PLAN_ID` eintragen
4. Webhook in der Live-App anlegen, neue `PAYPAL_WEBHOOK_ID` eintragen
5. Eine echte Bestellung über 30 € testen und danach im PayPal-Konto zurückerstatten

### Umsetzungsnotizen Phase 2 (Abweichungen von oben)
- **JavaScript SDK v6** statt v5, weil PayPal v6 für neue Integrationen vorschreibt. Bei v6 legt der Server das Abo an: neue Function `create-subscription.js`. Sie prüft das komplette Formular inkl. Liefergebiet, erzeugt die Bestellnummer und hängt sie als `custom_id` ans Abo. Der Browser erzeugt also keine Bestellnummer.
- `submit.js` prüft bei PayPal zusätzlich, dass `plan_id` und `custom_id` des Abos passen. Ist PayPal bei der Prüfung nicht erreichbar, wird die Bestellung trotzdem gespeichert, mit `paypal_status = UNGEPRUEFT`.
- `config.js` wird erst geladen, wenn PayPal als Zahlungsart gewählt wird (spart Function-Aufrufe und Credits).
- Über dem PayPal-Button steht „Mit Klick auf den PayPal-Button bestellst du zahlungspflichtig.“ (Button-Lösung § 312j BGB).
- `paypal-webhook.js` antwortet bei vorübergehenden Fehlern (PayPal oder Make nicht erreichbar) mit 500, damit PayPal es später erneut sendet. Ungültige Signaturen werden mit 200 verworfen.
- PLZ-Liste in `liefergebiet.js`. **Leere Liste = Prüfung aus**, sonst könnte niemand bestellen.
- Liefergebiet seit 07.12.2026 aktiv: 94 PLZ (24796 bis 25927) aus dem Databutler-Export von Söth's. Änderungen nur in `liefergebiet.js`, danach Cache-Version in `index.html`/`danke.html` hochzählen.
- Webhook-URL: `https://soeths-biokiste.netlify.app/.netlify/functions/paypal-webhook` (nach Umzug auf angebot.soeths-biokiste.de die URL im PayPal-Dashboard anpassen).
- Sandbox-Plan angelegt am 01.12.2026: `PAYPAL_PLAN_ID = P-0XJ90129X4754690TNMHLIFQ` (Plan-IDs sind nicht geheim). Für live muss mit Live-Zugangsdaten ein eigener Plan angelegt werden.
- Setup ohne Node.js: `bash scripts/paypal-setup.sh` (liest die `.env`, braucht nur curl).
