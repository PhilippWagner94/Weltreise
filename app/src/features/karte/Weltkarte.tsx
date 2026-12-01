import type maplibregl from 'maplibre-gl';
import type { ExpressionSpecification, GeoJSONSourceSpecification } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import { LAENDER } from '../../data/laender';
import type { Reise } from '../../core/typen';
import { farbeFuer, reiseFarbe, type Ansicht, type LandInfo } from '../../lib/kategorien';
import { abschnitte, routenOrte } from '../../lib/route';
import type { RegionenGeo } from '../../lib/regionen';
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

export type KartenModus = 'laender' | 'regionen' | 'orte';

/** Orte und Routen aller sichtbaren Reisen (Orte-Ansicht). */
function orteDaten(reisen: Reise[]): { punkte: GeoJSONSourceSpecification['data']; linien: GeoJSONSourceSpecification['data'] } {
  type Feature = { type: 'Feature'; properties: Record<string, string>; geometry: { type: 'Point' | 'LineString'; coordinates: unknown } };
  const punkte: Feature[] = [];
  const linien: Feature[] = [];
  for (const r of reisen) {
    const farbe = reiseFarbe(r);
    for (const s of routenOrte(r.stationen)) {
      punkte.push({
        type: 'Feature',
        properties: { reiseId: r.id, name: s.ort.name, farbe },
        geometry: { type: 'Point', coordinates: [s.ort.lng!, s.ort.lat!] },
      });
    }
    for (const a of abschnitte(r.stationen)) {
      linien.push({ type: 'Feature', properties: { farbe }, geometry: { type: 'LineString', coordinates: a.koordinaten } });
    }
  }
  return {
    punkte: { type: 'FeatureCollection', features: punkte } as GeoJSONSourceSpecification['data'],
    linien: { type: 'FeatureCollection', features: linien } as GeoJSONSourceSpecification['data'],
  };
}

export function Weltkarte({
  infos,
  ansicht,
  modus = 'laender',
  reisen = [],
  regionen,
  ausschnitt,
  onLand,
  onOrt,
  onRegion,
}: {
  infos: Map<string, LandInfo>;
  ansicht: Ansicht;
  modus?: KartenModus;
  /** Reisen für die Orte-Ansicht (schon gefiltert) */
  reisen?: Reise[];
  onLand: (id: string) => void;
  onOrt?: (reiseId: string, name: string) => void;
  /** Regionen-Ansicht: Flächen und Kategorien je Region */
  regionen?: { geo: RegionenGeo; infos: Map<string, LandInfo> };
  onRegion?: (id: string, name: string) => void;
  /** Kartenausschnitt [[West, Süd], [Ost, Nord]], z. B. für den Jahresrückblick */
  ausschnitt?: [[number, number], [number, number]] | null;
}) {
  const box = useRef<HTMLDivElement>(null);
  const karte = useRef<maplibregl.Map | null>(null);
  const [bereit, setBereit] = useState(false);
  const [offline, setOffline] = useState(false);
  const onLandRef = useRef(onLand);
  onLandRef.current = onLand;
  const onOrtRef = useRef(onOrt);
  onOrtRef.current = onOrt;
  const onRegionRef = useRef(onRegion);
  onRegionRef.current = onRegion;
  const regionenGeladen = useRef<RegionenGeo | null>(null);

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

        // Regionen-Ansicht (Daten kommen erst beim ersten Umschalten)
        m.addSource('regionen', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        m.addLayer(
          {
            id: 'regionen-flaeche',
            type: 'fill',
            source: 'regionen',
            layout: { visibility: 'none' },
            paint: { 'fill-color': 'rgba(0,0,0,0)', 'fill-opacity': 0.65 },
          },
          'laender-linie',
        );
        m.addLayer(
          {
            id: 'regionen-linie',
            type: 'line',
            source: 'regionen',
            layout: { visibility: 'none' },
            paint: { 'line-color': '#5c6b7a', 'line-width': ['interpolate', ['linear'], ['zoom'], 2, 0.2, 6, 0.8], 'line-opacity': 0.5 },
          },
          'laender-linie',
        );

        // Orte-Ansicht: Routen und Orte aller Reisen
        m.addSource('orte-linien', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        m.addLayer({
          id: 'orte-linie',
          type: 'line',
          source: 'orte-linien',
          layout: { visibility: 'none', 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': ['get', 'farbe'], 'line-width': 1.6, 'line-opacity': 0.7 },
        });
        m.addSource('orte', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        m.addLayer({
          id: 'orte-punkt',
          type: 'circle',
          source: 'orte',
          layout: { visibility: 'none' },
          paint: {
            'circle-color': ['get', 'farbe'],
            'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 3.5, 6, 7, 10, 9],
            'circle-stroke-color': '#fff',
            'circle-stroke-width': 1.5,
          },
        });

        m.on('click', (e) => {
          // großzügige Trefferfläche für die kleinen Punkte
          const box: [maplibregl.PointLike, maplibregl.PointLike] = [
            [e.point.x - 10, e.point.y - 10],
            [e.point.x + 10, e.point.y + 10],
          ];
          const ort = m.getLayer('orte-punkt') && m.getLayoutProperty('orte-punkt', 'visibility') === 'visible'
            ? m.queryRenderedFeatures(box, { layers: ['orte-punkt'] })[0]
            : undefined;
          if (ort && onOrtRef.current) {
            onOrtRef.current(ort.properties.reiseId as string, ort.properties.name as string);
            return;
          }
          if (m.getLayoutProperty('regionen-flaeche', 'visibility') === 'visible' && onRegionRef.current) {
            const r = m.queryRenderedFeatures(e.point, { layers: ['regionen-flaeche'] })[0];
            if (r) {
              onRegionRef.current(r.properties.id as string, r.properties.name as string);
              return;
            }
          }
          const f = m.queryRenderedFeatures(e.point, { layers: ['klein-punkt', 'laender-flaeche'] })[0];
          const id = f?.properties?.id as string | undefined;
          if (id) onLandRef.current(id);
        });
        for (const layer of ['laender-flaeche', 'klein-punkt', 'orte-punkt']) {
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

  // Ausschnitt setzen (Jahresrückblick)
  useEffect(() => {
    const m = karte.current;
    if (!bereit || !m || !ausschnitt) return;
    const [[w, sd], [o, n]] = ausschnitt;
    if (o - w < 1 && n - sd < 1) m.jumpTo({ center: [(w + o) / 2, (sd + n) / 2], zoom: 4 });
    else m.fitBounds(ausschnitt, { padding: 40, maxZoom: 4, duration: 0 });
  }, [bereit, ausschnitt]);

  // Regionen-Ansicht
  useEffect(() => {
    const m = karte.current;
    if (!bereit || !m) return;
    const an = modus === 'regionen' && !!regionen;
    m.setLayoutProperty('regionen-flaeche', 'visibility', an ? 'visible' : 'none');
    m.setLayoutProperty('regionen-linie', 'visibility', an ? 'visible' : 'none');
    if (!an) return;
    if (regionenGeladen.current !== regionen!.geo) {
      (m.getSource('regionen') as maplibregl.GeoJSONSource).setData(regionen!.geo as unknown as GeoJSONSourceSpecification['data']);
      regionenGeladen.current = regionen!.geo;
    }
    m.setPaintProperty('regionen-flaeche', 'fill-color', farbAusdruck(regionen!.infos, ansicht));
  }, [bereit, modus, regionen, ansicht]);

  // Orte-Ansicht ein-/ausblenden; Länder bleiben blass im Hintergrund
  useEffect(() => {
    const m = karte.current;
    if (!bereit || !m) return;
    const orte = modus === 'orte';
    const blass = modus !== 'laender';
    m.setPaintProperty('laender-flaeche', 'fill-opacity', blass ? 0.22 : 0.62);
    m.setLayoutProperty('klein-punkt', 'visibility', blass ? 'none' : 'visible');
    m.setLayoutProperty('orte-punkt', 'visibility', orte ? 'visible' : 'none');
    m.setLayoutProperty('orte-linie', 'visibility', orte ? 'visible' : 'none');
    if (orte) {
      const d = orteDaten(reisen);
      (m.getSource('orte') as maplibregl.GeoJSONSource).setData(d.punkte);
      (m.getSource('orte-linien') as maplibregl.GeoJSONSource).setData(d.linien);
    }
  }, [bereit, modus, reisen]);

  return (
    <>
      <div ref={box} className="karte" />
      {offline ? <div className="karte-hinweis">Offline: Grundkarte lädt, sobald Internet da ist.</div> : null}
    </>
  );
}
