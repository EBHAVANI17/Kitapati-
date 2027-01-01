import type { Climate, Country, Style } from './countries';

/** How each part of the world builds. Colours are sRGB. */
export type Roof = 'gable' | 'steep' | 'hip' | 'curved' | 'flat' | 'thatch' | 'dome';
export type Tree = 'mango' | 'palm' | 'neem' | 'tall' | 'banana' | 'pine' | 'cypress' | 'acacia' | 'round' | 'birch' | 'cactus' | 'blossom';
export type Landmark = 'chhatri' | 'pagoda' | 'stupa' | 'dome' | 'portal' | 'baobab' | 'belltower' | 'clock' | 'stave' | 'onion' | 'pyramid' | 'lighthouse' | 'longhouse';
export interface Look { walls: number[]; roof: Roof; roofs: number[]; town: Roof; trim: number; trees: Tree[]; landmark: Landmark; accent: number; timber?: boolean; stilts?: boolean; round?: boolean }
export const LOOKS: Record<Style, Look> = {
  southasia: { walls: [0xf3e6cf, 0xf2c58e, 0x9fc9c4, 0xe9a58b, 0xf4dd9a], roof: 'gable', roofs: [0xa8492a, 0x96432c], town: 'flat', trim: 0xa8331f, trees: ['mango', 'palm', 'neem'], landmark: 'chhatri', accent: 0xf7a81b },
  eastasia: { walls: [0xf1ece0, 0xe6d9c0, 0xd9c6a6], roof: 'curved', roofs: [0x47525c, 0x3b4a4a, 0x5a4a44], town: 'curved', trim: 0x6b2f22, trees: ['blossom', 'pine', 'round'], landmark: 'pagoda', accent: 0xd6402f, timber: true },
  southeast: { walls: [0xb07a4a, 0xc89a62, 0xd9b98a], roof: 'steep', roofs: [0x8a4a2a, 0x6e5038, 0x9a5a30], town: 'hip', trim: 0x6a3a1c, trees: ['palm', 'banana', 'mango'], landmark: 'stupa', accent: 0xe8b53a, stilts: true },
  arab: { walls: [0xe6cfa2, 0xdcc090, 0xefe0c0], roof: 'flat', roofs: [0xcdb383], town: 'flat', trim: 0x2c7a86, trees: ['palm', 'palm', 'acacia'], landmark: 'dome', accent: 0x1f9a8a },
  central: { walls: [0xe8d8b6, 0xf0e8d6, 0xd9b98c], roof: 'hip', roofs: [0xa8553a, 0x8a5a44], town: 'hip', trim: 0x2a6fa8, trees: ['cypress', 'round', 'pine'], landmark: 'portal', accent: 0x2a8fc0 },
  africa: { walls: [0xc8814a, 0xb86a3a, 0xd9a066, 0xe8c48a], roof: 'thatch', roofs: [0xb8954a, 0xa8843e], town: 'gable', trim: 0x3a2a1c, trees: ['acacia', 'palm', 'mango'], landmark: 'baobab', accent: 0xe8a11c, round: true },
  mediterranean: { walls: [0xfaf6ec, 0xf4d9a8, 0xeebb8a, 0xf6ead2], roof: 'hip', roofs: [0xc4683e, 0xb85a34], town: 'hip', trim: 0x2f6fa8, trees: ['cypress', 'round', 'cypress'], landmark: 'belltower', accent: 0x2f7dc4 },
  europe: { walls: [0xf1e6d2, 0xe0c9a4, 0xc98a62, 0xd9d4c8], roof: 'steep', roofs: [0x8a4232, 0x59616b, 0x6f4436], town: 'steep', trim: 0x5a3a26, trees: ['round', 'birch', 'round'], landmark: 'clock', accent: 0xb3262a, timber: true },
  nordic: { walls: [0xa8322a, 0xd9a83a, 0xe9e6dd, 0x3f6f86], roof: 'steep', roofs: [0x3b4148, 0x4a4038], town: 'steep', trim: 0xf6f3ea, trees: ['pine', 'birch', 'pine'], landmark: 'stave', accent: 0xe0b23a },
  slavic: { walls: [0x9a6a42, 0xe9dfc8, 0x8fb0c4, 0xe6c46a], roof: 'steep', roofs: [0x4f6a4a, 0x7a4632, 0x55606c], town: 'hip', trim: 0xf6f3ea, trees: ['birch', 'pine', 'round'], landmark: 'onion', accent: 0x2f7dc4 },
  latin: { walls: [0xe8763a, 0x3fa7b0, 0xf2c23a, 0xd9527a, 0x7db56a], roof: 'gable', roofs: [0xb5562e, 0xa04a2a], town: 'flat', trim: 0xfaf3e2, trees: ['palm', 'mango', 'cactus'], landmark: 'pyramid', accent: 0xe0457f },
  america: { walls: [0xf2f0e8, 0xa8382c, 0xb9c8d2, 0xd9c9a2], roof: 'gable', roofs: [0x59616b, 0x6a4a3c], town: 'flat', trim: 0xfafaf6, trees: ['round', 'pine', 'round'], landmark: 'lighthouse', accent: 0xc8322c },
  oceania: { walls: [0xe9e2d2, 0xc99a68, 0xb9d2cc, 0xe8c48a], roof: 'hip', roofs: [0x8a3f2c, 0x55707a, 0xa88a52], town: 'gable', trim: 0x7a2a1c, trees: ['palm', 'round', 'round'], landmark: 'longhouse', accent: 0x1f9a8a },
};
export const GROUND: Record<Climate, { soil: number; grass: [number, number] }> = {
  h: { soil: 0xb5673a, grass: [0x7f9a3a, 0xa9b04c] }, d: { soil: 0xd2a56e, grass: [0xb9a45a, 0xd2bb7a] }, t: { soil: 0xa07a52, grass: [0x6f9a45, 0x94b255] }, c: { soil: 0x8a6f56, grass: [0x64904e, 0x86a45c] },
};
/** Neighbouring countries build alike but never look the same: each has its own order of colours and trees. */
export function lookOf(c: Country) {
  const n = c.code.charCodeAt(0) * 7 + c.code.charCodeAt(1) * 13, turn = <T,>(a: T[]) => a.map((_, i) => a[(i + n) % a.length]!), l = LOOKS[c.style];
  const trees: Tree[] = c.climate === 'd' ? l.trees.map(t => t === 'mango' || t === 'banana' ? 'acacia' : t === 'round' ? 'cypress' : t) : c.climate === 'c' ? ['pine', 'birch', 'pine'] : l.trees;
  return { ...l, walls: turn(l.walls), roofs: turn(l.roofs), trees, ...GROUND[c.climate], seed: n };
}

/** A greeting for the gate and the people of a place. */
const HELLO: Record<string, string> = Object.fromEntries(('en Hello|hi नमस्ते|te నమస్తే|ta வணக்கம்|kn ನಮಸ್ಕಾರ|ml നമസ്കാരം|bn নমস্কার|mr नमस्कार|gu નમસ્તે|pa ਸਤ ਸ੍ਰੀ ਅਕਾਲ|ur السلام علیکم|si ආයුබෝවන්|ne नमस्ते|fa سلام|zh 你好|zh-TW 你好|zh-HK 你好|ja こんにちは|ko 안녕하세요|mn Сайн байна уу|th สวัสดี|vi Xin chào|lo ສະບາຍດີ|km សួស្តី|my မင်္ဂလာပါ|ms Selamat datang|id Halo|fil Kumusta|ar مرحبا|he שלום|tr Merhaba|az Salam|uz Salom|kk Сәлем|ky Салам|tg Салом|tk Salam|sw Jambo|rw Muraho|am ሰላም|ti ሰላም|so Salaan|fr Bonjour|pt Olá|pt-BR Olá|pt-PT Olá|es Hola|mg Salama|it Ciao|el Γεια σου|mt Bonġu|ca Hola|hr Bok|sl Živjo|sq Përshëndetje|sr Zdravo|de Hallo|nl Hallo|sv Hej|nb Hei|da Hej|fi Hei|is Halló|et Tere|lv Sveiki|lt Labas|ru Привет|uk Привіт|be Прывітанне|pl Cześć|cs Ahoj|sk Ahoj|hu Szia|ro Salut|bg Здравей|bs Zdravo|mk Здраво|ka გამარჯობა|hy Բարև|sm Talofa|to Mālō e lelei|kl Aluu').split('|').map(s => { const i = s.indexOf(' '); return [s.slice(0, i), s.slice(i + 1)]; }));
export const greeting = (lang: string) => HELLO[lang] ?? HELLO.en!;
