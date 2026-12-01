/**
 * Netlify Function: öffentliche PayPal-Konfiguration für das Frontend.
 * Aufruf: GET /.netlify/functions/config
 * Gibt nur Client ID, Plan-ID und Umgebung zurück, niemals das Secret.
 */
const paypal = require('../lib/paypal');

exports.handler = async () => {
  const clientId = process.env.PAYPAL_CLIENT_ID || '';
  const planId = process.env.PAYPAL_PLAN_ID || '';
  return {
    statusCode: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      // kurz cachen, damit nicht jeder Seitenaufruf die Function auslöst
      'Cache-Control': 'public, max-age=300'
    },
    body: JSON.stringify({
      paypalClientId: clientId,
      paypalPlanId: planId,
      paypalEnv: paypal.umgebung(),
      paypalAktiv: Boolean(clientId && planId)
    })
  };
};
