/** The story in order, with the time of day at which each chapter starts (0 morning, 1 afternoon, 2 dusk, 3 night). */
export const CHAPTERS = [
  ['water', 0], ['cow', .15], ['friends', .3], ['frond', .5], ['marbles', .7], ['pond', .85],
  ['gilli', 1.05], ['lagori', 1.13], ['hide', 1.2], ['rain', 1.3], ['kite', 1.5], ['story', 2],
] as const;
export type Chapter = typeof CHAPTERS[number][0];
export const STAGES: readonly Chapter[] = CHAPTERS.map(c => c[0]);
export const HOURS: readonly number[] = CHAPTERS.map(c => c[1]);
/** Saves are matched by name, so adding a chapter never moves a player to the wrong place. */
export const chapterIndex = (name: string) => Math.max(0, STAGES.indexOf(name as Chapter));
/** Pictures in the memory album: every chapter, then the free-play extras. */
export const MEMORIES: readonly string[] = [...STAGES, 'skip', 'mango', 'swing'];
