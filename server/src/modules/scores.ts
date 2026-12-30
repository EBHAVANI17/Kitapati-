import { and, asc, count, desc, eq, gt, lt, or, sql } from 'drizzle-orm';
import { BOARDS, type Board, type Leaderboard, type Period, type ScoreRow } from '@mitti/shared';
import type { Db } from '../db/client';
import { players, scores } from '../db/schema';
import { ApiError } from '../errors';

const ALL_TIME = '1970-01-01', TOP = 20;
/** The Monday on which this week began, in Indian time (UTC+5:30, no daylight saving). */
export function weekOf(now: Date) { const d = new Date(now.getTime() + 330 * 60_000); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return d.toISOString().slice(0, 10); }

export function scoreService(db: Db, clock: () => Date = () => new Date()) {
  const key = (p: Period) => p === 'all' ? ALL_TIME : weekOf(clock());
  return {
    /** Keeps the better score; the time changes only with it, so an equal score never overtakes an earlier one. */
    async submit(playerId: string, board: Board, score: number, region: string) {
      if (score > BOARDS[board]) throw new ApiError(422, 'impossible_score', 'This score is not possible in the game.');
      const reachedAt = clock();
      await db.insert(scores).values((['week', 'all'] as const).map(p => ({ board, period: key(p), playerId, score, region, reachedAt })))
        .onConflictDoUpdate({ target: [scores.board, scores.period, scores.playerId], set: { score: sql`excluded.score`, region: sql`excluded.region`, reachedAt: sql`excluded.reached_at` }, setWhere: sql`excluded.score > ${scores.score}` });
    },
    async read(playerId: string, board: Board, period: Period): Promise<Leaderboard> {
      const here = and(eq(scores.board, board), eq(scores.period, key(period)));
      const pick = { id: scores.playerId, score: scores.score, region: scores.region, at: scores.reachedAt, word: players.nickWord, number: players.nickNumber };
      const row = (r: { id: string; score: number; region: string; word: number; number: number }, rank: number): ScoreRow => ({ rank, nickname: { word: r.word, number: r.number }, region: r.region as ScoreRow['region'], score: r.score, me: r.id === playerId });
      const top = await db.select(pick).from(scores).innerJoin(players, eq(players.id, scores.playerId)).where(here).orderBy(desc(scores.score), asc(scores.reachedAt), asc(scores.playerId)).limit(TOP);
      const rows = top.map((r, i) => row(r, i + 1)); let mine = rows.find(r => r.me) ?? null;
      if (!mine) {
        const [m] = await db.select(pick).from(scores).innerJoin(players, eq(players.id, scores.playerId)).where(and(here, eq(scores.playerId, playerId)));
        if (m) {
          const [ahead] = await db.select({ n: count() }).from(scores).where(and(here, or(gt(scores.score, m.score), and(eq(scores.score, m.score), or(lt(scores.reachedAt, m.at), and(eq(scores.reachedAt, m.at), lt(scores.playerId, m.id)))))));
          mine = row(m, ahead!.n + 1);
        }
      }
      return { board, period, rows, mine };
    },
  };
}
export type ScoreService = ReturnType<typeof scoreService>;
