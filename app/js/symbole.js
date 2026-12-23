/* Symbole der Positionen: FF.symbol(Datensatz, Dimension, ID) → Name aus icons.js.
   Ohne eigenen Eintrag gilt das Symbol der nächsten übergeordneten Position. Sie ergänzen den Namen, ersetzen ihn nie. */
(function (FF) {
  "use strict";
  const COFOG = {
    C01: "landmark", "C01.2": "globus", "C01.7": "einheit", C02: "schild", C03: "waage", "C03.2": "flamme", C04: "zahnrad", "C04.2": "aehre", "C04.3": "blitz",
    "C04.4": "fabrik", "C04.5": "laster", "C04.6": "signal", C05: "blatt", "C05.2": "tropfen", C06: "haus", "C06.3": "tropfen", C07: "gesundheit", C08: "musik", C09: "hut",
    C10: "umbrella", "C10.1": "gesundheit", "C10.2": "alter", "C10.3": "kerze", "C10.4": "familie", "C10.5": "koffer-aus", "C10.6": "haus", "C10.7": "rettungsring",
  };
  const SEKTOR = { S11: "fabrik", S12: "geld", S13: "landmark", S14_S15: "haus", S2: "globus" };
  const ZUORDNUNG = {
    staat: {
      ein: { STEUERN: "beleg", D2: "etikett", D5: "boerse", D61: "umbrella", P1X: "laden", D4: "chart", TRANSF: "tausch" },
      staat: { S13: "landmark" },
      cofog: COFOG,
      ausart: { D1: "koffer", P2: "paket", SOZ: "umbrella", D62: "geld", D632: "gesundheit", D3: "pfad", D4P: "einheit", D7P: "tausch", D76P: "globus", D9P: "tausch", INV: "kran", STP: "beleg", D8: "alter" },
    },
    sozial: {
      sektor: { oeffentlich: "landmark", laender_gemeinden: "region", laender: "region", gemeinden: "stadt", sv: "umbrella", privat: "personen", haushalte: "haus", unternehmen: "fabrik", npo: "herz", welt: "globus", intern_sek: "tausch" },
      art: { versicherte: "personen", "versicherte|arbeitnehmer": "person", "versicherte|selbstaendige": "laden", "versicherte|rentner": "alter", arbeitgeber: "koffer", steuer: "beleg", sonstige: "punkte", intern: "tausch" },
      gesamt: { SOS: "umbrella", SB: "umbrella" },
      traeger: {
        G_gesetzliche_pensionsversicherung: "alter", G_beamtenpensionen_oeffentliche_rechtstraeger: "landmark", G_weitere_systeme_sozialentschaedigung_wohnbeihilf: "punkte", S21: "haus", S29: "hut", S30: "beleg",
        G_arbeitgeberleistungen_entgeltfortzahlung_betrieb: "koffer", G_unfallversicherung: "helm", G_pflegegeld_des_bundes: "pflege", G_krankenversicherung_und_krankenfuersorgeanstalte: "gesundheit",
        G_gesundheitsleistungen_von_bund_laendern_und_geme: "gesundheit", G_arbeitslosenversicherung_und_fonds_ief_schlechtw: "koffer-aus", G_familienleistungen_des_bundes_flaf_kinderabsetzb: "familie",
        G_sozialleistungen_der_laender_und_gemeinden: "rettungsring", G_kindergaerten: "bausteine",
        T1: "umbrella", T11: "alter", T12: "gesundheit", T13: "pflege", T14: "helm", T15: "koffer-aus", T2: "schild", T21: "aehre", T23: "geld", T24: "gesundheit", T25: "pflege", T3: "landmark",
        T4: "koffer", T5: "waage", T6: "rettungsring", T61: "familie", T62: "familie", T65: "hut", T67: "bausteine", T68: "haus",
      },
      funktion: { krankheit: "gesundheit", invaliditaet: "rollstuhl", alter: "alter", hinterbliebene: "kerze", familie: "familie", arbeitslosigkeit: "koffer-aus", wohnen: "haus", wohnen_ausgrenzung: "haus", verwaltung_sonstige: "akte", ausgrenzung: "rettungsring", verwaltung: "akte", sonstige: "punkte", intern: "tausch" },
      leistungsart: { sozschutz: "umbrella", einkommen: "geld", sach: "pflege", verwaltung: "akte", sonstige: "punkte", intern: "tausch" },
    },
    wirtschaft: {
      entstehung: { LAND: "aehre", PROD: "fabrik", C: "zahnrad", BDE: "blitz", F: "kran", DLGN: "laden", GI: "laster", J: "signal", K: "geld", L: "haus", MN: "koffer", DLOU: "landmark", OQ: "hut", RU: "musik", GST: "etikett" },
      bip: { BIP: "chart" },
      einkommen: { D1: "koffer", B2A3G: "chart", D2X3: "etikett" },
      sektor: Object.assign({ S1NZ: "beleg" }, SEKTOR), empfaenger: SEKTOR,
      abgabe: { D2: "etikett", D5: "boerse", D61: "umbrella" },
    },
  };
  FF.symbol = function (ds, dim, id) {
    // Verbundene Ansicht: Sektoren und andere Empfänger tragen die Symbole aus der Wirtschaft
    const sektoren = ds.simId && (dim === "sektor" || (dim === "staat" && id !== "S13"));
    const m = sektoren ? ZUORDNUNG.wirtschaft.sektor : ds.simId && dim === "abgabe" ? ZUORDNUNG.wirtschaft.abgabe : (ZUORDNUNG[ds.bereich] || {})[dim];
    const D = FF.modell.vorbereiten(ds).dims[dim];
    if (!m || !D || !D.map.has(id)) return null;
    const pf = D.pfad(id);
    for (let i = pf.length - 1; i >= 0; i--) if (Object.prototype.hasOwnProperty.call(m, pf[i])) return m[pf[i]];
    return null;
  };
  FF.symbol.zuordnung = ZUORDNUNG;
})(window.FF = window.FF || {});
