# Spül dich frei 🫧

Ein cozy-chaotisches Spülmaschinen-Einräumspiel. Vom Fließband kommt Geschirr –
und ziemlich absurdes Zeug. Entscheide erst **ob** ein Teil in die Maschine
gehört, dann **wohin** es effizient kommt. Bewusst **kein** Tetris-Reflexspiel,
sondern Effizienz + Urteilsvermögen.

Rein **HTML/CSS/JavaScript**, keine Frameworks, kein Build-Step, keine
Server-Abhängigkeit.

## Starten

Am einfachsten reicht ein Doppelklick auf `index.html`. Empfohlen (u. a. für
korrekte Pointer-Events auf allen Browsern) ein kleiner lokaler Server:

```bash
# Python 3
python -m http.server 8000
# dann im Browser öffnen:
# http://localhost:8000
```

Alternativ z. B. `npx serve` – aber nichts davon ist zwingend nötig.

## Steuerung

- **Ziehen** (Maus oder Touch): Das aktuelle Teil in eine Zone bzw. einen Korb.
- Zonen: **Handwäsche**, **Müll / Raus**, oder in die **Spülmaschine** (zwei Körbe).
- **🔍 Etikett prüfen**: Deckt Material + Hinweis auf – kostet einen kurzen Moment.
- **Maschine starten ▶**: Wertet die Ladung aus und leert die Maschine
  (startet automatisch, sobald die Körbe gut gefüllt sind).

### Pack-Regeln

- **Teller** stehen senkrecht **unten** (2 Zellen hoch).
- **Gläser / Tassen / Plastik** kommen nach **oben**.
- **Besteck & Töpfe** nach **unten** (Töpfe belegen mehrere Zellen).
- Falscher Korb oder kein Platz → das Teil bleibt in der Hand.

### Druck

Das Fließband füllt sich mit der Zeit und wird schneller. Läuft es über
(`8 / 8`), ist das Spiel vorbei. Kein Timer – nur Durchsatz-Druck.

## Scoring (dreiteilig, pro Ladung)

- **Sortier-Genauigkeit** – richtig ein-/aussortiert.
- **Pack-Effizienz** – wie voll die Körbe sind.
- **Kein Schaden** – nichts Falsches in die Maschine gelegt.
- **Gag-Bonus** – kleiner Trostpunkt für spektakuläre Fehler.
- **Combo** – wenn eine Ladung auf allen drei Achsen sauber ist.

## Projektstruktur

| Datei        | Zweck                                                        |
|--------------|-------------------------------------------------------------|
| `index.html` | Markup + Overlays                                           |
| `style.css`  | Layout, CSS-Grid-Körbe, Animationen                        |
| `game.js`    | Spiel-State, Render, Input (Pointer-Drag), Scoring         |
| `items.js`   | **Datengetriebenes Objektsystem** – alle Teile als Datensätze |

### Neues Teil hinzufügen

Kein Sonderfall im Code nötig – einfach einen Eintrag in `items.js` ergänzen:

```js
{
  id: "gusseisenpfanne",
  name: "Gusseisenpfanne",
  emoji: "🍳",
  kategorie: "falle",           // echt | falle | gag
  richtigeZone: "handwaesche",  // spuelmaschine | handwaesche | muell
  korb: null,                   // unten | oben | null
  groesse: [2, 2],              // belegte Grid-Zellen [Spalten, Reihen]
  material: "Gusseisen",
  hinweis: "Rostet – bitte per Hand.",
  reaktion: "rost_dampf",       // Key in REACTIONS (game.js)
  punkte: 30,
  gagBonus: 3,                  // optional
}
```

Neue Reaktions-Effekte kommen als Eintrag in `REACTIONS` (`game.js`).

## Getroffene Design-Entscheidungen (MVP)

Der Prompt ließ ein paar Regeln offen; hier die gewählten Defaults:

- **„Raus"-Fälle** (Katze, Smartphone) nutzen die Zone **Müll / Raus** als
  „gehört nicht in die Maschine". Legt man sie trotzdem hinein, gibt es die
  Gag-Reaktion + Schaden, aber einen kleinen Trostpunkt.
- **Körbe**: je 6 × 2 Zellen. Auto-Start ab ~85 % Füllung, manuell jederzeit.
- **Tempo** steigt pro gespawntem Teil leicht an (bis zu einer Untergrenze).
- Platzhalter-Assets sind Emojis/CSS-Formen (wie fürs MVP vorgesehen).

## Später (nicht Teil des MVP)

Der Code ist bewusst rein clientseitig, damit er ohne Umbau via **Capacitor**
zu iOS/Android verpackt werden kann.
