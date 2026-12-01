import { useEffect, useState } from 'react';
import { Button, Sheet } from '../../components/ui';
import type { Ort } from '../../core/typen';
import { ladeOrte, sucheOffline, sucheOnline, type OrtRoh, type OrtTreffer } from '../../lib/orte';

/** Sheet zum Finden eines Ortes: Offline-Liste sofort, Online-Treffer (OpenStreetMap) kommen dazu. */
export function OrtSuche({
  offen,
  onClose,
  onWahl,
  onKarte,
}: {
  offen: boolean;
  onClose: () => void;
  onWahl: (o: Ort) => void;
  onKarte: () => void;
}) {
  const [text, setText] = useState('');
  const [orte, setOrte] = useState<OrtRoh[]>([]);
  const [online, setOnline] = useState<OrtTreffer[]>([]);
  const [laedt, setLaedt] = useState(false);

  useEffect(() => {
    if (offen) ladeOrte().then(setOrte);
    else setText('');
  }, [offen]);

  // Online-Suche mit kurzer Pause nach dem Tippen
  useEffect(() => {
    setOnline([]);
    if (text.trim().length < 3) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setLaedt(true);
      setOnline(await sucheOnline(text, ctrl.signal));
      setLaedt(false);
    }, 450);
    return () => {
      clearTimeout(t);
      ctrl.abort();
      setLaedt(false);
    };
  }, [text]);

  const offline = sucheOffline(orte, text, 6);
  const nah = (a: Ort, b: Ort) => a.land === b.land && Math.abs(a.lat! - b.lat!) < 0.05 && Math.abs(a.lng! - b.lng!) < 0.05;
  const zusatz = online.filter((o) => !offline.some((x) => nah(x.ort, o.ort)));
  const treffer = [...offline, ...zusatz];

  return (
    <Sheet offen={offen} onClose={onClose} titel="Ort hinzufügen">
      <div className="field">
        <input type="search" autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Stadt, Hafen, Strand …" />
      </div>
      <div className="land-liste">
        {treffer.map((t, i) => (
          <button key={i} className="land-treffer" onClick={() => onWahl(t.ort)}>
            {t.ort.name}
            <span className="muted small" style={{ display: 'block' }}>
              {t.zusatz}
            </span>
          </button>
        ))}
      </div>
      {laedt ? <p className="muted small">Suche online …</p> : null}
      {text.trim().length >= 2 && !treffer.length && !laedt ? (
        <p className="muted small">Nichts gefunden{navigator.onLine ? '' : ' (offline nur größere Orte)'}. Du kannst den Ort auch auf der Karte antippen.</p>
      ) : null}
      <div style={{ marginTop: 12 }}>
        <Button kind="secondary" block onClick={onKarte}>
          🗺️ Auf der Karte wählen
        </Button>
      </div>
    </Sheet>
  );
}
