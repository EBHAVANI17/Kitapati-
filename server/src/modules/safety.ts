import { and, count, countDistinct, desc, eq, gt, inArray, lt, or } from 'drizzle-orm';
import { QUIET_AFTER, type ReportReason } from '@mitti/shared';
import type { Db } from '../db/client';
import { blocks, replyReports, reports } from '../db/schema';

const DAY = 86_400_000, ago = (days: number) => new Date(Date.now() - days * DAY);
/** Reports and blocks. Enough different children reporting the same one pauses that voice until an adult has looked. */
export function safetyService(db: Db) {
  return {
    async block(from: string, about: string) { if (from !== about) await db.insert(blocks).values({ playerId: from, blockedId: about }).onConflictDoNothing(); },
    /** Reporting also blocks. The same child counts once a day, so nobody can be silenced by one angry tapper. */
    async report(from: string, about: string, reason: ReportReason, friends: boolean) {
      if (from === about) return; const [before] = await db.select({ n: count() }).from(reports).where(and(eq(reports.fromId, from), eq(reports.aboutId, about), gt(reports.createdAt, ago(1))));
      if (!before?.n) await db.insert(reports).values({ fromId: from, aboutId: about, reason, friends }); await this.block(from, about);
    },
    async quiet(playerId: string) { const [r] = await db.select({ n: countDistinct(reports.fromId) }).from(reports).where(and(eq(reports.aboutId, playerId), gt(reports.createdAt, ago(7)))); return (r?.n ?? 0) >= QUIET_AFTER; },
    /** Which of these children must not meet this one, whoever of the two asked for it. */
    async apart(playerId: string, others: string[]) {
      if (!others.length) return []; const rows = await db.select().from(blocks).where(or(and(eq(blocks.playerId, playerId), inArray(blocks.blockedId, others)), and(eq(blocks.blockedId, playerId), inArray(blocks.playerId, others))));
      return [...new Set(rows.map(r => r.playerId === playerId ? r.blockedId : r.playerId))];
    },
    async reply(said: string, reason: string) { await db.insert(replyReports).values({ said, reason }); },
    /** For the person who runs the server. */
    async open() { const [about, replies] = await Promise.all([db.select({ id: reports.id, player: reports.aboutId, reason: reports.reason, friends: reports.friends, at: reports.createdAt }).from(reports).orderBy(desc(reports.createdAt)).limit(200), db.select({ id: replyReports.id, said: replyReports.said, reason: replyReports.reason, at: replyReports.createdAt }).from(replyReports).orderBy(desc(replyReports.createdAt)).limit(200)]); return { players: about, replies }; },
    async settle(id: string) { await Promise.all([db.delete(reports).where(eq(reports.id, id)), db.delete(replyReports).where(eq(replyReports.id, id))]); },
    async tidy() { await Promise.all([db.delete(reports).where(lt(reports.createdAt, ago(90))), db.delete(replyReports).where(lt(replyReports.createdAt, ago(90)))]); },
  };
}
export type SafetyService = ReturnType<typeof safetyService>;
