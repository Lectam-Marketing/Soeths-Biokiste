/* Liefergebiet von Söth's Biokiste: alle belieferten Postleitzahlen.
   Wird im Browser (main.js) UND in den Netlify Functions benutzt, die Liste steht also nur hier.

   TODO: PLZ-Liste vom Kunden eintragen, z. B. ['25885', '25884', '25813'].
   Solange die Liste leer ist, ist die Prüfung AUS und jede PLZ wird angenommen. */
(function (root) {
  'use strict';
  var PLZ = [
    // TODO: PLZ-Liste vom Kunden
  ];

  var api = {
    aktiv: PLZ.length > 0,
    liste: PLZ,
    // true, wenn wir in diese PLZ liefern (oder die Prüfung noch aus ist)
    beliefert: function (plz) {
      if (!PLZ.length) return true;
      return PLZ.indexOf(String(plz || '').trim()) !== -1;
    },
    MELDUNG: 'Leider liefern wir noch nicht in deine PLZ.'
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SB_LIEFERGEBIET = api;
})(this);
