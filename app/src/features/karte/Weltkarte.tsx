import maplibregl, { type ExpressionSpecification, type GeoJSONSourceSpecification, type StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useRef, useState } from 'react';
import { LAENDER } from '../../data/laender';
import { FARBE, type Kategorie, type LandInfo } from '../../lib/kategorien';

const STIL_URL = 'https://tiles.openfreemap.org/styles/liberty';
const GEO_URL = `${import.meta.env.BASE_URL}geo/laender.geojson`;

/** Ersatzstil ohne Internet: nur Meer und unsere Länderflächen. */
const ERSATZ_STIL: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: 'meer', type: 'background', paint: { 'background-color': '#a8cfe0' } }],
};

async function ladeStil(): Promise<{ stil: StyleSpecification | string; offline: boolean }> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 6000);
    const r = await fetch(STIL_URL, { signal: ctrl.signal });
    clearTimeout(t);
    if (!r.ok) throw new Error(String(r.status));
    const stil = (await r.json()) as StyleSpecification;
    // Beschriftungen auf Deutsch, wo vorhanden
    for (const l of stil.layers) {
      if (l.type === 'symbol' && l.layout?.['text-field']) {
        const tf = JSON.stringify(l.layout['text-field']);
        if (tf.includes('name')) {
          l.layout['text-field'] = ['coalesce', ['get', 'name:de'], ['get', 'name_int'], ['get', 'name']];
        }
      }
    }
    return { stil, offline: false };
  } catch {
    return { stil: ERSATZ_STIL, offline: true };
  }
}

function farbAusdruck(infos: Map<string, LandInfo>, sichtbar: Set<Kategorie>): ExpressionSpecification | string {
  const paare: string[] = [];
  for (const [id, i] of infos) if (sichtbar.has(i.kategorie)) paare.push(id, FARBE[i.kategorie]);
  if (!paare.length) return 'rgba(0,0,0,0)';
  return ['match', ['get', 'id'], ...paare, 'rgba(0,0,0,0)'] as unknown as ExpressionSpecification;
}

function kleineLaenderDaten(infos: Map<string, LandInfo>, sichtbar: Set<Kategorie>): GeoJSONSourceSpecification['data'] {
  return {
    type: 'FeatureCollection',
    features: LAENDER.filter((l) => l.klein)
      .map((l) => ({ l, i: infos.get(l.id) }))
      .filter(({ i }) => i && sichtbar.has(i.kategorie))
      .map(({ l, i }) => ({
        type: 'Feature',
        properties: { id: l.id, farbe: FARBE[i!.kategorie] },
        geometry: { type: 'Point', coordinates: [l.lng, l.lat] },
      })),
  };
}

export function Weltkarte({
  infos,
  sichtbar,
  onLand,
}: {
  infos: Map<string, LandInfo>;
  sichtbar: Set<Kategorie>;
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
      const m = new maplibregl.Map({
        container: box.current,
        style: stil,
        center: [-20, 28],
        zoom: 1.2,
        minZoom: 0.5,
        maxZoom: 16,
        attributionControl: { compact: true },
        dragRotate: false,
        pitchWithRotate: false,
      });
      m.touchZoomRotate.disableRotation();
      karte.current = m;
      (window as unknown as { __karte?: maplibregl.Map }).__karte = m; // für automatische Tests

      m.on('style.load', () => {
        m.setProjection({ type: 'globe' });
      });

      m.on('load', () => {
        const ersteBeschriftung = m.getStyle().layers.find((l) => l.type === 'symbol')?.id;
        m.addSource('laender', { type: 'geojson', data: GEO_URL });
        m.addLayer(
          {
            id: 'laender-flaeche',
            type: 'fill',
            source: 'laender',
            paint: { 'fill-color': 'rgba(0,0,0,0)', 'fill-opacity': 0.62 },
          },
          ersteBeschriftung,
        );
        m.addLayer(
          {
            id: 'laender-linie',
            type: 'line',
            source: 'laender',
            paint: {
              'line-color': offline ? '#ffffff' : '#5c6b7a',
              'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.3, 5, 1],
              'line-opacity': 0.6,
            },
          },
          ersteBeschriftung,
        );
        if (offline) {
          // ohne Grundkarte: Land in neutralem Grau unter den Farben
          m.addLayer(
            { id: 'land-grund', type: 'fill', source: 'laender', paint: { 'fill-color': '#eef0ea' } },
            'laender-flaeche',
          );
        }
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
    m.setPaintProperty('laender-flaeche', 'fill-color', farbAusdruck(infos, sichtbar));
    (m.getSource('klein') as maplibregl.GeoJSONSource).setData(kleineLaenderDaten(infos, sichtbar));
  }, [bereit, infos, sichtbar]);

  return (
    <>
      <div ref={box} className="karte" />
      {offline ? <div className="karte-hinweis">Offline: Grundkarte lädt, sobald Internet da ist.</div> : null}
    </>
  );
}
