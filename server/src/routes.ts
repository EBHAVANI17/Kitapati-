import { matchMaker } from '@colyseus/core';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import * as api from '@mitti/shared';
import { ApiError } from './errors';
import type { PlayerService } from './modules/players';
import type { SafetyService } from './modules/safety';
import type { SaveService } from './modules/saves';
import type { ScoreService } from './modules/scores';
import type { CompanionService } from './modules/companion';
import type { Seat } from './village/room';
import { iceFor } from './village/ice';
import type { Config } from './config';

export interface Services { players: PlayerService; saves: SaveService; scores: ScoreService; companion: CompanionService | null; safety: SafetyService }
const perMinute = (max: number) => ({ rateLimit: { max, timeWindow: '1 minute' } });
const nothing = z.null();

export const routes: FastifyPluginAsyncZod<{ services: Services; version: string; config: Config }> = async (app, { services: { players, saves, scores, companion, safety }, version, config }) => {
  const mine = { preHandler: app.signedIn };

  app.get('/status', { schema: { tags: ['server'], summary: 'Is the online village open?', response: { 200: api.status } } },
    async () => ({ service: 'mitti' as const, version, online: matchMaker.stats.local.ccu, companion: !!companion }));

  app.post('/players', { config: perMinute(10), schema: { tags: ['player'], summary: 'Create a guest', response: { 201: api.session } } },
    async (_req, reply) => reply.code(201).send(await players.create()));
  app.get('/me', { ...mine, schema: { tags: ['player'], summary: 'Who am I?', response: { 200: api.player } } }, async req => req.player);
  app.delete('/me', { ...mine, schema: { tags: ['player'], summary: 'Delete the player and all their data', response: { 204: nothing } } },
    async (req, reply) => { await players.remove(req.player.id); return reply.code(204).send(null); });
  app.delete('/session', { ...mine, schema: { tags: ['player'], summary: 'Sign this phone out', response: { 204: nothing } } },
    async (req, reply) => { await players.signOut(req.token); return reply.code(204).send(null); });

  app.post('/transfer', { ...mine, config: perMinute(6), schema: { tags: ['player'], summary: 'Get a code for moving to another phone', response: { 201: api.transfer } } },
    async (req, reply) => reply.code(201).send(await players.startTransfer(req.player.id)));
  app.post('/transfer/claim', { config: perMinute(6), schema: { tags: ['player'], summary: 'Use a code on the new phone', body: z.object({ code: api.transferCode }), response: { 200: api.session, 404: api.apiError } } },
    async req => players.claimTransfer(req.body.code));

  app.get('/save', { ...mine, schema: { tags: ['save'], summary: 'Read the cloud save', response: { 200: api.save } } }, async req => saves.read(req.player.id));
  app.put('/save', { ...mine, config: perMinute(60), schema: { tags: ['save'], summary: 'Write the cloud save; 409 returns the newer copy', body: api.saveRequest, response: { 200: api.save, 409: api.save } } },
    async (req, reply) => (await saves.write(req.player.id, req.body.baseRevision, req.body.progress)) ?? reply.code(409).send(await saves.read(req.player.id)));

  app.register(async pictures => {
    pictures.addContentTypeParser('image/jpeg', { parseAs: 'buffer', bodyLimit: api.MEMORY_MAX_BYTES }, (_req, body, done) => done(null, body));
    pictures.put('/memories/:id', { preHandler: app.signedIn, config: perMinute(60), schema: { hide: true, params: z.object({ id: api.memoryId }), response: { 204: nothing } } }, async (req, reply) => {
      if (!Buffer.isBuffer(req.body)) throw new ApiError(415, 'not_a_jpeg', 'Only JPEG pictures can be saved.');
      await saves.writeMemory(req.player.id, (req.params as { id: string }).id, req.body); return reply.code(204).send(null);
    });
    pictures.get('/memories/:id', { preHandler: app.signedIn, schema: { hide: true, params: z.object({ id: api.memoryId }) } },
      async (req, reply) => reply.type('image/jpeg').header('cache-control', 'private, no-store').send(await saves.readMemory(req.player.id, (req.params as { id: string }).id)));
  });

  const board = z.object({ board: api.board });
  app.get('/leaderboards/:board', { ...mine, schema: { tags: ['scores'], summary: 'Top twenty and my own place', params: board, querystring: z.object({ period: api.period.default('week') }), response: { 200: api.leaderboard } } },
    async req => scores.read(req.player.id, req.params.board, req.query.period));
  app.post('/leaderboards/:board', { ...mine, config: perMinute(30), schema: { tags: ['scores'], summary: 'Send a score; only the best is kept', params: board, body: api.scoreRequest, response: { 204: nothing, 422: api.apiError } } },
    async (req, reply) => { await scores.submit(req.player.id, req.params.board, req.body.score, req.body.region); return reply.code(204).send(null); });

  app.post('/companion', { ...mine, config: perMinute(20), schema: { tags: ['companion'], summary: 'Talk to the friend', body: api.companionRequest, response: { 200: api.companionReply, 429: api.apiError, 503: api.apiError } } }, async req => {
    if (!companion) throw new ApiError(503, 'no_companion', 'The talking friend is not set up on this server.'); return companion.answer(req.player.id, req.body);
  });

  app.post('/companion/report', { ...mine, config: perMinute(10), schema: { tags: ['companion'], summary: 'Report an answer of the friend', body: api.replyReport, response: { 204: nothing } } },
    async (req, reply) => { await safety.reply(req.body.said, req.body.reason); return reply.code(204).send(null); });

  // Reports are read by the person who runs the server, never by players.
  const digest = (s: string) => createHash('sha256').update(s).digest(), admin = { preHandler: async (req: { headers: { authorization?: string } }) => { const given = req.headers.authorization?.replace(/^Bearer /, '') ?? ''; if (!config.ADMIN_TOKEN || !timingSafeEqual(digest(given), digest(config.ADMIN_TOKEN))) throw new ApiError(404, 'not_found', 'Nothing here.'); }, config: perMinute(30) }, one = z.object({ id: z.uuid() });
  app.get('/admin/reports', { ...admin, schema: { hide: true } }, async () => safety.open());
  app.delete('/admin/reports/:id', { ...admin, schema: { hide: true, params: one, response: { 204: nothing } } }, async (req, reply) => { await safety.settle(req.params.id); return reply.code(204).send(null); });
  app.delete('/admin/players/:id', { ...admin, schema: { hide: true, params: one, response: { 204: nothing } } }, async (req, reply) => { await players.remove(req.params.id); return reply.code(204).send(null); });

  app.post('/village', { ...mine, config: perMinute(20), schema: { tags: ['village'], summary: 'Take a place in a village', body: api.villageRequest, response: { 200: z.object({ seat: z.looseObject({}), voice: api.iceConfig.nullable() }) } } }, async req => {
    const { region, who, code = '', look = '' } = req.body, quiet = await safety.quiet(req.player.id), seat: Seat = { region, code, playerId: req.player.id, nickname: req.player.nickname, girl: who === 'girl', look, quiet };
    return { seat: { ...await matchMaker.joinOrCreate(api.VILLAGE_ROOM, seat) }, voice: code && !quiet ? iceFor(config) : null };
  });
  app.post('/village/code', { ...mine, config: perMinute(10), schema: { tags: ['village'], summary: 'Make a code for a village of friends', response: { 200: z.object({ code: z.string() }) } } },
    async () => ({ code: api.makeCode(api.VILLAGE_CODE_LENGTH, randomInt) }));
};
