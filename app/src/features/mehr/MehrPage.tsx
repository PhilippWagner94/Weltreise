import { useRef, useState } from 'react';
import { bestaetige, Button, Card, ChipAuswahl, List, Page, Row, Section, Sheet, TextField, useToast } from '../../components/ui';
import { REPO, SyncFehler, testeVerbindung } from '../../lib/githubSync';
import { jetztAbgleichen, tageBisAblauf, useSync } from '../../store/sync';
import { NAME, type Person } from '../../core/typen';
import { alsDatei, DateiFehler, dateiname, leseDatei } from '../../lib/datei';
import { holeDaten, setzeEinstellungen, sichtbareReisen, uebernehmen, useDaten, useEinstellungen, vorschau, type VorschauZeile } from '../../store/store';
import type { Zustand } from '../../core/typen';

async function teilen(von: Person | undefined): Promise<string> {
  const text = JSON.stringify(alsDatei(holeDaten(), von));
  const name = dateiname();
  const datei = new File([text], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [datei] })) {
    try {
      await navigator.share({ files: [datei], title: 'Weltreise-Daten' });
      return 'Geteilt.';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return '';
    }
  }
  // Fallback: herunterladen
  const url = URL.createObjectURL(datei);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return 'Datei gespeichert.';
}

const tage = (n: number) => (n === 1 ? '1 Tag' : `${n} Tage`);

function vorWann(iso?: string): string {
  if (!iso) return 'noch nie';
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return 'gerade eben';
  if (min < 60) return `vor ${min} Min.`;
  const d = new Date(iso);
  return d.toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + ' Uhr';
}

function GithubAbgleich({ zeige }: { zeige: (t: string) => void }) {
  const { token, tokenAblauf, letzterAbgleich } = useEinstellungen();
  const sync = useSync();
  const [eingabe, setEingabe] = useState('');
  const [ablaufEingabe, setAblaufEingabe] = useState(tokenAblauf ?? '');
  const [prueft, setPrueft] = useState(false);
  const tage = tageBisAblauf(tokenAblauf);

  const verbinden = async () => {
    setPrueft(true);
    try {
      const v = await testeVerbindung(eingabe);
      setzeEinstellungen({ token: eingabe.trim(), tokenAblauf: v.ablauf ?? (ablaufEingabe || undefined) });
      setEingabe('');
      const e = await jetztAbgleichen();
      zeige(!e ? 'Verbunden.' : e.vonFern.neu ? `Verbunden. ${e.vonFern.neu === 1 ? '1 Reise' : `${e.vonFern.neu} Reisen`} vom anderen Handy übernommen.` : 'Verbunden. Deine Reisen liegen jetzt auch im privaten Repo.');
    } catch (err) {
      zeige(err instanceof SyncFehler ? err.message : 'Verbindung fehlgeschlagen.');
    } finally {
      setPrueft(false);
    }
  };

  if (!token) {
    return (
      <Card kind="soft">
        <p style={{ marginTop: 0 }}>
          Mit dem gemeinsamen Token gleicht die App automatisch über das private Repo <b>{REPO.name}</b> ab. Der Token bleibt nur auf
          diesem Gerät.
        </p>
        <TextField label="Token (github_pat_…)" type="password" value={eingabe} onChange={setEingabe} />
        <TextField label="Gültig bis (optional, für die Erinnerung)" type="date" value={ablaufEingabe} onChange={setAblaufEingabe} />
        <Button block disabled={prueft || !eingabe.trim()} onClick={verbinden}>
          {prueft ? 'Prüfe …' : 'Verbinden'}
        </Button>
      </Card>
    );
  }

  return (
    <>
      <List>
        <Row
          title={sync.status === 'laeuft' ? 'Gleiche ab …' : sync.status === 'fehler' ? '⚠️ Abgleich fehlgeschlagen' : '✓ Verbunden'}
          sub={sync.status === 'fehler' ? sync.meldung : `Zuletzt abgeglichen: ${vorWann(letzterAbgleich)}`}
        />
        {tokenAblauf ? (
          <Row
            title="Token gültig bis"
            right={new Date(tokenAblauf + 'T12:00:00').toLocaleDateString('de-DE')}
            sub={tage !== undefined && tage <= 30 ? (tage < 0 ? '⚠️ abgelaufen – bitte erneuern' : `⚠️ läuft in ${tage} Tagen ab – bitte erneuern`) : undefined}
          />
        ) : null}
      </List>
      <div className="btn-row" style={{ marginTop: 10 }}>
        <Button
          disabled={sync.status === 'laeuft'}
          onClick={async () => {
            const e = await jetztAbgleichen();
            if (e) {
              const n = e.vonFern.neu + e.vonFern.geaendert + e.vonFern.geloescht;
              zeige(n ? `${n === 1 ? '1 Änderung' : `${n} Änderungen`} vom anderen Handy übernommen.` : e.hochgeladen ? 'Deine Änderungen sind hochgeladen.' : 'Alles aktuell.');
            }
          }}
        >
          Jetzt abgleichen
        </Button>
        <Button
          kind="secondary"
          onClick={() => {
            if (bestaetige('Token von diesem Gerät entfernen? Die Reisen bleiben gespeichert.')) setzeEinstellungen({ token: undefined, tokenAblauf: undefined });
          }}
        >
          Token entfernen
        </Button>
      </div>
    </>
  );
}

export default function MehrPage() {
  const daten = useDaten();
  const { ich } = useEinstellungen();
  const [toast, zeige] = useToast();
  const eingabe = useRef<HTMLInputElement>(null);
  const anzahl = sichtbareReisen(daten).length;

  const [import_, setImport] = useState<{ zustand: Zustand; zeilen: VorschauZeile[] } | null>(null);

  const einlesen = async (f: File | undefined) => {
    if (!f) return;
    try {
      const zustand = leseDatei(await f.text());
      const v = vorschau(zustand);
      if (!v.zeilen.length) zeige('Alles schon auf dem neuesten Stand.');
      else setImport({ zustand, zeilen: v.zeilen });
    } catch (err) {
      zeige(err instanceof DateiFehler ? err.message : 'Die Datei konnte nicht gelesen werden.');
    } finally {
      if (eingabe.current) eingabe.current.value = '';
    }
  };

  return (
    <Page title="Mehr">
      <Section title="Ich bin" />
      <ChipAuswahl<Person>
        wert={ich ?? ('' as Person)}
        onChange={(p) => setzeEinstellungen({ ich: p })}
        optionen={[
          { value: 'franzi', label: NAME.franzi },
          { value: 'philipp', label: NAME.philipp },
        ]}
      />

      <Section title="Automatischer Abgleich" />
      <GithubAbgleich zeige={zeige} />

      <Section title="Abgleichen per Datei" />
      <Card kind="soft">
        <p style={{ marginTop: 0 }}>
          Schicke deinen Stand als Datei (z. B. per WhatsApp). Beim Einlesen werden beide Stände zusammengeführt, nichts wird
          doppelt. Praktisch ohne Internet oder als Sicherung.
        </p>
        <div className="btn-row">
          <Button onClick={async () => zeige(await teilen(ich))}>Als Datei teilen</Button>
          <Button kind="secondary" onClick={() => eingabe.current?.click()}>
            Datei einlesen
          </Button>
        </div>
        <input
          ref={eingabe}
          type="file"
          accept=".json,application/json"
          style={{ display: 'none' }}
          onChange={(e) => einlesen(e.target.files?.[0])}
        />
      </Card>

      <Section title="Info" />
      <List>
        <Row title="Reisen gespeichert" right={String(anzahl)} />
        <Row title="Version" right={__APP_VERSION__} />
      </List>
      <p className="muted small">
        Kartendaten © OpenStreetMap-Mitwirkende, Kacheln von OpenFreeMap · Ländergrenzen, Regionen und Orte: Natural Earth · Online-Ortssuche: Photon (komoot) · Seewege: Eurostat (EUPL). Alle Reisedaten
        bleiben auf diesem Gerät und in eurem privaten Abgleich.
      </p>
      <Sheet offen={!!import_} onClose={() => setImport(null)} titel="Datei einlesen">
        {import_ ? (
          <>
            <p style={{ marginTop: 0 }}>Das würde sich ändern:</p>
            <div className="vorschau">
              {import_.zeilen.slice(0, 8).map((z, i) => (
                <div key={i} className="vorschau-zeile">
                  <span className={`status-chip ${z.art === 'neu' ? 'gut' : z.art === 'geloescht' ? 'rot' : 'warn'}`}>
                    {z.art === 'neu' ? 'neu' : z.art === 'geloescht' ? 'gelöscht' : 'geändert'}
                  </span>
                  <span>
                    {z.titel}
                    {z.plan && z.plan.neu + z.plan.geaendert + z.plan.entfernt ? (
                      <span className="muted small" style={{ display: 'block' }}>
                        Plan: {[z.plan.neu && `${tage(z.plan.neu)} neu`, z.plan.geaendert && `${tage(z.plan.geaendert)} geändert`, z.plan.entfernt && `${tage(z.plan.entfernt)} entfernt`].filter(Boolean).join(', ')}
                        {z.art === 'geaendert' ? '. Eure Häkchen bleiben erhalten.' : ''}
                      </span>
                    ) : null}
                  </span>
                </div>
              ))}
              {import_.zeilen.length > 8 ? <p className="muted small">… und {import_.zeilen.length - 8} weitere</p> : null}
            </div>
            <div className="btn-row" style={{ marginTop: 14 }}>
              <Button
                block
                onClick={() => {
                  const e = uebernehmen(import_.zustand);
                  setImport(null);
                  const teile = [e.neu && `${e.neu} neu`, e.geaendert && `${e.geaendert} geändert`, e.geloescht && `${e.geloescht} gelöscht`].filter(Boolean);
                  zeige(`Übernommen: ${teile.join(', ')}.`);
                }}
              >
                Übernehmen
              </Button>
            </div>
          </>
        ) : null}
      </Sheet>
      {toast}
    </Page>
  );
}
