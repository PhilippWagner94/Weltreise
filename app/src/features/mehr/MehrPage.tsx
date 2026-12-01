import { useRef } from 'react';
import { Button, Card, ChipAuswahl, List, Page, Row, Section, useToast } from '../../components/ui';
import { NAME, type Person } from '../../core/typen';
import { alsDatei, DateiFehler, dateiname, leseDatei } from '../../lib/datei';
import { holeDaten, setzeEinstellungen, sichtbareReisen, uebernehmen, useDaten, useEinstellungen } from '../../store/store';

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

export default function MehrPage() {
  const daten = useDaten();
  const { ich } = useEinstellungen();
  const [toast, zeige] = useToast();
  const eingabe = useRef<HTMLInputElement>(null);
  const anzahl = sichtbareReisen(daten).length;

  const einlesen = async (f: File | undefined) => {
    if (!f) return;
    try {
      const e = uebernehmen(leseDatei(await f.text()));
      const teile = [e.neu && `${e.neu} neu`, e.geaendert && `${e.geaendert} geändert`, e.geloescht && `${e.geloescht} gelöscht`].filter(Boolean);
      zeige(teile.length ? `Übernommen: ${teile.join(', ')}.` : 'Alles schon auf dem neuesten Stand.');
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

      <Section title="Abgleichen per Datei" />
      <Card kind="soft">
        <p style={{ marginTop: 0 }}>
          Schicke deinen Stand als Datei (z. B. per WhatsApp). Beim Einlesen werden beide Stände zusammengeführt, nichts wird
          doppelt. Der automatische Abgleich über GitHub folgt.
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
        Kartendaten © OpenStreetMap-Mitwirkende, Kacheln von OpenFreeMap · Ländergrenzen: Natural Earth. Alle Reisedaten
        bleiben auf diesem Gerät und in eurem privaten Abgleich.
      </p>
      {toast}
    </Page>
  );
}
