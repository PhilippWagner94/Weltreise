import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChipAuswahl, Empty, List, Page, Row } from '../../components/ui';
import { normalisiere, landName } from '../../data/laender';
import { reiseLaender } from '../../lib/kategorien';
import { sichtbareReisen, useDaten } from '../../store/store';
import { reiseUntertitel } from './anzeige';

type Filter = 'alle' | 'zusammen' | 'geplant' | 'individuell' | 'franzi' | 'philipp';

export default function ReisenPage() {
  const daten = useDaten();
  const nav = useNavigate();
  const [filter, setFilter] = useState<Filter>('alle');
  const [suche, setSuche] = useState('');

  const reisen = useMemo(() => {
    const q = normalisiere(suche);
    return sichtbareReisen(daten).filter((r) => {
      const beide = r.personen.length === 2;
      if (filter === 'geplant' && r.status !== 'geplant') return false;
      if (filter !== 'geplant' && filter !== 'alle' && r.status !== 'war') return false;
      if (filter === 'zusammen' && !beide) return false;
      if (filter === 'individuell' && beide) return false;
      if ((filter === 'franzi' || filter === 'philipp') && (beide || !r.personen.includes(filter))) return false;
      if (q && !normalisiere([r.titel, ...reiseLaender(r).map(landName)].join(' ')).includes(q)) return false;
      return true;
    });
  }, [daten, filter, suche]);

  return (
    <Page
      title="Reisen"
      aktion={
        <button aria-label="Reise eintragen" onClick={() => nav('/reise/neu')}>
          ＋ Neu
        </button>
      }
    >
      <ChipAuswahl<Filter>
        wert={filter}
        onChange={setFilter}
        optionen={[
          { value: 'alle', label: 'Alle' },
          { value: 'zusammen', label: 'Zusammen' },
          { value: 'geplant', label: 'Geplant' },
          { value: 'individuell', label: 'Individuell' },
          { value: 'franzi', label: 'Nur Franzi' },
          { value: 'philipp', label: 'Nur Philipp' },
        ]}
      />
      <div className="field" style={{ marginTop: 10 }}>
        <input type="search" placeholder="Suchen nach Titel oder Land" value={suche} onChange={(e) => setSuche(e.target.value)} />
      </div>
      {reisen.length ? (
        <List>
          {reisen.map((r) => (
            <Row key={r.id} title={r.titel} sub={reiseUntertitel(r)} to={`/reise/${r.id}`} />
          ))}
        </List>
      ) : (
        <Empty>{daten.reisen.length ? 'Keine Reise passt zum Filter.' : 'Noch keine Reisen. Tippe auf „＋ Neu“ oder lies unter „Mehr“ eine Datei ein.'}</Empty>
      )}
    </Page>
  );
}
