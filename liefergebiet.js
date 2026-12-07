/* Liefergebiet von Söth's Biokiste: alle belieferten Postleitzahlen.
   Wird im Browser (main.js) UND in den Netlify Functions benutzt, die Liste steht also nur hier.

   Stand 07.12.2026: 94 PLZ aus dem Databutler-Export von Söth's Biokiste (postleitzahlen.xls).
   Ist die Liste leer, ist die Prüfung AUS und jede PLZ wird angenommen. */
(function (root) {
  'use strict';
  var PLZ = [
    '24796', // Bredenbek
    '24799', // Meggerdorf, Friedrichsholm, Friedrichsgraben u.a.
    '24803', // Erfde
    '24806', // Hohn
    '24811', // Owschlag u.a.
    '24817', // Tetenhusen
    '24837', // Schleswig
    '24848', // Kropp u.a.
    '24850', // Schuby
    '24852', // Eggebek, Langstedt, Sollerup, Süderhackstedt
    '24855', // Bollingstedt, Jübek
    '24857', // Fahrdorf
    '24860', // Böklund u.a.
    '24861', // Bergenhusen
    '24863', // Börm
    '24864', // Brodersby, Goltoft
    '24866', // Busdorf
    '24867', // Dannewerk
    '24869', // Dörpstedt
    '24870', // Ellingstedt
    '24872', // Groß Rheide
    '24873', // Havetoft
    '24876', // Hollingstedt
    '24878', // Jagel, Lottorf
    '24879', // Idstedt
    '24881', // Nübel
    '24882', // Schaalby, Geelbek
    '24884', // Selk, Geltdorf, Hahnekrug
    '24885', // Sieverstedt
    '24887', // Silberstedt, Schwittschau
    '24890', // Stolk
    '24894', // Tolk, Twedt
    '24896', // Treia, Ahrenviölfeld
    '24899', // Wohlde
    '24937', // Flensburg
    '24939', // Flensburg
    '24941', // Flensburg
    '24943', // Flensburg, Tastrup
    '24944', // Flensburg
    '24955', // Harrislee
    '24960', // Glücksburg, Munkbrarup
    '24963', // Tarp
    '24966', // Sörup
    '24969', // Großenwiehe, Lindewitt
    '24975', // Husby
    '24976', // Handewitt
    '24980', // Schafflund, Meyn u.a.
    '24983', // Handewitt
    '24986', // Mittelangeln
    '24988', // Oeversee
    '24991', // Großsolt
    '24992', // Jörl
    '24994', // Medelby
    '24996', // Sterup
    '24997', // Wanderup
    '24999', // Wees
    '25774', // Lunden
    '25813', // Husum, Schwesing u.a.
    '25821', // Bredstedt, Breklum u.a.
    '25826', // Sankt Peter-Ording
    '25832', // Tönning
    '25836', // Garding, Osterhever, Poppenbüll u.a.
    '25840', // Friedrichstadt, Koldenbüttel u.a.
    '25842', // Langenhorn, Ockholm u.a.
    '25845', // Nordstrand, Elisabeth-Sophien-Koog, Südfall
    '25850', // Behrendorf, Bondelum
    '25852', // Bordelum
    '25853', // Ahrenshöft
    '25855', // Haselund
    '25856', // Hattstedt u.a.
    '25858', // Högel
    '25860', // Horstedt
    '25862', // Joldelund
    '25864', // Löwenstedt
    '25866', // Mildstedt
    '25870', // Oldenswort
    '25872', // Ostenfeld
    '25873', // Rantrum
    '25876', // Schwabstedt
    '25878', // Drage, Seeth
    '25879', // Stapel
    '25881', // Tating, Westerhever, Tümlauer Koog
    '25882', // Tetenbüll
    '25884', // Viöl
    '25885', // Wester-Ohrstedt
    '25887', // Winnert
    '25889', // Uelvesbüll, Witzwort
    '25899', // Niebüll
    '25917', // Leck
    '25920', // Risum-Lindholm, Stedesand
    '25923', // Süderlügum, Braderup u.a.
    '25924', // Rodenäs
    '25926', // Ladelund
    '25927', // Neukirchen, Aventoft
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
