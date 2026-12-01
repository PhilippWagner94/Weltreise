import { useState } from 'react';
import { landName, sucheLaender } from '../data/laender';

/** Mehrfachauswahl von Ländern mit Suche. Reihenfolge der Auswahl bleibt erhalten. */
export function LandAuswahl({ werte, onChange }: { werte: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = useState('');
  const treffer = sucheLaender(text, 8).filter((l) => !werte.includes(l.id));
  return (
    <div className="field">
      <span>Länder</span>
      {werte.length ? (
        <div className="chips">
          {werte.map((id) => (
            <span key={id} className="chip">
              {landName(id)}
              <button className="chip-x" aria-label={`${landName(id)} entfernen`} onClick={() => onChange(werte.filter((w) => w !== id))}>
                ×
              </button>
            </span>
          ))}
        </div>
      ) : null}
      <input type="search" value={text} placeholder="Land suchen, z. B. Jamaika" onChange={(e) => setText(e.target.value)} />
      {treffer.length ? (
        <div className="land-liste">
          {treffer.map((l) => (
            <button
              key={l.id}
              className="land-treffer"
              onClick={() => {
                onChange([...werte, l.id]);
                setText('');
              }}
            >
              {l.name} <span className="muted small">· {l.kontinent}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
