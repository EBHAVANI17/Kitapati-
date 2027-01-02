import { useEffect, useState } from 'react';
import { pause } from '../engine/game.js';
import { t } from '../engine/i18n.js';
import { moreTime, spend, useRest } from '../kid/allow';
import { ui, useUI } from '../store';
import { Gate } from './Gate';

const EVERY = 10;
/** Counts play time and asks for a break when the limit set by a grown-up is reached. */
export function Rest() {
  const over = useRest(s => s.over), [asking, setAsking] = useState(false); useUI(s => s.lang);
  useEffect(() => { const id = setInterval(() => { const u = ui(); if (!document.hidden && !u.paused && ['fly', 'play'].includes(u.phase)) spend(EVERY); }, EVERY * 1000); return () => clearInterval(id); }, []);
  useEffect(() => { if (over) pause(); else setAsking(false); }, [over]);
  if (!over) return null;
  return <section id="rest" role="alertdialog" aria-modal="true" aria-labelledby="restt"><div className="card"><h2 id="restt">{t('pa_rest')}</h2><p>{t('pa_restwhy')}</p>{asking ? <Gate onBack={() => setAsking(false)} onPass={moreTime} button={t('pa_more')} /> : <button id="more" className="line" onClick={() => setAsking(true)}>{t('pa_more')}</button>}</div></section>;
}
