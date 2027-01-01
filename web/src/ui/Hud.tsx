import { lazy, Suspense, useEffect, useRef } from 'react';
import { t } from '../engine/i18n.js';
import { openExplore, pause, toggleMute, waveHand } from '../engine/game.js';
import { useUI } from '../store';
import { w } from '../world/words';
import { ACTION_ICON, Icon } from './Icons';

const Companion = lazy(() => import('./Companion'));
const Voice = lazy(() => import('./Voice'));

/**
 * Everything on screen during play. The aiming ring, kite gauge, direction arrow and joystick knob move every
 * frame, so the engine writes to those nodes directly and React leaves them alone.
 */
export function Hud() {
  const s = useUI(), task = useRef<HTMLDivElement>(null), icon = useRef('talk'), label = useRef('');
  useEffect(() => { const e = task.current; if (!e) return; e.classList.add('new'); const id = setTimeout(() => e.classList.remove('new'), 350); return () => clearTimeout(id); }, [s.task, s.taskCount]);
  if (s.action) { icon.current = ACTION_ICON[s.action] ?? 'hand'; label.current = t(s.action); }
  return (
    <div id="hud" hidden={!s.hud}>
      <div id="top">
        <div id="task" ref={task}><span id="tasktext">{s.task ? t(s.task) : ''}</span><b id="taskn">{s.taskCount}</b></div>
        <div id="tools">
          <button id="pause" className="ic" aria-label={t('paused')} onClick={pause}><svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14" /></svg></button>
          {s.place && <button id="globe" aria-label={w('explore', s.tongue)} onClick={openExplore}><Icon name="globe" /></button>}
          <div id="gold" hidden={!!s.place}><Icon name="flower" /><b id="goldn">{s.marigolds}/12</b></div>
          <button id="mute" className="ic" aria-label={t('sound')} aria-pressed={s.muted} onClick={toggleMute}><Icon name={s.muted ? 'mute' : 'sound'} /></button>
          {s.children > 0 && <div id="social">{s.voiceReady && <Suspense><Voice /></Suspense>}<button id="wave" aria-label={`${t('o_wave')}. ${t('o_here', { n: s.children })}`} onClick={waveHand}><Icon name="hand" /><b>{s.children}</b></button></div>}
        </div>
      </div>
      <div id="edge"><svg viewBox="0 0 40 40"><path d="M20 3 34 24H25v12H15V24H6z" /></svg><b /></div>
      <Toast /><div id="count" />
      <div id="gauge"><i id="zone" /><b id="needle" /><span id="lift"><i /></span></div>
      <div id="ring"><svg viewBox="-50 -50 100 100"><circle r="16" className="aim" /><circle r="45" id="rr" /></svg></div>
      <div id="stick" hidden={s.controls !== 'all'}><i /></div>
      {s.phase === 'play' && s.free && s.hud && s.controls === 'all' && <Suspense><Companion /></Suspense>}
      <button id="jump" className="pad" aria-label={t('jump')} hidden={s.controls === 'none'}><Icon name="jump" /></button>
      <button id="act" className={s.action ? 'pad on' : 'pad'} aria-label={s.action ? t(s.action) : undefined}><Icon name={icon.current} /><span id="actl">{label.current}</span></button>
    </div>
  );
}

function Toast() {
  const toast = useUI(s => s.toast), last = useRef({ text: '', small: false }); if (toast) last.current = toast; // keep the words while they fade out
  return <div id="toast" role="status" className={`${toast ? 'on' : ''}${last.current.small ? ' small' : ''}`}>{last.current.text}</div>;
}
