# Kitapati

**A child's day with no fixed plan: play whatever you like.**

Kitapati is the home of *Mitti*, a 3D game for phones about one golden day of childhood in an Indian village. Follow the story from the morning well to grandmother's night tale, or simply wander and choose your own games. It has seven regions and eight languages, works fully offline, and has an optional online village where friends can meet and talk.

<p>
<img src="docs/images/meet.jpg" width="260" alt="A girl in a green blouse and red skirt in the village courtyard, with a friend waving behind her">
<img src="docs/images/voice.jpg" width="260" alt="Children in front of a tiled house, with the microphone button switched on">
</p>

## What you can do

| Part of the day | Activity | What happens |
|---|---|---|
| Morning | Draw water | Fill the pot at the well and carry it home to Amma |
| Morning | Feed Gauri | Bring fresh grass to the family cow |
| Morning | Find your friends | Gather everyone for the day's games |
| Morning | Palm leaf ride | Pull a friend along on a fallen palm leaf |
| Morning | Marbles | Take aim and flick on the green |
| Morning | Pond | Jump in and splash |
| Afternoon | Gilli danda | Strike the gilli as far as you can |
| Afternoon | Seven stones (lagori) | Topple the tower and build it again |
| Afternoon | Hide and seek | Find your hidden friends |
| Afternoon | First rain | Jump in the puddles |
| Afternoon | Kite | Fly it above the clouds |
| Night | Grandma's story | Sit together under the banyan |
| Free play | Skipping stones | Skip a stone across the pond |
| Free play | Mango thieves | Catch the falling mangoes |
| Free play | Swing | Swing higher and higher |
| Online | Village with friends | Up to eight children walk, wave and talk together |

## Regions and languages

| | |
|---|---|
| **Regions** | Andhra & Telangana, Tamil Nadu, Karnataka, Kerala, West Bengal, Maharashtra, UP & Bihar |
| **Languages** | English, Hindi, Telugu, Tamil, Kannada, Malayalam, Bengali, Marathi |

## Technology

| Layer | Built with |
|---|---|
| Game | React 19, TypeScript, three.js, React Three Fiber, Rapier physics, Zustand |
| Online | TanStack Query, Colyseus client, WebRTC voice |
| Server | Node.js, Fastify, Colyseus, Zod |
| Database | PostgreSQL with Drizzle ORM |
| Models | Blender, exported as GLB |
| Testing | Vitest, Playwright |
| Delivery | Docker, GitHub Actions, installable web app, Android app |

The open-source projects that shaped the design are compared in [reference projects](docs/REFERENCES.md).

## Getting started

```sh
npm install
npm run dev        # game on http://localhost:5173, server on http://localhost:8787 (API pages at /docs)
npm run build      # type checks, then web/dist and server/dist
npm test           # game and server tests
npm run e2e        # browser tests on a phone-size screen, against the real server (after a build)
docker compose up --build   # everything with PostgreSQL on http://localhost:8787
```

Needs Node 22 or newer. Development needs no database: the server runs PostgreSQL's engine inside its own process and forgets everything when it stops. To run the server tests on a real PostgreSQL, set `TEST_DATABASE_URL`.

## How it fits together

```
 phone                                             server (one Node process, one port)
 ┌───────────────────────────────────────┐         ┌──────────────────────────────────────┐
 │ React screens ─ Zustand ─ 3D engine   │  HTTPS  │ Fastify: players, saves, scores      │── PostgreSQL
 │ three.js, React Three Fiber, Rapier   │────────▶│          through Drizzle             │
 │ online/ (loaded only when turned on)  │  WebSkt │ Colyseus: up to 8 children a village │
 └───────────────────────────────────────┘────────▶└──────────────────────────────────────┘
                    └────── shared/: one Zod contract, checked on both sides ──────┘
```

| Folder | What it holds |
|---|---|
| `web/` | The game. `src/ui` screens, `src/engine` village and story, `src/physics` seven stones, `src/online` cloud save, scores, live village, voice |
| `server/` | The API and live village. `src/modules` rules and queries, `src/routes.ts` addresses, `src/village` live rooms, `drizzle/` migrations |
| `shared/` | Data shapes, limits and merge rules used by both |
| `android/`, `blender/`, `tools/` | Android app, models, asset scripts |
| `docs/` | [Reference projects](docs/REFERENCES.md) and [online play and privacy](docs/ONLINE.md) |

## Adding a chapter

1. Add its name and time of day to `web/src/chapters.ts`, and its name to `MEMORY_IDS` in `shared/src/index.ts`.
2. Add `t_<name>` (task) and `m_<name>` (album) in all eight languages to `web/src/engine/more.js`; the tests check for gaps and mixed scripts.
3. Add a function with that name to `DAY` in `web/src/engine/game.js`.

## Putting it online

The `Dockerfile` builds one image with the server and the game. It needs `DATABASE_URL`; migrations run at start. `render.yaml` describes the service and database for Render. Set `TRUST_PROXY` to the number of proxies in front of the server, or rate limits will treat all visitors as one. All settings are in `server/.env.example`.

Voice needs HTTPS, and a relay for many mobile networks: set `TURN_URLS` and `TURN_SECRET` (see [online play and privacy](docs/ONLINE.md)).

Run one server only: villages live in its memory. Growing beyond that means adding Colyseus's Redis driver and a shared store for rate limits.

The files in `web/dist` also work alone on any static host; the online button then stays hidden.

## Android

`android/build.sh` packs the game into an app; its first lines list the tools it needs. Without `VITE_API_URL` the app is offline only. Updates must be signed with the same `android/mitti.keystore`, which is excluded from git: keep a private backup.

Open-source software is listed in [THIRD_PARTY.md](THIRD_PARTY.md).

## Licence

Released under the [MIT Licence](LICENSE). Bundled fonts and libraries keep their own licences.
