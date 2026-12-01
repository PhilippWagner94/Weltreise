import { describe, expect, it } from 'vitest';
import type { Wunsch } from '../core/typen';
import { zusammenfuehren } from './merge';
import { bewerte, gibtEsSchon, gruppiere, istMatch } from './wuensche';

const T = (h: number) => new Date(`2026-12-01T${String(h).padStart(2, '0')}:00:00Z`);
function wunsch(id: string, land: string, interesse: Wunsch['interesse'] = {}, name = land): Wunsch {
  return { id, geaendert: T(1).toISOString(), geaendertVon: 'franzi', ziel: { name, land }, interesse };
}

describe('Wünsche', () => {
  it('Match erst, wenn beide mindestens „gerne“ wollen', () => {
    expect(istMatch(wunsch('a', 'JPN', { franzi: 3, philipp: 2 }))).toBe(true);
    expect(istMatch(wunsch('b', 'ISL', { franzi: 3, philipp: 1 }))).toBe(false);
    expect(istMatch(wunsch('c', 'NZL', { franzi: 3 }))).toBe(false);
  });

  it('gruppiert aus Sicht einer Person', () => {
    const g = gruppiere(
      [
        wunsch('jp', 'JPN', { franzi: 3, philipp: 3 }),
        wunsch('pe', 'PER', { franzi: 2, philipp: 2 }),
        wunsch('is', 'ISL', { franzi: 3 }),
        wunsch('nz', 'NZL', { philipp: 2 }),
        wunsch('ru', 'RUS', { franzi: 0, philipp: 3 }),
        { ...wunsch('weg', 'CAN', { philipp: 3 }), geloescht: true },
      ],
      'philipp',
    );
    expect(g.matches.map((w) => w.id)).toEqual(['jp', 'pe']);
    expect(g.zuBewerten.map((w) => w.id)).toEqual(['is']);
    expect(g.warten.map((w) => w.id)).toEqual(['nz']);
    expect(g.keinMatch.map((w) => w.id)).toEqual(['ru']);
  });

  it('gleichzeitiges Bewerten auf beiden Handys: keine Bewertung geht verloren', () => {
    const basis = wunsch('jp', 'JPN');
    const franzi = { ...bewerte(basis, 'franzi', 3, T(2)), geaendert: T(2).toISOString() };
    const philipp = { ...bewerte(basis, 'philipp', 2, T(3)), geaendert: T(3).toISOString() };
    const a = zusammenfuehren({ reisen: [], wuensche: [franzi] }, { reisen: [], wuensche: [philipp] }).zustand.wuensche[0];
    const b = zusammenfuehren({ reisen: [], wuensche: [philipp] }, { reisen: [], wuensche: [franzi] }).zustand.wuensche[0];
    expect(a.interesse).toEqual({ franzi: 3, philipp: 2 });
    expect(b.interesse).toEqual({ franzi: 3, philipp: 2 });
  });

  it('erkennt doppelte Wünsche', () => {
    const l = [wunsch('jp', 'JPN'), wunsch('ky', 'JPN', {}, 'Kyoto')];
    l[1].ziel.lat = 35;
    expect(gibtEsSchon(l, { name: 'Japan', land: 'JPN' })?.id).toBe('jp');
    expect(gibtEsSchon(l, { name: 'kyoto', land: 'JPN', lat: 35 })?.id).toBe('ky');
    expect(gibtEsSchon(l, { name: 'Osaka', land: 'JPN', lat: 34 })).toBeUndefined();
  });
});
