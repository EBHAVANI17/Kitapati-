import { and, eq, sql } from 'drizzle-orm';
import type { Progress, Save } from '@mitti/shared';
import type { Db } from '../db/client';
import { memories, saves } from '../db/schema';
import { ApiError } from '../errors';

export function saveService(db: Db) {
  const read = async (playerId: string): Promise<Save> => {
    const [s] = await db.select().from(saves).where(eq(saves.playerId, playerId)), m = await db.select({ id: memories.id }).from(memories).where(eq(memories.playerId, playerId));
    return { revision: s?.revision ?? 0, progress: s?.progress ?? null, memories: m.map(r => r.id) as Save['memories'], savedAt: s?.savedAt.toISOString() ?? null };
  };
  return {
    read,
    /** Writes only on top of the revision the phone has seen. A null result means another phone saved first. */
    async write(playerId: string, baseRevision: number, progress: Progress): Promise<Save | null> {
      const savedAt = new Date();
      const done = baseRevision === 0
        ? await db.insert(saves).values({ playerId, revision: 1, progress, savedAt }).onConflictDoNothing().returning({ r: saves.revision })
        : await db.update(saves).set({ revision: sql`${saves.revision} + 1`, progress, savedAt }).where(and(eq(saves.playerId, playerId), eq(saves.revision, baseRevision))).returning({ r: saves.revision });
      return done.length ? read(playerId) : null;
    },
    async readMemory(playerId: string, id: string) {
      const [m] = await db.select({ jpeg: memories.jpeg }).from(memories).where(and(eq(memories.playerId, playerId), eq(memories.id, id)));
      if (!m) throw new ApiError(404, 'not_found', 'No picture is saved here.'); return Buffer.from(m.jpeg);
    },
    async writeMemory(playerId: string, id: string, jpeg: Buffer) {
      if (jpeg.length < 4 || jpeg[0] !== 0xff || jpeg[1] !== 0xd8 || jpeg[2] !== 0xff) throw new ApiError(400, 'not_a_jpeg', 'Only JPEG pictures can be saved.');
      await db.insert(memories).values({ playerId, id, jpeg }).onConflictDoUpdate({ target: [memories.playerId, memories.id], set: { jpeg, savedAt: new Date() } });
    },
  };
}
export type SaveService = ReturnType<typeof saveService>;
