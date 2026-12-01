import maplibregl, { type ExpressionSpecification } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import type { Reise } from '../../core/typen';
import { land as findeLand } from '../../data/laender';
import { FARBE } from '../../lib/kategorien';
import { rahmen, routenOrte, type Abschnitt } from '../../lib/route';
import { reiseLaender } from '../../lib/kategorien';
import { alleLieblingsorte, lieblingsIcon } from '../../lib/unterwegs';
import { laenderEbenen, ladeStil, neueKarte } from './stil';

function farbe(r: Reise): string {
  if (r.status === 'geplant') return FARBE.geplant;
  if (r.personen.length === 2) return FARBE.zusammen;
  return r.personen[0] === 'franzi' ? FARBE.franzi : FARBE.philipp;
}

/** Karte einer einzelnen Reise: Länder eingefärbt, Orte nummeriert, Route als Linien bzw. Bögen. */
export function RoutenKarte({ reise, teile, hoehe = 320 }: { reise: Reise; teile: Abschnitt[]; hoehe?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const karte = useRef<maplibregl.Map | null>(null);
  const marker = useRef<maplibregl.Marker[]>([]);
  const [bereit, setBereit] = useState(false);

  useEffect(() => {
    let ab = false;
    ladeStil().then(({ stil, offline }) => {
      if (ab || !box.current) return;
      const m = neueKarte(box.current, stil, { cooperativeGestures: false });
      karte.current = m;
      (window as unknown as { __routenkarte?: maplibregl.Map }).__routenkarte = m;
      m.on('load', () => {
        laenderEbenen(m, offline);
        m.addSource('route', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        m.addLayer({
          id: 'route-linie',
          type: 'line',
          source: 'route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#0b4f6c', 'line-width': 3, 'line-opacity': 0.85 },
          filter: ['!', ['in', ['get', 'mittel'], ['literal', ['schiff', 'faehre', 'fuss']]]],
        });
        m.addLayer({
          id: 'route-gestrichelt',
          type: 'line',
          source: 'route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#0b4f6c', 'line-width': 3, 'line-opacity': 0.85, 'line-dasharray': [1.5, 1.5] },
          filter: ['in', ['get', 'mittel'], ['literal', ['schiff', 'faehre', 'fuss']]],
        });
        setBereit(true);
      });
    });
    return () => {
      ab = true;
      karte.current?.remove();
      karte.current = null;
    };
  }, []);

  useEffect(() => {
    const m = karte.current;
    if (!bereit || !m) return;
    const laender = reiseLaender(reise);
    const f = farbe(reise);
    const ausdruck = laender.length
      ? (['match', ['get', 'id'], laender, f, 'rgba(0,0,0,0)'] as unknown as ExpressionSpecification)
      : 'rgba(0,0,0,0)';
    m.setPaintProperty('laender-flaeche', 'fill-color', ausdruck);
    m.setPaintProperty('laender-flaeche', 'fill-opacity', 0.35);

    (m.getSource('route') as maplibregl.GeoJSONSource).setData({
      type: 'FeatureCollection',
      features: teile.map((t) => ({
        type: 'Feature',
        properties: { mittel: t.mittel ?? 'sonst' },
        geometry: { type: 'LineString', coordinates: t.koordinaten },
      })),
    });

    // Nummerierte Punkte als HTML-Marker (funktionieren auch ohne Kartenschrift, also offline)
    for (const x of marker.current) x.remove();
    const orte = routenOrte(reise.stationen);
    marker.current = orte.map((s, i) => {
      const el = document.createElement('div');
      el.className = 'routen-pin';
      el.textContent = String(i + 1);
      el.title = s.ort.name;
      return new maplibregl.Marker({ element: el })
        .setLngLat([s.ort.lng!, s.ort.lat!])
        .setPopup(new maplibregl.Popup({ offset: 14, closeButton: false }).setText(s.ort.name))
        .addTo(m);
    });

    // Lieblingsorte mit Position als kleine Symbole
    for (const l of alleLieblingsorte(reise)) {
      if (l.ort.lat === undefined) continue;
      const el = document.createElement('div');
      el.className = 'lieblings-pin';
      el.textContent = lieblingsIcon(l.ort.kategorie);
      el.title = l.ort.name;
      marker.current.push(
        new maplibregl.Marker({ element: el })
          .setLngLat([l.ort.lng!, l.ort.lat])
          .setPopup(new maplibregl.Popup({ offset: 12, closeButton: false }).setText(l.ort.name))
          .addTo(m),
      );
    }

    // Ausschnitt: Route, sonst die Länder der Reise
    const punkte: [number, number][] = teile.length
      ? teile.flatMap((t) => t.koordinaten)
      : orte.length
        ? orte.map((s) => [s.ort.lng!, s.ort.lat!])
        : laender.map((id) => findeLand(id)).filter(Boolean).map((l) => [l!.lng, l!.lat]);
    const r = rahmen(punkte);
    if (r) {
      const klein = Math.abs(r[1][0] - r[0][0]) < 0.5 && Math.abs(r[1][1] - r[0][1]) < 0.5;
      if (klein) m.jumpTo({ center: [(r[0][0] + r[1][0]) / 2, (r[0][1] + r[1][1]) / 2], zoom: orte.length ? 9 : 4 });
      else m.fitBounds(r, { padding: 48, maxZoom: orte.length ? 11 : 5, duration: 0 });
    }
  }, [bereit, reise, teile]);

  return <div ref={box} className="routen-karte" style={{ height: hoehe }} />;
}
