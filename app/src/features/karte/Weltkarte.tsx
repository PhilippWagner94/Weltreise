import type maplibregl from 'maplibre-gl';
import type { ExpressionSpecification, GeoJSONSourceSpecification } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import { LAENDER } from '../../data/laender';
import { farbeFuer, type Ansicht, type LandInfo } from '../../lib/kategorien';
import { laenderEbenen, ladeStil, neueKarte } from './stil';

function farbAusdruck(infos: Map<string, LandInfo>, ansicht: Ansicht): ExpressionSpecification | string {
  const paare: string[] = [];
  for (const [id, i] of infos) {
    const f = farbeFuer(i, ansicht);
    if (f) paare.push(id, f);
  }
  if (!paare.length) return 'rgba(0,0,0,0)';
  return ['match', ['get', 'id'], ...paare, 'rgba(0,0,0,0)'] as unknown as ExpressionSpecification;
}

function kleineLaenderDaten(infos: Map<string, LandInfo>, ansicht: Ansicht): GeoJSONSourceSpecification['data'] {
  return {
    type: 'FeatureCollection',
    features: LAENDER.filter((l) => l.klein)
      .map((l) => ({ l, i: infos.get(l.id) }))
      .map(({ l, i }) => ({ l, farbe: i ? farbeFuer(i, ansicht) : null }))
      .filter(({ farbe }) => farbe)
      .map(({ l, farbe }) => ({
        type: 'Feature',
        properties: { id: l.id, farbe },
        geometry: { type: 'Point', coordinates: [l.lng, l.lat] },
      })),
  };
}

export function Weltkarte({
  infos,
  ansicht,
  onLand,
}: {
  infos: Map<string, LandInfo>;
  ansicht: Ansicht;
  onLand: (id: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const karte = useRef<maplibregl.Map | null>(null);
  const [bereit, setBereit] = useState(false);
  const [offline, setOffline] = useState(false);
  const onLandRef = useRef(onLand);
  onLandRef.current = onLand;

  // Karte einmalig anlegen
  useEffect(() => {
    let abgebrochen = false;
    ladeStil().then(({ stil, offline }) => {
      if (abgebrochen || !box.current) return;
      setOffline(offline);
      const m = neueKarte(box.current, stil);
      karte.current = m;
      (window as unknown as { __karte?: maplibregl.Map }).__karte = m; // für automatische Tests

      m.on('load', () => {
        laenderEbenen(m, offline);
        m.addSource('klein', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        m.addLayer({
          id: 'klein-punkt',
          type: 'circle',
          source: 'klein',
          maxzoom: 7,
          paint: {
            'circle-color': ['get', 'farbe'],
            'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 4, 6, 8],
            'circle-stroke-color': '#fff',
            'circle-stroke-width': 1.5,
          },
        });

        m.on('click', (e) => {
          const f = m.queryRenderedFeatures(e.point, { layers: ['klein-punkt', 'laender-flaeche'] })[0];
          const id = f?.properties?.id as string | undefined;
          if (id) onLandRef.current(id);
        });
        for (const layer of ['laender-flaeche', 'klein-punkt']) {
          m.on('mouseenter', layer, () => (m.getCanvas().style.cursor = 'pointer'));
          m.on('mouseleave', layer, () => (m.getCanvas().style.cursor = ''));
        }
        setBereit(true);
      });
    });
    return () => {
      abgebrochen = true;
      karte.current?.remove();
      karte.current = null;
    };
  }, []);

  // Farben bei jeder Datenänderung neu setzen
  useEffect(() => {
    const m = karte.current;
    if (!bereit || !m) return;
    m.setPaintProperty('laender-flaeche', 'fill-color', farbAusdruck(infos, ansicht));
    (m.getSource('klein') as maplibregl.GeoJSONSource).setData(kleineLaenderDaten(infos, ansicht));
  }, [bereit, infos, ansicht]);

  return (
    <>
      <div ref={box} className="karte" />
      {offline ? <div className="karte-hinweis">Offline: Grundkarte lädt, sobald Internet da ist.</div> : null}
    </>
  );
}
