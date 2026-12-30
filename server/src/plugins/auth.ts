import type { FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import type { Player } from '@mitti/shared';
import { unauthorized } from '../errors';
import type { PlayerService } from '../modules/players';

declare module 'fastify' {
  interface FastifyRequest { player: Player; token: string }
  interface FastifyInstance { signedIn: (req: FastifyRequest) => Promise<void> }
}
/** `preHandler: app.signedIn` gives a route `req.player`. */
export default fp<{ players: PlayerService }>(async (app, { players }) => {
  app.decorateRequest('player', null as unknown as Player); app.decorateRequest('token', '');
  app.decorate('signedIn', async (req: FastifyRequest) => {
    const token = /^Bearer ([\w-]{43})$/.exec(req.headers.authorization ?? '')?.[1], player = token ? await players.byToken(token) : null;
    if (!token || !player) throw unauthorized(); req.player = player; req.token = token;
  });
});
