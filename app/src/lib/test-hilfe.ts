import type { Person, Reise } from '../core/typen';

let n = 0;

/** Kleine Testreise; Länder als ISO-Codes. */
export function reise(teil: Partial<Reise> & { laender?: string[] } = {}): Reise {
  const { laender = ['DEU'], ...rest } = teil;
  n++;
  return {
    id: `r${n}`,
    geaendert: '2026-01-01T00:00:00.000Z',
    geaendertVon: 'philipp' as Person,
    titel: `Reise ${n}`,
    status: 'war',
    personen: ['franzi', 'philipp'],
    stationen: laender.map((land, i) => ({ id: `s${n}-${i}`, ort: { name: land, land }, lieblingsorte: [] })),
    packliste: [],
    tagebuch: [],
    ...rest,
  };
}
