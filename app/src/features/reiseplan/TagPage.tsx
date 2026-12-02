import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Card, Page, Section } from '../../components/ui';
import { landName } from '../../data/laender';
import { inEuro, punktZeit, tagLabel, zeitfensterText } from '../../lib/reiseplan';
import { useDaten } from '../../store/store';
import { ART_ICON, betragText, BUCHUNG, BuchungChip, euro, Text } from './anzeige';
import { notizenTagLink, offenInNotizen } from '../../lib/notizen';
import { NotizenKnopf } from './NotizenKnopf';
import { useNotizen } from './useNotizen';

/** Tagesplan: Beschreibung, Ablauf, Checkliste, Buchung, Kosten, Backup. */
export default function TagPage() {
  const { id, tagId } = useParams();
  const nav = useNavigate();
  const daten = useDaten();
  const notizen = useNotizen();
  const reise = useMemo(() => daten.reisen.find((r) => r.id === id && !r.geloescht), [daten, id]);
  const tage = reise?.plan?.tage ?? [];
  const i = tage.findIndex((t) => t.id === tagId);
  const t = tage[i];

  if (!reise || !t) {
    return (
      <Page title="Tag" zurueck>
        <p>Diesen Tag gibt es im Plan nicht (mehr).</p>
      </Page>
    );
  }
  const plan = reise.plan!;
  const vorher = tage[i - 1];
  const nachher = tage[i + 1];
  const zf = zeitfensterText(t);
  const b = t.buchung;

  return (
    <Page
      title={`${tagLabel(t.datum)} ${t.ort?.name ?? (t.art === 'seetag' ? 'Seetag' : '')}`}
      zurueck={`/reise/${reise.id}`}
      aktion={
        <button onClick={() => nav(`/reise/${reise.id}/tag/${t.id}/bearbeiten`)} aria-label="Tag bearbeiten">
          ✎
        </button>
      }
    >
      <div className="tag-kopf">
        <span className="tag-icon">{ART_ICON[t.art]}</span>
        <div>
          <h2 style={{ margin: 0 }}>{t.art === 'seetag' ? 'Seetag' : (t.titel ?? t.ort?.name)}</h2>
          <span className="muted">
            {[t.ort ? landName(t.ort.land) : '', zf].filter(Boolean).join(' · ')}
          </span>
        </div>
      </div>
      {t.kurz ? <p className="lead">{t.kurz}</p> : null}

      {b && b.status !== 'keine' ? (
        <Card kind={b.status === 'gebucht' ? 'soft' : 'warn'}>
          <div className="tag-sub" style={{ marginBottom: 4 }}>
            <b>Buchung</b>
            <BuchungChip tag={t} />
          </div>
          {[b.anbieter, b.preis ? `${betragText(b.preis)}${b.proPerson ? ' pro Person' : ' gesamt'}` : ''].filter(Boolean).join(' · ')}
          {b.hinweis ? <div className="small">{b.hinweis}</div> : null}
        </Card>
      ) : b?.status === 'keine' ? (
        <p className="muted small">{BUCHUNG.keine.label}{b.hinweis ? ` · ${b.hinweis}` : ''}</p>
      ) : null}

      {t.beschreibung ? <Text text={t.beschreibung} /> : null}

      {t.ablauf.length ? (
        <>
          <Section title="Grober Ablauf" />
          <div className="ablauf">
            {t.ablauf.map((p) => (
              <div key={p.id} className={`ablauf-punkt ${p.nurZuZweit ? 'zu-zweit' : ''}`}>
                <span className="ablauf-zeit">{punktZeit(p)}</span>
                <span>
                  {p.nurZuZweit ? '❤️ ' : ''}
                  {p.text}
                </span>
              </div>
            ))}
          </div>
        </>
      ) : null}

      <div style={{ marginTop: 14 }}>
        <NotizenKnopf href={notizenTagLink(reise, t)} label="☑️ Checkliste in Notizen" offen={offenInNotizen(notizen, reise.id, t.id)} />
      </div>

      {t.kosten ? (
        <>
          <Section title="Kosten (Schätzung pro Person)" />
          <p>
            {betragText(t.kosten.von)}
            {t.kosten.bis ? `–${betragText(t.kosten.bis)}` : ''}
            {t.kosten.von.waehrung !== 'EUR' && inEuro(t.kosten.von, plan) !== undefined ? (
              <span className="muted"> · ca. {euro(inEuro(t.kosten.von, plan)!)}</span>
            ) : null}
            {t.kosten.text ? <span className="muted small" style={{ display: 'block' }}>{t.kosten.text}</span> : null}
          </p>
        </>
      ) : null}

      {t.backup ? (
        <>
          <Section title="Backup, falls der Ausflug ausfällt" />
          <Card kind="soft">
            <b>{t.backup.titel}</b>
            {t.backup.text ? <div>{t.backup.text}</div> : null}
            {t.backup.kosten ? <div className="muted small">{t.backup.kosten}</div> : null}
          </Card>
        </>
      ) : null}

      <div className="btn-row" style={{ marginTop: 18 }}>
        <Button kind="secondary" disabled={!vorher} onClick={() => vorher && nav(`/reise/${reise.id}/tag/${vorher.id}`, { replace: true })}>
          ‹ {vorher ? tagLabel(vorher.datum) : ''}
        </Button>
        <Button kind="secondary" disabled={!nachher} onClick={() => nachher && nav(`/reise/${reise.id}/tag/${nachher.id}`, { replace: true })}>
          {nachher ? tagLabel(nachher.datum) : ''} ›
        </Button>
      </div>
    </Page>
  );
}
