import { useEffect, useState } from 'react';
import { t } from '../engine/i18n.js';
import { useUI } from '../store';

export function Loading() {
  const { phase, progress, failed } = useUI(); const ready = phase !== 'loading';
  const [gone, setGone] = useState(false);
  useEffect(() => { if (!ready) return; const id = setTimeout(() => setGone(true), 750); return () => clearTimeout(id); }, [ready]);
  if (gone) return null;
  return <div id="load" style={{ opacity: ready ? 0 : 1 }}><h1>{t('title')}</h1><p id="loadt" role="status">{t(failed ? 'nogl' : 'loading')}</p><div className="bar"><i id="bar" style={{ width: `${progress * 100}%` }} /></div></div>;
}
