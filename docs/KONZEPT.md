# Weltreise – Konzept

Stand: 01.12.2026 · Status: Version 0.8.0 – alle Phasen 1–7 umgesetzt; Checklisten liegen seit 0.8.0 in der Notizen-App (siehe PROJEKT-BACKUP.md)

Eine kleine App für Franzi und Philipp: alle Reisen (allein, zusammen, geplant) auf einer detaillierten Weltkarte, gemeinsam gepflegt und zwischen beiden Handys synchronisiert. Nachfolger des R/Quarto-Skripts `Weltreise.qmd` (Leaflet-Karte mit vier Ebenen).

---

## 1. Rahmenbedingungen

| Thema | Entscheidung |
|---|---|
| Nutzer | genau zwei: Franzi und Philipp |
| Geräte | Franzi: iPhone (Safari), Philipp: Android (Chrome). Beides als PWA („Zum Home-Bildschirm“) |
| Code | öffentliches Repo `Weltreise`, GitHub Pages über GitHub Actions |
| Daten | **niemals** im öffentlichen Repo. Nur lokal auf dem Gerät und im privaten Repo `Apps_privat` (gemeinsam für alle Apps, Datei `weltreise/reisen.json`) |
| Sync | automatisch über `Apps_privat` (GitHub-API), zusätzlich Datei-Austausch (z. B. per WhatsApp) |
| Zugang | ein gemeinsamer fine-grained Token, der nur auf `Apps_privat` → Contents (Lesen/Schreiben) darf. Franzi braucht kein GitHub-Konto |
| Reisepläne | ausführliche Ablaufpläne (Tag für Tag: was, wann, wo, wie) sind Teil einer Reise und unterwegs offline einsehbar. Erstellt werden sie meist mit Claude und per Datei importiert (siehe Abschnitt 7) |
| Fotos | nicht in Phase 1–7, evtl. später |
| Teilen mit Dritten | nicht geplant (kein Nur-Lese-Link, kein Poster-Export) |
| Offline | App funktioniert vollständig offline, Sync holt nach |
| Kosten | 0 € (GitHub Free, OpenFreeMap, Natural Earth, GeoNames) |

## 2. Tech-Stack

Wie in den anderen Apps (siehe `Allgemein/app-learnings.md`):

- React 18, TypeScript (strict), Vite 5, Vitest, `vite-plugin-pwa` (`autoUpdate`), HashRouter
- Deploy: `.github/workflows/deploy.yml` (npm ci → test → build → Pages), `base: '/Weltreise/'`
- UI-Bausteine, Fehlergrenze und Toast aus dem Unterrichtsorganizer übernehmen
- **Karte: MapLibre GL JS** (ab v5 mit Globus-Projektion)
  - Grundkarte: Vektor-Kacheln von **OpenFreeMap** (kein API-Schlüssel, OSM-Daten, Namensnennung nötig)
  - Länderflächen: **Natural Earth** Admin-0 (gemeinfrei), vereinfacht per mapshaper, mit ISO-Codes
  - Regionen: Natural Earth Admin-1 (Bundesländer, US-Staaten, Provinzen), vereinfacht, wird erst bei Bedarf nachgeladen
  - Ortssuche: **Natural Earth Populated Places** (7.322 Orte mit deutschen Namen, gemeinfrei) als Offline-Liste, dazu Online-Suche über **Photon** (OpenStreetMap, nur der Suchtext wird gesendet). GeoNames war beim Aufbereiten nicht erreichbar.
  - Land/Region zu einem Punkt: Punkt-in-Polygon gegen Admin-0/Admin-1 (z. B. `@turf/boolean-point-in-polygon`)
- Speicher: **ein JSON-Zustand in `localStorage`** (Muster `store.ts` aus der Japanisch-App) plus `navigator.storage.persist()`. Begründung: kleine Datenmenge, keine Bilder, und der Sync arbeitet sowieso mit dem ganzen Dokument. Falls später Fotos kommen → Umstieg auf Dexie.

## 3. Datenmodell

Grundidee: Es gibt **Reisen**, Länder und Regionen werden daraus **abgeleitet**, nicht separat gepflegt.

```ts
type Person = 'franzi' | 'philipp'

interface Basis {            // jeder synchronisierte Datensatz
  id: string                 // UUID
  geaendert: string          // ISO-Zeitpunkt der letzten Änderung
  geaendertVon: Person
  geloescht?: true           // „Grabstein“, damit Löschungen sich synchronisieren
}

interface Reise extends Basis {
  titel: string
  status: 'war' | 'geplant'
  personen: Person[]         // [franzi], [philipp] oder beide
  mitreisende?: string[]     // weitere Personen als Text, z. B. ['Anna', 'Tom']
  von?: string; bis?: string // ISO-Datum, optional
  jahr?: number              // für alte Reisen ohne genaues Datum
  stationen: Station[]       // in Reihenfolge
  notiz?: string
  packliste: PackItem[]
  budget?: { geplant?: number; ausgaben: Ausgabe[] }
  tagebuch: TagebuchEintrag[]
  plan?: Reiseplan           // ausführlicher Ablaufplan, siehe Abschnitt 7
}

interface Station {
  id: string
  ort: Ort
  von?: string; bis?: string
  anreise?: 'flug' | 'zug' | 'auto' | 'bus' | 'faehre' | 'schiff' | 'fuss' | 'sonst'
  notiz?: string
  lieblingsorte: Lieblingsort[]
}

interface Ort {
  name: string
  land: string               // ISO 3166-1 alpha-3, z. B. 'JPN'
  region?: string            // ISO 3166-2, z. B. 'JP-26'
  lat?: number; lng?: number // fehlt beim reinen Länder-Schnelleintrag
  geonamesId?: number
}

interface Lieblingsort {
  id: string
  name: string
  kategorie: 'essen' | 'cafe' | 'bar' | 'unterkunft' | 'strand' | 'natur' | 'aussicht' | 'kultur' | 'sonstiges'
  lat?: number; lng?: number
  notiz?: string
}

interface Wunsch extends Basis {
  ziel: Ort                  // Land oder konkreter Ort
  interesse: Record<Person, 0 | 1 | 2 | 3>   // 0 = egal … 3 = unbedingt
  notiz?: string
}
// Match ❤️, wenn beide ≥ 2

interface Reiseplan {
  quelle?: { titel: string; url?: string; importiert: string }  // z. B. Link auf das Claude-Dokument
  hinweis?: string           // Einleitung, z. B. „Abläufe vorläufig“
  tage: PlanTag[]
  waehrung?: { basis: 'EUR'; kurse: Record<string, number> }  // z. B. { USD: 0.90 }
}

interface PlanTag {
  id: string
  datum: string              // ISO-Datum
  art: 'anreise' | 'landtag' | 'seetag' | 'reisetag' | 'abreise' | 'frei'
  stationId?: string         // Verknüpfung zur Station (Hafen, Stadt)
  zeitfenster?: { von?: string; bis?: string; text?: string }  // z. B. Liegezeit 08:00–16:00, „Tender“
  titel?: string             // z. B. „Blue Hole und Dunn's River Falls“
  kurz?: string              // eine Zeile für die Übersicht
  beschreibung?: string      // Fließtext (einfaches Markdown)
  buchung?: {
    status: 'gebucht' | 'angefragt' | 'offen' | 'keine'
    anbieter?: string
    preis?: Betrag; proPerson?: boolean
    hinweis?: string         // z. B. „no port, no pay“
  }
  ablauf: Programmpunkt[]    // „Grober Ablauf“
  checkliste: CheckItem[]    // „Woran wir denken sollten“, abhakbar
  kosten?: { von: Betrag; bis?: Betrag; text?: string }  // Schätzung
}

interface Programmpunkt { id: string; von?: string; bis?: string; ca?: boolean; text: string; ort?: Ort; nurZuZweit?: boolean }
interface CheckItem     { id: string; text: string; erledigt?: boolean; erledigtVon?: Person }
interface Betrag        { wert: number; waehrung: 'EUR' | 'USD' | string }

interface Zustand {
  format: 'weltreise'
  version: 1
  reisen: Reise[]
  wuensche: Wunsch[]
}
```

Feste Listen statt freier Eingabe (Learning „feste Kategorien“): Verkehrsmittel, Lieblingsort-Kategorien, Packlisten-Vorlagen.

### Abgeleitete Länder-Kategorie

Pro Land (analog pro Region), nur Reisen mit `status: 'war'`:

| Kategorie | Regel | Farbe (Vorschlag) |
|---|---|---|
| Zusammen | mindestens eine Reise mit beiden | Rot |
| Beide, getrennt | Franzi und Philipp jeweils allein, nie zusammen | Violett |
| Nur Franzi | | Blau |
| Nur Philipp | | Grün |
| Geplant | noch nicht besucht, aber Reise mit `status: 'geplant'` | Gelb, schraffiert |
| Wunsch-Match | nur in der Wunsch-Ansicht | Herz-Markierung |

Die Kategorie-Logik ist eine reine Funktion in `lib/kategorien.ts` mit Tests.

## 4. Synchronisation

### Speicherorte
1. **Lokal** (`localStorage`) – Quelle für die Oberfläche, funktioniert offline
2. **`Apps_privat/weltreise/reisen.json`** – gemeinsamer Stand (bis 0.7.0: `Weltreise_privat/reisen.json`)
3. **Sync-Datei** – derselbe JSON-Inhalt, z. B. per WhatsApp verschickt

### Zusammenführen (`lib/merge.ts`, reine Funktion mit Tests)
- Pro Datensatz über `id`: der mit dem neueren `geaendert` gewinnt.
- Gelöschte Datensätze bleiben als Grabstein (`geloescht: true`) erhalten, damit sie nicht wieder auftauchen. Aufräumen von Grabsteinen älter als 1 Jahr.
- Reise wird als Ganzes verglichen (inkl. Stationen). Das reicht bei zwei Personen. Gleichzeitiges Bearbeiten derselben Reise auf beiden Handys → die spätere Änderung gewinnt, die App zeigt einen Hinweis.

### Ablauf GitHub-Sync (`lib/githubSync.ts`)
1. `GET /repos/PhilippWagner94/Apps_privat/contents/weltreise/reisen.json` → Inhalt + `sha`
2. mit lokalem Stand zusammenführen
3. falls sich etwas geändert hat: `PUT` mit neuem Inhalt und altem `sha`
4. bei Konflikt (409/422, der andere war schneller): einmal ab Schritt 1 wiederholen
5. lokalen Stand speichern, Zeitpunkt „zuletzt abgeglichen“ merken

Auslöser: App-Start, Rückkehr in die App, ein paar Sekunden nach einer Änderung (gebündelt), Knopf „Jetzt abgleichen“. Ohne Netz → Hinweis „nicht abgeglichen“, nächster Versuch später.

Der Commit im privaten Repo bekommt eine Nachricht wie „Sync von Franzi: 2 Reisen geändert“. Damit ist die Git-Historie gleichzeitig ein Backup.

### Token
- wird in den Einstellungen eingegeben und nur auf dem Gerät gespeichert (`localStorage`), nie im Code oder Repo
- Knopf „Verbindung testen“
- Ablaufdatum wird beim Test ausgelesen, sofern möglich. Die App erinnert 30 Tage vorher ans Erneuern.
- „Ich bin …“ (Franzi / Philipp) wird separat in den Einstellungen gewählt

### Sync-Datei
- „Als Datei teilen“ → Web Share API (WhatsApp, Mail …), Fallback Download
- „Datei einlesen“ → gleicher Merge wie beim GitHub-Sync, danach Zusammenfassung („3 neue Reisen, 1 geändert“)

## 5. Karte

### Ansichten (Umschalter oben)
- **Länder**: Länderflächen nach Kategorie eingefärbt
- **Regionen**: Bundesländer/Staaten/Provinzen nach Kategorie
- **Orte**: Pins für alle Stationen und Lieblingsorte, Reiserouten als Linien (Flug als Bogen, sonst gerade bzw. gestrichelt je Verkehrsmittel)

### Bedienung
- Rausgezoomt **Globus**, beim Reinzoomen flache Karte bis auf Straßenebene
- Filter-Chips: Zusammen / Franzi / Philipp / Geplant
- **Zeitregler**: „Stand Jahr X“, mit Abspielknopf, der die Karte Jahr für Jahr füllt
- Antippen (kein Hover) eines Landes/Pins → Infoblatt: alle Reisen dorthin, wer, wann, Schnellaktion „Reise hinzufügen“
- Kleine Länder (Malta, Singapur, Vatikan …) bekommen zusätzlich einen antippbaren Punkt
- Ausgewählte Reise: nur deren Route wird hervorgehoben, Karte zoomt darauf

### Daten aufbereiten (Skript `scripts/geodaten.mjs`, läuft vor dem Build)
- Natural Earth Admin-0 und Admin-1 herunterladen, mit mapshaper vereinfachen, nur nötige Felder (ISO-Codes, deutscher Name)
- GeoNames cities15000 → `[id, name_de, lat, lng, iso3, admin1]` als kompaktes JSON
- Prüfung im Skript: alle Länder haben ISO-Code und deutschen Namen, keine doppelten IDs, Dateigrößen im Rahmen

## 6. Reisen eintragen

### Schnell (für alte Reisen und die Liste aus `Länder.xlsx`)
Land(er) wählen → Jahr → wer war dabei → fertig. Ergibt eine Reise mit Stationen ohne Koordinaten.

### Ausführlich (Reiseverlauf)
1. **Reise anlegen**: Titel, Zeitraum (oder nur Jahr), wer dabei war, Status
2. **Stationen hinzufügen**, wahlweise
   - Ortssuche („Kyo…“ → Kyoto, Japan)
   - Tippen auf die Karte (für kleine Orte, Strände, Hütten)
   - aktueller Standort („Ich bin gerade hier“)
3. pro Station optional: von–bis, Notiz, Lieblingsorte
4. **Verkehrsmittel** zwischen zwei Stationen wählen (✈️ 🚆 🚗 🚌 ⛴️ 🚶)
5. Reihenfolge per ▲▼ ändern (kein Ziehen, iOS)
6. Land und Region werden automatisch aus den Koordinaten bestimmt

Eine Schnell-Reise lässt sich später zu einer ausführlichen ausbauen.

### Einmaliger Import der alten Liste
`Länder.xlsx` (Spalten Land, Franzi, Philipp, Gemeinsam, Geplant) wird **nicht** ins Repo gelegt. Philipp schickt sie im Chat, ein Skript wandelt sie in eine Sync-Datei (deutsche Ländernamen → ISO-Codes, je Zeile eine Schnell-Reise), die per „Datei einlesen“ übernommen wird.

## 7. Reisepläne (Ablaufplan)

> Seit 0.8.0 liegen alle Checklisten (Tag, Vorbereitung, Packliste) in der Notizen-App; Weltreise verlinkt nur. Die Abschnitte zu Checklisten unten beschreiben den Stand bis 0.7.

Vorbild: das Claude-Dokument „Karibik-Kreuzfahrt AIDAdiva Feb 2027 – Ausflugsplan“. Es besteht aus einer Übersichtstabelle (Datum, Hafen, Aufenthalt, Tour, Kurzbeschreibung), Tagesplänen (Beschreibung, grober Ablauf mit Uhrzeiten, „Woran wir denken sollten“) und einer Kostenschätzung. Genau diese Teile bildet `Reiseplan` ab.

### Ansichten
- **Übersicht** (in der Reise): eine Zeile pro Tag mit Datum, Ort, Zeitfenster, Titel und Buchungsstatus als farbigem Chip (gebucht / angefragt / offen). Seetage und Reisetage erscheinen kompakt.
- **Tagesplan**: Beschreibung, Ablauf als Zeitleiste, Checkliste zum Abhaken, Buchung (Anbieter, Preis), Kostenschätzung, Ort auf der Karte.
- **Heute** (während einer Reise automatisch auf der Startseite): der heutige Tag mit dem nächsten Programmpunkt, der Uhrzeit fürs Zurück-an-Bord bzw. die Abfahrt und offenen Checklisten-Punkten. Morgen als Vorschau.
- **Offene Punkte über die ganze Reise**: alle nicht abgehakten Checklisten-Punkte und alle Tage mit Status „angefragt“ oder „offen“, z. B. für die Wochen vor der Abfahrt.
- **Kosten**: Summe aus gebuchten Preisen und Schätzungen, umgerechnet in Euro (Kurs steht im Plan), pro Person und gesamt.
- **Karte**: Die Stationen des Plans ergeben die Route (bei Kreuzfahrten Verkehrsmittel „schiff“), Landtage als nummerierte Pins.

Alles funktioniert offline, was auf einem Schiff ohne Internet entscheidend ist.

### Wie kommen die Pläne in die App?
1. **Import aus Claude (Hauptweg):** Der Plan wird wie bisher mit Claude erarbeitet. Am Ende erzeugt Claude eine Plan-Datei (`*.weltreise.json`, gleiches Format wie die Sync-Datei). Sie wird über „Datei einlesen“ übernommen. Das Format wird in `docs/PLAN-FORMAT.md` beschrieben, damit jeder neue Claude-Chat die Datei erzeugen kann. Orte bekommen dabei gleich Koordinaten.
2. **Bearbeiten in der App:** Uhrzeiten anpassen, Punkte ergänzen, Status von „angefragt“ auf „gebucht“ setzen, abhaken.
3. **Link zur Quelle:** Jede importierte Reise merkt sich den Link auf das Claude-Dokument („Plan in Claude öffnen“).

### Erneuter Import (Plan hat sich in Claude geändert)
- Tage und Programmpunkte haben stabile IDs (von Claude vergeben, z. B. `karibik27-0208`). Ein neuer Import ersetzt Inhalt und Ablauf der Tage.
- **Abgehakte Checklisten-Punkte bleiben erhalten**, sofern der Punkt im neuen Import noch existiert.
- Vor dem Übernehmen zeigt die App, was sich ändert („3 Tage geändert, 1 neu“).

### Sync-Feinheit
Abhaken passiert oft gleichzeitig auf beiden Handys. Deshalb werden Checklisten-Punkte beim Zusammenführen **einzeln** verglichen (erledigt gewinnt, mit `erledigtVon`). Der Rest der Reise wird weiterhin als Ganzes verglichen.

## 8. Weitere Funktionen

- **Statistik**: Anzahl Länder (je Person, gemeinsam), Prozent der Welt, Kontinente, Länder pro Jahr, grobe Kilometer (Luftlinie zwischen Stationen), längste Reise
- **Rückblick**: Jahresrückblick pro Jahr, „Heute vor X Jahren waren wir in …“ auf der Startseite
- **Wunschliste mit Match**: Jeder bewertet Ziele für sich (0–3), bei beidseitigem Interesse ❤️ Match. Aus einem Wunsch wird mit einem Tipp eine geplante Reise.
- **Countdown** bis zur nächsten geplanten Reise auf der Startseite
- **Packliste** pro Reise, mit Vorlagen (Strand, Städtetrip, Wandern, Kreuzfahrt, Winter), abhakbar. Dinge aus den Tagesplänen (z. B. „Wasserschuhe“) lassen sich mit einem Tipp übernehmen.
- **Budget** pro Reise: geplanter Betrag, Ausgaben mit Kategorie, Summe
- **Tagebuch** pro Reise: kurze Einträge mit Datum und Autor
- **Lieblingsorte** pro Station mit Kategorie, als eigene Pins auf der Karte

## 9. Navigation

Unten, große Tippflächen, Safe-Area:

| Tab | Inhalt |
|---|---|
| 🌍 Karte | Startansicht, Umschalter, Filter, Zeitregler. Während einer Reise steht oben die Karte „Heute“ |
| 🧳 Reisen | Liste (Filter wer/Status/Jahr), Reise-Detail mit Plan (Übersicht, Tagespläne, offene Punkte, Kosten), Eintragen |
| ✨ Pläne | geplante Reisen mit Countdown, Wunschliste mit Matches |
| 📊 Statistik | Zahlen, Rückblick |
| ⚙️ Mehr | Ich bin …, Sync (Token, Status, jetzt abgleichen), Datei teilen/einlesen, Info |

## 10. Ordnerstruktur

```
app/
  src/
    components/   ui.tsx, Fehlergrenze.tsx, ...
    features/
      karte/      MapLibre-Karte, Ebenen, Infoblatt, Zeitregler
      reisen/     Liste, Detail, Eintragen, Stationen
      reiseplan/  Übersicht, Tagesplan, Heute, offene Punkte, Kosten, Plan-Import
      plaene/     Wunschliste, Countdown, Packliste, Budget
      statistik/
      einstellungen/
    lib/          kategorien.ts, merge.ts, githubSync.ts, statistik.ts, geo.ts, reiseplan.ts (+ *.test.ts)
    store/        Zustand, laden/speichern, Migrationen
    data/         Packlisten-Vorlagen, feste Listen
  public/geo/     aufbereitete Länder-, Regionen-, Orte-Dateien
  scripts/        geodaten.mjs, import-laenderliste.mjs
docs/
  KONZEPT.md
  PLAN-FORMAT.md      (Format der Plan-Datei, Vorlage für Claude)
  PROJEKT-BACKUP.md   (Stand und Entscheidungen pro Version, für neue Chats)
```

## 11. Phasen

| Phase | Inhalt | Ergebnis |
|---|---|---|
| 1 | Gerüst (React/Vite/PWA/Deploy), Datenmodell, lokaler Speicher, Geodaten-Skript, **Länderkarte mit Globus**, Schnell-Eintrag, Reisen-Liste, Sync-Datei teilen/einlesen, Import der alten Liste | Die R-Karte ist ersetzt, beide Handys haben dieselben Daten (per Datei) |
| 2 | **GitHub-Sync** über `Apps_privat`, Einstellungen (Ich bin …, Token, Status) | automatischer Abgleich |
| 3 | **Reisepläne**: Datenmodell, `PLAN-FORMAT.md`, Plan-Import mit Vorschau, Übersicht, Tagesplan, Heute-Ansicht, offene Punkte, Kosten, Countdown. Karibik-Plan als erster echter Import | Karibik-Plan auf beiden Handys, **vor Abreise am 05.02.2027** |
| 4 | **Reiseverlauf** ✓ (vorgezogen in 0.2.0: Stationen, Ortssuche, Tippen auf Karte, Verkehrsmittel, Routenkarte pro Reise). Offen: Orte- und Regionen-Ansicht auf der Weltkarte | detaillierte Karte |
| 5 | Statistik, Zeitregler, Jahresrückblick, „Heute vor X Jahren“ | |
| 6 | Wunschliste mit Match, Packliste, Budget | |
| 7 | Tagebuch, Lieblingsorte | |
| später | evtl. Fotos (dann Dexie und ggf. anderer Speicher) | |

Jede Phase: erst Fachlogik in `lib/` mit Tests, dann Oberfläche. Am Ende Smoke-Test (Playwright) und Test auf beiden echten Geräten.

## 12. Risiken und offene Punkte

- **iOS-Speicher**: Jede Home-Bildschirm-App hat eigenen Speicher, und Safari kann Website-Daten löschen. Abgesichert durch den Sync, der bei Leerstand alles neu lädt.
- **Größe der Geodaten**: Admin-1 und Ortsliste müssen klein genug für mobiles Laden sein (Ziel: < 5 MB gesamt, Regionen nachladen).
- **Token-Ablauf**: Erinnerung in der App, Anleitung zum Erneuern in der README.
- **GitHub-API-Limit**: 5.000 Anfragen pro Stunde mit Token, für zwei Personen unkritisch.
- **Namensnennung**: OpenFreeMap/OSM und GeoNames müssen in der App unter „Info“ genannt werden.
- **Termin**: Die Kreuzfahrt beginnt am 05.02.2027. Phase 1–3 sollten bis Mitte Januar fertig und auf beiden Handys getestet sein.
- **Wo ist der Plan „führend“?** Entschieden: Bis zur Abreise wird im Chat mit Claude geplant und neu eingelesen, ab der Abreise nur noch in der App geändert. Erneutes Einlesen überschreibt Tagestexte und Ablauf, nicht aber Häkchen.
