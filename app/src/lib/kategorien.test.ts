import { describe, expect, it } from 'vitest';
import { FARBE, farbeFuer, laenderInfos, zaehle } from './kategorien';
import { reise } from './test-hilfe';

describe('laenderInfos', () => {
  it('zusammen hat Vorrang vor allem anderen', () => {
    const m = laenderInfos([
      reise({ laender: ['JPN'], personen: ['franzi'], jahr: 2015 }),
      reise({ laender: ['JPN'], personen: ['franzi', 'philipp'], jahr: 2024 }),
    ]);
    expect(m.get('JPN')?.kategorie).toBe('zusammen');
    expect(m.get('JPN')?.jahre).toEqual({ zusammen: [2024], franzi: [2015], philipp: [] });
  });

  it('beide getrennt, nur Franzi, nur Philipp', () => {
    const m = laenderInfos([
      reise({ laender: ['ITA'], personen: ['franzi'] }),
      reise({ laender: ['ITA', 'FRA'], personen: ['philipp'] }),
      reise({ laender: ['ESP'], personen: ['franzi'] }),
    ]);
    expect(m.get('ITA')?.kategorie).toBe('beide');
    expect(m.get('FRA')?.kategorie).toBe('philipp');
    expect(m.get('ESP')?.kategorie).toBe('franzi');
  });

  it('geplant nur, wenn noch niemand dort war', () => {
    const m = laenderInfos([
      reise({ laender: ['JAM', 'MEX'], status: 'geplant' }),
      reise({ laender: ['MEX'], personen: ['philipp'] }),
    ]);
    expect(m.get('JAM')?.kategorie).toBe('geplant');
    expect(m.get('MEX')?.kategorie).toBe('philipp');
    expect(m.get('MEX')?.geplant).toBe(true);
  });

  it('ignoriert gelöschte Reisen und zählt jedes Land einer Reise nur einmal', () => {
    const m = laenderInfos([
      reise({ laender: ['JAM', 'JAM'], personen: ['franzi', 'philipp'] }),
      reise({ laender: ['CUB'], geloescht: true }),
    ]);
    expect(m.get('JAM')?.reisen).toHaveLength(1);
    expect(m.has('CUB')).toBe(false);
  });

  it('Zeitregler: spätere Reisen fallen weg, Reisen ohne Jahr bleiben', () => {
    const m = laenderInfos(
      [
        reise({ laender: ['NOR'], von: '2023-07-01' }),
        reise({ laender: ['SWE'], jahr: 2019 }),
        reise({ laender: ['FIN'] }),
      ],
      { bisJahr: 2020 },
    );
    expect([...m.keys()].sort()).toEqual(['FIN', 'SWE']);
  });

  it('zaehle: Personenzähler enthalten gemeinsame Länder', () => {
    const m = laenderInfos([
      reise({ laender: ['AUT'], personen: ['franzi', 'philipp'] }),
      reise({ laender: ['CHE'], personen: ['franzi'] }),
      reise({ laender: ['PRT'], status: 'geplant' }),
    ]);
    expect(zaehle(m)).toEqual({ zusammen: 1, franzi: 2, philipp: 1, geplant: 1 });
  });
});

describe('farbeFuer (Kartenansichten)', () => {
  const m = laenderInfos([
    reise({ laender: ['DEU'], personen: ['franzi'] }),
    reise({ laender: ['DEU'], personen: ['philipp'] }),
    reise({ laender: ['DEU', 'OMN'], personen: ['franzi', 'philipp'] }),
    reise({ laender: ['EGY'], personen: ['franzi'] }),
    reise({ laender: ['EGY'], personen: ['philipp'] }),
    reise({ laender: ['JPN'], status: 'geplant' }),
    reise({ laender: ['OMN'], status: 'geplant' }),
    reise({ laender: ['USA'], personen: ['franzi'] }),
    reise({ laender: ['NOR'], personen: ['philipp'] }),
  ]);
  const zeige = (a: Parameters<typeof farbeFuer>[1]) =>
    [...m].filter(([, i]) => farbeFuer(i, a)).map(([id]) => id).sort();

  it('jede Ansicht zeigt die erwarteten Länder', () => {
    expect(zeige('alle')).toEqual(['DEU', 'EGY', 'JPN', 'NOR', 'OMN', 'USA']);
    expect(zeige('zusammen')).toEqual(['DEU', 'OMN']);
    expect(zeige('geplant')).toEqual(['JPN', 'OMN']);
    expect(zeige('individuell')).toEqual(['DEU', 'EGY', 'NOR', 'USA']);
    expect(zeige('franzi')).toEqual(['USA']);
    expect(zeige('philipp')).toEqual(['NOR']);
  });

  it('individuell: violett, wenn beide jeweils allein dort waren', () => {
    expect(farbeFuer(m.get('EGY')!, 'individuell')).toBe(FARBE.beide);
    expect(farbeFuer(m.get('USA')!, 'individuell')).toBe(FARBE.franzi);
  });
});

describe('Orte-Ansicht und Zeitregler', () => {
  it('reisePasst folgt den Kartenansichten', async () => {
    const { reisePasst } = await import('./kategorien');
    const z = reise({ personen: ['franzi', 'philipp'] });
    const f = reise({ personen: ['franzi'] });
    const g = reise({ status: 'geplant' });
    const zeige = (a: Parameters<typeof reisePasst>[1]) => [z, f, g].filter((r) => reisePasst(r, a)).map((r) => r.id);
    expect(zeige('zusammen')).toEqual([z.id]);
    expect(zeige('individuell')).toEqual([f.id]);
    expect(zeige('franzi')).toEqual([f.id]);
    expect(zeige('philipp')).toEqual([]);
    expect(zeige('geplant')).toEqual([g.id]);
  });
  it('jahresSpanne', async () => {
    const { jahresSpanne } = await import('./kategorien');
    expect(jahresSpanne([reise({ jahr: 1996 }), reise({ von: '2019-05-01' }), reise({ status: 'geplant', jahr: 2030 })], new Date('2026-12-01'))).toEqual([1996, 2026]);
    expect(jahresSpanne([])).toBeNull();
  });
});
