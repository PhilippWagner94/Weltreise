import type { Basis, CheckItem, Reise, Zustand } from '../core/typen';

export interface MergeErgebnis {
  zustand: Zustand;
  /** Änderungen gegenüber dem lokalen Stand */
  neu: number;
  geaendert: number;
  geloescht: number;
}

/** Ist a neuer als b? Bei Gleichstand gewinnt der lokale Stand (b). */
function neuer(a: Basis, b: Basis): boolean {
  return a.geaendert > b.geaendert;
}

/** Checklisten-Punkte einzeln abgleichen: pro Punkt gewinnt die neuere Änderung. */
function mergeCheck(gewinner: CheckItem[], anderer: CheckItem[]): CheckItem[] {
  const andere = new Map(anderer.map((c) => [c.id, c]));
  return gewinner.map((c) => {
    const o = andere.get(c.id);
    if (!o) return c;
    if ((o.geaendert ?? '') > (c.geaendert ?? '')) {
      return { ...c, erledigt: o.erledigt, erledigtVon: o.erledigtVon, geaendert: o.geaendert };
    }
    return c;
  });
}

/** Häkchen der unterlegenen Reise in die gewinnende übernehmen, wo sie neuer sind. */
function mergeReise(gewinner: Reise, anderer: Reise): Reise {
  let r = gewinner;
  if (gewinner.packliste.length && anderer.packliste.length) {
    r = { ...r, packliste: mergeCheck(gewinner.packliste, anderer.packliste) };
  }
  if (gewinner.plan && anderer.plan) {
    const tage = new Map(anderer.plan.tage.map((t) => [t.id, t]));
    r = {
      ...r,
      plan: {
        ...gewinner.plan,
        ...(gewinner.plan.vorbereitung && anderer.plan.vorbereitung
          ? { vorbereitung: mergeCheck(gewinner.plan.vorbereitung, anderer.plan.vorbereitung) }
          : {}),
        tage: gewinner.plan.tage.map((t) => {
          const o = tage.get(t.id);
          return o ? { ...t, checkliste: mergeCheck(t.checkliste, o.checkliste) } : t;
        }),
      },
    };
  }
  return r;
}

function gleich(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function mergeListe<T extends Basis>(
  lokal: T[],
  fremd: T[],
  zaehler: { neu: number; geaendert: number; geloescht: number },
  fein?: (gewinner: T, anderer: T) => T,
): T[] {
  const ergebnis = new Map(lokal.map((x) => [x.id, x]));
  for (const f of fremd) {
    const l = ergebnis.get(f.id);
    if (!l) {
      ergebnis.set(f.id, f);
      if (!f.geloescht) zaehler.neu++;
      continue;
    }
    let gewinner = neuer(f, l) ? f : l;
    const anderer = gewinner === f ? l : f;
    if (fein) gewinner = fein(gewinner, anderer);
    if (!gleich(gewinner, l)) {
      if (gewinner.geloescht && !l.geloescht) zaehler.geloescht++;
      else zaehler.geaendert++;
    }
    ergebnis.set(f.id, gewinner);
  }
  return [...ergebnis.values()];
}

/**
 * Führt zwei Stände zusammen (lokal + fremd, z. B. aus GitHub oder einer Sync-Datei).
 * Pro Datensatz gewinnt die neuere Änderung, Checklisten-Punkte werden einzeln abgeglichen.
 */
export function zusammenfuehren(lokal: Zustand, fremd: Zustand): MergeErgebnis {
  const z = { neu: 0, geaendert: 0, geloescht: 0 };
  const zustand: Zustand = {
    reisen: mergeListe(lokal.reisen, fremd.reisen, z, mergeReise),
    wuensche: mergeListe(lokal.wuensche, fremd.wuensche, z),
  };
  return { zustand, ...z };
}

/** Entfernt Grabsteine, die älter als `tage` sind. */
export function grabsteineAufraeumen(z: Zustand, jetzt: Date, tage = 365): Zustand {
  const grenze = new Date(jetzt.getTime() - tage * 86400000).toISOString();
  const behalten = <T extends Basis>(x: T) => !x.geloescht || x.geaendert > grenze;
  return { reisen: z.reisen.filter(behalten), wuensche: z.wuensche.filter(behalten) };
}
