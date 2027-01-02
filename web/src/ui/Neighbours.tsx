import { useState } from 'react';
import { REPORT_REASONS, type ReportReason } from '@mitti/shared';
import { t } from '../engine/i18n.js';
import { hide, report } from '../online/village';
import { useUI } from '../store';

/** The other children in this village, each with a way to hide or report them. */
export default function Neighbours({ onClose }: { onClose: () => void }) {
  const others = useUI(s => s.others), [about, setAbout] = useState<{ id: string; name: string } | null>(null), [state, setState] = useState<'idle' | 'busy' | 'done' | 'failed'>('idle'); useUI(s => s.lang);
  const act = async (job: Promise<boolean>) => { setState('busy'); setState(await job ? 'done' : 'failed'); };
  return <div id="askvoice" className="kids" role="dialog" aria-modal="true" aria-labelledby="kidst"><div className="card"><h2 id="kidst">{about ? about.name : t('r_title')}</h2>
    {state === 'done' ? <p role="status">{t('r_done')}</p> : about ? <><p>{t('r_why')}</p>{state === 'failed' && <p className="bad" role="alert">{t('r_fail')}</p>}{REPORT_REASONS.map((r: ReportReason) => <button key={r} className="line" data-v={r} disabled={state === 'busy'} onClick={() => void act(report(about.id, r))}>{t('r_' + r)}</button>)}</>
      : <>{state === 'failed' && <p className="bad" role="alert">{t('r_fail')}</p>}{others.length ? <ul>{others.map(o => <li key={o.id}><b>{o.name}</b><div className="pair"><button className="line hide" disabled={state === 'busy'} onClick={() => void act(hide(o.id))}>{t('r_hide')}</button><button className="line report" onClick={() => { setState('idle'); setAbout(o); }}>{t('r_report')}</button></div></li>)}</ul> : <p>{t('r_nobody')}</p>}</>}
    <button id="kidsx" className="main" onClick={onClose}>{t('close')}</button>
  </div></div>;
}
