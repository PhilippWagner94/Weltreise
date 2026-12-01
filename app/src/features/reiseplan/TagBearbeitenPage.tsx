import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, ChipAuswahl, Page, Section, TextArea, TextField } from '../../components/ui';
import type { BuchungStatus, PlanTag, Programmpunkt } from '../../core/typen';
import { tagLabel, zeitfensterZusatz } from '../../lib/reiseplan';
import { neueId, reiseAendern, useDaten } from '../../store/store';

type Status = BuchungStatus | 'ohne';

/** Einen Tag des Plans in der App ändern: Zeiten, Ablauf, Buchung, Texte. */
export default function TagBearbeitenPage() {
  const { id, tagId } = useParams();
  const nav = useNavigate();
  const daten = useDaten();
  const reise = useMemo(() => daten.reisen.find((r) => r.id === id && !r.geloescht), [daten, id]);
  const t = reise?.plan?.tage.find((x) => x.id === tagId);

  const [titel, setTitel] = useState(t?.titel ?? '');
  const [kurz, setKurz] = useState(t?.kurz ?? '');
  const [von, setVon] = useState(t?.zeitfenster?.von ?? '');
  const [bis, setBis] = useState(t?.zeitfenster?.bis ?? '');
  const [zusatz, setZusatz] = useState(t ? zeitfensterZusatz(t) : '');
  const [status, setStatus] = useState<Status>(t?.buchung?.status ?? 'ohne');
  const [anbieter, setAnbieter] = useState(t?.buchung?.anbieter ?? '');
  const [hinweis, setHinweis] = useState(t?.buchung?.hinweis ?? '');
  const [beschreibung, setBeschreibung] = useState(t?.beschreibung ?? '');
  const [ablauf, setAblauf] = useState<Programmpunkt[]>(t?.ablauf ?? []);

  if (!reise || !t) {
    return (
      <Page title="Tag bearbeiten" zurueck>
        <p>Diesen Tag gibt es im Plan nicht (mehr).</p>
      </Page>
    );
  }

  const punkt = (i: number, teil: Partial<Programmpunkt>) => setAblauf(ablauf.map((p, j) => (j === i ? { ...p, ...teil } : p)));
  const schiebe = (i: number, d: -1 | 1) => {
    const l = [...ablauf];
    [l[i], l[i + d]] = [l[i + d], l[i]];
    setAblauf(l);
  };

  const speichern = () => {
    const leer = (s: string) => s.trim() || undefined;
    const neu: PlanTag = {
      ...t,
      titel: leer(titel),
      kurz: leer(kurz),
      beschreibung: leer(beschreibung),
      zeitfenster: von || bis || zusatz.trim() ? { von: leer(von), bis: leer(bis), text: leer(zusatz) } : undefined,
      buchung:
        status === 'ohne'
          ? undefined
          : { ...(t.buchung ?? {}), status, anbieter: leer(anbieter), hinweis: leer(hinweis) },
      ablauf: ablauf
        .filter((p) => p.text.trim())
        .map((p) => ({ ...p, text: p.text.trim(), von: p.von || undefined, bis: p.bis || undefined }))
        // nach Uhrzeit sortieren; Punkte ohne Zeit bleiben an ihrer Stelle relativ zueinander
        .sort((a, b) => (a.von && b.von ? a.von.localeCompare(b.von) : 0)),
    };
    reiseAendern(reise.id, (r) => ({ ...r, plan: { ...r.plan!, tage: r.plan!.tage.map((x) => (x.id === t.id ? neu : x)) } }));
    nav(-1);
  };

  return (
    <Page title={`${tagLabel(t.datum)} bearbeiten`} zurueck>
      <TextField label="Titel" value={titel} onChange={setTitel} />
      <TextField label="Kurzbeschreibung" value={kurz} onChange={setKurz} />

      <Section title="Liegezeit / Zeitfenster" />
      <div className="grid2">
        <TextField label="Von" type="time" value={von} onChange={setVon} />
        <TextField label="Bis" type="time" value={bis} onChange={setBis} />
      </div>
      <TextField label="Zusatz (z. B. Tender, Valentinstag)" value={zusatz} onChange={setZusatz} />

      <Section title="Grober Ablauf" />
      <div className="ablauf-edit">
        {ablauf.map((p, i) => (
          <div key={p.id} className="ablauf-edit-zeile">
            <div className="ablauf-edit-zeiten">
              <input type="time" aria-label="von" value={p.von ?? ''} onChange={(e) => punkt(i, { von: e.target.value })} />
              <span>–</span>
              <input type="time" aria-label="bis" value={p.bis ?? ''} onChange={(e) => punkt(i, { bis: e.target.value })} />
              <label className="ca">
                <input type="checkbox" checked={!!p.ca} onChange={(e) => punkt(i, { ca: e.target.checked || undefined })} /> ca.
              </label>
            </div>
            <input className="ablauf-edit-text" aria-label="Programmpunkt" value={p.text} onChange={(e) => punkt(i, { text: e.target.value })} placeholder="Was passiert?" />
            <div className="ablauf-edit-knoepfe">
              <button
                className={`chip-btn ${p.nurZuZweit ? 'on' : ''}`}
                onClick={() => punkt(i, { nurZuZweit: p.nurZuZweit ? undefined : true })}
                aria-pressed={!!p.nurZuZweit}
              >
                ❤️ zu zweit
              </button>
              <span style={{ flex: 1 }} />
              <button aria-label="nach oben" disabled={i === 0} onClick={() => schiebe(i, -1)}>
                ▲
              </button>
              <button aria-label="nach unten" disabled={i === ablauf.length - 1} onClick={() => schiebe(i, 1)}>
                ▼
              </button>
              <button aria-label="Punkt entfernen" onClick={() => setAblauf(ablauf.filter((_, j) => j !== i))}>
                ✕
              </button>
            </div>
          </div>
        ))}
      </div>
      <Button kind="secondary" block onClick={() => setAblauf([...ablauf, { id: neueId(), text: '' }])}>
        ＋ Programmpunkt
      </Button>

      <Section title="Buchung" />
      <ChipAuswahl<Status>
        wert={status}
        onChange={setStatus}
        optionen={[
          { value: 'gebucht', label: 'Gebucht' },
          { value: 'angefragt', label: 'Angefragt' },
          { value: 'offen', label: 'Offen' },
          { value: 'keine', label: 'Keine nötig' },
          { value: 'ohne', label: '–' },
        ]}
      />
      {status !== 'ohne' ? (
        <>
          <TextField label="Anbieter" value={anbieter} onChange={setAnbieter} />
          <TextField label="Hinweis" value={hinweis} onChange={setHinweis} />
        </>
      ) : null}

      <Section title="Beschreibung" />
      <TextArea label="" value={beschreibung} onChange={setBeschreibung} rows={6} />

      <p className="muted small">
        Hinweis: Wird später eine neue Fassung des Plans aus Claude eingelesen, ersetzt sie die Texte und den Ablauf dieses Tages.
        Eigene Checklisten-Punkte und Häkchen bleiben erhalten.
      </p>
      <div className="btn-row" style={{ marginTop: 12 }}>
        <Button block onClick={speichern}>
          Speichern
        </Button>
      </div>
    </Page>
  );
}
