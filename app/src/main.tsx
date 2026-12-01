import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { Fehlergrenze } from './components/Fehlergrenze';
import { persistenterSpeicher } from './store/store';
import './styles.css';

registerSW({ immediate: true });
persistenterSpeicher();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Fehlergrenze>
      <App />
    </Fehlergrenze>
  </StrictMode>,
);
