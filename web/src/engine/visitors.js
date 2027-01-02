import * as THREE from 'three';
import { BOYISH, OUTFITS } from './outfits.js';
import { outfit, wear } from './wardrobe.js';

// Children from other phones, shown in the village. They arrive ten times a second and are smoothed in between.
const list = new Map(); let add, drop, region;

function nameTag(text) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), font = '600 40px "Baloo 2","Baloo Tammudu 2","Baloo Thambi 2","Baloo Tamma 2","Baloo Chettan 2","Baloo Da 2",sans-serif'; g.font = font; c.width = Math.min(512, Math.ceil(g.measureText(text).width) + 44); c.height = 68;
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(53,20,11,.62)'; g.beginPath(); g.roundRect(0, 4, c.width, 60, 26); g.fill(); g.fillStyle = '#fff4dc'; g.fillText(text, c.width / 2, 36, c.width - 24);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false })); s.scale.set(c.width / 68 * .21, .21, 1); return s;
}
const forget = v => { v.tag.material.map.dispose(); v.tag.material.dispose(); drop(v.a); };

export const visitors = {
  connect(a, d, r) { add = a; drop = d; region = r; },
  /** The latest picture of everyone else: [{ id, name, girl, look, x, y, z, ry, speed, pose }]. */
  sync(all) {
    const here = new Set(all.map(p => p.id)); for (const [id, v] of list) if (!here.has(id)) { forget(v); list.delete(id); }
    for (const p of all) {
      let v = list.get(p.id);
      if (!v) { const R = region(), base = p.girl ? R.girl : R.boy, [top, bottom, trim, skin] = OUTFITS[p.look % OUTFITS.length], d = outfit({ top, bottom, trim, pat: p.girl ? base.pat : [2, 0, 0], hide: p.girl ? base.hide : BOYISH }, p.dress), a = add(p.girl ? 'girl' : 'boy', d.look, { skin: d.skin ?? skin }); wear(a, p.dress); a.pos.set(p.x, p.y, p.z); a.ry = p.ry; const tag = nameTag(p.name); tag.position.set(0, 1.66, 0); a.obj.add(tag); list.set(p.id, v = { a, tag }); }
      v.to = p;
    }
  },
  step(dt) {
    for (const { a, to } of list.values()) {
      if (Math.hypot(to.x - a.pos.x, to.z - a.pos.z) > 6) a.pos.set(to.x, to.y, to.z);
      const k = 1 - Math.exp(-dt * 9), y = a.pos.y; a.pos.x += (to.x - a.pos.x) * k; a.pos.y += (to.y - a.pos.y) * k; a.pos.z += (to.z - a.pos.z) * k;
      const turn = Math.atan2(Math.sin(to.ry - a.ry), Math.cos(to.ry - a.ry)); a.ry += turn * k; a.speed += (to.speed - a.speed) * k; a.pose = to.pose; a.air = Math.abs(a.pos.y - y) > dt * .9 ? 1 : 0;
    }
  },
  /** Somebody's voice is heard: their mouth moves and their name turns gold. */
  speaking(id, on) { const v = list.get(id); if (!v) return; if (on) v.a.talk = .25; v.tag.material.color.setHex(on ? 0xffc23d : 0xffffff); },
  clear() { for (const v of list.values()) forget(v); list.clear(); },
  list,
};
