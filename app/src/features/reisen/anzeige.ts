import { NAME, type Reise } from '../../core/typen';
import { landName } from '../../data/laender';
import { reiseJahr, reiseLaender } from '../../lib/kategorien';

export function werText(r: Reise): string {
  const p = r.personen.length === 2 ? 'Zusammen' : r.personen.map((x) => NAME[x]).join(', ') || '—';
  return r.mitreisende?.length ? `${p} + ${r.mitreisende.join(', ')}` : p;
}

export function zeitText(r: Reise): string {
  const f = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
  if (r.von && r.bis) return `${f(r.von)} – ${f(r.bis)}`;
  if (r.von) return f(r.von);
  const j = reiseJahr(r);
  return j ? String(j) : '';
}

export function reiseUntertitel(r: Reise): string {
  const laender = reiseLaender(r).map(landName);
  return [r.status === 'geplant' ? 'geplant' : '', zeitText(r), werText(r), laender.length > 2 ? `${laender.length} Länder` : laender.join(', ')]
    .filter(Boolean)
    .join(' · ');
}
