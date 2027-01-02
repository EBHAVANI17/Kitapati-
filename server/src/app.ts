import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import serveStatic from '@fastify/static';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { matchMaker, Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import Fastify, { type FastifyError } from 'fastify';
import { hasZodFastifySchemaValidationErrors, jsonSchemaTransform, serializerCompiler, validatorCompiler } from 'fastify-type-provider-zod';
import type { Server as HttpServer } from 'node:http';
import { resolve } from 'node:path';
import { VILLAGE_ROOM } from '@mitti/shared';
import type { Config } from './config';
import type { Store } from './db/client';
import { ApiError } from './errors';
import { companionService, type Brain, claude } from './modules/companion';
import { playerService } from './modules/players';
import { safetyService } from './modules/safety';
import { saveService } from './modules/saves';
import { scoreService } from './modules/scores';
import auth from './plugins/auth';
import { routes } from './routes';
import { VillageRoom } from './village/room';

export const VERSION = '5.0.0';

/** Puts the API, the live village and (optionally) the game itself behind one address. */
export async function buildApp(config: Config, store: Store, brain: Brain | null = config.ANTHROPIC_API_KEY ? claude(config) : null) {
  const app = Fastify({
    logger: { level: config.LOG_LEVEL, redact: ['req.headers.authorization'] }, trustProxy: (_address, hop) => hop < config.TRUST_PROXY,
    bodyLimit: 32 * 1024, requestTimeout: 30_000, routerOptions: { maxParamLength: 60 },
  });
  app.setValidatorCompiler(validatorCompiler); app.setSerializerCompiler(serializerCompiler);

  app.setErrorHandler((err: FastifyError | ApiError, req, reply) => {
    if (err instanceof ApiError) return reply.code(err.statusCode).send({ error: err.code, message: err.message });
    if (hasZodFastifySchemaValidationErrors(err)) return reply.code(400).send({ error: 'invalid_request', message: err.message });
    const status = err.statusCode ?? 500;
    if (status >= 500) { req.log.error({ err }, 'request failed'); return reply.code(500).send({ error: 'server_error', message: 'Something went wrong.' }); }
    return reply.code(status).send({ error: status === 429 ? 'too_many_requests' : 'bad_request', message: err.message });
  });

  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: { // the game uses WebAssembly physics, and blob addresses for the pictures inside its models
        defaultSrc: ["'self'"], scriptSrc: ["'self'", "'wasm-unsafe-eval'"], connectSrc: ["'self'", 'blob:', 'data:'], imgSrc: ["'self'", 'data:', 'blob:'],
        styleSrc: ["'self'", "'unsafe-inline'"], workerSrc: ["'self'", 'blob:'], upgradeInsecureRequests: null,
      },
    },
  });
  await app.register(cors, { origin: config.ALLOWED_ORIGINS, methods: ['GET', 'POST', 'PUT', 'DELETE'], maxAge: 86_400 });
  if (config.RATE_LIMIT) await app.register(rateLimit, { max: 240, timeWindow: '1 minute', allowList: req => !req.url.startsWith('/v1/') });
  await app.register(swagger, { openapi: { info: { title: 'Mitti API', version: VERSION, description: 'Guest players, cloud saves, leaderboards and the shared village.' }, components: { securitySchemes: { token: { type: 'http', scheme: 'bearer' } } } }, transform: jsonSchemaTransform });
  if (config.NODE_ENV !== 'production') await app.register(swaggerUi, { routePrefix: '/docs' });

  const services = { players: playerService(store.db), saves: saveService(store.db), scores: scoreService(store.db), safety: safetyService(store.db), companion: brain && companionService(store.db, brain, config) };
  await app.register(auth, services);
  await app.register(routes, { prefix: '/v1', services, version: VERSION, config });
  app.get('/health', { schema: { hide: true } }, async () => ({ ok: true }));
  app.get('/ready', { schema: { hide: true } }, async (_req, reply) => { try { await store.ping(); return { ok: true }; } catch { return reply.code(503).send({ ok: false }); } });
  if (config.WEB_DIR) await app.register(serveStatic, {
    root: resolve(config.WEB_DIR), cacheControl: false,
    setHeaders: (res, path) => { res.header('cache-control', /[\\/]app[\\/]/.test(path) ? 'public, max-age=31536000, immutable' : 'no-cache'); },
  });
  app.setNotFoundHandler((_req, reply) => reply.code(404).send({ error: 'not_found', message: 'Nothing here.' }));

  // The village shares Fastify's port. Its own matchmaking addresses are never opened: seats come only from POST /v1/village.
  const transport = new WebSocketTransport({ noServer: true, maxPayload: 16 * 1024 }), village = new Server({ transport, greet: false, gracefullyShutdown: false });
  village.define(VILLAGE_ROOM, VillageRoom, { safety: services.safety }).filterBy(['region', 'code']);
  transport.attachToServer(app.server as HttpServer); await matchMaker.accept();

  const tidy = setInterval(() => void Promise.all([services.players.tidy(), services.safety.tidy(), services.companion?.tidy()]).catch(err => app.log.error({ err }, 'tidy-up failed')), 86_400_000); tidy.unref();
  app.addHook('preClose', async () => { clearInterval(tidy); await village.gracefullyShutdown(false); });
  app.addHook('onClose', () => store.close());
  return { app, services };
}
