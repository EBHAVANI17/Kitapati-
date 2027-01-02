import { useState } from 'react';
import { t } from '../engine/i18n.js';
import { chooseHour, chooseLang, choosePicture, chooseVolume, leave, openAlbum, openExplore, openPanel, teach, unpause } from '../engine/game.js';
import { store } from '../storage';
import { useUI } from '../store';
import { Choice } from './Choice';
import { w } from '../world/words';
import { languageOptions } from './Title';

export const Menu = () => useUI(s => s.paused) ? <MenuCard /> : <section id="menu" hidden />;

function MenuCard() {
  const { lang, free, hour, phase, tongue } = useUI();
  const [volume, setVolume] = useState<[number, number]>(() => store.get<[number, number]>('vol') ?? [1, 1]);
  const [picture, setPicture] = useState(() => store.get<string>('pic') ?? 'auto');
  const change = (v: [number, number]) => { setVolume(v); chooseVolume(...v); };
  return (
    <section id="menu" role="dialog" aria-modal="true" aria-labelledby="mt"><div className="card">
      <h2 id="mt">{t('paused')}</h2><button id="cont" className="main" autoFocus onClick={unpause}>{t('resume')}</button>
      {free && <div id="hourbox"><h3>{t('today')}</h3><Choice id="hours" label={t('today')} value={hour} onPick={chooseHour} options={[{ value: '0', label: t('morning') }, { value: '1.7', label: t('evening') }, { value: '3', label: t('night') }, { value: 'r', label: t('rain') }]} /></div>}
      <label><span>{t('music')}</span><input id="vm" type="range" min="0" max="1.4" step=".05" value={volume[0]} onChange={e => change([+e.target.value, volume[1]])} /></label>
      <label><span>{t('effects')}</span><input id="vs" type="range" min="0" max="1.4" step=".05" value={volume[1]} onChange={e => change([volume[0], +e.target.value])} /></label>
      <h3>{t('picture')}</h3><Choice id="pics" label={t('picture')} value={picture} onPick={k => { setPicture(k); choosePicture(k); }} options={['auto', 'smooth', 'fine'].map(k => ({ value: k, label: t(k) }))} />
      <h3>{t('language')}</h3><Choice id="langs2" label={t('language')} value={lang} onPick={chooseLang} options={languageOptions()} />
      {free && <div className="go sm"><button id="world2" className="line" lang={tongue} onClick={openExplore}>{w('explore', tongue)}</button></div>}
      <div className="go sm"><button id="help" className="line" onClick={teach}>{t('p_help')}</button><button id="gifts2" className="line" onClick={() => openPanel('gifts')}>{t('p_gifts')}</button></div>
      <div className="go"><button id="mem2" className="line" onClick={openAlbum}>{t('album')}</button><button id="leave" className="line" hidden={phase !== 'play'} onClick={leave}>{t('leave')}</button></div>
    </div></section>
  );
}
