import { useEffect, useState } from 'react';
import { LANGS, lang, t } from '../engine/i18n.js';
import { arrangeYard, closePanel, dressUp, lookAtYard, travel } from '../engine/game.js';
import { play } from '../engine/audio.js';
import { CLOTH, EXTRA_AFTER, SKINS } from '../engine/wardrobe.js';
import { allow, useAllowed, type Door } from '../kid/allow';
import { giftCount, giftWaiting, keepsake, littleThings, openGift, setHome, setLook, useDay, useMine, type Little } from '../kid/treasures';
import policy from '../kid/privacy.md?raw';
import { api, token } from '../online/api';
import { useUI } from '../store';
import { countryName, flag } from '../world/countries';
import { SPOTS, THINGS } from '../world/home';
import { PEOPLE, story } from '../world/people';
import { Choice } from './Choice';
import { Gate } from './Gate';
import { KEEPSAKES } from '../engine/five.js';

const num = (n: number) => new Intl.NumberFormat(lang()).format(n), tongueOf = () => lang() ?? 'en', here = () => LANGS.indexOf(tongueOf());
/** The child's own pages and the corner for parents; only what is open is on the screen. */
export default function Panels() { const panel = useUI(s => s.panel); useUI(s => s.lang); return panel === 'me' ? <Me /> : panel === 'home' ? <Home /> : panel === 'gifts' ? <Gifts /> : panel === 'parents' ? <Parents /> : null; }
const swap = (code: string, i: number, v: number) => code.split('.').map((x, k) => k === i ? String(v) : x).join('.'), at = (code: string, i: number) => Number(code.split('.')[i]);
const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
const PARTS = ['top', 'bottom', 'trim', 'pattern', 'skin', 'extra'];

function Me() {
  const look = useMine(s => s.look), gifts = useMine(giftCount), [part, setPart] = useState(0), now = at(look, part);
  useEffect(() => { dressUp(part === 5 && now === 5); }, [look, part]); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (v: number) => { play('pop'); setLook(swap(look, part, v)); }, colours = part < 3 ? CLOTH : part === 4 ? SKINS : null;
  return <section id="me" className="drawer" role="dialog" aria-modal="true" aria-labelledby="met"><div className="sheet">
    <header><h2 id="met">{t('p_me')}</h2><button id="panelx" className="main" onClick={closePanel}>{t('done')}</button></header>
    <Choice id="parts" label={t('p_me')} value={String(part)} onPick={v => setPart(+v)} options={PARTS.map((p, i) => ({ value: String(i), label: t('w_' + p) }))} />
    <div id="choices" role="radiogroup" aria-label={t(`w_${PARTS[part]}`)}>
      {part < 5 && <button role="radio" aria-checked={now === 0} data-v={0} onClick={() => pick(0)}>{t('w_village')}</button>}
      {colours?.map((c: number, i: number) => <button key={c} className="dot" role="radio" aria-checked={now === i + 1} data-v={i + 1} aria-label={num(i + 1)} style={{ background: hex(c) }} onClick={() => pick(i + 1)} />)}
      {part === 3 && [0, 1, 2, 3, 4].map(i => <button key={i} role="radio" aria-checked={now === i + 1} data-v={i + 1} onClick={() => pick(i + 1)}>{t('w_' + i)}</button>)}
      {part === 5 && EXTRA_AFTER.map((n: number, i: number) => <button key={i} role="radio" aria-checked={now === i} data-v={i} disabled={gifts < n} onClick={() => pick(i)}>{t('x_' + i)}{gifts < n && <small>{t('later', { n: num(n) })}</small>}</button>)}
    </div>
  </div></section>;
}

function Home() {
  const home = useMine(s => s.home), gifts = useMine(giftCount), [spot, setSpot] = useState(0), now = at(home, spot);
  useEffect(() => { arrangeYard(); lookAtYard(spot); }, [home, spot]);
  return <section id="home" className="drawer" role="dialog" aria-modal="true" aria-labelledby="homet"><div className="sheet">
    <header><h2 id="homet">{t('p_home')}</h2><button id="panelx" className="main" onClick={closePanel}>{t('done')}</button></header><p>{t('h_pick')}</p>
    <Choice id="spots" label={t('p_home')} value={String(spot)} onPick={v => setSpot(+v)} options={SPOTS.map((_, i) => ({ value: String(i), label: num(i + 1) }))} />
    <div id="choices" role="radiogroup" aria-label={t('p_home')}>{[{ after: 0 }, ...THINGS].map(({ after }, i) => <button key={i} role="radio" aria-checked={now === i} data-v={i} disabled={gifts < after} onClick={() => { play('pop'); setHome(swap(home, spot, i)); }}>{t(i ? 'i_' + i : 'x_0')}{gifts < after && <small>{t('later', { n: num(after) })}</small>}</button>)}</div>
  </div></section>;
}

function Gifts() {
  const m = useMine(), day = useDay(), { tongue, free, phase, place } = useUI(), [fresh, setFresh] = useState(false), n = giftCount(m), waiting = giftWaiting(m), i = here(), { person, country } = littleThings(), can = phase === 'title' || free, last = n ? keepsake(n) : null;
  const go = (code: string, id?: string) => { closePanel(); void travel(place?.kind ?? 'village', code, id); };
  const little = (id: Little, text: string, run?: () => void) => <li key={id} data-v={id} className={day.done.includes(id) ? 'done' : undefined}><span>{text}</span>{day.done.includes(id) ? <b aria-hidden="true">✓</b> : run && can && <button className="line" onClick={run}>{t('a_play')}</button>}</li>;
  return <section id="gifts" className="page" role="dialog" aria-modal="true" aria-labelledby="giftst"><header><h2 id="giftst">{t('p_gifts')}</h2><button id="panelx" className="line" onClick={closePanel}>{t('close')}</button></header><div className="body">
    <div id="gift" className={fresh ? 'fresh' : undefined}><h3>{t('g_today')}</h3>{waiting ? <><i aria-hidden="true">🎁</i><button id="giftopen" className="main" onClick={() => { openGift(); setFresh(true); play('win'); }}>{t('g_open')}</button></> : last && <><i aria-hidden="true">{last.icon}</i><b role="status">{last.names[i]}</b><p className="hint">{t('g_tomorrow')}</p></>}</div>
    <h3>{t('g_little')}</h3><ul id="little">{little('meet', t('g_meet', { n: story(person.id, tongueOf()).name }), () => go(person.country, person.id))}{little('go', `${flag(country)} ${t('g_go', { n: countryName(country, tongue) })}`, () => go(country))}{little('play', t('g_play'))}</ul>
    <h3>{t('g_things')} · {num(Math.min(n, KEEPSAKES.length))}/{num(KEEPSAKES.length)}</h3><ul id="things">{KEEPSAKES.map((k, j) => <li key={k.icon} className={j < n ? undefined : 'none'}><i aria-hidden="true">{j < n ? k.icon : '?'}</i><span>{j < n ? k.names[i] : ''}</span></li>)}</ul>
    <h3>{t('g_stamps')} · {num(m.stamps.length)}</h3>{m.stamps.length ? <ul id="stamps">{m.stamps.map(c => <li key={c}><i aria-hidden="true">{flag(c)}</i><span lang={tongue}>{countryName(c, tongue)}</span></li>)}</ul> : <p className="hint">{t('g_nostamps')}</p>}
    {m.made.length > 0 && <><h3>{t('g_made')} · {num(m.made.length)}/{num(PEOPLE.length)}</h3><ul id="made">{m.made.map(id => <li key={id}><b>{story(id, tongueOf()).name}</b><span>{t('m_' + id)}</span></li>)}</ul></>}
    {m.trees.length > 0 && <p id="trees">🌳 {t('g_trees', { n: num(m.trees.length) })}</p>}
  </div></section>;
}

const OFFLINE = import.meta.env.VITE_API_URL === 'none', MINUTES = [0, 20, 30, 45, 60, 90];
function Parents() {
  const a = useAllowed(), [inside, setInside] = useState(false), [page, setPage] = useState<'main' | 'policy' | 'wipe'>('main'), [trouble, setTrouble] = useState(false), [busy, setBusy] = useState(false);
  const row = (d: Door) => <label key={d} className="tick"><input id={`allow-${d}`} type="checkbox" checked={a[d]} onChange={e => void change(d, e.target.checked)} /><span><b>{t('pa_' + d)}</b>{t(`pa_${d}why`)}</span></label>;
  async function change(d: Door, on: boolean) { allow({ [d]: on }); if (!on && (d === 'online' || d === 'voice')) { const { live } = await import('../online/hooks'); live.leave?.(); } }
  async function wipe() { setBusy(true); setTrouble(false); try { if (token.get()) await api.deleteMe(); } catch { setTrouble(true); setBusy(false); return; } for (const k of Object.keys(localStorage)) if (k.startsWith('mitti.')) localStorage.removeItem(k); location.reload(); }
  return <section id="parents" className="page" role="dialog" aria-modal="true" aria-labelledby="parentst"><header><h2 id="parentst">{t(page === 'policy' ? 'pa_policy' : 'p_parents')}</h2><button id="panelx" className="line" onClick={() => page === 'main' ? closePanel() : setPage('main')}>{t(page === 'main' ? 'close' : 'o_back')}</button></header><div className="body">
    {!inside ? <><p className="lead">{t('pa_intro')}</p><Gate onPass={() => setInside(true)} /></> : page === 'policy' ? <Policy /> : page === 'wipe' ? <div className="sure" role="alertdialog" aria-label={t('pa_wipe')}><p>{t('pa_wipesure')}</p>{trouble && <p className="bad" role="alert">{t('r_fail')}</p>}<div className="pair"><button className="line" autoFocus onClick={() => setPage('main')}>{t('o_back')}</button><button id="wipeyes" className="line danger" disabled={busy} onClick={() => void wipe()}>{t('pa_wipe')}</button></div></div> : <>
      {row('talk')}{OFFLINE ? <p className="hint">{t('pa_none')}</p> : <>{row('ai')}{row('online')}{row('voice')}</>}
      <h3>{t('pa_time')}</h3><Choice id="minutes" label={t('pa_time')} value={String(a.minutes)} onPick={v => allow({ minutes: +v })} options={MINUTES.map(m => ({ value: String(m), label: m ? t('pa_min', { n: num(m) }) : t('pa_free') }))} />
      <h3>{t('pa_guide')}</h3>{['pa_g1', 'pa_g2', 'pa_g3'].map(k => <p key={k}>{t(k)}</p>)}
      <button id="policy" className="line" onClick={() => setPage('policy')}>{t('pa_policy')}</button><div className="quietly"><button id="wipe" onClick={() => setPage('wipe')}>{t('pa_wipe')}</button></div></>}
  </div></section>;
}
/** The whole policy, as it also stands in docs/PRIVACY.md. */
const Policy = () => <article id="policytext" lang="en">{policy.split('\n\n').slice(1).map((p, i) => p.startsWith('## ') ? <h3 key={i}>{p.slice(3)}</h3> : p.startsWith('- ') ? <ul key={i}>{p.split('\n').map(l => <li key={l}>{l.slice(2)}</li>)}</ul> : <p key={i}>{p}</p>)}</article>;
