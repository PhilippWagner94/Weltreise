import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Empty, List, Row, Sheet } from '../../components/ui';
import { NAME } from '../../core/typen';
import { landName } from '../../data/laender';
import { ANSICHTEN, jahresSpanne, laenderInfos, reiseJahr, reisePasst, zaehle, type Ansicht } from '../../lib/kategorien';
import { sichtbareReisen, useDaten } from '../../store/store';
import { reiseUntertitel } from '../reisen/anzeige';
import { Weltkarte, type KartenModus } from './Weltkarte';
import { ladeRegionen, regionenInfos, type RegionenGeo, type RegionenIndex } from '../../lib/regionen';
import { HeuteKarte } from '../reiseplan/HeuteKarte';

export default function KartePage() {
  const daten = useDaten();
  const nav = useNavigate();
  const alle = useMemo(() => sichtbareReisen(daten), [daten]);
  const [ansicht, setAnsicht] = useState<Ansicht>('alle');
  // Steuerung ausblenden, damit die Karte frei ist (wird auf dem Gerät gemerkt)
  const [frei, setFrei] = useState(() => {
    try {
      return localStorage.getItem('weltreise:karte-frei') === '1';
    } catch {
      return false;
    }
  });
  const freiUmschalten = () => {
    const neu = !frei;
    setFrei(neu);
    try {
      localStorage.setItem('weltreise:karte-frei', neu ? '1' : '0');
    } catch {
      /* egal */
    }
  };
  const [modus, setModus] = useState<KartenModus>('laender');
  const [land, setLand] = useState<string | null>(null);
  const [ort, setOrt] = useState<{ reiseId: string; name: string } | null>(null);
  const [region, setRegion] = useState<{ id: string; name: string } | null>(null);
  const [regDaten, setRegDaten] = useState<{ geo: RegionenGeo; index: RegionenIndex } | null>(null);
  const [regLaedt, setRegLaedt] = useState(false);
  useEffect(() => {
    if (modus !== 'regionen' || regDaten) return;
    setRegLaedt(true);
    ladeRegionen().then((d) => {
      setRegDaten(d);
      setRegLaedt(false);
    });
  }, [modus, regDaten]);

  // Zeitreise: nur Reisen bis einschließlich dieses Jahres, ohne geplante
  const spanne = useMemo(() => jahresSpanne(alle), [alle]);
  const [bisJahr, setBisJahr] = useState<number | null>(null);
  const [spielt, setSpielt] = useState(false);
  useEffect(() => {
    if (!spielt || bisJahr === null || !spanne) return;
    if (bisJahr >= spanne[1]) {
      setSpielt(false);
      return;
    }
    const t = setTimeout(() => setBisJahr(bisJahr + 1), 650);
    return () => clearTimeout(t);
  }, [spielt, bisJahr, spanne]);

  const reisen = useMemo(
    () =>
      bisJahr === null
        ? alle
        : alle.filter((r) => r.status === 'war' && (reiseJahr(r) === undefined || reiseJahr(r)! <= bisJahr)),
    [alle, bisJahr],
  );
  const infos = useMemo(() => laenderInfos(reisen), [reisen]);
  const zahlen = zaehle(infos);
  const ortReisen = useMemo(() => reisen.filter((r) => reisePasst(r, ansicht)), [reisen, ansicht]);
  const ortReise = ort ? alle.find((r) => r.id === ort.reiseId) : undefined;
  const regInfos = useMemo(() => (regDaten && modus === 'regionen' ? regionenInfos(reisen, regDaten.index) : null), [regDaten, modus, reisen]);
  const regionInfo = region ? regInfos?.get(region.id) : undefined;
  const regionReisen = regionInfo ? reisen.filter((r) => regionInfo.reisen.includes(r.id)) : [];


  const info = land ? infos.get(land) : undefined;
  const landReisen = info ? reisen.filter((r) => info.reisen.includes(r.id)) : [];

  return (
    <>
    <div className="karte-seite">
      <Weltkarte
        infos={infos}
        ansicht={ansicht}
        modus={modus}
        reisen={ortReisen}
        regionen={regDaten && regInfos ? { geo: regDaten.geo, infos: regInfos } : undefined}
        onRegion={(id, name) => setRegion({ id, name })}
        onLand={setLand}
        onOrt={(reiseId, name) => setOrt({ reiseId, name })}
      />
      <button className={`karte-auge ${frei ? 'frei' : ''}`} onClick={freiUmschalten} aria-label={frei ? 'Steuerung einblenden' : 'Steuerung ausblenden'} aria-pressed={frei}>
        {frei ? '☰' : '✕'}
      </button>
      <div className={`karte-kopf ${frei ? 'versteckt' : ''}`}>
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
        <div className="karte-werkzeuge">
          <div className="umschalter" role="group" aria-label="Kartenansicht">
            <button className={modus === 'laender' ? 'an' : ''} aria-pressed={modus === 'laender'} onClick={() => setModus('laender')}>
              Länder
            </button>
            <button className={modus === 'regionen' ? 'an' : ''} aria-pressed={modus === 'regionen'} onClick={() => setModus('regionen')}>
              {regLaedt ? 'Lädt …' : 'Regionen'}
            </button>
            <button className={modus === 'orte' ? 'an' : ''} aria-pressed={modus === 'orte'} onClick={() => setModus('orte')}>
              Orte
            </button>
          </div>
          {spanne ? (
            <button
              className={`werkzeug ${bisJahr !== null ? 'an' : ''}`}
              aria-pressed={bisJahr !== null}
              onClick={() => {
                setSpielt(false);
                setBisJahr(bisJahr === null ? spanne[0] : null);
              }}
            >
              ⏳ Zeitreise
            </button>
          ) : null}
        </div>
      </div>
      <div className="karte-unten">
        {bisJahr !== null && spanne ? (
          <div className="zeitregler">
            <button
              className="zeitregler-knopf"
              aria-label={spielt ? 'Anhalten' : 'Abspielen'}
              onClick={() => {
                if (!spielt && bisJahr >= spanne[1]) setBisJahr(spanne[0]);
                setSpielt(!spielt);
              }}
            >
              {spielt ? '❚❚' : '▶'}
            </button>
            <div className="zeitregler-mitte">
              <b>{bisJahr}</b>
              <input
                type="range"
                min={spanne[0]}
                max={spanne[1]}
                value={bisJahr}
                aria-label="Jahr"
                onChange={(e) => {
                  setSpielt(false);
                  setBisJahr(Number(e.target.value));
                }}
              />
            </div>
          </div>
        ) : (
          <HeuteKarte />
        )}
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
      <Sheet offen={!!region} onClose={() => setRegion(null)} titel={region?.name ?? ''}>
        {regionInfo ? (
          <>
            <p className="muted" style={{ marginTop: 0 }}>
              {[
                regionInfo.besucht.zusammen && 'Zusammen',
                regionInfo.besucht.franzi && 'Franzi',
                regionInfo.besucht.philipp && 'Philipp',
                regionInfo.geplant && 'geplant',
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
            <List>
              {regionReisen.map((r) => (
                <Row key={r.id} title={r.titel} sub={reiseUntertitel(r)} to={`/reise/${r.id}`} />
              ))}
            </List>
          </>
        ) : (
          <Empty>Hier ist noch kein Ort eingetragen. Regionen ergeben sich aus den Orten im Reiseverlauf.</Empty>
        )}
      </Sheet>
      <Sheet offen={!!ort} onClose={() => setOrt(null)} titel={ort?.name ?? ''}>
        {ortReise ? (
          <List>
            <Row title={ortReise.titel} sub={reiseUntertitel(ortReise)} to={`/reise/${ortReise.id}`} />
          </List>
        ) : null}
      </Sheet>
    </>
  );
}
