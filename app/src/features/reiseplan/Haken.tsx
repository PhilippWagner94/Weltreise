import { useState } from 'react';
import type { CheckItem } from '../../core/typen';
import { NAME } from '../../core/typen';
import { punktAendern, punktHinzufuegen, sichtbar, type Bereich } from '../../lib/reiseplan';
import { hakenSetzen, neueId, reiseAendern } from '../../store/store';

/**
 * Abhakbare Liste; jeder Haken wird sofort gespeichert und abgeglichen.
 * Mit `bearbeitbar` lassen sich Punkte ergänzen, umbenennen und löschen.
 */
export function HakenListe({
  reiseId,
  bereich,
  items,
  bearbeitbar = true,
}: {
  reiseId: string;
  bereich: Bereich;
  items: CheckItem[];
  bearbeitbar?: boolean;
}) {
  const [neu, setNeu] = useState('');
  const [bearbeite, setBearbeite] = useState<string | null>(null);
  const [text, setText] = useState('');

  const hinzufuegen = () => {
    const t = neu.trim();
    if (!t) return;
    reiseAendern(reiseId, (r) => punktHinzufuegen(r, bereich, neueId(), t));
    setNeu('');
  };
  const speichern = (id: string, wert: string | null) => {
    reiseAendern(reiseId, (r) => punktAendern(r, bereich, id, wert));
    setBearbeite(null);
  };

  return (
    <div className="haken-liste">
      {sichtbar(items).map((c) =>
        bearbeite === c.id ? (
          <div key={c.id} className="haken haken-edit">
            <input
              autoFocus
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && text.trim() && speichern(c.id, text.trim())}
            />
            <button className="link" onClick={() => text.trim() && speichern(c.id, text.trim())}>
              OK
            </button>
            <button className="link rot" onClick={() => speichern(c.id, null)} aria-label="Punkt löschen">
              Löschen
            </button>
          </div>
        ) : (
          <div key={c.id} className={`haken ${c.erledigt ? 'erledigt' : ''}`}>
            <label className="haken-label">
              <input type="checkbox" checked={!!c.erledigt} onChange={(e) => hakenSetzen(reiseId, bereich, c.id, e.target.checked)} />
              <span>
                {c.text}
                {c.erledigt && c.erledigtVon ? (
                  <span className="muted small" style={{ display: 'block' }}>
                    erledigt von {NAME[c.erledigtVon]}
                  </span>
                ) : null}
              </span>
            </label>
            {bearbeitbar ? (
              <button
                className="haken-stift"
                aria-label="Punkt bearbeiten"
                onClick={() => {
                  setBearbeite(c.id);
                  setText(c.text);
                }}
              >
                ✎
              </button>
            ) : null}
          </div>
        ),
      )}
      {bearbeitbar ? (
        <div className="haken haken-neu">
          <input
            value={neu}
            placeholder="＋ Punkt hinzufügen"
            onChange={(e) => setNeu(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && hinzufuegen()}
          />
          {neu.trim() ? (
            <button className="link" onClick={hinzufuegen}>
              Hinzufügen
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
