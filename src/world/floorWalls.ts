import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { R, TAU, clamp, lerp, ri, rr, vnoise, withRng } from '../core/math';
import type { Rng } from '../core/rng';
import { G } from '../game/state';
import { S } from '../render/buckets';
import { gBox, gDode } from '../render/geometry';
import { MAT } from '../render/materials';
import { _e, _m4, _q, _s3, _v3 } from '../render/scratch';
import { DX8, DZ8, T, WALL_H } from './consts';
import { tileAt } from './nav';
import { wallFixtures } from './props';
import type { Theme } from './themes';

export interface Tint { r: number; g: number; b: number }

/** Whether tile `i` is floor of a cave room (SPEC §12.3). */
const inCave = (i: number): boolean => { const r = G.L.roomId[i]; return r >= 0 && G.L.rooms[r].shape === 'cave'; };

/** Per-tile 3x3 vertex floor with corner AO, moss tint and random UV quadrant/rotation; caves get an earth floor. */
export function buildFloor(tint: Tint, theme: Theme): void {
  const { W, H, tiles } = G.L, pos: number[] = [], uv: number[] = [], col: number[] = [], nor: number[] = [], ind: number[] = [], indCave: number[] = [];
  const solid = (x: number, z: number): boolean => tileAt(x, z) === 0;
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    const tt = tiles[z * W + x]; if (tt === 0 || tt === 6) continue;
    const variant = ri(0, 3), rot = ri(0, 3), qu = (variant & 1) * .5, qv = (variant >> 1) * .5, base = pos.length / 3, tb = rr(.82, 1.04);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
      const wx = x * T - 1 + i, wz = z * T - 1 + j;
      let u = i / 2, v = j / 2; if (rot === 1) [u, v] = [v, 1 - u]; else if (rot === 2) [u, v] = [1 - u, 1 - v]; else if (rot === 3) [u, v] = [1 - v, u];
      let ao = 1;
      const dx = i === 0 ? -1 : i === 2 ? 1 : 0, dz = j === 0 ? -1 : j === 2 ? 1 : 0;
      if (dx && dz) { const c = (solid(x + dx, z) ? 1 : 0) + (solid(x, z + dz) ? 1 : 0) + (solid(x + dx, z + dz) ? 1 : 0); ao = 1 - c * .17; }
      else if (dx) ao = solid(x + dx, z) ? .66 : 1; else if (dz) ao = solid(x, z + dz) ? .66 : 1;
      const moss = clamp((vnoise(wx * .35 + 31, wz * .35 + 7) - .58) * 3.5, 0, 1) * .55 * theme.moss;
      const b = ao * tb * (1 - moss * .25);
      pos.push(wx, 0, wz); nor.push(0, 1, 0); uv.push(qu + u * .5, qv + v * .5);
      col.push(b * tint.r * lerp(1, .78, moss), b * tint.g * lerp(1, 1.0, moss), b * tint.b * lerp(1, .62, moss));
    }
    const into = inCave(z * W + x) ? indCave : ind;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const a = base + j * 3 + i, b = a + 1, c = a + 3, d = a + 4; into.push(a, c, b, b, c, d); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex([...ind, ...indCave]);
  g.addGroup(0, ind.length, 0); g.addGroup(ind.length, indCave.length, 1);
  // a rough theme (the dens) has its own earth floor in caves too
  const m = new THREE.Mesh(g, [theme.floor, theme.rough ? theme.floor : MAT.earth]); m.receiveShadow = true; G.L.group.add(m); G.L.disposeGeo.push(g);
}
/**
 * Wall blocks next to floor: the theme's masonry, or rough rock where they border a cave (SPEC §12.3). A theme with
 * `collapse` drops that share of masonry blocks to part height, with broken stones on top and rubble spilled on the
 * floor beside them; those draws come from `vr`, not the level's stream, so monsters placed afterwards land as before.
 */
export function buildWalls(tint: Tint, theme: Theme, vr: Rng): void {
  const { W, H, tiles } = G.L, brick: [number, number][] = [], rock: [number, number][] = [];
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    if (tiles[z * W + x] !== 0) continue;
    let near = false, cave = false;
    for (let k = 0; k < 8; k++) {
      const nx = x + DX8[k], nz = z + DZ8[k];
      if (tileAt(nx, nz) !== 0) { near = true; if (inCave(nz * W + nx)) cave = true; }
    }
    if (near) (cave ? rock : brick).push([x, z]);
  }
  const geo = new THREE.BoxGeometry(T, WALL_H, T); geo.translate(0, WALL_H / 2, 0);
  const c = new THREE.Color();
  // walls carrying a fixture, or framing a door or the up stairs, stay whole
  const keep = (x: number, z: number): boolean => wallFixtures.has(z * W + x) || [0, 1, 2, 3].some(k => { const n = tileAt(x + DX8[k], z + DZ8[k]); return n === 3 || n === 4 || n === 7; });
  const height = brick.map(([x, z]) => (theme.collapse && !keep(x, z) && vr() < theme.collapse ? .35 + vr() * .4 : 1));
  // a theme's other finish (the lair's bookcases) on a share of the masonry
  const alt = theme.alt, isAlt = brick.map(([x, z]) => !!alt && !keep(x, z) && vr() < alt.share);
  const blocks = (pick: boolean): [number, number, number][] => brick.flatMap(([x, z], i): [number, number, number][] => (isAlt[i] === pick ? [[x, z, height[i]]] : []));
  // a rough theme (the dens) dresses cave walls in its own earth too
  const rockSide = theme.rough ? theme.side : MAT.rockSide, rockTop = theme.rough ? theme.top : MAT.rockTop;
  const sets: [[number, number, number][], THREE.Material, THREE.Material, boolean][] = [
    [blocks(false), theme.side, theme.top, false], [blocks(true), alt?.side ?? theme.side, theme.top, false], [rock.map(([x, z]) => [x, z, 1]), rockSide, rockTop, true],
  ];
  for (const [list, side, top, isRock] of sets) {
    if (!list.length) continue;
    const im = new THREE.InstancedMesh(geo, [side, side, top, side, side, side], list.length);
    list.forEach(([x, z, h], i) => {
      // rock is lumpier: wider, taller or lower, a little turned
      if (isRock) _m4.compose(_v3.set(x * T, 0, z * T), _q.setFromEuler(_e.set(0, rr(-.18, .18), 0)), _s3.set(rr(1, 1.16), rr(.8, 1.3), rr(1, 1.16)));
      // brick is level and flush, so courses line up from block to block. Its draw is kept (brick heights used to
      // vary), so everything placed after the walls (monsters) lands where saved levels expect. A rough theme
      // lumps it like rock, from `vr`.
      else if (theme.rough) { R(); _m4.compose(_v3.set(x * T, 0, z * T), _q.setFromEuler(_e.set(0, (vr() - .5) * .36, 0)), _s3.set(1 + vr() * .16, .9 + vr() * .45, 1 + vr() * .16)); }
      else { R(); _m4.compose(_v3.set(x * T, 0, z * T), _q.identity(), _s3.set(1, h, 1)); }
      im.setMatrixAt(i, _m4);
      // brightness drifts smoothly along the walls, with a slight variation per block
      const v = (.8 + .2 * vnoise(x / 4 + 57, z / 4 + 13)) * (1 + (R() - .5) * .06); c.setRGB(v * tint.r * rr(.97, 1.03), v * tint.g, v * tint.b * rr(.97, 1.03)); im.setColorAt(i, c);
    });
    im.castShadow = true; im.receiveShadow = true; G.L.group.add(im); G.L.disposeInst.push(im);
  }
  G.L.disposeGeo.push(geo);
  withRng(vr, () => brick.forEach(([x, z], i) => { if (height[i] < 1) collapsed(x, z, height[i] * WALL_H); }));
  if (G.L.pillars.length) {
    // a rough theme's pillars are columns of lumpy rock, each turned at random (from `vr`)
    const pg = theme.rough
      ? mergeGeometries([[.62, .45], [.52, 1.35], [.48, 2.2], [.42, 2.85]].map(([r, y]) => new THREE.DodecahedronGeometry(r, 0).scale(1, .8, 1).translate(0, y, 0).toNonIndexed()))
      : mergeGeometries([new THREE.BoxGeometry(1.0, .3, 1.0).translate(0, .15, 0).toNonIndexed(), new THREE.CylinderGeometry(.36, .4, 2.5, 8).translate(0, 1.55, 0).toNonIndexed(), new THREE.BoxGeometry(.9, .25, .9).translate(0, 2.88, 0).toNonIndexed()]);
    const pi = new THREE.InstancedMesh(pg, theme.pillar, G.L.pillars.length);
    G.L.pillars.forEach((p, i) => {
      if (theme.rough) _m4.compose(_v3.set(p.x, 0, p.z), _q.setFromEuler(_e.set(0, vr() * TAU, 0)), _s3.set(1, 1, 1));
      else _m4.makeTranslation(p.x, 0, p.z);
      pi.setMatrixAt(i, _m4);
    });
    pi.castShadow = pi.receiveShadow = true; G.L.group.add(pi); G.L.disposeInst.push(pi); G.L.disposeGeo.push(pg);
  }
}

/** Broken stones along the top of a fallen wall block at height `top`, and its rubble spilled onto the floor beside it. */
function collapsed(x: number, z: number, top: number): void {
  const cx = x * T, cz = z * T;
  for (let k = 0; k < ri(3, 5); k++) {
    const s = rr(.35, .7);
    S('cryptStone', gBox(1, 1, 1), cx + rr(-.7, .7), top + rr(-.05, .12), cz + rr(-.7, .7), R() * TAU, rr(-.5, .5), rr(-.5, .5), s, s * rr(.4, .7), s * rr(.6, 1));
  }
  for (let k = 0; k < 4; k++) {
    const t = tileAt(x + DX8[k], z + DZ8[k]);
    if (t !== 1 && t !== 2) continue;
    for (let j = 0; j < ri(4, 8); j++) {
      const r = [.1, .14, .18, .24][ri(0, 3)], out = rr(.05, .75);
      S('cryptStone', gDode(r), cx + DX8[k] * (T / 2 + out) + rr(-.8, .8) * (1 - Math.abs(DX8[k])), r * .5, cz + DZ8[k] * (T / 2 + out) + rr(-.8, .8) * (1 - Math.abs(DZ8[k])), R() * 3, R() * 3, 0, 1, .7, 1);
    }
  }
}
