import { createHash, randomBytes, randomInt } from 'node:crypto';
import { and, eq, gt, lt, sql } from 'drizzle-orm';
import { makeCode, NICKNAMES, TRANSFER_CODE_LENGTH, TRANSFER_MINUTES, type Player, type Session } from '@mitti/shared';
import type { Db } from '../db/client';
import { devices, players, scores, transfers } from '../db/schema';
import { ApiError } from '../errors';

const hash = (secret: string) => createHash('sha256').update(secret).digest('hex');
const newToken = () => randomBytes(32).toString('base64url');
type Row = typeof players.$inferSelect;
const view = (p: Row): Player => ({ id: p.id, nickname: { word: p.nickWord, number: p.nickNumber }, createdAt: p.createdAt.toISOString() });
const DAY = 86_400_000;

export function playerService(db: Db) {
  return {
    /** A new guest with a random nickname. The token is shown once and stored only as a hash. */
    async create(): Promise<Session> {
      const token = newToken();
      const row = await db.transaction(async tx => {
        const [p] = await tx.insert(players).values({ nickWord: randomInt(NICKNAMES.length), nickNumber: randomInt(1, 1000) }).returning();
        await tx.insert(devices).values({ tokenHash: hash(token), playerId: p!.id }); return p!;
      });
      return { token, player: view(row) };
    },
    async byToken(token: string): Promise<Player | null> {
      const [r] = await db.select({ p: players }).from(devices).innerJoin(players, eq(players.id, devices.playerId)).where(eq(devices.tokenHash, hash(token)));
      if (!r) return null;
      if (Date.now() - r.p.seenAt.getTime() > DAY) await db.update(players).set({ seenAt: new Date() }).where(eq(players.id, r.p.id));
      return view(r.p);
    },
    /** Signs this phone out; the player stays on their other phones. */
    async signOut(token: string) { await db.delete(devices).where(eq(devices.tokenHash, hash(token))); },
    /** Removes the player and, through the foreign keys, everything that belongs to them. */
    async remove(id: string) { await db.delete(players).where(eq(players.id, id)); },
    async startTransfer(playerId: string) {
      const code = makeCode(TRANSFER_CODE_LENGTH, randomInt), expiresAt = new Date(Date.now() + TRANSFER_MINUTES * 60_000), row = { codeHash: hash(code), expiresAt };
      await db.insert(transfers).values({ playerId, ...row }).onConflictDoUpdate({ target: transfers.playerId, set: row });
      return { code, expiresAt: expiresAt.toISOString() };
    },
    /** Each code works once: deleting the row is what claims it. */
    async claimTransfer(code: string): Promise<Session> {
      const token = newToken();
      return db.transaction(async tx => {
        const [used] = await tx.delete(transfers).where(and(eq(transfers.codeHash, hash(code)), gt(transfers.expiresAt, new Date()))).returning();
        if (!used) throw new ApiError(404, 'code_not_found', 'This code is wrong or too old.');
        await tx.insert(devices).values({ tokenHash: hash(token), playerId: used.playerId });
        const [p] = await tx.select().from(players).where(eq(players.id, used.playerId)); return { token, player: view(p!) };
      });
    },
    /** Daily tidy-up: used-up codes, weekly scores after eight weeks, and guests not seen for a year. */
    async tidy(now = new Date()) {
      await db.delete(transfers).where(lt(transfers.expiresAt, now));
      await db.delete(scores).where(and(gt(scores.period, '1970-01-01'), lt(scores.period, new Date(now.getTime() - 56 * DAY).toISOString().slice(0, 10))));
      await db.delete(players).where(lt(players.seenAt, sql`${new Date(now.getTime() - 365 * DAY).toISOString()}::timestamptz`));
    },
  };
}
export type PlayerService = ReturnType<typeof playerService>;
