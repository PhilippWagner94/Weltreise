import { useState } from 'react';
import { bestaetige, Button, Empty, Sheet, TextArea, TextField } from '../../components/ui';
import type { Lieblingsort, LieblingsortKategorie, Reise } from '../../core/typen';
import { alleLieblingsorte, LIEBLINGS_KATEGORIEN, lieblingsIcon, lieblingsortLoeschen, lieblingsortSetzen } from '../../lib/unterwegs';
import { neueId, reiseAendern, useEinstellungen } from '../../store/store';
import { OrtWahlKarte } from '../karte/OrtWahlKarte';

/** Abschnitt „Lieblingsorte“ einer Reise: Liste, hinzufügen, bearbeiten. */
export function Lieblingsorte({ reise }: { reise: Reise }) {
  const liste = alleLieblingsorte(reise);
  const [bearbeite, setBearbeite] = useState<{ stationId: string; ort: Lieblingsort; neu: boolean } | null>(null);
  const { ich } = useEinstellungen();
  const erste = reise.stationen.find((s) => s.ort.lat !== undefined) ?? reise.stationen[0];

  return (
    <>
      {liste.length ? (
        <div className="wuensche">
          {liste.map((l) => (
            <button key={l.ort.id} className="wunsch" onClick={() => setBearbeite({ stationId: l.stationId, ort: l.ort, neu: false })}>
              <span className="ausgabe-icon">{lieblingsIcon(l.ort.kategorie)}</span>
              <span className="wunsch-text">
                <b>{l.ort.name}</b>
                <span className="muted small">
                  {[l.station, l.ort.notiz].filter(Boolean).join(' · ')}
                  {l.ort.lat === undefined ? '' : ' · 📍'}
                </span>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <Empty>Restaurant, Strand, Aussichtspunkt: Was euch besonders gefallen hat, landet hier und auf der Karte.</Empty>
      )}
      {erste ? (
        <Button
          kind="secondary"
          block
          onClick={() => setBearbeite({ stationId: erste.id, ort: { id: neueId(), name: '', kategorie: 'essen', von: ich }, neu: true })}
        >
          ⭐ Lieblingsort hinzufügen
        </Button>
      ) : null}
      {bearbeite ? (
        <LieblingsortForm
          key={bearbeite.ort.id}
          reise={reise}
          start={bearbeite}
          onClose={() => setBearbeite(null)}
        />
      ) : null}
    </>
  );
}

function LieblingsortForm({
  reise,
  start,
  onClose,
}: {
  reise: Reise;
  start: { stationId: string; ort: Lieblingsort; neu: boolean };
  onClose: () => void;
}) {
  const [stationId, setStationId] = useState(start.stationId);
  const [name, setName] = useState(start.ort.name);
  const [kategorie, setKategorie] = useState<LieblingsortKategorie>(start.ort.kategorie);
  const [notiz, setNotiz] = useState(start.ort.notiz ?? '');
  const [pos, setPos] = useState<{ lat: number; lng: number } | undefined>(
    start.ort.lat !== undefined ? { lat: start.ort.lat, lng: start.ort.lng! } : undefined,
  );
  const [karte, setKarte] = useState(false);
  const station = reise.stationen.find((s) => s.id === stationId);

  if (karte) {
    return (
      <OrtWahlKarte
        start={pos ? [pos.lng, pos.lat] : station?.ort.lng !== undefined ? [station.ort.lng, station.ort.lat!] : undefined}
        onAbbrechen={() => setKarte(false)}
        onFertig={(o) => {
          setPos({ lat: o.lat!, lng: o.lng! });
          if (!name.trim() && !o.name.startsWith('Ort in ')) setName(o.name);
          setKarte(false);
        }}
      />
    );
  }

  const speichern = () => {
    const ort: Lieblingsort = { ...start.ort, name: name.trim(), kategorie, notiz: notiz.trim() || undefined, lat: pos?.lat, lng: pos?.lng };
    reiseAendern(reise.id, (r) => {
      // Station gewechselt: am alten Ort löschen
      const ohne = !start.neu && start.stationId !== stationId ? lieblingsortLoeschen(r, start.stationId, ort.id) : r;
      return lieblingsortSetzen(ohne, stationId, ort);
    });
    onClose();
  };

  return (
    <Sheet offen onClose={onClose} titel={start.neu ? 'Neuer Lieblingsort' : name || 'Lieblingsort'}>
      <TextField label="Name" value={name} onChange={setName} placeholder="z. B. Scotchies" />
      <div className="field">
        <span>Art</span>
        <div className="chips">
          {LIEBLINGS_KATEGORIEN.map((k) => (
            <button key={k.id} className={`chip-btn ${kategorie === k.id ? 'on' : ''}`} onClick={() => setKategorie(k.id)}>
              {k.icon} {k.label}
            </button>
          ))}
        </div>
      </div>
      {reise.stationen.length > 1 ? (
        <div className="field">
          <span>Bei</span>
          <div className="chips">
            {reise.stationen.map((s) => (
              <button key={s.id} className={`chip-btn ${stationId === s.id ? 'on' : ''}`} onClick={() => setStationId(s.id)}>
                {s.ort.name}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      <TextArea label="Notiz (z. B. was bestellen)" value={notiz} onChange={setNotiz} rows={2} />
      <div className="field">
        <span>Position</span>
        <Button kind="secondary" block onClick={() => setKarte(true)}>
          {pos ? '📍 Auf der Karte gesetzt – ändern' : '📍 Auf der Karte setzen (optional)'}
        </Button>
      </div>
      <div className="btn-row" style={{ marginTop: 12 }}>
        <Button block disabled={!name.trim()} onClick={speichern}>
          Speichern
        </Button>
      </div>
      {!start.neu ? (
        <div className="btn-row" style={{ marginTop: 8 }}>
          <Button
            kind="danger"
            block
            onClick={() => {
              if (bestaetige(`„${name}“ löschen?`)) {
                reiseAendern(reise.id, (r) => lieblingsortLoeschen(r, start.stationId, start.ort.id));
                onClose();
              }
            }}
          >
            Löschen
          </Button>
        </div>
      ) : null}
    </Sheet>
  );
}
