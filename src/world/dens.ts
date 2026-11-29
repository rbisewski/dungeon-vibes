/**
 * Spider-den dressing (SPEC §12.4), on top of the usual decoration of a level dug through earth: mine timbers
 * propping the tunnels, roots hanging down the walls, burrows, great webs in the corners and over the floor, pale
 * fungi glowing in the dark, boulders rounding the rooms into caverns, egg clutches, silk cocoons holding the
 * spiders' victims (they tear open like barrels break), the webbed dead, and more spiders.
 *
 * Like the catacombs (catacombs.ts), it draws from the level's second random stream in two passes: `dressDens`
 * (blocking nothing) before the walls are built, `furnishDens` and `hauntDens` after the level's own monsters.
 */
import { PI, R, TAU, ri, rr } from '../core/math';
import { G } from '../game/state';
import { S } from '../render/buckets';
import { gDode, gPlane } from '../render/geometry';
import { T } from './consts';
import { block, cellsOf, cornerCells, crowded, edgeCells, free, idx, shuffle, used, wallSpots, type Cell, type Place } from './dressing';
import { tileAt } from './nav';
import { makeBarrel } from './objects';
import { SK } from './propKit';
import { boulder, burrow, eggClutch, mushrooms, roots, timbers } from './propModels';
import { propBones, sittingSkeleton, wallFixtures } from './props';

/** A cluster of glowing fungi at (x, z); `lit`: it casts a faint cold light. */
function fungi(x: number, z: number, lit: boolean): void {
  const seed = ri(0, 5);
  SK(`mushrooms${seed}`, k => mushrooms(k, seed), x, 0, z, R() * TAU);
  if (lit) G.L.lights.push({ x, y: .7, z, base: 5, cold: true, seed: R() * 100, d: 0 });
}

/** A great web across the corner at floor cell (x, z), whose walls lie toward (ox, oz). */
const cornerWeb = (x: number, z: number, ox: number, oz: number): void => {
  S('web', gPlane(2.6, 2.6), x * T + ox * .55, rr(1.6, 2.2), z * T + oz * .55, ox * oz * PI / 4, -.35 * oz);
};

/** First pass, before the walls are built: timbers, roots, burrows, webs, fungi, rocks and bones. Blocks nothing. */
export function dressDens(): void {
  const L = G.L, t = tileAt;
  used.clear();
  for (const r of L.rooms) {
    const cells = cellsOf(r.cells), spots = wallSpots(cells);
    // roots hanging down the walls the camera sees, and a burrow or two at their feet
    for (const [x, z, ox, oz] of shuffle([...spots]).slice(0, 4)) {
      if (R() < .55) { const seed = ri(0, 3); SK(`roots${seed}`, k => roots(k, seed), x * T + ox, 0, z * T + oz, Math.atan2(-ox, -oz)); }
    }
    let burrows = R() < .5 ? ri(1, 2) : 0;
    for (const [x, z, ox, oz] of shuffle([...spots])) {
      if (!burrows || crowded(x, z) || wallFixtures.has(idx(x + ox, z + oz)) || used.has(idx(x, z))) continue;
      burrows--; used.add(idx(x, z));
      const seed = ri(0, 3);
      SK(`burrow${seed}`, k => burrow(k, seed), x * T + ox, 0, z * T + oz, Math.atan2(-ox, -oz));
    }
    // great webs in the corners (not the one nearest the camera), and silk spread over the floor
    for (const [x, z] of cornerCells(cells)) {
      const ox = t(x - 1, z) === 0 ? -1 : 1, oz = t(x, z - 1) === 0 ? -1 : 1;
      if ((ox < 0 || oz < 0) && R() < .7) cornerWeb(x, z, ox, oz);
    }
    for (let k = 0; k < (R() < .6 ? ri(1, 2) : 0); k++) {
      const [x, z] = cells[Math.floor(R() * cells.length)];
      S('web', gPlane(1, 1), x * T + rr(-.4, .4), .02, z * T + rr(-.4, .4), R() * TAU, -PI / 2, 0, rr(1.4, 2.2), rr(1.4, 2.2), 1);
    }
    // glowing fungi by the walls, the first in a room casting a faint light
    const edge = edgeCells(cells);
    for (let k = 0, lit = true; k < ri(1, 3) && edge.length; k++) {
      const [x, z] = edge[Math.floor(R() * edge.length)];
      if (!free(x, z)) continue;
      used.add(idx(x, z));
      fungi(x * T + rr(-.5, .5), z * T + rr(-.5, .5), lit); lit = false;
    }
    // loose rocks and the bones of what the spiders ate
    for (let k = 0; k < ri(2, 4); k++) {
      const [x, z] = edge[Math.floor(R() * edge.length)] ?? cells[0];
      const s = rr(.18, .34);
      S('denRock', gDode(.25), x * T + rr(-.6, .6), s * .4, z * T + rr(-.6, .6), R() * TAU, R() * 3, 0, s * 4, s * 3, s * 4);
    }
    for (let k = 0; k < ri(1, 3); k++) { const [x, z] = cells[Math.floor(R() * cells.length)]; if (free(x, z)) propBones(x * T + rr(-.4, .4), z * T + rr(-.4, .4)); }
  }
  // tunnels: mine timbers every few tiles along straight runs, roots, the odd web across overhead
  let lastTimber = -9;
  for (let z = 1; z < L.H - 1; z++) for (let x = 1; x < L.W - 1; x++) {
    const i = idx(x, z);
    if (L.tiles[i] !== 2) continue;
    const alongX = t(x, z - 1) === 0 && t(x, z + 1) === 0 && t(x - 1, z) === 2 && t(x + 1, z) === 2;
    const alongZ = t(x - 1, z) === 0 && t(x + 1, z) === 0 && t(x, z - 1) === 2 && t(x, z + 1) === 2;
    if ((alongX || alongZ) && i - lastTimber > 3 && R() < .3) {
      lastTimber = i;
      const seed = ri(0, 3);
      SK(`timbers${seed}`, k => timbers(k, seed), x * T, 0, z * T, alongX ? 0 : PI / 2);
    } else if (alongX && R() < .15) { const seed = ri(0, 3); SK(`roots${seed}`, k => roots(k, seed), x * T, 0, z * T - 1, 0); }
    if ((alongX || alongZ) && R() < .05) S('web', gPlane(2, 1.6), x * T, 2.3, z * T, alongX ? PI / 2 : 0);
    if (R() < .04) propBones(x * T, z * T);
  }
}

/**
 * Second pass, after the level's monsters are placed: boulders, egg clutches, cocoons (breakable) and the webbed
 * dead, each blocking its cell, on cells no monster stands on.
 */
export function furnishDens(): void {
  const L = G.L, t = tileAt;
  for (const r of L.rooms) {
    const cells = cellsOf(r.cells), isStart = r === L.startRoom;
    // boulders in the corners round the rooms into caverns
    let rocks = cells.length >= 20 ? ri(1, 2) : R() < .5 ? 1 : 0;
    for (const [x, z] of shuffle(cornerCells(cells))) {
      const ox = t(x - 1, z) === 0 ? -1 : 1, oz = t(x, z - 1) === 0 ? -1 : 1, px = x * T + ox * .4, pz = z * T + oz * .4;
      if (!rocks || !block(x, z, px, pz, .75)) continue;
      rocks--;
      const seed = ri(0, 3);
      SK(`boulder${seed}`, k => boulder(k, seed), px, 0, pz, R() * TAU, rr(.9, 1.3));
    }
    // silk cocoons by the walls: the spiders' larder, which tears open like a barrel breaks
    let clusters = (R() < .55 ? 1 : 0) + (cells.length >= 40 && R() < .4 ? 1 : 0);
    for (const [x, z] of shuffle(edgeCells(cells)).slice(0, 10)) {
      if (!clusters || !block(x, z, x * T, z * T, .6)) continue;
      clusters--;
      [[-.25, -.15], [.3, .2]].slice(0, ri(1, 2)).forEach(([dx, dz]) => L.barrels.push(makeBarrel(x * T + dx, z * T + dz, idx(x, z), 'cocoon')));
    }
    // a clutch of eggs
    if (!isStart && R() < .45) for (const [x, z] of shuffle(edgeCells(cells)).slice(0, 6)) {
      if (!block(x, z, x * T, z * T, .55)) continue;
      const seed = ri(0, 3);
      SK(`eggClutch${seed}`, k => eggClutch(k, seed), x * T + rr(-.2, .2), 0, z * T + rr(-.2, .2), R() * TAU);
      break;
    }
    // one of the spiders' victims, slumped against a wall under a veil of web
    if (R() < .3) for (const [x, z, ox, oz] of shuffle(wallSpots(cells)).slice(0, 4)) {
      if (!block(x, z, x * T + ox * .5, z * T + oz * .5, .45)) continue;
      sittingSkeleton(x * T + ox * .55, z * T + oz * .55, Math.atan2(-ox, -oz) + rr(-.3, .3));
      S('web', gPlane(1.6, 1.8), x * T + ox * .1, .9, z * T + oz * .1, Math.atan2(-ox, -oz), .25);
      break;
    }
  }
}

/** More spiders: about 60 % of the rooms other than the start and stairs rooms gain one or two (a bat now and then, above depth 13). */
export function hauntDens(place: Place): void {
  const L = G.L;
  for (const r of L.rooms) {
    if (r === L.startRoom || r === L.stairsRoom || R() >= .6) continue;
    const cells: Cell[] = cellsOf(r.cells);
    for (let k = R() < .4 ? 2 : 1; k > 0; k--) place(cells, L.depth <= 12 && R() < .2 ? 'bat' : 'spider');
  }
}
