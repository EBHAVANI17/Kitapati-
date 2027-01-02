import { useEffect, useState, type FormEvent } from 'react';
import { lang, t } from '../engine/i18n.js';
import { canListen, finishListening } from '../companion/speech';
import { agree, agreed, closeTalk, hear, say, useTalk } from '../companion/talk';
import { useUI } from '../store';
import { languageName } from '../world/countries';
import { w } from '../world/words';
import { Locked } from './Gate';
import { Icon } from './Icons';
import { REPLY_REASONS } from '@mitti/shared';
import { toast } from '../engine/ui.js';
import { api } from '../online/api';
import { useAllowed } from '../kid/allow';

/** The talking friend: a big microphone, what was heard, what was answered, and typing for phones that cannot listen. */
export default function Companion() {
  const { open, mood, heard, said, problem, ai } = useTalk(), free = useAllowed(s => s.ai), [flagging, setFlagging] = useState(false), { tongue, companion, voice } = useUI(), [asking, setAsking] = useState(false), [text, setText] = useState(''), can = canListen(); useUI(s => s.lang);
  useEffect(() => () => closeTalk(), []);
  const start = () => { useTalk.setState({ open: true, said: w('hello', tongue) }); if (can) void hear(); };
  const tap = () => { if (open) closeTalk(); else if (agreed()) start(); else setAsking(true); };
  const flag = async (reason: typeof REPLY_REASONS[number]) => { setFlagging(false); try { await api.reportReply(said.slice(0, 600), reason); toast(t('r_thanks'), 2600, true); } catch { toast(t('r_fail'), 2600, true); } };
  const send = (e: FormEvent) => { e.preventDefault(); const s = text; setText(''); void say(s); };
  if (voice === 'on' || voice === 'muted') return null; // the microphone belongs to one conversation at a time
  return <>
    <button id="friend" className={open ? 'open' : undefined} aria-expanded={open} aria-label={w('talk', tongue)} onClick={tap}><Icon name={open ? 'hangup' : 'mic'} /><span lang={tongue}>{open ? '' : w('talk', tongue)}</span></button>
    {open && <div id="chat" className={mood} lang={tongue} dir="auto">
      {heard && <p className="heard" dir="auto">{heard}</p>}
      <p className="said" role="status" dir="auto">{mood === 'listening' && !heard ? `${w('listening', tongue)}…` : mood === 'thinking' ? '…' : said}</p>
      {ai && said && mood !== 'thinking' && (flagging ? <div className="flags" lang={lang()}><p>{t('r_why')}</p>{REPLY_REASONS.map(r => <button key={r} type="button" data-v={r} className="line" onClick={() => void flag(r)}>{t('r_' + r)}</button>)}</div> : <button id="flag" type="button" onClick={() => setFlagging(true)}><Icon name="flag" />{t('r_answer')}</button>)}
      {problem && <p className="hint" lang={undefined}>{t('c_nomic')}</p>}
      <form onSubmit={send}>
        {can && <button type="button" id="listen" aria-label={mood === 'listening' ? t('close') : w('talk', tongue)} aria-pressed={mood === 'listening'} onClick={() => mood === 'listening' ? finishListening() : void hear()}><Icon name="mic" /></button>}
        <input id="words" value={text} maxLength={300} onChange={e => setText(e.target.value)} onKeyDown={e => e.stopPropagation()} aria-label={t('c_type')} placeholder={t('c_type')} dir="auto" autoComplete="off" enterKeyHint="send" /><button id="send" aria-label={w('talk', tongue)} disabled={!text.trim()}><Icon name="jump" /></button>
      </form>
    </div>}
    {asking && <div id="askvoice" role="dialog" aria-modal="true" aria-labelledby="act2"><div className="card"><Locked door="talk" also={companion ? 'ai' : undefined} onBack={() => setAsking(false)}>
      <h2 id="act2">{t('c_title')}</h2><p>{t('c_what')}</p><p>{t(companion && free ? 'c_online' : 'c_offline')}</p><p>{languageName(tongue)}</p>
      <button id="friendon" className="main" autoFocus onClick={() => { agree(); setAsking(false); start(); }}>{t('v_start')}</button><button className="line" onClick={() => setAsking(false)}>{t('o_back')}</button>
    </Locked></div></div>}
  </>;
}
