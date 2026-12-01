import { useEffect, useState } from 'react';
import type { Station } from '../../core/typen';
import { brauchtSeewege } from '../../lib/route';
import { ladeSeewege, type Seewege } from '../../lib/seewege';

/** Lädt das Seewegenetz nur, wenn die Route Schiff- oder Fährabschnitte hat. */
export function useSeewege(stationen: Station[]): Seewege | null {
  const [netz, setNetz] = useState<Seewege | null>(null);
  const brauch = brauchtSeewege(stationen);
  useEffect(() => {
    if (brauch && !netz) ladeSeewege().then(setNetz);
  }, [brauch, netz]);
  return brauch ? netz : null;
}
