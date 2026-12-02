import { useEffect, useState } from 'react';
import { leseNotizen, NOTIZEN_SPEICHER, type NotizenStand } from '../../lib/notizen';

/**
 * Stand der Notizen-App (nur lesen). Wird neu gelesen, wenn Notizen in einem anderen Tab speichert
 * oder wenn man aus Notizen zurück in Weltreise wechselt. Auf dem iPhone meist null.
 */
export function useNotizen(): NotizenStand | null {
  const [z, setZ] = useState<NotizenStand | null>(() => leseNotizen());
  useEffect(() => {
    const neu = () => setZ(leseNotizen());
    const beiSpeicher = (e: StorageEvent) => e.key === NOTIZEN_SPEICHER && neu();
    const beiSichtbar = () => document.visibilityState === 'visible' && neu();
    window.addEventListener('storage', beiSpeicher);
    window.addEventListener('focus', neu);
    document.addEventListener('visibilitychange', beiSichtbar);
    return () => {
      window.removeEventListener('storage', beiSpeicher);
      window.removeEventListener('focus', neu);
      document.removeEventListener('visibilitychange', beiSichtbar);
    };
  }, []);
  return z;
}
