import { useEffect, useMemo, useState } from 'react';
import { PLACE_KINDS, type PlaceKind } from '@mitti/shared';
import { lang, t } from '../engine/i18n.js';
import { chooseTongue, travel } from '../engine/game.js';
import { store } from '../storage';
import { setUI, useUI } from '../store';
import { dayNumber, worldDate } from '../world/calendar';
import { celebration } from '../world/days';
import { jobName, label, PEOPLE, personOf, story } from '../world/people';
import { COUNTRIES, countryName, flag, LANGUAGES, languageName } from '../world/countries';
import { w } from '../world/words';
import { Choice } from './Choice';

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Choose a kind of place, a country and the language to talk in. */
export default function Explore() {
  const { tongue, place, met } = useUI(), [tab, setTab] = useState('places'), known = met.length ? met : store.get<string[]>('met') ?? [], last = place ?? store.get<{ kind: PlaceKind; country: string }>('place'), [kind, setKind] = useState<PlaceKind>(last?.kind ?? 'village'), [code, setCode] = useState(last?.country ?? 'IN'), [find, setFind] = useState(''); useUI(s => s.lang); const mine = lang() ?? 'en';
  const all = useMemo(() => { const order = new Intl.Collator(tongue).compare; return COUNTRIES.map(c => ({ code: c.code, name: countryName(c.code, tongue), search: plain(`${countryName(c.code, tongue)} ${countryName(c.code, 'en')} ${countryName(c.code, c.lang)}`) })).sort((a, b) => order(a.name, b.name)); }, [tongue]);
  const shown = find ? all.filter(c => c.search.includes(plain(find.trim()))) : all, today = worldDate(), party = celebration(today, code, mine), guest = personOf(dayNumber(today), code).id, people = [...PEOPLE].sort((a, b) => Number(b.id === guest) - Number(a.id === guest));
  useEffect(() => { document.querySelector('#lands [aria-checked=true]')?.scrollIntoView({ block: 'center' }); }, []);
  return (
    <section id="explore" role="dialog" aria-modal="true" aria-labelledby="ext" lang={tongue}>
      <header><h2 id="ext">{w('explore', tongue)}</h2><button id="exx" className="line" onClick={() => setUI({ exploring: false })}>{t('close')}</button></header>
      <p id="today">{new Intl.DateTimeFormat(tongue, { dateStyle: 'full' }).format(today)}<b>{new Intl.NumberFormat(tongue).format(dayNumber(today))}</b><em lang={party.lang}>{party.name}</em></p>
      <Choice id="tabs" className="seg" label={w('explore', tongue)} value={tab} onPick={setTab} options={[{ value: 'places', label: label('places', mine), lang: mine }, { value: 'people', label: label('people', mine), lang: mine }]} />
      {tab === 'people' ? <div id="people">{people.map(p => { const s = story(p.id, mine); return <article key={p.id} data-v={p.id} lang={s.lang}>
        <h3><i aria-hidden="true">{flag(p.country)}</i>{s.name}{known.includes(p.id) && <b aria-hidden="true">✓</b>}</h3><small>{jobName(p.job, s.lang)} · {countryName(p.country, s.lang)}</small><p>{s.lines[0]}</p>
        <button className="main" aria-label={`${label('visit', s.lang)}: ${s.name}`} onClick={() => void travel(kind, p.country, p.id)}>{label('visit', s.lang)}</button></article>; })}</div> : <>
      <Choice id="kinds" className="seg three" label={w('explore', tongue)} value={kind} onPick={v => setKind(v as PlaceKind)} options={PLACE_KINDS.map(k => ({ value: k, label: w(k, tongue) }))} />
      <h3>{w('country', tongue)}</h3><input id="find" type="search" value={find} onChange={e => setFind(e.target.value)} onKeyDown={e => e.stopPropagation()} aria-label={w('country', tongue)} placeholder={`${countryName(code, tongue)}…`} autoComplete="off" />
      <div id="lands" role="radiogroup" aria-label={w('country', tongue)}>{shown.map(c => <button key={c.code} role="radio" aria-checked={c.code === code} data-v={c.code} onClick={() => setCode(c.code)}><i aria-hidden="true">{flag(c.code)}</i>{c.name}</button>)}</div>
      <label className="pick"><span>{w('language', tongue)}</span><select id="tongue" value={tongue} onChange={e => chooseTongue(e.target.value)}>{LANGUAGES.map(l => <option key={l} value={l} lang={l}>{languageName(l)}</option>)}</select></label>
      <button id="goplace" className="main" onClick={() => void travel(kind, code)}>{flag(code)} {countryName(code, tongue)} · {w(kind, tongue)}</button></>}
    </section>
  );
}
