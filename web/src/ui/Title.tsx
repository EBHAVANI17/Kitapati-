import { useEffect } from 'react';
import { REGIONS } from '../engine/regions.js';
import { LANGS, LANG_NAMES, regionName, t } from '../engine/i18n.js';
import { begin, chooseLang, chooseRegion, chooseWho, openAlbum, openExplore, openTogether, resume } from '../engine/game.js';
import { findVillage } from '../online/gate';
import { useUI } from '../store';
import { w } from '../world/words';
import { Icon } from './Icons';
import { Choice } from './Choice';

export const languageOptions = () => LANGS.map((l: string, i: number) => ({ value: l, label: LANG_NAMES[i] as string, lang: l }));

export function Title() {
  const { phase, region, lang, who, canResume, online, tongue } = useUI();
  useEffect(() => { if (phase === 'title') void import('../physics/VillagePhysics').catch(() => { }); }, [phase]); // fetched early so the physics chapter starts at once
  useEffect(() => { if (phase === 'title') void findVillage(); }, [phase]);
  return (
    <section id="title" hidden={phase !== 'title'}>
      <header><h1 id="tt">{t('title')}</h1><p id="tg">{t('tagline')}</p></header>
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
