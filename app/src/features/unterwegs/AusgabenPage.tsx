import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Anteil } from '../../components/Diagramme';
import { bestaetige, Button, ChipAuswahl, Empty, NumberField, Page, Section, Sheet, TextField } from '../../components/ui';
import { NAME, PERSONEN, type Ausgabe, type AusgabeKategorie, type Person, type Reise } from '../../core/typen';
import { isoTag, tagLabel } from '../../lib/reiseplan';
import { AUSGABE_KATEGORIEN, ausgabeLoeschen, ausgabenUebersicht, ausgabeSetzen, budgetSetzen, kategorieIcon } from '../../lib/unterwegs';
import { neueId, reiseAendern, useDaten, useEinstellungen } from '../../store/store';
import { betragText, euro } from '../reiseplan/anzeige';

/** Vorschlag fürs Datum: heute, wenn die Reise gerade läuft, sonst der erste Reisetag. */
export function vorschlagDatum(r: Reise): string {
  const heute = isoTag(new Date());
  if (r.von && r.bis && heute >= r.von && heute <= r.bis) return heute;
  return r.von ?? heute;
}

export default function AusgabenPage() {
  const { id } = useParams();
  const daten = useDaten();
  const reise = useMemo(() => daten.reisen.find((r) => r.id === id && !r.geloescht), [daten, id]);
  const [bearbeite, setBearbeite] = useState<Ausgabe | null>(null);
  const [budgetOffen, setBudgetOffen] = useState(false);

  if (!reise) {
    return (
      <Page title="Ausgaben" zurueck>
        <p>Diese Reise gibt es nicht (mehr).</p>
      </Page>
    );
  }
  const u = ausgabenUebersicht(reise);
  const waehrungen = ['EUR', ...Object.keys(reise.plan?.waehrung?.kurse ?? {})];
  const neu = (): Ausgabe => ({ id: neueId(), text: '', betrag: { wert: 0, waehrung: waehrungen[1] ?? 'EUR' }, datum: vorschlagDatum(reise) });
  const ohneKursText = Object.entries(u.ohneKurs)
    .map(([w, v]) => `${v.toLocaleString('de-DE')} ${w}`)
    .join(' + ');

  // nach Tag gruppieren
  const tage = new Map<string, Ausgabe[]>();
  for (const a of u.ausgaben) tage.set(a.datum ?? '', [...(tage.get(a.datum ?? '') ?? []), a]);

  return (
    <Page title={`Ausgaben · ${reise.titel}`} zurueck aktion={<button onClick={() => setBearbeite(neu())}>＋ Neu</button>}>
      <div className="kosten-summe">
        <div>
          <span className="muted small">Ausgegeben</span>
          <b>{euro(u.summe)}</b>
          {ohneKursText ? <span className="muted small">+ {ohneKursText}</span> : null}
        </div>
        <div onClick={() => setBudgetOffen(true)} role="button" tabIndex={0} style={{ cursor: 'pointer' }}>
          <span className="muted small">Budget ✎</span>
          <b>{u.budget ? euro(u.budget) : '–'}</b>
          {u.budget ? <span className="muted small">{u.summe <= u.budget ? `noch ${euro(u.budget - u.summe)}` : `${euro(u.summe - u.budget)} drüber`}</span> : null}
        </div>
      </div>
      {u.budget ? <Anteil wert={u.summe} max={u.budget} farbe={u.summe > u.budget ? '#c92a2a' : 'var(--primary)'} /> : null}

      {u.summe > 0 ? (
        <>
          <Section title="Nach Kategorie" />
          <div className="kontinente">
            {u.proKategorie.map((k) => {
              const info = AUSGABE_KATEGORIEN.find((x) => x.id === k.id)!;
              return (
                <div key={k.id}>
                  <div className="kontinent-kopf">
                    <span>
                      {info.icon} {info.label}
                    </span>
                    <span className="muted small">{euro(k.summe)}</span>
                  </div>
                  <Anteil wert={k.summe} max={u.summe} farbe="var(--primary)" />
                </div>
              );
            })}
          </div>
          {u.proPerson.franzi + u.proPerson.philipp > 0 ? (
            <p className="small" style={{ marginTop: 12 }}>
              Bezahlt: Franzi {euro(u.proPerson.franzi)} · Philipp {euro(u.proPerson.philipp)}
              {u.ausgleich ? (
                <>
                  <br />
                  <b>
                    Ausgleich bei halbe-halbe: {NAME[u.ausgleich.von]} → {NAME[u.ausgleich.an]} {euro(u.ausgleich.betrag)}
                  </b>
                </>
              ) : null}
            </p>
          ) : null}
        </>
      ) : null}

      <Section title="Alle Ausgaben" />
      {u.ausgaben.length ? (
        [...tage].map(([datum, liste]) => (
          <div key={datum}>
            <h3 className="unter">{datum ? tagLabel(datum) : 'ohne Datum'}</h3>
            <div className="wuensche">
              {liste.map((a) => (
                <button key={a.id} className="wunsch" onClick={() => setBearbeite(a)}>
                  <span className="ausgabe-icon">{kategorieIcon(a.kategorie)}</span>
                  <span className="wunsch-text">
                    <b>{a.text || 'Ausgabe'}</b>
                    {a.von ? <span className="muted small">bezahlt von {NAME[a.von]}</span> : null}
                  </span>
                  <b>{betragText(a.betrag)}</b>
                </button>
              ))}
            </div>
          </div>
        ))
      ) : (
        <Empty>Noch keine Ausgaben. Mit „＋ Neu“ erfasst ihr sie unterwegs, jeder auf seinem Handy.</Empty>
      )}

      <AusgabeSheet
        ausgabe={bearbeite}
        waehrungen={waehrungen}
        onClose={() => setBearbeite(null)}
        onSpeichern={(a) => {
          reiseAendern(reise.id, (r) => ausgabeSetzen(r, a));
          setBearbeite(null);
        }}
        onLoeschen={(aid) => {
          if (bestaetige('Diese Ausgabe löschen?')) {
            reiseAendern(reise.id, (r) => ausgabeLoeschen(r, aid));
            setBearbeite(null);
          }
        }}
        neu={!!bearbeite && !u.ausgaben.some((a) => a.id === bearbeite.id)}
      />
      <BudgetSheet
        offen={budgetOffen}
        wert={u.budget}
        onClose={() => setBudgetOffen(false)}
        onSpeichern={(v) => {
          reiseAendern(reise.id, (r) => budgetSetzen(r, v));
          setBudgetOffen(false);
        }}
      />
    </Page>
  );
}

function AusgabeSheet({
  ausgabe,
  waehrungen,
  neu,
  onClose,
  onSpeichern,
  onLoeschen,
}: {
  ausgabe: Ausgabe | null;
  waehrungen: string[];
  neu: boolean;
  onClose: () => void;
  onSpeichern: (a: Ausgabe) => void;
  onLoeschen: (id: string) => void;
}) {
  const { ich } = useEinstellungen();
  return (
    <Sheet offen={!!ausgabe} onClose={onClose} titel={neu ? 'Neue Ausgabe' : 'Ausgabe'}>
      {ausgabe ? <AusgabeForm key={ausgabe.id} start={{ ...ausgabe, von: ausgabe.von ?? (neu ? ich : undefined) }} waehrungen={waehrungen} neu={neu} onSpeichern={onSpeichern} onLoeschen={onLoeschen} /> : null}
    </Sheet>
  );
}

function AusgabeForm({
  start,
  waehrungen,
  neu,
  onSpeichern,
  onLoeschen,
}: {
  start: Ausgabe;
  waehrungen: string[];
  neu: boolean;
  onSpeichern: (a: Ausgabe) => void;
  onLoeschen: (id: string) => void;
}) {
  const [wert, setWert] = useState<number | undefined>(start.betrag.wert || undefined);
  const [waehrung, setWaehrung] = useState(start.betrag.waehrung);
  const [andere, setAndere] = useState(waehrungen.includes(start.betrag.waehrung) ? '' : start.betrag.waehrung);
  const [text, setText] = useState(start.text);
  const [kategorie, setKategorie] = useState<AusgabeKategorie | undefined>(start.kategorie);
  const [von, setVon] = useState<Person | 'keiner'>(start.von ?? 'keiner');
  const [datum, setDatum] = useState(start.datum ?? '');
  const [fehler, setFehler] = useState('');
  const w = andere.trim().toUpperCase() || waehrung;

  return (
    <>
      <div className="grid2">
        <NumberField label="Betrag" value={wert} onChange={setWert} />
        <TextField label="Datum" type="date" value={datum} onChange={setDatum} />
      </div>
      <div className="field">
        <span>Währung</span>
        <div className="chips">
          {waehrungen.map((x) => (
            <button
              key={x}
              className={`chip-btn ${!andere && waehrung === x ? 'on' : ''}`}
              onClick={() => {
                setWaehrung(x);
                setAndere('');
              }}
            >
              {x}
            </button>
          ))}
          <input className="waehrung-andere" value={andere} onChange={(e) => setAndere(e.target.value.slice(0, 3))} placeholder="andere" aria-label="andere Währung" />
        </div>
      </div>
      <TextField label="Wofür?" value={text} onChange={setText} placeholder="z. B. Taxi zum Strand" />
      <div className="field">
        <span>Kategorie</span>
        <div className="chips">
          {AUSGABE_KATEGORIEN.map((k) => (
            <button key={k.id} className={`chip-btn ${kategorie === k.id ? 'on' : ''}`} onClick={() => setKategorie(kategorie === k.id ? undefined : k.id)}>
              {k.icon} {k.label}
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <span>Bezahlt von</span>
        <ChipAuswahl<Person | 'keiner'>
          wert={von}
          onChange={setVon}
          optionen={[...PERSONEN.map((p) => ({ value: p, label: NAME[p] })), { value: 'keiner' as const, label: 'gemeinsam / egal' }]}
        />
      </div>
      {fehler ? <p className="err">{fehler}</p> : null}
      <div className="btn-row" style={{ marginTop: 12 }}>
        <Button
          block
          onClick={() => {
            if (!wert || wert <= 0) return setFehler('Bitte einen Betrag eingeben.');
            if (!/^[A-Z]{3}$/.test(w)) return setFehler('Währung bitte als Kürzel mit drei Buchstaben, z. B. JMD.');
            onSpeichern({
              ...start,
              text: text.trim(),
              betrag: { wert, waehrung: w },
              kategorie,
              von: von === 'keiner' ? undefined : von,
              datum: datum || undefined,
            });
          }}
        >
          Speichern
        </Button>
      </div>
      {!neu ? (
        <div className="btn-row" style={{ marginTop: 8 }}>
          <Button kind="danger" block onClick={() => onLoeschen(start.id)}>
            Löschen
          </Button>
        </div>
      ) : null}
    </>
  );
}

function BudgetSheet({ offen, wert, onClose, onSpeichern }: { offen: boolean; wert?: number; onClose: () => void; onSpeichern: (v?: number) => void }) {
  const [v, setV] = useState<number | undefined>(wert);
  return (
    <Sheet offen={offen} onClose={onClose} titel="Budget">
      <NumberField label="Geplantes Budget gesamt (€)" value={v} onChange={setV} />
      <div className="btn-row" style={{ marginTop: 12 }}>
        <Button block onClick={() => onSpeichern(v && v > 0 ? v : undefined)}>
          Speichern
        </Button>
      </div>
    </Sheet>
  );
}
