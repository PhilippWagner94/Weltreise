import type { CheckItem } from '../../core/typen';
import { NAME } from '../../core/typen';
import type { Bereich } from '../../lib/reiseplan';
import { hakenSetzen } from '../../store/store';

/** Abhakbare Liste; jeder Haken wird sofort gespeichert und abgeglichen. */
export function HakenListe({ reiseId, bereich, items, zusatz }: { reiseId: string; bereich: Bereich; items: CheckItem[]; zusatz?: (c: CheckItem) => string }) {
  return (
    <div className="haken-liste">
      {items.map((c) => (
        <label key={c.id} className={`haken ${c.erledigt ? 'erledigt' : ''}`}>
          <input type="checkbox" checked={!!c.erledigt} onChange={(e) => hakenSetzen(reiseId, bereich, c.id, e.target.checked)} />
          <span>
            {c.text}
            {zusatz || c.erledigtVon ? (
              <span className="muted small" style={{ display: 'block' }}>
                {[zusatz?.(c), c.erledigt && c.erledigtVon ? `erledigt von ${NAME[c.erledigtVon]}` : ''].filter(Boolean).join(' · ')}
              </span>
            ) : null}
          </span>
        </label>
      ))}
    </div>
  );
}
