import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Anteil, LinienDiagramm, SaeulenDiagramm } from '../../components/Diagramme';
import { Empty, List, Page, Row, Section } from '../../components/ui';
import { landName } from '../../data/laender';
import { FARBE } from '../../lib/kategorien';
import { berechneStatistik, type Punkt } from '../../lib/statistik';
import { jahreMitReisen } from '../../lib/rueckblick';
import { useDaten } from '../../store/store';

const zahl = (n: number) => n.toLocaleString('de-DE');
const prozent = (a: number, digits = 0) => `${(a * 100).toLocaleString('de-DE', { maximumFractionDigits: digits })} %`;

function grad(p: Punkt, achse: 'lat' | 'lng') {
  const v = Math.abs(p.wert).toLocaleString('de-DE', { maximumFractionDigits: 1 });
  return achse === 'lat' ? `${v}° ${p.wert >= 0 ? 'N' : 'S'}` : `${v}° ${p.wert >= 0 ? 'O' : 'W'}`;
}

function ortText(p: Punkt): string {
  const land = landName(p.land);
  return p.name === land ? `${land} (Landesmitte)` : `${p.name} · ${land}`;
}

export default function StatistikPage() {
  const daten = useDaten();
  const s = useMemo(() => berechneStatistik(daten.reisen), [daten]);
  const rueckblickJahre = useMemo(() => jahreMitReisen(daten.reisen), [daten]);

  if (!s.laender.gesamt) {
    return (
      <Page title="Statistik">
        <Empty>Sobald Reisen eingetragen sind, gibt es hier Zahlen.</Empty>
      </Page>
    );
  }

  const jahre = s.jahre.map((j) => j.jahr);
  const kacheln = [
    { label: 'Zusammen', wert: s.staaten.zusammen, laender: s.laender.zusammen, farbe: FARBE.zusammen },
    { label: 'Franzi', wert: s.staaten.franzi, laender: s.laender.franzi, farbe: FARBE.franzi },
    { label: 'Philipp', wert: s.staaten.philipp, laender: s.laender.philipp, farbe: FARBE.philipp },
  ];

  return (
    <Page title="Statistik">
      <div className="held">
        <div className="held-zahl">{s.laender.gesamt}</div>
        <div>
          <b>Länder und Gebiete</b> habt ihr zusammengerechnet gesehen
          <div className="muted small">
            {s.staaten.gesamt} von {s.staatenGesamt} Staaten · {prozent(s.staaten.gesamt / s.staatenGesamt)} der Welt
          </div>
        </div>
      </div>
      <Anteil wert={s.staaten.gesamt} max={s.staatenGesamt} farbe="var(--primary)" />

      <div className="kacheln">
        {kacheln.map((k) => (
          <div key={k.label} className="kachel">
            <span className="kachel-label">
              <i style={{ background: k.farbe }} />
              {k.label}
            </span>
            <b>{k.wert}</b>
            <span className="muted small">{prozent(k.wert / s.staatenGesamt)} der Staaten</span>
          </div>
        ))}
      </div>

      {s.naechsteReise ? (
        <Link to={`/reise/${s.naechsteReise.id}`} className="countdown">
          <span className="countdown-zahl">{s.naechsteReise.tage !== undefined ? s.naechsteReise.tage : s.naechsteReise.jahr}</span>
          <span>
            {s.naechsteReise.tage !== undefined ? (s.naechsteReise.tage === 1 ? 'Tag bis ' : 'Tage bis ') : 'geplant: '}
            <b>{s.naechsteReise.titel}</b>
          </span>
        </Link>
      ) : null}

      {jahre.length > 1 ? (
        <>
          <Section title="Länder im Lauf der Zeit" />
          <LinienDiagramm
            x={jahre}
            serien={[
              { name: 'Franzi', farbe: FARBE.franzi, werte: s.jahre.map((j) => j.summe.franzi) },
              { name: 'Philipp', farbe: FARBE.philipp, werte: s.jahre.map((j) => j.summe.philipp) },
              { name: 'Zusammen', farbe: FARBE.zusammen, werte: s.jahre.map((j) => j.summe.zusammen) },
            ]}
          />
          <p className="muted small fussnote">
            Anzahl Länder bis einschließlich des Jahres. Antippen zeigt die Werte.
            {s.ohneJahr.franzi + s.ohneJahr.philipp + s.ohneJahr.zusammen > 0
              ? ` Ohne Jahr und deshalb nicht in der Kurve: ${[
                  s.ohneJahr.franzi && `Franzi ${s.ohneJahr.franzi}`,
                  s.ohneJahr.philipp && `Philipp ${s.ohneJahr.philipp}`,
                  s.ohneJahr.zusammen && `zusammen ${s.ohneJahr.zusammen}`,
                ]
                  .filter(Boolean)
                  .join(', ')}.`
              : ''}
          </p>

          <Section title="Neue Länder pro Jahr" />
          <SaeulenDiagramm
            x={jahre}
            werte={s.jahre.map((j) => j.neu.gesamt)}
            farbe="var(--primary)"
            tooltip={(i) => {
              const j = s.jahre[i];
              return (
                <>
                  <b>{j.jahr}</b>
                  <div className="tt-zeile">
                    Neu für einen von euch<span>{j.neu.gesamt}</span>
                  </div>
                  <div className="tt-zeile">
                    Neu zusammen<span>{j.neu.zusammen}</span>
                  </div>
                </>
              );
            }}
          />
          <p className="muted small fussnote">Länder, in denen der erste von euch in diesem Jahr zum ersten Mal war.</p>
        </>
      ) : null}

      {rueckblickJahre.length ? (
        <>
          <Section title="Jahresrückblick" />
          <div className="jahr-chips">
            {rueckblickJahre.map((j) => (
              <Link key={j} to={`/rueckblick/${j}`} className="chip-btn">
                {j}
              </Link>
            ))}
          </div>
        </>
      ) : null}

      <Section title="Kontinente" />
      <div className="kontinente">
        {s.kontinente.map((k) => (
          <div key={k.name} className="kontinent">
            <div className="kontinent-kopf">
              <b>{k.name}</b>
              <span className="muted small">
                {k.name === 'Antarktis' ? (k.irgendwo ? 'betreten' : 'noch nicht') : `${k.besucht.gesamt} von ${k.staaten}`}
              </span>
            </div>
            <Anteil wert={k.name === 'Antarktis' ? (k.irgendwo ? 1 : 0) : k.besucht.gesamt} max={k.staaten} farbe="var(--primary)" />
            {k.besucht.gesamt ? (
              <div className="kontinent-wer small">
                <span>
                  <i style={{ background: FARBE.zusammen }} />
                  {k.besucht.zusammen}
                </span>
                <span>
                  <i style={{ background: FARBE.franzi }} />
                  {k.besucht.franzi}
                </span>
                <span>
                  <i style={{ background: FARBE.philipp }} />
                  {k.besucht.philipp}
                </span>
              </div>
            ) : null}
          </div>
        ))}
      </div>
      <p className="muted small fussnote">
        Gezählt werden Staaten. Punkte: <i className="punkt" style={{ background: FARBE.zusammen }} /> zusammen,{' '}
        <i className="punkt" style={{ background: FARBE.franzi }} /> Franzi, <i className="punkt" style={{ background: FARBE.philipp }} /> Philipp (jeweils
        inkl. gemeinsamer Reisen).
      </p>

      <Section title="Reisen" />
      <div className="kacheln">
        <div className="kachel">
          <span className="kachel-label">Gesamt</span>
          <b>{s.reisen.war}</b>
        </div>
        <div className="kachel">
          <span className="kachel-label">
            <i style={{ background: FARBE.zusammen }} />
            Zusammen
          </span>
          <b>{s.reisen.zusammen}</b>
        </div>
        <div className="kachel">
          <span className="kachel-label">
            <i style={{ background: FARBE.geplant }} />
            Geplant
          </span>
          <b>{s.reisen.geplant}</b>
        </div>
      </div>
      <p className="muted small fussnote">
        Allein unterwegs: Franzi {s.reisen.franzi}, Philipp {s.reisen.philipp} Reisen.
      </p>

      <Section title="Rekorde und Kurioses" />
      <List>
        {s.bestesJahr ? <Row title="Stärkstes Reisejahr" sub={`${s.bestesJahr.anzahl} neue Länder`} right={String(s.bestesJahr.jahr)} /> : null}
        {s.erstesGemeinsames ? <Row title="Erstes gemeinsames Land" sub={String(s.erstesGemeinsames.jahr)} right={s.erstesGemeinsames.land} /> : null}
        {s.meisteLaender ? (
          <Row title="Meiste Länder auf einer Reise" sub={s.meisteLaender.titel} right={String(s.meisteLaender.anzahl)} to={`/reise/${s.meisteLaender.id}`} />
        ) : null}
        {s.weitesteRoute ? (
          <Row title="Längste eingetragene Route" sub={s.weitesteRoute.titel} right={`${zahl(Math.round(s.weitesteRoute.km))} km`} to={`/reise/${s.weitesteRoute.id}`} />
        ) : null}
        {s.kmGesamt > 0 ? (
          <Row
            title="Strecke aller Reiseverläufe"
            sub={`Luftlinie · ${(s.kmGesamt / 40075).toLocaleString('de-DE', { maximumFractionDigits: 1 })}-mal um die Erde`}
            right={`${zahl(Math.round(s.kmGesamt))} km`}
          />
        ) : null}
        <Row title="Weltbevölkerung in euren Ländern" sub="so viele Menschen leben dort" right={prozent(s.bevoelkerung.gesamt)} />
        <Row
          title="Gemeinsame Schnittmenge"
          sub={`Philipp kennt ${s.ueberschneidung.franziAuchPhilipp} von Franzis ${s.ueberschneidung.franzi} Ländern`}
          right={prozent(s.ueberschneidung.franzi ? s.ueberschneidung.franziAuchPhilipp / s.ueberschneidung.franzi : 0)}
        />
        {s.extreme ? (
          <>
            <Row title="Nördlichster Punkt" sub={ortText(s.extreme.nord)} right={grad(s.extreme.nord, 'lat')} />
            <Row title="Südlichster Punkt" sub={ortText(s.extreme.sued)} right={grad(s.extreme.sued, 'lat')} />
            <Row title="Östlichster Punkt" sub={ortText(s.extreme.ost)} right={grad(s.extreme.ost, 'lng')} />
            <Row title="Westlichster Punkt" sub={ortText(s.extreme.west)} right={grad(s.extreme.west, 'lng')} />
          </>
        ) : null}
        {s.fehlendeKontinente.length ? (
          <Row title="Noch offen" sub="Kontinente ohne Besuch" right={s.fehlendeKontinente.join(', ')} />
        ) : (
          <Row title="Alle sieben Kontinente" right="geschafft 🎉" />
        )}
      </List>
      <p className="muted small fussnote">
        Extrempunkte: eingetragene Orte, sonst die Mitte des Landes. Weltanteile nach Natural-Earth-Einwohnerzahlen.
      </p>
    </Page>
  );
}
