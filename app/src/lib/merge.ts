import type { Basis, CheckItem, Eintrag, Person, Reise, Wunsch, Zustand } from '../core/typen';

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

/**
 * Checklisten-Punkte einzeln abgleichen: pro Punkt gewinnt die neuere Änderung (Haken, Text, Löschung).
 * Punkte, die nur der andere Stand hat und die in der App ergänzt wurden (`eigen`), bleiben erhalten –
 * so überlebt ein eigener Punkt auch das Einlesen einer neuen Fassung des Plans.
 */
export function mergeCheck(gewinner: CheckItem[], anderer: CheckItem[]): CheckItem[] {
  const andere = new Map(anderer.map((c) => [c.id, c]));
  const ids = new Set(gewinner.map((c) => c.id));
  const aus = gewinner.map((c) => {
    const o = andere.get(c.id);
    return o && (o.geaendert ?? '') > (c.geaendert ?? '') ? o : c;
  });
  for (const o of anderer) if (!ids.has(o.id) && o.eigen) aus.push(o);
  return aus;
}

/**
 * Einträge, die nur in der App entstehen (Ausgaben, Tagebuch, Lieblingsorte): Vereinigung beider Stände,
 * pro Eintrag gewinnt die neuere Änderung. Gelöschte bleiben als Grabstein erhalten.
 */
export function mergeEintraege<T extends Eintrag>(a: T[] = [], b: T[] = []): T[] {
  const aus = new Map(a.map((x) => [x.id, x]));
  for (const y of b) {
    const x = aus.get(y.id);
    if (!x || (y.geaendert ?? '') > (x.geaendert ?? '')) aus.set(y.id, y);
  }
  return [...aus.values()];
}

/** Häkchen und Einträge der unterlegenen Reise in die gewinnende übernehmen, wo sie neuer sind. */
function mergeReise(gewinner: Reise, anderer: Reise): Reise {
  let r = gewinner;
  if (gewinner.tagebuch.length || anderer.tagebuch.length) {
    r = { ...r, tagebuch: mergeEintraege(gewinner.tagebuch, anderer.tagebuch) };
  }
  if (gewinner.budget || anderer.budget) {
    r = {
      ...r,
      budget: {
        ...(anderer.budget ?? {}),
        ...(gewinner.budget ?? {}),
        ausgaben: mergeEintraege(gewinner.budget?.ausgaben, anderer.budget?.ausgaben),
      },
    };
  }
  // Lieblingsorte je Station (gleiche Station-ID)
  const andereStationen = new Map(anderer.stationen.map((s) => [s.id, s]));
  if (anderer.stationen.some((s) => s.lieblingsorte.length)) {
    r = {
      ...r,
      stationen: r.stationen.map((s) => {
        const o = andereStationen.get(s.id);
        return o && o.lieblingsorte.length ? { ...s, lieblingsorte: mergeEintraege(s.lieblingsorte, o.lieblingsorte) } : s;
      }),
    };
  }
  if (anderer.packliste.length) {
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

/** Bewertungen je Person einzeln abgleichen: die neuere Bewertung jeder Person gewinnt. */
function mergeWunsch(gewinner: Wunsch, anderer: Wunsch): Wunsch {
  const interesse = { ...gewinner.interesse };
  const bewertet = { ...(gewinner.bewertet ?? {}) };
  for (const p of ['franzi', 'philipp'] as Person[]) {
    if ((anderer.bewertet?.[p] ?? '') > (bewertet[p] ?? '')) {
      interesse[p] = anderer.interesse[p];
      bewertet[p] = anderer.bewertet![p];
    }
  }
  return { ...gewinner, interesse, bewertet };
}

/** Inhaltlich gleich? (Zeitstempel und Bearbeiter zählen nicht) */
function gleich(a: Basis, b: Basis): boolean {
  const ohne = ({ geaendert: _g, geaendertVon: _v, ...rest }: Basis) => rest;
  return JSON.stringify(ohne(a)) === JSON.stringify(ohne(b));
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
    wuensche: mergeListe(lokal.wuensche, fremd.wuensche, z, mergeWunsch),
  };
  return { zustand, ...z };
}

/** Entfernt Grabsteine, die älter als `tage` sind. */
export function grabsteineAufraeumen(z: Zustand, jetzt: Date, tage = 365): Zustand {
  const grenze = new Date(jetzt.getTime() - tage * 86400000).toISOString();
  const behalten = <T extends Basis>(x: T) => !x.geloescht || x.geaendert > grenze;
  return { reisen: z.reisen.filter(behalten), wuensche: z.wuensche.filter(behalten) };
}
