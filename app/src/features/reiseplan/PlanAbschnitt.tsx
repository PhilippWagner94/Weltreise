import { useState } from 'react';
import { ChipAuswahl, Empty, List, Row, Section } from '../../components/ui';
import type { Reise } from '../../core/typen';
import { kosten, offeneBuchungen, tagLabel, zeitfensterText } from '../../lib/reiseplan';
import { notizenListeLink, notizenReiseLink, offenInNotizen, type NotizenStand } from '../../lib/notizen';
import { NotizenKnopf } from './NotizenKnopf';
import { useNotizen } from './useNotizen';
import { ART_ICON, BuchungChip, euro, Text } from './anzeige';

type Ansicht = 'tage' | 'offen' | 'kosten' | 'infos';

/** Der Ablaufplan einer Reise: Tage, offene Punkte, Kosten, Infos. */
export function PlanAbschnitt({ reise }: { reise: Reise }) {
  const plan = reise.plan!;
  const offen = offeneBuchungen(reise);
  const notizen = useNotizen();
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
        {ansicht === 'tage' ? <Tage reise={reise} notizen={notizen} /> : null}
        {ansicht === 'offen' ? <Offen reise={reise} notizen={notizen} /> : null}
        {ansicht === 'kosten' ? <Kosten reise={reise} /> : null}
        {ansicht === 'infos' ? <Infos reise={reise} notizen={notizen} /> : null}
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

function Tage({ reise, notizen }: { reise: Reise; notizen: NotizenStand | null }) {
  return (
    <List>
      {reise.plan!.tage.map((t) => {
        const kurz = t.art === 'seetag' ? 'Seetag' : [t.ort?.name, zeitfensterText(t)].filter(Boolean).join(' · ');
        // offene Punkte stehen jetzt in Notizen; ohne deren Speicher (iPhone) keine Zahl
        const offen = offenInNotizen(notizen, reise.id, t.id);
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

/** Offen: nur noch Buchungen, die nicht fest sind. Checklisten liegen in Notizen. */
function Offen({ reise, notizen }: { reise: Reise; notizen: NotizenStand | null }) {
  const buchungen = offeneBuchungen(reise);
  return (
    <>
      <NotizenKnopf href={notizenReiseLink(reise)} label="☑️ Checklisten in Notizen" offen={offenInNotizen(notizen, reise.id)} />
      {buchungen.length ? (
        <>
          <h3 className="unter">Buchungen noch nicht fest</h3>
          <List>
            {buchungen.map((t) => (
              <Row
                key={t.id}
                title={`${tagLabel(t.datum)} ${t.ort?.name ?? ''}`}
                sub={
                  <span className="tag-sub">
                    {t.titel}
                    <BuchungChip tag={t} />
                  </span>
                }
                to={`/reise/${reise.id}/tag/${t.id}`}
              />
            ))}
          </List>
        </>
      ) : (
        <Empty>Alle Buchungen sind fest. 🎉</Empty>
      )}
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

function Infos({ reise, notizen }: { reise: Reise; notizen: NotizenStand | null }) {
  const plan = reise.plan!;
  const backups = plan.tage.filter((t) => t.backup);
  return (
    <>
      {plan.hinweis ? <Text text={plan.hinweis} /> : null}
      <h3 className="unter">Vorbereitung und Packliste</h3>
      <div className="notizen-knoepfe">
        <NotizenKnopf href={notizenListeLink(reise, 'vorbereitung')} label="📋 Vorbereitung in Notizen" offen={offenInNotizen(notizen, reise.id, 'vorbereitung')} />
        <NotizenKnopf href={notizenListeLink(reise, 'packliste')} label="🧳 Packliste in Notizen" offen={offenInNotizen(notizen, reise.id, 'packliste')} />
      </div>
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
