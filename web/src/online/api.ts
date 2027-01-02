import * as shared from '@mitti/shared';
import type { z } from 'zod';
import { store } from '../storage';

export const API = ((import.meta.env.VITE_API_URL as string | undefined) || location.origin).replace(/\/$/, '');
/** `status` is 0 when the server could not be reached at all. */
export class RequestError extends Error { constructor(readonly status: number, readonly body: unknown = null) { super(`request failed (${status})`); } }

export const token = { get: () => store.get<string>('token'), set: (t: string | null) => store.set('token', t) };

async function request(method: string, path: string, body?: unknown, auth = token.get()): Promise<Response> {
  const picture = body instanceof Blob, headers: Record<string, string> = {}; if (auth) headers.authorization = `Bearer ${auth}`; if (body !== undefined) headers['content-type'] = picture ? 'image/jpeg' : 'application/json';
  let r: Response; try { r = await fetch(`${API}/v1${path}`, { method, headers, body: picture ? body : body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(20_000), cache: 'no-store' }); } catch { throw new RequestError(0); }
  if (!r.ok) throw new RequestError(r.status, await r.json().catch(() => null)); return r;
}
/** Every answer is checked against the shared contract before the game uses it. */
const ask = async <T extends z.ZodType>(type: T, ...args: Parameters<typeof request>): Promise<z.infer<T>> => type.parse(await (await request(...args)).json());

export const api = {
  status: () => ask(shared.status, 'GET', '/status', undefined, null),
  createGuest: () => ask(shared.session, 'POST', '/players', undefined, null),
  me: () => ask(shared.player, 'GET', '/me'),
  signOut: () => request('DELETE', '/session'),
  deleteMe: () => request('DELETE', '/me'),
  startTransfer: () => ask(shared.transfer, 'POST', '/transfer'),
  claimTransfer: (code: string) => ask(shared.session, 'POST', '/transfer/claim', { code }, null),
  readSave: () => ask(shared.save, 'GET', '/save'),
  /** Saves on top of `baseRevision`. `stale` means another phone got there first, and `save` is its copy. */
  async writeSave(baseRevision: number, progress: shared.Progress): Promise<{ stale: boolean; save: shared.Save }> {
    try { return { stale: false, save: await ask(shared.save, 'PUT', '/save', { baseRevision, progress }) }; }
    catch (e) { if (e instanceof RequestError && e.status === 409) return { stale: true, save: shared.save.parse(e.body) }; throw e; }
  },
  readMemory: async (id: string) => (await request('GET', `/memories/${id}`)).blob(),
  writeMemory: (id: string, jpeg: Blob) => request('PUT', `/memories/${id}`, jpeg),
  leaderboard: (board: shared.Board, period: shared.Period) => ask(shared.leaderboard, 'GET', `/leaderboards/${board}?period=${period}`),
  sendScore: (board: shared.Board, score: number, region: string) => request('POST', `/leaderboards/${board}`, { score, region }),
  companion: (q: shared.CompanionRequest) => ask(shared.companionReply, 'POST', '/companion', q),
  enterVillage: async (region: string, who: string, look: string, code?: string) => await (await request('POST', '/village', { region, who, look, code })).json() as { seat: any; voice: shared.IceConfig | null },
  /** Sends one answer of the AI friend to the people who run this village. */
  reportReply: (said: string, reason: shared.ReplyReason) => request('POST', '/companion/report', { said, reason }),
  makeVillageCode: async () => (await (await request('POST', '/village/code')).json() as { code: string }).code,
};
