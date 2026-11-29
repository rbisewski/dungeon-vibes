/**
 * Catacomb dressing (SPEC §12.4), on top of the usual decoration: burial niches in the walls, coffins whose lids burst
 * open (some with a skeleton inside), burial urns that shatter, skull heaps, grave slabs, headstones, candles, more
 * bones, the dead slumped against the walls, and more of the undead.
 *
 * It all draws from the level's second random stream (`vr` in level.ts), in two passes that leave the level's own
 * stream untouched: `dressCatacombs` (walls and floor, blocking nothing) runs before the walls are built, so walls
 * with niches stay whole; `furnishCatacombs` (everything that blocks a cell) and `hauntCatacombs` run after the
 * level's monsters are placed, so those land where they always did. Coffins, urns and the extra undead come after
 * the generated chests, barrels and monsters, so a saved level's indices still match.
 */
import { PI, R, TAU, ri, rr } from '../core/math';
import { G } from '../game/state';
import { T } from './consts';
import { block, candleCluster, cellsOf, cornerCells, crowded, edgeCells, free, idx, shuffle, used, wallSpots, type Place } from './dressing';
import { tileAt } from './nav';
import { makeBarrel, makeCoffin } from './objects';
import { SK } from './propKit';
import { graveSlab, niche, skull, skullPile, tombstone } from './propModels';
import { propBones, sittingSkeleton, wallFixtures } from './props';

/** Two burial niches in the wall tile behind floor cell (x, z), facing (nx, nz); sometimes candles on the lower sill. */
function nicheAt(x: number, z: number, nx: number, nz: number): boolean {
  const wall = idx(x - nx, z - nz);
  if (wallFixtures.has(wall)) return false;
  wallFixtures.add(wall);
  const seed = ri(0, 3), fx = x * T - nx, fz = z * T - nz;
  SK(`niche${seed}`, k => niche(k, seed), fx, 0, fz, Math.atan2(nx, nz));
  if (R() < .3) candleCluster(fx + nx * .14 + nz * rr(-.3, .3), .56, fz + nz * .14 + nx * rr(-.3, .3), false);
  return true;
}

/** First pass, before the walls are built: niches, grave slabs, candles and bones. Blocks nothing. */
export function dressCatacombs(): void {
  const L = G.L, t = tileAt;
  used.clear();
  for (const r of L.rooms) {
    const cells = cellsOf(r.cells);
    // burial niches on the walls the camera looks at (masonry only)
    if (r.shape !== 'cave') {
      let n = 0;
      for (const [x, z, ox] of wallSpots(cells)) if (n < 5 && R() < (ox ? .4 : .5) && !crowded(x, z) && nicheAt(x, z, -ox, ox ? 0 : 1)) n++;
    }
    // grave slabs in the floor, which the hero walks over
    const inner = cells.filter(([x, z]) => t(x - 1, z) !== 0 && t(x + 1, z) !== 0 && t(x, z - 1) !== 0 && t(x, z + 1) !== 0);
    if (cells.length >= 20) for (const [x, z] of shuffle(inner).slice(0, 6)) {
      if (!free(x, z) || R() < .5) continue;
      used.add(idx(x, z));
      const seed = ri(0, 3);
      SK(`graveSlab${seed}`, k => graveSlab(k, seed), x * T, 0, z * T, R() < .5 ? 0 : PI / 2);
    }
    // candles on the floor by the walls, and more of the dead lying about
    const edge = edgeCells(cells);
    if (R() < .6 && edge.length) {
      const [x, z] = edge[Math.floor(R() * edge.length)];
      if (free(x, z)) { used.add(idx(x, z)); candleCluster(x * T + rr(-.4, .4), 0, z * T + rr(-.4, .4), true); }
    }
    for (let k = 0; k < ri(2, 4); k++) {
      const [x, z] = cells[Math.floor(R() * cells.length)];
      if (!free(x, z)) continue;
      if (R() < .5) propBones(x * T + rr(-.4, .4), z * T + rr(-.4, .4));
      else SK('skull', k2 => skull(k2, [0, 0, 0]), x * T + rr(-.6, .6), 0, z * T + rr(-.6, .6), R() * TAU, 1, rr(-.3, .3), rr(-.3, .3));
    }
  }
  // corridors: a niche now and then along a north wall, bones on the floor
  for (let z = 1; z < L.H - 1; z++) for (let x = 1; x < L.W - 1; x++) {
    if (L.tiles[idx(x, z)] !== 2) continue;
    if (t(x, z - 1) === 0 && t(x - 1, z) === 2 && t(x + 1, z) === 2 && R() < .16) nicheAt(x, z, 0, 1);
    if (R() < .06) propBones(x * T, z * T);
  }
}

/**
 * Second pass, after the level's monsters are placed: coffins, urns, skull heaps, headstones and the seated dead,
 * each blocking its cell, on cells no monster stands on.
 */
export function furnishCatacombs(): void {
  const L = G.L, t = tileAt;
  for (const r of L.rooms) {
    const cells = cellsOf(r.cells), isStart = r === L.startRoom;
    // coffins along the north and west walls, lids toward the room; some hold a skeleton
    if (!isStart && cells.length >= 14) {
      const want = (R() < .6 ? 1 : 0) + (cells.length >= 40 && R() < .4 ? 1 : 0), spots = shuffle(wallSpots(cells));
      for (let placed = 0; placed < want && spots.length;) {
        const [x, z, ox, oz] = spots.pop()!, px = x * T + ox * .5, pz = z * T + oz * .5;
        if (block(x, z, px, pz, .65)) { L.chests.push(makeCoffin(px, pz, oz ? 0 : PI / 2, R() < .4)); placed++; }
      }
    }
    // one of the dead sitting slumped against a wall
    if (R() < .35) {
      for (const [x, z, ox, oz] of shuffle(wallSpots(cells)).slice(0, 4)) {
        if (!block(x, z, x * T + ox * .5, z * T + oz * .5, .45)) continue;
        sittingSkeleton(x * T + ox * .55 + rr(-.3, .3) * oz, z * T + oz * .55 + rr(-.3, .3) * ox, Math.atan2(-ox, -oz) + rr(-.3, .3));
        break;
      }
    }
    // burial urns in ones, twos and threes along the walls
    const edge = edgeCells(cells);
    let clusters = (R() < .6 ? 1 : 0) + (cells.length >= 40 && R() < .5 ? 1 : 0);
    for (const [x, z] of shuffle(edge).slice(0, 10)) {
      if (!clusters || !block(x, z, x * T, z * T, .6)) continue;
      clusters--;
      [[-.25, -.2], [.3, .1], [-.1, .4]].slice(0, ri(1, 3)).forEach(([dx, dz]) => L.barrels.push(makeBarrel(x * T + dx, z * T + dz, idx(x, z), 'urn')));
    }
    // a heap of skulls in a corner, sometimes with candles burning on it
    const corners = cornerCells(cells);
    if (R() < .55) for (const [x, z] of shuffle(corners).slice(0, 4)) {
      const ox = t(x - 1, z) === 0 ? -1 : 1, oz = t(x, z - 1) === 0 ? -1 : 1, px = x * T + ox * .35, pz = z * T + oz * .35;
      if (!block(x, z, px, pz, .7)) continue;
      const seed = ri(0, 3);
      SK(`skullPile${seed}`, k => skullPile(k, seed), px, 0, pz, R() * TAU);
      if (R() < .5) candleCluster(px - ox * .25, .32, pz - oz * .25, true);
      break;
    }
    // headstones against the north wall
    if (!isStart && R() < .4) {
      let n = ri(1, 2);
      for (const [x, z] of shuffle(cells.filter(([x, z]) => t(x, z - 1) === 0)).slice(0, 8)) {
        const px = x * T + rr(-.4, .4), pz = z * T - .5;
        if (!n || !block(x, z, px, pz, .4)) continue;
        n--;
        const seed = ri(0, 3);
        SK(`tombstone${seed}`, k => tombstone(k, seed), px, 0, pz, rr(-.15, .15), 1, rr(-.08, .04), rr(-.1, .1));
      }
    }
  }
}

/**
 * More of the undead: about half the rooms other than the start and stairs rooms gain one or two skeletons, archers
 * or zombies. `place` is the level's monster placement.
 */
export function hauntCatacombs(place: Place): void {
  const L = G.L;
  for (const r of L.rooms) {
    if (r === L.startRoom || r === L.stairsRoom || R() >= .55) continue;
    const cells = cellsOf(r.cells);
    for (let k = R() < .35 ? 2 : 1; k > 0; k--) { const u = R(); place(cells, u < .65 ? 'skeleton' : u < .85 ? 'archer' : 'zombie'); }
  }
}
