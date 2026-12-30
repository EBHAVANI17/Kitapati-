import { fileURLToPath } from 'node:url';
import { sql } from 'drizzle-orm';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import type { Config } from '../config';
import * as schema from './schema';

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;
export interface Store { db: Db; ping(): Promise<unknown>; close(): Promise<void> }

const migrationsFolder = fileURLToPath(new URL(import.meta.url.endsWith('.ts') ? '../../drizzle' : '../drizzle', import.meta.url));

/** PostgreSQL when an address is given, otherwise the same database engine embedded in this process. */
export async function openStore(config: Pick<Config, 'DATABASE_URL' | 'DATABASE_SSL' | 'PGLITE_DIR'>, onError: (e: Error) => void = () => { }): Promise<Store> {
  if (config.DATABASE_URL) {
    const [{ default: pg }, { drizzle }, { migrate }] = await Promise.all([import('pg'), import('drizzle-orm/node-postgres'), import('drizzle-orm/node-postgres/migrator')]);
    const pool = new pg.Pool({ connectionString: config.DATABASE_URL, ssl: config.DATABASE_SSL ? { rejectUnauthorized: true } : undefined, max: 10, connectionTimeoutMillis: 8000, statement_timeout: 8000 });
    pool.on('error', onError);
    // One server at a time applies migrations; others wait on this lock.
    const one = await pool.connect();
    try { await one.query('select pg_advisory_lock(726483)'); await migrate(drizzle(one), { migrationsFolder }); } finally { await one.query('select pg_advisory_unlock(726483)').catch(() => { }); one.release(); }
    const db = drizzle(pool, { schema }) as unknown as Db;
    return { db, ping: () => db.execute(sql`select 1`), close: () => pool.end() };
  }
  const [{ PGlite }, { drizzle }, { migrate }] = await Promise.all([import('@electric-sql/pglite'), import('drizzle-orm/pglite'), import('drizzle-orm/pglite/migrator')]);
  const lite = new PGlite(config.PGLITE_DIR || undefined), db = drizzle(lite, { schema }); await migrate(db, { migrationsFolder });
  return { db: db as unknown as Db, ping: () => lite.query('select 1'), close: () => lite.close() };
}
