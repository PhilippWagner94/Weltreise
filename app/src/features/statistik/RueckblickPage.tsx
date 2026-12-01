import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Empty, List, Page, Row, Section } from '../../components/ui';
import { land as findeLand, landName } from '../../data/laender';
import { rahmen } from '../../lib/route';
import { FARBE, laenderInfos } from '../../lib/kategorien';
import { jahreMitReisen, rueckblick } from '../../lib/rueckblick';
import { sichtbareReisen, useDaten } from '../../store/store';
import { Weltkarte } from '../karte/Weltkarte';
import { reiseUntertitel } from '../reisen/anzeige';

/** Jahresrückblick: Karte des Jahres, Zahlen, neue Länder, Reisen. */
export default function RueckblickPage() {
  const { jahr: jahrText } = useParams();
  const nav = useNavigate();
  const daten = useDaten();
  const alle = useMemo(() => sichtbareReisen(daten), [daten]);
  const jahre = useMemo(() => jahreMitReisen(alle), [alle]);
  const jahr = Number(jahrText) || jahre[0];
  const r = useMemo(() => (jahr ? rueckblick(alle, jahr) : undefined), [alle, jahr]);
  const infos = useMemo(() => laenderInfos(r?.reisen ?? []), [r]);
  const ausschnitt = useMemo(
    () =>
      rahmen(
        (r?.laender ?? [])
          .map((id) => findeLand(id))
          .filter((l) => l && l.id !== 'ATA')
          .map((l) => [l!.lng, l!.lat] as [number, number]),
      ),
    [r],
  );

  if (!r) {
    return (
      <Page title="Jahresrückblick" zurueck>
        <Empty>Noch keine Reisen mit Jahr eingetragen.</Empty>
      </Page>
    );
  }
  const i = jahre.indexOf(jahr);
  const frueher = jahre[i + 1];
  const spaeter = jahre[i - 1];

  return (
    <Page title={`Rückblick ${jahr}`} zurueck="/statistik">
      <div className="jahr-blaettern">
        <button disabled={!frueher} onClick={() => frueher && nav(`/rueckblick/${frueher}`, { replace: true })} aria-label="früheres Jahr">
          ‹ {frueher ?? ''}
        </button>
        <b>{jahr}</b>
        <button disabled={!spaeter} onClick={() => spaeter && nav(`/rueckblick/${spaeter}`, { replace: true })} aria-label="späteres Jahr">
          {spaeter ?? ''} ›
        </button>
      </div>

      <div className="rueckblick-karte">
        <Weltkarte key={jahr} infos={infos} ansicht="alle" ausschnitt={ausschnitt} onLand={() => undefined} />
      </div>

      <div className="kacheln vier">
        <div className="kachel">
          <span className="kachel-label">Reisen</span>
          <b>{r.reisen.length}</b>
        </div>
        <div className="kachel">
          <span className="kachel-label">Länder</span>
          <b>{r.laender.length}</b>
        </div>
        <div className="kachel">
          <span className="kachel-label">Neu</span>
          <b>{r.neu.length}</b>
        </div>
        <div className="kachel">
          <span className="kachel-label">{r.km > 0 ? 'km' : 'Tage'}</span>
          <b>{r.km > 0 ? Math.round(r.km).toLocaleString('de-DE') : r.tage || '–'}</b>
        </div>
      </div>

      {r.neu.length ? (
        <>
          <Section title="Zum ersten Mal" />
          <div className="neu-liste">
            {r.neu.map((n) => (
              <span key={n.land} className="neu-chip">
                {landName(n.land)}
                {n.fuer.map((w) => (
                  <i key={w} style={{ background: FARBE[w] }} title={w} />
                ))}
              </span>
            ))}
          </div>
          <p className="muted small fussnote">
            Punkte: <i className="punkt" style={{ background: FARBE.zusammen }} /> zum ersten Mal zusammen,{' '}
            <i className="punkt" style={{ background: FARBE.franzi }} /> neu für Franzi, <i className="punkt" style={{ background: FARBE.philipp }} /> neu für
            Philipp.
          </p>
        </>
      ) : null}

      <Section title="Reisen" />
      <List>
        {r.reisen.map((x) => (
          <Row key={x.id} title={x.titel} sub={reiseUntertitel(x)} to={`/reise/${x.id}`} />
        ))}
      </List>
    </Page>
  );
}
