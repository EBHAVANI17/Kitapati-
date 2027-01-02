import { useEffect } from 'react';
import { REGIONS } from '../engine/regions.js';
import { LANGS, LANG_NAMES, regionName, t } from '../engine/i18n.js';
import { begin, chooseLang, chooseRegion, chooseWho, openAlbum, openExplore, openPanel, openTogether, resume } from '../engine/game.js';
import { findVillage } from '../online/gate';
import { giftWaiting, useMine } from '../kid/treasures';
import { useUI, type Panel } from '../store';
import { w } from '../world/words';
import { Icon } from './Icons';
import { Choice } from './Choice';

export const languageOptions = () => LANGS.map((l: string, i: number) => ({ value: l, label: LANG_NAMES[i] as string, lang: l }));

const PAGES: [Panel, string][] = [['me', 'shirt'], ['home', 'home'], ['gifts', 'gift'], ['parents', 'parents']];

export function Title() {
  const { phase, region, lang, who, canResume, online, tongue, panel } = useUI(), waiting = useMine(giftWaiting), dressing = panel === 'me' || panel === 'home';
  useEffect(() => { if (phase === 'title') void import('../physics/VillagePhysics').catch(() => { }); }, [phase]); // fetched early so the physics chapter starts at once
  useEffect(() => { if (phase === 'title') void findVillage(); }, [phase]);
  return (
    <section id="title" hidden={phase !== 'title' || dressing}>
      <header><h1 id="tt">{t('title')}</h1><p id="tg">{t('tagline')}</p></header>
      <nav id="own">{PAGES.map(([p, icon]) => <button key={p} id={`p-${p}`} className={p === 'gifts' && waiting ? 'new' : undefined} onClick={() => openPanel(p)}><Icon name={icon} /><span>{t('p_' + p)}</span></button>)}</nav>
      <div className="sheet">
        <h2>{t('region')}</h2><Choice id="regs" label={t('region')} value={region} onPick={chooseRegion} options={REGIONS.map((r: { id: string }) => ({ value: r.id, label: regionName(r.id) }))} />
        <h2>{t('language')}</h2><Choice id="langs" label={t('language')} value={lang} onPick={chooseLang} options={languageOptions()} />
        <div className="two"><Choice id="who" label={`${t('girl')} / ${t('boy')}`} className="seg" value={who} onPick={chooseWho} options={[{ value: 'girl', label: t('girl') }, { value: 'boy', label: t('boy') }]} /></div>
        <div className="go sm"><button id="world" className="line" lang={tongue} onClick={openExplore}><Icon name="globe" />{w('explore', tongue)}</button></div>
        <div className="go sm"><button id="free" className="line" onClick={() => void begin(null, true)}>{t('free')}</button><button id="mem" className="line" onClick={openAlbum}>{t('album')}</button>{online && <button id="tog" className="line" onClick={openTogether}>{t('o_title')}</button>}</div>
        <div className="go"><button id="resume" className="quiet" hidden={!canResume} onClick={resume}>{t('resume')}</button><button id="play" className="main" onClick={() => void begin(null)}>{t('play')}</button></div>
      </div>
    </section>
  );
}
