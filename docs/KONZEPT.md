# Weltreise – Konzept

Stand: 01.12.2026 · Status: Konzept abgestimmt, noch kein Code

Eine kleine App für Franzi und Philipp: alle Reisen (allein, zusammen, geplant) auf einer detaillierten Weltkarte, gemeinsam gepflegt und zwischen beiden Handys synchronisiert. Nachfolger des R/Quarto-Skripts `Weltreise.qmd` (Leaflet-Karte mit vier Ebenen).

---

## 1. Rahmenbedingungen

| Thema | Entscheidung |
|---|---|
| Nutzer | genau zwei: Franzi und Philipp |
| Geräte | Franzi: iPhone (Safari), Philipp: Android (Chrome). Beides als PWA („Zum Home-Bildschirm“) |
| Code | öffentliches Repo `Weltreise`, GitHub Pages über GitHub Actions |
| Daten | **niemals** im öffentlichen Repo. Nur lokal auf dem Gerät und im privaten Repo `Weltreise_privat` |
| Sync | automatisch über `Weltreise_privat` (GitHub-API), zusätzlich Datei-Austausch (z. B. per WhatsApp) |
| Zugang | ein gemeinsamer fine-grained Token, der nur auf `Weltreise_privat` → Contents (Lesen/Schreiben) darf. Franzi braucht kein GitHub-Konto |
| Fotos | nicht in Phase 1–6, evtl. später |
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
  - Ortssuche: **GeoNames cities15000** (~25.000 Orte > 15.000 Einwohner, CC-BY 4.0, mit deutschen Namen), beim Build zu kompaktem JSON aufbereitet und in die App eingebaut → Suche offline, keine Anfragen an fremde Dienste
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
  von?: string; bis?: string // ISO-Datum, optional
  jahr?: number              // für alte Reisen ohne genaues Datum
  stationen: Station[]       // in Reihenfolge
  notiz?: string
  packliste: PackItem[]
  budget?: { geplant?: number; ausgaben: Ausgabe[] }
  tagebuch: TagebuchEintrag[]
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
2. **`Weltreise_privat/reisen.json`** – gemeinsamer Stand
3. **Sync-Datei** – derselbe JSON-Inhalt, z. B. per WhatsApp verschickt

### Zusammenführen (`lib/merge.ts`, reine Funktion mit Tests)
- Pro Datensatz über `id`: der mit dem neueren `geaendert` gewinnt.
- Gelöschte Datensätze bleiben als Grabstein (`geloescht: true`) erhalten, damit sie nicht wieder auftauchen. Aufräumen von Grabsteinen älter als 1 Jahr.
- Reise wird als Ganzes verglichen (inkl. Stationen). Das reicht bei zwei Personen. Gleichzeitiges Bearbeiten derselben Reise auf beiden Handys → die spätere Änderung gewinnt, die App zeigt einen Hinweis.

### Ablauf GitHub-Sync (`lib/githubSync.ts`)
1. `GET /repos/PhilippWagner94/Weltreise_privat/contents/reisen.json` → Inhalt + `sha`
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

## 7. Weitere Funktionen

- **Statistik**: Anzahl Länder (je Person, gemeinsam), Prozent der Welt, Kontinente, Länder pro Jahr, grobe Kilometer (Luftlinie zwischen Stationen), längste Reise
- **Rückblick**: Jahresrückblick pro Jahr, „Heute vor X Jahren waren wir in …“ auf der Startseite
- **Wunschliste mit Match**: Jeder bewertet Ziele für sich (0–3), bei beidseitigem Interesse ❤️ Match. Aus einem Wunsch wird mit einem Tipp eine geplante Reise.
- **Countdown** bis zur nächsten geplanten Reise auf der Startseite
- **Packliste** pro Reise, mit Vorlagen (Strand, Städtetrip, Wandern, Winter), abhakbar
- **Budget** pro Reise: geplanter Betrag, Ausgaben mit Kategorie, Summe
- **Tagebuch** pro Reise: kurze Einträge mit Datum und Autor
- **Lieblingsorte** pro Station mit Kategorie, als eigene Pins auf der Karte

## 8. Navigation

Unten, große Tippflächen, Safe-Area:

| Tab | Inhalt |
|---|---|
| 🌍 Karte | Startansicht, Umschalter, Filter, Zeitregler |
| 🧳 Reisen | Liste (Filter wer/Status/Jahr), Reise-Detail, Eintragen |
| ✨ Pläne | geplante Reisen mit Countdown, Wunschliste mit Matches |
| 📊 Statistik | Zahlen, Rückblick |
| ⚙️ Mehr | Ich bin …, Sync (Token, Status, jetzt abgleichen), Datei teilen/einlesen, Info |

## 9. Ordnerstruktur

```
app/
  src/
    components/   ui.tsx, Fehlergrenze.tsx, ...
    features/
      karte/      MapLibre-Karte, Ebenen, Infoblatt, Zeitregler
      reisen/     Liste, Detail, Eintragen, Stationen
      plaene/     Wunschliste, Countdown, Packliste, Budget
      statistik/
      einstellungen/
    lib/          kategorien.ts, merge.ts, githubSync.ts, statistik.ts, geo.ts (+ *.test.ts)
    store/        Zustand, laden/speichern, Migrationen
    data/         Packlisten-Vorlagen, feste Listen
  public/geo/     aufbereitete Länder-, Regionen-, Orte-Dateien
  scripts/        geodaten.mjs, import-laenderliste.mjs
docs/
  KONZEPT.md
  PROJEKT-BACKUP.md   (Stand und Entscheidungen pro Version, für neue Chats)
```

## 10. Phasen

| Phase | Inhalt | Ergebnis |
|---|---|---|
| 1 | Gerüst (React/Vite/PWA/Deploy), Datenmodell, lokaler Speicher, Geodaten-Skript, **Länderkarte mit Globus**, Schnell-Eintrag, Reisen-Liste, Sync-Datei teilen/einlesen, Import der alten Liste | Die R-Karte ist ersetzt, beide Handys haben dieselben Daten (per Datei) |
| 2 | **GitHub-Sync** über `Weltreise_privat`, Einstellungen (Ich bin …, Token, Status) | automatischer Abgleich |
| 3 | **Reiseverlauf**: Stationen, Ortssuche, Tippen auf Karte, Verkehrsmittel, Routen, Orte- und Regionen-Ansicht | detaillierte Karte |
| 4 | Statistik, Zeitregler, Jahresrückblick, „Heute vor X Jahren“ | |
| 5 | Wunschliste mit Match, Countdown, Packliste, Budget | |
| 6 | Tagebuch, Lieblingsorte | |
| später | evtl. Fotos (dann Dexie und ggf. anderer Speicher) | |

Jede Phase: erst Fachlogik in `lib/` mit Tests, dann Oberfläche. Am Ende Smoke-Test (Playwright) und Test auf beiden echten Geräten.

## 11. Risiken und offene Punkte

- **iOS-Speicher**: Jede Home-Bildschirm-App hat eigenen Speicher, und Safari kann Website-Daten löschen. Abgesichert durch den Sync, der bei Leerstand alles neu lädt.
- **Größe der Geodaten**: Admin-1 und Ortsliste müssen klein genug für mobiles Laden sein (Ziel: < 5 MB gesamt, Regionen nachladen).
- **Token-Ablauf**: Erinnerung in der App, Anleitung zum Erneuern in der README.
- **GitHub-API-Limit**: 5.000 Anfragen pro Stunde mit Token, für zwei Personen unkritisch.
- **Namensnennung**: OpenFreeMap/OSM und GeoNames müssen in der App unter „Info“ genannt werden.
