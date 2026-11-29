/**
 * Prop models for the modelling kit (SPEC §10.7). Builders run once per model (their geometry is cached), so their
 * variation comes from a fixed hash, never from the level's random stream.
 */
import * as THREE from 'three';
import { PI } from '../core/math';
import type { Kit, V2, V3 } from '../actors/models/kit';

/** A fixed pseudo-random value in [0, 1) for an integer. */
export const hash = (n: number): number => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const both = (f: (s: number) => void): void => { f(-1); f(1); };

/* ---------- barrel, crate, chest ---------- */

const BARREL: V2[] = [[.31, 0], [.345, .18], [.372, .43], [.345, .68], [.31, .86]];

/** Staves with dark gaps between them, four iron hoops, a planked lid with a bung. */
export function barrel(k: Kit, seed: number): void {
  const n = 14;
  for (let i = 0; i < n; i++) k.lathe('wood', BARREL, { arc: [i / n * PI * 2 + .012, PI * 2 / n - .024], seg: 2, tint: .78 + hash(seed * 31 + i) * .34, fade: .3 });
  k.lathe('dark', BARREL.map(([r, y]) => [r - .01, y] as const), { seg: 14 });
  for (const [y, r] of [[.09, .332], [.3, .362], [.58, .364], [.78, .33]] as const) k.lathe('iron', [[r + .002, y - .024], [r + .012, y], [r + .002, y + .024]], { seg: 18 });
  for (let j = -2; j <= 2; j++) {
    const x = j * .118, len = 2 * Math.sqrt(Math.max(0, .3 * .3 - x * x));
    k.box('woodDark', [.11, .02, len], { at: [x, .84, 0], tint: .8 + hash(seed * 7 + j) * .3 });
  }
  k.ball('dark', [.08, .852, .06], [.03, .01, .03], { seg: 8 });
}

/**
 * A broken barrel's remains: the lower staves snapped at jagged heights (a few gone, both sides showing), the
 * bottom planks and lowest hoop, and loose staves and a hoop thrown on the floor around it.
 */
export function barrelBroken(k: Kit, seed: number): void {
  // the barrel's profile cut off at height h
  const upTo = (h: number): V2[] => {
    const out: V2[] = [];
    for (let j = 0; j < BARREL.length; j++) {
      const [r, y] = BARREL[j];
      if (y < h) { out.push([r, y]); continue; }
      const [r0, y0] = BARREL[j - 1];
      out.push([r0 + (r - r0) * (h - y0) / (y - y0), h]);
      break;
    }
    return out;
  };
  const n = 14;
  for (let i = 0; i < n; i++) {
    if (hash(seed * 31 + i + 7) < .2) continue;
    const h = .1 + hash(seed * 17 + i) ** 1.6 * .4;
    k.lathe('woodTwo', upTo(h), { arc: [i / n * PI * 2 + .012, PI * 2 / n - .024], seg: 2, tint: .78 + hash(seed * 31 + i) * .34, fade: .3 });
  }
  k.add('woodDark', new THREE.CircleGeometry(.31, 14), { rot: [-PI / 2, 0, 0], at: [0, .05, 0], tint: .55 });
  k.lathe('iron', [[.334, .066], [.344, .09], [.334, .114]], { seg: 18 });
  for (let j = 0; j < 4; j++) {
    const a = hash(seed * 5 + j) * PI * 2, d = .52 + hash(seed * 9 + j) * .3, len = .25 + hash(seed * 3 + j) * .3;
    k.box('wood', [.11, .022, len], { at: [Math.sin(a) * d, .011, Math.cos(a) * d], rot: [0, a + (hash(seed + j) - .5) * 2, 0], tint: .7 + hash(seed * 13 + j) * .3 });
  }
  const a = hash(seed + 40) * PI * 2;
  k.ring('iron', .33, .012, { at: [Math.sin(a) * .62, .02, Math.cos(a) * .62], rot: [PI / 2 - .12, 0, .1], seg: 4 });
}

/** A planked crate (unit cube, origin at the bottom centre): frame boards on every edge, a brace, iron corner caps. */
export function crate(k: Kit, seed: number): void {
  k.box('woodDark', [.94, .94, .94], { at: [0, .5, 0], tint: .5 });
  let p = 0;
  const plank = (size: V3, at: V3) => k.box('wood', size, { at, tint: .75 + hash(seed * 13 + p++) * .35, fade: .15 });
  for (let j = -1; j <= 1; j++) {
    const o = j * .29;
    for (const s of [-1, 1]) { plank([.84, .27, .03], [0, .5 + o, s * .475]); plank([.03, .27, .84], [s * .475, .5 + o, 0]); }
    plank([.84, .03, .27], [0, .975, o]);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('woodDark', [.11, 1, .11], { at: [sx * .455, .5, sz * .455] });
  for (const y of [.055, .945]) for (const s of [-1, 1]) {
    k.box('woodDark', [1, .11, .11], { at: [0, y, s * .455] });
    k.box('woodDark', [.11, .11, 1], { at: [s * .455, y, 0] });
  }
  for (const s of [-1, 1]) k.box('woodDark', [.08, 1.18, .035], { at: [0, .5, s * .5], rot: [0, 0, PI / 4 * s] });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('iron', [.16, .03, .16], { at: [sx * .44, 1.005, sz * .44] });
}

/** A chest body (origin at the bottom centre, front +z): planks, bands, corner brackets, a lock plate with keyhole. */
export function chestBody(k: Kit, trim: 'iron' | 'gold'): void {
  k.box('woodDark', [.86, .44, .54], { at: [0, .24, 0], tint: .5 });
  for (let j = 0; j < 3; j++) {
    const y = .09 + j * .15;
    for (const s of [-1, 1]) {
      k.box('wood', [.84, .14, .025], { at: [0, y, s * .285], tint: .8 + hash(j * 5 + s) * .3, fade: .2 });
      k.box('wood', [.025, .14, .52], { at: [s * .44, y, 0], tint: .8 + hash(j * 9 + s) * .3, fade: .2 });
    }
  }
  k.box(trim, [.93, .06, .61], { at: [0, .04, 0] });
  for (const s of [-1, 1]) {
    k.box(trim, [.07, .46, .02], { at: [s * .3, .25, .3] });
    k.box(trim, [.07, .46, .02], { at: [s * .3, .25, -.3] });
    for (const sz of [-1, 1]) k.box(trim, [.07, .48, .07], { at: [s * .44, .25, sz * .28] });
    for (const sz of [-1, 1]) k.box('woodDark', [.08, .05, .08], { at: [s * .38, .0, sz * .22] });
  }
  k.box('gold', [.13, .15, .02], { at: [0, .38, .3] });
  k.box('dark', [.018, .045, .01], { at: [0, .37, .312] });
  k.ball('dark', [0, .4, .312], [.014, .014, .006], { seg: 6 });
}

/** The chest lid (lid frame: hinge line at the origin, the lid centred at z .29): a curved planked top with bands. */
export function chestLid(k: Kit, trim: 'iron' | 'gold'): void {
  const n = 5, turn: V3 = [0, 0, -PI / 2], at: V3 = [0, 0, .29];
  for (let i = 0; i < n; i++) k.lathe('wood', [[.29, -.44], [.29, .44]], { arc: [PI + i * PI / n + .012, PI / n - .024], seg: 2, rot: turn, at, tint: .8 + hash(i * 3) * .3 });
  k.lathe('woodDark', [[.28, -.44], [.28, .44]], { arc: [PI, PI], seg: 10, rot: turn, at, tint: .5 });
  for (const x of [-.45, .45]) k.add('woodDark', new THREE.CircleGeometry(.29, 10, 0, PI), { at: [x, 0, .29], rot: [0, x > 0 ? PI / 2 : -PI / 2, 0] });
  for (const x of [-.3, .3]) k.lathe(trim, [[.302, x - .035], [.302, x + .035]], { arc: [PI, PI], seg: 10, rot: turn, at });
  k.box(trim, [.93, .04, .03], { at: [0, .02, .575] });
  k.box('gold', [.06, .09, .02], { at: [0, -.01, .59] });
}

/* ---------- the town: well, stalls, workplaces ---------- */

/** The well: a ring of dressed stones with a cap, dark shaft and water, a shingled roof on posts, winch, rope and bucket. */
export function well(k: Kit): void {
  for (let c = 0; c < 3; c++) {
    const n = 11;
    for (let i = 0; i < n; i++) {
      const a = (i + (c % 2) * .5) / n * PI * 2;
      k.box('stoneBlock', [.5, .22, .26], { at: [Math.sin(a) * .9, .12 + c * .235, Math.cos(a) * .9], rot: [0, a, 0], r: .035, tint: .72 + hash(c * 40 + i) * .38, fade: .2 });
    }
  }
  for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; k.box('stoneBlock', [.5, .1, .36], { at: [Math.sin(a) * .92, .78, Math.cos(a) * .92], rot: [0, a, 0], r: .03, tint: .9 + hash(i + 90) * .25 }); }
  k.lathe('void', [[.76, .2], [.76, .84]], { seg: 18 });
  k.add('water', new THREE.CircleGeometry(.76, 20), { rot: [-PI / 2, 0, 0], at: [0, .32, 0] });
  // posts with braces, a gabled shingle roof, ridge and gable boards
  both(s => {
    k.box('woodDark', [.16, 1.85, .16], { at: [s * .97, 1.6, 0], fade: .2 });
    k.box('woodDark', [.08, .55, .08], { at: [s * .8, 2.2, 0], rot: [0, 0, s * .75] });
    k.plate('woodDark', [[-.6, 0], [.6, 0], [0, .36]], .04, { at: [s * 1.1, 2.5, 0], rot: [0, PI / 2, 0] });
  });
  for (const s of [-1, 1]) for (let r = 0; r < 3; r++) {
    const t = (r + .5) / 3, z = s * (.03 + t * .6), y = 2.88 - t * .36;
    k.box('roof', [2.35, .045, .24], { at: [0, y, z], rot: [s * .54, 0, 0], tint: .8 + hash(r * 7 + s) * .3 });
  }
  k.box('woodDark', [2.45, .09, .09], { at: [0, 2.9, 0], rot: [PI / 4, 0, 0] });
  // winch with a coil of rope and a crank, rope down to a bucket
  k.limb('wood', [-.9, 1.95, 0], [.9, 1.95, 0], .075, .075, { seg: 10 });
  for (let i = 0; i < 6; i++) k.ring('rope', .088, .018, { at: [-.3 + i * .04, 1.95, 0], rot: [0, PI / 2, 0], seg: 4 });
  k.limb('iron', [.95, 1.95, 0], [1.12, 1.95, 0], .022, .022, { seg: 5 });
  k.limb('iron', [1.12, 1.95, 0], [1.12, 1.76, .1], .018, .018, { seg: 5 });
  k.limb('wood', [1.12, 1.76, .1], [1.26, 1.76, .1], .028, .028, { seg: 6 });
  k.limb('rope', [-.08, 1.88, .05], [-.08, 1.14, .05], .012, .012, { caps: false, seg: 4 });
  k.lathe('wood', [[0, .92], [.1, .92], [.13, 1.1], [.135, 1.1]], { at: [-.08, 0, .05], seg: 12, fade: .3 });
  k.lathe('void', [[.12, .94], [.13, 1.08]], { at: [-.08, 0, .05], seg: 12 });
  k.lathe('iron', [[.125, 1.02], [.13, 1.04], [.125, 1.06]], { at: [-.08, 0, .05], seg: 12 });
  k.ring('iron', .13, .008, { at: [-.08, 1.12, .05], arc: PI, seg: 4 });
}

/** A market stall: planked counter, posts, a striped awning with a scalloped edge, and goods: pottery or herbs. */
export function stall(k: Kit, canvas: 'canvasRed' | 'canvasGreen', goods: 'pots' | 'herbs'): void {
  k.box('woodDark', [2.2, .84, .76], { at: [0, .42, 0], tint: .6 });
  for (let j = 0; j < 5; j++) k.box('wood', [.42, .8, .03], { at: [-.86 + j * .43, .42, .385], tint: .78 + hash(j) * .32, fade: .3 });
  k.box('wood', [2.34, .07, .9], { at: [0, .87, .04] });
  both(s => {
    k.box('woodDark', [.1, 2.2, .1], { at: [s * 1.05, 1.1, .55], fade: .2 });
    k.box('woodDark', [.1, 2.55, .1], { at: [s * 1.05, 1.27, -.55], fade: .2 });
  });
  k.box('woodDark', [2.2, .08, .08], { at: [0, 2.16, .55] });
  k.box('woodDark', [2.2, .08, .08], { at: [0, 2.52, -.55] });
  const ang = Math.atan2(.42, 1.42), len = Math.hypot(.42, 1.42);
  for (let i = 0; i < 6; i++) k.box(i % 2 ? 'canvasCream' : canvas, [2.6 / 6 + .002, .025, len], { at: [-1.3 + (i + .5) * 2.6 / 6, 2.41, .06], rot: [ang, 0, 0] });
  for (let i = 0; i < 10; i++) k.add(i % 2 ? 'canvasCream' : canvas, new THREE.CircleGeometry(.13, 8, PI, PI), { at: [-1.17 + i * .26, 2.2, .77] });
  if (goods === 'pots') {
    for (let i = 0; i < 5; i++) {
      const x = -.85 + i * .42, h = .18 + hash(i + 3) * .14, w = .08 + hash(i + 8) * .05, glaze = i % 2 === 1;
      k.lathe(glaze ? 'glaze' : 'clay', [[0, .905], [w, .905], [w * 1.5, .905 + h * .45], [w * .7, .905 + h * .9], [w * .8, .905 + h]], { at: [x, 0, .1 + hash(i) * .2], seg: 12, fade: .25 });
    }
    k.lathe('clay', [[0, .905], [.15, .905], [.2, .97], [.21, .99]], { at: [.7, 0, -.2], seg: 14 });
  } else {
    for (let i = 0; i < 7; i++) {
      const x = -.95 + i * .32;
      k.limb('rope', [x, 2.12, .55], [x, 1.98, .55], .008, .008, { caps: false, seg: 3 });
      for (let j = 0; j < 4; j++) k.limb('herb', [x, 1.98, .55], [x + (j - 1.5) * .03, 1.72 - hash(i * 4 + j) * .1, .55 + (j % 2 ? .03 : -.03)], .02, .008, { seg: 4 });
    }
    for (let i = 0; i < 6; i++) {
      const x = -.8 + i * .3, h = .16 + hash(i + 20) * .1;
      k.lathe(i % 2 ? 'glassG' : 'glassP', [[0, .905], [.06, .905], [.065, .905 + h * .6], [.025, .905 + h * .75], [.022, .905 + h]], { at: [x, 0, .15], seg: 10 });
      k.limb('wood', [x, .905 + h, .15], [x, .905 + h + .03, .15], .02, .02, { seg: 5 });
    }
  }
}

/** The smith's anvil on a tree stump. */
export function anvil(k: Kit): void {
  k.lathe('bark', [[.36, 0], [.31, .06], [.29, .45], [.3, .5]], { seg: 12, fade: .3 });
  k.add('wood', new THREE.CircleGeometry(.3, 12), { rot: [-PI / 2, 0, 0], at: [0, .501, 0] });
  for (const r of [.1, .2]) k.ring('woodDark', r, .006, { at: [0, .503, 0], rot: [PI / 2, 0, 0], seg: 3 });
  k.plate('iron', [[-.18, .5], [.18, .5], [.12, .56], [.07, .6], [.07, .66], [.24, .69], [.4, .73], [.26, .78], [-.22, .78], [-.27, .73], [-.21, .66], [-.07, .66], [-.07, .6], [-.12, .56]], .2, { bevel: .02 });
  k.limb('woodDark', [-.1, .8, .14], [.18, .79, .2], .016, .016, { seg: 5 });
  k.box('iron', [.06, .05, .09], { at: [-.12, .81, .14] });
}

/** The smith's forge: a stone hearth with brick courses, a glowing coal bed, a hood and chimney, bellows and tongs. */
export function forge(k: Kit): void {
  for (let c = 0; c < 4; c++) for (let i = 0; i < 4; i++) for (const [ax, sign] of [[0, 1], [0, -1], [1, 1], [1, -1]] as const) {
    const o = (i - 1.5) * .28 + (c % 2) * .07, x = ax ? sign * .55 : o, z = ax ? o : sign * .55;
    k.box('stoneBlock', ax ? [.12, .19, .26] : [.26, .19, .12], { at: [x, .1 + c * .2, z], tint: .68 + hash(c * 50 + i * 4 + ax * 2 + (sign > 0 ? 1 : 0)) * .35 });
  }
  k.box('stoneBlock', [1.0, .7, 1.0], { at: [0, .35, 0], tint: .5 });
  k.box('stoneBlock', [1.18, .08, 1.18], { at: [0, .82, 0] });
  k.box('coal', [.86, .04, .86], { at: [0, .86, 0] });
  for (let i = 0; i < 9; i++) k.ball('dark', [(hash(i) - .5) * .7, .88, (hash(i + 30) - .5) * .7], .05 + hash(i + 60) * .03, { seg: 5 });
  // hood on four legs and a chimney
  both(s => both(t => k.box('iron', [.05, 1.1, .05], { at: [s * .5, 1.4, t * .5] })));
  k.lathe('stoneBlock', [[.62, 1.9], [.3, 2.35], [.28, 3.2], [.32, 3.25], [.32, 3.32]], { seg: 4, rot: [0, PI / 4, 0], scale: [1.4, 1, 1.4], fade: .3 });
  // bellows beside the hearth, tongs leaning on it
  k.lathe('leather', [[.02, 0], [.2, .05], [.22, .2], [.18, .3], [.02, .34]], { at: [.85, .35, .2], rot: [0, 0, PI / 2], scale: [1, 1, .5], seg: 10 });
  k.box('wood', [.5, .03, .32], { at: [.9, .45, .2], rot: [0, 0, .1] });
  k.limb('iron', [-.6, .02, .5], [-.65, .8, .52], .012, .012, { seg: 4 });
  k.limb('iron', [-.63, .02, .55], [-.66, .8, .54], .012, .012, { seg: 4 });
}

/** The witch's cauldron: a round iron pot with a lip, three feet and two ring handles. */
export function cauldron(k: Kit): void {
  k.lathe('iron', [[0, .14], [.3, .15], [.45, .3], [.48, .45], [.44, .6], [.47, .64], [.5, .66], [.47, .68], [.42, .68]], { seg: 18, fade: .3 });
  k.lathe('void', [[.4, .5], [.42, .68]], { seg: 18 });
  for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2; k.limb('iron', [Math.sin(a) * .3, .18, Math.cos(a) * .3], [Math.sin(a) * .36, 0, Math.cos(a) * .36], .035, .03, { seg: 6 }); }
  both(s => k.ring('iron', .07, .014, { at: [s * .5, .6, 0], rot: [0, PI / 2, 0], seg: 5 }));
  // a small log fire between the feet
  for (let i = 0; i < 4; i++) { const a = i / 4 * PI + .3; k.limb('bark', [Math.sin(a) * .26, .05, Math.cos(a) * .26], [-Math.sin(a) * .26, .05, -Math.cos(a) * .26], .045, .04, { seg: 6 }); }
  k.ball('coal', [0, .03, 0], [.18, .04, .18], { seg: 8 });
}

/** The sage's lectern: a turned post on a cross foot, a slanted desk, an open book and a candle. */
export function lectern(k: Kit): void {
  both(s => k.box('woodDark', [.6, .07, .1], { at: [0, .035, 0], rot: [0, s > 0 ? 0 : PI / 2, 0] }));
  k.lathe('wood', [[.06, .07], [.045, .2], [.06, .35], [.04, .55], [.055, .75], [.045, .9], [.07, .96]], { seg: 10 });
  k.box('woodDark', [.62, .05, .46], { at: [0, 1.0, 0], rot: [-.35, 0, 0] });
  k.box('woodDark', [.62, .04, .04], { at: [0, .93, .22], rot: [-.35, 0, 0] });
  both(s => {
    k.box('leather', [.24, .015, .34], { at: [s * .125, 1.035, -.005], rot: [-.35, 0, s * -.06] });
    k.box('paper', [.22, .03, .31], { at: [s * .118, 1.055, -.005], rot: [-.35, 0, s * -.12], tint: .95 });
  });
  for (let i = 0; i < 5; i++) k.box('dark', [.15, .004, .006], { at: [-.12, 1.075 - i * .006, -.08 + i * .035], rot: [-.35, 0, .12], tint: 1 });
  k.limb('candle', [.27, 1.04, .1], [.27, 1.14, .1], .02, .018, { seg: 6 });
  k.lathe('iron', [[0, 1.03], [.04, 1.03], [.045, 1.045]], { at: [.27, 0, .1], seg: 8 });
}

/* ---------- the palisade ---------- */

/** A palisade stake (origin at its foot, height ~1.45): a split log, sharpened, with a lashing near the top. */
export function stake(k: Kit, seed: number): void {
  const h = 1.3 + hash(seed) * .25;
  k.lathe('bark', [[.1, 0], [.095, h * .5], [.088, h], [.04, h + .16], [.006, h + .26]], { seg: 7, fade: .3, tint: .8 + hash(seed + 5) * .3 });
  k.lathe('wood', [[.088, h], [.04, h + .16], [.006, h + .26]], { seg: 7, arc: [-.7, 1.4] });
  k.lathe('rope', [[.092, h * .72 - .025], [.102, h * .72], [.092, h * .72 + .025]], { seg: 7 });
}

/** A fence rail along z, one metre long (scaled to length). */
export function rail(k: Kit): void {
  k.limb('bark', [0, 0, -.5], [0, 0, .5], .05, .045, { seg: 6, caps: false });
}

/* ---------- the catacombs (SPEC §12.4) ---------- */

/** A skull facing +z with its base at `at`, `s` times life size (about 0.2 m), turned `ry`. */
export function skull(k: Kit, at: V3, s = 1, ry = 0, slot = 'bone'): void {
  const [x, y, z] = at, c = Math.cos(ry), sn = Math.sin(ry);
  const p = (dx: number, dy: number, dz: number): V3 => [x + (dx * c + dz * sn) * s, y + dy * s, z + (dz * c - dx * sn) * s];
  k.ball(slot, p(0, .1, -.01), [.09 * s, .085 * s, .1 * s], { seg: 10 });
  k.box(slot, [.1 * s, .06 * s, .08 * s], { at: p(0, .04, .045), rot: [0, ry, 0], r: .02 * s });
  for (const e of [-1, 1]) k.ball('dark', p(e * .033, .085, .085), .022 * s, { seg: 6 });
  k.ball('dark', p(0, .05, .095), [.012 * s, .018 * s, .01 * s], { seg: 5 });
  k.box(slot, [.075 * s, .025 * s, .05 * s], { at: p(0, .012, .06), rot: [0, ry, 0], r: .008 * s, tint: .85 });
}

/** A long bone lying from a to b. */
const longBone = (k: Kit, a: V3, b: V3, slot = 'bone'): void => {
  k.limb(slot, a, b, .022, .018, { seg: 5 });
  for (const p of [a, b]) k.ball(slot, p, .032, { seg: 5 });
};

/** Coffin outline (x along its length, head end at -x), for the body and the lid. */
const COFFIN: V2[] = [[-.86, -.19], [-.5, -.3], [.86, -.17], [.86, .17], [-.5, .3], [-.86, .19]];

/** A coffin of old boards on the floor (length along x), its insides dark, a skull and bones lying within. */
export function coffinBody(k: Kit, seed: number): void {
  k.plate('woodDark', COFFIN, .42, { rot: [-PI / 2, 0, 0], at: [0, .21, 0], bevel: .015, tint: .7 + hash(seed) * .2 });
  k.plate('dark', COFFIN.map(([x, z]) => [x * .92, z * .82] as const), .02, { rot: [-PI / 2, 0, 0], at: [0, .415, 0], bevel: 0 });
  for (const x of [-.55, .1, .6]) k.box('iron', [.04, .26, .02], { at: [x, .22, hash(seed + x) < .5 ? .26 - Math.abs(x) * .06 : -.26 + Math.abs(x) * .06], tint: .7 });
  skull(k, [-.6, .3, 0], .9, PI / 2 + .3);
  longBone(k, [-.2, .33, -.05], [.3, .33, .02]);
  longBone(k, [.1, .33, .1], [.62, .33, .06]);
}

/** The coffin lid (lid frame: hinge along x at the origin, the lid reaching +z): boards with a raised cross. */
export function coffinLid(k: Kit, seed: number): void {
  const lid = COFFIN.map(([x, z]) => [x, -(z + .3)] as const);
  k.plate('woodDark', lid, .06, { rot: [-PI / 2, 0, 0], at: [0, .03, 0], bevel: .012, tint: .8 + hash(seed + 3) * .2 });
  k.box('wood', [.75, .03, .07], { at: [.05, .07, .3], tint: .7 });
  k.box('wood', [.07, .03, .34], { at: [-.2, .07, .3], tint: .7 });
}

/** A burial urn (two kinds: red clay or grey stone) with a lid, a band and two handles. */
const URN: V2[] = [[0, 0], [.1, 0], [.17, .1], [.2, .24], [.17, .38], [.1, .46], [.11, .5], [.08, .52]];
export function urn(k: Kit, v: number): void {
  const body = v ? 'urnStone' : 'urnClay';
  k.lathe(body, URN, { seg: 14, fade: .3 });
  k.lathe('void', [[.075, .5], [.075, .4]], { seg: 10 });
  k.lathe(body, [[.09, .5], [.06, .56], [0, .6]], { seg: 12, tint: .85 });
  k.ball(body, [0, .61, 0], .025, { seg: 6 });
  k.ring('urnBand', .2, .012, { at: [0, .24, 0], rot: [PI / 2, 0, 0], seg: 4 });
  for (const s of [-1, 1]) k.ring(body, .05, .012, { at: [s * .17, .38, 0], rot: [0, 0, 0], arc: PI, seg: 4 });
}

/** A smashed urn: its base with jagged sherds standing up, and pieces scattered around. */
export function urnBroken(k: Kit, v: number): void {
  const body = v ? 'urnStone' : 'urnClay';
  for (let i = 0; i < 7; i++) {
    const h = .06 + hash(v * 13 + i) * .16, prof = URN.filter(([, y]) => y <= h).concat([[.1 + h * .45, h]]);
    k.lathe(body, prof, { arc: [i / 7 * PI * 2, PI * 2 / 7 - .05], seg: 2, tint: .85 + hash(i) * .2 });
  }
  for (let i = 0; i < 8; i++) {
    const a = hash(v * 31 + i) * PI * 2, d = .25 + hash(i * 7) * .35;
    k.plate(body, [[0, 0], [.06, .01], [.05, .06], [.01, .05]], .015, { at: [Math.cos(a) * d, .01, Math.sin(a) * d], rot: [-PI / 2 + .2, a, 0], bevel: 0 });
  }
}

/** A heap of skulls and long bones in a corner, a little under a metre across. */
export function skullPile(k: Kit, seed: number): void {
  k.ball('boneDark', [0, 0, 0], [.42, .16, .42], { seg: 10 });
  let n = 0;
  for (const [ring, y, r] of [[7, .1, .3], [5, .24, .17], [2, .38, .06]] as const) {
    for (let i = 0; i < ring; i++) {
      const a = (i + hash(seed + n) * .5) / ring * PI * 2;
      skull(k, [Math.cos(a) * r, y, Math.sin(a) * r], .95 + hash(seed + n * 3) * .15, a + PI / 2 + (hash(seed + n * 5) - .5), hash(seed + n * 7) < .3 ? 'boneDark' : 'bone');
      n++;
    }
  }
  for (let i = 0; i < 6; i++) {
    const a = hash(seed * 3 + i) * PI * 2, r = .2 + hash(seed + i * 11) * .25;
    longBone(k, [Math.cos(a) * r, .12, Math.sin(a) * r], [Math.cos(a + .6) * (r + .2), .02 + hash(i) * .2, Math.sin(a + .6) * (r + .2)]);
  }
}

/** A grave slab set in the floor (x across, z along), carved with a cross, chipped, sometimes cracked across. */
export function graveSlab(k: Kit, seed: number): void {
  const cracked = hash(seed) < .4;
  if (cracked) {
    k.box('tomb', [.86, .08, .9], { at: [0, .04, -.42], r: .02, tint: .9 });
    k.box('tomb', [.86, .08, .76], { at: [.03, .035, .46], rot: [0, .04, .02], r: .02, tint: .8 });
  } else k.box('tomb', [.86, .08, 1.7], { at: [0, .04, 0], r: .02, tint: .85 + hash(seed + 1) * .15 });
  k.box('dark', [.05, .012, .9], { at: [0, .081, -.05] });
  k.box('dark', [.4, .012, .05], { at: [0, .081, -.25] });
  for (let i = 0; i < 3; i++) k.box('dark', [.3 - i * .06, .01, .02], { at: [0, .081, .55 + i * .07] });
}

/** A headstone with a rounded top and a carved cross, standing on a low step. */
export function tombstone(k: Kit, seed: number): void {
  const top: V2[] = [[-.28, 0], [.28, 0], [.28, .55]];
  for (let i = 0; i <= 6; i++) { const a = i / 6 * PI; top.push([Math.cos(a) * .28, .55 + Math.sin(a) * .22]); }
  k.plate('tomb', top, .13, { at: [0, .1, 0], bevel: .02, tint: .8 + hash(seed) * .2 });
  k.box('tomb', [.7, .1, .34], { at: [0, .05, .06], r: .02, tint: .75 });
  k.box('dark', [.04, .26, .01], { at: [0, .52, .066] });
  k.box('dark', [.16, .04, .01], { at: [0, .58, .066] });
  for (let i = 0; i < 2; i++) k.box('dark', [.24 - i * .08, .015, .01], { at: [0, .28 - i * .06, .066] });
}

/**
 * Two burial niches (loculi) in a wall, one above the other, facing +z from the wall face at z = 0: stone frames
 * around dark hollows; in each lies a shrouded body or a skull and bones on the sill.
 */
export function niche(k: Kit, seed: number): void {
  for (const [row, y] of [[0, .55], [1, 1.45]] as const) {
    k.box('dark', [1.1, .55, .04], { at: [0, y + .27, .01] });
    k.box('tomb', [1.3, .1, .3], { at: [0, y - .04, .1], r: .02, tint: .8 });
    k.box('tomb', [1.3, .1, .14], { at: [0, y + .6, .05], r: .02, tint: .85 });
    for (const s of [-1, 1]) k.box('tomb', [.1, .66, .12], { at: [s * .6, y + .27, .05], r: .02, tint: .8 });
    if (hash(seed * 5 + row) < .5) {
      k.limb('shroud', [-.42, y + .12, .1], [.42, y + .1, .1], .09, .075, { seg: 8 });
      for (const x of [-.2, .05, .28]) k.ring('rope', .085, .01, { at: [x, y + .11, .1], rot: [0, PI / 2, 0], seg: 4 });
    } else {
      skull(k, [-.3, y + .01, .12], 1, .3 + hash(seed + row) * .4);
      longBone(k, [-.1, y + .03, .08], [.4, y + .03, .14]);
      longBone(k, [0, y + .03, .16], [.45, y + .03, .06]);
    }
  }
}

/** Where `candles` puts its wicks (x, top, z): three to five candles of different heights in a small cluster. */
export function candleSpots(seed: number): V3[] {
  const n = 3 + Math.floor(hash(seed) * 3), out: V3[] = [];
  for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + hash(seed + i), r = i ? .08 + hash(seed * 3 + i) * .08 : 0; out.push([Math.cos(a) * r, .1 + hash(seed * 7 + i) * .22, Math.sin(a) * r]); }
  return out;
}

/** A cluster of tallow candles with wax run down their sides and pooled at their feet. */
export function candles(k: Kit, seed: number): void {
  k.ball('candle', [0, 0, 0], [.2, .03, .2], { seg: 10, tint: .85 });
  for (const [x, h, z] of candleSpots(seed)) {
    const r = .025 + hash(seed + h) * .015;
    k.limb('candle', [x, 0, z], [x, h, z], r, r * .95, { seg: 7 });
    k.ball('candle', [x + r * .7, h * .6, z], [.012, .03, .012], { seg: 4 });
    k.limb('dark', [x, h, z], [x, h + .02, z], .004, .004, { seg: 3 });
  }
}

/* ---------- the spider dens (SPEC §12.4) ---------- */

/** A cocoon of silk: a victim wrapped upright (v 1: a skull showing at the top), bands of silk round it, strands to the floor. */
export function cocoon(k: Kit, v: number): void {
  const prof: V2[] = [[0, 0], [.14, .03], [.21, .2], [.23, .55], [.2, .9], [.13, 1.12], [0, 1.2]];
  k.lathe('silk', prof, { seg: 12, rot: [.1, 0, .06], fade: .25 });
  for (let i = 0; i < 6; i++) {
    const y = .15 + i * .17, r = .22 - Math.abs(y - .55) * .12;
    k.ring('silkDark', r + .01, .012, { at: [0, y, .02], rot: [PI / 2 + .1 + (hash(v * 9 + i) - .5) * .5, 0, (hash(i) - .5) * .4], seg: 4 });
  }
  if (v) skull(k, [0, 1.0, .1], .85, 0, 'boneDark');
  else k.ball('silkDark', [.08, .8, .18], [.05, .08, .04], { seg: 6 });
  for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2 + hash(v + i); k.limb('silk', [Math.cos(a) * .18, .5 + hash(i * 3) * .4, Math.sin(a) * .18], [Math.cos(a) * .55, 0, Math.sin(a) * .55], .006, .004, { seg: 3, caps: false }); }
}

/** A torn-open cocoon: the slit lower shell, the bones of what was inside, rags of silk on the floor. */
export function cocoonBroken(k: Kit, v: number): void {
  for (let i = 0; i < 8; i++) {
    const h = .2 + hash(v * 17 + i) * .35;
    k.lathe('silk', [[.14, .03], [.21, .2], [.22, Math.min(h, .5)]], { arc: [i / 8 * PI * 2, PI * 2 / 8 - .08], seg: 2, tint: .85 + hash(i) * .2 });
  }
  skull(k, [.05, .08, .05], .9, 1.2, 'boneDark');
  k.limb('boneDark', [-.3, .03, .1], [.2, .03, .35], .02, .018, { seg: 5 });
  for (let i = 0; i < 6; i++) {
    const a = hash(v * 5 + i) * PI * 2, d = .3 + hash(i * 11) * .3;
    k.sheet('silkTwo', [[0, 0], [.16, .02], [.12, .1], [.02, .08]], { at: [Math.cos(a) * d, .012, Math.sin(a) * d], rot: [-PI / 2, 0, a] });
  }
}

/** A clutch of pale spider eggs on a bed of silk. */
export function eggClutch(k: Kit, seed: number): void {
  k.ball('silkDark', [0, 0, 0], [.42, .1, .36], { seg: 10 });
  const n = 7 + Math.floor(hash(seed) * 5);
  for (let i = 0; i < n; i++) {
    const a = i * 2.39 + hash(seed + i), d = Math.sqrt(i / n) * .3, r = .08 + hash(seed * 3 + i) * .05;
    k.ball('egg', [Math.cos(a) * d, .06 + r * .8 + (i < 3 ? .08 : 0), Math.sin(a) * d], [r, r * 1.2, r], { seg: 8, tint: .85 + hash(i * 7) * .2 });
  }
  for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; k.limb('silk', [0, .25, 0], [Math.cos(a) * .5, .02, Math.sin(a) * .5], .005, .004, { seg: 3, caps: false }); }
}

/** Where `mushrooms` puts its caps (x, cap height, z, cap radius): pale glowing fungi in a cluster. */
function mushroomSpots(seed: number): [number, number, number, number][] {
  const n = 4 + Math.floor(hash(seed) * 4), out: [number, number, number, number][] = [];
  for (let i = 0; i < n; i++) { const a = i * 2.4 + hash(seed + i), d = i ? .1 + hash(seed * 5 + i) * .22 : 0; out.push([Math.cos(a) * d, .08 + hash(seed * 7 + i) * .22, Math.sin(a) * d, .04 + hash(seed * 3 + i) * .07]); }
  return out;
}

/** A cluster of slender cave fungi whose caps glow a cold blue-green. */
export function mushrooms(k: Kit, seed: number): void {
  for (const [x, h, z, r] of mushroomSpots(seed)) {
    k.limb('shroomStem', [x, 0, z], [x + r * .3, h, z], r * .22, r * .18, { seg: 6 });
    k.lathe('shroomCap', [[0, h + r * .55], [r * .7, h + r * .45], [r, h + r * .1], [r * .9, h], [0, h + r * .1]], { seg: 10, at: [x + r * .3, 0, z] });
  }
}

/** Roots hanging down a wall face (the face at z = 0, facing +z) from the top of the wall. */
export function roots(k: Kit, seed: number): void {
  for (let i = 0; i < 5; i++) {
    let x = (hash(seed * 7 + i) - .5) * 1.6, y = 3;
    const pts: V3[] = [[x, y, .03]], len = 1 + hash(seed + i * 3) * 1.4;
    for (let j = 1; j <= 5; j++) { x += (hash(seed * 13 + i * 5 + j) - .5) * .25; y -= len / 5; pts.push([x, y, .04 + hash(i + j) * .1]); }
    k.tube('root', pts, t => .035 * (1 - t) + .006, { seg: 5, segs: 10 });
  }
}

/** Mine timbers across a tunnel (along x): two posts against its walls and a beam overhead, faded when the hero is under them. */
export function timbers(k: Kit, seed: number): void {
  for (const s of [-1, 1]) {
    k.box('hBeam', [.2, 2.55, .2], { at: [0, 1.27, s * .86], rot: [s * .04, 0, (hash(seed + s) - .5) * .08], tint: .8 + hash(seed * 3 + s) * .2, r: .03 });
    k.box('hBeam', [.24, .2, .32], { at: [0, 2.45, s * .74], rot: [s * .6, 0, 0], tint: .75, r: .03 });
  }
  k.box('hBeam', [.24, .24, 2.1], { at: [0, 2.62, 0], rot: [(hash(seed) - .5) * .05, 0, 0], tint: .85, r: .03 });
}

/** A burrow dug into the foot of a wall (the face at z = 0, facing +z): a dark hole, its spoil heaped before it, silk at the mouth. */
export function burrow(k: Kit, seed: number): void {
  const mouth: V2[] = [];
  for (let i = 0; i <= 10; i++) { const a = i / 10 * PI; mouth.push([Math.cos(a) * .45, Math.sin(a) * .5]); }
  k.plate('dark', mouth, .02, { at: [0, 0, .01], bevel: 0 });
  k.ball('earthLump', [0, .04, .45], [.55, .12, .3], { seg: 8 });
  for (let i = 0; i < 4; i++) k.ball('earthLump', [(hash(seed + i) - .5) * .9, .05, .3 + hash(i * 3) * .4], .08 + hash(seed * 2 + i) * .06, { seg: 5, tint: .8 });
  for (let i = 0; i < 4; i++) { const a = .3 + i * .8; k.limb('silk', [Math.cos(a) * .44, Math.sin(a) * .5, .02], [Math.cos(a + .4) * .2, Math.sin(a + .4) * .22, .03], .004, .004, { seg: 3, caps: false }); }
}

/** A boulder of earth-crusted rock, a lumpy heap of faceted stone. */
export function boulder(k: Kit, seed: number): void {
  for (let i = 0; i < 4; i++) {
    const a = hash(seed + i) * PI * 2, d = i ? .25 : 0, r = i ? .3 + hash(seed * 3 + i) * .15 : .55;
    k.ball('rockLump', [Math.cos(a) * d, r * .6, Math.sin(a) * d], [r, r * .8, r * .9], { seg: 5, tint: .75 + hash(seed * 7 + i) * .3 });
  }
}

/* ---------- the Lich's lair (SPEC §12.4) ---------- */

const BOOKS = ['bookRed', 'bookGreen', 'bookBlue', 'bookBrown', 'bookPurple'];

/** A row of books standing on a shelf from x0 to x1 at height y (along x, spines toward +z at z), varied by `seed`. */
function bookRow(k: Kit, x0: number, x1: number, y: number, z: number, maxH: number, seed: number): void {
  for (let x = x0, i = 0; x < x1 - .04; i++) {
    const w = .04 + hash(seed * 31 + i) * .05, h = maxH * (.65 + hash(seed * 17 + i) * .35);
    if (hash(seed * 7 + i) < .08) { x += w * 1.5; continue; }
    const lean = hash(seed * 13 + i) < .06 ? .3 : 0;
    k.box(BOOKS[Math.floor(hash(seed * 3 + i) * BOOKS.length)], [w, h, .2], { at: [x + w / 2 + lean * h * .5, y + h / 2, z], rot: [0, 0, -lean], tint: .75 + hash(i + seed) * .35, r: .006 });
    x += w + .004 + lean * h * .6;
  }
}

/** A tall freestanding bookcase (along x, its back at -z): oak frame, five shelves of books, a gap here and there. */
export function bookcase(k: Kit, seed: number): void {
  const w = 1.7, h = 2.5, d = .42;
  k.box('woodDark', [w, h, .04], { at: [0, h / 2, -d / 2 + .02], tint: .6 });
  for (const s of [-1, 1]) k.box('woodDark', [.08, h, d], { at: [s * (w / 2 - .04), h / 2, 0], tint: .8 });
  k.box('woodDark', [w + .1, .1, d + .06], { at: [0, h + .02, 0], tint: .9 });
  k.box('woodDark', [w, .14, d], { at: [0, .07, 0], tint: .7 });
  for (let s = 0; s < 5; s++) {
    const y = .14 + s * .47;
    k.box('wood', [w - .14, .04, d - .04], { at: [0, y, 0], tint: .6 });
    bookRow(k, -w / 2 + .1, w / 2 - .1, y + .02, .02, .36, seed * 11 + s);
  }
}

/** Books heaped on the floor: a few stacks, one lying open on top, a couple fallen beside them. */
export function bookPile(k: Kit, seed: number): void {
  for (let s = 0; s < 3; s++) {
    const n = 2 + Math.floor(hash(seed * 5 + s) * 5), bx = (s - 1) * .3 + (hash(seed + s) - .5) * .1, bz = (hash(seed * 9 + s) - .5) * .3;
    for (let i = 0; i < n; i++) {
      const w = .22 + hash(seed + s * 7 + i) * .1;
      k.box(BOOKS[Math.floor(hash(seed * 13 + s * 5 + i) * BOOKS.length)], [w, .05, w * 1.35], { at: [bx, .025 + i * .052, bz], rot: [0, (hash(i * 3 + s) - .5) * .6, 0], tint: .7 + hash(i + s) * .35, r: .008 });
    }
  }
  openBook(k, [.1, .03, .38], .4);
}

/** An open book lying at `at`, turned `ry`. */
function openBook(k: Kit, at: V3, ry: number): void {
  for (const s of [-1, 1]) {
    k.box('bookRed', [.2, .02, .28], { at: [at[0] + Math.cos(ry) * s * .1, at[1], at[2] - Math.sin(ry) * s * .1], rot: [0, ry, s * .08], tint: .7 });
    k.box('paper', [.18, .02, .26], { at: [at[0] + Math.cos(ry) * s * .095, at[1] + .018, at[2] - Math.sin(ry) * s * .095], rot: [0, ry, s * .12] });
  }
}

/** A long reading table (along x) with an open book, a stack of books, a candle stub in its holder, loose pages. */
export function readingTable(k: Kit, seed: number): void {
  k.box('woodDark', [1.7, .07, .82], { at: [0, .78, 0], tint: .85, r: .02 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('woodDark', [.08, .75, .08], { at: [sx * .74, .375, sz * .33], tint: .7 });
  k.box('woodDark', [1.5, .05, .05], { at: [0, .16, 0], tint: .6 });
  openBook(k, [-.2, .83, .05], (hash(seed) - .5) * .5);
  for (let i = 0; i < 4; i++) k.box(BOOKS[Math.floor(hash(seed * 3 + i) * BOOKS.length)], [.26, .05, .34], { at: [.55, .84 + i * .052, -.1], rot: [0, (hash(seed + i) - .5) * .5, 0], tint: .75 + hash(i) * .3, r: .008 });
  k.limb('iron', [.25, .815, -.2], [.25, .83, -.2], .06, .06, { seg: 8 });
  k.limb('candle', [.25, .83, -.2], [.25, .9, -.2], .025, .022, { seg: 6 });
  k.ball('dark', [-.7, .84, -.25], [.04, .04, .04], { seg: 6 });
  for (let i = 0; i < 3; i++) k.sheet('paperTwo', [[0, 0], [.2, 0], [.2, .27], [0, .27]], { at: [-.55 + i * .2 + hash(seed + i) * .1, .817 + i * .002, .1 + hash(i) * .1], rot: [-PI / 2, 0, hash(seed * 7 + i) * 2] });
}

/** A high-backed chair. */
export function chair(k: Kit): void {
  k.box('woodDark', [.46, .05, .44], { at: [0, .46, 0], tint: .8, r: .015 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('woodDark', [.05, .46, .05], { at: [sx * .19, .23, sz * .18], tint: .7 });
  for (const sx of [-1, 1]) k.box('woodDark', [.05, .7, .05], { at: [sx * .19, .83, -.2], tint: .7 });
  k.box('woodDark', [.4, .32, .03], { at: [0, .98, -.2], tint: .75 });
}

/** Where `candelabra` holds its candles' wicks. */
export const CANDELABRA: readonly V3[] = [[-.26, 1.74, 0], [0, 1.84, 0], [.26, 1.74, 0]];

/** A standing iron candelabrum: three feet, a tall stem, three arms with candles. */
export function candelabra(k: Kit): void {
  for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2; k.limb('iron', [0, .1, 0], [Math.cos(a) * .25, 0, Math.sin(a) * .25], .02, .02, { seg: 4 }); }
  k.limb('iron', [0, 0, 0], [0, 1.5, 0], .025, .02, { seg: 6 });
  k.tube('iron', [[-.26, 1.6, 0], [-.2, 1.5, 0], [0, 1.48, 0], [.2, 1.5, 0], [.26, 1.6, 0]], .014, { seg: 4 });
  k.limb('iron', [0, 1.48, 0], [0, 1.7, 0], .016, .016, { seg: 4 });
  for (const [x, y, z] of CANDELABRA) {
    k.lathe('iron', [[0, y - .2], [.05, y - .19], [.04, y - .16]], { at: [x, 0, z], seg: 8 });
    k.limb('candle', [x, y - .17, z], [x, y - .02, z], .022, .02, { seg: 6 });
  }
}

/** An alchemist's table: flasks and a retort glowing green and violet, a mortar, books and a skull. */
export function alchemyTable(k: Kit, seed: number): void {
  k.box('woodDark', [1.3, .06, .7], { at: [0, .78, 0], tint: .8, r: .02 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('woodDark', [.07, .75, .07], { at: [sx * .56, .375, sz * .28], tint: .7 });
  for (let i = 0; i < 4; i++) {
    const g = hash(seed + i) < .5 ? 'glassG' : 'glassP', x = -.45 + i * .22, r = .06 + hash(seed * 3 + i) * .04;
    k.ball(g, [x, .81 + r, (hash(i) - .5) * .3], r, { seg: 8 });
    k.limb(g, [x, .81 + r * 1.8, (hash(i) - .5) * .3], [x, .81 + r * 1.8 + .1, (hash(i) - .5) * .3], .015, .012, { seg: 5 });
  }
  k.ball('glassP', [.4, .9, .05], .09, { seg: 8 });
  k.tube('glassP', [[.4, .98, .05], [.42, 1.08, .05], [.55, 1.02, .1]], .015, { seg: 4 });
  k.lathe('urnStone', [[0, 0], [.07, 0], [.08, .08], [.06, .09]], { at: [.1, .81, -.2], seg: 8 });
  skull(k, [-.15, .81, -.22], .8, .5);
}

/** An open book with its pages spread, for floating in the air. */
export function floatingBook(k: Kit): void { openBook(k, [0, 0, 0], 0); }
