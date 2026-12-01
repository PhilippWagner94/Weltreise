import maplibregl from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import { Button, TextField } from '../../components/ui';
import type { Ort } from '../../core/typen';
import { landName } from '../../data/laender';
import { ortName } from '../../lib/orte';
import { landAnPunkt, laenderEbenen, ladeStil, neueKarte } from './stil';

/**
 * Vollbild-Karte zum Antippen eines Ortes. Das Land wird aus unseren Länderflächen bestimmt,
 * der Name (wenn online) über OpenStreetMap vorgeschlagen und ist änderbar.
 */
export function OrtWahlKarte({
  start,
  onFertig,
  onAbbrechen,
}: {
  start?: [number, number];
  onFertig: (o: Ort) => void;
  onAbbrechen: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const karte = useRef<maplibregl.Map | null>(null);
  const pin = useRef<maplibregl.Marker | null>(null);
  const [punkt, setPunkt] = useState<{ lat: number; lng: number; land?: string } | null>(null);
  const [name, setName] = useState('');
  const [hinweis, setHinweis] = useState('Tippe auf die Karte, um einen Ort zu setzen.');

  const setze = (lng: number, lat: number) => {
    const m = karte.current;
    if (!m) return;
    const land = landAnPunkt(m, m.project([lng, lat]));
    setPunkt({ lat: Math.round(lat * 1e5) / 1e5, lng: Math.round(lng * 1e5) / 1e5, land });
    if (!pin.current) pin.current = new maplibregl.Marker({ color: '#d6336c' });
    pin.current.setLngLat([lng, lat]).addTo(m);
    setName('');
    setHinweis(land ? '' : 'Hier ist kein Land. Bitte etwas näher an der Küste tippen.');
    if (land) ortName(lat, lng).then((n) => n && setName((alt) => alt || n));
  };

  useEffect(() => {
    let ab = false;
    ladeStil().then(({ stil, offline }) => {
      if (ab || !box.current) return;
      const m = neueKarte(box.current, stil, start ? { center: start, zoom: 6 } : {});
      karte.current = m;
      (window as unknown as { __ortkarte?: maplibregl.Map }).__ortkarte = m;
      m.on('load', () => {
        laenderEbenen(m, offline);
        m.on('click', (e) => setze(e.lngLat.lng, e.lngLat.lat));
      });
    });
    return () => {
      ab = true;
      karte.current?.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const standort = () => {
    if (!navigator.geolocation) return setHinweis('Standort ist auf diesem Gerät nicht verfügbar.');
    setHinweis('Suche Standort …');
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const { longitude: lng, latitude: lat } = p.coords;
        karte.current?.jumpTo({ center: [lng, lat], zoom: 12 });
        // erst nach dem Zoomen ist die Länderfläche an dieser Stelle gezeichnet
        karte.current?.once('idle', () => setze(lng, lat));
      },
      () => setHinweis('Standort nicht freigegeben.'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  return (
    <div className="ortwahl">
      <div ref={box} className="karte" />
      <div className="ortwahl-oben">
        <Button kind="secondary" onClick={onAbbrechen}>
          Abbrechen
        </Button>
        <Button kind="secondary" onClick={standort}>
          📍 Mein Standort
        </Button>
      </div>
      <div className="ortwahl-unten">
        {hinweis ? <p className="muted small" style={{ margin: 0 }}>{hinweis}</p> : null}
        {punkt?.land ? (
          <>
            <TextField label={`Name des Ortes · ${landName(punkt.land)}`} value={name} onChange={setName} placeholder="z. B. Strand, Hütte, Dorf" />
            <Button
              block
              onClick={() => onFertig({ name: name.trim() || `Ort in ${landName(punkt.land!)}`, land: punkt.land!, lat: punkt.lat, lng: punkt.lng })}
            >
              Ort übernehmen
            </Button>
          </>
        ) : null}
      </div>
    </div>
  );
}
