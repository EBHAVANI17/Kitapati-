import { QueryClient, QueryClientProvider, useMutation, useQuery } from '@tanstack/react-query';
import { useState, type FormEvent, type ReactNode } from 'react';
import { BOARD_IDS, transferCode, TRANSFER_CODE_LENGTH, villageCode, VILLAGE_CODE_LENGTH, type Board, type Period } from '@mitti/shared';
import { lang, regionName, t } from '../engine/i18n.js';
import { api, RequestError } from '../online/api';
import { forget, start, useOnline } from '../online/sync';
import { enterVillage, nameOf } from '../online/village';
import { setUI, useUI } from '../store';
import { Choice } from './Choice';
import { Locked } from './Gate';
import { store } from '../storage';

const client = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 15_000 } } });
const num = (n: number) => new Intl.NumberFormat(lang()).format(n);
const words = (e: unknown) => t(e instanceof RequestError && [400, 404].includes(e.status) ? 'o_badcode' : 'o_error');
const Problem = ({ error }: { error: unknown }) => error ? <p className="bad" role="alert">{words(error)}</p> : null;

/** The online village: turned on by choice, with no chat, no typed names and no account to create. */
export default function Together() {
  const player = useOnline(s => s.player); useUI(s => s.lang);
  return (
    <QueryClientProvider client={client}>
      <section id="together" role="dialog" aria-modal="true" aria-labelledby="ot">
        <header><h2 id="ot">{t('o_title')}</h2><button id="otx" className="line" onClick={() => setUI({ together: false })}>{t('close')}</button></header>
        <div className="body"><Locked door="online" onBack={() => setUI({ together: false })}>{player ? <><Village name={nameOf(player.nickname)} /><Scores /><MyDay /></> : <TurnOn />}</Locked></div>
      </section>
    </QueryClientProvider>
  );
}

function TurnOn() {
  const on = useMutation({ mutationFn: async () => { await start(await api.createGuest()); } }), claim = useMutation({ mutationFn: async (code: string) => { await start(await api.claimTransfer(code)); } });
  return <>
    <p className="lead">{t('o_intro')}</p><p className="adult">{t('o_adult')}</p>
    <button id="oon" className="main" disabled={on.isPending} onClick={() => on.mutate()}>{t('o_on')}</button><Problem error={on.error} />
    <h3>{t('o_have')}</h3><CodeForm id="oclaim" length={TRANSFER_CODE_LENGTH} valid={c => transferCode.safeParse(c).success} busy={claim.isPending} label={t('o_move')} button={t('o_join')} onCode={claim.mutate} /><Problem error={claim.error} />
  </>;
}

/** Read once before the first meeting with other children. */
function Rules({ onOk }: { onOk: () => void }) { return <div className="sure" id="rules"><h3>{t('s_title')}</h3><ul className="rules">{['s_1', 's_2', 's_3'].map(k => <li key={k}>{t(k)}</li>)}</ul><button id="sok" className="main" onClick={onOk}>{t('s_ok')}</button></div>; }

function Village({ name }: { name: string }) {
  const [read, setRead] = useState(() => !!store.get('safe'));
  const go = useMutation({ mutationFn: (code?: string) => enterVillage(code) }), make = useMutation({ mutationFn: api.makeVillageCode });
  if (!read) return <Rules onOk={() => { store.set('safe', 1); setRead(true); }} />;
  return <>
    <p className="name"><span>{t('o_you')}</span><b id="oname">{name}</b></p>
    <button id="ogo" className="main" disabled={go.isPending} onClick={() => go.mutate(undefined)}>{t('o_enter')}</button>
    <h3>{t('o_friends')}</h3>
    {make.data ? <><output className="code" id="ocode">{make.data}</output><p className="hint">{t('o_share')}</p><button id="ocodego" className="line" disabled={go.isPending} onClick={() => go.mutate(make.data)}>{t('o_enter')}</button></>
      : <><CodeForm id="ofriends" length={VILLAGE_CODE_LENGTH} valid={c => villageCode.safeParse(c).success} busy={go.isPending} label={t('o_friends')} button={t('o_join')} onCode={go.mutate} /><button id="omake" className="line" disabled={make.isPending} onClick={() => make.mutate()}>{t('o_make')}</button></>}
    <Problem error={go.error ?? make.error} />
  </>;
}

function Scores() {
  const [board, setBoard] = useState<Board>('gilli'), [period, setPeriod] = useState<Period>('week');
  const q = useQuery({ queryKey: ['board', board, period], queryFn: () => api.leaderboard(board, period), refetchOnMount: 'always' }), rows = q.data?.rows ?? [], mine = q.data?.mine;
  return <>
    <h3>{t('o_scores')}</h3>
    <Choice id="oboards" label={t('o_scores')} value={board} onPick={v => setBoard(v as Board)} options={BOARD_IDS.map(b => ({ value: b, label: t('m_' + b) }))} />
    <Choice id="operiod" className="seg" label={t('o_scores')} value={period} onPick={v => setPeriod(v as Period)} options={[{ value: 'week', label: t('o_week') }, { value: 'all', label: t('o_all') }]} />
    {q.error ? <Problem error={q.error} /> : q.isPending ? <div className="wait" aria-busy="true" /> : !rows.length ? <p className="hint">{t('o_none')}</p>
      : <ol id="orows">{[...rows, ...(mine && !rows.some(r => r.me) ? [mine] : [])].map(r => <li key={r.rank} className={r.me ? 'me' : undefined}><i>{num(r.rank)}</i><span>{nameOf(r.nickname)}<small>{regionName(r.region)}</small></span><b>{num(r.score)}</b></li>)}</ol>}
  </>;
}

function MyDay() {
  const { savedAt, trouble } = useOnline(), [asking, setAsking] = useState<'off' | 'delete' | null>(null);
  const move = useMutation({ mutationFn: api.startTransfer }), off = useMutation({ mutationFn: api.signOut, onSuccess: forget }), remove = useMutation({ mutationFn: api.deleteMe, onSuccess: forget });
  return <>
    <h3>{t('o_save')}</h3>
    <p id="osaved" className="hint">{savedAt && !trouble ? <>{t('o_saved')} · <time dateTime={savedAt}>{new Intl.DateTimeFormat(lang(), { hour: 'numeric', minute: '2-digit' }).format(new Date(savedAt))}</time></> : t('o_waiting')}</p>
    {move.data ? <><output className="code" id="omoved">{move.data.code}</output><p className="hint">{t('o_movehint')}</p></> : <button id="omove" className="line" disabled={move.isPending} onClick={() => move.mutate()}>{t('o_move')}</button>}<Problem error={move.error} />
    {asking ? <Sure text={t(asking === 'off' ? 'o_offhint' : 'o_delhint')} yes={t(asking === 'off' ? 'o_off' : 'o_delete')} busy={off.isPending || remove.isPending} onYes={() => (asking === 'off' ? off : remove).mutate()} onNo={() => setAsking(null)}><Problem error={off.error ?? remove.error} /></Sure>
      : <div className="quietly"><button id="ooff" onClick={() => setAsking('off')}>{t('o_off')}</button><button id="odelete" onClick={() => setAsking('delete')}>{t('o_delete')}</button></div>}
  </>;
}

const Sure = ({ text, yes, busy, onYes, onNo, children }: { text: string; yes: string; busy: boolean; onYes: () => void; onNo: () => void; children: ReactNode }) =>
  <div className="sure" role="alertdialog" aria-label={yes}><p>{text}</p>{children}<div className="pair"><button className="line" autoFocus onClick={onNo}>{t('o_back')}</button><button id="oyes" className="line danger" disabled={busy} onClick={onYes}>{yes}</button></div></div>;

function CodeForm({ id, length, valid, busy, label, button, onCode }: { id: string; length: number; valid: (c: string) => boolean; busy: boolean; label: string; button: string; onCode: (c: string) => void }) {
  const [code, setCode] = useState(''); const send = (e: FormEvent) => { e.preventDefault(); if (valid(code)) onCode(code); };
  return <form id={id} className="codeform" onSubmit={send}><input value={code} onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, length))} onKeyDown={e => e.stopPropagation()} aria-label={`${label}: ${t('o_code')}`} placeholder={t('o_code')} autoComplete="off" autoCapitalize="characters" spellCheck={false} /><button className="line" disabled={busy || !valid(code)}>{button}</button></form>;
}
