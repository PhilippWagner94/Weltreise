import type { Person, Reise } from '../core/typen';
import { landNachName } from '../data/laender';

/** Eine Zeile aus der alten Länder.xlsx (R-Skript Weltreise.qmd). */
export interface AlteZeile {
  Land: string;
  Franzi?: string | number | null;
  Philipp?: string | number | null;
  Gemeinsam?: string | number | null;
  Geplant?: string | number | null;
}

/** Fester, alter Zeitstempel: Jede spätere Änderung in der App gewinnt gegen einen erneuten Import. */
const IMPORT_ZEIT = '2000-01-01T00:00:00.000Z';

function leer(v: unknown): boolean {
  return v === null || v === undefined || String(v).trim() === '';
}

function jahrAus(v: unknown): number | undefined {
  const m = String(v).match(/\b(19|20)\d{2}\b/);
  return m ? Number(m[0]) : undefined;
}

/**
 * Wandelt die alte Liste in Schnell-Reisen um (eine Reise pro Land und Spalte).
 * Die IDs sind fest (alt-<Land>-<Spalte>), ein zweiter Import erzeugt also keine Doppelten.
 */
export function alteListeUmwandeln(zeilen: AlteZeile[], von: Person = 'philipp'): { reisen: Reise[]; unbekannt: string[] } {
  const reisen: Reise[] = [];
  const unbekannt: string[] = [];
  const spalten: { feld: keyof AlteZeile; personen: Person[]; status: Reise['status']; kuerzel: string }[] = [
    { feld: 'Gemeinsam', personen: ['franzi', 'philipp'], status: 'war', kuerzel: 'zusammen' },
    { feld: 'Franzi', personen: ['franzi'], status: 'war', kuerzel: 'franzi' },
    { feld: 'Philipp', personen: ['philipp'], status: 'war', kuerzel: 'philipp' },
    { feld: 'Geplant', personen: ['franzi', 'philipp'], status: 'geplant', kuerzel: 'geplant' },
  ];
  for (const z of zeilen) {
    if (leer(z.Land)) continue;
    const land = landNachName(String(z.Land));
    if (!land) {
      unbekannt.push(String(z.Land));
      continue;
    }
    const gemeinsamJahr = leer(z.Gemeinsam) ? undefined : jahrAus(z.Gemeinsam);
    for (const s of spalten) {
      const wert = z[s.feld];
      if (leer(wert)) continue;
      const jahr = jahrAus(wert);
      // Gleiches Jahr wie „Gemeinsam“ = dieselbe Reise, nicht doppelt anlegen
      if ((s.feld === 'Franzi' || s.feld === 'Philipp') && jahr !== undefined && jahr === gemeinsamJahr) continue;
      reisen.push({
        id: `alt-${land.id}-${s.kuerzel}`,
        geaendert: IMPORT_ZEIT,
        geaendertVon: von,
        titel: land.name,
        status: s.status,
        personen: s.personen,
        ...(jahr ? { jahr } : {}),
        stationen: [{ id: `alt-${land.id}-${s.kuerzel}-1`, ort: { name: land.name, land: land.id }, lieblingsorte: [] }],
        notiz: 'Aus der alten Länderliste übernommen',
        packliste: [],
        tagebuch: [],
      });
    }
  }
  return { reisen, unbekannt };
}
