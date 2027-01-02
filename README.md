# Kitapati

**A child's day with no fixed plan: play whatever you like.**

Kitapati is the home of *Mitti*, a 3D game for phones about one golden day of childhood in an Indian village. Follow the story from the morning well to grandmother's night tale, or simply wander and choose your own games. Or step out into the wide world: a village, a town or a hi-tech city in any country, with a friend who listens, answers aloud and makes wishes appear. The game works offline, and has an optional online village where friends can meet and talk.

<p>
<img src="docs/images/meet.jpg" width="260" alt="The opening screen: a girl waves from her courtyard above a cream and brown menu">
<img src="docs/images/people.jpg" width="260" alt="A storyteller in Ghana beside a bamboo bicycle, under New Year bunting">
</p>
<p>
<img src="docs/images/ride-bike.jpg" width="195" alt="A girl rides behind a neighbour on a red motorbike, both in helmets">
<img src="docs/images/ride-auto.jpg" width="195" alt="Two friends in a green and yellow auto-rickshaw">
<img src="docs/images/ride-car.jpg" width="195" alt="Three friends in a cream car on a village road">
<img src="docs/images/look.jpg" width="195" alt="The dressing-up page with hats and colours">
</p>
<p>
<img src="docs/images/world-village.jpg" width="195" alt="A village in Japan with a pagoda, a fruit stall and New Year bunting">
<img src="docs/images/world-town.jpg" width="195" alt="A town square in France with a clock tower and a fountain">
<img src="docs/images/world-city.jpg" width="195" alt="A hi-tech city in the Emirates with a glowing globe">
<img src="docs/images/world-people.jpg" width="195" alt="The list of inspiring people, each with a button to visit">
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
| Free play | Explore the world | Visit a village, town or city in any country, by day or night, in sun, rain or snow |
| Free play | Meet people who inspire | Visit the workplace of a real inventor, farmer, teacher, doctor or engineer and hear their story |
| Free play | Rides | Pedal a cycle, or point the way while a grown-up drives a motorbike, a car or an auto-rickshaw. Helmets and seat belts first; the horn works |
| Free play | Games in every country | Skipping rope, a race, planting a tree, a market stall, music and goal shooting |
| Free play | Hands-on work | After their story, try the work of each inspiring person, such as digging a planting pit or building a bamboo cycle |
| At home | My look, my home | Dress up, and decorate eight places in the yard |
| At home | My treasures | A small gift each day, stamps from countries visited, and everything collected so far |
| Free play | Talk with Mitti | Say a wish aloud; the friend answers and does it |
| Online | Village with friends | Up to eight children walk, wave and talk together |

## For parents

Everything that listens or reaches the internet starts switched off and opens only after a grown-up's sum. The parents' corner also sets a daily play time and deletes all data. There are no advertisements, purchases or tracking. Children can hide or report another child, and report an answer of the AI. See the [privacy policy](docs/PRIVACY.md).

## Regions and languages

| | |
|---|---|
| **Regions** | Andhra & Telangana, Tamil Nadu, Karnataka, Kerala, West Bengal, Maharashtra, UP & Bihar |
| **Languages** | English, Hindi, Telugu, Tamil, Kannada, Malayalam, Bengali, Marathi |

## The wide world

| | |
|---|---|
| **Places** | Village, town and hi-tech city in every country, in thirteen building styles with local trees, landmarks, climate and greeting |
| **Calendar** | Starts on 1 January 2027 and then follows the real date, with no end. Every day is a celebration with bunting and fireworks: a festival of the country, a world day, or a day of thanks for someone's work |
| **People who inspire** | Eighteen true stories of people whose work matters more than their fame, nine from India and nine from around the world, told aloud in the eight languages ([who they are, and sources](docs/PEOPLE.md)) |
| **Talking, offline** | Simple wishes in 20 languages: English, Hindi, Telugu, Tamil, Kannada, Malayalam, Bengali, Marathi, Urdu, Spanish, French, Portuguese, German, Russian, Arabic, Chinese, Japanese, Korean, Indonesian and Swahili |
| **Talking, online** | Free conversation in the languages that the phone's speech service and the AI model know, when the server has a Claude API key |
| **Menus** | The eight languages above; names of countries, languages and dates appear in the chosen language wherever the phone knows it |

The friend can travel, change the time and weather, dance, jump, bring things such as a car, a robot or a castle, and, online, build new things from simple shapes. Unsafe wishes are kindly declined, and a worried child is pointed to a grown-up they trust.

## Technology

| Layer | Built with |
|---|---|
| Game | React 19, TypeScript, three.js, React Three Fiber, Rapier physics, Zustand |
| Talking friend | Speech recognition and speech of the browser or Android; Claude API on the server (optional) |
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
| `web/src/world`, `web/src/companion` | Countries, calendar, celebrations, inspiring people and offline phrases; listening, speaking and carrying out wishes |
| `server/` | The API and live village. `src/modules` rules and queries, `src/routes.ts` addresses, `src/village` live rooms, `drizzle/` migrations |
| `shared/` | Data shapes, limits and merge rules used by both |
| `android/`, `blender/`, `tools/` | Android app, models, asset scripts |
| `docs/` | [Reference projects](docs/REFERENCES.md) [online play and privacy](docs/ONLINE.md), [privacy policy](docs/PRIVACY.md) and [Google Play guide](docs/GOOGLE_PLAY.md) |

## Adding a chapter

1. Add its name and time of day to `web/src/chapters.ts`, and its name to `MEMORY_IDS` in `shared/src/index.ts`.
2. Add `t_<name>` (task) and `m_<name>` (album) in all eight languages to `web/src/engine/more.js`; the tests check for gaps and mixed scripts.
3. Add a function with that name to `DAY` in `web/src/engine/game.js`.

## Putting it online

The `Dockerfile` builds one image with the server and the game. It needs `DATABASE_URL`; migrations run at start. `render.yaml` describes the service and database for Render. Set `TRUST_PROXY` to the number of proxies in front of the server, or rate limits will treat all visitors as one. All settings are in `server/.env.example`.

Voice needs HTTPS, and a relay for many mobile networks: set `TURN_URLS` and `TURN_SECRET` (see [online play and privacy](docs/ONLINE.md)).

**Talking friend.** Set `ANTHROPIC_API_KEY` on the server to allow free conversation; answers are billed to that account. `COMPANION_PLAYER_LIMIT` and `COMPANION_TOTAL_LIMIT` cap the answers per day, and `COMPANION_MODEL` chooses another model. The default model needs an account with 30-day data retention, and a declined request is retried on a fallback model. Without a key the built-in phrases answer. Read [online play and privacy](docs/ONLINE.md) first.

Run one server only: villages live in its memory. Growing beyond that means adding Colyseus's Redis driver and a shared store for rate limits.

The files in `web/dist` also work alone on any static host; the online button then stays hidden.

## Android

`android/build.sh` packs the game into `Mitti.apk` for a phone and `Mitti.aab` for Google Play ([step by step](docs/GOOGLE_PLAY.md)); its first lines list the tools it needs. Without `VITE_API_URL` the app has no online village or free conversation; the built-in phrases still work through the phone's own speech services. Updates must be signed with the same `android/mitti.keystore`, which is excluded from git: keep a private backup.

Open-source software is listed in [THIRD_PARTY.md](THIRD_PARTY.md).

## Licence

Released under the [MIT Licence](LICENSE). Bundled fonts and libraries keep their own licences.
