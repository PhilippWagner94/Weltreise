import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { heute, naechsteMitPlan, punktZeit, zeitfensterText } from '../../lib/reiseplan';
import { sichtbareReisen, useDaten } from '../../store/store';
import { ART_ICON } from './anzeige';

/** Auf der Karte: während einer Reise der heutige Tag, sonst der Countdown zur nächsten Reise mit Plan. */
export function HeuteKarte() {
  const daten = useDaten();
  const [jetzt, setJetzt] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setJetzt(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);
  const reisen = sichtbareReisen(daten);
  const h = heute(reisen, jetzt);

  if (h) {
    const t = h.tag;
    return (
      <Link to={`/reise/${h.reise.id}/tag/${t.id}`} className="heute">
        <span className="heute-kopf">
          Heute {ART_ICON[t.art]} <b>{t.art === 'seetag' ? 'Seetag' : (t.ort?.name ?? t.titel)}</b>
          {zeitfensterText(t) ? <span className="muted"> · {zeitfensterText(t)}</span> : null}
        </span>
        {h.naechster ? (
          <span className="small">
            Als Nächstes: {punktZeit(h.naechster)} {h.naechster.text}
          </span>
        ) : t.titel && t.art !== 'seetag' ? (
          <span className="small">{t.titel}</span>
        ) : null}
        {h.offen ? <span className="small heute-offen">{h.offen} Punkte noch offen</span> : null}
      </Link>
    );
  }

  const n = naechsteMitPlan(reisen, jetzt);
  if (n && n.tage <= 120) {
    return (
      <Link to={`/reise/${n.reise.id}`} className="heute heute-klein">
        <span>
          Noch <b>{n.tage}</b> {n.tage === 1 ? 'Tag' : 'Tage'} bis <b>{n.reise.titel}</b>
        </span>
      </Link>
    );
  }
  return null;
}
