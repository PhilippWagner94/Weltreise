# Weltreise

Unsere gemeinsame Reisekarte: alle Reisen von Franzi und Philipp (allein, zusammen, geplant) auf einem Globus, abgeglichen zwischen iPhone und Android.

**App:** https://philippwagner94.github.io/Weltreise/ → im Browser öffnen und „Zum Home-Bildschirm“ hinzufügen (iPhone: Safari → Teilen; Android: Chrome → Menü → App installieren).

**Wichtig:** Dieses Repo ist öffentlich und enthält nur den App-Code. Reisedaten gehören nie hierher. Sie liegen auf den Geräten und im privaten Repo `Apps_privat` (Ordner `weltreise/`).

## Dokumentation
- [Konzept](docs/KONZEPT.md): Datenmodell, Abgleich, Karte, Phasen
- [Projekt-Backup](docs/PROJEKT-BACKUP.md): Stand und Entscheidungen pro Version
- [Dateiformat](docs/PLAN-FORMAT.md): Sync- und Plan-Datei, Anleitung für Claude

## Entwicklung
```bash
cd app
npm install
npm run dev        # Entwicklungsserver
npm test           # Tests
npm run geodaten   # Ländergrenzen neu aufbereiten (nur bei Bedarf)
```
Jeder Push auf `main` testet, baut und veröffentlicht die App über GitHub Actions.

Kartendaten © OpenStreetMap-Mitwirkende · Kacheln: OpenFreeMap · Ländergrenzen: Natural Earth (gemeinfrei)
