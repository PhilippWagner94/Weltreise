import { useEffect, useState } from 'react';
import { Button, Sheet, TextArea, TextField } from '../../components/ui';
import type { Station, Verkehrsmittel } from '../../core/typen';
import { landName } from '../../data/laender';
import { VERKEHRSMITTEL, vmIcon } from '../../lib/route';

function kurzDatum(d?: string) {
  return d ? new Date(d + 'T12:00:00').toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }) : '';
}

export function stationZeit(s: Station): string {
  if (s.von && s.bis && s.bis !== s.von) return `${kurzDatum(s.von)} – ${kurzDatum(s.bis)}`;
  return kurzDatum(s.von);
}

/** Eine Zeile im Reiseverlauf (Formular). */
export function StationZeile({
  station: s,
  nr,
  erste,
  letzte,
  onHoch,
  onRunter,
  onTipp,
}: {
  station: Station;
  nr: number;
  erste: boolean;
  letzte: boolean;
  onHoch: () => void;
  onRunter: () => void;
  onTipp: () => void;
}) {
  return (
    <div className="station">
      {!erste ? <div className="station-anreise">{s.anreise ? vmIcon(s.anreise) : '·'}</div> : null}
      <div className="station-zeile">
        <span className="station-nr">{nr}</span>
        <button className="station-text" onClick={onTipp}>
          <b>{s.ort.name}</b>
          <span className="muted small">{[landName(s.ort.land), stationZeit(s)].filter(Boolean).join(' · ')}</span>
        </button>
        <div className="station-pfeile">
          <button aria-label="nach oben" disabled={erste} onClick={onHoch}>
            ▲
          </button>
          <button aria-label="nach unten" disabled={letzte} onClick={onRunter}>
            ▼
          </button>
        </div>
      </div>
    </div>
  );
}

/** Details einer Station: Name, Anreise, Daten, Notiz. */
export function StationSheet({
  station,
  nr,
  onClose,
  onAendern,
  onEntfernen,
}: {
  station?: Station;
  nr: number;
  onClose: () => void;
  onAendern: (s: Station) => void;
  onEntfernen: (id: string) => void;
}) {
  const [s, setS] = useState<Station | undefined>(station);
  useEffect(() => setS(station), [station]);
  if (!s) return null;
  const setze = (teil: Partial<Station>) => setS({ ...s, ...teil });
  const setzeOrt = (name: string) => setS({ ...s, ort: { ...s.ort, name } });

  return (
    <Sheet offen={!!station} onClose={onClose} titel={`${nr}. ${s.ort.name}`}>
      <TextField label={`Name · ${landName(s.ort.land)}`} value={s.ort.name} onChange={setzeOrt} />
      {nr > 1 ? (
        <div className="field">
          <span>Anreise hierher</span>
          <div className="chips">
            {VERKEHRSMITTEL.map((v) => (
              <button
                key={v.id}
                className={`chip-btn ${s.anreise === v.id ? 'on' : ''}`}
                onClick={() => setze({ anreise: s.anreise === v.id ? undefined : (v.id as Verkehrsmittel) })}
              >
                {v.icon} {v.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      <div className="grid2">
        <TextField label="Ankunft" type="date" value={s.von ?? ''} onChange={(v) => setze({ von: v || undefined })} />
        <TextField label="Abreise" type="date" value={s.bis ?? ''} onChange={(v) => setze({ bis: v || undefined })} />
      </div>
      <TextArea label="Notiz" value={s.notiz ?? ''} onChange={(v) => setze({ notiz: v || undefined })} rows={2} />
      <div className="btn-row" style={{ marginTop: 12 }}>
        <Button
          block
          onClick={() => {
            onAendern({ ...s, ort: { ...s.ort, name: s.ort.name.trim() || landName(s.ort.land) } });
            onClose();
          }}
        >
          Übernehmen
        </Button>
      </div>
      <div className="btn-row" style={{ marginTop: 8 }}>
        <Button kind="danger" block onClick={() => onEntfernen(s.id)}>
          Aus dem Reiseverlauf entfernen
        </Button>
      </div>
    </Sheet>
  );
}
