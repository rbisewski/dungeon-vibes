/**
 * Hero models (SPEC §10.5). All three classes share one rig (legs, torso, cloak, head, sword arm with a weapon
 * anchor, torch arm with `flameAnchor`), so the hero animations work unchanged; the parts under each joint are
 * built with the modelling kit. Each class has its clothes and gear (the Warrior a tabard and nasal helm, the Thief a
 * hood, mask, strap and quiver, the Mage a robe, mantle and pointed hat); the equipped body armour is laid over the
 * clothes (heroArmor.ts), and the legs, torso, arms and cloak are rebuilt when it changes (`dressHero`).
 */
import * as THREE from 'three';
import { PI } from '../../core/math';
import { makeFlames } from '../../render/flames';
import { GEO, glowSprite } from '../../render/geometry';
import { trailMat } from '../../render/materials';
import { scene } from '../../render/renderer';
import type { HeroParts } from '../../game/types';
import type { BodyId, HelmId, ShieldId, WeaponId } from '../../rules/bases';
import type { ClassId } from '../../rules/classes';
import { SHIELDS, WEAPONS } from './heroGear';
import { both, CHEST, DEPTH, DRESS, HELMS, HIPS, NO_DRESS, type Dress, type HelmLook } from './heroArmor';
import { part, Skin, type Kit, type V2, type V3 } from './kit';

/** Class colours: the cloak, trousers, the shirt or robe worn under any armour, hair and skin. */
interface Look { cloak: number; tunic: number; shirt: number; hair: number; skin: number }
const LOOK: Record<ClassId, Look> = {
  warrior: { cloak: 0x7a2a20, tunic: 0x3a3028, shirt: 0x4c5566, hair: 0x6a3a1c, skin: 0xc8906c },
  thief: { cloak: 0x2e3e26, tunic: 0x2a2018, shirt: 0x34402c, hair: 0x2a1c14, skin: 0xb88262 },
  mage: { cloak: 0x2c2c74, tunic: 0x22204a, shirt: 0x3a3488, hair: 0xe0dcd4, skin: 0xc8967a },
};

function legs(k: Kit, cls: ClassId, d: Dress): void {
  // thigh, knee, shin; the hip joint is at the origin
  k.limb('tunic', [0, 0, 0], [0, -.24, .012], .078, .062, { fade: .25 });
  k.limb('tunic', [0, -.24, .012], [0, -.36, 0], .058, .052);
  // boot: shaft, cuff, foot, sole
  k.lathe('leather', [[.06, -.47], [.064, -.42], [.06, -.36], [.066, -.33], [.07, -.32], [0, -.32]], { seg: 10, fade: .4 });
  k.box('leather', [.115, .07, .2], { at: [0, -.465, .045], r: .028, fade: .3 });
  k.box('leatherDark', [.12, .02, .21], { at: [0, -.495, .045], r: .008 });
  k.ring('leatherDark', .066, .012, { at: [0, -.32, 0], rot: [PI / 2, 0, 0], seg: 5 });
  if (cls === 'thief' && !d.shins) for (const y of [-.38, -.34, -.3, -.26]) k.ring('leatherDark', .062, .008, { at: [0, y, 0], rot: [PI / 2 + .25, 0, 0], seg: 4 });
  d.leg?.(k);
}

/** Body, armour, then the belt and class gear pushed out over the armour by `d.s`. */
function torso(k: Kit, cls: ClassId, d: Dress): void {
  const f = d.s, out = (p: V3): V3 => [p[0] * f, p[1], p[2] * f];
  k.lathe('tunic', HIPS, { scale: [1, 1, DEPTH], fade: .3 });
  k.lathe('shirt', CHEST, { scale: [1, 1, DEPTH], fade: .15 });
  k.limb('skin', [0, .48, 0], [0, .62, 0], .058, .05, { caps: false });
  d.torso?.(k);
  // belt and buckle (over a skirt, the belt follows its deeper cross-section)
  const bz = f > 1 ? DEPTH + .07 : DEPTH, br = .188 * f;
  k.lathe('leather', [[br - .01, .045], [br, .07], [br, .1], [br - .01, .125]], { scale: [1, 1, bz], seg: 16 });
  k.box('gold', [.06, .05, .02], { at: [0, .085, br * bz + .004], r: .008 });
  k.box('leatherDark', [.03, .022, .025], { at: [0, .085, br * bz + .007], r: .004 });
  if (cls === 'warrior') {
    // tabard, front and back, with a gold border
    for (const z of [.185, -.19]) {
      const sz = Math.sign(z), tab: V2[] = [[-.085, .02], [.085, .02], [.075, -.28], [0, -.33], [-.075, -.28]];
      k.plate('gold', tab, .012, { at: [0, 0, z * f], rot: [sz * -.1, sz > 0 ? 0 : PI, 0] });
      k.plate('cloak', tab.map(([x, y]) => [x * .82, y * .9 + .002] as const), .016, { at: [0, 0, z * f + sz * .004], rot: [sz * -.1, sz > 0 ? 0 : PI, 0] });
    }
    k.box('gold', [.02, .1, .01], { at: [0, -.1, .2 * f], r: .004, rot: [-.1, 0, 0] });
    k.box('gold', [.07, .02, .01], { at: [0, -.07, .198 * f], r: .004, rot: [-.1, 0, 0] });
  } else if (cls === 'thief') {
    // tunic seams and lacing (under armour, hidden), a strap across the chest, pouches, a dagger, the quiver
    if (f === 1) {
      k.tube('leatherDark', [[0, .1, .17], [0, .26, .175], [0, .4, .16], [0, .5, .1]], .008, { seg: 4 });
      for (let i = 0; i < 4; i++) k.box('leatherDark', [.05, .008, .01], { at: [0, .2 + i * .065, .176], rot: [0, 0, i % 2 ? .5 : -.5] });
    }
    k.tube('leatherDark', [out([.15, .46, .1]), out([.07, .33, .172]), out([-.06, .19, .172]), out([-.16, .07, .14])], .02, { seg: 5 });
    k.ball('gold', out([.02, .29, .18]), .016, { seg: 6 });
    both(s => k.box('leather', [.08, .08, .05], { at: out([s * .15, .02, .12]), r: .015, rot: [0, s * -.6, 0], fade: .3 }));
    k.box('leatherDark', [.035, .16, .025], { at: out([-.19, -.04, .02]), r: .008, rot: [0, 0, .15] });
    k.limb('wood', out([-.2, .05, .02]), out([-.21, .11, .02]), .012, .012);
    k.ball('gold', out([-.21, .125, .02]), .016, { seg: 6 });
    k.limb('leather', out([.03, .1, -.19]), out([-.11, .52, -.23]), .055, .062, { seg: 10, fade: .3 });
    k.ring('leatherDark', .062, .01, { at: out([-.1, .49, -.226]), rot: [PI / 2, 0, .32], seg: 5 });
    for (const [dx, dz] of [[-.02, .01], [.015, -.01], [-.04, -.015], [0, .02]] as const) {
      const base = out([-.11 + dx, .5, -.23 + dz]), tip = out([-.17 + dx, .7, -.24 + dz]);
      k.limb('wood', base, tip, .007, .007, { caps: false, seg: 4 });
      k.plate('bone', [[0, 0], [.025, .02], [.025, .06], [0, .04]], .004, { at: [tip[0] - .005, tip[1] - .065, tip[2]], rot: [0, 0, .3] });
    }
    // collar of the shoulder mantle
    if (!d.shoulders) k.lathe('cloak', [[.06, .56], [.14, .52], [.21, .45], [.235, .4]], { scale: [1, 1, .92], seg: 16, fadeUp: -.1 });
  } else {
    // robe skirt to the floor with a gold hem and front trim (unless a robe is worn; under armour the robe narrows at
    // the top so the armour's hem hangs over it), a sash with hanging ends, a high collar and a mantle
    if (!d.robe) {
      const skirt: V2[] = f > 1
        ? [[.17, .08], [.18, -.02], [.2, -.2], [.27, -.4], [.31, -.49], [0, -.49]]
        : [[.172, .08], [.19, -.02], [.235, -.2], [.285, -.4], [.31, -.49], [0, -.49]];
      k.lathe('shirt', skirt, { scale: [1, 1, .92], seg: 18, fade: .35 });
      k.lathe('gold', [[.302, -.47], [.315, -.47], [.317, -.445], [.305, -.44]], { scale: [1, 1, .92], seg: 18 });
      k.tube('gold', f > 1 ? [[0, -.24, .2], [0, -.34, .24], [0, -.47, .285]] : [[0, .06, .16], [0, -.1, .2], [0, -.3, .25], [0, -.47, .285]], .012, { seg: 4 });
      if (f === 1) k.tube('gold', [[0, .1, .17], [0, .26, .175], [0, .42, .155]], .01, { seg: 4 });
    }
    k.lathe('cloak', [[br - .008, .05], [br + .002, .075], [br + .002, .105], [br - .008, .13]], { scale: [1, 1, bz + .02], seg: 16 });
    k.box('cloak', [.05, .2, .015], { at: out([.06, -.06, .17]), rot: [-.12, 0, .12], r: .006 });
    k.box('cloak', [.045, .16, .015], { at: out([.1, -.04, .16]), rot: [-.1, 0, -.1], r: .006 });
    k.lathe('shirt', [[.07, .5], [.085, .58], [.1, .64], [.095, .645]], { seg: 14, arc: [-2.2, 4.4] });
    if (!d.shoulders) {
      k.lathe('cloak', [[.06, .56], [.14, .53], [.22, .46], [.27, .38], [.275, .33]], { scale: [1, 1, .9], seg: 18 });
      k.lathe('gold', [[.27, .335], [.282, .33], [.28, .315]], { scale: [1, 1, .9], seg: 18 });
    }
    k.box('leather', [.09, .11, .04], { at: out([.17, -.08, .08]), r: .012, rot: [0, -.5, .05], fade: .3 });
  }
}

/** The cloak hangs from the shoulders down the back; folds deepen toward the hem. A cape or cloak worn recolours it. */
function cloakPart(k: Kit, cls: ClassId, d: Dress): void {
  const len = d.cloak?.len ?? (cls === 'warrior' ? .58 : .62), slot = d.cloak?.slot ?? 'cloak', f = d.s;
  const g = new THREE.LatheGeometry([[.2, 0], [.235, -.12], [.27, -.3], [.31, -len]].map(([r, y]) => new THREE.Vector2(r * f, y)), 22, PI * .52, PI * .96);
  g.scale(1, 1, .85);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), r = Math.hypot(x, z), dd = -y / len;
    const rr = r + Math.sin(a * 9) * .022 * dd;
    p.setXYZ(i, Math.sin(a) * rr, y + (Math.abs(Math.sin(a * 9 + 1.3)) - .5) * .02 * dd, Math.cos(a) * rr);
  }
  g.computeVertexNormals();
  k.add(slot, g, { fade: .45 });
  k.ring(slot, .14 * f, .028, { at: [0, .02, 0], rot: [PI / 2, 0, 0], scale: [1, .88, 1], seg: 6 });
  if (d.cloak?.hood) k.ball(slot, [0, .02, -.2 * f], [.13, .1, .075], { seg: 12, fade: .3 });
  both(s => k.ball('gold', [s * .1, .0, .105 * f], .022, { seg: 8 }));
  k.limb('gold', [-.1, 0, .105 * f], [.1, 0, .105 * f], .007, .007, { caps: false, seg: 4 });
}

/**
 * Face, the class's hair and beard, and either the equipped helm or the class's own headgear: the Thief's hood and
 * the Mage's hat (the Warrior has none). Hair shows on a bare head and under an open helm (a crown).
 */
function headPart(k: Kit, cls: ClassId, helm: HelmLook | null): void {
  // face: cheeks, jaw, nose, ears, brows and eyes
  k.ball('skin', [0, -.012, .035], [.1, .118, .1], { seg: 16 });
  k.ball('skin', [0, -.07, .07], [.07, .05, .06], { seg: 12 });
  k.spike('skin', [0, .005, .12], [0, -.03, .155], .02, { seg: 6 });
  both(s => {
    k.ball('skin', [s * .1, -.01, .02], [.018, .03, .02], { seg: 6 });
    k.ball('dark', [s * .038, .012, .126], .014, { seg: 6 });
    k.box('hair', [.045, .012, .014], { at: [s * .04, .042, .125], rot: [0, 0, s * .2], r: .004 });
  });
  const hair = (): void => { k.ball('hair', [0, .035, -.005], [.112, .1, .115], { seg: 14 }); };
  if (cls === 'warrior') {
    // short beard and moustache; cropped hair
    k.ball('hair', [0, -.075, .085], [.078, .062, .05], { seg: 12 });
    k.box('hair', [.08, .016, .02], { at: [0, -.04, .135], r: .007 });
    if (!helm || helm.open) hair();
  } else if (cls === 'thief') {
    // the mask over the lower face; the hood unless a helm is worn
    k.ball('dark', [0, -.055, .116], [.086, .055, .052], { seg: 12 });
    if (helm) { if (helm.open) hair(); }
    else {
      k.ball('cloak', [0, .015, -.02], [.172, .182, .175], { seg: 16, fade: .2 });
      k.ball('dark', [0, -.01, .085], [.115, .13, .06], { seg: 14 });
      k.ring('cloak', .115, .026, { at: [0, -.008, .1], scale: [1, 1.12, 1], seg: 6 });
      k.ball('skin', [0, .0, .102], [.08, .085, .045], { seg: 12 });
      both(s => k.ball('dark', [s * .036, .015, .14], .012, { seg: 6 }));
      k.tube('cloak', [[0, .12, -.1], [0, .06, -.2], [0, -.06, -.26], [0, -.18, -.27]], t => .06 * (1 - t) + .01, { seg: 8 });
    }
  } else {
    // long white beard and moustache, bushy brows; the tall bent hat with a band and buckle unless a helm is worn
    k.tube('hair', [[0, -.06, .1], [0, -.14, .13], [0, -.24, .13], [.01, -.34, .11]], t => .062 * (1 - t) + .008, { seg: 10 });
    both(s => {
      k.tube('hair', [[0, -.035, .14], [s * .04, -.05, .135], [s * .07, -.09, .11]], .015, { seg: 5 });
      k.ball('hair', [s * .105, -.02, -.02], [.04, .07, .07], { seg: 10 });
      k.box('hair', [.05, .02, .02], { at: [s * .04, .045, .126], rot: [0, 0, s * .3], r: .008 });
    });
    if (helm) { if (helm.open) hair(); }
    else {
      k.lathe('cloak', [[0, .09], [.28, .085], [.3, .07], [.28, .06], [0, .07]], { seg: 22, fadeUp: -.15 });
      k.tube('cloak', [[0, .08, -.01], [0, .26, -.03], [0, .42, -.1], [.02, .52, -.2], [.04, .56, -.3]], t => .175 * (1 - t) ** 1.1 + .012, { seg: 14, segs: 20 });
      k.lathe('gold', [[.172, .085], [.176, .1], [.166, .125], [.162, .13]], { seg: 18 });
      k.box('gold', [.05, .05, .015], { at: [0, .105, .17], r: .006 });
      k.ball('gold', [.04, .565, -.3], .022, { seg: 8 });
    }
  }
  helm?.make(k);
}

/**
 * Shoulder, upper arm, elbow, forearm (bracer or robe sleeve, unless the armour covers it), hand (unless gauntleted)
 * and the armour's arm pieces; the shoulder joint is at the origin.
 */
function armPart(k: Kit, cls: ClassId, d: Dress): void {
  k.ball('shirt', [0, -.01, 0], .07, { seg: 12 });
  k.limb('tunic', [0, -.02, 0], [0, -.15, .005], .056, .05);
  k.ball('tunic', [0, -.155, .005], .05, { seg: 10 });
  if (!d.sleeves) {
    if (cls === 'mage') {
      k.lathe('shirt', [[.05, -.15], [.07, -.22], [.095, -.29], [.1, -.3], [.06, -.3]], { seg: 14, fade: .2 });
      k.lathe('gold', [[.096, -.29], [.104, -.298], [.1, -.305]], { seg: 14 });
    } else {
      k.limb('leather', [0, -.16, .005], [0, -.28, 0], .052, .046, { seg: 10 });
      for (const y of [-.19, -.235]) k.ring('leatherDark', .052, .008, { at: [0, y, 0], rot: [PI / 2, 0, 0], seg: 4 });
    }
  }
  if (!d.hands) {
    if (cls === 'mage') {
      k.ball('skin', [0, -.325, .005], [.042, .048, .04], { seg: 10 });
      k.limb('skin', [.03, -.31, .028], [.033, -.34, .05], .014, .012, { seg: 6 });
    } else {
      k.box('leatherDark', [.075, .07, .08], { at: [0, -.32, .005], r: .025 });
      k.limb('leatherDark', [.032, -.31, .03], [.035, -.34, .055], .016, .014, { seg: 6 });
    }
  }
  d.arm?.(k);
}

function torchPart(k: Kit): void {
  k.limb('wood', [0, -.08, 0], [0, .38, 0], .026, .03, { seg: 7, fade: .2 });
  k.lathe('dark', [[.03, .32], [.052, .35], [.055, .41], [.042, .45], [0, .45]], { seg: 10 });
  for (const y of [.35, .395]) k.ring('leatherDark', .054, .009, { at: [0, y, 0], rot: [PI / 2, 0, 0], seg: 4 });
}

export function buildHero(cls: ClassId): HeroParts {
  const look = LOOK[cls];
  const M = new Skin({
    cloak: { color: look.cloak, rough: .95, side: THREE.DoubleSide },
    tunic: { color: look.tunic, rough: 1 },
    shirt: { color: look.shirt, rough: .95 },
    leather: { color: 0x5a3a22, rough: .78 },
    leatherDark: { color: 0x2e1e14, rough: .85 },
    skin: { color: look.skin, rough: .7 },
    hair: { color: look.hair, rough: .9 },
    steel: { color: 0xc8ccd4, rough: .28, metal: .85 },
    steelDark: { color: 0x7a808c, rough: .38, metal: .85 },
    gold: { color: 0xe0a840, rough: .32, metal: .9 },
    wood: { color: 0x5e3e24, rough: .88 },
    bone: { color: 0xd8d0bc, rough: .7 },
    gem: { color: 0x8ab8ff, rough: .1, metal: .2, emissive: 0x2a4ab0, envI: 1.2 },
    dark: { color: 0x0c0908, rough: 1, rim: false },
    woodDark: { color: 0x2e1c10, rough: .85 },
    // body armour (heroArmor.ts); colours follow the inventory icons
    linen: { color: 0xc4b08d, rough: .95 },
    linenDark: { color: 0x756048, rough: 1 },
    rag: { color: 0x775034, rough: 1 },
    capeCloth: { color: 0x347e3c, rough: .95, side: THREE.DoubleSide },
    cloakCloth: { color: 0x656a7a, rough: .95, side: THREE.DoubleSide },
    purple: { color: 0x6a3aa0, rough: .9 },
    red: { color: 0xa02a28, rough: .9 },
    iron: { color: 0x6a7284, rough: .42, metal: .85 },
    mail: { color: 0xa4acb8, rough: .55, metal: .5 },
    tan: { color: 0x9a6638, rough: .75 },
    bronze: { color: 0xb47a32, rough: .35, metal: .85 },
    ruby: { color: 0xd02030, rough: .1, metal: .2, emissive: 0x500008, envI: 1.2 },
  });
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const legs_: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(.1 * s, .5, 0); body.add(hip);
    legs_.push(hip);
  }
  const torsoG = new THREE.Group(); torsoG.position.y = .5; body.add(torsoG);
  const cloak = new THREE.Group(); cloak.position.set(0, .5, 0); torsoG.add(cloak);
  const head = new THREE.Group(); head.position.y = .64; torsoG.add(head);
  // weapon arm (right, -x)
  const shR = new THREE.Group(); shR.position.set(-.24, .42, 0); torsoG.add(shR);
  const armR = new THREE.Group(); shR.add(armR);
  const sword = new THREE.Group(); sword.position.y = -.32; armR.add(sword);
  sword.rotation.x = PI / 2;
  // torch arm (left, +x): the same arm, mirrored
  const shL = new THREE.Group(); shL.position.set(.24, .42, 0); torsoG.add(shL);
  const armL = new THREE.Group(); shL.add(armL);
  const armLMesh = new THREE.Group(); armLMesh.scale.x = -1; armL.add(armLMesh);
  const torch = new THREE.Group(); torch.position.y = -.32; armL.add(torch);
  part(torch, 'hero:torch', torchPart, M);
  const flameAnchor = new THREE.Object3D(); flameAnchor.position.y = .44; torch.add(flameAnchor);
  const flame = makeFlames([{ x: 0, y: 0, z: 0, s: 1.15, seed: .37 }]); flameAnchor.add(flame);
  armL.rotation.x = -2.3; torch.rotation.x = 2.3;
  // The shield is carried upright on the torch arm's side, facing forward and out, while the hand holds the torch high
  // (the torch is the hero's light). The arm is raised 2.3 rad, so the mount turns back by that to stay upright and
  // sways with the arm.
  const shieldMount = new THREE.Group(); armL.add(shieldMount);
  const X = new THREE.Vector3(1, 0, 0);
  shieldMount.position.set(.07, -.16, .22).applyAxisAngle(X, 2.3);
  shieldMount.quaternion.setFromAxisAngle(X, 2.3).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), .5));
  const trail = new THREE.Mesh(GEO.trail, trailMat); trail.rotation.x = -PI / 2; trail.position.set(-.1, .95, 0); trail.frustumCulled = false; root.add(trail);
  scene.add(root);
  const p: HeroParts = { root, body, legs: legs_, torso: torsoG, cloak, head, shR, armR, sword, shL, armL, armLMesh, shieldMount, torch, flameAnchor, trail, skin: M, flashMats: M.mats };
  dressHero(p, cls, null);
  setHelm(p, cls, null);
  return p;
}

/**
 * Puts on body armour `id` (null: none): the legs, torso, cloak and both arms are swapped for the parts built for this
 * class and armour (cached, so changing back and forth costs nothing after the first time).
 */
export function dressHero(p: HeroParts, cls: ClassId, id: BodyId | null): void {
  const d = id ? DRESS[id] : NO_DRESS, tag = id ?? 'none';
  const set = (g: THREE.Object3D, key: string, make: (k: Kit) => void): void => {
    for (const c of [...g.children]) if (c instanceof THREE.Mesh) g.remove(c);
    part(g, `hero:${cls}:${key}:${tag}`, make, p.skin);
  };
  for (const leg of p.legs) set(leg, 'leg', k => legs(k, cls, d));
  set(p.torso, 'torso', k => torso(k, cls, d));
  set(p.cloak, 'cloak', k => cloakPart(k, cls, d));
  set(p.armR, 'arm', k => armPart(k, cls, d));
  set(p.armLMesh, 'arm', k => armPart(k, cls, d));
}

/** Replaces the mesh in the weapon anchor (null: empty-handed). The anchor points forward along +y. */
export function setHeldWeapon(p: HeroParts, id: WeaponId | null): void {
  const a = p.sword;
  for (const c of [...a.children]) { a.remove(c); if (c instanceof THREE.Sprite) c.material.dispose(); }
  if (!id) return;
  const w = WEAPONS[id];
  part(a, `hw:${id}`, w.make, p.skin);
  if (w.glow) glowSprite(w.glow.color, w.glow.size, a, ...w.glow.at);
}

/** Replaces the shield strapped to the torch arm's forearm (null: none). */
export function setShield(p: HeroParts, id: ShieldId | null): void {
  const a = p.shieldMount;
  for (const c of [...a.children]) a.remove(c);
  if (id) part(a, `hs:${id}`, SHIELDS[id], p.skin);
}

/** Puts on helm `id` (null: none, the class headgear); the head is rebuilt for this class and helm (cached). */
export function setHelm(p: HeroParts, cls: ClassId, id: HelmId | null): void {
  for (const c of [...p.head.children]) if (c instanceof THREE.Mesh) p.head.remove(c);
  part(p.head, `hero:${cls}:head:${id ?? 'none'}`, k => headPart(k, cls, id ? HELMS[id] : null), p.skin);
}
