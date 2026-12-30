# Reference projects

Eight open-source projects were read before the online part was designed. Ideas were taken; no code was copied.

| Project | What it is | What it does well | Used here | Done differently |
|---|---|---|---|---|
| [Nakama](https://github.com/heroiclabs/nakama) | Complete game server in Go | Accounts tied to a device; leaderboards with one best row per player and period | Guest players (`modules/players.ts`), weekly and all-time boards (`modules/scores.ts`) | Stores only a hash of the device key |
| [Colyseus](https://github.com/colyseus/colyseus) | Multiplayer server for Node | Rooms, automatic state sync, reconnection, checked messages | The live village (`village/room.ts`) | Its public matchmaking addresses stay closed; seats come only from the signed-in API |
| [BrowserQuest](https://github.com/mozilla/BrowserQuest) | Mozilla's browser multiplayer game | Checks the shape of every message before use | Limits on every move | Rooms of eight instead of map zones, so no zone filtering is needed |
| [Racing Game](https://github.com/pmndrs/racing-game) | Racing game with React Three Fiber | Zustand joins the 3D loop and the screens; simple score list | The same split between engine, store and screens | The browser never writes scores straight to the database |
| [Fastify Demo](https://github.com/fastify/demo) | Fastify's own example application | Plugins, one error handler, API documentation, orderly shutdown | `app.ts`, `plugins/`, `main.ts` | Guests instead of passwords |
| [Drizzle ORM](https://github.com/drizzle-team/drizzle-orm) | Typed SQL for TypeScript | Schema in code, generated migrations | `db/schema.ts`, `drizzle/` | Migrations run at start, under a lock |
| [Bulletproof React](https://github.com/alan2207/bulletproof-react) | Reference structure for React apps | Features kept apart; one typed API layer; server data in TanStack Query | `online/` and `ui/Together.tsx` | The feature is downloaded only when opened |
| [Node.js Best Practices](https://github.com/goldbergyoni/nodebestpractices) | Guide to production Node | Checked settings at start, expected versus unexpected errors, limits, health checks, non-root container | `config.ts`, `errors.ts`, `Dockerfile`, CI | One process on purpose, see the README |
