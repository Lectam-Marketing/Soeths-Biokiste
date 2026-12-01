#!/bin/bash
# Einmaliges Setup ohne Node.js: legt bei PayPal Produkt und Abo-Plan "5+1" an und gibt die Plan-ID aus.
# Gleiche Funktion wie scripts/paypal-setup.mjs, braucht nur curl (auf jedem Mac vorhanden).
# Aufruf im Repo-Ordner:  bash scripts/paypal-setup.sh
# Liest PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, PAYPAL_ENV aus der .env im Repo-Ordner.

cd "$(dirname "$0")/.." || exit 1
if [ -f .env ]; then
  while IFS='=' read -r key val; do
    case "$key" in PAYPAL_CLIENT_ID|PAYPAL_CLIENT_SECRET|PAYPAL_ENV|PAYPAL_API_BASE) [ -z "${!key}" ] && export "$key=$val" ;; esac
  done < .env
fi

if [ -z "$PAYPAL_CLIENT_ID" ] || [ -z "$PAYPAL_CLIENT_SECRET" ]; then
  echo "✗ PAYPAL_CLIENT_ID und PAYPAL_CLIENT_SECRET fehlen (in der .env eintragen)."; exit 1
fi
if [ "$PAYPAL_ENV" = "live" ]; then BASE="https://api-m.paypal.com"; else BASE="https://api-m.sandbox.paypal.com"; PAYPAL_ENV="sandbox"; fi
[ -n "$PAYPAL_API_BASE" ] && BASE="$PAYPAL_API_BASE"
echo "PayPal-Umgebung: $(echo "$PAYPAL_ENV" | tr a-z A-Z) ($BASE)"

feld() { sed -n "s/.*\"$1\"[[:space:]]*:[[:space:]]*\"\([^\"]*\)\".*/\1/p" | head -n1; }

# 1. Token
ANTWORT=$(curl -s -u "$PAYPAL_CLIENT_ID:$PAYPAL_CLIENT_SECRET" -d "grant_type=client_credentials" "$BASE/v1/oauth2/token")
TOKEN=$(echo "$ANTWORT" | feld access_token)
if [ -z "$TOKEN" ]; then echo "✗ Anmeldung bei PayPal fehlgeschlagen. Client ID und Secret prüfen."; echo "$ANTWORT"; exit 1; fi
echo "✓ Anmeldung bei PayPal ok"

api() { curl -s -X POST "$BASE$1" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -H "Prefer: return=representation" -d "$2"; }

# 2. Produkt (erst mit Kategorie, sonst ohne)
ANTWORT=$(api /v1/catalogs/products '{"name":"Söth'"'"'s Biokiste 5+1","description":"6 Biokisten, nur 5 bezahlen. Wöchentliche Lieferung.","type":"PHYSICAL","category":"FOOD_RETAIL_AND_SERVICE"}')
PRODUKT=$(echo "$ANTWORT" | feld id)
if [ -z "$PRODUKT" ]; then
  echo "Hinweis: Kategorie abgelehnt, lege Produkt ohne Kategorie an."
  ANTWORT=$(api /v1/catalogs/products '{"name":"Söth'"'"'s Biokiste 5+1","description":"6 Biokisten, nur 5 bezahlen. Wöchentliche Lieferung.","type":"PHYSICAL"}')
  PRODUKT=$(echo "$ANTWORT" | feld id)
fi
if [ -z "$PRODUKT" ]; then echo "✗ Produkt konnte nicht angelegt werden."; echo "$ANTWORT"; exit 1; fi
echo "✓ Produkt angelegt: $PRODUKT"

# 3. Plan: 30 € pro Woche, genau 5 Zahlungen, danach Ende. Keine Steuer obendrauf.
PLAN_JSON='{"product_id":"'"$PRODUKT"'","name":"5+1 Biokiste wöchentlich","description":"5 Zahlungen à 30.00 €, die 6. Kiste ist gratis","status":"ACTIVE",
"billing_cycles":[{"tenure_type":"REGULAR","sequence":1,"frequency":{"interval_unit":"WEEK","interval_count":1},"total_cycles":5,"pricing_scheme":{"fixed_price":{"value":"30.00","currency_code":"EUR"}}}],
"payment_preferences":{"auto_bill_outstanding":true,"setup_fee":{"value":"0","currency_code":"EUR"},"setup_fee_failure_action":"CONTINUE","payment_failure_threshold":1}}'
ANTWORT=$(api /v1/billing/plans "$PLAN_JSON")
PLAN=$(echo "$ANTWORT" | tr -d '\n' | sed -n 's/.*"id"[[:space:]]*:[[:space:]]*"\(P-[^"]*\)".*/\1/p' | head -n1)
if [ -z "$PLAN" ]; then echo "✗ Plan konnte nicht angelegt werden."; echo "$ANTWORT"; exit 1; fi

echo "✓ Plan angelegt"
echo ""
echo "========================================"
echo "PAYPAL_PLAN_ID ($PAYPAL_ENV):  $PLAN"
echo "========================================"
echo "Diese ID in Netlify als PAYPAL_PLAN_ID eintragen."
