import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { bestaetige, Button, Empty, Page, Sheet, TextArea, TextField } from '../../components/ui';
import { NAME, type TagebuchEintrag } from '../../core/typen';
import { tagLabel } from '../../lib/reiseplan';
import { tagebuchLoeschen, tagebuchNachTag, tagebuchSetzen } from '../../lib/unterwegs';
import { neueId, reiseAendern, useDaten, useEinstellungen } from '../../store/store';
import { vorschlagDatum } from './AusgabenPage';

/** Reisetagebuch: kurze Einträge pro Tag, jeder schreibt auf seinem Handy. */
export default function TagebuchPage() {
  const { id } = useParams();
  const daten = useDaten();
  const { ich = 'philipp' } = useEinstellungen();
  const reise = useMemo(() => daten.reisen.find((r) => r.id === id && !r.geloescht), [daten, id]);
  const [bearbeite, setBearbeite] = useState<TagebuchEintrag | null>(null);

  if (!reise) {
    return (
      <Page title="Tagebuch" zurueck>
        <p>Diese Reise gibt es nicht (mehr).</p>
      </Page>
    );
  }
  const tage = tagebuchNachTag(reise);
  const stationAm = (datum: string) => reise.stationen.find((s) => s.von && datum >= s.von && datum <= (s.bis ?? s.von));
  const neu = (): TagebuchEintrag => {
    const datum = vorschlagDatum(reise);
    return { id: neueId(), datum, von: ich, text: '', stationId: stationAm(datum)?.id };
  };
  const vorhanden = bearbeite ? (reise.tagebuch ?? []).some((e) => e.id === bearbeite.id) : false;

  return (
    <Page title={`Tagebuch · ${reise.titel}`} zurueck aktion={<button onClick={() => setBearbeite(neu())}>＋ Neu</button>}>
      {tage.length ? (
        tage.map((t) => {
          const st = stationAm(t.datum);
          return (
            <div key={t.datum} className="tagebuch-tag">
              <h3 className="unter">
                {tagLabel(t.datum)} {t.datum.slice(0, 4)}
                {st ? <span className="muted"> · {st.ort.name}</span> : null}
              </h3>
              {t.eintraege.map((e) => (
                <button key={e.id} className={`tagebuch-eintrag ${e.von}`} onClick={() => setBearbeite(e)}>
                  <span className="muted small">{NAME[e.von]}</span>
                  <span style={{ whiteSpace: 'pre-wrap' }}>{e.text}</span>
                </button>
              ))}
            </div>
          );
        })
      ) : (
        <Empty>Noch keine Einträge. Was war heute schön, lustig oder chaotisch? Ein paar Sätze reichen.</Empty>
      )}

      <Sheet offen={!!bearbeite} onClose={() => setBearbeite(null)} titel={vorhanden ? 'Eintrag' : 'Neuer Eintrag'}>
        {bearbeite ? (
          <EintragForm
            key={bearbeite.id}
            start={bearbeite}
            vorhanden={vorhanden}
            onSpeichern={(e) => {
              reiseAendern(reise.id, (r) => tagebuchSetzen(r, { ...e, stationId: stationAm(e.datum)?.id }));
              setBearbeite(null);
            }}
            onLoeschen={() => {
              if (bestaetige('Diesen Eintrag löschen?')) {
                reiseAendern(reise.id, (r) => tagebuchLoeschen(r, bearbeite.id));
                setBearbeite(null);
              }
            }}
          />
        ) : null}
      </Sheet>
    </Page>
  );
}

function EintragForm({
  start,
  vorhanden,
  onSpeichern,
  onLoeschen,
}: {
  start: TagebuchEintrag;
  vorhanden: boolean;
  onSpeichern: (e: TagebuchEintrag) => void;
  onLoeschen: () => void;
}) {
  const [datum, setDatum] = useState(start.datum);
  const [text, setText] = useState(start.text);
  return (
    <>
      <TextField label="Tag" type="date" value={datum} onChange={setDatum} />
      <TextArea label={`Text · ${NAME[start.von]}`} value={text} onChange={setText} rows={6} />
      <div className="btn-row" style={{ marginTop: 12 }}>
        <Button block disabled={!text.trim() || !datum} onClick={() => onSpeichern({ ...start, datum, text: text.trim() })}>
          Speichern
        </Button>
      </div>
      {vorhanden ? (
        <div className="btn-row" style={{ marginTop: 8 }}>
          <Button kind="danger" block onClick={onLoeschen}>
            Löschen
          </Button>
        </div>
      ) : null}
    </>
  );
}
