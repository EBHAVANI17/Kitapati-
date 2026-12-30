import { useState } from 'react';
import { MEMORIES } from '../chapters';
import { play } from '../engine/audio.js';
import { closeAlbum } from '../engine/game.js';
import { t } from '../engine/i18n.js';
import { store } from '../storage';
import { useUI } from '../store';

export const Album = () => useUI(s => s.album) ? <Pages /> : <section id="album" hidden />;

function Pages() {
  const [pictures] = useState(() => store.get<Record<string, string>>('mem') ?? {});
  const [big, setBig] = useState<string | null>(null);
  return (
    <section id="album" role="dialog" aria-modal="true" aria-labelledby="albumt">
      <header><h2 id="albumt">{t('album')}</h2><b id="albumn">{MEMORIES.filter(k => pictures[k]).length}/{MEMORIES.length}</b><button id="albumx" className="line" onClick={closeAlbum}>{t('close')}</button></header>
      <div id="grid">{MEMORIES.map(k => {
        const src = pictures[k], name = t('m_' + k);
        return src
          ? <figure key={k} className={big === k ? 'big' : undefined} onClick={e => { play('tap'); setBig(big === k ? null : k); const el = e.currentTarget; requestAnimationFrame(() => el.scrollIntoView({ block: 'nearest' })); }}><img src={src} alt={name} /><figcaption>{name}</figcaption></figure>
          : <figure key={k} className="none"><div /><figcaption>{name}</figcaption></figure>;
      })}</div>
    </section>
  );
}
