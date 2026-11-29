import * as THREE from 'three';
import { PI, R, TAU, ri } from '../core/math';
import { G } from '../game/state';
import { S } from '../render/buckets';
import { GEO, gBox, gCone, gSph, glowSprite, mesh } from '../render/geometry';
import { MAT } from '../render/materials';
import { part, type Kit } from '../actors/models/kit';
import { PROPS } from './propKit';
import { barrel, barrelBroken, chestBody, chestLid, cocoon, cocoonBroken, coffinBody, coffinLid, urn as urnModel, urnBroken } from './propModels';
import { variant } from './props';
import { T } from './consts';
import { CHEST_ITEM_CHANCE } from '../rules/loot';
import type { Axis, Barrel, BreakKind, Chest, Door, Trap } from '../game/types';

export function makeChest(x: number, z: number, ry: number, isKey: boolean): Chest {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry;
  // the key chest is bound in gold, the others in iron
  const trim = isKey ? 'gold' : 'iron';
  part(g, `chest:${trim}`, k => chestBody(k, trim), PROPS);
  const lid = new THREE.Group(); lid.position.set(0, .48, -.29); g.add(lid);
  part(lid, `chestLid:${trim}`, k => chestLid(k, trim), PROPS);
  let glow: THREE.Sprite | null = null; if (isKey) glow = glowSprite(0xffc060, 1.2, g, 0, .7, 0);
  G.L.group.add(g);
  return { g, lid, glow, open: false, t: 0, x, z, isKey, gold: ri(6, 18), hasItem: R() < CHEST_ITEM_CHANCE, shelf: false, coffin: false, ambush: false };
}

/**
 * A catacomb coffin (SPEC §12.4), opened like a chest: its lid bursts open when the hero comes near. It holds a little
 * gold and seldom an item; an `ambush` coffin holds a skeleton instead, which climbs out.
 */
export function makeCoffin(x: number, z: number, ry: number, ambush: boolean): Chest {
  const v = variant(x, z), g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry;
  part(g, `coffin${v}`, k => coffinBody(k, v), PROPS);
  const lid = new THREE.Group(); lid.position.set(0, .42, -.3); g.add(lid);
  part(lid, `coffinLid${v}`, k => coffinLid(k, v), PROPS);
  G.L.group.add(g);
  return { g, lid, glow: null, open: false, t: 0, x, z, isKey: false, gold: ambush ? 0 : ri(2, 9), hasItem: !ambush && R() < CHEST_ITEM_CHANCE / 2, shelf: false, coffin: true, ambush };
}

/** Whole and broken models of each breakable kind. */
const BREAKABLE: Record<BreakKind, [(k: Kit, v: number) => void, (k: Kit, v: number) => void]> = {
  barrel: [barrel, barrelBroken], urn: [urnModel, urnBroken], cocoon: [cocoon, cocoonBroken],
};

/**
 * A breakable barrel (SPEC §6.3), catacomb burial urn or spider-den cocoon (§12.4) on cell `tile` (-1: its cell also
 * holds a crate). Its turn draws one number from the current stream, as the static barrel prop did, so levels
 * generate as before.
 */
export function makeBarrel(x: number, z: number, tile: number, kind: BreakKind = 'barrel'): Barrel {
  const v = variant(x, z), g = new THREE.Group(), whole = new THREE.Group();
  g.position.set(x, 0, z); g.rotation.y = R() * TAU; g.add(whole);
  part(whole, `${kind}${v}`, k => BREAKABLE[kind][0](k, v), PROPS);
  G.L.group.add(g);
  return { g, whole, x, z, v, tile, broken: false, kind };
}

/** Swaps a barrel for its remains; once its whole cluster is broken, its cell no longer blocks. No effects or loot. */
export function setBroken(b: Barrel): void {
  b.broken = true; b.whole.visible = false;
  part(b.g, `${b.kind}Broken${b.v}`, k => BREAKABLE[b.kind][1](k, b.v), PROPS);
  const L = G.L;
  if (b.tile >= 0 && L.barrels.every(o => o.tile !== b.tile || o.broken)) { L.propAt[b.tile] = null; L.navBlock[b.tile] = 0; }
}

const BOOK_COLS = [0x8a2a20, 0x2a3a8a, 0x5a2a7a, 0x2a6a3a, 0x8a6a2a, 0x3a2a1a];
const bookMats = BOOK_COLS.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .8 }));

/** Bookshelf (D1 bookcase): a tall frame of books against the wall; opening it drops one book (SPEC §5.1). */
export function makeShelf(x: number, z: number, ry: number): Chest {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry;
  mesh(gBox(1.3, 1.9, .36), MAT.wood, 0, .95, -.05, g);
  const books = new THREE.Group(); g.add(books);
  for (const y of [.35, .95, 1.55]) {
    mesh(gBox(1.22, .05, .3), MAT.dark, 0, y - .26, .02, g, false);
    for (let bx = -.52; bx < .52;) {
      const w = .07 + R() * .06, h = .3 + R() * .14;
      mesh(gBox(w, h, .22), bookMats[Math.floor(R() * bookMats.length)], bx + w / 2, y - .23 + h / 2, .06, books, false);
      bx += w + .01;
    }
  }
  G.L.group.add(g);
  return { g, lid: books, glow: null, open: false, t: 0, x, z, isKey: false, gold: 0, hasItem: true, shelf: true, coffin: false, ambush: false };
}
/** Room ids and target group a door needs; satisfied by both a `Level` and a layout under construction. */
export interface DoorCtx { roomId: Int16Array; W: number; group: THREE.Group }

/** Hinged door on tile (tx, tz); it swings away from the adjacent room. */
export function makeDoor(ctx: DoorCtx, tx: number, tz: number, axis: Axis, locked: boolean): Door {
  const { roomId, W } = ctx;
  const cx = tx * T, cz = tz * T, pivot = new THREE.Group(), leaf = new THREE.Group(); pivot.add(leaf);
  let sign: number;
  if (axis === 'x') { pivot.position.set(cx, 0, cz - .95); leaf.position.set(0, 1.3, .95); sign = roomId[tz * W + tx + 1] >= 0 ? 1 : -1; }
  else { pivot.position.set(cx - .95, 0, cz); leaf.position.set(.95, 1.3, 0); sign = roomId[(tz + 1) * W + tx] >= 0 ? 1 : -1; }
  const bw: [number, number, number] = axis === 'x' ? [.14, 2.6, 1.88] : [1.88, 2.6, .14];
  mesh(gBox(...bw), MAT.wood, 0, 0, 0, leaf);
  for (const y of [-.8, .8]) mesh(gBox(axis === 'x' ? .17 : 1.9, .1, axis === 'x' ? 1.9 : .17), locked ? MAT.iron : MAT.rust, 0, y, 0, leaf);
  let glow: THREE.Sprite | null = null;
  if (locked) {
    for (const y of [-1.1, 0, 1.1]) for (const o of [-.6, 0, .6]) mesh(gSph(.04, 5, 4), MAT.iron, axis === 'x' ? .09 : o, y, axis === 'x' ? o : .09, leaf);
    const lockPos: [number, number, number] = axis === 'x' ? [roomId[tz * W + tx + 1] >= 0 ? -.12 : .12, -.1, 0] : [0, -.1, roomId[(tz + 1) * W + tx] >= 0 ? -.12 : .12];
    mesh(gBox(.18, .22, .18), MAT.gold, ...lockPos, leaf);
    glow = glowSprite(0xffb050, .9, leaf, ...lockPos);
  }
  ctx.group.add(pivot);
  return { pivot, axis, sign, open: 0, locked, tx, tz, x: cx, z: cz, glow, wasOpen: false };
}
export function makeSpikes(tx: number, tz: number): void {
  const x = tx * T, z = tz * T;
  S('iron', gBox(1.7, .06, 1.7), x, .03, z);
  const g = new THREE.Group(); g.position.set(x, -.6, z);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) mesh(gCone(.07, .5, 5), MAT.steel, i * .5, .25, j * .5, g);
  G.L.group.add(g);
  const tr: Trap = { disabled: false, kind: 'spike', tx, tz, x, z, t: R() * 3.6, g, hit: new Set(), up: false };
  G.L.trap[tz * G.L.W + tx] = G.L.traps.length; G.L.traps.push(tr);
}
export function makeBlade(tx: number, tz: number, along: Axis): void {
  const x = tx * T, z = tz * T, outer = new THREE.Group(); outer.position.set(x, 3.35, z); outer.rotation.y = along === 'x' ? 0 : PI / 2;
  mesh(gBox(.22, .22, 2.3), MAT.iron, 0, 0, 0, outer);
  const sw = new THREE.Group(); outer.add(sw);
  mesh(gBox(.07, 2.75, .07), MAT.iron, 0, -1.375, 0, sw);
  const bl = mesh(GEO.blade, MAT.steel, 0, -2.75, 0, sw); bl.rotation.z = -PI / 2;
  G.L.group.add(outer);
  const tr: Trap = { disabled: false, kind: 'blade', tx, tz, x, z, along, sw, ph: R() * TAU, w: TAU / 3.0, ang: 0, prev: 0, hitT: new Map() };
  G.L.trap[tz * G.L.W + tx] = G.L.traps.length; G.L.traps.push(tr);
}
