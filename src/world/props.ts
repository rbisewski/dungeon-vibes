import { buildHumanoid } from '../actors/models/skeleton';
import { PI, R, TAU, lerp, ri, rr } from '../core/math';
import { G } from '../game/state';
import { S } from '../render/buckets';
import { gBox, gCircle, gCyl, gDode, gPlane, gSph } from '../render/geometry';
import { SK } from './propKit';
import { barrel, crate, hash } from './propModels';
import { T } from './consts';
import { themeFor } from './themes';

/** Which of two colourings a prop at (x, z) gets; from its position, so level generation draws no extra numbers. */
export const variant = (x: number, z: number): number => hash(Math.floor(x * 7.3 + z * 13.1)) < .5 ? 0 : 1;

/** A barrel (two stave colourings), turned at random. */
export function propBarrel(x: number, z: number): void { const v = variant(x, z); SK(`barrel${v}`, k => barrel(k, v), x, 0, z, R() * TAU); }
/** A crate of size `s` (two board colourings), sometimes with a smaller one stacked on top. */
export function propCrate(x: number, z: number, s = .8): void {
  const ry = rr(-.4, .4), v = variant(x, z);
  SK(`crate${v}`, k => crate(k, v), x, 0, z, ry, s);
  if (R() < .4 && s > .6) SK(`crate${1 - v}`, k => crate(k, 1 - v), x + rr(-.1, .1), s, z + rr(-.1, .1), ry + rr(-.5, .5), .5);
}
export function propRubble(x: number, z: number, n: number): void { for (let k = 0; k < n; k++) { const r = [.08, .12, .16, .2][ri(0, 3)]; S('stone', gDode(r), x + rr(-.75, .75), r * .45, z + rr(-.75, .75), R() * 3, R() * 3, 0, 1, .7, 1); } }
export function propBones(x: number, z: number): void {
  for (let k = 0; k < ri(2, 4); k++) S('bone', gCyl(.03, .025, .38, 5), x + rr(-.5, .5), .03, z + rr(-.5, .5), R() * TAU, PI / 2);
  if (R() < .6) S('bone', gSph(.11, 7, 6), x + rr(-.4, .4), .09, z + rr(-.4, .4), R() * TAU, rr(-.5, .5), 0, 1, .9, 1.1);
}
/**
 * Wall tiles (index) carrying something on a face: a torch, a banner or a catacomb niche. They keep their full height
 * (no collapse), and catacomb niches keep clear of them.
 */
export const wallFixtures = new Set<number>();

/** A torch or banner on the wall face at (fx, fz), facing (nx, nz); in the catacombs banners hang faded and torn, in the dens they are webs. */
export function wallFace(fx: number, fz: number, nx: number, nz: number, kind: 'torch' | 'banner'): void {
  const ry = Math.atan2(nx, nz);
  wallFixtures.add(Math.round((fz - nz) / T) * G.L.W + Math.round((fx - nx) / T));
  if (kind === 'torch') {
    S('iron', gBox(.18, .32, .06), fx + nx * .03, 1.72, fz + nz * .03, ry);
    S('iron', gBox(.05, .05, .32), fx + nx * .18, 1.7, fz + nz * .18, ry);
    S('iron', gCyl(.075, .05, .1, 6), fx + nx * .33, 1.78, fz + nz * .33);
    S('wood', gCyl(.035, .03, .4, 6), fx + nx * .33, 1.94, fz + nz * .33);
    const p = { x: fx + nx * .33, y: 2.16, z: fz + nz * .33 };
    G.L.flames.push({ ...p, s: 1, seed: R() });
    G.L.lights.push({ x: p.x + nx * .25, y: p.y + .2, z: p.z + nz * .25, base: 16, cold: false, seed: R() * 100, d: 0 });
  } else if (kind === 'banner') {
    const theme = themeFor(G.L.depth);
    // the dens have no banners: a sheet of web hangs there instead
    if (theme === 'dens') { S('web', gPlane(1.5, 2), fx + nx * .06, 1.6, fz + nz * .06, ry); return; }
    S('iron', gCyl(.025, .025, 1.05, 5), fx + nx * .08, 2.6, fz + nz * .08, ry, 0, PI / 2);
    S(theme === 'catacombs' ? 'bannerOld' : 'banner', gPlane(.9, 1.7), fx + nx * .1, 1.75, fz + nz * .1, ry);
  }
}
export function propBrazier(x: number, z: number, big = 1): void {
  for (let k = 0; k < 3; k++) { const a = k / 3 * TAU; S('iron', gBox(.06, 1, .06), x + Math.cos(a) * .2, .48, z + Math.sin(a) * .2, -a, 0, .25); }
  S('iron', gCyl(.46, .26, .26, 10), x, 1.0, z);
  S('coal', gCyl(.4, .4, .05, 10), x, 1.1, z);
  G.L.flames.push({ x, y: 1.12, z, s: 1.9 * big, seed: R() });
  G.L.lights.push({ x, y: 1.8, z, base: 24 * big, cold: false, seed: R() * 100, d: 0 });
}
export function propPillar(x: number, z: number): void { G.L.pillars.push({ x, z }); }
export function propCobweb(cx: number, cz: number, ry: number): void { S('web', gPlane(1.7, 1.7), cx, 2.25, cz, ry, -.35); }
export function propBars(x0: number, z0: number, x1: number, z1: number): void {
  const len = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(len / .24), ry = Math.atan2(-(z1 - z0), x1 - x0);
  for (let k = 0; k <= n; k++) { const t = k / n; S('iron', gCyl(.035, .035, 2.75, 5), lerp(x0, x1, t), 1.375, lerp(z0, z1, t)); }
  for (const y of [.12, 1.35, 2.7]) S('iron', gBox(len, .06, .07), (x0 + x1) / 2, y, (z0 + z1) / 2, ry);
}
export function propStairs(cx: number, cz: number): void {
  const n = 6, dz = 2 / n;
  for (let k = 0; k < n; k++) { const top = -(k + 1) * .34, h = 2.8 + top; S('stone', gBox(1.8, +h.toFixed(3), +dz.toFixed(3)), cx, (-2.8 + top) / 2, cz + 1 - dz * (k + .5)); }
  S('stone', gBox(.14, 2.8, 2), cx - .93, -1.4, cz); S('stone', gBox(.14, 2.8, 2), cx + .93, -1.4, cz); S('stone', gBox(2, 2.8, .14), cx, -1.4, cz - .93);
  S('dark', gBox(2, .05, 2), cx, -2.8, cz);
  S('stone', gBox(.22, .22, 2.2), cx - 1.0, .11, cz); S('stone', gBox(.22, .22, 2.2), cx + 1.0, .11, cz); S('stone', gBox(2.2, .22, .22), cx, .11, cz - 1.0);
}
/** Up-stairs (SPEC §13): four steps rising toward the wall in direction (nx, nz), into a dark archway in that wall. */
export function propUpStairs(cx: number, cz: number, nx: number, nz: number): void {
  const ry = Math.atan2(nx, nz);
  for (let k = 0; k < 4; k++) {
    const h = .2 * (k + 1), d = -.6 + k * .4;
    S('stone', gBox(1.6, h, .4), cx + nx * d, h / 2, cz + nz * d, ry);
  }
  S('dark', gBox(1.3, 2.3, .1), cx + nx * .98, 1.15, cz + nz * .98, ry);
  for (const s of [-1, 1]) S('stone', gBox(.2, 2.5, .2), cx + nx * .95 + nz * .75 * s, 1.25, cz + nz * .95 - nx * .75 * s, ry);
  S('stone', gBox(1.7, .25, .25), cx + nx * .95, 2.45, cz + nz * .95, ry);
}
export function propPuddle(x: number, z: number): void { S('puddle', gCircle(1), x, .015, z, R() * TAU, -PI / 2, 0, rr(.35, .8), rr(.3, .6), 1); }
export function sittingSkeleton(x: number, z: number, ry: number): void {
  const s = buildHumanoid('skeleton'); s.root.position.set(x, -.38, z); s.root.rotation.y = ry;
  s.legs.forEach(l => { l.hip.rotation.x = -1.4; l.knee.rotation.x = 1.3; });
  s.torso.rotation.x = -.25; s.head.rotation.set(.5, .3, .2); s.armL.rotation.x = -.3; s.armR.rotation.x = -.2; s.armR.rotation.z = -.3;
  s.weapon.visible = false; s.eyes.forEach(e => e.visible = false);
  G.L.group.add(s.root); G.L.disposeMat.push(...s.mats);
}
