/**
 * Shared helpers for a theme's dressing (SPEC §12.4): finding wall-side and free floor cells, and claiming a cell for
 * a blocking prop without cutting the level apart. The dressing runs on the level's second random stream (`R` is
 * switched to it), so these helpers draw from that stream too.
 */
import { R, ri } from '../core/math';
import type { Monster, MonsterType } from '../game/types';
import { G } from '../game/state';
import { T } from './consts';
import { connected } from './decorate';
import { tileAt } from './nav';
import { SK } from './propKit';
import { candles, candleSpots } from './propModels';

/** A cluster of candles at (x, y, z) with its flames and, if `lit`, a dim warm light. */
export function candleCluster(x: number, y: number, z: number, lit: boolean): void {
  const seed = ri(0, 5);
  SK(`candles${seed}`, k => candles(k, seed), x, y, z);
  for (const [cx, h, cz] of candleSpots(seed)) G.L.flames.push({ x: x + cx, y: y + h + .05, z: z + cz, s: .22, seed: R() });
  if (lit) G.L.lights.push({ x, y: y + .8, z, base: 6, cold: false, seed: R() * 100, d: 0 });
}

export type Cell = [number, number];
/** A floor cell and the direction of the wall beside it. */
export type Spot = [number, number, number, number];
/** The level's monster placement (level.ts), for a theme's extra monsters. */
export type Place = (cells: Cell[], type: MonsterType, pack?: boolean) => Monster | null;

/** Floor cells taken by the theme's dressing on the current level (both passes); cleared by the first pass. */
export const used = new Set<number>();

/** Shuffles `a` in place with the current random stream. */
export function shuffle<X>(a: X[]): X[] {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export const idx = (x: number, z: number): number => z * G.L.W + x;
export const cellsOf = (cells: number[]): Cell[] => cells.map(c => [c % G.L.W, (c / G.L.W) | 0]);
/** Cells with a wall to the north (facing south toward the camera) or west, as spots. */
export const wallSpots = (cells: Cell[]): Spot[] => [
  ...cells.filter(([x, z]) => tileAt(x, z - 1) === 0).map(([x, z]): Spot => [x, z, 0, -1]),
  ...cells.filter(([x, z]) => tileAt(x - 1, z) === 0).map(([x, z]): Spot => [x, z, -1, 0]),
];
/** Cells with a wall on any side. */
export const edgeCells = (cells: Cell[]): Cell[] => cells.filter(([x, z]) => tileAt(x, z - 1) === 0 || tileAt(x + 1, z) === 0 || tileAt(x, z + 1) === 0 || tileAt(x - 1, z) === 0);
/** Cells with walls on two sides at right angles. */
export const cornerCells = (cells: Cell[]): Cell[] => cells.filter(([x, z]) => (tileAt(x - 1, z) === 0 || tileAt(x + 1, z) === 0) && (tileAt(x, z - 1) === 0 || tileAt(x, z + 1) === 0));

/** A room entrance or a stairway beside the cell, the heart of the start or stairs room, or an exit (a portal). */
export function crowded(x: number, z: number): boolean {
  const L = G.L;
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const n = tileAt(x + dx, z + dz); if (n === 2 || n === 3 || n === 4 || n === 6 || n === 7) return true; }
  if (L.exits.some(e => Math.max(Math.abs(x - e.tx), Math.abs(z - e.tz)) <= 1)) return true;
  return Math.max(Math.abs(x - L.stairs.tx), Math.abs(z - L.stairs.tz)) <= 1 || Math.max(Math.abs(x - L.startRoom.cx), Math.abs(z - L.startRoom.cy)) <= 1;
}

/** Room floor free of props, traps, earlier dressing and monsters. */
export function free(x: number, z: number): boolean {
  const L = G.L, i = idx(x, z);
  if (tileAt(x, z) !== 1 || L.navBlock[i] || L.trap[i] >= 0 || L.propAt[i] || used.has(i) || crowded(x, z)) return false;
  return !L.monsters.some(m => Math.abs(m.x - x * T) < 1.6 && Math.abs(m.z - z * T) < 1.6);
}

/** Claims a cell for a blocking prop centred at (px, pz), unless that would cut a part of the level off. */
export function block(x: number, z: number, px: number, pz: number, r: number): boolean {
  const L = G.L;
  if (!free(x, z)) return false;
  const i = idx(x, z); L.navBlock[i] = 1;
  if (!connected()) { L.navBlock[i] = 0; return false; }
  L.propAt[i] = { x: px, z: pz, r }; used.add(i);
  return true;
}
