import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Station } from '../core/typen';
import { abschnitte } from './route';
import { baueSeewege, seeroute, type SeewegeRoh } from './seewege';

const netz = baueSeewege(JSON.parse(fs.readFileSync(new URL('../../public/geo/seewege.json', import.meta.url), 'utf8')) as SeewegeRoh);

const DUBAI: [number, number] = [55.27, 25.27];
const KHASAB: [number, number] = [56.25, 26.18];
const MASKAT: [number, number] = [58.57, 23.62];
const ABU_DHABI: [number, number] = [54.37, 24.47];

/** Liegt ein Punkt grob auf der Arabischen Halbinsel (Land zwischen Golf und Golf von Oman)? */
function aufDerHalbinsel([lng, lat]: [number, number]) {
  return lng > 55.6 && lng < 58.3 && lat > 22.5 && lat < 25.4;
}

describe('seeroute', () => {
  it('Dubai → Maskat führt um die Musandam-Halbinsel herum, nicht über Land', () => {
    const r = seeroute(netz, DUBAI, MASKAT)!;
    expect(r).not.toBeNull();
    expect(r.koordinaten.slice(1, -1).some(([lng, lat]) => lat > 26)).toBe(true); // durch die Straße von Hormus
    expect(r.koordinaten.slice(1, -1).filter(aufDerHalbinsel)).toEqual([]);
    expect(r.km).toBeGreaterThan(600);
    expect(r.km).toBeLessThan(1100);
  });

  it('Route über die Datumsgrenze bleibt zusammenhängend', () => {
    const r = seeroute(netz, [178.4, -18.1], [-171.8, -13.8]); // Fidschi → Samoa
    expect(r).not.toBeNull();
    for (let i = 1; i < r!.koordinaten.length; i++) expect(Math.abs(r!.koordinaten[i][0] - r!.koordinaten[i - 1][0])).toBeLessThan(30);
  });

  it('kein Weg, wenn der Ort weit vom Meer entfernt ist', () => {
    expect(seeroute(netz, [10, 23], [12, 24])).toBeNull(); // Sahara (Flüsse wie der Rhein gehören übrigens zum Netz)
  });
});

describe('abschnitte mit Seewegen', () => {
  const st = (name: string, p: [number, number], anreise?: Station['anreise']): Station => ({
    id: name,
    ort: { name, land: 'X', lng: p[0], lat: p[1] },
    anreise,
    lieblingsorte: [],
  });
  it('Kreuzfahrt: Schiff über Wasser, Flug als Bogen', () => {
    const t = abschnitte([st('FRA', [8.68, 50.11]), st('Dubai', DUBAI, 'flug'), st('Khasab', KHASAB, 'schiff'), st('Maskat', MASKAT, 'schiff'), st('Abu Dhabi', ABU_DHABI, 'schiff')], netz);
    expect(t).toHaveLength(4);
    expect(t.slice(1).every((a) => a.koordinaten.length > 3)).toBe(true);
    expect(t[2].koordinaten.slice(1, -1).filter(aufDerHalbinsel)).toEqual([]);
  });
  it('ohne Netz wie bisher', () => {
    const t = abschnitte([st('Dubai', DUBAI), st('Maskat', MASKAT, 'schiff')]);
    expect(t[0].koordinaten.length).toBeGreaterThan(2); // > 300 km → Bogen
  });
});
