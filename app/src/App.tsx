import { HashRouter, NavLink, Route, Routes } from 'react-router-dom';
import { Button } from './components/ui';
import { NAME, PERSONEN } from './core/typen';
import KartePage from './features/karte/KartePage';
import MehrPage from './features/mehr/MehrPage';
import ReisePage from './features/reisen/ReisePage';
import ReisenPage from './features/reisen/ReisenPage';
import { setzeEinstellungen, useEinstellungen } from './store/store';

const TABS = [
  { to: '/', ico: '🌍', label: 'Karte', end: true },
  { to: '/reisen', ico: '🧳', label: 'Reisen', end: false },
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
  const { ich } = useEinstellungen();
  if (!ich) return <Start />;
  return (
    <HashRouter>
      <div className="app">
        <Routes>
          <Route path="/" element={<KartePage />} />
          <Route path="/reisen" element={<ReisenPage />} />
          <Route path="/reise/:id" element={<ReisePage />} />
          <Route path="/mehr" element={<MehrPage />} />
          <Route path="*" element={<KartePage />} />
        </Routes>
        <nav className="nav">
          {TABS.map((t) => (
            <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => (isActive ? 'active' : '')}>
              <span className="ico">{t.ico}</span>
              {t.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </HashRouter>
  );
}
