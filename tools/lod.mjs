// Writes assets/lod.bin: lighter index lists for the heaviest models, sharing the full model's vertices.
// Run: NODE_PATH is not used by ES modules, so install @gltf-transform/core, /extensions and meshoptimizer next to this folder first.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptSimplifier as M } from 'meshoptimizer';
import { writeFileSync } from 'node:fs';
const A = process.argv[2] || 'assets', io = new NodeIO().registerExtensions(ALL_EXTENSIONS); await M.ready;
const want = { girl: .24, boy: .24, amma: .24, granny: .24, gpa: .24, cow: .5, palm: .4, house_tile: .35, house_thatch: .4, well: .4, ground: .5, hen: .4, lotus: .35 };
const head = {}, chunks = []; let off = 0;
for (const f of ['chars', 'world']) {
  const doc = await io.read(`${A}/${f}.glb`);
  for (const n of doc.getRoot().listNodes()) {
    const mesh = n.getMesh(); if (!mesh) continue; const name = n.getName().replace(/_mesh$/, ''), r = want[name]; if (!r) continue;
    const p = mesh.listPrimitives()[0], pos = p.getAttribute('POSITION'), P = new Float32Array(pos.getCount() * 3), e = []; for (let i = 0; i < pos.getCount(); i++) { pos.getElement(i, e); P.set(e, i * 3); }
    const I = new Uint32Array(p.getIndices().getArray()), goal = Math.floor(I.length * r / 3) * 3; let [out, err] = M.simplify(I, P, 3, goal, .03, []);
    if (out.length > goal * 1.6) [out, err] = M.simplifySloppy(I, P, 3, null, goal, .05);
    const wide = pos.getCount() > 65535, b = wide ? out : new Uint16Array(out); head[name] = [off, out.length, wide ? 4 : 2]; chunks.push(Buffer.from(b.buffer, b.byteOffset, b.byteLength)); off += b.byteLength; if (off % 4) { chunks.push(Buffer.alloc(4 - off % 4)); off += 4 - off % 4; }
    console.log(name, I.length / 3, '->', out.length / 3, err.toFixed(4));
  }
}
const h = Buffer.from(JSON.stringify(head)), pad = Buffer.alloc((4 - (h.length + 4) % 4) % 4, 32), len = Buffer.alloc(4); len.writeUInt32LE(h.length + pad.length); writeFileSync(`${A}/lod.bin`, Buffer.concat([len, h, pad, ...chunks]));
