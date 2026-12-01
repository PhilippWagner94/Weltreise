import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

/** Breite eines Elements verfolgen (für SVG-Diagramme in Pixeln statt verzerrter viewBox). */
function useBreite<T extends HTMLElement>(): [React.RefObject<T>, number] {
  const ref = useRef<T>(null);
  const [b, setB] = useState(320);
  useLayoutEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setB(Math.max(200, Math.round(e.contentRect.width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, b];
}

function schoeneSchritte(max: number): number[] {
  if (max <= 0) return [0];
  const roh = max / 4;
  const mag = 10 ** Math.floor(Math.log10(roh));
  const schritt = [1, 2, 5, 10].map((f) => f * mag).find((s) => s >= roh) ?? roh;
  const aus: number[] = [];
  for (let v = 0; v <= max + 1e-9; v += schritt) aus.push(Math.round(v));
  if (aus[aus.length - 1] < max) aus.push(aus[aus.length - 1] + schritt);
  return aus;
}

export interface Serie {
  name: string;
  farbe: string;
  werte: number[];
}

const RAND = { oben: 14, rechts: 92, unten: 24, links: 30 };

/** Jahresbeschriftungen: erstes, letztes und jedes 5. Jahr, aber nie enger als `abstand` Pixel. */
function beschriftbar(x: number[], pos: (i: number) => number, abstand = 34): { j: number; i: number }[] {
  const kandidaten = x.map((j, i) => ({ j, i })).filter(({ j, i }) => i === 0 || i === x.length - 1 || j % 5 === 0);
  const letzte = kandidaten[kandidaten.length - 1];
  const aus: { j: number; i: number }[] = [];
  for (const k of kandidaten) {
    if (k !== letzte && pos(letzte.i) - pos(k.i) < abstand) continue; // Platz für das letzte Jahr lassen
    if (aus.length && pos(k.i) - pos(aus[aus.length - 1].i) < abstand) continue;
    aus.push(k);
  }
  return aus;
}

/** Liniendiagramm mit Fadenkreuz und Tooltip (antippen oder darüberfahren). */
export function LinienDiagramm({ x, serien, hoehe = 210, einheit = '' }: { x: number[]; serien: Serie[]; hoehe?: number; einheit?: string }) {
  const [ref, breite] = useBreite<HTMLDivElement>();
  const [aktiv, setAktiv] = useState<number | null>(null);
  if (!x.length) return null;
  const max = Math.max(1, ...serien.flatMap((s) => s.werte));
  const ticks = schoeneSchritte(max);
  const yMax = ticks[ticks.length - 1];
  const w = breite - RAND.links - RAND.rechts;
  const h = hoehe - RAND.oben - RAND.unten;
  const px = (i: number) => RAND.links + (x.length === 1 ? w / 2 : (i / (x.length - 1)) * w);
  const py = (v: number) => RAND.oben + h - (v / yMax) * h;
  const xBeschriftung = beschriftbar(x, px);

  const zeiger = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const rel = (e.clientX - r.left - RAND.links) / w;
    setAktiv(Math.max(0, Math.min(x.length - 1, Math.round(rel * (x.length - 1)))));
  };

  // Endbeschriftungen ohne Überlappung (mindestens 14 px Abstand)
  const enden = serien
    .map((s) => ({ s, y: py(s.werte[s.werte.length - 1]) }))
    .sort((a, b) => a.y - b.y);
  for (let i = 1; i < enden.length; i++) if (enden[i].y - enden[i - 1].y < 14) enden[i].y = enden[i - 1].y + 14;

  return (
    <div ref={ref} className="diagramm">
      <svg
        width={breite}
        height={hoehe}
        onPointerMove={zeiger}
        onPointerDown={zeiger}
        onPointerLeave={() => setAktiv(null)}
        role="img"
        aria-label={serien.map((s) => `${s.name}: ${s.werte[s.werte.length - 1]}${einheit}`).join(', ')}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={RAND.links} x2={RAND.links + w} y1={py(t)} y2={py(t)} className="raster" />
            <text x={RAND.links - 6} y={py(t) + 4} textAnchor="end" className="achse">
              {t}
            </text>
          </g>
        ))}
        {xBeschriftung.map(({ j, i }) => (
          <text key={j} x={px(i)} y={hoehe - 6} textAnchor="middle" className="achse">
            {j}
          </text>
        ))}
        {serien.map((s) => (
          <polyline
            key={s.name}
            fill="none"
            stroke={s.farbe}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            points={s.werte.map((v, i) => `${px(i)},${py(v)}`).join(' ')}
          />
        ))}
        {enden.map(({ s, y }) => (
          <g key={s.name}>
            <circle cx={px(x.length - 1)} cy={py(s.werte[s.werte.length - 1])} r={4} fill={s.farbe} stroke="var(--card)" strokeWidth={2} />
            <text x={px(x.length - 1) + 8} y={y + 4} className="endwert">
              {s.werte[s.werte.length - 1]} {s.name}
            </text>
          </g>
        ))}
        {aktiv !== null ? (
          <g>
            <line x1={px(aktiv)} x2={px(aktiv)} y1={RAND.oben} y2={RAND.oben + h} className="fadenkreuz" />
            {serien.map((s) => (
              <circle key={s.name} cx={px(aktiv)} cy={py(s.werte[aktiv])} r={4} fill={s.farbe} stroke="var(--card)" strokeWidth={2} />
            ))}
          </g>
        ) : null}
      </svg>
      {aktiv !== null ? (
        <Tooltip links={px(aktiv)} breite={breite}>
          <b>{x[aktiv]}</b>
          {serien.map((s) => (
            <div key={s.name} className="tt-zeile">
              <i style={{ background: s.farbe }} />
              {s.name}
              <span>
                {s.werte[aktiv]}
                {einheit}
              </span>
            </div>
          ))}
        </Tooltip>
      ) : null}
    </div>
  );
}

/** Säulendiagramm einer Reihe, mit Tooltip pro Säule. */
export function SaeulenDiagramm({
  x,
  werte,
  farbe,
  hoehe = 170,
  tooltip,
}: {
  x: number[];
  werte: number[];
  farbe: string;
  hoehe?: number;
  tooltip: (i: number) => ReactNode;
}) {
  const [ref, breite] = useBreite<HTMLDivElement>();
  const [aktiv, setAktiv] = useState<number | null>(null);
  if (!x.length) return null;
  const rand = { ...RAND, rechts: 8 };
  const ticks = schoeneSchritte(Math.max(1, ...werte));
  const yMax = ticks[ticks.length - 1];
  const w = breite - rand.links - rand.rechts;
  const h = hoehe - rand.oben - rand.unten;
  const spalte = w / x.length;
  const balken = Math.max(2, Math.min(18, spalte - 2));
  const py = (v: number) => rand.oben + h - (v / yMax) * h;
  const mitte = (i: number) => rand.links + spalte * i + spalte / 2;
  const xBeschriftung = beschriftbar(x, mitte);

  return (
    <div ref={ref} className="diagramm">
      <svg width={breite} height={hoehe} onPointerLeave={() => setAktiv(null)} role="img" aria-label="Säulendiagramm">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={rand.links} x2={rand.links + w} y1={py(t)} y2={py(t)} className="raster" />
            <text x={rand.links - 6} y={py(t) + 4} textAnchor="end" className="achse">
              {t}
            </text>
          </g>
        ))}
        {werte.map((v, i) =>
          v > 0 ? (
            <path
              key={i}
              d={saeule(mitte(i) - balken / 2, py(v), balken, py(0) - py(v))}
              fill={farbe}
              opacity={aktiv === null || aktiv === i ? 1 : 0.45}
            />
          ) : null,
        )}
        {/* Trefferflächen über die ganze Spaltenhöhe, größer als die Säule */}
        {x.map((_, i) => (
          <rect
            key={i}
            x={rand.links + spalte * i}
            y={rand.oben}
            width={spalte}
            height={h}
            fill="transparent"
            onPointerEnter={() => setAktiv(i)}
            onPointerDown={() => setAktiv(i)}
          />
        ))}
        {xBeschriftung.map(({ j, i }) => (
          <text key={j} x={mitte(i)} y={hoehe - 6} textAnchor="middle" className="achse">
            {j}
          </text>
        ))}
      </svg>
      {aktiv !== null ? (
        <Tooltip links={mitte(aktiv)} breite={breite}>
          {tooltip(aktiv)}
        </Tooltip>
      ) : null}
    </div>
  );
}

/** Säule mit 4px-Rundung oben, unten flach an der Grundlinie. */
function saeule(x: number, y: number, b: number, h: number): string {
  const r = Math.min(4, b / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + b - r}Q${x + b},${y} ${x + b},${y + r}V${y + h}Z`;
}

function Tooltip({ links, breite, children }: { links: number; breite: number; children: ReactNode }) {
  const rechtsBuendig = links > breite / 2;
  return (
    <div className="tooltip" style={rechtsBuendig ? { right: breite - links + 10 } : { left: links + 10 }}>
      {children}
    </div>
  );
}

/** Fortschrittsbalken mit Beschriftung. */
export function Anteil({ wert, max, farbe }: { wert: number; max: number; farbe: string }) {
  const p = max ? Math.min(1, wert / max) : 0;
  return (
    <div className="anteil" role="img" aria-label={`${wert} von ${max}`}>
      <div style={{ width: `${p * 100}%`, background: farbe }} />
    </div>
  );
}
