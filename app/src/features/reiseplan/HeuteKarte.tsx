import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { heute, naechsteMitPlan, punktZeit, zeitfensterText } from '../../lib/reiseplan';
import { sichtbareReisen, useDaten } from '../../store/store';
import { heuteVor } from '../../lib/rueckblick';
import { offenInNotizen } from '../../lib/notizen';
import { useNotizen } from './useNotizen';
import { ART_ICON } from './anzeige';

/** Auf der Karte: während einer Reise der heutige Tag, sonst der Countdown zur nächsten Reise mit Plan. */
export function HeuteKarte() {
  const daten = useDaten();
  const notizen = useNotizen();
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
        {(() => {
          // aus dem Notizen-Speicher; fehlt er (iPhone), keine Angabe
          const offen = offenInNotizen(notizen, h.reise.id, t.id);
          return offen ? <span className="small heute-offen">☑️ {offen === 1 ? '1 Punkt' : `${offen} Punkte`} in Notizen noch offen</span> : null;
        })()}
      </Link>
    );
  }

  const n = naechsteMitPlan(reisen, jetzt);
  const erinnerung = heuteVor(reisen, jetzt)[0];
  return (
    <>
      {erinnerung ? (
        <Link to={`/reise/${erinnerung.reise.id}`} className="heute heute-klein erinnerung">
          <span>
            📸 Heute vor {erinnerung.jahre === 1 ? 'einem Jahr' : `${erinnerung.jahre} Jahren`}:{' '}
            <b>{erinnerung.ort ?? erinnerung.reise.titel}</b>
            {erinnerung.ort && erinnerung.ort !== erinnerung.reise.titel ? <span className="muted"> · {erinnerung.reise.titel}</span> : null}
          </span>
        </Link>
      ) : null}
      {n && n.tage <= 120 ? (
        <Link to={`/reise/${n.reise.id}`} className="heute heute-klein">
          <span>
            Noch <b>{n.tage}</b> {n.tage === 1 ? 'Tag' : 'Tage'} bis <b>{n.reise.titel}</b>
          </span>
        </Link>
      ) : null}
    </>
  );
}
