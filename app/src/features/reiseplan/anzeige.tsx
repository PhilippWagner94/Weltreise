import type { BuchungStatus, PlanTag } from '../../core/typen';

export const BUCHUNG: Record<BuchungStatus, { label: string; klasse: string }> = {
  gebucht: { label: 'gebucht', klasse: 'gut' },
  angefragt: { label: 'angefragt', klasse: 'warn' },
  offen: { label: 'offen', klasse: 'rot' },
  keine: { label: 'ohne Buchung', klasse: 'grau' },
};

export function BuchungChip({ tag }: { tag: PlanTag }) {
  if (!tag.buchung) return null;
  const b = BUCHUNG[tag.buchung.status];
  return <span className={`status-chip ${b.klasse}`}>{b.label}</span>;
}

export const ART_ICON: Record<PlanTag['art'], string> = {
  anreise: '🧳',
  landtag: '⚓',
  seetag: '🌊',
  reisetag: '🚗',
  abreise: '🏠',
  frei: '☀️',
};

export const euro = (n: number) => `${Math.round(n).toLocaleString('de-DE')} €`;
export const betragText = (b: { wert: number; waehrung: string }) =>
  `${b.wert.toLocaleString('de-DE', { minimumFractionDigits: b.wert % 1 ? 2 : 0, maximumFractionDigits: 2 })} ${b.waehrung === 'EUR' ? '€' : b.waehrung}`;

/** Sehr einfaches Markdown: Absätze, **fett**. */
export function Text({ text }: { text: string }) {
  return (
    <>
      {text.split(/\n{2,}/).map((absatz, i) => (
        <p key={i} style={{ whiteSpace: 'pre-wrap' }}>
          {absatz.split(/(\*\*[^*]+\*\*)/).map((teil, j) => (teil.startsWith('**') ? <b key={j}>{teil.slice(2, -2)}</b> : teil))}
        </p>
      ))}
    </>
  );
}
