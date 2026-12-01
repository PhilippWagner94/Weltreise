# Projekt-Backup Weltreise (für neue Chats)

Kurz: PWA für Franzi (iPhone) und Philipp (Android). Reisen auf einer Globus-Karte, Abgleich zwischen beiden Handys, später Reisepläne aus Claude. Konzept: `docs/KONZEPT.md`. Dateiformat: `docs/PLAN-FORMAT.md`. Übergreifende Learnings: Repo `PhilippWagner94/Allgemein`, `app-learnings.md`.

## Entscheidungen
- Code öffentlich (`Weltreise`, GitHub Pages), Daten nie im Repo. Abgleich über das private Repo `Weltreise_privat` mit einem gemeinsamen fine-grained Token (nur Contents lesen/schreiben). Token liegt nur auf den Geräten.
- Zusätzlich Abgleich per Datei (`*.weltreise.json`, WhatsApp).
- Reisepläne werden bis zur Abreise im Chat mit Claude bearbeitet und als Datei neu eingelesen. Ab Abreise wird nur noch in der App geändert.
- Länder werden über ISO-Codes verknüpft (Natural Earth, `src/data/laender.json`), nicht über Namen.
- Speicher: ein JSON-Zustand in `localStorage`. Pro Datensatz gewinnt beim Abgleich die neuere Änderung, Löschen als Grabstein, Checklisten-Punkte einzeln.
- Karte: MapLibre GL 5 mit Globus, Grundkarte OpenFreeMap „liberty“ (ohne Schlüssel), deutsche Beschriftungen. Ohne Internet: Ersatzstil nur mit Ländergrenzen. Kacheln werden vom Service Worker zwischengespeichert.

## Versionen

### 0.1.0 (01.12.2026) – Phase 1, Teil 1
**Neu**
- Gerüst: React 18, TS strict, Vite 5, PWA, Vitest, Deploy-Workflow (aus Unterrichtsorganizer übernommen, inkl. `ui.tsx`, `Fehlergrenze.tsx`, Stile)
- Geodaten-Skript `npm run geodaten`: Natural Earth 10m, vereinfacht auf 833 KB, 240 Länder mit deutschem Namen, 62 kleine Länder als Punkt
- Startbildschirm „Ich bin …“
- Karte: Globus, fünf Kategorien mit Filter-Chips, Zähler, Land antippen → Infoblatt mit Reisen und „Reise eintragen“
- Reisen: Liste mit Filter und Suche, Eintragen/Bearbeiten/Löschen (Länder, wer, Mitreisende, Jahr oder Zeitraum, Notiz)
- Mehr: Ich bin, Datei teilen (Teilen-Menü, sonst Download), Datei einlesen mit Zusammenführen und Rückmeldung
- Logik mit Tests (18): Kategorien, Zusammenführen, Sync-Datei, Länder-Suche, Umwandlung der alten Länderliste

**Offen in Phase 1**
- Import der alten `Länder.xlsx` (Philipp schickt die Datei im Chat → Claude erzeugt daraus eine `*.weltreise.json`, Logik in `lib/alteListe.ts` fertig)
- Test auf beiden echten Geräten, Grundkarte mit Internet prüfen (in der Entwicklungsumgebung ist OpenFreeMap gesperrt)

**Nächste Phasen**: 2 GitHub-Sync · 3 Reisepläne (vor 05.02.2027) · 4 Reiseverlauf · 5 Statistik · 6 Wünsche/Packliste/Budget · 7 Tagebuch/Lieblingsorte

## Konventionen
- Fachlogik in `src/lib/` als reine Funktionen mit `*.test.ts`, Oberfläche dünn in `src/features/<bereich>/`
- Testbuild für den Browser-Smoke-Test mit `BASE_PATH=/`, produktiv `/Weltreise/`
- `window.__karte` gibt im Browser die MapLibre-Karte frei (nur für automatische Tests)
