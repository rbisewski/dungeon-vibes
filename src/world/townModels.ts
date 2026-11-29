/**
 * Town scenery models for the modelling kit (SPEC §10.7): timber-framed houses, pines and dead trees, and the
 * dungeon entrances (church, mausoleum, old tower, boulder den) with their stonework. Houses and trees use the fading
 * surfaces (`h…`, `t…`) and are instanced.
 */
import * as THREE from 'three';
import { PI } from '../core/math';
import type { Kit, V3 } from '../actors/models/kit';
import { hash, skull } from './propModels';

const both = (f: (s: number) => void): void => { f(-1); f(1); };

/* ---------- houses ---------- */

const W = 5.2, D = 5.2, BASE = .35, TOP = 2.9, RIDGE = 5.0, OVER = .45;

/** A lit window with frame, mullions, sill and open shutters, on the wall at (x, z) whose outward normal is turned ry. */
function window(k: Kit, x: number, z: number, ry: number, n: number): void {
  const c = Math.cos(ry), s = Math.sin(ry);
  const at = (lx: number, ly: number, lz: number): V3 => [x + lx * c + lz * s, ly, z - lx * s + lz * c];
  const box = (slot: string, size: V3, l: V3, turn = 0, tint = 1) => k.box(slot, size, { at: at(...l), rot: [0, ry + turn, 0], tint });
  box('hWindow', [.72, .78, .05], [0, 2.0, 0]);
  for (const ly of [1.6, 2.4]) box('hBeam', [.9, .1, .12], [0, ly, .03]);
  both(t => box('hBeam', [.1, .9, .12], [t * .41, 2.0, .03]));
  box('hBeam', [.05, .78, .07], [0, 2.0, .04]);
  box('hBeam', [.72, .05, .07], [0, 2.02, .04]);
  box('hStone', [1.0, .08, .22], [0, 1.53, .1]);
  both(t => box('hWood', [.38, .8, .04], [t * .66, 2.0, .2], t * -1.05, .8 + hash(n * 3 + t) * .3));
  if (n % 2 === 0) {
    // a flower box under some windows
    box('hWood', [.8, .16, .18], [0, 1.43, .2]);
    for (let i = 0; i < 5; i++) k.ball('hHerb', at(-.32 + i * .16, 1.56, .2), .07 + hash(n * 11 + i) * .03, { seg: 6, tint: .8 + hash(n + i) * .4 });
  }
}

/** A timber-framed house (origin at the centre of its floor, door facing +z, ridge along x). */
export function house(k: Kit): void {
  k.box('hStone', [W + .25, BASE, D + .25], { at: [0, BASE / 2, 0], r: .05, fade: .3 });
  k.box('hPlaster', [W - .12, TOP - BASE, D - .12], { at: [0, (TOP + BASE) / 2, 0] });
  // frame: corner posts, sill, mid and top beams on all four walls
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('hBeam', [.26, TOP - BASE + .1, .26], { at: [sx * W / 2, (TOP + BASE) / 2, sz * D / 2] });
  for (const y of [BASE + .08, 1.62, TOP]) both(s => {
    k.box('hBeam', [W + .06, .18, .2], { at: [0, y, s * D / 2] });
    k.box('hBeam', [.2, .18, D + .06], { at: [s * W / 2, y, 0] });
  });
  const stud = (x: number, z: number, alongX: boolean) => k.box('hBeam', alongX ? [.15, TOP - BASE, .14] : [.14, TOP - BASE, .15], { at: [x, (TOP + BASE) / 2, z] });
  const brace = (a: V3, b: V3) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), mid: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    const alongX = Math.abs(b[0] - a[0]) > Math.abs(b[2] - a[2]);
    k.box('hBeam', [.12, len, .12], { at: mid, rot: alongX ? [0, 0, -Math.atan2(b[0] - a[0], b[1] - a[1])] : [Math.atan2(b[2] - a[2], b[1] - a[1]), 0, 0] });
  };
  // front: door jambs and window jambs; braces in the lower panels
  for (const x of [-.72, .72, -1.18, 1.18, -2.12, 2.12]) stud(x, D / 2 + .01, true);
  both(s => { brace([s * 1.2, BASE + .15, D / 2 + .02], [s * 2.1, 1.55, D / 2 + .02]); brace([s * 2.1, 1.7, D / 2 + .02], [s * 2.55, 2.8, D / 2 + .02]); });
  // back: studs and crossed braces in the upper panels
  for (const x of [-1.7, -.6, .6, 1.7]) stud(x, -D / 2 - .01, true);
  for (const [x0, x1] of [[-2.55, -1.7], [-.6, .6], [1.7, 2.55]] as const) { brace([x0, 1.7, -D / 2 - .02], [x1, 2.82, -D / 2 - .02]); brace([x1, 1.7, -D / 2 - .02], [x0, 2.82, -D / 2 - .02]); }
  // sides: window jambs and braces
  both(s => {
    for (const z of [-.55, .55, -1.75, 1.75]) stud(s * W / 2 + s * .01, z, false);
    brace([s * (W / 2 + .02), BASE + .15, 1.8], [s * (W / 2 + .02), 1.55, 2.55]);
    brace([s * (W / 2 + .02), BASE + .15, -1.8], [s * (W / 2 + .02), 1.55, -2.55]);
  });
  // gables: plaster triangles with a king post, struts and a collar beam
  both(s => {
    k.plate('hPlaster', [[-D / 2, 0], [D / 2, 0], [0, RIDGE - TOP]], .1, { at: [s * (W / 2 - .03), TOP, 0], rot: [0, PI / 2, 0] });
    k.box('hBeam', [.16, RIDGE - TOP - .1, .16], { at: [s * W / 2, TOP + (RIDGE - TOP) / 2, 0] });
    k.box('hBeam', [.14, .14, 2.8], { at: [s * W / 2, TOP + .95, 0] });
    both(t => brace([s * W / 2, TOP + .1, t * 2.2], [s * W / 2, TOP + 1.3, t * .2]));
  });
  // roof: overlapping shingle rows on both slopes, a ridge cap and bargeboards
  const run = D / 2 + OVER, rise = RIDGE - (TOP - .2), ang = Math.atan2(rise, run), slope = Math.hypot(run, rise), rows = 9;
  both(s => {
    for (let r = 0; r < rows; r++) {
      const t = (r + .5) / rows, z = s * t * run, y = RIDGE - t * rise + .06;
      k.box('hRoof', [W + OVER * 2, .07, slope / rows + .14], { at: [0, y, z], rot: [s * ang, 0, 0], tint: .78 + hash(r * 5 + (s > 0 ? 1 : 0)) * .3, fade: .3 });
    }
    both(t => k.box('hBeam', [.08, .26, slope + .1], { at: [t * (W / 2 + OVER), RIDGE - rise / 2 + .02, s * run / 2], rot: [s * ang, 0, 0] }));
  });
  k.box('hRoof', [W + OVER * 2 + .1, .22, .22], { at: [0, RIDGE + .1, 0], rot: [PI / 4, 0, 0], tint: .6 });
  // chimney through the back slope
  k.box('hStone', [.72, 3.0, .72], { at: [W / 2 - 1.1, 3.95, -1.2], r: .04, fade: .2 });
  k.box('hStone', [.88, .14, .88], { at: [W / 2 - 1.1, 5.5, -1.2], r: .03 });
  k.box('hDark', [.5, .02, .5], { at: [W / 2 - 1.1, 5.58, -1.2] });
  // door: frame, planks, iron straps, a ring, a stone step
  const dz = D / 2 + .04;
  for (const x of [-.62, .62]) k.box('hBeam', [.14, 2.05, .16], { at: [x, BASE + 1.02, dz] });
  k.box('hBeam', [1.38, .16, .18], { at: [0, BASE + 2.08, dz] });
  for (let i = 0; i < 4; i++) k.box('hWood', [.27, 1.95, .06], { at: [-.405 + i * .27, BASE + .98, dz + .02], tint: .78 + hash(i + 40) * .3 });
  for (const y of [BASE + .4, BASE + 1.55]) k.box('hIron', [.9, .07, .02], { at: [-.05, y, dz + .06] });
  k.ring('hIron', .07, .012, { at: [.3, BASE + 1.0, dz + .07], seg: 4 });
  k.box('hStone', [1.5, .16, .55], { at: [0, .08, D / 2 + .35], r: .03 });
  // windows: two at the front, one on each side
  window(k, -1.65, D / 2 + .02, 0, 0);
  window(k, 1.65, D / 2 + .02, 0, 1);
  window(k, W / 2 + .02, 0, PI / 2, 2);
  window(k, -W / 2 - .02, 0, -PI / 2, 3);
}

/* ---------- trees ---------- */

/** One jagged, drooping tier of a pine: alternate rim points reach out and sag, the rest pull in. */
function tier(k: Kit, y: number, r: number, h: number, seed: number, tint: number): void {
  const n = 9, g = new THREE.ConeGeometry(r, h, n * 2, 3, true), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), yy = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), idx = Math.round((a + PI) / (PI / n)), u = (h / 2 - yy) / h;
    const out = idx % 2 ? 1 : .74, jig = 1 + (hash(seed * 50 + idx) - .5) * .25 * u;
    const k2 = 1 + (out * jig - 1) * u;
    p.setXYZ(i, x * k2, yy - (idx % 2 ? .18 * u * u : 0), z * k2);
  }
  g.computeVertexNormals();
  g.translate(0, y + h / 2, 0);
  k.add('tNeedles', g, { tint, fade: .5 });
}

/** A pine: a flared trunk with roots and five to seven drooping tiers, lighter toward the top. */
export function pine(k: Kit, tall: boolean): void {
  k.lathe('tBark', [[.34, 0], [.22, .12], [.17, .5], [.13, 2.6], [.04, tall ? 5.6 : 4.9]], { seg: 8, fade: .35 });
  for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2 + .4; k.spike('tBark', [Math.sin(a) * .1, .14, Math.cos(a) * .1], [Math.sin(a) * .55, 0, Math.cos(a) * .55], .08, { seg: 5 }); }
  const tiers = tall ? 7 : 6, top = tall ? 5.9 : 5.0;
  for (let t = 0; t < tiers; t++) {
    const u = t / (tiers - 1), y = 1.0 + u * (top - 1.9), r = 1.55 * (1 - u) + .3 * u;
    tier(k, y, r * (tall ? .85 : 1), 1.35 - u * .45, t + (tall ? 10 : 0), .78 + u * .35);
  }
  k.spike('tNeedles', [0, top - .2, 0], [0, top + .55, 0], .14, { seg: 6, tint: 1.15 });
}

/** A dead tree: a leaning, twisted trunk and bare forking branches. */
export function deadTree(k: Kit): void {
  const trunk: V3[] = [[0, 0, 0], [.08, 1.2, .05], [-.05, 2.3, .15], [.1, 3.3, .05], [.2, 4.0, -.05]];
  k.tube('tBark', trunk, t => .28 * (1 - t) + .05, { seg: 8, segs: 20 });
  for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2 + .7; k.spike('tBark', [Math.sin(a) * .1, .14, Math.cos(a) * .1], [Math.sin(a) * .6, 0, Math.cos(a) * .6], .1, { seg: 5 }); }
  for (let i = 0; i < 6; i++) {
    const a = i * 2.3 + .5, y = 1.8 + i * .38, len = 1.5 - i * .15;
    const b0: V3 = [Math.sin(a) * .1, y, Math.cos(a) * .1], b1: V3 = [Math.sin(a) * len * .5, y + .5, Math.cos(a) * len * .5], b2: V3 = [Math.sin(a + .3) * len, y + 1.0, Math.cos(a + .3) * len];
    k.tube('tBark', [b0, b1, b2], t => .09 * (1 - t) + .015, { seg: 5, segs: 8 });
    k.tube('tBark', [b1, [b1[0] + Math.sin(a - 1) * .4, b1[1] + .55, b1[2] + Math.cos(a - 1) * .4]], t => .04 * (1 - t) + .01, { seg: 4, segs: 4 });
  }
}

/* ---------- church stonework ---------- */

/** A pointed stone archway on a wall face (origin at the foot of the opening, facing +z), with a dark recess. */
export function archway(k: Kit): void {
  // each side's arc is centred on the opposite side of the opening, at the springing line
  const half = 1.02, spring = 2.4, R = 1.4, c = R - half, top = Math.acos(-c / R), apex = spring + R * Math.sin(top);
  const arc = (r: number, th: number): [number, number] => [c + r * Math.cos(th), spring + r * Math.sin(th)];
  both(s => {
    for (let i = 0; i < 6; i++) k.box('stoneBlock', [.36, .39, .42], { at: [s * (half + .18), .2 + i * .4, .14], r: .03, tint: .7 + hash(i * 2 + (s > 0 ? 1 : 0)) * .35, fade: .15 });
    for (let i = 0; i < 6; i++) {
      const th = PI - (PI - top) * (i + .5) / 6, [x, y] = arc(R + .18, th);
      k.box('stoneBlock', [.36, .3, .44], { at: [s * -x, y, .14], rot: [0, 0, s < 0 ? th : PI - th], r: .03, tint: .75 + hash(i * 7 + (s > 0 ? 3 : 0)) * .3 });
    }
  });
  k.box('stoneBlock', [.3, .46, .48], { at: [0, apex + .12, .15], r: .03, tint: 1.05 });
  // the opening: up the right arc to the apex, down the left
  const left: [number, number][] = [];
  for (let i = 0; i <= 8; i++) left.push(arc(R - .02, PI - (PI - top) * i / 8));
  k.plate('dark', [[-half, 0], [half, 0], ...left.map(([x, y]): [number, number] => [-x, y]), ...left.slice(0, -1).reverse()], .04, { at: [0, 0, .03] });
}

/** A stepped buttress (origin at its foot against the wall, projecting +z). */
export function buttress(k: Kit): void {
  k.box('stoneBlock', [.8, 2.4, .95], { at: [0, 1.2, .47], r: .03, tint: .8, fade: .25 });
  k.box('stoneBlock', [.92, .14, 1.05], { at: [0, 2.45, .5], rot: [.35, 0, 0] });
  k.box('stoneBlock', [.62, 1.6, .7], { at: [0, 3.3, .35], r: .03, tint: .85 });
  k.box('stoneBlock', [.72, .12, .8], { at: [0, 4.12, .38], rot: [.45, 0, 0] });
}

/** A rose window (in the XY plane, facing +z): stone rings and spokes with coloured glass between. */
export function roseWindow(k: Kit): void {
  k.ring('stoneBlock', .82, .1, { seg: 6 });
  k.ring('stoneBlock', .3, .07, { seg: 6 });
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * PI * 2, b = a + PI / 8;
    k.limb('stoneBlock', [Math.cos(a) * .3, Math.sin(a) * .3, 0], [Math.cos(a) * .8, Math.sin(a) * .8, 0], .045, .045, { seg: 5 });
    k.ball(i % 2 ? 'glassP' : 'glassG', [Math.cos(b) * .55, Math.sin(b) * .55, -.03], [.2, .2, .03], { seg: 8 });
  }
  k.ball('glassP', [0, 0, -.03], [.24, .24, .03], { seg: 10 });
  k.add('dark', new THREE.CircleGeometry(.84, 20), { at: [0, 0, -.06] });
}

/* ---------- the dungeon entrances (SPEC §13): one building per level theme ---------- */

/**
 * Masonry from x0 to x1 and y0 to y1, `d` thick, its front face at z = `z` (facing +z): textured blocks at most
 * 2 m wide and 3 m tall, so the wall texture keeps the dungeon walls' scale.
 */
function wallRun(k: Kit, x0: number, x1: number, y0: number, y1: number, z: number, d: number, ry = 0): void {
  const nx = Math.max(1, Math.round((x1 - x0) / 2)), ny = Math.max(1, Math.round((y1 - y0) / 3)), w = (x1 - x0) / nx, h = (y1 - y0) / ny;
  const c = Math.cos(ry), s = Math.sin(ry);
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const lx = x0 + (i + .5) * w, lz = z - d / 2;
    k.box('stone', [w, h, d], { at: [lx * c + lz * s, y0 + (j + .5) * h, lz * c - lx * s], rot: [0, ry, 0], tint: .8 + hash(i * 5 + j * 11 + Math.round(x0 * 3)) * .2, fade: j ? 0 : .2 });
  }
}

/** A tall pointed lancet window on a +z face: stone surround, glowing glass (`glass` slot), a mullion. */
function lancet(k: Kit, x: number, y: number, z: number, h: number, glass: string, ry = 0): void {
  const c = Math.cos(ry), s = Math.sin(ry), at = (lx: number, ly: number, lz: number): V3 => [x + lx * c + lz * s, y + ly, z + lz * c - lx * s];
  const shape: [number, number][] = [[-.3, 0], [.3, 0], [.3, h - .35], [0, h], [-.3, h - .35]];
  k.plate('stoneBlock', shape.map(([a, b]): [number, number] => [a * 1.45, b * 1.06 - .08]), .16, { at: at(0, 0, .02), rot: [0, ry, 0], tint: .8 });
  k.plate(glass, shape, .1, { at: at(0, 0, .08), rot: [0, ry, 0] });
  k.box('stoneBlock', [.05, h - .3, .06], { at: at(0, (h - .3) / 2, .14), rot: [0, ry, 0] });
}

/** Church doorways: three, the main one in the middle (local x, 4 m apart), each 2.04 m wide. */
export const CHURCH_DOORS = [-4, 0, 4] as const;

/**
 * The church (Cathedral entrances): origin at the foot of the west front, which faces +z; 14 m wide, 6 m deep, a
 * 7 m nave under a steep slate roof, a bell tower with a spire at the back left. The doorways' archways, buttresses
 * and rose window are separate props.
 */
export function church(k: Kit): void {
  const HW = 7, D = 6, H = 7, half = 1.08;
  k.box('stoneBlock', [HW * 2 + .4, .3, D + .4], { at: [0, .15, -D / 2], tint: .75 });
  // the west front, with three doorways: wall between and above them
  let x = -HW;
  for (const dx of CHURCH_DOORS) { wallRun(k, x, dx - half, 0, H, 0, .6); wallRun(k, dx - half, dx + half, 3.9, H, 0, .6); x = dx + half; }
  wallRun(k, x, HW, 0, H, 0, .6);
  // the gable, sides (built along their length, turned to face out) and back
  k.plate('stone', [[-HW, 0], [HW, 0], [0, 3.6]], .6, { at: [0, H, -.3], tint: .85, bevel: 0 });
  wallRun(k, 0, D, 0, H, HW, .6, PI / 2);
  wallRun(k, -D, 0, 0, H, HW, .6, -PI / 2);
  wallRun(k, -HW, HW, 0, H, -D + .6, .6);
  // inside: darkness behind the doorways
  k.box('dark', [HW * 2 - 1.2, H - .2, .05], { at: [0, H / 2, -1.2] });
  k.box('dark', [HW * 2 - 1.2, .05, 1], { at: [0, .05, -.7] });
  // roof: two slopes of slate and a stone ridge
  const a = Math.atan2(3.6, HW), len = Math.hypot(HW, 3.6) + .5;
  for (const sx of [-1, 1]) k.box('roof', [len, .24, D + .9], { at: [sx * -HW / 2, H + 1.85, -D / 2], rot: [0, 0, sx * a], tint: .75 });
  k.box('stoneBlock', [.26, .3, D + 1], { at: [0, H + 3.7, -D / 2], tint: .7 });
  // tall lancets down the east side (+x), the side the camera sees
  for (const z of [-1.7, -4.3]) lancet(k, HW, 2, z, 3.2, 'lancetWarm', PI / 2);
  // corner buttresses at the front
  for (const sx of [-1, 1]) {
    k.box('stoneBlock', [.9, 5.2, .9], { at: [sx * (HW - .2), 2.6, .2], tint: .78, fade: .2 });
    k.box('stoneBlock', [.7, .9, .7], { at: [sx * (HW - .2), 5.6, .15], rot: [0, PI / 4, 0], tint: .8 });
    k.spike('stoneBlock', [sx * (HW - .2), 6, .15], [sx * (HW - .2), 7.6, .15], .42, { seg: 4, tint: .8 });
  }
  // the bell tower: square, four stages, open belfry, a slate spire and an iron cross
  const tx = -4.4, tz = -3.9, TW = 3.2;
  for (const [fx, fz, ry] of [[0, TW / 2, 0], [TW / 2, 0, PI / 2], [0, -TW / 2, PI], [-TW / 2, 0, -PI / 2]] as const) {
    const c = Math.cos(ry), s = Math.sin(ry);
    for (let j = 0; j < 4; j++) {
      k.box('stone', [TW, 3, .5], { at: [tx + fx - s * .25, 3 * j + 1.5, tz + fz - c * .25], rot: [0, ry, 0], tint: .78 + hash(j * 3 + Math.round(ry * 7)) * .18 });
    }
    k.box('dark', [1.1, 1.7, .1], { at: [tx + fx + s * .01, 10.3, tz + fz + c * .01], rot: [0, ry, 0] });
    k.box('stoneBlock', [1.4, .2, .3], { at: [tx + fx + s * .1, 9.35, tz + fz + c * .1], rot: [0, ry, 0], tint: .7 });
  }
  for (const y of [6, 9.1, 12]) k.box('stoneBlock', [TW + .3, .22, TW + .3], { at: [tx, y, tz], tint: .72 });
  k.lathe('roof', [[TW * .72, 0], [0, 5]], { at: [tx, 12.1, tz], rot: [0, PI / 4, 0], seg: 4, tint: .7 });
  k.box('iron', [.08, 1, .08], { at: [tx, 17.5, tz] });
  k.box('iron', [.5, .08, .08], { at: [tx, 17.7, tz] });
  k.ball('iron', [tx, 10.5, tz], [.5, .6, .5], { seg: 8, tint: .8 });
  // a step before each doorway
  for (const dx of CHURCH_DOORS) k.box('stoneBlock', [2.6, .12, .7], { at: [dx, .06, .3], tint: .8 });
}

/**
 * The mausoleum (Catacombs entrance): origin at the foot of its porch, facing +z; 6 m square on a stepped plinth,
 * a columned porch under a pediment with a skull, bronze doors (ajar if `open`, chained shut if not), stone urns.
 */
export function mausoleum(k: Kit, open: boolean): void {
  k.box('tomb', [6, .3, 6], { at: [0, .15, -3], tint: .8, r: .03 });
  k.box('tomb', [5.4, .3, 5.5], { at: [0, .45, -3.15], tint: .9, r: .03 });
  // the cella: blocks in courses
  for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) {
    k.box('tomb', [4.4 / 3 - .02, .73, 3.9], { at: [-4.4 / 3 + i * 4.4 / 3, .6 + .37 + j * .75, -3.6], r: .02, tint: .78 + hash(i * 7 + j * 3) * .2, fade: j ? 0 : .25 });
  }
  k.box('tomb', [4.7, .25, 4.2], { at: [0, 3.7, -3.5], r: .03, tint: .85 });
  // porch: two columns, pilasters, entablature and pediment
  for (const sx of [-1, 1]) {
    k.lathe('tomb', [[.26, 0], [.26, .16], [.18, .22], [.16, 2.3], [.2, 2.38], [.26, 2.48]], { at: [sx * 1.7, .6, -.6], seg: 12, tint: .95 });
    for (let f = 0; f < 6; f++) { const a = f / 6 * PI * 2; k.box('tomb', [.03, 2.05, .03], { at: [sx * 1.7 + Math.cos(a) * .165, 1.85, -.6 + Math.sin(a) * .165], tint: .7 }); }
    k.box('tomb', [.5, 2.48, .35], { at: [sx * 2.05, .6 + 1.24, -1.55], tint: .85 });
  }
  k.box('tomb', [4.9, .5, 2.3], { at: [0, 3.33, -1.15], r: .02, tint: .9 });
  for (let i = 0; i < 9; i++) k.box('dark', [.02 + hash(i) * .03, .06, .02], { at: [-1.4 + i * .35, 3.33, .03] });
  k.plate('tomb', [[-2.5, 0], [2.5, 0], [0, 1.05]], .5, { at: [0, 3.58, -.5], tint: .85, bevel: .04 });
  skull(k, [0, 3.65, -.12], 1.5, 0, 'boneDark');
  // roof: shallow slopes over the whole tomb
  const a = Math.atan2(1.05, 2.5);
  for (const sx of [-1, 1]) k.box('tomb', [2.8, .18, 5.4], { at: [sx * 1.25, 4.1, -2.9], rot: [0, 0, -sx * a], tint: .7, r: .02 });
  k.ball('urnStone', [0, 4.7, -2.9], [.22, .3, .22], { seg: 8 });
  // the doorway: a dark opening framed in stone, its bronze doors
  k.box('dark', [1.3, 2.15, .05], { at: [0, .6 + 1.08, -1.64] });
  for (const sx of [-1, 1]) k.box('tomb', [.25, 2.3, .2], { at: [sx * .78, .6 + 1.15, -1.6], tint: .7 });
  k.box('tomb', [1.8, .3, .25], { at: [0, .6 + 2.3, -1.58], tint: .7 });
  if (open) {
    for (const sx of [-1, 1]) { const ang = .9; k.box('iron', [.64, 2.1, .07], { at: [sx * (.64 - .32 * Math.cos(ang)), .6 + 1.05, -1.62 + .32 * Math.sin(ang)], rot: [0, sx * ang, 0], tint: [1.1, .9, .6] }); }
  } else {
    for (const sx of [-1, 1]) k.box('iron', [.64, 2.1, .07], { at: [sx * .325, .6 + 1.05, -1.6], tint: [1.1, .9, .6] });
    for (const sx of [-1, 1]) k.limb('iron', [sx * .6, 2.35, -1.5], [-sx * .6, 1.15, -1.5], .035, .035, { seg: 4, tint: .8 });
    k.box('iron', [.2, .26, .1], { at: [0, .6 + 1.12, -1.48] });
  }
  // urns at the front corners, moss in the joints
  for (const sx of [-1, 1]) {
    k.lathe('urnStone', [[.12, 0], [.2, .1], [.26, .35], [.18, .55], [.13, .62], [.17, .7]], { at: [sx * 2.55, .6, -.55], seg: 10 });
    for (let i = 0; i < 5; i++) k.ball('herb', [sx * (2.25 + hash(i + (sx > 0 ? 9 : 0)) * .3), .62 + i * .5 * hash(i * 3), -1.5 - hash(i * 5) * .1], .1 + hash(i) * .08, { seg: 5, tint: .55 });
  }
}

/** Tower radius at the base, its centre's z, and its door's half width (radians round the tower). */
const TOWER_R = 2.65, TOWER_Z = -3, TOWER_DOOR = .42;

/**
 * The old tower (Lich's Lair entrance): origin at the foot of its doorway, facing +z; a round tower of dressed stone
 * courses, its top broken off into jagged ruin with charred beams, narrow windows glowing violet. The doorway's
 * archway is a separate prop.
 */
export function tower(k: Kit): void {
  k.lathe('dark', [[TOWER_R - .15, 0], [TOWER_R - .2, 11]], { at: [0, 0, TOWER_Z], seg: 14 });
  k.lathe('stoneBlock', [[TOWER_R + .45, 0], [TOWER_R + .45, .35], [TOWER_R + .2, .6]], { at: [0, 0, TOWER_Z], seg: 16, tint: .7 });
  const COURSES = 22;
  for (let j = 0; j < COURSES; j++) {
    const y = .6 + j * .5, r = TOWER_R - j * .012, n = 15, off = (j % 2) * .5;
    // the ruined top: courses thin out, more on one side than the other
    const ruin = j < 16 ? 0 : (j - 15) / 7;
    for (let i = 0; i < n; i++) {
      const ang = (i + off) / n * PI * 2 - PI;
      if (Math.abs(ang) < TOWER_DOOR + .05 && y < 4.1) continue;
      if (ruin && hash(i * 13 + j * 7) < ruin * (.6 + .4 * Math.sin(ang + 1))) continue;
      k.box('stoneBlock', [r * PI * 2 / n * .97, .47, .55], { at: [Math.sin(ang) * r, y + .25, TOWER_Z + Math.cos(ang) * r], rot: [0, ang, 0], tint: .62 + hash(i * 31 + j * 17) * .3 });
    }
  }
  // string courses and a corbelled band near the top
  for (const y of [4.6, 8.1]) k.ring('stoneBlock', TOWER_R + .05, .1, { at: [0, y, TOWER_Z], rot: [PI / 2, 0, 0], seg: 4, tint: .6 });
  // windows: narrow lancets, some glowing violet, some dark and broken
  for (const [ang, y, glow] of [[.75, 5.4, true], [-.6, 7.2, true], [.2, 9.2, true], [-1.3, 3.2, false], [1.4, 8.9, false]] as const) {
    const r = TOWER_R + .02;
    lancet(k, Math.sin(ang) * r, y, TOWER_Z + Math.cos(ang) * r, 1.3, glow ? 'glowV' : 'dark', ang);
  }
  // charred floor beams sticking out of the broken top, and a slumped piece of roof
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + .4, l = 1.6 + hash(i * 3) * 1.2;
    k.box('woodDark', [.22, .22, l], { at: [Math.sin(a) * .8, 9.6 + i * .3, TOWER_Z + Math.cos(a) * .8], rot: [.3 * (i % 2 ? 1 : -1), a, 0], tint: .45 });
  }
  k.lathe('roof', [[2.1, 0], [.5, 1.6]], { at: [-.9, 10.4, TOWER_Z - .8], rot: [.35, 0, .25], seg: 6, tint: .45, arc: [0, PI * 1.2] });
  // rubble at the foot: fallen blocks and rocks
  for (let i = 0; i < 12; i++) {
    const a = -PI * .8 + hash(i * 7) * PI * 1.6, r = TOWER_R + .4 + hash(i * 3) * 1.1;
    if (Math.abs(a) < .6) continue;
    k.box('stoneBlock', [.5, .3, .4], { at: [Math.sin(a) * r, .15, TOWER_Z + Math.cos(a) * r], rot: [hash(i) * .4, hash(i * 5) * 3, hash(i * 9) * .3], tint: .55 + hash(i * 11) * .3 });
  }
  // ivy up the east side
  for (let i = 0; i < 26; i++) {
    const a = 1.2 + hash(i * 3) * .9, y = .4 + i * .3 + hash(i) * .2, r = TOWER_R + .02;
    k.ball('herb', [Math.sin(a) * r, y, TOWER_Z + Math.cos(a) * r], .18 + hash(i * 7) * .14, { seg: 5, tint: .45 + hash(i * 5) * .25 });
  }
  // a dark landing inside the door, steps going down into it
  for (let i = 0; i < 3; i++) k.box('stoneBlock', [1.6, .12, .4], { at: [0, -.06 - i * .22, TOWER_Z + TOWER_R - .4 - i * .4], tint: .5 - i * .12 });
}

/** Boulders of the Spider Den entrance: [x, y, z, radius]. */
const DEN_ROCKS: readonly [number, number, number, number][] = [
  [-2.1, .75, -1.6, 1.05], [2.1, .8, -1.5, 1.15], [-1.9, 1.5, -3.6, 1.7], [1.8, 1.6, -3.8, 1.65], [0, 2.75, -1.9, 1.3],
  [0, 1.8, -4.8, 1.7], [-.9, 3.3, -3.6, 1.2], [1.1, 3.2, -3.3, 1.1], [-2.7, .5, -.3, .55], [2.8, .45, -.6, .5], [.4, 4.2, -3.8, .8],
  [-2.6, .9, -5, .9], [2.5, .8, -5.1, .85],
];

/**
 * The Spider Den entrance: origin at the foot of the cave mouth, facing +z; a heap of great boulders on an earth
 * mound, a black opening between them, curtains of web across its corners, bones and egg sacs before it. A last
 * boulder rolls into the mouth while it is sealed (`open` false).
 */
export function boulderDen(k: Kit, open: boolean): void {
  k.ball('earthLump', [0, 0, -3.4], [3.2, .8, 2.6], { seg: 10, tint: .8 });
  DEN_ROCKS.forEach(([x, y, z, r], i) => {
    k.ball('rockLump', [x, y, z], [r, r * (.75 + hash(i * 3) * .15), r * .92], { seg: 5, tint: .5 + hash(i * 7) * .3, rot: [hash(i) * .6, hash(i * 5) * 3, hash(i * 9) * .4] });
  });
  // the mouth: blackness going down into the earth
  const mouth: [number, number][] = [];
  for (let i = 0; i <= 12; i++) { const a = i / 12 * PI; mouth.push([Math.cos(a) * .9, .02 + Math.sin(a) * 1.75]); }
  k.plate('dark', mouth, .05, { at: [0, 0, -.95], bevel: 0 });
  k.ball('dark', [0, .5, -2.2], [.95, 1.3, 1.4], { seg: 8 });
  k.ball('earthLump', [0, .02, -.6], [1.1, .1, .8], { seg: 8, tint: .55 });
  if (open) {
    // webs across the upper corners of the mouth, with stray strands
    for (const sx of [-1, 1]) {
      k.sheet('silkTwo', [[sx * .8, 1.6], [sx * .25, 1.75], [sx * .85, 1.0]], { at: [0, 0, -.9], tint: .55 });
      for (let i = 0; i < 3; i++) k.limb('silk', [sx * (.85 - i * .05), 1.1 + i * .2, -.9], [sx * (.2 + i * .2), 1.75 - i * .03, -.9], .006, .006, { seg: 3, caps: false, tint: .7 });
    }
    k.sheet('silkTwo', [[-.4, 0], [.5, 0], [.1, .5]], { at: [0, .01, -.7], rot: [-PI / 2, 0, 0], tint: .5 });
  } else {
    k.ball('rockLump', [0, .85, -.8], [.95, .9, .6], { seg: 5, tint: .75 });
    k.ball('rockLump', [-.6, .3, -.75], [.35, .3, .3], { seg: 5, tint: .7 });
  }
  // bones and egg sacs before the mouth
  skull(k, [1.05, 0, .25], 1, .7);
  for (const [a, b] of [[[-1.1, .03, .1], [-.55, .03, .45]], [[.6, .03, .6], [1.25, .03, .75]], [[-.4, .03, .9], [.1, .04, .7]]] as const) k.limb('bone', a, b, .03, .025, { seg: 5 });
  for (let i = 0; i < 6; i++) k.ball('egg', [-2.1 + hash(i * 3) * .5, .12 + (i > 3 ? .16 : 0), -.2 + hash(i * 5) * .5], .13, { seg: 7 });
  for (let i = 0; i < 4; i++) k.limb('silk', [-2.3 + i * .15, .05, .3], [-1.6 + i * .1, .7 + i * .1, -.4], .006, .006, { seg: 3, caps: false });
}
