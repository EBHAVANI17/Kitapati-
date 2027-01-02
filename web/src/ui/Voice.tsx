import { useState } from 'react';
import { t } from '../engine/i18n.js';
import { toast } from '../engine/ui.js';
import { startVoice, stopVoice, toggleMic } from '../online/voice';
import { useUI } from '../store';
import { Locked } from './Gate';
import { Icon } from './Icons';

/** The microphone button. The first tap always explains who can hear before anything is switched on. */
export default function Voice() {
  const { voice, speaking } = useUI(), [asking, setAsking] = useState(false), [busy, setBusy] = useState(false); useUI(s => s.lang);
  const label = t(voice === 'off' ? 'v_talk' : voice === 'on' ? 'v_mute' : voice === 'muted' ? 'v_unmute' : 'v_nomic');
  const start = async () => { setBusy(true); await startVoice(); setBusy(false); setAsking(false); if (useUI.getState().voice === 'listen') toast(t('v_nomic'), 3000, true); };
  const tap = () => { if (voice === 'on' || voice === 'muted') { toggleMic(); toast(t(voice === 'on' ? 'v_muted' : 'v_live'), 1200, true); } else setAsking(true); };
  return <>
    <button id="voice" className={`${voice}${speaking ? ' speaking' : ''}`} aria-label={label} aria-pressed={voice === 'on'} onClick={tap}><Icon name={voice === 'on' ? 'mic' : voice === 'listen' ? 'sound' : 'micoff'} /></button>
    {voice !== 'off' && <button id="hangup" aria-label={t('v_stop')} onClick={() => { stopVoice(); toast(t('v_stopped'), 1200, true); }}><Icon name="hangup" /></button>}
    {asking && <div id="askvoice" role="dialog" aria-modal="true" aria-labelledby="avt"><div className="card"><Locked door="voice" onBack={() => setAsking(false)}>
      <h2 id="avt">{t('v_title')}</h2><p>{t('v_who')}</p><ul className="rules">{['s_1', 's_2', 's_3'].map(k => <li key={k}>{t(k)}</li>)}</ul>
      <button id="voiceon" className="main" disabled={busy} autoFocus onClick={() => void start()}>{t('v_start')}</button><button className="line" onClick={() => setAsking(false)}>{t('o_back')}</button>
    </Locked></div></div>}
  </>;
}
