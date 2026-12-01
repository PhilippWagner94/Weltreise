import { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { LandAuswahl } from '../../components/LandAuswahl';
import { bestaetige, Button, ChipAuswahl, Field, NumberField, Page, Section, TextArea, TextField } from '../../components/ui';
import { NAME, PERSONEN, type Person, type Reise, type ReiseStatus, type Station } from '../../core/typen';
import { land as findeLand, landName } from '../../data/laender';
import { reiseLaender } from '../../lib/kategorien';
import { neueId, reiseLoeschen, reiseSpeichern, useDaten, useEinstellungen } from '../../store/store';

type ZeitArt = 'jahr' | 'zeitraum';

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
  const [laender, setLaender] = useState<string[]>(() => {
    if (vorhanden) return reiseLaender(vorhanden);
    const l = params.get('land');
    return l && findeLand(l) ? [l] : [];
  });
  const [notiz, setNotiz] = useState(vorhanden?.notiz ?? '');
  const [fehler, setFehler] = useState('');

  if (id !== 'neu' && !vorhanden) {
    return (
      <Page title="Reise" zurueck>
        <p>Diese Reise gibt es nicht (mehr).</p>
      </Page>
    );
  }

  const personUmschalten = (p: Person) =>
    setPersonen((alt) => (alt.includes(p) ? alt.filter((x) => x !== p) : PERSONEN.filter((x) => x === p || alt.includes(x))));

  const speichern = () => {
    if (!laender.length) return setFehler('Bitte mindestens ein Land auswählen.');
    if (!personen.length) return setFehler('Bitte auswählen, wer dabei war.');
    if (zeitArt === 'zeitraum' && von && bis && bis < von) return setFehler('Das Ende liegt vor dem Anfang.');

    // Vorhandene Stationen (evtl. mit Orten und Koordinaten) behalten, neue Länder als einfache Station ergänzen
    const alte = vorhanden?.stationen ?? [];
    const stationen: Station[] = [
      ...alte.filter((s) => laender.includes(s.ort.land)),
      ...laender
        .filter((l) => !alte.some((s) => s.ort.land === l))
        .map((l) => ({ id: neueId(), ort: { name: landName(l), land: l }, lieblingsorte: [] })),
    ];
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
      stationen,
      notiz: notiz.trim() || undefined,
    };
    if (!r.mitreisende?.length) delete r.mitreisende;
    reiseSpeichern(r);
    nav(-1);
  };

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
      <LandAuswahl werte={laender} onChange={setLaender} />
      <TextField label="Titel (optional)" value={titel} onChange={setTitel} placeholder={laender.map(landName).join(', ') || 'z. B. Roadtrip Westküste'} />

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
                nav(-1);
              }
            }}
          >
            Löschen
          </Button>
        </div>
      ) : null}
    </Page>
  );
}
