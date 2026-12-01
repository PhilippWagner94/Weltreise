import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Empty, List, Row, Sheet } from '../../components/ui';
import { NAME } from '../../core/typen';
import { landName } from '../../data/laender';
import { ANSICHTEN, laenderInfos, zaehle, type Ansicht } from '../../lib/kategorien';
import { sichtbareReisen, useDaten } from '../../store/store';
import { reiseUntertitel } from '../reisen/anzeige';
import { Weltkarte } from './Weltkarte';
import { HeuteKarte } from '../reiseplan/HeuteKarte';

export default function KartePage() {
  const daten = useDaten();
  const nav = useNavigate();
  const reisen = useMemo(() => sichtbareReisen(daten), [daten]);
  const infos = useMemo(() => laenderInfos(reisen), [reisen]);
  const zahlen = zaehle(infos);
  const [ansicht, setAnsicht] = useState<Ansicht>('alle');
  const [land, setLand] = useState<string | null>(null);


  const info = land ? infos.get(land) : undefined;
  const landReisen = info ? reisen.filter((r) => info.reisen.includes(r.id)) : [];

  return (
    <>
    <div className="karte-seite">
      <Weltkarte infos={infos} ansicht={ansicht} onLand={setLand} />
      <div className="karte-kopf">
        <div className="zaehler" aria-label="Anzahl Länder">
          <div>
            <b>{zahlen.zusammen}</b>
            <span>zusammen</span>
          </div>
          <div>
            <b>{zahlen.franzi}</b>
            <span>{NAME.franzi}</span>
          </div>
          <div>
            <b>{zahlen.philipp}</b>
            <span>{NAME.philipp}</span>
          </div>
          <div>
            <b>{zahlen.geplant}</b>
            <span>geplant</span>
          </div>
        </div>
        <div className="legende">
          {ANSICHTEN.map((a) => (
            <button
              key={a.id}
              className={ansicht === a.id ? 'an' : ansicht === 'alle' ? '' : 'aus'}
              aria-pressed={ansicht === a.id}
              onClick={() => setAnsicht(ansicht === a.id ? 'alle' : a.id)}
            >
              {a.farben.map((f) => (
                <i key={f} style={{ background: f }} />
              ))}
              {a.label}
            </button>
          ))}
        </div>
      </div>
      <div className="karte-unten">
        <HeuteKarte />
      </div>
      <button className="karte-knopf" aria-label="Reise eintragen" onClick={() => nav('/reise/neu')}>
        +
      </button>
    </div>

      {/* außerhalb von .karte-seite, sonst liegt das Fenster unter der Navigation */}
      <Sheet offen={!!land} onClose={() => setLand(null)} titel={land ? landName(land) : ''}>
        {info ? (
          <>
            <p className="muted" style={{ marginTop: 0 }}>
              {[
                info.besucht.zusammen && `Zusammen${info.jahre.zusammen.length ? ' ' + info.jahre.zusammen.join(', ') : ''}`,
                info.besucht.franzi && `Franzi${info.jahre.franzi.length ? ' ' + info.jahre.franzi.join(', ') : ''}`,
                info.besucht.philipp && `Philipp${info.jahre.philipp.length ? ' ' + info.jahre.philipp.join(', ') : ''}`,
                info.geplant && 'geplant',
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
            <List>
              {landReisen.map((r) => (
                <Row key={r.id} title={r.titel} sub={reiseUntertitel(r)} to={`/reise/${r.id}`} />
              ))}
            </List>
          </>
        ) : (
          <Empty>Hier wart ihr noch nicht.</Empty>
        )}
        <div style={{ marginTop: 14 }}>
          <Button block onClick={() => nav(`/reise/neu?land=${land}`)}>
            Reise nach {land ? landName(land) : ''} eintragen
          </Button>
        </div>
      </Sheet>
    </>
  );
}
