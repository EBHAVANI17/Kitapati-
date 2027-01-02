import { useState, type FormEvent, type ReactNode } from 'react';
import { lang, t } from '../engine/i18n.js';
import { allow, sum, useAllowed, type Door } from '../kid/allow';
import { useUI } from '../store';

/** A sum for grown-ups. Every wrong answer brings a new one. */
export function Gate({ onPass, onBack, button }: { onPass: () => void; onBack?: () => void; button?: string }) {
  const [q, setQ] = useState(sum), [answer, setAnswer] = useState(''), [wrong, setWrong] = useState(false); useUI(s => s.lang);
  const n = (x: number) => new Intl.NumberFormat(lang()).format(x);
  const send = (e: FormEvent) => { e.preventDefault(); if (Number(answer) === q.a * q.b) return onPass(); setWrong(true); setAnswer(''); setQ(sum()); };
  return <form id="gate" onSubmit={send} data-a={q.a} data-b={q.b}>
    <label htmlFor="gatein">{t('pa_gate', { a: n(q.a), b: n(q.b) })}</label>{wrong && <p className="bad" role="alert">{t('pa_wrong')}</p>}
    <input id="gatein" type="text" inputMode="numeric" pattern="[0-9]*" autoComplete="off" maxLength={4} value={answer} onChange={e => setAnswer(e.target.value.replace(/\D/g, ''))} onKeyDown={e => e.stopPropagation()} />
    <div className="pair">{onBack && <button type="button" className="line" onClick={onBack}>{t('o_back')}</button>}<button id="gatego" className="main" disabled={!answer}>{button ?? t('done')}</button></div>
  </form>;
}

/** Shows its content once a grown-up has switched this on; until then it says what it is and asks for one. */
export function Locked({ door, also, onBack, children }: { door: Door; also?: Door; onBack: () => void; children: ReactNode }) {
  const open = useAllowed(s => s[door]), [asking, setAsking] = useState(false), [more, setMore] = useState(false); useUI(s => s.lang);
  if (open) return <>{children}</>;
  const row = (d: Door) => <><h2>{t('pa_' + d)}</h2><p>{t(`pa_${d}why`)}</p></>;
  return <div className="locked">{row(door)}
    {asking ? <>{also && <label className="tick"><input type="checkbox" checked={more} onChange={e => setMore(e.target.checked)} /><span><b>{t('pa_' + also)}</b>{t(`pa_${also}why`)}</span></label>}<Gate onBack={onBack} onPass={() => allow({ [door]: true, ...(also && more && { [also]: true }) })} /></>
      : <><p className="adult">{t('pa_ask')}</p><button id="askadult" className="main" onClick={() => setAsking(true)}>{t('p_parents')}</button><button className="line" onClick={onBack}>{t('o_back')}</button></>}
  </div>;
}
