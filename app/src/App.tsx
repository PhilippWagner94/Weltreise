import { useEffect } from 'react';
import { HashRouter, NavLink, Route, Routes } from 'react-router-dom';
import { Button } from './components/ui';
import { NAME, PERSONEN } from './core/typen';
import KartePage from './features/karte/KartePage';
import MehrPage from './features/mehr/MehrPage';
import ReiseDetailPage from './features/reisen/ReiseDetailPage';
import ReisePage from './features/reisen/ReisePage';
import ReisenPage from './features/reisen/ReisenPage';
import StatistikPage from './features/statistik/StatistikPage';
import RueckblickPage from './features/statistik/RueckblickPage';
import TagPage from './features/reiseplan/TagPage';
import TagBearbeitenPage from './features/reiseplan/TagBearbeitenPage';
import WuenschePage from './features/wuensche/WuenschePage';
import AusgabenPage from './features/unterwegs/AusgabenPage';
import TagebuchPage from './features/unterwegs/TagebuchPage';
import { setzeEinstellungen, useEinstellungen } from './store/store';
import { starteAutoSync, tageBisAblauf, useSync } from './store/sync';

const TABS = [
  { to: '/', ico: '🌍', label: 'Karte', end: true },
  { to: '/reisen', ico: '🧳', label: 'Reisen', end: false },
  { to: '/wuensche', ico: '✨', label: 'Wünsche', end: false },
  { to: '/statistik', ico: '📊', label: 'Statistik', end: false },
  { to: '/mehr', ico: '⚙️', label: 'Mehr', end: false },
];

/** Beim ersten Öffnen: Wer benutzt dieses Handy? */
function Start() {
  return (
    <div className="start">
      <h1>🌍 Weltreise</h1>
      <p>Unsere Reisen auf einer gemeinsamen Karte. Wer benutzt dieses Handy?</p>
      {PERSONEN.map((p) => (
        <Button key={p} block onClick={() => setzeEinstellungen({ ich: p })}>
          Ich bin {NAME[p]}
        </Button>
      ))}
    </div>
  );
}

export default function App() {
  const { ich, token, tokenAblauf } = useEinstellungen();
  const sync = useSync();
  useEffect(() => {
    if (ich) starteAutoSync();
  }, [ich]);
  if (!ich) return <Start />;
  const tage = tageBisAblauf(tokenAblauf);
  const warnung = sync.status === 'fehler' || (token && tage !== undefined && tage <= 30);
  return (
    <HashRouter>
      <div className="app">
        <Routes>
          <Route path="/" element={<KartePage />} />
          <Route path="/reisen" element={<ReisenPage />} />
          <Route path="/reise/neu" element={<ReisePage />} />
          <Route path="/reise/:id" element={<ReiseDetailPage />} />
          <Route path="/reise/:id/bearbeiten" element={<ReisePage />} />
          <Route path="/reise/:id/tag/:tagId" element={<TagPage />} />
          <Route path="/reise/:id/tag/:tagId/bearbeiten" element={<TagBearbeitenPage />} />
          <Route path="/reise/:id/ausgaben" element={<AusgabenPage />} />
          <Route path="/reise/:id/tagebuch" element={<TagebuchPage />} />
          <Route path="/wuensche" element={<WuenschePage />} />
          <Route path="/statistik" element={<StatistikPage />} />
          <Route path="/rueckblick/:jahr" element={<RueckblickPage />} />
          <Route path="/mehr" element={<MehrPage />} />
          <Route path="*" element={<KartePage />} />
        </Routes>
        <nav className="nav">
          {TABS.map((t) => (
            <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => (isActive ? 'active' : '')}>
              <span className="ico">{t.to === '/mehr' && warnung ? '⚠️' : t.ico}</span>
              {t.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </HashRouter>
  );
}
