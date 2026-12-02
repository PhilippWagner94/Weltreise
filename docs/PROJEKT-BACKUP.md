# Projekt-Backup Weltreise (für neue Chats)

Kurz: PWA für Franzi (iPhone) und Philipp (Android). Reisen auf einer Globus-Karte, Abgleich zwischen beiden Handys, später Reisepläne aus Claude. Konzept: `docs/KONZEPT.md`. Dateiformat: `docs/PLAN-FORMAT.md`. Übergreifende Learnings: Repo `PhilippWagner94/Allgemein`, `app-learnings.md`.

## Entscheidungen
- Code öffentlich (`Weltreise`, GitHub Pages), Daten nie im Repo. Abgleich über das private Repo `Apps_privat` (gemeinsam für alle Apps, Datei `weltreise/reisen.json`) mit einem gemeinsamen fine-grained Token (nur Contents lesen/schreiben). Token liegt nur auf den Geräten. Repo-Name und Pfad stehen in `app/src/lib/githubSync.ts` (`REPO`).
- Zusätzlich Abgleich per Datei (`*.weltreise.json`, WhatsApp).
- Reisepläne werden bis zur Abreise im Chat mit Claude bearbeitet und als Datei neu eingelesen. Ab Abreise wird nur noch in der App geändert.
- Länder werden über ISO-Codes verknüpft (Natural Earth, `src/data/laender.json`), nicht über Namen.
- Speicher: ein JSON-Zustand in `localStorage`. Pro Datensatz gewinnt beim Abgleich die neuere Änderung, Löschen als Grabstein, Checklisten-Punkte einzeln.
- Karte: MapLibre GL 5 mit Globus, Grundkarte OpenFreeMap „liberty“ (ohne Schlüssel), deutsche Beschriftungen. Ohne Internet: Ersatzstil nur mit Ländergrenzen. Kacheln werden vom Service Worker zwischengespeichert.

## Versionen

### 0.8.0 (02.12.2026) – Checklisten wandern in die Notizen-App
Aufteilung ab jetzt: **Weltreise** zeigt den Ablauf (Tage, Zeitleiste, Heute, Kosten, Karte), **Notizen** (`PhilippWagner94/Notes`, `/Notes/`) hält alle Checklisten. Grundlage: `Notes/docs/VERBINDUNG-WELTREISE.md`.
- Tagesplan: statt „Woran wir denken sollten“ der Knopf **☑️ Checkliste in Notizen** → `/Notes/#/weltreise/<reiseId>/<tagId>?reise=…&titel=<Datum Ort>` (+ `kreuzfahrt=1` bei Kreuzfahrten), mit Zahl offener Punkte, wenn der Notizen-Speicher lesbar ist.
- Reise › Infos: Vorbereitung und Packliste nur noch als Knöpfe → `/Notes/#/weltreise/<reiseId>/vorbereitung` bzw. `/packliste`.
- „Offen“: nur noch Buchungen (angefragt/offen), oben **☑️ Checklisten in Notizen** → `/Notes/#/weltreise/<reiseId>?reise=…`. Tage-Liste zeigt „n offen“ nur noch aus Notizen.
- Heute-Karte: offene Punkte des Tages aus Notizen, sonst keine Angabe.
- Wünsche: bei ❤️ Match **In Notizen planen** → `/Notes/#/neu?vorlage=reise&titel=<Ziel>&wunsch=<id>`.
- Kreuzfahrt erkannt an ≥ 2 Schiffsabschnitten oder einem Seetag.
- Notizen-Speicher wird **nur gelesen** (`localStorage['notizen:daten:v1']`), neu beim Zurückwechseln (focus/visibilitychange/storage). Auf Android teilen sich beide Apps den Speicher, auf dem iPhone nicht (dann keine Zahlen).
- Checklisten-Daten (`checkliste`, `vorbereitung`, `packliste`) bleiben gespeichert und im Abgleich, werden aber nicht mehr angezeigt; `Haken.tsx` entfernt. `PLAN-FORMAT.md`: neue Plan-Dateien brauchen diese Listen nicht mehr.
- Logik in `lib/notizen.ts` (Links, Kreuzfahrt, Lesen, Zählen) mit 7 Tests; 86 Tests gesamt.


### 0.7.1 (02.12.2026) – Gemeinsames Daten-Repo
- Privates Repo umbenannt: `Weltreise_privat` → **`Apps_privat`** (soll künftig Backups, Speicherstände und Abgleich aller Apps aufnehmen).
- Datei liegt jetzt unter `weltreise/reisen.json`. Gibt es sie noch nicht, liest die App einmalig die alte `reisen.json` im Hauptordner und legt beim nächsten Abgleich die neue Datei an. Die alte Datei kann danach gelöscht werden.
- Token bleibt gültig, sofern GitHub die Freigabe beim Umbenennen behält; sonst neuen Token nur für `Apps_privat` anlegen.
- 79 Tests (neu: Umzug aus der alten Ablage)


### 0.7.0 (01.12.2026) – Unterwegs: Ausgaben, Tagebuch, Lieblingsorte
**Neu**
- Karte: Knopf oben rechts (✕ / ☰) blendet Zähler, Filter, Ansicht-Umschalter und Zeitreise aus bzw. ein; wird pro Gerät gemerkt. Offline-Hinweis sitzt darunter.
- Reise: Abschnitt „Unterwegs“ direkt unter der Karte mit 💶 Ausgaben und 📔 Tagebuch; ⭐ Lieblingsorte weiter unten.
- **Ausgaben** `/reise/:id/ausgaben`: Betrag, Datum (heute während der Reise, sonst erster Reisetag), Währung (EUR, Kurse aus dem Plan oder beliebiges Kürzel), Wofür, Kategorie (Unterkunft, Transport, Essen & Trinken, Ausflüge & Eintritt, Einkäufe, Sonstiges), bezahlt von. Summe in Euro (Beträge ohne Kurs separat), Budget mit Balken, Aufteilung nach Kategorie, „Ausgleich bei halbe-halbe“.
- **Tagebuch** `/reise/:id/tagebuch`: Einträge pro Tag mit Autor (farbig), Ort des Tages aus den Stationen.
- **Lieblingsorte**: pro Station mit Art (Essen, Café, Bar, Unterkunft, Strand, Natur, Aussicht, Kultur, Sonstiges), Notiz und optional Position (Karte antippen). Mit Position als Symbol auf der Routenkarte.
- Abgleich: Ausgaben, Tagebuch und Lieblingsorte werden pro Eintrag zusammengeführt (Vereinigung, neuere Änderung gewinnt, Löschen als Grabstein), gleichzeitiges Erfassen auf beiden Handys verliert nichts.
- 78 Tests


### 0.6.0 (01.12.2026) – Wünsche, Rückblick, Regionen
**Neu**
- Tab **✨ Wünsche**: Ziel (Land oder Ort, Offline- und Online-Suche) mit eigener Bewertung anlegen (🙅 eher nicht · 🤔 vielleicht · 😊 gerne · 😍 unbedingt). Bereiche: „Neu von … – was meinst du?“ (Bewertung des anderen bleibt verborgen, bis man selbst bewertet hat), ❤️ Matches (beide ≥ gerne, stärkste zuerst), „Wartet auf …“, „Diesmal kein Match“. Hinweise „Franzi war schon dort“ und „geplant ✓“. Detail: Bewertung ändern, Notiz, **Als Reise planen** (legt geplante Reise an und öffnet sie), löschen.
- Abgleich der Wünsche je Person (`bewertet`-Zeitstempel), gleichzeitiges Bewerten verliert nichts.
- **Jahresrückblick** `/rueckblick/:jahr` (aus der Statistik): Karte des Jahres, Reisen, Länder, neue Länder, km bzw. Reisetage, „Zum ersten Mal“ mit Punkten je Person, Reisen des Jahres, Blättern zwischen Jahren.
- **Heute vor X Jahren** auf der Weltkarte (Reisen mit genauem Zeitraum, Ort des Tages aus den Stationen), zusätzlich zum Countdown.
- **Regionen-Ansicht** (Länder · Regionen · Orte): Natural Earth Admin-1, 4.596 Regionen (`public/geo/regionen.geojson`, 2,1 MB, gzip 0,6 MB, lädt erst beim Umschalten). Orte werden per Punkt-in-Polygon zugeordnet (Küstenorte knapp außerhalb → nächste Region des Landes bis ca. 30 km). Antippen zeigt die Reisen dort.
- Passwortfelder gestylt (Token-Eingabe)
- 74 Tests


### 0.5.0 (01.12.2026) – Pläne bearbeiten, Orte-Ansicht, Zeitreise
**Neu**
- Checklisten (Tag, Vorbereitung, Packliste): Punkte in der App ergänzen (`eigen: true`), umbenennen (✎) und löschen (Grabstein `geloescht`). Pro Punkt gewinnt beim Abgleich die neuere Änderung; eigene Punkte überleben das Einlesen einer neuen Plan-Fassung.
- Tag bearbeiten (✎ im Tagesplan): Titel, Kurzbeschreibung, Liegezeit (Von/Bis + Zusatz), Ablauf (Zeiten, ca., ❤️ zu zweit, Reihenfolge, löschen, neue Punkte), Buchungsstatus, Anbieter, Hinweis, Beschreibung. Neue Plan-Fassung aus Claude ersetzt Texte und Ablauf eines Tages (Hinweis im Formular).
- Plan-Dateien von Claude (`von: "claude"`) gelten beim Einlesen immer als neueste Fassung (Zeitstempel = Einlesezeitpunkt). Vergleich in Vorschau und Abgleich ignoriert Zeitstempel.
- Weltkarte: Umschalter **Länder / Orte** (alle Orte mit Koordinaten als Punkte, Routen als Linien, Farbe je Reise, Filter gelten; Länder blass im Hintergrund; Punkt antippen → Reise) und **⏳ Zeitreise** (Jahresregler mit Abspielen, nur Reisen bis zum Jahr, Reisen ohne Jahr bleiben sichtbar, Zähler passen sich an)
- Karibik-Plan: Notiz beginnt mit „+2“
- 63 Tests


### 0.4.0 (01.12.2026) – Phase 3: Reisepläne
**Neu**
- Reise mit Plan: Abschnitt „Reiseplan“ mit Tage (Datum, Ort, Liegezeit, Buchungsstatus, offene Punkte), Offen (nicht feste Buchungen und alle offenen Haken, gruppiert), Kosten (pro Person und zu viert in Euro, Schätzung oder fest gebucht), Infos (Hinweis, Vorbereitung, Packliste, Gut zu wissen, Backup-Pläne), Link zum Claude-Dokument
- Tagesplan `/reise/:id/tag/:tagId`: Buchung, Beschreibung, Ablauf als Zeitleiste (❤️ für zu zweit), Checkliste, Kosten, Backup, Vor/Zurück
- Karte: „Heute“-Karte während der Reise (Ort, Liegezeit, nächster Programmpunkt, offene Punkte), sonst Countdown bis zur nächsten Reise mit Plan (≤ 120 Tage)
- Datei einlesen mit Vorschau („Plan: 3 Tage geändert. Eure Häkchen bleiben erhalten.“)
- Haken werden einzeln mit Zeitstempel und Person gespeichert, auch Vorbereitung und Packliste
- Datenmodell: `personenAnzahl`, `kostenHinweis`, `infos`, `vorbereitung`, pro Tag `backup`
- Seewege: Häfen werden an bis zu 8 nahe Knoten angebunden (nur nahe am nächsten), Dijkstra von allen gleichzeitig; Route länger als dreimal Luftlinie → einfache Linie. Grund: kleine Karibikinseln hingen an Linien, die woanders hinführten (Tortola → Antigua 4.252 km statt ca. 400 km)
- Karibik-Plan als `karibik27.weltreise.json` (17 Tage, 12 Stationen, 35 Checkpunkte; nicht im Repo)
- 56 Tests


### 0.3.0 (01.12.2026) – Filter, Schiffsrouten, Statistik
**Neu**
- Kartenfilter als Auswahl (Tippen = nur diese Ansicht, nochmal Tippen = alle), Reihenfolge Zusammen · Geplant · Individuell · Nur Franzi · Nur Philipp, alle Chips sichtbar (umbrechend). „Individuell“ = wo jemand ohne den anderen war (violett = beide jeweils allein). Gleiche Reihenfolge in der Reisen-Liste.
- Schiff und Fähre folgen dem Eurostat-Seewegenetz (`public/geo/seewege.json`, 150 KB, wird nur bei Bedarf geladen, A*-Suche in `lib/seewege.ts`). Flüsse wie Rhein und Donau gehören zum Netz. Ohne Weg: Bogen wie bisher.
- Tab **Statistik**: Länder und Prozent der Staaten (196 laut Natural Earth, inkl. Kosovo und Taiwan), Kacheln je Person, Countdown zur nächsten Reise, Linie „Länder im Lauf der Zeit“, Säulen „Neue Länder pro Jahr“ (beide mit Tooltip), Kontinente, Reisen, Rekorde (stärkstes Jahr, erstes gemeinsames Land, meiste Länder auf einer Reise, längste Route, Strecke gesamt, Anteil Weltbevölkerung, Schnittmenge, Extrempunkte, offene Kontinente)
- `laender.json`: neues Feld `staat`, Inselstaaten im offenen Meer nach UN-Region (Malediven → Asien, Mauritius → Afrika)
- 49 Tests


### 0.2.0 (01.12.2026) – Reiseverlauf und Phase 2 (GitHub-Abgleich)
**Neu**
- Reise-Detailseite mit **Routenkarte**: Länder der Reise eingefärbt, Orte nummeriert, Flüge als Großkreisbogen, Schiff/Fähre/Fußweg gestrichelt, Entfernungen pro Abschnitt und gesamt
- **Reiseverlauf** im Formular: Orte suchen (Offline-Liste aus Natural Earth, 7.322 Orte mit deutschen Namen, plus Online-Suche über Photon/OpenStreetMap), auf der Karte antippen (Land wird aus den Länderflächen bestimmt, Name per Reverse-Suche vorgeschlagen), „Mein Standort“, Reihenfolge ▲▼, Anreise-Verkehrsmittel, Ankunft/Abreise, Notiz
- Länder und Orte hängen zusammen: Ort in neuem Land fügt das Land hinzu, Land entfernen entfernt (nach Rückfrage) seine Orte
- **GitHub-Abgleich** über `Weltreise_privat/reisen.json`: Token-Eingabe mit Verbindungstest (warnt bei öffentlichem Repo oder fehlendem Schreibrecht), automatischer Abgleich beim Start, beim Zurückkehren, 3 s nach eigenen Änderungen, wenn das Internet zurückkommt und alle 5 Minuten; bei Konflikt bis zu zwei Wiederholungen; Commit-Nachricht „Sync von Franzi: 1 neu“
- Statusanzeige unter Mehr, ⚠️ am Mehr-Tab bei Fehler oder Token-Ablauf in ≤ 30 Tagen
- Alte Länderliste: 70 Schnell-Reisen aus 54 Ländern als Importdatei (nicht im Repo). Einträge mit gleichem Jahr wie „Gemeinsam“ werden nicht doppelt angelegt. Aliase für Antarktika, Taiwan, Zypern u. a.
- 36 Tests (neu: Ortssuche, Route/Bögen, GitHub-Abgleich mit nachgebauter API)

**Hinweise**
- Die Online-Ortssuche schickt nur den Suchtext an photon.komoot.io, keine Reisedaten.
- Ob GitHub das Ablaufdatum des Tokens an den Browser weitergibt, ist unsicher. Darum kann es beim Verbinden auch von Hand eingetragen werden.


### 0.1.0 (01.12.2026) – Phase 1, Teil 1
**Neu**
- Gerüst: React 18, TS strict, Vite 5, PWA, Vitest, Deploy-Workflow (aus Unterrichtsorganizer übernommen, inkl. `ui.tsx`, `Fehlergrenze.tsx`, Stile)
- Geodaten-Skript `npm run geodaten`: Natural Earth 10m, vereinfacht auf 833 KB, 240 Länder mit deutschem Namen, 62 kleine Länder als Punkt
- Startbildschirm „Ich bin …“
- Karte: Globus, fünf Kategorien mit Filter-Chips, Zähler, Land antippen → Infoblatt mit Reisen und „Reise eintragen“
- Reisen: Liste mit Filter und Suche, Eintragen/Bearbeiten/Löschen (Länder, wer, Mitreisende, Jahr oder Zeitraum, Notiz)
- Mehr: Ich bin, Datei teilen (Teilen-Menü, sonst Download), Datei einlesen mit Zusammenführen und Rückmeldung
- Logik mit Tests (18): Kategorien, Zusammenführen, Sync-Datei, Länder-Suche, Umwandlung der alten Länderliste

**Stand 0.7.0:** alle Phasen 1–7 aus dem Konzept umgesetzt · später evtl. Fotos

## Konventionen
- Fachlogik in `src/lib/` als reine Funktionen mit `*.test.ts`, Oberfläche dünn in `src/features/<bereich>/`
- Testbuild für den Browser-Smoke-Test mit `BASE_PATH=/`, produktiv `/Weltreise/`
- `window.__karte`, `__routenkarte`, `__ortkarte` geben im Browser die MapLibre-Karten frei (nur für automatische Tests)
- Alte Liste neu umwandeln: `npx vite-node scripts/alte-liste.ts zeilen.json aus.weltreise.json` (Ausgabe nie committen)
