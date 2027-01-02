import { play } from './audio.js';
import { ui, setUI } from '../store';
export const $ = i => document.getElementById(i);

export const input = { x: 0, y: 0, lx: 0, ly: 0, jump: false, act: false, held: false, pad: -1, dragT: 0, keys: {} };
export function initInput(canvas) {
  const st = $('stick'), knob = st.firstElementChild; let sid = null, lid = null, sx = 0, sy = 0, px = 0, py = 0;
  const move = e => { let x = (e.clientX - sx) / 48, y = (e.clientY - sy) / 48; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } input.x = x; input.y = y; knob.style.transform = `translate(${x * 34}px,${y * 34}px)`; };
  const end = e => { if (e.pointerId === sid) { sid = null; input.x = input.y = 0; knob.style.transform = ''; st.style.transform = ''; } if (e.pointerId === lid) lid = null; };
  canvas.addEventListener('pointerdown', e => { const w = innerWidth, h = innerHeight; canvas.setPointerCapture(e.pointerId); if (sid === null && e.clientX < w * .48 && e.clientY > h * .52 && ui().hud) { sid = e.pointerId; const r = st.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; if (Math.hypot(e.clientX - cx, e.clientY - cy) < 74) { sx = cx; sy = cy; } else { sx = e.clientX; sy = e.clientY; st.style.transform = `translate(${sx - cx}px,${sy - cy}px)`; } move(e); } else if (lid === null) { lid = e.pointerId; px = e.clientX; py = e.clientY; } });
  canvas.addEventListener('pointermove', e => { if (e.pointerId === sid) move(e); else if (e.pointerId === lid) { input.lx += e.clientX - px; input.ly += e.clientY - py; px = e.clientX; py = e.clientY; } });
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  const A = $('act'); A.addEventListener('pointerdown', e => { e.preventDefault(); A.setPointerCapture(e.pointerId); A.classList.add('down'); input.held = true; if (ui().action) { input.act = true; play('tap'); } }); for (const n of ['pointerup', 'pointercancel']) A.addEventListener(n, () => { A.classList.remove('down'); input.held = false; });
  A.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') e.preventDefault(); });
  $('jump').addEventListener('pointerdown', e => { e.preventDefault(); input.jump = true; });
  const K = { w: 'u', arrowup: 'u', s: 'd', arrowdown: 'd', a: 'l', arrowleft: 'l', d: 'r', arrowright: 'r' };
  addEventListener('keydown', e => { if (e.repeat) return; const k = e.key.toLowerCase(); if (K[k]) input.keys[K[k]] = 1; if (k === ' ') input.jump = true; if (ui().pads && k >= '1' && k <= String(ui().pads.items.length)) input.pad = k - 1; if (k === 'e' || k === 'enter') { input.held = true; if (ui().talk) ui().advance?.(); else if (ui().action) input.act = true; } });
  addEventListener('keyup', e => { const k = e.key.toLowerCase(); if (K[k]) input.keys[K[k]] = 0; if (k === 'e' || k === 'enter') input.held = false; });
  addEventListener('blur', () => { input.keys = {}; input.held = false; input.x = input.y = 0; }); addEventListener('contextmenu', e => e.preventDefault());
}
export const axis = () => { const k = input.keys, x = input.x + (k.r || 0) - (k.l || 0), y = input.y + (k.d || 0) - (k.u || 0) - (input.run || 0), m = Math.max(1, Math.hypot(x, y)); return [x / m, y / m]; };

let taskKey = null;
/** Text is kept as keys so that changing language mid-game re-translates it. */
export const retell = () => { const a = (taskKey || '|').split('|'); taskKey = null; setTask(a[0], a[1]); };
export const setTask = (k, n = '') => { const nk = k + '|' + n; if (nk === taskKey) return; taskKey = nk; setUI({ task: k, taskCount: n }); };
export const setAct = k => { if ((k || null) !== ui().action) setUI({ action: k || null }); };
let tt; export const hideToast = () => { clearTimeout(tt); if (ui().toast) setUI({ toast: null }); };
export const toast = (text, ms = 1500, small = false) => { clearTimeout(tt); setUI({ toast: { text, small } }); if (ms) tt = setTimeout(hideToast, ms); };
export const setControls = on => setUI({ controls: on === true ? 'all' : on || 'none' });
