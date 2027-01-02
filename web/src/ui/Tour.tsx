import { useEffect } from 'react';
import { input } from '../engine/ui.js';
import { S } from '../engine/game.js';
import { t } from '../engine/i18n.js';
import { store } from '../storage';
import { setUI, useUI } from '../store';
import { Icon } from './Icons';

const STEPS = ['move', 'look', 'jump', 'act'] as const, ICON = ['play', 'globe', 'jump', 'hand'];
/** The first lesson: one sentence at a time, and doing it brings the next one. */
export default function Tour({ step }: { step: number }) {
  useUI(s => s.lang); const next = () => { if (step >= STEPS.length - 1) { store.set('tour', 1); setUI({ tour: null }); } else setUI({ tour: step + 1 }); };
  useEffect(() => {
    const x = S.player.pos.x, z = S.player.pos.z; let yaw = S.yaw, turned = 0, acted = false, done = false;
    const id = setInterval(() => { if (done) return; const P = S.player.pos; if (input.dragT > 0) turned += Math.abs(S.yaw - yaw); yaw = S.yaw; if (step === 3 && input.held && document.querySelector('#act.on, #talk p')) acted = true; if (step === 0 ? Math.hypot(P.x - x, P.z - z) > 1.6 : step === 1 ? turned > .25 : step === 2 ? P.y > .25 : acted) { done = true; setTimeout(next, 350); } }, 80);
    return () => clearInterval(id);
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div id="tour" role="status" className={`step${step}`}><Icon name={ICON[step]!} /><p>{t('u_' + STEPS[step])}</p><button id="tourok" className="line" onClick={next}>{t('u_ok')}</button></div>;
}
