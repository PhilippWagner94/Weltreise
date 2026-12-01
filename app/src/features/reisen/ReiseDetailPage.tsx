import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Card, Page, Section } from '../../components/ui';
import { landName } from '../../data/laender';
import { reiseLaender } from '../../lib/kategorien';
import { abschnitte, routenOrte, vmIcon } from '../../lib/route';
import { useDaten } from '../../store/store';
import { RoutenKarte } from '../karte/RoutenKarte';
import { PlanAbschnitt } from '../reiseplan/PlanAbschnitt';
import { useSeewege } from '../karte/useSeewege';
import { werText, zeitText } from './anzeige';
import { stationZeit } from './Stationen';

/** Ansicht einer Reise: Routenkarte, Eckdaten, Reiseverlauf. */
export default function ReiseDetailPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const daten = useDaten();
  const reise = useMemo(() => daten.reisen.find((r) => r.id === id && !r.geloescht), [daten, id]);
  const seewege = useSeewege(reise?.stationen ?? []);
  const teile = useMemo(() => (reise ? abschnitte(reise.stationen, seewege) : []), [reise, seewege]);

  if (!reise) {
    return (
      <Page title="Reise" zurueck>
        <p>Diese Reise gibt es nicht (mehr).</p>
      </Page>
    );
  }

  const orte = routenOrte(reise.stationen);
  const km = Math.round(teile.reduce((s, t) => s + t.km, 0));
  const laender = reiseLaender(reise).map(landName);

  return (
    <Page
      title={reise.titel}
      zurueck
      aktion={
        <button onClick={() => nav(`/reise/${reise.id}/bearbeiten`)} aria-label="Bearbeiten">
          ✎ Bearbeiten
        </button>
      }
    >
      <div className="routen-rahmen">
        <RoutenKarte reise={reise} teile={teile} />
      </div>
      <p className="muted" style={{ marginBottom: 4 }}>
        {[reise.status === 'geplant' ? 'Geplant' : '', zeitText(reise), werText(reise)].filter(Boolean).join(' · ')}
      </p>
      <p style={{ marginTop: 0 }}>
        {laender.join(', ')}
        {km > 0 ? <span className="muted"> · ca. {km.toLocaleString('de-DE')} km</span> : null}
      </p>

      {reise.plan ? <PlanAbschnitt reise={reise} /> : null}

      {orte.length ? (
        <>
          <Section title="Reiseverlauf" />
          <div className="stationen">
            {orte.map((s, i) => (
              <div key={s.id} className="station">
                {i > 0 ? (
                  <div className="station-anreise">
                    {vmIcon(s.anreise) || '·'}
                    {teile[i - 1] ? <span className="muted small"> {Math.round(teile[i - 1].km).toLocaleString('de-DE')} km</span> : null}
                  </div>
                ) : null}
                <div className="station-zeile">
                  <span className="station-nr">{i + 1}</span>
                  <div className="station-text">
                    <b>{s.ort.name}</b>
                    <span className="muted small">{[landName(s.ort.land), stationZeit(s)].filter(Boolean).join(' · ')}</span>
                    {s.notiz ? <span className="small">{s.notiz}</span> : null}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      ) : (
        <Card kind="soft">
          Für diese Reise sind nur Länder eingetragen.{' '}
          <button className="link" onClick={() => nav(`/reise/${reise.id}/bearbeiten`)}>
            Reiseverlauf ergänzen
          </button>
        </Card>
      )}

      {reise.notiz ? (
        <>
          <Section title="Notiz" />
          <p style={{ whiteSpace: 'pre-wrap' }}>{reise.notiz}</p>
        </>
      ) : null}

      <div style={{ marginTop: 18 }}>
        <Button kind="secondary" block onClick={() => nav(`/reise/${reise.id}/bearbeiten`)}>
          Reise bearbeiten
        </Button>
      </div>
    </Page>
  );
}
