import { sql } from 'drizzle-orm';
import { boolean, check, customType, date, index, integer, jsonb, pgTable, primaryKey, smallint, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import type { Progress } from '@mitti/shared';

const bytea = customType<{ data: Uint8Array }>({ dataType: () => 'bytea' });
const time = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });

/** A guest. No name, email, address or age is ever stored. */
export const players = pgTable('players', {
  id: uuid().primaryKey().defaultRandom(), nickWord: smallint('nick_word').notNull(), nickNumber: smallint('nick_number').notNull(),
  createdAt: time('created_at').notNull().defaultNow(), seenAt: time('seen_at').notNull().defaultNow(),
}, t => [index('players_seen_idx').on(t.seenAt)]);

/** One row for each phone. Only a hash of its secret token is kept. */
export const devices = pgTable('devices', {
  tokenHash: text('token_hash').primaryKey(), playerId: uuid('player_id').notNull().references(() => players.id, { onDelete: 'cascade' }), createdAt: time('created_at').notNull().defaultNow(),
}, t => [index('devices_player_idx').on(t.playerId)]);

export const transfers = pgTable('transfers', {
  playerId: uuid('player_id').primaryKey().references(() => players.id, { onDelete: 'cascade' }), codeHash: text('code_hash').notNull().unique(), expiresAt: time('expires_at').notNull(),
});

export const saves = pgTable('saves', {
  playerId: uuid('player_id').primaryKey().references(() => players.id, { onDelete: 'cascade' }), revision: integer().notNull(), progress: jsonb().$type<Progress>().notNull(), savedAt: time('saved_at').notNull().defaultNow(),
});

export const memories = pgTable('memories', {
  playerId: uuid('player_id').notNull().references(() => players.id, { onDelete: 'cascade' }), id: text().notNull(), jpeg: bytea().notNull(), savedAt: time('saved_at').notNull().defaultNow(),
}, t => [primaryKey({ columns: [t.playerId, t.id] })]);

/** One best score per player, board and period. A period is the Monday of its week, or 1970-01-01 for all time. */
export const scores = pgTable('scores', {
  board: text().notNull(), period: date({ mode: 'string' }).notNull(), playerId: uuid('player_id').notNull().references(() => players.id, { onDelete: 'cascade' }),
  score: integer().notNull(), region: text().notNull(), reachedAt: time('reached_at').notNull().defaultNow(),
}, t => [primaryKey({ columns: [t.board, t.period, t.playerId] }), index('scores_rank_idx').on(t.board, t.period, t.score.desc(), t.reachedAt), check('scores_positive', sql`${t.score} > 0`)]);

/** How many times a player talked to the friend on one day. The words themselves are never stored. */
export const companionUse = pgTable('companion_use', {
  day: date({ mode: 'string' }).notNull(), playerId: uuid('player_id').notNull().references(() => players.id, { onDelete: 'cascade' }), count: integer().notNull(),
}, t => [primaryKey({ columns: [t.day, t.playerId] })]);

/** A child reported another one. No words are kept, only the reason that was tapped. */
export const reports = pgTable('reports', {
  id: uuid().primaryKey().defaultRandom(), fromId: uuid('from_id').references(() => players.id, { onDelete: 'set null' }), aboutId: uuid('about_id').notNull().references(() => players.id, { onDelete: 'cascade' }),
  reason: text().notNull(), friends: boolean().notNull(), createdAt: time('created_at').notNull().defaultNow(),
}, t => [index('reports_about_idx').on(t.aboutId, t.createdAt)]);

/** Two children who never see or hear each other again. */
export const blocks = pgTable('blocks', {
  playerId: uuid('player_id').notNull().references(() => players.id, { onDelete: 'cascade' }), blockedId: uuid('blocked_id').notNull().references(() => players.id, { onDelete: 'cascade' }), createdAt: time('created_at').notNull().defaultNow(),
}, t => [primaryKey({ columns: [t.playerId, t.blockedId] }), index('blocks_blocked_idx').on(t.blockedId)]);

/** An answer of the talking friend that a player reported, without who reported it. Deleted after 90 days. */
export const replyReports = pgTable('reply_reports', { id: uuid().primaryKey().defaultRandom(), said: text().notNull(), reason: text().notNull(), createdAt: time('created_at').notNull().defaultNow() });
