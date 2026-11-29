/**
 * Lich's-lair dressing (SPEC §12.4), on top of the usual decoration of a level that was once a great library: rugs,
 * book piles and loose pages, bookcases, reading tables and chairs (some knocked over), lecterns, candelabra,
 * alchemists' tables, a toppled bookcase spilling its books, cobwebs and dust; blood-red summoning circles ringed with
 * candles, books floating above them, which call up the Lich's demons when the hero comes near; and more of those
 * demons (Fallen) about the rooms.
 *
 * Like the other themes, it draws from the level's second random stream in two passes: `dressLair` (blocking
 * nothing) before the walls are built, `furnishLair` and `hauntLair` after the level's own monsters.
 */
import * as THREE from 'three';
import { PI, R, TAU, ri, rr } from '../core/math';
import { G, addShake } from '../game/state';
import type { Level } from '../game/types';
import { spawnMonster } from '../actors/monsters';
import { SFX, vol } from '../audio/sfx';
import { fxAdd } from '../render/particles';
import { part } from '../actors/models/kit';
import { S } from '../render/buckets';
import { gCircle, gPlane } from '../render/geometry';
import { summonMat } from '../render/materials';
import { T } from './consts';
import { block, candleCluster, cellsOf, cornerCells, edgeCells, free, idx, shuffle, used, wallSpots, type Cell, type Place } from './dressing';
import { navOK, tileAt } from './nav';
import { PROPS, SK } from './propKit';
import { CANDELABRA, alchemyTable, bookcase, bookPile, candelabra, chair, floatingBook, lectern, readingTable } from './propModels';
import { propCobweb } from './props';

/** A book floating open at (x, y, z), bobbing and turning (update.ts). */
function floatBook(x: number, y: number, z: number): void {
  const g = new THREE.Group();
  g.position.set(x, y, z); g.rotation.set(rr(-.4, .4), R() * TAU, rr(-.3, .3));
  part(g, 'floatingBook', floatingBook, PROPS);
  G.L.group.add(g); G.L.floaters.push({ o: g, y, ph: R() * TAU });
}

/** A summoning circle centred on floor cell (x, z): blood under a pulsing red sigil, candles around, books in the air. */
function summoningCircle(x: number, z: number): void {
  const cx = x * T, cz = z * T;
  S('blood', gCircle(1), cx, .012, cz, R() * TAU, -PI / 2, 0, rr(1.4, 1.8), rr(1.3, 1.7), 1);
  const m = new THREE.Mesh(gPlane(2.9, 2.9), summonMat);
  m.rotation.x = -PI / 2; m.position.set(cx, .035, cz);
  G.L.group.add(m); G.L.circles.push({ o: m, x: cx, z: cz, fired: false });
  G.L.lights.push({ x: cx, y: 1, z: cz, base: 8, cold: false, seed: R() * 100, d: 0 });
  for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; candleCluster(cx + Math.cos(a) * 1.55, 0, cz + Math.sin(a) * 1.55, false); }
  for (let i = 0; i < ri(1, 3); i++) { const a = R() * TAU; floatBook(cx + Math.cos(a) * rr(.6, 1.2), rr(1.2, 1.9), cz + Math.sin(a) * rr(.6, 1.2)); }
}

/** A circle's demons rise (SPEC §12.4): three Fallen climb out of the sigil in a burst of red and attack. */
export function summonDemons(c: Level['circles'][number]): void {
  c.fired = true; SFX.summon(vol(c.x, c.z)); addShake(.15);
  for (let k = 0; k < 40; k++) fxAdd.spawn(c.x + rr(-1.2, 1.2), .1, c.z + rr(-1.2, 1.2), rr(-.5, .5), rr(1, 3), rr(-.5, .5), rr(.8, 1.4), 2, .3, .15, rr(.05, .1), 1, .5, 2);
  for (let k = 0; k < 3; k++) {
    const a = k / 3 * TAU + R();
    let x = c.x + Math.cos(a) * .9, z = c.z + Math.sin(a) * .9;
    if (!navOK(idx(Math.round(x / T), Math.round(z / T)))) { x = c.x; z = c.z; }
    const m = spawnMonster('fallen', x, z, { rise: 1 + k * .25 });
    m.aware = true; m.state = 'chase';
  }
}

/** First pass, before the walls are built: summoning circles, rugs, book piles, loose pages, cobwebs. Blocks nothing. */
export function dressLair(): void {
  const L = G.L, t = tileAt;
  used.clear();
  // summoning circles: one to three, each in a room other than the start and stairs rooms, on a clear 3×3 patch
  let circles = ri(1, 3);
  for (const r of shuffle(L.rooms.filter(r => r !== L.startRoom && r !== L.stairsRoom && r.cells.length >= 16))) {
    if (!circles) break;
    for (const [x, z] of shuffle(cellsOf(r.cells))) {
      const patch: Cell[] = [];
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) patch.push([x + dx, z + dz]);
      if (!patch.every(([px, pz]) => L.roomId[idx(px, pz)] === r.id && free(px, pz))) continue;
      for (const [px, pz] of patch) used.add(idx(px, pz));
      summoningCircle(x, z);
      circles--;
      break;
    }
  }
  for (const r of L.rooms) {
    const cells = cellsOf(r.cells);
    // a long rug down the middle of a big room
    const inner = cells.filter(([x, z]) => t(x - 1, z) !== 0 && t(x + 1, z) !== 0 && t(x, z - 1) !== 0 && t(x, z + 1) !== 0);
    if (cells.length >= 20 && R() < .7) {
      for (const [x, z] of shuffle([...inner]).slice(0, 6)) {
        if (!free(x, z)) continue;
        const along = r.w >= r.h;
        S('rug', gPlane(1, 1), x * T, .015, z * T, along ? PI / 2 : 0, -PI / 2, 0, 2.2, 3.4, 1);
        break;
      }
    }
    // book piles and loose pages by the walls
    const edge = edgeCells(cells);
    for (let k = 0; k < ri(1, 3) && edge.length; k++) {
      const [x, z] = edge[Math.floor(R() * edge.length)];
      if (!free(x, z)) continue;
      used.add(idx(x, z));
      const seed = ri(0, 3);
      SK(`bookPile${seed}`, k2 => bookPile(k2, seed), x * T + rr(-.4, .4), 0, z * T + rr(-.4, .4), R() * TAU);
    }
    for (let k = 0; k < ri(1, 3); k++) {
      const [x, z] = cells[Math.floor(R() * cells.length)];
      if (!free(x, z)) continue;
      SK('pages', k2 => { for (let i = 0; i < 4; i++) k2.sheet('paperTwo', [[0, 0], [.2, 0], [.2, .27], [0, .27]], { at: [(i - 1.5) * .18, .01 + i * .002, (i % 2) * .15], rot: [-PI / 2, 0, i * 1.3] }); }, x * T + rr(-.5, .5), 0, z * T + rr(-.5, .5), R() * TAU);
    }
    // cobwebs in the dusty corners
    for (const [x, z] of cornerCells(cells)) {
      const ox = t(x - 1, z) === 0 ? -1 : 1, oz = t(x, z - 1) === 0 ? -1 : 1;
      if ((ox < 0 || oz < 0) && R() < .5) propCobweb(x * T + ox * .45, z * T + oz * .45, ox * oz * PI / 4);
    }
  }
}

/**
 * Second pass, after the level's monsters are placed: bookcases against the walls, reading tables with chairs,
 * lecterns, candelabra, alchemists' tables and toppled bookcases, each blocking its cell, on cells no monster stands on.
 */
export function furnishLair(): void {
  const L = G.L;
  for (const r of L.rooms) {
    const cells = cellsOf(r.cells), spots = shuffle(wallSpots(cells)), big = cells.length >= 24;
    // bookcases with their backs to the north and west walls
    let cases = big ? ri(2, 3) : ri(0, 2);
    for (const [x, z, ox, oz] of spots) {
      if (!cases) break;
      const px = x * T + ox * .72, pz = z * T + oz * .72;
      if (!block(x, z, px, pz, .75)) continue;
      cases--;
      const seed = ri(0, 3);
      SK(`bookcase${seed}`, k => bookcase(k, seed), px, 0, pz, Math.atan2(-ox, -oz));
    }
    // a lectern or an alchemist's table against a wall
    for (const [x, z, ox, oz] of spots) {
      if (R() > .45) break;
      const px = x * T + ox * .55, pz = z * T + oz * .55, ry = Math.atan2(-ox, -oz);
      if (!block(x, z, px, pz, .6)) continue;
      if (R() < .55) {
        SK('lectern', lectern, px, 0, pz, ry);
        // its candle burns
        const c = Math.cos(ry), s = Math.sin(ry);
        G.L.flames.push({ x: px + .27 * c + .1 * s, y: 1.2, z: pz - .27 * s + .1 * c, s: .25, seed: R() });
      } else { const seed = ri(0, 3); SK(`alchemy${seed}`, k => alchemyTable(k, seed), px, 0, pz, ry); }
      break;
    }
    const inner = cells.filter(([x, z]) => edgeCells([[x, z]]).length === 0);
    // a reading table with chairs (one knocked over now and then)
    if (big && R() < .65) for (const [x, z] of shuffle([...inner]).slice(0, 8)) {
      if (!block(x, z, x * T, z * T, .9)) continue;
      const along = r.w >= r.h, ry = along ? 0 : PI / 2, seed = ri(0, 3);
      SK(`readingTable${seed}`, k => readingTable(k, seed), x * T, 0, z * T, ry);
      for (const s of [-1, 1]) for (const u of [-.45, .45]) {
        if (R() < .3) continue;
        const ax = along ? u : s * .7, az = along ? s * .7 : u;
        if (R() < .15) SK('chair', chair, x * T + ax * 1.3, .22, z * T + az * 1.3, R() * TAU, 1, PI / 2, 0);
        else SK('chair', chair, x * T + ax, 0, z * T + az, Math.atan2(-ax, -az) + PI + rr(-.3, .3));
      }
      break;
    }
    // a standing candelabrum lit in the gloom
    for (const [x, z] of shuffle(edgeCells(cells)).slice(0, 6)) {
      if (R() > .55) break;
      const px = x * T + rr(-.4, .4), pz = z * T + rr(-.4, .4);
      if (!block(x, z, px, pz, .35)) continue;
      SK('candelabra', candelabra, px, 0, pz, R() * TAU);
      for (const [cx, cy, cz] of CANDELABRA) G.L.flames.push({ x: px + cx, y: cy + .05, z: pz + cz, s: .3, seed: R() });
      G.L.lights.push({ x: px, y: 2.1, z: pz, base: 10, cold: false, seed: R() * 100, d: 0 });
      break;
    }
    // a bookcase thrown down on its back, its books spilled
    if (R() < .2) for (const [x, z] of shuffle([...inner]).slice(0, 6)) {
      if (!block(x, z, x * T, z * T, .9)) continue;
      const seed = ri(0, 3), ry = R() * TAU;
      // lying on its back, three-quarter size so it stays within its cell, books spilled off its foot
      SK(`bookcase${seed}`, k => bookcase(k, seed), x * T + Math.sin(ry) * .9, .16, z * T + Math.cos(ry) * .9, ry, .72, -PI / 2, 0);
      SK(`bookPile${seed}`, k => bookPile(k, seed), x * T + Math.sin(ry) * 1.2, 0, z * T + Math.cos(ry) * 1.2, ry);
      break;
    }
  }
}

/** The Lich's demons: about 35 % of the rooms other than the start and stairs rooms gain a pack of Fallen. */
export function hauntLair(place: Place): void {
  const L = G.L;
  for (const r of L.rooms) {
    if (r === L.startRoom || r === L.stairsRoom || R() >= .35) continue;
    place(cellsOf(r.cells), 'fallen');
  }
}
