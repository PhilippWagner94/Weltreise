import { describe, expect, it } from 'vitest';
import type { PlanTag, Reise } from '../core/typen';
import { grabsteineAufraeumen, zusammenfuehren } from './merge';
import { reise } from './test-hilfe';

const T1 = '2026-01-01T10:00:00.000Z';
const T2 = '2026-01-02T10:00:00.000Z';
const T3 = '2026-01-03T10:00:00.000Z';

describe('zusammenfuehren', () => {
  it('übernimmt neue Reisen und zählt sie', () => {
    const a = reise({ id: 'a' });
    const b = reise({ id: 'b' });
    const e = zusammenfuehren({ reisen: [a], wuensche: [] }, { reisen: [a, b], wuensche: [] });
    expect(e.zustand.reisen.map((r) => r.id)).toEqual(['a', 'b']);
    expect(e).toMatchObject({ neu: 1, geaendert: 0, geloescht: 0 });
  });

  it('neuere Änderung gewinnt, in beide Richtungen', () => {
    const alt = reise({ id: 'x', titel: 'Alt', geaendert: T1 });
    const neu = { ...alt, titel: 'Neu', geaendert: T2 };
    expect(zusammenfuehren({ reisen: [alt], wuensche: [] }, { reisen: [neu], wuensche: [] }).zustand.reisen[0].titel).toBe('Neu');
    const e = zusammenfuehren({ reisen: [neu], wuensche: [] }, { reisen: [alt], wuensche: [] });
    expect(e.zustand.reisen[0].titel).toBe('Neu');
    expect(e.geaendert).toBe(0);
  });

  it('Löschung (Grabstein) setzt sich durch und wird gezählt', () => {
    const r = reise({ id: 'x', geaendert: T1 });
    const weg: Reise = { ...r, geloescht: true, geaendert: T2 };
    const e = zusammenfuehren({ reisen: [r], wuensche: [] }, { reisen: [weg], wuensche: [] });
    expect(e.zustand.reisen[0].geloescht).toBe(true);
    expect(e.geloescht).toBe(1);
  });

  it('Häkchen werden einzeln abgeglichen, auch wenn die andere Reise gewinnt', () => {
    const tag = (c: PlanTag['checkliste']): PlanTag => ({ id: 't1', datum: '2027-02-08', art: 'landtag', ablauf: [], checkliste: c });
    const basis = reise({ id: 'k', geaendert: T1 });
    // Franzi hakt „Wasserschuhe“ ab (T2), Philipp ändert später den Titel und hakt „Sonnencreme“ ab (T3)
    const franzi: Reise = {
      ...basis,
      geaendert: T2,
      plan: { tage: [tag([{ id: 'c1', text: 'Wasserschuhe', erledigt: true, erledigtVon: 'franzi', geaendert: T2 }, { id: 'c2', text: 'Sonnencreme' }])] },
    };
    const philipp: Reise = {
      ...basis,
      titel: 'Karibik',
      geaendert: T3,
      plan: { tage: [tag([{ id: 'c1', text: 'Wasserschuhe' }, { id: 'c2', text: 'Sonnencreme', erledigt: true, geaendert: T3 }])] },
    };
    const e = zusammenfuehren({ reisen: [philipp], wuensche: [] }, { reisen: [franzi], wuensche: [] });
    const r = e.zustand.reisen[0];
    expect(r.titel).toBe('Karibik');
    expect(r.plan!.tage[0].checkliste.map((c) => c.erledigt)).toEqual([true, true]);
    expect(r.plan!.tage[0].checkliste[0].erledigtVon).toBe('franzi');
  });

  it('Abhaken rückgängig machen synchronisiert sich ebenfalls', () => {
    const r = reise({ id: 'p', geaendert: T1, packliste: [{ id: 'p1', text: 'Pass', erledigt: true, geaendert: T1 }] });
    const zurueck: Reise = { ...r, geaendert: T2, packliste: [{ id: 'p1', text: 'Pass', erledigt: false, geaendert: T2 }] };
    const e = zusammenfuehren({ reisen: [r], wuensche: [] }, { reisen: [zurueck], wuensche: [] });
    expect(e.zustand.reisen[0].packliste[0].erledigt).toBe(false);
  });
});

describe('grabsteineAufraeumen', () => {
  it('entfernt nur alte Grabsteine', () => {
    const alt = reise({ id: 'alt', geloescht: true, geaendert: '2024-01-01T00:00:00.000Z' });
    const frisch = reise({ id: 'frisch', geloescht: true, geaendert: '2026-11-01T00:00:00.000Z' });
    const lebt = reise({ id: 'lebt', geaendert: '2020-01-01T00:00:00.000Z' });
    const z = grabsteineAufraeumen({ reisen: [alt, frisch, lebt], wuensche: [] }, new Date('2026-12-01'));
    expect(z.reisen.map((r) => r.id)).toEqual(['frisch', 'lebt']);
  });
});
