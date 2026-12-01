import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { baueIndex, findeRegion, regionenInfos, type RegionenGeo } from './regionen';
import { reise } from './test-hilfe';

const idx = baueIndex(JSON.parse(fs.readFileSync(new URL('../../public/geo/regionen.geojson', import.meta.url), 'utf8')) as RegionenGeo);

describe('Regionen', () => {
  it('ordnet Orte ihrem Bundesland bzw. Staat zu', () => {
    expect(findeRegion(idx, 11.5755, 48.1374, 'DEU')).toBe('DE-BY'); // München
    expect(findeRegion(idx, 13.405, 52.52, 'DEU')).toBe('DE-BE'); // Berlin
    expect(findeRegion(idx, -77.1036, 18.4116, 'JAM')).toMatch(/^JM-/); // Ocho Rios (Küste)
    expect(findeRegion(idx, -122.42, 37.77, 'USA')).toBe('US-CA');
  });

  it('Küstenorte knapp außerhalb der vereinfachten Fläche landen in der nächsten Region', () => {
    expect(findeRegion(idx, 8.69, 53.55, 'DEU')).toBeDefined(); // Cuxhaven/Wattenmeer
  });

  it('Kategorien je Region', () => {
    const st = (id: string, lng: number, lat: number, land: string) => ({ id, ort: { name: id, land, lng, lat }, lieblingsorte: [] });
    const m = regionenInfos(
      [
        reise({ stationen: [st('muc', 11.57, 48.14, 'DEU')], personen: ['franzi'] }),
        reise({ stationen: [st('muc2', 11.6, 48.1, 'DEU'), st('ber', 13.4, 52.5, 'DEU')], personen: ['franzi', 'philipp'] }),
        reise({ laender: ['FRA'] }), // ohne Orte: keine Region
      ],
      idx,
    );
    expect(m.get('DE-BY')?.kategorie).toBe('zusammen');
    expect(m.get('DE-BE')?.kategorie).toBe('zusammen');
    expect(m.size).toBe(2);
  });
});
