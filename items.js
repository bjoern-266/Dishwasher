// items.js — datengetriebenes Objektsystem
// Jedes Teil ist ein reiner Datensatz. Neues Teil = ein Eintrag hier.
//
// Schema:
// {
//   id:            eindeutiger Schlüssel
//   name:          Anzeigename
//   emoji:         Platzhalter-Asset
//   kategorie:     "echt" | "falle" | "gag"
//   richtigeZone:  "spuelmaschine" | "handwaesche" | "muell"
//   korb:          "unten" | "oben" | null   (nur relevant für Spülmaschine)
//   groesse:       [spalten, reihen] belegte Grid-Zellen
//   material:      kurzer Materialhinweis (Etikett)
//   hinweis:       Tipp, den "Etikett prüfen" aufdeckt
//   reaktion:      Key für übertriebene Reaktion bei falscher Behandlung
//   punkte:        Basispunkte für korrekte Behandlung
//   gagBonus:      optionaler Trostpunkt für spektakulären Fehler
// }

const ITEMS = [
  // ---------- Echt & klar ----------
  {
    id: "teller",
    name: "Teller",
    emoji: "🍽️",
    kategorie: "echt",
    richtigeZone: "spuelmaschine",
    korb: "unten",
    groesse: [1, 2], // steht senkrecht -> 1 Spalte, 2 Reihen
    material: "Keramik",
    hinweis: "Keramik, spülmaschinenfest. Unten senkrecht einsortieren.",
    reaktion: "klirr",
    punkte: 20,
  },
  {
    id: "glas",
    name: "Glas",
    emoji: "🥛",
    kategorie: "echt",
    richtigeZone: "spuelmaschine",
    korb: "oben",
    groesse: [1, 1],
    material: "Glas",
    hinweis: "Empfindlich – gehört nach oben.",
    reaktion: "klirr",
    punkte: 20,
  },
  {
    id: "tasse",
    name: "Tasse",
    emoji: "☕",
    kategorie: "echt",
    richtigeZone: "spuelmaschine",
    korb: "oben",
    groesse: [1, 1],
    material: "Steingut",
    hinweis: "Tassen kommen in den oberen Korb.",
    reaktion: "klirr",
    punkte: 20,
  },
  {
    id: "besteck",
    name: "Edelstahlbesteck",
    emoji: "🍴",
    kategorie: "echt",
    richtigeZone: "spuelmaschine",
    korb: "unten",
    groesse: [1, 1],
    material: "Edelstahl",
    hinweis: "Edelstahl, robust. Ab in den Besteckkorb (unten).",
    reaktion: "klirr",
    punkte: 15,
  },
  {
    id: "topf",
    name: "Kochtopf",
    emoji: "🍲",
    kategorie: "echt",
    richtigeZone: "spuelmaschine",
    korb: "unten",
    groesse: [2, 1], // belegt mehrere Zellen
    material: "Edelstahl",
    hinweis: "Großer Topf – braucht zwei Zellen unten.",
    reaktion: "klirr",
    punkte: 25,
  },

  // ---------- Fallen (Kern-Logik) ----------
  {
    id: "holzbrett",
    name: "Holzbrett",
    emoji: "🪵",
    kategorie: "falle",
    richtigeZone: "handwaesche",
    korb: null,
    groesse: [2, 1],
    material: "Holz",
    hinweis: "Holz quillt auf und reißt – NUR Handwäsche!",
    reaktion: "quellen",
    punkte: 30,
    gagBonus: 3,
  },
  {
    id: "gusseisenpfanne",
    name: "Gusseisenpfanne",
    emoji: "🍳",
    kategorie: "falle",
    richtigeZone: "handwaesche",
    korb: null,
    groesse: [2, 2],
    material: "Gusseisen",
    hinweis: "Rostet in der Maschine – bitte per Hand.",
    reaktion: "rost_dampf",
    punkte: 30,
    gagBonus: 3,
  },
  {
    id: "thermobecher",
    name: "Thermobecher",
    emoji: "🥤",
    kategorie: "falle",
    richtigeZone: "handwaesche",
    korb: null,
    groesse: [1, 1],
    material: "Edelstahl + Dichtung",
    hinweis: "Nicht spülmaschinenfest, Dichtung leidet – Handwäsche.",
    reaktion: "leck",
    punkte: 25,
    gagBonus: 3,
  },

  // ---------- Gag-Teile ----------
  {
    id: "gummiente",
    name: "Gummiente",
    emoji: "🦆",
    kategorie: "gag",
    richtigeZone: "spuelmaschine",
    korb: "oben",
    groesse: [1, 1],
    material: "Gummi",
    hinweis: "Passt ironisch perfekt nach oben. Quietsch-Bonus!",
    reaktion: "quietsch",
    punkte: 10,
    gagBonus: 8, // ironisch perfekt -> Bonus
  },
  {
    id: "smartphone",
    name: "Smartphone",
    emoji: "📱",
    kategorie: "gag",
    richtigeZone: "muell", // gehört definitiv NICHT in die Maschine
    korb: null,
    groesse: [1, 1],
    material: "Elektronik",
    hinweis: "Elektronik! In der Maschine gibt's Funkenregen.",
    reaktion: "funken",
    punkte: 10,
    gagBonus: 6,
  },
  {
    id: "katze",
    name: "Katze",
    emoji: "🐈",
    kategorie: "gag",
    richtigeZone: "muell", // "weg vom Band" – gehört auf keinen Fall rein
    korb: null,
    groesse: [1, 1],
    material: "Fell, sehr lebendig",
    hinweis: "Springt kreischend wieder raus. Nicht spülen!",
    reaktion: "katze_flucht",
    punkte: 10,
    gagBonus: 7,
  },
];

// Export für Modul-losen Browser-Betrieb
if (typeof window !== "undefined") {
  window.ITEMS = ITEMS;
}
