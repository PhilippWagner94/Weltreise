import { useState } from 'react';
import { ChipAuswahl, Empty, List, Row, Section } from '../../components/ui';
import type { Reise } from '../../core/typen';
import { kosten, offeneBuchungen, offenePunkte, tagLabel, zeitfensterText } from '../../lib/reiseplan';
import { ART_ICON, BuchungChip, euro, Text } from './anzeige';
import { HakenListe } from './Haken';

type Ansicht = 'tage' | 'offen' | 'kosten' | 'infos';

/** Der Ablaufplan einer Reise: Tage, offene Punkte, Kosten, Infos. */
export function PlanAbschnitt({ reise }: { reise: Reise }) {
  const plan = reise.plan!;
  const offen = offenePunkte(reise);
  const [ansicht, setAnsicht] = useState<Ansicht>('tage');

  return (
    <>
      <Section title="Reiseplan" />
      <ChipAuswahl<Ansicht>
        wert={ansicht}
        onChange={setAnsicht}
        optionen={[
          { value: 'tage', label: 'Tage' },
          { value: 'offen', label: `Offen${offen.length ? ` (${offen.length})` : ''}` },
          { value: 'kosten', label: 'Kosten' },
          { value: 'infos', label: 'Infos' },
        ]}
      />
      <div style={{ marginTop: 10 }}>
        {ansicht === 'tage' ? <Tage reise={reise} /> : null}
        {ansicht === 'offen' ? <Offen reise={reise} /> : null}
        {ansicht === 'kosten' ? <Kosten reise={reise} /> : null}
        {ansicht === 'infos' ? <Infos reise={reise} /> : null}
      </div>
      {plan.quelle ? (
        <p className="muted small fussnote">
          Plan aus „{plan.quelle.titel}“, eingelesen am {new Date(plan.quelle.importiert).toLocaleDateString('de-DE')}
          {plan.quelle.url ? (
            <>
              {' · '}
              <a href={plan.quelle.url} target="_blank" rel="noreferrer">
                in Claude öffnen
              </a>
            </>
          ) : null}
        </p>
      ) : null}
    </>
  );
}

function Tage({ reise }: { reise: Reise }) {
  return (
    <List>
      {reise.plan!.tage.map((t) => {
        const kurz = t.art === 'seetag' ? 'Seetag' : [t.ort?.name, zeitfensterText(t)].filter(Boolean).join(' · ');
        const offen = t.checkliste.filter((c) => !c.erledigt).length;
        return (
          <Row
            key={t.id}
            title={
              <span className="tag-titel">
                <span className="tag-datum">{tagLabel(t.datum)}</span>
                {ART_ICON[t.art]} {t.art === 'seetag' ? 'Seetag' : (t.titel ?? t.ort?.name ?? '')}
              </span>
            }
            sub={
              <span className="tag-sub">
                {t.art === 'seetag' ? t.kurz : kurz}
                <BuchungChip tag={t} />
                {offen ? <span className="status-chip grau">{offen} offen</span> : null}
              </span>
            }
            to={`/reise/${reise.id}/tag/${t.id}`}
          />
        );
      })}
    </List>
  );
}

function Offen({ reise }: { reise: Reise }) {
  const punkte = offenePunkte(reise);
  const buchungen = offeneBuchungen(reise);
  const gruppen = new Map<string, typeof punkte>();
  for (const p of punkte) gruppen.set(p.wo, [...(gruppen.get(p.wo) ?? []), p]);
  if (!punkte.length && !buchungen.length) return <Empty>Alles erledigt. 🎉</Empty>;
  return (
    <>
      {buchungen.length ? (
        <>
          <h3 className="unter">Buchungen noch nicht fest</h3>
          <List>
            {buchungen.map((t) => (
              <Row
                key={t.id}
                title={`${tagLabel(t.datum)} ${t.ort?.name ?? ''}`}
                sub={<span className="tag-sub">{t.titel}<BuchungChip tag={t} /></span>}
                to={`/reise/${reise.id}/tag/${t.id}`}
              />
            ))}
          </List>
        </>
      ) : null}
      {[...gruppen].map(([wo, liste]) => (
        <div key={wo}>
          <h3 className="unter">{wo}</h3>
          <HakenListe reiseId={reise.id} bereich={liste[0].bereich} items={liste.map((p) => p.item)} />
        </div>
      ))}
    </>
  );
}

function Kosten({ reise }: { reise: Reise }) {
  const plan = reise.plan!;
  const k = kosten(plan);
  const spanne = (a: number, b: number) => (Math.round(a) === Math.round(b) ? euro(a) : `${Math.round(a).toLocaleString('de-DE')}–${euro(b)}`);
  if (!k.zeilen.length) return <Empty>Keine Kosten im Plan.</Empty>;
  return (
    <>
      <div className="kosten-summe">
        <div>
          <span className="muted small">pro Person</span>
          <b>{spanne(k.von, k.bis)}</b>
        </div>
        {k.personen > 1 ? (
          <div>
            <span className="muted small">zu {k.personen === 4 ? 'viert' : k.personen === 2 ? 'zweit' : `${k.personen}.`}</span>
            <b>{spanne(k.von * k.personen, k.bis * k.personen)}</b>
          </div>
        ) : null}
      </div>
      <List>
        {k.zeilen.map((z) => (
          <Row
            key={z.tag.id}
            title={`${tagLabel(z.tag.datum)} ${z.tag.ort?.name ?? ''}`}
            sub={[z.tag.titel, z.fest ? 'fest gebucht' : 'Schätzung'].filter(Boolean).join(' · ')}
            right={spanne(z.von, z.bis)}
            to={`/reise/${reise.id}/tag/${z.tag.id}`}
          />
        ))}
      </List>
      {plan.kostenHinweis ? <p className="muted small fussnote">{plan.kostenHinweis}</p> : null}
    </>
  );
}

function Infos({ reise }: { reise: Reise }) {
  const plan = reise.plan!;
  const backups = plan.tage.filter((t) => t.backup);
  return (
    <>
      {plan.hinweis ? <Text text={plan.hinweis} /> : null}
      {plan.vorbereitung?.length ? (
        <>
          <h3 className="unter">Vorbereitung</h3>
          <HakenListe reiseId={reise.id} bereich={{ art: 'vorbereitung' }} items={plan.vorbereitung} />
        </>
      ) : null}
      {reise.packliste.length ? (
        <>
          <h3 className="unter">Packliste</h3>
          <HakenListe reiseId={reise.id} bereich={{ art: 'packliste' }} items={reise.packliste} />
        </>
      ) : null}
      {plan.infos?.length ? (
        <>
          <h3 className="unter">Gut zu wissen</h3>
          <div className="infos">
            {plan.infos.map((i, n) => (
              <p key={n}>
                {i.titel ? <b>{i.titel}: </b> : null}
                {i.text}
              </p>
            ))}
          </div>
        </>
      ) : null}
      {backups.length ? (
        <>
          <h3 className="unter">Backup-Pläne</h3>
          <List>
            {backups.map((t) => (
              <Row
                key={t.id}
                title={`${t.ort?.name ?? tagLabel(t.datum)}: ${t.backup!.titel}`}
                sub={[t.backup!.text, t.backup!.kosten].filter(Boolean).join(' · ')}
                to={`/reise/${reise.id}/tag/${t.id}`}
              />
            ))}
          </List>
        </>
      ) : null}
    </>
  );
}
