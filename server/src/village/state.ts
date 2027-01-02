import { schema, t, type SchemaType } from '@colyseus/schema';

/** One child as the others see them. */
export const Villager = schema({
  word: t.uint8(), number: t.uint16(), girl: t.boolean(),
  x: t.float32(), y: t.float32(), z: t.float32(), ry: t.float32(), speed: t.float32(), pose: t.uint8(), voice: t.boolean(), look: t.string(),
}, 'Villager');
export type Villager = SchemaType<typeof Villager>;
export const Village = schema({ region: t.string(), villagers: t.map(Villager) }, 'Village');
export type Village = SchemaType<typeof Village>;
