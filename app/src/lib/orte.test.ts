import { describe, expect, it } from 'vitest';
import type { Station } from '../core/typen';
import { photonZuTreffern, sucheOffline, type OrtRoh } from './orte';
import { abschnitte, bogen, entfernungKm, rahmen } from './route';

const ORTE: OrtRoh[] = [
  ['München', 48.1374, 11.5755, 'DEU', 'Bayern', 1275000, 'Munich'],
  ['Montego Bay', 18.4667, -77.9167, 'JAM', 'Saint James', 126008],
  ['Mönchengladbach', 51.19, 6.43, 'DEU', 'NRW', 260000],
  ['Bad Münstereifel', 50.55, 6.76, 'DEU', 'NRW', 17000],
];

describe('sucheOffline', () => {
  it('findet über deutschen und Originalnamen, ohne Umlaute', () => {
    expect(sucheOffline(ORTE, 'munich')[0].ort.name).toBe('München');
    expect(sucheOffline(ORTE, 'munchen')[0].ort).toMatchObject({ name: 'München', land: 'DEU', lat: 48.1374 });
  });
  it('Wortanfang vor „enthalten“, und erst ab zwei Zeichen', () => {
    expect(sucheOffline(ORTE, 'mun').map((t) => t.ort.name)).toEqual(['München', 'Bad Münstereifel']);
    expect(sucheOffline(ORTE, 'm')).toEqual([]);
  });
  it('Zusatzzeile mit Land und Region', () => {
    expect(sucheOffline(ORTE, 'montego')[0].zusatz).toBe('Jamaika · Saint James');
  });
});

describe('photonZuTreffern', () => {
  it('ordnet Länder über den ISO-2-Code zu und überspringt Unbekanntes und Doppelte', () => {
    const f = (name: string | undefined, cc: string | undefined, lng = -77.1, lat = 18.4, osm = 'harbour') => ({
      geometry: { coordinates: [lng, lat] as [number, number] },
      properties: { name, countrycode: cc, osm_value: osm, state: 'Saint Ann' },
    });
    const t = photonZuTreffern([f('Ocho Rios Cruise Port', 'JM'), f('Ocho Rios Cruise Port', 'JM'), f('Irgendwo', undefined), f(undefined, 'JM')]);
    expect(t).toHaveLength(1);
    expect(t[0].ort).toMatchObject({ name: 'Ocho Rios Cruise Port', land: 'JAM' });
    expect(t[0].zusatz).toBe('Hafen · Saint Ann · Jamaika');
  });
});

describe('Route', () => {
  const st = (name: string, lng: number, lat: number, anreise?: Station['anreise']): Station => ({
    id: name,
    ort: { name, land: 'X', lng, lat },
    anreise,
    lieblingsorte: [],
  });

  it('Entfernung Frankfurt–New York ca. 6.200 km', () => {
    expect(Math.round(entfernungKm([8.68, 50.11], [-74.0, 40.71]) / 100)).toBe(62);
  });

  it('Bogen über die Datumsgrenze bleibt zusammenhängend', () => {
    const b = bogen([170, 0], [-170, 0], 10);
    for (let i = 1; i < b.length; i++) expect(Math.abs(b[i][0] - b[i - 1][0])).toBeLessThan(10);
    expect(b.at(-1)![0]).toBeCloseTo(190);
  });

  it('Abschnitte: Flug als Bogen, kurze Autofahrt gerade, Stationen ohne Koordinaten werden übersprungen', () => {
    const ohne: Station = { id: 'land', ort: { name: 'Jamaika', land: 'JAM' }, lieblingsorte: [] };
    const a = abschnitte([st('FRA', 8.68, 50.11), ohne, st('PUJ', -68.36, 18.57, 'flug'), st('Bayahibe', -68.84, 18.37, 'auto')]);
    expect(a).toHaveLength(2);
    expect(a[0].koordinaten.length).toBeGreaterThan(2);
    expect(a[1].koordinaten).toHaveLength(2);
    expect(a[1].mittel).toBe('auto');
  });

  it('rahmen', () => {
    expect(rahmen([[1, 2], [-3, 5]])).toEqual([[-3, 2], [1, 5]]);
    expect(rahmen([])).toBeNull();
  });
});
