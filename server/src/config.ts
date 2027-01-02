import { z } from 'zod';

const flag = z.enum(['true', 'false']).transform(v => v === 'true');
const list = (s: string) => s.split(',').map(o => o.trim()).filter(Boolean);
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(8787),
  HOST: z.string().default('0.0.0.0'),
  /** PostgreSQL address. Without it the server runs on an embedded database, for development only. */
  DATABASE_URL: z.string().optional(),
  DATABASE_SSL: flag.default(false),
  /** Folder for the embedded database; empty keeps it in memory. */
  PGLITE_DIR: z.string().default(''),
  /** Other sites allowed to call the API, separated by commas. */
  ALLOWED_ORIGINS: z.string().default('').transform(list),
  /** How many proxies stand in front of the server, so rate limits see the visitor's own address. */
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  /** Compiled game to serve; empty serves the API only. */
  WEB_DIR: z.string().default(''),
  /** Helps phones find a direct path for voice. */
  STUN_URLS: z.string().default('stun:stun.l.google.com:19302').transform(list),
  /** A relay for voice (coturn with `use-auth-secret`). Many mobile networks need it, and with it children never see each other's network address. */
  TURN_URLS: z.string().default('').transform(list),
  TURN_SECRET: z.string().default(''),
  /** Turns on the talking friend. Without it the game uses its built-in phrases. */
  ANTHROPIC_API_KEY: z.string().default(''),
  COMPANION_MODEL: z.string().default('claude-opus-5-6'),
  /** Answers per day, for one player and for everybody together: a ceiling on cost. */
  COMPANION_PLAYER_LIMIT: z.coerce.number().int().min(0).default(150),
  COMPANION_TOTAL_LIMIT: z.coerce.number().int().min(0).default(2000),
  /** Lets the person who runs the server read and settle reports. Empty switches that off. */
  ADMIN_TOKEN: z.string().default(''),
  RATE_LIMIT: flag.default(true),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error', 'silent']).default('info'),
}).refine(c => c.NODE_ENV !== 'production' || !!c.DATABASE_URL, { message: 'DATABASE_URL is required in production', path: ['DATABASE_URL'] })
  .refine(c => !c.TURN_URLS.length || c.TURN_SECRET.length >= 16, { message: 'TURN_URLS needs a TURN_SECRET of at least 16 characters', path: ['TURN_SECRET'] })
  .refine(c => !c.ADMIN_TOKEN || c.ADMIN_TOKEN.length >= 24, { message: 'ADMIN_TOKEN needs at least 24 characters', path: ['ADMIN_TOKEN'] })
  .transform(c => c.NODE_ENV === 'development' && !c.ALLOWED_ORIGINS.length ? { ...c, ALLOWED_ORIGINS: ['http://localhost:5173'] } : c);

export type Config = z.infer<typeof schema>;
/** Reads the environment once and stops with a clear message when something is wrong. */
export function readConfig(env: Record<string, string | undefined> = process.env): Config {
  const r = schema.safeParse(env);
  if (!r.success) throw new Error('Invalid configuration:\n' + z.prettifyError(r.error));
  return r.data;
}
