import { describe, expect, it } from 'vitest';
import { heuteVor, jahreMitReisen, rueckblick } from './rueckblick';
import { reise } from './test-hilfe';

describe('Jahresrückblick', () => {
  const reisen = [
    reise({ id: 'de', laender: ['DEU'], personen: ['franzi'], jahr: 1996 }),
    reise({ id: 'it', laender: ['ITA', 'VAT'], personen: ['franzi', 'philipp'], von: '2019-08-01', bis: '2019-08-10' }),
    reise({ id: 'it2', laender: ['ITA'], personen: ['philipp'], jahr: 2015 }),
    reise({ id: 'no', laender: ['NOR'], personen: ['philipp'], von: '2019-03-01', bis: '2019-03-03' }),
    reise({ id: 'jp', laender: ['JPN'], status: 'geplant', jahr: 2019 }),
  ];

  it('Jahre mit Reisen, neueste zuerst', () => {
    expect(jahreMitReisen(reisen)).toEqual([2019, 2015, 1996]);
  });

  it('Reisen, Länder, Neues und Tage eines Jahres', () => {
    const r = rueckblick(reisen, 2019);
    expect(r.reisen.map((x) => x.id)).toEqual(['no', 'it']);
    expect(r.laender.sort()).toEqual(['ITA', 'NOR', 'VAT']);
    // Italien: zusammen und für Franzi neu, für Philipp nicht (war 2015 schon dort)
    expect(r.neu.find((n) => n.land === 'ITA')?.fuer).toEqual(['zusammen', 'franzi']);
    expect(r.neu.find((n) => n.land === 'NOR')?.fuer).toEqual(['philipp']);
    expect(r.tage).toBe(13);
  });
});

describe('Heute vor X Jahren', () => {
  const r = reise({
    id: 'oman',
    personen: ['franzi', 'philipp'],
    von: '2024-12-30',
    bis: '2025-01-03',
    stationen: [
      { id: 'a', ort: { name: 'Dubai', land: 'ARE' }, von: '2024-12-30', bis: '2024-12-31', lieblingsorte: [] },
      { id: 'b', ort: { name: 'Maskat', land: 'OMN' }, von: '2025-01-01', bis: '2025-01-03', lieblingsorte: [] },
    ],
  });

  it('findet Reisen am gleichen Kalendertag, auch über den Jahreswechsel', () => {
    expect(heuteVor([r], new Date(2026, 11, 31, 9))).toMatchObject([{ jahre: 2, ort: 'Dubai' }]);
    expect(heuteVor([r], new Date(2027, 0, 2, 9))).toMatchObject([{ jahre: 2, ort: 'Maskat' }]);
    expect(heuteVor([r], new Date(2027, 0, 5, 9))).toEqual([]);
  });

  it('nicht im selben Jahr und nicht für geplante Reisen', () => {
    expect(heuteVor([r], new Date(2025, 0, 2, 9))).toEqual([]);
    expect(heuteVor([{ ...r, status: 'geplant' }], new Date(2027, 0, 2, 9))).toEqual([]);
  });
});
