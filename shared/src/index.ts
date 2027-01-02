import { z } from 'zod';

/** The contract between the game and the server. Both sides import it, so they cannot drift apart. */

export const REGION_IDS = ['andhra', 'tamil', 'karnataka', 'kerala', 'bengal', 'maharashtra', 'north'] as const;
export const regionId = z.enum(REGION_IDS);
export const who = z.enum(['girl', 'boy']);

/** Nicknames are picked by the server from this list: nobody can type a name, so nobody can type a real one. */
export const NICKNAMES = ['peacock', 'elephant', 'parrot', 'deer', 'sparrow', 'squirrel', 'lotus', 'jasmine', 'mango', 'moon', 'star', 'cloud'] as const;
export const nickname = z.object({ word: z.number().int().min(0).max(NICKNAMES.length - 1), number: z.number().int().min(1).max(999) });
export type Nickname = z.infer<typeof nickname>;

/** Highest score each game can really produce; anything above is refused. */
export const BOARDS = { gilli: 35, skip: 20, mango: 12, swing: 90 } as const;
export const BOARD_IDS = ['gilli', 'skip', 'mango', 'swing'] as const satisfies readonly (keyof typeof BOARDS)[];
export type Board = typeof BOARD_IDS[number];
export const board = z.enum(BOARD_IDS);

/** Album pictures the game can take. */
export const MEMORY_IDS = ['water', 'cow', 'friends', 'frond', 'marbles', 'pond', 'gilli', 'lagori', 'hide', 'rain', 'kite', 'story', 'skip', 'mango', 'swing'] as const;
export const memoryId = z.enum(MEMORY_IDS);
export const MEMORY_MAX_BYTES = 120_000;

export const story = z.object({
  v: z.literal(3), at: z.string().max(20), stage: z.number().int().min(0).max(30), region: regionId, who,
  gold: z.array(z.number().int().min(0).max(11)).max(12), best: z.number().min(0).max(100),
});
export type Story = z.infer<typeof story>;
export const records = z.partialRecord(board, z.number().min(0).max(100));
/** What the child wears, as six small numbers: top, skirt or trousers, trim, pattern, skin, and something extra. 0 keeps the village's own clothes. */
export const lookCode = z.string().regex(/^\d{1,2}(\.\d{1,2}){5}$/);
/** One place in the yard for each letter: which thing stands there, 0 for none. */
export const homeCode = z.string().regex(/^\d{1,2}(\.\d{1,2}){7}$/);
const names = (max: number) => z.array(z.string().regex(/^[A-Za-z0-9-]{1,24}$/)).max(max);
/** More than two years of daily gifts, which still fits into one save. */
export const MOST_GIFTS = 800;
/** Everything collected: gift days, countries visited, people met, things made and trees planted. */
export const treasures = z.object({ look: lookCode.optional(), home: homeCode.optional(), gifts: z.array(z.iso.date()).max(MOST_GIFTS), bonus: z.array(z.iso.date()).max(MOST_GIFTS), stamps: names(260), met: names(80), made: names(80), trees: names(260) });
export type Treasures = z.infer<typeof treasures>;
export const progress = z.object({ story: story.nullable(), records, treasures: treasures.optional() });
export type Progress = z.infer<typeof progress>;

export const player = z.object({ id: z.uuid(), nickname, createdAt: z.iso.datetime() });
export type Player = z.infer<typeof player>;
export const session = z.object({ token: z.string(), player });
export type Session = z.infer<typeof session>;

export const save = z.object({ revision: z.number().int(), progress: progress.nullable(), memories: z.array(memoryId), savedAt: z.iso.datetime().nullable() });
export type Save = z.infer<typeof save>;
/** `baseRevision` is the copy this phone last saw; the server refuses to overwrite a newer one. */
export const saveRequest = z.object({ baseRevision: z.number().int().min(0), progress });

export const period = z.enum(['week', 'all']);
export type Period = z.infer<typeof period>;
export const scoreRequest = z.object({ score: z.number().int().min(1).max(100), region: regionId });
export const scoreRow = z.object({ rank: z.number().int(), nickname, region: regionId, score: z.number().int(), me: z.boolean() });
export type ScoreRow = z.infer<typeof scoreRow>;
export const leaderboard = z.object({ board, period, rows: z.array(scoreRow), mine: scoreRow.nullable() });
export type Leaderboard = z.infer<typeof leaderboard>;

/** No letters or digits that look alike. */
const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const makeCode = (length: number, random: (n: number) => number) => Array.from({ length }, () => CODE_ALPHABET[random(CODE_ALPHABET.length)]).join('');
const codeOf = (length: number) => z.string().trim().toUpperCase().regex(new RegExp(`^[${CODE_ALPHABET}]{${length}}$`));
export const TRANSFER_CODE_LENGTH = 8, VILLAGE_CODE_LENGTH = 6, TRANSFER_MINUTES = 10;
export const transferCode = codeOf(TRANSFER_CODE_LENGTH), villageCode = codeOf(VILLAGE_CODE_LENGTH);
export const transfer = z.object({ code: z.string(), expiresAt: z.iso.datetime() });

/** Joining a village: with a code to meet friends, without one to join whoever is there. */
export const villageRequest = z.object({ region: regionId, who, code: villageCode.optional(), look: lookCode.optional() });
export const VILLAGE_ROOM = 'village', VILLAGE_SIZE = 8, WORLD_LIMIT = 45, SEND_MS = 100;
/** What a child can be seen doing. There is no written chat, and voice exists only in villages joined with a code. */
export const POSES = ['idle', 'wave', 'cheer', 'sit', 'swing', 'carry'] as const;
export const move = z.object({
  x: z.number().min(-WORLD_LIMIT).max(WORLD_LIMIT), y: z.number().min(-2).max(12), z: z.number().min(-WORLD_LIMIT).max(WORLD_LIMIT),
  ry: z.number().min(-1000).max(1000), speed: z.number().min(0).max(8), pose: z.number().int().min(0).max(POSES.length - 1),
});
export type Move = z.infer<typeof move>;

/** Telling the village about a child who behaves badly. There is no free text, so nothing private can be written here. */
export const REPORT_REASONS = ['words', 'behaviour', 'other'] as const;
export const reportReason = z.enum(REPORT_REASONS);
export type ReportReason = z.infer<typeof reportReason>;
export type ReplyReason = typeof REPLY_REASONS[number];
export const villagerReport = z.object({ to: z.string().max(40), reason: reportReason });
export const villagerBlock = z.object({ to: z.string().max(40) });
/** This many different children must report somebody within a week before their voice is paused. */
export const QUIET_AFTER = 3;
/** An answer of the talking friend that was not right. Only this one answer is sent. */
export const REPLY_REASONS = ['unsafe', 'wrong', 'other'] as const;
export const replyReport = z.object({ said: z.string().trim().min(1).max(600), reason: z.enum(REPLY_REASONS) });

/** Voice: the server only passes these introductions between two phones; the sound itself never reaches it. */
export const voiceSwitch = z.object({ on: z.boolean() });
export const voiceSignal = z.object({ to: z.string().max(40), type: z.enum(['offer', 'answer']), sdp: z.string().startsWith('v=0').max(12_000) });
export type VoiceSignal = z.infer<typeof voiceSignal>;
export const iceConfig = z.object({ iceServers: z.array(z.object({ urls: z.array(z.string()), username: z.string().optional(), credential: z.string().optional() })), iceTransportPolicy: z.enum(['all', 'relay']) });
export type IceConfig = z.infer<typeof iceConfig>;

/** The talking friend. It can only answer and choose from these actions, whatever it is asked. */
export const PLACE_KINDS = ['village', 'town', 'city'] as const;
export const placeKind = z.enum(PLACE_KINDS);
export type PlaceKind = z.infer<typeof placeKind>;
export const TIMES = ['morning', 'afternoon', 'evening', 'night'] as const, WEATHERS = ['clear', 'rain', 'snow'] as const, MOVES = ['dance', 'jump', 'sit', 'wave', 'run', 'stop'] as const;
export const THINGS = ['car', 'cycle', 'motorbike', 'auto', 'train', 'plane', 'rocket', 'robot', 'ball', 'cake', 'tree', 'flower', 'castle', 'fireworks'] as const;
export const SHAPES = ['box', 'ball', 'cone', 'tube', 'dome', 'roof', 'ring'] as const;
const metres = z.number().transform(n => Math.max(-6, Math.min(12, n))), size = z.number().transform(n => Math.max(.02, Math.min(10, Math.abs(n))));
/** One simple solid. x, z: centre; y: height of its underside. */
export const part = z.object({ shape: z.enum(SHAPES), x: metres, y: metres, z: metres, w: size, h: size, d: size, turn: z.number(), color: z.string().regex(/^#[0-9a-fA-F]{6}$/) });
export type Part = z.infer<typeof part>;
export const MAX_PARTS = 40, MAX_ACTIONS = 5;
export const languageTag = z.string().regex(/^[a-z]{2,3}(-[A-Za-z0-9]{2,8}){0,2}$/), countryCode = z.string().regex(/^[A-Z]{2}$/);
export const action = z.discriminatedUnion('do', [
  z.object({ do: z.literal('place'), kind: placeKind }), z.object({ do: z.literal('country'), code: countryCode }), z.object({ do: z.literal('time'), time: z.enum(TIMES) }),
  z.object({ do: z.literal('weather'), weather: z.enum(WEATHERS) }), z.object({ do: z.literal('move'), move: z.enum(MOVES) }), z.object({ do: z.literal('bring'), thing: z.enum(THINGS) }),
  z.object({ do: z.literal('build'), name: z.string().max(60), parts: z.array(part).min(1).max(MAX_PARTS) }), z.object({ do: z.literal('language'), tag: languageTag }), z.object({ do: z.literal('clear') }),
]);
export type Action = z.infer<typeof action>;
export const companionRequest = z.object({
  text: z.string().trim().min(1).max(300), lang: languageTag, country: countryCode, kind: placeKind, date: z.iso.date(),
  history: z.array(z.object({ from: z.enum(['child', 'friend']), text: z.string().max(400) })).max(8),
});
export type CompanionRequest = z.infer<typeof companionRequest>;
export const companionReply = z.object({ say: z.string(), actions: z.array(action) });
export type CompanionReply = z.infer<typeof companionReply>;

/** `companion` tells whether this server has a talking friend that understands free speech. */
export const status = z.object({ service: z.literal('mitti'), version: z.string(), online: z.number().int(), companion: z.boolean().default(false) });
export const apiError = z.object({ error: z.string(), message: z.string() });

/** Joins two copies of the same childhood: the story that is further on, and the best of every record. */
export function mergeProgress(a: Progress, b: Progress): Progress {
  const further = !a.story ? b.story : !b.story ? a.story : b.story.stage > a.story.stage ? b.story : a.story;
  const best: Progress['records'] = {};
  for (const k of BOARD_IDS) { const n = Math.max(a.records[k] ?? 0, b.records[k] ?? 0); if (n) best[k] = n; }
  const x = a.treasures, y = b.treasures, both = <T,>(p: T[], q: T[]) => [...new Set([...p, ...q])];
  const treasures = !x ? y : !y ? x : { look: y.look ?? x.look, home: y.home ?? x.home, gifts: both(x.gifts, y.gifts).sort().slice(-MOST_GIFTS), bonus: both(x.bonus, y.bonus).sort().slice(-MOST_GIFTS), stamps: both(x.stamps, y.stamps), met: both(x.met, y.met), made: both(x.made, y.made), trees: both(x.trees, y.trees) };
  return { story: further, records: best, ...(treasures && { treasures }) };
}
