/**
 * The town (SPEC §13): depth 0, an open square under the night sky, the same on every run. A palisade rings it. The
 * dungeon entrances stand round the square, each in a building matching its depth's theme (§12.4): the church
 * (Cathedral) on the north side, the mausoleum (Catacombs) in the north-west corner, the old tower (Lich's Lair) in
 * the north-east, the boulder den (Spider Dens) in the south-west. The stash, the well (respawn point) and the portal
 * spot stand on the square. No monsters, no traps.
 */
import * as THREE from 'three';
import { PI, R, TAU, rr } from '../core/math';
import { G } from '../game/state';
import type { Layout, Room } from '../game/types';
import { gCyl, gPlane, glowSprite, mesh } from '../render/geometry';
import { part } from '../actors/models/kit';
import { PROPS, SK } from './propKit';
import { anvil, cauldron, chestBody, chestLid, forge, lectern, stall as stallModel, well as wellModel } from './propModels';
import { T } from './consts';
import { propBarrel, propBars, propBrazier, propCrate } from './props';
import { buildFence, buildHouses, buildTownGround, buildTrees, buildTufts, lampPost, type Rect } from './townScenery';
import { CHURCH_DOORS, archway, boulderDen, buttress, church, mausoleum, roseWindow, tower } from './townModels';
import { fxAdd } from '../render/particles';
import { animateNpc, buildNpc } from '../actors/models/npc';
import type { NpcId } from '../game/shops';

const W = 30, H = 26;
/** Courtyard floor (tiles). */
const YARD = { x: 3, y: 3, w: 24, h: 20 };
/** House blocks inside the yard: solid wall tiles. */
const HOUSES: Rect[] = [{ x: 4, y: 9, w: 3, h: 3 }, { x: 23, y: 9, w: 3, h: 3 }, { x: 4, y: 17, w: 3, h: 3 }, { x: 23, y: 17, w: 3, h: 3 }];
type EntranceStyle = 'church' | 'mausoleum' | 'tower' | 'den';
/** The entrance buildings: solid tiles, the model's origin (world) and turn (each door faces the square), and the height of the door's threshold. */
const BUILDINGS: Record<EntranceStyle, { rect: Rect; x: number; z: number; ry: number; rise: number }> = {
  church: { rect: { x: 12, y: 3, w: 7, h: 3 }, x: 15 * T, z: 6 * T - 1, ry: 0, rise: .3 },
  mausoleum: { rect: { x: 4, y: 4, w: 3, h: 3 }, x: 7 * T - 1, z: 5 * T, ry: PI / 2, rise: .6 },
  tower: { rect: { x: 23, y: 3, w: 3, h: 3 }, x: 24 * T, z: 6 * T - 1, ry: 0, rise: .35 },
  den: { rect: { x: 3, y: 20, w: 3, h: 3 }, x: 6 * T - 1, z: 21 * T, ry: PI / 2, rise: 0 },
};
/**
 * Dungeon entrances: depth 1 always, then every boss depth once reached [USER Q14, OURS cap at 25]; each at a door of
 * the building of its depth's theme (depth 25, past the four themes, looks like the Cathedral).
 */
const ENTRANCES: readonly { depth: number; style: EntranceStyle; tx: number; tz: number }[] = [
  { depth: 1, style: 'church', tx: 15, tz: 6 }, { depth: 5, style: 'church', tx: 13, tz: 6 }, { depth: 25, style: 'church', tx: 17, tz: 6 },
  { depth: 10, style: 'mausoleum', tx: 7, tz: 5 }, { depth: 15, style: 'den', tx: 6, tz: 21 }, { depth: 20, style: 'tower', tx: 24, tz: 6 },
];
const SOLID: Rect[] = [...HOUSES, ...Object.values(BUILDINGS).map(b => b.rect)];
const inRect = (tx: number, tz: number, b: Rect): boolean => tx >= b.x && tx < b.x + b.w && tz >= b.y && tz < b.y + b.h;
const WELL = { tx: 15, tz: 13 };
/** Respawn point (the town's "start room" centre), just south of the well. */
const RESPAWN = { tx: 15, tz: 15 };
export const TOWN_STASH = { tx: 15, tz: 21 };
const PORTAL = { tx: 21, tz: 14 };

/** The town's fixed tile map. */
export function townLayout(): Layout {
  const N = W * H, tiles = new Uint8Array(N), roomId = new Int16Array(N).fill(-1);
  for (let z = YARD.y; z < YARD.y + YARD.h; z++) for (let x = YARD.x; x < YARD.x + YARD.w; x++) { tiles[z * W + x] = 1; roomId[z * W + x] = 0; }
  for (const b of SOLID) for (let z = b.y; z < b.y + b.h; z++) for (let x = b.x; x < b.x + b.w; x++) { tiles[z * W + x] = 0; roomId[z * W + x] = -1; }
  const cells: number[] = []; for (let i = 0; i < N; i++) if (roomId[i] === 0) cells.push(i);
  for (const e of ENTRANCES) tiles[e.tz * W + e.tx] = 6;
  const yard: Room = { ...YARD, cx: RESPAWN.tx, cy: RESPAWN.tz, id: 0, visited: true, shape: 'room', cells };
  return { W, H, N, tiles, roomId, rooms: [yard], startRoom: yard, stairsRoom: yard, lockedCell: { tx: 0, tz: 0, axis: 'x' } };
}

/** Blocks a tile-sized prop for movement and pathing. */
function blockProp(tx: number, tz: number, r: number): void {
  const i = tz * W + tx; G.L.propAt[i] = { x: tx * T, z: tz * T, r }; G.L.navBlock[i] = 1;
}

function well(): void {
  SK('well', wellModel, WELL.tx * T, 0, WELL.tz * T);
  blockProp(WELL.tx, WELL.tz, 1.05);
}

/** A market stall with its awning colour and wares, a crate and a barrel beside it. */
function stall(tx: number, tz: number, canvas: 'canvasRed' | 'canvasGreen', goods: 'pots' | 'herbs'): void {
  const x = tx * T, z = tz * T;
  SK(`stall:${goods}`, k => stallModel(k, canvas, goods), x, 0, z);
  propCrate(x - .7, z + .9, .55); propBarrel(x + .9, z + .9);
  blockProp(Math.round(tx), Math.round(tz), 1.1);
}

/** The stash: a large gold-bound chest (SPEC §13.1). */
function stashChest(): void {
  const x = TOWN_STASH.tx * T, z = TOWN_STASH.tz * T, g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(1.45);
  part(g, 'chest:gold', k => chestBody(k, 'gold'), PROPS);
  const lid = new THREE.Group(); lid.position.set(0, .48, -.29); g.add(lid);
  part(lid, 'chestLid:gold', k => chestLid(k, 'gold'), PROPS);
  glowSprite(0xffc060, 1.3, g, 0, .9, 0);
  G.L.group.add(g);
  blockProp(TOWN_STASH.tx, TOWN_STASH.tz, .75);
  G.L.stash = { x, z };
}

/** Builds a portal's swirl and light at (x, z); its materials are disposed with the level. */
export function portalObject(x: number, z: number): THREE.Object3D {
  const o = new THREE.Group(); o.position.set(x, 0, z);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x3a6aff, transparent: true, opacity: .6 });
  const veilMat = new THREE.MeshBasicMaterial({ color: 0x5a9aff, transparent: true, opacity: .45, side: THREE.DoubleSide, depthWrite: false });
  mesh(gCyl(.75, .75, .04, 20), ringMat, 0, .03, 0, o, false);
  const glows = [glowSprite(0x4a8aff, 2.4, o, 0, 1.2, 0), glowSprite(0xc0e0ff, 1.1, o, 0, 1.2, 0)];
  const veil = mesh(gPlane(1.1, 2.1), veilMat, 0, 1.15, 0, o, false);
  veil.rotation.y = PI / 4;
  G.L.disposeMat.push(ringMat, veilMat, ...glows.map(g => g.material));
  G.L.group.add(o);
  // the flicker seed is drawn outside the level's seeded stream: a portal opens and closes at will, and drawing from
  // the level's stream would reshuffle everything generated after it (monsters, theme dressing) and break saved deltas
  G.L.lights.push({ x, y: 1.4, z, base: 14, cold: true, seed: Math.random() * 100, pulse: true, d: 0 });
  return o;
}

/** Props, lights, entrances, the stash and (if open) the Town Portal. Runs inside the level's fixed seed. */
export function dressTown(): void {
  const L = G.L;
  // entrances: a door of each building; sealed ones are barred (the mausoleum chained, the den blocked by a boulder)
  const isOpen = (d: number) => d === 1 || G.deepest >= d;
  for (const e of ENTRANCES) {
    const x = e.tx * T, z = e.tz * T, b = BUILDINGS[e.style];
    L.exits.push({ kind: 'down', to: e.depth, tx: e.tx, tz: e.tz, x, z, r: .85, open: isOpen(e.depth), door: { in: [-Math.round(Math.sin(b.ry)), -Math.round(Math.cos(b.ry))], rise: b.rise } });
    if (e.depth === 1) L.stairs = { tx: e.tx, tz: e.tz, x, z };
  }
  buildEntrances(s => ENTRANCES.filter(e => e.style === s).sort((a, b) => a.tx - b.tx).map(e => isOpen(e.depth)));
  // a palisade on all four sides
  const x0 = YARD.x * T - 1, x1 = (YARD.x + YARD.w) * T - 1, z0 = YARD.y * T - 1, z1 = (YARD.y + YARD.h) * T - 1;
  buildFence([{ x0, z0, x1: x0, z1 }, { x0: x1, z0, x1, z1 }, { x0, z0: z1, x1, z1 }, { x0, z0, x1, z1: z0 }]);
  buildHouses(HOUSES, { x: WELL.tx * T, z: WELL.tz * T });
  for (const b of HOUSES) { const side = b.x < WELL.tx ? 1 : -1, ex = (side > 0 ? b.x + b.w : b.x - 1) * T; propBarrel(ex, b.y * T + .3); propCrate(ex, (b.y + b.h - 1) * T, .7); }
  buildGreenery();
  for (const [tx, tz] of [[12.5, 8], [17.5, 8], [12.5, 18], [17.5, 18], [9, 16.5], [21, 11.5]]) lampPost(tx * T, tz * T);
  // warm light where people gather: around the well, by the stash, at the portal spot
  for (const [tx, tz] of [[13, 12], [17, 14], [13.5, 20.5], [16.5, 20.5], [22.5, 13]]) { propBrazier(tx * T, tz * T, .9); blockProp(Math.round(tx), Math.round(tz), .35); }
  stall(9, 14, 'canvasRed', 'pots'); stall(21, 16.5, 'canvasGreen', 'herbs');
  well();
  stashChest();
  townsfolk();
  if (G.portal) {
    const x = PORTAL.tx * T, z = PORTAL.tz * T;
    L.exits.push({ kind: 'portal', to: G.portal.depth, tx: PORTAL.tx, tz: PORTAL.tz, x, z, r: .7, open: true, o: portalObject(x, z) });
  }
}

/** The entrance buildings, their doorways' stonework, bars on sealed doors, and their lights; `open` lists whether each of a building's doors (west to east) is open. */
function buildEntrances(open: (s: EntranceStyle) => boolean[]): void {
  const L = G.L;
  // the church: three doorways, buttresses between, a rose window over the main door; braziers at the corners of
  // its forecourt, warm light spilling from the open doors
  { const b = BUILDINGS.church, doors = open('church');
    SK('church', church, b.x, 0, b.z);
    CHURCH_DOORS.forEach((dx, i) => {
      SK('archway', archway, b.x + dx, 0, b.z);
      if (!doors[i]) propBars(b.x + dx - 1, b.z + .3, b.x + dx + 1, b.z + .3);
      else L.lights.push({ x: b.x + dx, y: 1.2, z: b.z + 1, base: 5, cold: false, seed: R() * 100, d: 0 });
    });
    for (const dx of [-2, 2]) SK('buttress', buttress, b.x + dx, 0, b.z);
    SK('roseWindow', roseWindow, b.x, 5.4, b.z + .05, 0, 1.2);
    for (const tx of [11, 19]) { propBrazier(tx * T, 7 * T, 1); blockProp(tx, 7, .35); } }
  // the mausoleum: pale light by its door
  { const b = BUILDINGS.mausoleum, [o] = open('mausoleum');
    SK(`mausoleum:${o}`, k => mausoleum(k, o), b.x, 0, b.z, b.ry);
    L.lights.push({ x: b.x + 1.2, y: 1.6, z: b.z, base: 6, cold: true, seed: R() * 100, d: 0 }); }
  // the old tower: violet light from its windows and its doorway
  { const b = BUILDINGS.tower, [o] = open('tower');
    SK('tower', tower, b.x, 0, b.z);
    SK('archway', archway, b.x, 0, b.z - .3);
    if (!o) propBars(b.x - 1, b.z, b.x + 1, b.z);
    L.lights.push({ x: b.x, y: 1.4, z: b.z + 1.2, base: 7, cold: true, seed: R() * 100, pulse: true, d: 0 });
    L.lights.push({ x: b.x + 1.5, y: 7, z: b.z - 1, base: 10, cold: true, seed: R() * 100, pulse: true, d: 0 }); }
  // the boulder den: a faint cold breath from the dark
  { const b = BUILDINGS.den, [o] = open('den');
    SK(`den:${o}`, k => boulderDen(k, o), b.x, 0, b.z, b.ry);
    L.lights.push({ x: b.x + 1.4, y: 1.2, z: b.z, base: 5, cold: true, seed: R() * 100, d: 0 }); }
}

/** Cobbled paths: the street before the church and the tower, the mausoleum's and the den's approaches, the north–south avenue, the cross street, and the stash square. */
function pathTiles(): Set<number> {
  const set = new Set<number>(), add = (x0: number, z0: number, x1: number, z1: number) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) set.add(z * W + x); };
  add(7, 6, 25, 8); add(7, 4, 9, 5); add(6, 20, 11, 22); add(14, 8, 16, 22); add(7, 13, 23, 15); add(12, 19, 18, 22);
  return set;
}

/** Pines outside the palisade (deterministic), and a few on the square's grass corners. */
function buildGreenery(): void {
  const spots: { x: number; z: number; s: number }[] = [];
  const outside = (x: number, z: number) => x < (YARD.x - 1.5) * T || x > (YARD.x + YARD.w + .5) * T || z < (YARD.y - 1.5) * T || z > (YARD.y + YARD.h + .5) * T;
  for (let k = 0; k < 500 && spots.length < 85; k++) {
    const x = rr(-14, W * T + 12), z = rr(-14, H * T + 14);
    if (outside(x, z) && !spots.some(s => Math.hypot(s.x - x, s.z - z) < 2.2)) spots.push({ x, z, s: rr(.8, 1.35) });
  }
  for (const [tx, tz] of [[4, 14], [25, 14], [8, 18], [20, 21]]) { spots.push({ x: tx * T, z: tz * T, s: rr(.75, .95) }); blockProp(tx, tz, .45); }
  buildTrees(spots);
  // tufts on the grass inside the palisade and a little beyond it, never on the cobbles or under a building
  const paths = pathTiles(), tufts: { x: number; z: number }[] = [];
  for (let k = 0; k < 2600; k++) {
    const x = rr(-4, W * T + 2), z = rr(-2, H * T + 4), tx = Math.round(x / T), tz = Math.round(z / T);
    const inMap = tx >= 0 && tz >= 0 && tx < W && tz < H;
    if (inMap && (paths.has(tz * W + tx) || G.L.tiles[tz * W + tx] === 6 || SOLID.some(b => inRect(tx, tz, b)))) continue;
    tufts.push({ x, z });
  }
  buildTufts(tufts);
}

/** Builds the town's ground (called instead of the dungeon floor). */
export function buildTownTerrain(): void { buildTownGround(YARD, pathTiles()); }

/** Where the townsfolk stand (tiles) and which way they face (SPEC §13.2). */
const NPC_SPOTS: Record<NpcId, { tx: number; tz: number; ry: number }> = {
  smith: { tx: 9, tz: 11.6, ry: PI * .25 },
  witch: { tx: 21, tz: 18.6, ry: -PI * .75 },
  healer: { tx: 17.2, tz: 11.2, ry: PI * .8 },
  sage: { tx: 11.5, tz: 19.6, ry: PI * .35 },
  peddler: { tx: 20, tz: 8.6, ry: PI * .9 },
};

/** The townsfolk and their workplaces: anvil and forge, cauldron, lectern, the peddler's crates. */
function townsfolk(): void {
  for (const id of Object.keys(NPC_SPOTS) as NpcId[]) {
    const s = NPC_SPOTS[id], x = s.tx * T, z = s.tz * T, parts = buildNpc(id);
    parts.root.position.set(x, 0, z); parts.root.rotation.y = s.ry;
    G.L.group.add(parts.root);
    G.L.npcs.push({ id, x, z, parts });
    blockProp(Math.round(s.tx), Math.round(s.tz), .45);
  }
  const at = (tx: number, tz: number) => [tx * T, tz * T] as const;
  // the smith's anvil (on a stump) and forge
  { const [x, z] = at(10.4, 11.2); SK('anvil', anvil, x, 0, z, -.5); }
  { const [x, z] = at(7.6, 11); SK('forge', forge, x, 0, z); G.L.flames.push({ x, y: .88, z, s: 1.4, seed: R() }); G.L.lights.push({ x, y: 1.4, z, base: 20, cold: false, seed: R() * 100, d: 0 }); }
  // the witch's cauldron over a small fire, its brew glowing
  { const [x, z] = at(19.8, 19.3); SK('cauldron', cauldron, x, 0, z);
    G.L.flames.push({ x, y: .1, z, s: .7, seed: R() }); G.L.lights.push({ x, y: .6, z, base: 9, cold: false, seed: R() * 100, d: 0 });
    const brew = new THREE.MeshBasicMaterial({ color: 0x5aff6a }); G.L.disposeMat.push(brew);
    mesh(gCyl(.41, .41, .02, 16), brew, x, .63, z, G.L.group, false); G.L.lights.push({ x, y: 1.4, z, base: 10, cold: true, seed: R() * 100, pulse: true, d: 0 }); }
  // the sage's lectern with an open book and a candle
  { const [x, z] = at(11.5, 20.5); SK('lectern', lectern, x, 0, z); G.L.flames.push({ x: x + .27, y: 1.17, z: z + .1, s: .25, seed: R() }); }
  // the peddler's crates
  { const [x, z] = at(21, 8.2); propCrate(x, z, .6); propCrate(x + .2, z + .1, .4); }
}

/** Spins portal rings and animates the townsfolk (called from the world update). */
export function updateTown(dt: number): void {
  for (const e of G.L.exits) if (e.o) e.o.rotation.y += dt * 1.6;
  for (const n of G.L.npcs) animateNpc(n.parts, G.now, G.hero.x, G.hero.z);
  // fireflies drift over the grass around the hero
  if (G.depth === 0 && R() < dt * 5) {
    const h = G.hero, a = R() * TAU, r = rr(3, 13);
    fxAdd.spawn(h.x + Math.cos(a) * r, rr(.3, 1.6), h.z + Math.sin(a) * r, rr(-.25, .25), rr(-.05, .12), rr(-.25, .25), rr(2.5, 5), 1.5, 2.2, .5, rr(.035, .055), 0, .2, 3);
  }
}
