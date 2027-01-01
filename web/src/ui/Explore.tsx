import { useEffect, useMemo, useState } from 'react';
import { PLACE_KINDS, type PlaceKind } from '@mitti/shared';
import { t } from '../engine/i18n.js';
import { chooseTongue, travel } from '../engine/game.js';
import { store } from '../storage';
import { setUI, useUI } from '../store';
import { dayNumber, festival, worldDate } from '../world/calendar';
import { COUNTRIES, countryName, flag, LANGUAGES, languageName } from '../world/countries';
import { w } from '../world/words';
import { Choice } from './Choice';

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Choose a kind of place, a country and the language to talk in. */
export default function Explore() {
  const { tongue, place } = useUI(), last = place ?? store.get<{ kind: PlaceKind; country: string }>('place'), [kind, setKind] = useState<PlaceKind>(last?.kind ?? 'village'), [code, setCode] = useState(last?.country ?? 'IN'), [find, setFind] = useState(''); useUI(s => s.lang);
  const all = useMemo(() => { const order = new Intl.Collator(tongue).compare; return COUNTRIES.map(c => ({ code: c.code, name: countryName(c.code, tongue), search: plain(`${countryName(c.code, tongue)} ${countryName(c.code, 'en')} ${countryName(c.code, c.lang)}`) })).sort((a, b) => order(a.name, b.name)); }, [tongue]);
  const shown = find ? all.filter(c => c.search.includes(plain(find.trim()))) : all, today = worldDate(), party = festival(today, code);
  useEffect(() => { document.querySelector('#lands [aria-checked=true]')?.scrollIntoView({ block: 'center' }); }, []);
  return (
    <section id="explore" role="dialog" aria-modal="true" aria-labelledby="ext" lang={tongue}>
      <header><h2 id="ext">{w('explore', tongue)}</h2><button id="exx" className="line" onClick={() => setUI({ exploring: false })}>{t('close')}</button></header>
      <p id="today">{new Intl.DateTimeFormat(tongue, { dateStyle: 'full' }).format(today)}<b>{new Intl.NumberFormat(tongue).format(dayNumber(today))}</b>{party && <em lang="en">{party}</em>}</p>
      <Choice id="kinds" className="seg three" label={w('explore', tongue)} value={kind} onPick={v => setKind(v as PlaceKind)} options={PLACE_KINDS.map(k => ({ value: k, label: w(k, tongue) }))} />
      <h3>{w('country', tongue)}</h3><input id="find" type="search" value={find} onChange={e => setFind(e.target.value)} onKeyDown={e => e.stopPropagation()} aria-label={w('country', tongue)} placeholder={`${countryName(code, tongue)}…`} autoComplete="off" />
      <div id="lands" role="radiogroup" aria-label={w('country', tongue)}>{shown.map(c => <button key={c.code} role="radio" aria-checked={c.code === code} data-v={c.code} onClick={() => setCode(c.code)}><i aria-hidden="true">{flag(c.code)}</i>{c.name}</button>)}</div>
      <label className="pick"><span>{w('language', tongue)}</span><select id="tongue" value={tongue} onChange={e => chooseTongue(e.target.value)}>{LANGUAGES.map(l => <option key={l} value={l} lang={l}>{languageName(l)}</option>)}</select></label>
      <button id="goplace" className="main" onClick={() => void travel(kind, code)}>{flag(code)} {countryName(code, tongue)} · {w(kind, tongue)}</button>
    </section>
  );
}
