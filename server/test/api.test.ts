import { createHmac } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Client } from '@colyseus/sdk';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MAX_PARTS, type Progress, type Session } from '@mitti/shared';
import { buildApp } from '../src/app';
import { readConfig } from '../src/config';
import { openStore, type Store } from '../src/db/client';
import { claude, companionService, type Brain } from '../src/modules/companion';
import { weekOf } from '../src/modules/scores';
import { transfers } from '../src/db/schema';
import { iceFor } from '../src/village/ice';

let built: Awaited<ReturnType<typeof buildApp>>, store: Store, base: string;
beforeAll(async () => {
  const config = readConfig({ NODE_ENV: 'test', LOG_LEVEL: 'silent', RATE_LIMIT: 'false', DATABASE_URL: process.env.TEST_DATABASE_URL, ADMIN_TOKEN: 'a-test-token-of-the-operator' });
  store = await openStore(config); built = await buildApp(config, store); await built.app.listen({ port: 0, host: '127.0.0.1' }); base = `http://127.0.0.1:${(built.app.server.address() as AddressInfo).port}`;
}, 30_000);
afterAll(() => built.app.close());

const call = (method: string, path: string, who?: Session, body?: unknown) => fetch(base + '/v1' + path, { method, headers: { ...(who && { authorization: `Bearer ${who.token}` }), ...(body !== undefined && { 'content-type': 'application/json' }) }, body: body === undefined ? undefined : JSON.stringify(body) });
const guest = async (): Promise<Session> => { const r = await call('POST', '/players'); expect(r.status).toBe(201); return await r.json() as Session; };
const progress = (stage: number, records: Progress['records'] = {}): Progress => ({ story: { v: 3, at: 'cow', stage, region: 'kerala', who: 'boy', gold: [1, 2], best: 9 }, records });

describe('players', () => {
  it('come with a nickname and a secret of their own', async () => { const a = await guest(), b = await guest(); expect(a.token).not.toBe(b.token); const me = await (await call('GET', '/me', a)).json(); expect(me).toEqual(a.player); expect(JSON.stringify(me)).not.toContain(a.token); });
  it('are refused without a valid token', async () => { for (const p of ['/me', '/save', '/leaderboards/gilli', '/memories/cow']) expect((await call('GET', p)).status, p).toBe(401); expect((await call('GET', '/me', { token: 'x'.repeat(43) } as Session)).status).toBe(401); });
  it('move to another phone with a code that works once', async () => {
    const a = await guest(), { code } = await (await call('POST', '/transfer', a)).json() as { code: string };
    const claims = await Promise.all([1, 2, 3].map(() => call('POST', '/transfer/claim', undefined, { code: code.toLowerCase() }))); expect(claims.map(r => r.status).sort()).toEqual([200, 404, 404]);
    const b = await claims.find(r => r.status === 200)!.json() as Session; expect(b.player).toEqual(a.player); expect(b.token).not.toBe(a.token);
    await call('DELETE', '/session', a); expect((await call('GET', '/me', a)).status).toBe(401); expect((await call('GET', '/me', b)).status).toBe(200);
  });
  it('cannot use an expired code', async () => { const a = await guest(), { code } = await (await call('POST', '/transfer', a)).json() as { code: string }; await store.db.update(transfers).set({ expiresAt: new Date(0) }); expect((await call('POST', '/transfer/claim', undefined, { code })).status).toBe(404); });
  it('can delete everything they stored', async () => {
    const a = await guest(), b = await guest(); await call('PUT', '/save', a, { baseRevision: 0, progress: progress(2) }); await call('POST', '/leaderboards/swing', a, { score: 90, region: 'kerala' });
    expect((await call('DELETE', '/me', a)).status).toBe(204); expect((await call('GET', '/save', a)).status).toBe(401);
    const board = await (await call('GET', '/leaderboards/swing?period=all', b)).json() as any; expect(board.rows.some((r: any) => r.nickname.number === a.player.nickname.number && r.nickname.word === a.player.nickname.word)).toBe(false);
  });
});

describe('cloud save', () => {
  it('starts empty, then keeps what was written', async () => { const a = await guest(); expect(await (await call('GET', '/save', a)).json()).toEqual({ revision: 0, progress: null, memories: [], savedAt: null }); const r = await (await call('PUT', '/save', a, { baseRevision: 0, progress: progress(1, { gilli: 20 }) })).json() as any; expect(r.revision).toBe(1); expect(r.progress).toEqual(progress(1, { gilli: 20 })); });
  it('never overwrites a newer save', async () => {
    const a = await guest(); await call('PUT', '/save', a, { baseRevision: 0, progress: progress(1) });
    const both = await Promise.all([2, 3].map(n => call('PUT', '/save', a, { baseRevision: 1, progress: progress(n) }))); expect(both.map(r => r.status).sort()).toEqual([200, 409]);
    const [won, lost] = await Promise.all([both.find(r => r.status === 200)!.json(), both.find(r => r.status === 409)!.json()]); expect(lost).toEqual(won);
    expect((await call('PUT', '/save', a, { baseRevision: 0, progress: progress(9) })).status).toBe(409);
  });
  it('keeps what was collected, and refuses anything else in its place', async () => {
    const a = await guest(), treasures = { look: '1.2.3.4.5.6', home: '1.2.3.0.0.0.0.8', gifts: ['2027-01-01'], bonus: [], stamps: ['JP-city'], met: ['moser'], made: ['moser'], trees: ['KE-village'] }; const r = await (await call('PUT', '/save', a, { baseRevision: 0, progress: { ...progress(1), treasures } })).json() as any; expect(r.progress.treasures).toEqual(treasures);
    expect((await call('PUT', '/save', a, { baseRevision: 1, progress: { ...progress(1), treasures: { ...treasures, met: ['<script>'] } } })).status).toBe(400);
  });
  it('refuses anything that is not a save', async () => { const a = await guest(); for (const bad of [{}, { baseRevision: 0, progress: { story: { v: 3 }, records: {} } }, { baseRevision: 0, progress: { story: null, records: { chess: 3 } } }]) expect((await call('PUT', '/save', a, bad)).status).toBe(400); expect((await call('PUT', '/save', a, { baseRevision: 0, progress: 'x'.repeat(40_000) })).status).toBe(413); });
  it('keeps album pictures private and accepts only small JPEGs', async () => {
    const a = await guest(), b = await guest(), jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
    const put = (body: Uint8Array<ArrayBuffer>, id = 'cow', type = 'image/jpeg') => fetch(`${base}/v1/memories/${id}`, { method: 'PUT', headers: { authorization: `Bearer ${a.token}`, 'content-type': type }, body });
    expect((await put(jpeg)).status).toBe(204); expect((await put(new TextEncoder().encode('<svg onload=x>'))).status).toBe(400); expect((await put(new Uint8Array(130_000))).status).toBe(413); expect((await put(jpeg, 'secret')).status).toBe(400); expect((await put(jpeg, 'cow', 'text/html')).status).toBe(415);
    expect(new Uint8Array(await (await call('GET', '/memories/cow', a)).arrayBuffer())).toEqual(jpeg); expect((await call('GET', '/memories/cow', b)).status).toBe(404); expect((await (await call('GET', '/save', a)).json() as any).memories).toEqual(['cow']);
  });
});

describe('leaderboards', () => {
  it('keep the best score, rank ties by who came first, and show my place', async () => {
    const [a, b, c] = [await guest(), await guest(), await guest()]; const send = (who: Session, score: number) => call('POST', '/leaderboards/mango', who, { score, region: 'tamil' });
    await send(a, 9); await send(b, 11); await send(c, 9); await send(b, 4); await send(a, 9);
    for (const period of ['week', 'all']) { const r = await (await call('GET', `/leaderboards/mango?period=${period}`, c)).json() as any; const mine = [a, b, c].map(p => r.rows.findIndex((x: any) => x.nickname.number === p.player.nickname.number && x.nickname.word === p.player.nickname.word)); expect(mine[1]).toBeLessThan(mine[0]!); expect(mine[0]).toBeLessThan(mine[2]!); expect(r.rows[mine[1]!].score).toBe(11); expect(r.mine.me).toBe(true); expect(r.mine.score).toBe(9); }
  });
  it('rank a player who is below the top twenty', async () => { for (let i = 0; i < 21; i++) await call('POST', '/leaderboards/skip', await guest(), { score: 8, region: 'north' }); const me = await guest(); await call('POST', '/leaderboards/skip', me, { score: 1, region: 'north' }); const r = await (await call('GET', '/leaderboards/skip', me)).json() as any; expect(r.rows).toHaveLength(20); expect(r.mine.rank).toBeGreaterThanOrEqual(22); });
  it('refuse impossible scores and unknown games', async () => { const a = await guest(); expect((await call('POST', '/leaderboards/mango', a, { score: 13, region: 'tamil' })).status).toBe(422); expect((await call('POST', '/leaderboards/mango', a, { score: 2.5, region: 'tamil' })).status).toBe(400); expect((await call('GET', '/leaderboards/chess', a)).status).toBe(400); });
  it('start a new week on Monday in India', () => { expect(weekOf(new Date('2026-12-27T18:29:00Z'))).toBe('2026-12-21'); expect(weekOf(new Date('2026-12-27T18:31:00Z'))).toBe('2026-12-28'); });
});

describe('the live village', () => {
  const enter = async (p: Session, code?: string, region = 'bengal') => { const r = await call('POST', '/village', p, { region, who: 'girl', code }); expect(r.status).toBe(200); return new Client(base).consumeSeatReservation<any>((await r.json() as any).seat); };
  const until = async (f: () => boolean) => { for (let i = 0; i < 100; i++) { if (f()) return; await new Promise(r => setTimeout(r, 30)); } throw new Error('did not happen in time'); };
  it('shows children to each other, moving, until they leave', async () => {
    const [a, b] = [await guest(), await guest()], A = await enter(a), B = await enter(b); expect(A.roomId).toBe(B.roomId); await until(() => A.state.villagers?.size === 2);
    B.send('move', { x: 5, y: 0, z: -3.5, ry: 1, speed: 4, pose: 1 }); await until(() => A.state.villagers.get(B.sessionId).x === 5); const seen = A.state.villagers.get(B.sessionId); expect([seen.z, seen.pose, seen.word, seen.number]).toEqual([-3.5, 1, b.player.nickname.word, b.player.nickname.number]);
    await B.leave(); await until(() => A.state.villagers.size === 1); await A.leave();
  });
  it('keeps friends with a code apart from everyone else', async () => { const A = await enter(await guest(), 'ABCDEF'), B = await enter(await guest(), 'abcdef'), C = await enter(await guest()); expect(B.roomId).toBe(A.roomId); expect(C.roomId).not.toBe(A.roomId); await Promise.all([A, B, C].map(r => r.leave())); });
  it('opens another village when one is full', async () => { const all = []; for (let i = 0; i < 9; i++) all.push(await enter(await guest(), 'FGHJKM')); expect(new Set(all.map(r => r.roomId)).size).toBe(2); await Promise.all(all.map(r => r.leave())); });
  it('shows one child once, even with two phones', async () => { const a = await guest(), A = await enter(a, 'MNPQRS'); let left = 0; A.onLeave(c => { left = c; }); const B = await enter(a, 'MNPQRS'); await until(() => left === 4100 && B.state.villagers?.size === 1); await B.leave(); });
  it('drops moves that leave the world', async () => { const A = await enter(await guest(), 'STUVWX'); await until(() => A.state.villagers?.size === 1); A.send('move', { x: 9999, y: 0, z: 0, ry: 0, speed: 0, pose: 0 }); await new Promise(r => setTimeout(r, 250)); expect(Math.abs(A.state.villagers?.get(A.sessionId)?.x ?? 0)).toBeLessThan(50); await A.leave().catch(() => { }); });
  it('introduces two friends for voice, and nobody else', async () => {
    const sdp = 'v=0\r\n' + 'a'.repeat(3000), code = 'VWXYZ2', A = await enter(await guest(), code), B = await enter(await guest(), code); const got: any[] = []; B.onMessage('signal', (m: any) => got.push(m)); await until(() => A.state.villagers?.size === 2);
    A.send('signal', { to: B.sessionId, type: 'offer', sdp }); await new Promise(r => setTimeout(r, 200)); expect(got).toHaveLength(0); // neither has turned voice on
    A.send('voice', { on: true }); B.send('voice', { on: true }); await until(() => A.state.villagers.get(B.sessionId).voice); A.send('signal', { to: B.sessionId, type: 'offer', sdp }); await until(() => got.length === 1); expect(got[0]).toEqual({ from: A.sessionId, type: 'offer', sdp });
    B.send('voice', { on: false }); await until(() => !A.state.villagers.get(B.sessionId).voice); A.send('signal', { to: B.sessionId, type: 'offer', sdp }); await new Promise(r => setTimeout(r, 200)); expect(got).toHaveLength(1); await Promise.all([A.leave(), B.leave()]);
  });
  it('never allows voice between strangers', async () => {
    const A = await enter(await guest(), undefined, 'north'), B = await enter(await guest(), undefined, 'north'); const got: any[] = []; B.onMessage('signal', (m: any) => got.push(m)); await until(() => A.state.villagers?.size === 2);
    for (const r of [A, B]) r.send('voice', { on: true }); await new Promise(r => setTimeout(r, 250)); expect(A.state.villagers.get(B.sessionId).voice).toBe(false); A.send('signal', { to: B.sessionId, type: 'offer', sdp: 'v=0' }); await new Promise(r => setTimeout(r, 200)); expect(got).toHaveLength(0); await Promise.all([A.leave(), B.leave()]);
    const seat = async (code?: string) => (await (await call('POST', '/village', await guest(), { region: 'north', who: 'boy', code })).json() as any).voice; expect(await seat()).toBeNull(); expect((await seat('YZ2345')).iceTransportPolicy).toBe('all');
  });
  it('hides network addresses behind a relay when there is one', () => { const c = iceFor({ STUN_URLS: [], TURN_URLS: ['turn:relay.example:3478'], TURN_SECRET: 'a-long-enough-secret' }, 0); expect(c.iceTransportPolicy).toBe('relay'); expect(c.iceServers[0]!.username).toBe('10800:mitti'); expect(c.iceServers[0]!.credential).toBe(createHmac('sha1', 'a-long-enough-secret').update('10800:mitti').digest('base64')); });
  it('has no other way in', async () => { expect((await fetch(`${base}/matchmake/joinOrCreate/village`, { method: 'POST', body: '{}' })).status).toBe(404); expect((await call('POST', '/village', undefined, { region: 'bengal', who: 'girl' })).status).toBe(401); });
});

describe('safety in the village', () => {
  const seatOf = async (p: Session, code?: string, look?: string) => await (await call('POST', '/village', p, { region: 'kerala', who: 'boy', code, look })).json() as any;
  const until = async (ok: () => boolean) => { for (let i = 0; i < 100 && !ok(); i++) await new Promise(r => setTimeout(r, 30)); expect(ok()).toBe(true); };
  const enter = async (p: Session, code: string, look?: string) => { const r = await new Client(base).consumeSeatReservation<any>((await seatOf(p, code, look)).seat), hidden: string[] = [], noted: any[] = []; r.onMessage('hide', (l: string[]) => hidden.push(...l)); r.onMessage('noted', (m: any) => noted.push(m)); r.onMessage('signal', (m: any) => noted.push(m)); r.send('hello', {}); return { r, hidden, noted }; };
  it('parts two children for good when one blocks the other', async () => {
    const a = await guest(), b = await guest(), A = await enter(a, 'ABCDE2', '3.0.1.4.2.5'), B = await enter(b, 'ABCDE2'); await until(() => A.r.state.villagers?.size === 2 && B.r.state.villagers?.size === 2); expect(B.r.state.villagers.get(A.r.sessionId).look).toBe('3.0.1.4.2.5'); for (const x of [A, B]) x.r.send('voice', { on: true }); await until(() => [...A.r.state.villagers.values()].every((v: any) => v.voice));
    A.r.send('block', { to: B.r.sessionId }); await until(() => A.hidden.length === 1 && B.hidden.length === 1 && A.noted.length === 1); expect([A.hidden[0], B.hidden[0]]).toEqual([B.r.sessionId, A.r.sessionId]); B.r.send('signal', { to: A.r.sessionId, type: 'offer', sdp: 'v=0' }); await new Promise(r => setTimeout(r, 200)); expect(A.noted).toHaveLength(1); await Promise.all([A.r.leave(), B.r.leave()]);
    const A2 = await enter(a, 'ABCDE3'), B2 = await enter(b, 'ABCDE3'); await until(() => A2.hidden.length === 1 && B2.hidden.length === 1); await Promise.all([A2.r.leave(), B2.r.leave()]);
  });
  it('pauses a voice only after several different children reported it, and an adult can settle that', async () => {
    const bad = await guest(), admin = (method: string, path: string, t = 'a-test-token-of-the-operator') => fetch(`${base}/v1/admin${path}`, { method, headers: { authorization: `Bearer ${t}` } });
    for (let i = 0; i < 3; i++) { expect((await seatOf(bad, 'BCDEF2')).voice).not.toBeNull(); const A = await enter(await guest(), `CDEFG${i + 2}`), B = await enter(bad, `CDEFG${i + 2}`); await until(() => A.r.state.villagers?.size === 2); for (let k = 0; k < 3; k++) A.r.send('report', { to: B.r.sessionId, reason: 'words' }); await until(() => A.noted.length === 3); A.r.send('report', { to: 'nobody', reason: 'words' }); await Promise.all([A.r.leave(), B.r.leave()]); }
    expect((await seatOf(bad, 'BCDEF2')).voice).toBeNull(); const Q = await enter(bad, 'DEFGH2'); await until(() => Q.r.state.villagers?.size === 1); Q.r.send('voice', { on: true }); await new Promise(r => setTimeout(r, 250)); expect(Q.r.state.villagers.get(Q.r.sessionId).voice).toBe(false); await Q.r.leave();
    for (const t of ['', 'wrong']) expect((await admin('GET', '/reports', t)).status).toBe(404); const open = await (await admin('GET', '/reports')).json() as any, about = open.players.filter((p: any) => p.player === bad.player.id); expect(about.length).toBeGreaterThanOrEqual(3); expect(JSON.stringify(open)).not.toContain('fromId');
    for (const r of about) expect((await admin('DELETE', `/reports/${r.id}`)).status).toBe(204); expect((await seatOf(bad, 'BCDEF2')).voice).not.toBeNull(); expect((await admin('DELETE', `/players/${bad.player.id}`)).status).toBe(204); expect((await call('GET', '/me', bad)).status).toBe(401);
  });
  it('takes reports about the talking friend, and nothing else', async () => {
    const a = await guest(); expect((await call('POST', '/companion/report', a, { said: 'Something odd', reason: 'wrong' })).status).toBe(204); expect((await call('POST', '/companion/report', a, { said: 'x', reason: 'boring' })).status).toBe(400); expect((await call('POST', '/companion/report', undefined, { said: 'x', reason: 'wrong' })).status).toBe(401);
  });
});

describe('the server', () => {
  it('is healthy and describes itself', async () => { expect((await fetch(base + '/ready')).status).toBe(200); expect((await (await call('GET', '/status')).json() as any).service).toBe('mitti'); const doc = await (await fetch(base + '/docs/json')).json() as any; expect(Object.keys(doc.paths)).toContain('/v1/save'); });
  it('limits how fast guests can be made', async () => { const s = await openStore({ DATABASE_SSL: false, PGLITE_DIR: '' }), { app } = await buildApp(readConfig({ NODE_ENV: 'test', LOG_LEVEL: 'silent' }), s).catch(e => { throw e; }); const codes = []; for (let i = 0; i < 12; i++) codes.push((await app.inject({ method: 'POST', url: '/v1/players' })).statusCode); expect(codes.filter(c => c === 201)).toHaveLength(10); expect(codes.at(-1)).toBe(429); await s.close(); });
  it('refuses to start in production without a database', () => { expect(() => readConfig({ NODE_ENV: 'production' })).toThrow(/DATABASE_URL/); });
});

describe('the talking friend', () => {
  const heard = { text: 'Take me to Japan', lang: 'en', country: 'IN', kind: 'village' as const, date: '2027-01-01', history: [] };
  const service = (brain: Brain, limits = { COMPANION_PLAYER_LIMIT: 3, COMPANION_TOTAL_LIMIT: 100 }) => companionService(store.db, brain, limits);
  it('is off without a key, and says so', async () => { expect(((await (await call('GET', '/status')).json()) as { companion: boolean }).companion).toBe(false); const me = await guest(); expect((await call('POST', '/companion', me, heard)).status).toBe(503); expect((await call('POST', '/companion', undefined, heard)).status).toBe(401); });
  it('passes on only actions that the game knows, however the answer looks', async () => {
    const me = await guest(), box = { shape: 'box' as const, x: 0, y: 0, z: 0, w: 1, h: 999, d: 1, turn: 0, color: '#ff0000' };
    const r = await service(async () => ({ say: ' Off we go! ', actions: [{ do: 'country', code: 'JP' }, { do: 'country', code: 'javascript:' }, { do: 'language', tag: '<b>' }, { do: 'build', name: 'tower', parts: Array(90).fill(box) }, { do: 'clear' }, { do: 'clear' }] })).answer(me.player.id, heard);
    expect(r.say).toBe('Off we go!'); expect(r.actions.map(a => a.do)).toEqual(['country', 'build', 'clear']); const b = r.actions[1]!; expect(b.do === 'build' && b.parts.length).toBe(MAX_PARTS); expect(b.do === 'build' && b.parts[0]!.h).toBe(10);
  });
  it('sends the talk in order, starting with the child', async () => {
    const me = await guest(); let seen: { role: string; content: string }[] = []; await service(async q => { seen = q.messages; return { say: 'Yes', actions: [] }; }).answer(me.player.id, { ...heard, history: [{ from: 'friend', text: 'Hello' }, { from: 'child', text: 'Hi' }, { from: 'friend', text: 'Where to?' }] });
    expect(seen.map(m => m.role)).toEqual(['user', 'assistant', 'user']); expect(seen[2]!.content).toContain('Take me to Japan');
  });
  it('stops at the daily limits', async () => {
    const me = await guest(), friend = await guest(), s = service(async () => ({ say: 'Hi', actions: [] })); for (let i = 0; i < 3; i++) await s.answer(me.player.id, heard); await expect(s.answer(me.player.id, heard)).rejects.toMatchObject({ statusCode: 429 }); await expect(s.answer(friend.player.id, heard)).resolves.toBeTruthy();
    await expect(service(async () => ({ say: 'Hi', actions: [] }), { COMPANION_PLAYER_LIMIT: 9, COMPANION_TOTAL_LIMIT: 1 }).answer(friend.player.id, heard)).rejects.toMatchObject({ statusCode: 429 });
  });
  it('stays silent rather than wrong when there is no usable answer', async () => { const me = await guest(); await expect(service(async () => null).answer(me.player.id, heard)).rejects.toMatchObject({ statusCode: 503 }); });
  it('reads Claude answers, and treats refused, cut or broken ones as no answer', async () => {
    const answers = [{ stop_reason: 'end_turn', text: '{"say":"Hi!","actions":[{"do":"move","move":"dance"}]}' }, { stop_reason: 'refusal', text: '' }, { stop_reason: 'max_tokens', text: '{"say":"Hi' }, { stop_reason: 'end_turn', text: 'not json' }]; let body: any, headers: any;
    const fake = createServer((req, res) => { let b = ''; req.on('data', c => { b += c; }); req.on('end', () => { body = JSON.parse(b); headers = req.headers; const a = answers.shift()!; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: 'x', content: a.text ? [{ type: 'text', text: a.text }] : [], stop_reason: a.stop_reason, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } })); }); });
    await new Promise<void>(r => fake.listen(0, '127.0.0.1', r)); process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${(fake.address() as AddressInfo).port}`;
    try { const brain = claude({ ANTHROPIC_API_KEY: 'test', COMPANION_MODEL: 'some-model' }), ask = () => brain({ system: 'S', messages: [{ role: 'user', content: 'hello' }] }); expect(await ask()).toEqual({ say: 'Hi!', actions: [{ do: 'move', move: 'dance' }] }); for (let i = 0; i < 3; i++) expect(await ask()).toBeNull(); expect(headers['x-api-key'] ?? headers.authorization).toMatch(/^(Bearer )?test$/); expect(body).toMatchObject({ model: 'some-model', fallbacks: 'default', output_config: { effort: 'low', format: { type: 'json_schema' } } }); expect(body.output_config.format.schema.additionalProperties).toBe(false); }
    finally { delete process.env.ANTHROPIC_BASE_URL; fake.close(); }
  });
});
