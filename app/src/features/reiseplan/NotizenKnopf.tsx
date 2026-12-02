/** Link-Knopf in die Notizen-App, mit Zahl offener Punkte, wenn bekannt. */
export function NotizenKnopf({ href, label, offen }: { href: string; label: string; offen?: number }) {
  return (
    <a className="notizen-knopf" href={href}>
      <span>{label}</span>
      {offen !== undefined ? <span className={`status-chip ${offen ? 'warn' : 'gut'}`}>{offen ? `${offen} offen` : 'alles erledigt'}</span> : null}
      <span className="notizen-pfeil">›</span>
    </a>
  );
}
