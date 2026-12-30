import { buildApp } from './app';
import { readConfig } from './config';
import { openStore } from './db/client';

const config = readConfig();
const store = await openStore(config, e => console.error('database connection lost:', e.message));
const { app, services } = await buildApp(config, store);
await services.players.tidy();
await app.listen({ port: config.PORT, host: config.HOST });
if (!config.DATABASE_URL) app.log.warn('No DATABASE_URL: using the embedded development database.');

let closing = false;
const stop = (reason: string, code = 0) => { if (closing) return; closing = true; app.log.info({ reason }, 'closing'); setTimeout(() => process.exit(1), 10_000).unref(); void app.close().then(() => process.exit(code), () => process.exit(1)); };
for (const signal of ['SIGTERM', 'SIGINT'] as const) process.once(signal, () => stop(signal));
process.on('uncaughtException', err => { app.log.fatal({ err }, 'uncaught exception'); stop('crash', 1); });
process.on('unhandledRejection', err => { app.log.fatal({ err }, 'unhandled rejection'); stop('crash', 1); });
