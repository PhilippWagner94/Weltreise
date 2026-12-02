# Format der Weltreise-Datei (`*.weltreise.json`)

Dieselbe Datei dient drei Zwecken: Abgleich per Datei (z. B. WhatsApp), Import der alten Länderliste und **Import von Reiseplänen, die mit Claude erstellt wurden**. In der App: Mehr → „Datei einlesen“.

Die Typen stehen in `app/src/core/typen.ts`, das Einlesen in `app/src/lib/datei.ts`.

## Checklisten liegen seit 0.8.0 in der Notizen-App

Weltreise zeigt den Ablauf (Tage, Zeitleiste, Heute, Kosten, Karte). **Alle Abhak-Listen** – „Woran wir denken sollten“ pro Tag, Vorbereitung, Packliste – hält die Notizen-App (Repo `PhilippWagner94/Notes`, App unter `/Notes/`). Weltreise verlinkt nur noch dorthin, siehe `Notes/docs/VERBINDUNG-WELTREISE.md`.

- **Neue Plan-Dateien brauchen `checkliste`, `plan.vorbereitung` und `packliste` nicht mehr** (leer lassen oder weglassen). Die Checklisten kommen als eigene Datei `*.notizen.json` in die Notizen-App, Format in `Notes/docs/IMPORT-FORMAT.md`.
- Vorhandene Listen in alten Dateien bzw. auf den Geräten bleiben gespeichert und werden weiter abgeglichen, nur nicht mehr angezeigt.
- Die Verknüpfung hängt an den IDs: Reise `<kurzname><jahr>` (z. B. `karibik27`), Tage `<reise>-MMTT` (z. B. `karibik27-0208`), feste Listen `vorbereitung` und `packliste`. **Diese IDs nie ändern**, sonst findet Notizen seine Listen nicht mehr.

## Anleitung für Claude: Reiseplan als Datei erzeugen

1. Eine Reise pro geplanter Reise, `status: "geplant"`, `personen: ["franzi", "philipp"]`, weitere Personen in `mitreisende`.
2. **Feste IDs** vergeben, die sich bei einer neuen Fassung des Plans nicht ändern:
   - Reise: Kurzname + Jahr, z. B. `karibik27`
   - Station: `karibik27-s-ochorios`
   - Tag: `karibik27-0208` (Datum MMTT)
   - Checklisten-Punkt: `karibik27-0208-c1`, `-c2` … (nur noch für alte Dateien; neue Checklisten gehören in `*.notizen.json`)
   - Programmpunkt: `karibik27-0208-a1` …
3. `geaendert` = aktueller Zeitpunkt (ISO), `geaendertVon` = `"philipp"`. Bei einer neuen Fassung neuer Zeitpunkt, sonst wird sie nicht übernommen.
4. Länder als ISO 3166-1 alpha-3 (`JAM`, `MEX`, `BLZ`, `CYM`, `VGB`, `ATG`, `DOM`, `DEU`). Liste: `app/src/data/laender.json`. Koordinaten der Orte (Häfen, Städte) mit 3–4 Nachkommastellen angeben.
5. Stationen in Reiseroute-Reihenfolge, `anreise` = Verkehrsmittel zur Station (`flug`, `zug`, `auto`, `bus`, `faehre`, `schiff`, `fuss`, `sonst`).
6. Pro Tag ein `PlanTag`. `art`: `anreise`, `landtag`, `seetag`, `reisetag`, `abreise`, `frei`. Seetage brauchen nur `datum` und `art`.
7. Beträge immer als `{ "wert": 115, "waehrung": "USD" }`. Wechselkurse in `plan.waehrung.kurse` (1 Einheit = x EUR).
8. Texte schlicht halten (einfaches Markdown in `beschreibung` erlaubt). Uhrzeiten als `"08:30"`, ungefähre mit `"ca": true`.
9. `plan.quelle` mit Titel und Link des Claude-Dokuments.
10. Weitere Teile des Plans (alle optional):
    - `plan.personenAnzahl` (z. B. 4) für die Kosten „zu viert“
    - `plan.kostenHinweis`: Satz zur Kostenschätzung
    - `plan.infos`: `[{ "titel": "Geld", "text": "…" }]` für „Gut zu wissen“
    - `plan.vorbereitung` und `reise.packliste`: **nicht mehr nötig** (seit 0.8.0 in Notizen)
    - pro Tag `kosten` (Schätzung **pro Person**, `von`/`bis`, `text` z. B. „zu viert 560–590 USD“) und `backup` (`titel`, `text`, `kosten`)
    - Buchungsstatus in `buchung.status`: `gebucht`, `angefragt`, `offen`, `keine`; Anbieter-Schritte („Anbieter angefragt“, „Ausflug bestätigt“) gehören seit 0.8.0 in die Tages-Checkliste in Notizen
    - Programmpunkte nur für zwei: `"nurZuZweit": true` (erscheint mit ❤️)
11. Dateiname: `<kurzname>.weltreise.json`. **Nicht ins öffentliche Repo legen**, nur im Chat ausliefern.
12. Vorlage: Der Karibik-Plan wurde mit einem kleinen Python-Skript erzeugt (Stationen, Tage, Infos als Listen). Bei einer neuen Fassung dieselben IDs verwenden und `geaendert` auf jetzt setzen.

## Beispiel (gekürzt)

```json
{
  "format": "weltreise",
  "version": 1,
  "exportiert": "2026-12-01T12:00:00.000Z",
  "von": "claude",
  "reisen": [
    {
      "id": "karibik27",
      "geaendert": "2026-12-01T12:00:00.000Z",
      "geaendertVon": "philipp",
      "titel": "Karibik-Kreuzfahrt AIDAdiva",
      "status": "geplant",
      "personen": ["franzi", "philipp"],
      "mitreisende": ["…"],
      "von": "2027-02-05",
      "bis": "2027-02-21",
      "stationen": [
        { "id": "karibik27-s-laromana", "ort": { "name": "La Romana", "land": "DOM", "lat": 18.4167, "lng": -68.9667 }, "anreise": "flug", "lieblingsorte": [] },
        { "id": "karibik27-s-ochorios", "ort": { "name": "Ocho Rios", "land": "JAM", "lat": 18.4075, "lng": -77.1031 }, "anreise": "schiff", "lieblingsorte": [] }
      ],
      "packliste": [],
      "tagebuch": [],
      "plan": {
        "quelle": { "titel": "Karibik-Kreuzfahrt AIDAdiva Feb 2027 – Ausflugsplan", "url": "https://claude.ai/artifact/…", "importiert": "2026-12-01T12:00:00.000Z" },
        "hinweis": "Abläufe vorläufig, Zeiten sind die geplanten Liegezeiten.",
        "waehrung": { "basis": "EUR", "kurse": { "USD": 0.9 } },
        "tage": [
          { "id": "karibik27-0207", "datum": "2027-02-07", "art": "seetag", "ablauf": [], "checkliste": [] },
          {
            "id": "karibik27-0208",
            "datum": "2027-02-08",
            "art": "landtag",
            "stationId": "karibik27-s-ochorios",
            "zeitfenster": { "von": "08:00", "bis": "16:00" },
            "titel": "Blue Hole und Dunn's River Falls",
            "kurz": "Türkise Naturbecken im Regenwald und Wasserfall-Klettern",
            "beschreibung": "Ganztägig mit Fahrer von Irie Holiday Tours …",
            "buchung": { "status": "gebucht", "anbieter": "Irie Holiday Tours", "preis": { "wert": 115, "waehrung": "USD" }, "proPerson": true },
            "ablauf": [
              { "id": "karibik27-0208-a1", "von": "08:30", "text": "Abholung am Hafen" },
              { "id": "karibik27-0208-a2", "von": "09:00", "bis": "11:30", "text": "Blue Hole und Secret Falls" }
            ],
            "checkliste": [
              { "id": "karibik27-0208-c1", "text": "Treffpunkt, Uhrzeit und Leistungen schriftlich bestätigen lassen" },
              { "id": "karibik27-0208-c2", "text": "Wasserschuhe, Badesachen, Handyhülle" }
            ],
            "kosten": { "von": { "wert": 125, "waehrung": "EUR" }, "bis": { "wert": 135, "waehrung": "EUR" }, "text": "pro Person inkl. Essen und Trinkgeld" }
          }
        ]
      }
    }
  ],
  "wuensche": []
}
```

## Was beim Einlesen passiert

- Neue Reisen werden angelegt, vorhandene (gleiche `id`) durch die neuere Fassung ersetzt (`geaendert` entscheidet). Dateien mit `"von": "claude"` gelten immer als neueste Fassung.
- Abgehakte Punkte bleiben erhalten, solange der Punkt dieselbe `id` behält. In der App ergänzte, umbenannte oder gelöschte Punkte bleiben ebenfalls erhalten.
- Texte und Ablauf eines Tages, die in der App geändert wurden, werden durch die neue Fassung ersetzt. Deshalb Änderungen aus der App (z. B. neue Uhrzeiten) in die nächste Fassung übernehmen.
- Fehlende Listen (`packliste`, `tagebuch`, `ablauf`, `checkliste`, `lieblingsorte`) ergänzt die App selbst.
