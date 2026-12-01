import maplibregl, { type StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

const STIL_URL = 'https://tiles.openfreemap.org/styles/liberty';
export const GEO_URL = `${import.meta.env.BASE_URL}geo/laender.geojson`;

/** Ersatzstil ohne Internet: nur Meer, darauf legen wir unsere Länderflächen. */
const ERSATZ_STIL: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: 'meer', type: 'background', paint: { 'background-color': '#a8cfe0' } }],
};

let stilCache: Promise<{ stil: StyleSpecification; offline: boolean }> | null = null;

/** Lädt den Kartenstil (einmal pro Sitzung) und stellt Beschriftungen auf Deutsch um. */
export function ladeStil(): Promise<{ stil: StyleSpecification; offline: boolean }> {
  stilCache ??= (async () => {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 6000);
      const r = await fetch(STIL_URL, { signal: ctrl.signal });
      clearTimeout(t);
      if (!r.ok) throw new Error(String(r.status));
      const stil = (await r.json()) as StyleSpecification;
      for (const l of stil.layers) {
        if (l.type === 'symbol' && l.layout?.['text-field'] && JSON.stringify(l.layout['text-field']).includes('name')) {
          l.layout['text-field'] = ['coalesce', ['get', 'name:de'], ['get', 'name_int'], ['get', 'name']];
        }
      }
      return { stil, offline: false };
    } catch {
      stilCache = null; // beim nächsten Öffnen erneut versuchen
      return { stil: ERSATZ_STIL, offline: true };
    }
  })();
  return stilCache.then((x) => ({ stil: structuredClone(x.stil), offline: x.offline }));
}

/** Neue Karte mit unseren Grundeinstellungen. */
export function neueKarte(container: HTMLElement, stil: StyleSpecification, optionen: Partial<maplibregl.MapOptions> = {}) {
  const m = new maplibregl.Map({
    container,
    style: stil,
    center: [-20, 28],
    zoom: 1.2,
    minZoom: 0.5,
    maxZoom: 17,
    attributionControl: { compact: true },
    dragRotate: false,
    pitchWithRotate: false,
    ...optionen,
  });
  m.touchZoomRotate.disableRotation();
  m.on('style.load', () => m.setProjection({ type: 'globe' }));
  // Größe des Containers verfolgen (z. B. Drehen des Handys, eingeblendete Tastatur)
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => m.resize());
    ro.observe(container);
    m.on('remove', () => ro.disconnect());
  }
  return m;
}

/** Länderflächen (eingefärbt über 'laender-flaeche') und Grenzlinien unter die Beschriftungen legen. */
export function laenderEbenen(m: maplibregl.Map, offline: boolean) {
  const ersteBeschriftung = m.getStyle().layers.find((l) => l.type === 'symbol')?.id;
  m.addSource('laender', { type: 'geojson', data: GEO_URL });
  if (offline) {
    m.addLayer({ id: 'land-grund', type: 'fill', source: 'laender', paint: { 'fill-color': '#eef0ea' } }, ersteBeschriftung);
  }
  m.addLayer(
    { id: 'laender-flaeche', type: 'fill', source: 'laender', paint: { 'fill-color': 'rgba(0,0,0,0)', 'fill-opacity': 0.62 } },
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
}

/** Land an einem Bildschirmpunkt (über unsere Länderflächen, funktioniert offline). */
export function landAnPunkt(m: maplibregl.Map, punkt: maplibregl.PointLike): string | undefined {
  return m.queryRenderedFeatures(punkt, { layers: ['laender-flaeche'] })[0]?.properties?.id as string | undefined;
}
