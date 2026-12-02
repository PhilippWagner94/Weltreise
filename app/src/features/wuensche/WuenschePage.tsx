import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { bestaetige, Button, Empty, Page, Section, Sheet, TextArea } from '../../components/ui';
import { NAME, type Interesse, type Ort, type Person, type Reise, type Wunsch } from '../../core/typen';
import { landName, sucheLaender } from '../../data/laender';
import { laenderInfos, type LandInfo } from '../../lib/kategorien';
import { ladeOrte, sucheOffline, sucheOnline, type OrtRoh, type OrtTreffer } from '../../lib/orte';
import { anderePerson, gibtEsSchon, gruppiere, INTERESSE, istMatch } from '../../lib/wuensche';
import { notizenMatchLink } from '../../lib/notizen';
import {
  neueId,
  reiseSpeichern,
  sichtbareReisen,
  useDaten,
  useEinstellungen,
  wunschAendern,
  wunschAnlegen,
  wunschBewerten,
  wunschLoeschen,
} from '../../store/store';

const icon = (v?: Interesse) => (v === undefined ? '·' : INTERESSE[v].icon);

/** „Franzi war 2018 dort“ – damit man sieht, was für den anderen neu wäre. */
function warSchonText(info: LandInfo | undefined): string {
  if (!info) return '';
  const teile: string[] = [];
  if (info.besucht.zusammen) teile.push('zusammen schon dort');
  else {
    if (info.besucht.franzi) teile.push('Franzi war schon dort');
    if (info.besucht.philipp) teile.push('Philipp war schon dort');
  }
  return teile.join(' · ');
}

function Bewertung({ wert, onWahl }: { wert?: Interesse; onWahl: (v: Interesse) => void }) {
  return (
    <div className="bewertung" role="group" aria-label="Wie gerne?">
      {INTERESSE.map((i) => (
        <button key={i.wert} className={wert === i.wert ? 'an' : ''} aria-pressed={wert === i.wert} onClick={() => onWahl(i.wert)}>
          <span>{i.icon}</span>
          {i.label}
        </button>
      ))}
    </div>
  );
}

export default function WuenschePage() {
  const daten = useDaten();
  const nav = useNavigate();
  const { ich = 'philipp' } = useEinstellungen();
  const du: Person = anderePerson(ich);
  const g = useMemo(() => gruppiere(daten.wuensche, ich), [daten.wuensche, ich]);
  const reisen = useMemo(() => sichtbareReisen(daten), [daten]);
  const infos = useMemo(() => laenderInfos(reisen.filter((r) => r.status === 'war')), [reisen]);
  const geplanteLaender = useMemo(
    () => new Set(reisen.filter((r) => r.status === 'geplant').flatMap((r) => r.stationen.map((s) => s.ort.land))),
    [reisen],
  );
  const [neu, setNeu] = useState(false);
  const [offen, setOffen] = useState<string | null>(null);
  const aktuell = daten.wuensche.find((w) => w.id === offen && !w.geloescht);

  const alsReise = (w: Wunsch) => {
    const r: Reise = {
      id: neueId(),
      geaendert: '',
      geaendertVon: ich,
      titel: w.ziel.name,
      status: 'geplant',
      personen: ['franzi', 'philipp'],
      stationen: [{ id: neueId(), ort: w.ziel, lieblingsorte: [] }],
      notiz: w.notiz,
      packliste: [],
      tagebuch: [],
    };
    reiseSpeichern(r);
    nav(`/reise/${r.id}/bearbeiten`);
  };

  const zeile = (w: Wunsch, rechts: React.ReactNode, zusatz?: string) => (
    <button key={w.id} className="wunsch" onClick={() => setOffen(w.id)}>
      <span className="wunsch-text">
        <b>{w.ziel.name}</b>
        <span className="muted small">
          {[w.ziel.lat !== undefined ? landName(w.ziel.land) : '', geplanteLaender.has(w.ziel.land) ? 'geplant ✓' : '', zusatz ?? warSchonText(infos.get(w.ziel.land))]
            .filter(Boolean)
            .join(' · ')}
        </span>
      </span>
      {rechts}
    </button>
  );

  const leer = !g.matches.length && !g.zuBewerten.length && !g.warten.length && !g.keinMatch.length;

  return (
    <Page
      title="Wünsche"
      aktion={
        <button onClick={() => setNeu(true)} aria-label="Wunsch hinzufügen">
          ＋ Neu
        </button>
      }
    >
      {leer ? (
        <Empty>
          Wohin wollt ihr mal? Jeder trägt Wünsche ein und bewertet die des anderen. Wollt ihr beide mindestens „gerne“, gibt es ein ❤️ Match.
        </Empty>
      ) : null}

      {g.zuBewerten.length ? (
        <>
          <Section title={`Neu von ${NAME[du]} – was meinst du?`} />
          {g.zuBewerten.map((w) => (
            <div key={w.id} className="wunsch-karte">
              <div className="wunsch-text">
                <b>{w.ziel.name}</b>
                <span className="muted small">
                  {[w.ziel.lat !== undefined ? landName(w.ziel.land) : '', warSchonText(infos.get(w.ziel.land))].filter(Boolean).join(' · ')}
                </span>
                {w.notiz ? <span className="small">„{w.notiz}“</span> : null}
              </div>
              <Bewertung onWahl={(v) => wunschBewerten(w.id, v)} />
            </div>
          ))}
          <p className="muted small fussnote">{NAME[du]}s Bewertung siehst du, sobald du selbst bewertet hast.</p>
        </>
      ) : null}

      {g.matches.length ? (
        <>
          <Section title={`❤️ Matches (${g.matches.length})`} />
          <div className="wuensche">
            {g.matches.map((w) =>
              zeile(
                w,
                <span className="wunsch-rechts match">
                  {icon(w.interesse.franzi)}
                  {icon(w.interesse.philipp)}
                </span>,
              ),
            )}
          </div>
        </>
      ) : null}

      {g.warten.length ? (
        <>
          <Section title={`Wartet auf ${NAME[du]}`} />
          <div className="wuensche">
            {g.warten.map((w) => zeile(w, <span className="wunsch-rechts">{icon(w.interesse[ich])}</span>))}
          </div>
        </>
      ) : null}

      {g.keinMatch.length ? (
        <>
          <Section title="Diesmal kein Match" />
          <div className="wuensche">
            {g.keinMatch.map((w) =>
              zeile(
                w,
                <span className="wunsch-rechts">
                  {icon(w.interesse.franzi)}
                  {icon(w.interesse.philipp)}
                </span>,
              ),
            )}
          </div>
        </>
      ) : null}

      <NeuerWunsch offen={neu} onClose={() => setNeu(false)} />

      <Sheet offen={!!aktuell} onClose={() => setOffen(null)} titel={aktuell?.ziel.name ?? ''}>
        {aktuell ? (
          <WunschDetail
            w={aktuell}
            ich={ich}
            onReise={() => {
              setOffen(null);
              alsReise(aktuell);
            }}
            onLoeschen={() => {
              if (bestaetige(`„${aktuell.ziel.name}“ von der Wunschliste nehmen?`)) {
                wunschLoeschen(aktuell.id);
                setOffen(null);
              }
            }}
          />
        ) : null}
      </Sheet>
    </Page>
  );
}

function WunschDetail({ w, ich, onReise, onLoeschen }: { w: Wunsch; ich: Person; onReise: () => void; onLoeschen: () => void }) {
  const du = anderePerson(ich);
  const [notiz, setNotiz] = useState(w.notiz ?? '');
  const deins = w.interesse[du];
  const meins = w.interesse[ich];
  return (
    <>
      <p className="muted" style={{ marginTop: 0 }}>
        {w.ziel.lat !== undefined ? `${landName(w.ziel.land)} · ` : ''}eingetragen von {w.von ? NAME[w.von] : '?'}
      </p>
      <div className="field">
        <span>Deine Meinung</span>
        <Bewertung wert={meins} onWahl={(v) => wunschBewerten(w.id, v)} />
      </div>
      <p>
        {NAME[du]}:{' '}
        {deins === undefined ? (
          <span className="muted">noch nicht bewertet</span>
        ) : meins === undefined ? (
          <span className="muted">schon bewertet – erst selbst bewerten</span>
        ) : (
          <b>
            {INTERESSE[deins].icon} {INTERESSE[deins].label}
          </b>
        )}
      </p>
      <TextArea label="Notiz (z. B. beste Reisezeit, Idee)" value={notiz} onChange={setNotiz} rows={2} />
      {notiz !== (w.notiz ?? '') ? (
        <Button kind="secondary" block onClick={() => wunschAendern(w.id, { notiz: notiz.trim() || undefined })}>
          Notiz speichern
        </Button>
      ) : null}
      {istMatch(w) ? (
        <a className="notizen-knopf" href={notizenMatchLink(w)} style={{ marginTop: 12 }}>
          <span>❤️ In Notizen planen</span>
          <span className="notizen-pfeil">›</span>
        </a>
      ) : null}
      <div className="btn-row" style={{ marginTop: 12 }}>
        <Button block onClick={onReise}>
          ✈️ Als Reise planen
        </Button>
      </div>
      <div className="btn-row" style={{ marginTop: 8 }}>
        <Button kind="danger" block onClick={onLoeschen}>
          Von der Liste nehmen
        </Button>
      </div>
    </>
  );
}

/** Ziel suchen (Land oder Ort) und gleich die eigene Bewertung abgeben. */
function NeuerWunsch({ offen, onClose }: { offen: boolean; onClose: () => void }) {
  const daten = useDaten();
  const [text, setText] = useState('');
  const [orte, setOrte] = useState<OrtRoh[]>([]);
  const [online, setOnline] = useState<OrtTreffer[]>([]);
  const [ziel, setZiel] = useState<Ort | null>(null);
  const [notiz, setNotiz] = useState('');

  useEffect(() => {
    if (offen) ladeOrte().then(setOrte);
    else {
      setText('');
      setZiel(null);
      setNotiz('');
    }
  }, [offen]);
  useEffect(() => {
    setOnline([]);
    if (text.trim().length < 3) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => setOnline(await sucheOnline(text, ctrl.signal, 5)), 450);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [text]);

  const laender = sucheLaender(text, 4).map((l) => ({ ort: { name: l.name, land: l.id } as Ort, zusatz: `Land · ${l.kontinent}` }));
  const offline = sucheOffline(orte, text, 5);
  const weitere = online.filter((o) => !offline.some((x) => x.ort.name === o.ort.name && x.ort.land === o.ort.land));
  const treffer = [...laender, ...offline, ...weitere];
  const doppelt = ziel ? gibtEsSchon(daten.wuensche, ziel) : undefined;

  return (
    <Sheet offen={offen} onClose={onClose} titel={ziel ? ziel.name : 'Wohin möchtest du?'}>
      {!ziel ? (
        <>
          <div className="field">
            <input type="search" autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Land oder Ort, z. B. Island, Kyoto" />
          </div>
          <div className="land-liste">
            {treffer.map((t, i) => (
              <button key={i} className="land-treffer" onClick={() => setZiel(t.ort)}>
                {t.ort.name}
                <span className="muted small" style={{ display: 'block' }}>
                  {t.zusatz}
                </span>
              </button>
            ))}
          </div>
        </>
      ) : doppelt ? (
        <>
          <p>Das steht schon auf der Liste.</p>
          <Button kind="secondary" block onClick={() => setZiel(null)}>
            Etwas anderes suchen
          </Button>
        </>
      ) : (
        <>
          <p className="muted" style={{ marginTop: 0 }}>
            {ziel.lat !== undefined ? landName(ziel.land) : 'Land'} · Wie gerne möchtest du dorthin?
          </p>
          <Bewertung
            onWahl={(v) => {
              const w = wunschAnlegen(ziel, v);
              if (notiz.trim()) wunschAendern(w.id, { notiz: notiz.trim() });
              onClose();
            }}
          />
          <TextArea label="Notiz (optional)" value={notiz} onChange={setNotiz} rows={2} />
        </>
      )}
    </Sheet>
  );
}
