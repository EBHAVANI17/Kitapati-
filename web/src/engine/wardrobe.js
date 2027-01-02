// What the child wears. A look is six small numbers: top, lower half, border, pattern, skin and something extra; 0 keeps the village's own.
import { Builder, solidMaterial } from './solids.js';

export const CLOTH = [0xc8452f, 0xe8a13a, 0xf2c94c, 0x1f8a5b, 0x2fa3a0, 0x2f6fa8, 0x3b3f8f, 0x7a4fa0, 0xd61f69, 0xf2a7b8, 0xfaf3e2, 0x6b4226];
export const SKINS = [0xe8bf98, 0xd9a578, 0xc98a5e, 0xa96f4a, 0x85532f, 0x5f3a22];
export const PATTERNS = 5, EXTRA_AFTER = [0, 0, 0, 0, 0, 2, 4, 7, 12];
const numbers = code => String(code || '').split('.').map(Number);

/** The clothes and the skin for a look, on top of what the region wears. */
export function outfit(base, code) {
  const [top, bottom, trim, pat, skin, extra] = numbers(code), p = pat ? pat - 1 : null, hat = [2, 3, 6, 8].includes(extra);
  return { look: { top: CLOTH[top - 1] ?? base.top, bottom: CLOTH[bottom - 1] ?? base.bottom, trim: CLOTH[trim - 1] ?? base.trim, pat: p === null ? base.pat : [p, p, base.pat[2]], hide: hat && !base.hide.includes(1) ? [...base.hide, 1] : base.hide }, skin: SKINS[skin - 1] };
}
// Each thing is built round the middle of the skull; [bone, rows]. Sizes are for a child's head of about 20 cm.
const ring = (n, r, y, f) => Array.from({ length: n }, (_, i) => f(Math.sin(i / n * 6.283) * r, y, Math.cos(i / n * 6.283) * r, i));
const arc = (n, r, rise, f) => Array.from({ length: n }, (_, i) => { const a = Math.PI * (i + .5) / n; return f(Math.cos(a) * r, Math.sin(a) * rise, i); });
const loop = (x, r, c) => Array.from({ length: 18 }, (_, i) => ['ball', x + Math.cos(i * .349) * r, Math.sin(i * .349) * r, 0, .021, .021, .02, c]);
const MADE = {
  1: ['head', arc(15, .178, .155, (x, y, i) => ['ball', x, y, (i % 2) * .016, .046, .042, .046, i % 5 === 2 ? 0xf7a81b : 0xfffdf4]), [0, .005, -.035, 0]],
  2: ['head', [['dome', 0, .02, 0, .37, .16, .38, 0xc8452f], ['tube', 0, 0, 0, .375, .045, .385, 0xfaf3e2], ['box', 0, 0, .2, .25, .022, .17, 0xc8452f], ['ball', 0, .17, 0, .04, .03, .04, 0xfaf3e2]], [0, .062, -.012, -.1]],
  3: ['head', [['tube', 0, 0, 0, .54, .018, .54, 0xe6c27a], ['dome', 0, .01, 0, .365, .165, .375, 0xe0b560], ['tube', 0, .012, 0, .378, .04, .388, 0xa8321f]], [0, .068, -.012, -.14]],
  4: ['head', [...loop(-.06, .05, 0x5f3519), ...loop(.06, .05, 0x5f3519), ['box', 0, .002, .002, .03, .011, .011, 0x5f3519], ['box', -.118, .002, -.07, .01, .012, .14, 0x5f3519], ['box', .118, .002, -.07, .01, .012, .14, 0x5f3519]], [0, .012, .168, 0]],
  5: ['spine', [['box', 0, 0, 0, .22, .23, .1, 0x2f6fa8], ['box', 0, .025, -.06, .16, .1, .04, 0xf2c94c], ['dome', 0, .225, 0, .22, .05, .1, 0x2f6fa8], ['box', -.085, .03, .1, .03, .21, .02, 0x6b4226], ['box', .085, .03, .1, .03, .21, .02, 0x6b4226]], [0, .01, -.15, 0]],
  6: ['head', ring(12, .182, 0, (x, y, z, i) => ['ball', x, y, z, .068, .062, .068, [0xe0457f, 0xfffdf4, 0xf7a81b, 0x7a4fa0][i % 4]]).concat(ring(12, .176, 0, (x, y, z) => ['ball', x * .97 + z * .26, y - .005, z * .97 - x * .26, .05, .035, .05, 0x4a9640])), [0, .058, -.01, -.2]],
  7: ['head', [['ball', -.185, 0, 0, .06, .12, .12, 0xa8321f], ['ball', .185, 0, 0, .06, .12, .12, 0xa8321f], ...arc(17, .19, .165, (x, y) => ['ball', x, y + .03, 0, .04, .04, .045, 0x3b2415])], [0, -.02, -.01, 0]],
  8: ['head', [['ball', 0, -.01, 0, .52, .03, .46, 0x8a6a3c], ['dome', 0, 0, 0, .36, .17, .37, 0x9a7846], ['tube', 0, .008, 0, .37, .036, .38, 0x5f3519]], [0, .068, -.012, -.12]],
};
const ready = new Map(); let mat;
/** Puts on the extra thing; call it once for every new actor. */
export function wear(actor, code) {
  const n = numbers(code)[5], extra = MADE[n]; if (!extra) return; const [bone, rows, [x, y, z, tilt]] = extra; if (!ready.has(n)) { const B = new Builder(); for (const [shape, px, py, pz, w, h, d, c] of rows) B.add(shape, px, py, pz, w, h, d, c); ready.set(n, B.mesh(mat ||= solidMaterial())); }
  const m = ready.get(n).clone(); m.position.set(x, y, z); m.rotation.x = tilt; m.receiveShadow = false; actor.b[bone].add(m); if (bone === 'head') actor.hat = m;
}
