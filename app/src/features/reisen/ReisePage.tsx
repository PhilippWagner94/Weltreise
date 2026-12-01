import { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { LandAuswahl } from '../../components/LandAuswahl';
import { bestaetige, Button, ChipAuswahl, Empty, Field, NumberField, Page, Section, TextArea, TextField } from '../../components/ui';
import { NAME, PERSONEN, type Ort, type Person, type Reise, type ReiseStatus, type Station } from '../../core/typen';
import { land as findeLand, landName } from '../../data/laender';
import { routenOrte } from '../../lib/route';
import { neueId, reiseLoeschen, reiseSpeichern, useDaten, useEinstellungen } from '../../store/store';
import { OrtWahlKarte } from '../karte/OrtWahlKarte';
import { OrtSuche } from './OrtSuche';
import { StationSheet, StationZeile } from './Stationen';

type ZeitArt = 'jahr' | 'zeitraum';

/** Länder in Reihenfolge ihres ersten Auftretens. */
function laenderAus(stationen: Station[]): string[] {
  return [...new Set(stationen.map((s) => s.ort.land))];
}

/** Formular zum Eintragen und Bearbeiten einer Reise inkl. Reiseverlauf. */
export default function ReisePage() {
  const { id = 'neu' } = useParams();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const daten = useDaten();
  const { ich } = useEinstellungen();
  const vorhanden = useMemo(() => daten.reisen.find((r) => r.id === id && !r.geloescht), [daten, id]);
  const neu = !vorhanden;

  const [titel, setTitel] = useState(vorhanden?.titel ?? '');
  const [status, setStatus] = useState<ReiseStatus>(vorhanden?.status ?? 'war');
  const [personen, setPersonen] = useState<Person[]>(vorhanden?.personen ?? ['franzi', 'philipp']);
  const [mitreisende, setMitreisende] = useState((vorhanden?.mitreisende ?? []).join(', '));
  const [zeitArt, setZeitArt] = useState<ZeitArt>(vorhanden?.von ? 'zeitraum' : 'jahr');
  const [jahr, setJahr] = useState<number | undefined>(vorhanden?.jahr ?? (neu ? new Date().getFullYear() : undefined));
  const [von, setVon] = useState(vorhanden?.von ?? '');
  const [bis, setBis] = useState(vorhanden?.bis ?? '');
  const [stationen, setStationen] = useState<Station[]>(() => {
    if (vorhanden) return vorhanden.stationen;
    const l = params.get('land');
    return l && findeLand(l) ? [{ id: neueId(), ort: { name: landName(l), land: l }, lieblingsorte: [] }] : [];
  });
  const [notiz, setNotiz] = useState(vorhanden?.notiz ?? '');
  const [fehler, setFehler] = useState('');
  const [suche, setSuche] = useState(false);
  const [aufKarte, setAufKarte] = useState(false);
  const [bearbeite, setBearbeite] = useState<string | null>(null);

  if (id !== 'neu' && !vorhanden) {
    return (
      <Page title="Reise" zurueck>
        <p>Diese Reise gibt es nicht (mehr).</p>
      </Page>
    );
  }

  const orte = routenOrte(stationen);
  const laender = laenderAus(stationen);

  const laenderAendern = (neueLaender: string[]) => {
    const weg = laender.filter((l) => !neueLaender.includes(l));
    const dazu = neueLaender.filter((l) => !laender.includes(l));
    const verlorene = stationen.filter((s) => weg.includes(s.ort.land) && s.ort.lat !== undefined);
    if (verlorene.length && !bestaetige(`Damit werden auch ${verlorene.map((s) => s.ort.name).join(', ')} aus dem Reiseverlauf entfernt.`)) return;
    setStationen([
      ...stationen.filter((s) => !weg.includes(s.ort.land)),
      ...dazu.map((l) => ({ id: neueId(), ort: { name: landName(l), land: l }, lieblingsorte: [] })),
    ]);
  };

  const ortHinzufuegen = (ort: Ort) => {
    const st: Station = { id: neueId(), ort, lieblingsorte: [], anreise: orte.length ? orte.at(-1)?.anreise : undefined };
    // ein reiner Länder-Eintrag für dieses Land wird durch den Ort überflüssig
    const ohneLand = stationen.filter((s) => !(s.ort.land === ort.land && s.ort.lat === undefined));
    const bisherOrte = routenOrte(ohneLand);
    const nurLaender = ohneLand.filter((s) => s.ort.lat === undefined);
    setStationen([...bisherOrte, st, ...nurLaender]);
    setSuche(false);
    setAufKarte(false);
  };

  const verschieben = (sid: string, richtung: -1 | 1) => {
    const liste = [...orte];
    const i = liste.findIndex((s) => s.id === sid);
    const j = i + richtung;
    if (j < 0 || j >= liste.length) return;
    [liste[i], liste[j]] = [liste[j], liste[i]];
    setStationen([...liste, ...stationen.filter((s) => s.ort.lat === undefined)]);
  };

  const stationAendern = (neu: Station) => setStationen(stationen.map((s) => (s.id === neu.id ? neu : s)));

  const stationEntfernen = (sid: string) => {
    const s = stationen.find((x) => x.id === sid)!;
    const rest = stationen.filter((x) => x.id !== sid);
    // Land bleibt als Eintrag erhalten, wenn es sonst ganz verschwinden würde
    const landBleibt = rest.some((x) => x.ort.land === s.ort.land);
    setStationen(landBleibt ? rest : [...rest, { id: neueId(), ort: { name: landName(s.ort.land), land: s.ort.land }, lieblingsorte: [] }]);
    setBearbeite(null);
  };

  const personUmschalten = (p: Person) =>
    setPersonen((alt) => (alt.includes(p) ? alt.filter((x) => x !== p) : PERSONEN.filter((x) => x === p || alt.includes(x))));

  const speichern = () => {
    if (!laender.length) return setFehler('Bitte mindestens ein Land oder einen Ort angeben.');
    if (!personen.length) return setFehler('Bitte auswählen, wer dabei war.');
    if (zeitArt === 'zeitraum' && von && bis && bis < von) return setFehler('Das Ende liegt vor dem Anfang.');
    const r: Reise = {
      ...(vorhanden ?? { packliste: [], tagebuch: [] }),
      id: vorhanden?.id ?? neueId(),
      geaendert: '',
      geaendertVon: ich ?? 'philipp',
      titel: titel.trim() || laender.map(landName).join(', '),
      status,
      personen,
      mitreisende: mitreisende
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      jahr: zeitArt === 'jahr' ? jahr : undefined,
      von: zeitArt === 'zeitraum' ? von || undefined : undefined,
      bis: zeitArt === 'zeitraum' ? bis || undefined : undefined,
      stationen: [...routenOrte(stationen), ...stationen.filter((s) => s.ort.lat === undefined)],
      notiz: notiz.trim() || undefined,
    };
    if (!r.mitreisende?.length) delete r.mitreisende;
    reiseSpeichern(r);
    if (neu) nav(`/reise/${r.id}`, { replace: true });
    else nav(-1);
  };

  const aktuell = stationen.find((s) => s.id === bearbeite);

  if (aufKarte) {
    const letzter = orte.at(-1);
    const startLand = laender[0] ? findeLand(laender[0]) : undefined;
    return (
      <OrtWahlKarte
        start={letzter ? [letzter.ort.lng!, letzter.ort.lat!] : startLand ? [startLand.lng, startLand.lat] : undefined}
        onFertig={ortHinzufuegen}
        onAbbrechen={() => setAufKarte(false)}
      />
    );
  }

  return (
    <Page title={neu ? 'Reise eintragen' : 'Reise bearbeiten'} zurueck>
      <ChipAuswahl<ReiseStatus>
        wert={status}
        onChange={setStatus}
        optionen={[
          { value: 'war', label: 'Waren wir' },
          { value: 'geplant', label: 'Geplant' },
        ]}
      />
      <Section title="Wohin" />
      <LandAuswahl werte={laender} onChange={laenderAendern} />
      <TextField label="Titel (optional)" value={titel} onChange={setTitel} placeholder={laender.map(landName).join(', ') || 'z. B. Roadtrip Westküste'} />

      <Section
        title="Reiseverlauf"
        aktion={
          <button className="link" onClick={() => setSuche(true)}>
            ＋ Ort
          </button>
        }
      />
      {orte.length ? (
        <div className="stationen">
          {orte.map((s, i) => (
            <StationZeile
              key={s.id}
              station={s}
              nr={i + 1}
              erste={i === 0}
              letzte={i === orte.length - 1}
              onHoch={() => verschieben(s.id, -1)}
              onRunter={() => verschieben(s.id, 1)}
              onTipp={() => setBearbeite(s.id)}
            />
          ))}
        </div>
      ) : (
        <Empty>Optional: Orte in Reihenfolge hinzufügen, dann gibt es eine Routenkarte. Das Land ergibt sich automatisch.</Empty>
      )}
      <Button kind="secondary" block onClick={() => setSuche(true)}>
        ＋ Ort hinzufügen
      </Button>

      <Section title="Wer" />
      <div className="chips">
        {PERSONEN.map((p) => (
          <button key={p} className={`chip-btn ${personen.includes(p) ? 'on' : ''}`} onClick={() => personUmschalten(p)}>
            {NAME[p]}
          </button>
        ))}
      </div>
      <TextField label="Weitere Mitreisende (mit Komma getrennt)" value={mitreisende} onChange={setMitreisende} />

      <Section title="Wann" />
      <ChipAuswahl<ZeitArt>
        wert={zeitArt}
        onChange={setZeitArt}
        optionen={[
          { value: 'jahr', label: 'Nur Jahr' },
          { value: 'zeitraum', label: 'Genauer Zeitraum' },
        ]}
      />
      {zeitArt === 'jahr' ? (
        <NumberField label="Jahr" value={jahr} onChange={setJahr} />
      ) : (
        <div className="grid2">
          <TextField label="Von" type="date" value={von} onChange={setVon} />
          <TextField label="Bis" type="date" value={bis} onChange={setBis} />
        </div>
      )}

      <Section title="Notiz" />
      <TextArea label="" value={notiz} onChange={setNotiz} rows={3} />

      {vorhanden?.plan ? (
        <Field label="Reiseplan">
          <span className="muted">Für diese Reise ist ein Ablaufplan mit {vorhanden.plan.tage.length} Tagen hinterlegt.</span>
        </Field>
      ) : null}

      {fehler ? <p className="err">{fehler}</p> : null}
      <div className="btn-row" style={{ marginTop: 16 }}>
        <Button block onClick={speichern}>
          Speichern
        </Button>
      </div>
      {!neu ? (
        <div className="btn-row" style={{ marginTop: 10 }}>
          <Button
            kind="danger"
            block
            onClick={() => {
              if (bestaetige(`„${vorhanden!.titel}“ wirklich löschen? Das gilt auch auf dem anderen Handy.`)) {
                reiseLoeschen(vorhanden!.id);
                nav('/reisen', { replace: true });
              }
            }}
          >
            Löschen
          </Button>
        </div>
      ) : null}

      <OrtSuche
        offen={suche}
        onClose={() => setSuche(false)}
        onWahl={ortHinzufuegen}
        onKarte={() => {
          setSuche(false);
          setAufKarte(true);
        }}
      />
      <StationSheet
        station={aktuell}
        nr={aktuell ? orte.findIndex((s) => s.id === aktuell.id) + 1 : 0}
        onClose={() => setBearbeite(null)}
        onAendern={stationAendern}
        onEntfernen={stationEntfernen}
      />
    </Page>
  );
}
