import { t } from '../engine/i18n.js';
import { openAlbum, toTitle } from '../engine/game.js';
import { useUI } from '../store';

export function DayEnd() {
  const { phase, marigolds, best } = useUI();
  return (
    <section id="end" hidden={phase !== 'end'}><div>
      <h2>{t('e_title')}</h2><p>{t('e_text')}</p>
      <dl><div><dt>{t('e_flowers')}</dt><dd id="efn">{marigolds}/12</dd></div><div><dt>{t('e_throw')}</dt><dd id="egn">{t('metres', { n: best })}</dd></div></dl>
      <div className="go"><button id="mem3" className="quiet" onClick={openAlbum}>{t('album')}</button><button id="again" className="main" onClick={toTitle}>{t('e_again')}</button></div>
    </div></section>
  );
}
