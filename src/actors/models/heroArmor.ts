/**
 * Armour on the hero (SPEC §10.5). Each body-armour base has a dress, the pieces laid over the hero's clothes on the
 * torso, arms and legs, and what it does to the cloak on the back. The hero model (heroModel.ts) builds the clothes
 * and class gear around it: belt, tabard, strap, quiver and the Mage's robe sit `s` times further out, over the
 * armour. Pieces are in the frame of the joint they hang from (torso: the waist; arm: the shoulder, hanging along -y;
 * leg: the hip). Each helm base has a look in the head's frame, worn instead of the Thief's hood or the Mage's hat.
 */
import type { BodyId, HelmId } from '../../rules/bases';
import { PI } from '../../core/math';
import type { Kit, V2, V3 } from './kit';

/** The torso's cross-section is an ellipse: this much as deep as it is wide. */
export const DEPTH = .8;
/** Torso profile ([radius, height] from the waist), shared by the body and the garments laid over it. */
export const CHEST: V2[] = [[.17, .06], [.178, .16], [.2, .28], [.206, .36], [.19, .43], [.14, .49], [.08, .525], [.055, .55], [0, .55]];
export const HIPS: V2[] = [[0, -.14], [.15, -.14], [.186, -.07], [.19, 0], [.172, .08]];

/** Mirrors a builder across x (left/right). */
export const both = (f: (s: number) => void): void => { f(-1); f(1); };

export interface Dress {
  /** How far out the armour reaches (1: not at all); the belt and class gear are pushed out this much. */
  s: number;
  torso?(k: Kit): void;
  /** Upper arm, forearm and hand pieces. */
  arm?(k: Kit): void;
  leg?(k: Kit): void;
  /** Covers the forearm: the class sleeve or bracer is left off. */
  sleeves?: boolean;
  /** Covers the hand (gauntlets): the class glove is left off. */
  hands?: boolean;
  /** Covers the shoulders: the Thief's and Mage's shoulder mantles are left off. */
  shoulders?: boolean;
  /** Covers the shins: the Thief's leg wraps are left off. */
  shins?: boolean;
  /** A robe to the floor: the Mage's own robe skirt is left off. */
  robe?: boolean;
  /** The cloak on the back takes this cloth, length and a hood. */
  cloak?: { slot: string; len: number; hood?: boolean };
}

/** The chest's radius at height y (the CHEST profile, interpolated). */
function chestR(y: number): number {
  for (let i = 1; i < CHEST.length; i++) {
    const [r0, y0] = CHEST[i - 1], [r1, y1] = CHEST[i];
    if (y <= y1) return y1 > y0 ? r0 + (r1 - r0) * Math.max(0, (y - y0) / (y1 - y0)) : r1;
  }
  return 0;
}

/** A point on a garment s times the chest, at height y and angle a around the body (0: front). */
const onChest = (y: number, a: number, s: number, lift = 0): V3 => {
  const r = chestR(y) * s + lift;
  return [Math.sin(a) * r, y, Math.cos(a) * r * DEPTH];
};

/** The chest and hips covered by a garment s times the body. */
function shell(k: Kit, slot: string, s: number, hips = true): void {
  k.lathe(slot, CHEST.map(([r, y]) => [r * s, y] as const), { scale: [1, 1, DEPTH], fade: .15 });
  if (hips) k.lathe(slot, HIPS.map(([r, y]) => [r * s, y] as const), { scale: [1, 1, DEPTH], fade: .3 });
}

/** A skirt from the waist down to `bottom`, widening by `flare`; the radius at height y is returned by `skirtR`. */
const skirtR = (s: number, bottom: number, flare: number, y: number): number => .19 * s + flare * Math.min(1, Math.max(0, y / bottom));
function skirt(k: Kit, slot: string, s: number, bottom: number, flare: number): void {
  k.lathe(slot, [[.188 * s, .09], [.19 * s, 0], [skirtR(s, bottom, flare, bottom / 2), bottom / 2], [skirtR(s, bottom, flare, bottom), bottom]], { scale: [1, 1, DEPTH + .06], seg: 18, fade: .3 });
}

/** Flaps or strips hung around the hips. */
function flaps(k: Kit, slot: string, n: number, w: number, len: number, r: number, o: { y?: number; skip?: (i: number) => boolean } = {}): void {
  for (let i = 0; i < n; i++) {
    if (o.skip?.(i)) continue;
    const a = (i + .5) / n * PI * 2;
    k.plate(slot, [[-w / 2, 0], [w / 2, 0], [w * .45, -len], [-w * .45, -len]], .012, { at: [Math.sin(a) * r, o.y ?? .03, Math.cos(a) * r * (DEPTH + .06)], rot: [0, a, 0], bevel: .003 });
  }
}

/** A band around the chest at height y. */
const band = (k: Kit, slot: string, y: number, s: number, r: number, lift = .002): void => {
  k.ring(slot, chestR(y) * s + lift, r, { at: [0, y, 0], rot: [PI / 2, 0, 0], scale: [1, DEPTH, 1], seg: 4 });
};

/** Rows of small pieces over the front (and fewer over the back) of a garment s times the chest. */
function rows(y0: number, y1: number, dy: number, front: number, back: number, f: (y: number, a: number, row: number) => void): void {
  let row = 0;
  for (let y = y0; y <= y1 + 1e-6; y += dy, row++) {
    const off = row % 2 ? .5 : 0;
    for (let i = 0; i < front; i++) f(y, (i + off - (front - 1) / 2) * (2.4 / front), row);
    for (let i = 0; i < back; i++) f(y, PI + (i + off - (back - 1) / 2) * (2 / back), row);
  }
}

/* ---------- arm and leg pieces ---------- */

const upperSleeve = (k: Kit, slot: string, r = .064): void => { k.limb(slot, [0, -.02, 0], [0, -.15, .005], r, r - .006, { caps: false }); };
const foreSleeve = (k: Kit, slot: string, r = .06): void => { k.limb(slot, [0, -.15, .005], [0, -.28, 0], r, r - .006); };
function gauntlet(k: Kit, slot: string): void {
  k.box(slot, [.088, .078, .088], { at: [0, -.325, .005], r: .025 });
  k.box(slot, [.078, .032, .042], { at: [0, -.35, .045], r: .012, tint: .85 });
  k.limb(slot, [.032, -.31, .03], [.035, -.34, .055], .017, .015, { seg: 6 });
}

/* ---------- plate ---------- */

interface PlateLook { metal: string; trim: string; under: string; pauldron: number; lames: number; fluted?: boolean; gem?: boolean; spikes?: boolean }

function plateTorso(k: Kit, p: PlateLook): void {
  shell(k, p.under, 1.03);
  skirt(k, p.under, 1.04, -.17, .02);
  // breastplate with a centre ridge and a trimmed lower edge, back plate, gorget
  k.lathe(p.metal, [[.184, .12], [.192, .2], [.214, .3], [.216, .37], [.198, .44], [.15, .49], [.1, .515]], { scale: [1, 1, DEPTH + .03] });
  k.tube(p.metal, [[0, .14, .18], [0, .26, .185], [0, .38, .18], [0, .47, .135]], .01, { seg: 5 });
  k.ring(p.trim, .19, .011, { at: [0, .125, 0], rot: [PI / 2, 0, 0], scale: [1, DEPTH + .04, 1], seg: 5 });
  if (p.fluted) for (const a of [-.9, -.6, -.3, .3, .6, .9]) k.tube(p.metal, [onChest(.16, a, 1.08), onChest(.28, a, 1.08), onChest(.4, a * .8, 1.06)], .007, { seg: 4, tint: .9 });
  if (p.gem) { k.ball(p.trim, onChest(.3, 0, 1.1, .002), [.032, .04, .016], { seg: 10 }); k.ball('ruby', onChest(.3, 0, 1.1, .012), [.02, .026, .012], { seg: 8 }); }
  // fauld lames over the mail skirt
  for (let i = 0; i < p.lames; i++) {
    const y = .1 - i * (.2 / p.lames), r = .198 + i * .012;
    k.lathe(i === p.lames - 1 ? p.trim : p.metal, [[r - .008, y], [r + .006, y - .2 / p.lames - .012]], { scale: [1, 1, DEPTH + .08], fade: .2 });
  }
  k.lathe(p.metal, [[.11, .49], [.095, .55], [.08, .58], [.07, .585]], { seg: 12 });
  k.ring(p.trim, .072, .008, { at: [0, .584, 0], rot: [PI / 2, 0, 0], seg: 4 });
  // pauldrons: three layered plates and a trim rivet
  const z = p.pauldron;
  both(s => {
    const x = s * (.22 + (z - 1) * .05);
    k.ball(p.metal, [x, .45, 0], [.115 * z, .085 * z, .105 * z], { seg: 14 });
    k.ball(p.metal, [x + s * .02, .385, 0], [.105 * z, .06 * z, .1 * z], { seg: 14, tint: .9 });
    k.ball(p.metal, [x + s * .03, .335, 0], [.095 * z, .05 * z, .09 * z], { seg: 12, tint: .82 });
    k.ring(p.trim, .1 * z, .008, { at: [x + s * .03, .33, 0], rot: [PI / 2, 0, 0], scale: [1, .9, 1], seg: 4 });
    k.ball(p.trim, [x + s * .025, .5 + (z - 1) * .03, .05], .014, { seg: 6 });
    if (p.spikes) k.plate(p.metal, [[-.07, 0], [.07, 0], [0, .07]], .012, { at: [x, .48 + (z - 1) * .05, 0], rot: [0, PI / 2, 0], bevel: .003 });
  });
}

function plateArm(k: Kit, p: PlateLook): void {
  upperSleeve(k, p.under, .062);
  k.limb(p.metal, [0, -.05, 0], [0, -.15, .005], .064, .058, { caps: false });
  k.ball(p.metal, [0, -.155, -.01], [.06, .058, .052], { seg: 10 });
  k.limb(p.metal, [0, -.16, .005], [0, -.29, 0], .06, .054, { seg: 10 });
  k.ring(p.trim, .058, .007, { at: [0, -.28, 0], rot: [PI / 2, 0, 0], seg: 4 });
  gauntlet(k, p.metal);
}

function plateLeg(k: Kit, p: PlateLook): void {
  k.lathe(p.metal, [[.082, -.21], [.09, -.12], [.088, -.03]], { seg: 10, arc: [-1.3, 2.6] });
  k.ball(p.metal, [0, -.245, .03], [.062, .058, .048], { seg: 10 });
  k.spike(p.metal, [0, -.25, .065], [0, -.25, .1], .025, { seg: 6 });
  k.lathe(p.metal, [[.066, -.44], [.072, -.36], [.07, -.28], [.062, -.27]], { seg: 10, scale: [1, 1, 1.05] });
  k.ring(p.trim, .07, .007, { at: [0, -.285, 0], rot: [PI / 2, 0, 0], seg: 4 });
  k.box(p.metal, [.124, .05, .16], { at: [0, -.45, .07], r: .02 });
  if (p.spikes) k.spike(p.metal, [0, -.45, .15], [0, -.46, .2], .02, { seg: 5 });
}

const plate = (p: PlateLook): Dress => ({
  s: 1.12, sleeves: true, hands: true, shoulders: true, shins: true,
  torso: k => plateTorso(k, p), arm: k => plateArm(k, p), leg: k => plateLeg(k, p),
});

/* ---------- every body armour ---------- */

export const DRESS: Record<BodyId, Dress> = {
  rags: {
    s: 1.04,
    torso(k) {
      shell(k, 'rag', 1.04);
      skirt(k, 'rag', 1.04, -.12, .015);
      // torn hem, a patch, a rope belt with a hanging end
      for (let i = 0; i < 11; i++) {
        const a = i / 11 * PI * 2, r = skirtR(1.04, -.12, .015, -.12);
        k.plate('rag', [[-.03, 0], [.03, 0], [.004, -.05 - (i * 7 % 3) * .02]], .008, { at: [Math.sin(a) * r, -.115, Math.cos(a) * r * (DEPTH + .06)], rot: [0, a, 0], bevel: 0 });
      }
      k.box('linen', [.06, .065, .012], { at: onChest(.3, .4, 1.04, .006), rot: [0, .4, .2], r: .004 });
      k.ring('linen', .2, .011, { at: [0, .085, 0], rot: [PI / 2, 0, 0], scale: [1, DEPTH + .06, 1], seg: 4 });
      k.ball('linen', [.07, .08, .155], .018, { seg: 6 });
      k.limb('linen', [.07, .07, .158], [.08, -.06, .17], .008, .006, { seg: 4 });
    },
    arm(k) { k.lathe('rag', [[.066, 0], [.068, -.08], [.072, -.11]], { seg: 10 }); },
  },
  cape: {
    s: 1,
    shoulders: true,
    torso(k) {
      k.lathe('capeCloth', [[.06, .57], [.15, .53], [.235, .45], [.27, .37], [.275, .32]], { scale: [1, 1, .92], seg: 18, fadeUp: -.1 });
      k.ring('capeCloth', .085, .024, { at: [0, .555, 0], rot: [PI / 2, 0, 0], scale: [1, .9, 1], seg: 5 });
      k.tube('gold', [[-.06, .52, .095], [0, .49, .115], [.06, .52, .095]], .005, { seg: 3 });
      k.ball('gold', [0, .49, .12], .022, { seg: 8 });
    },
    cloak: { slot: 'capeCloth', len: .66 },
  },
  cloak: {
    s: 1,
    shoulders: true,
    torso(k) {
      k.lathe('cloakCloth', [[.06, .57], [.14, .535], [.22, .47], [.25, .41]], { scale: [1, 1, .92], seg: 18, fadeUp: -.1 });
      k.ball('bronze', [0, .5, .12], [.028, .028, .014], { seg: 8 });
    },
    cloak: { slot: 'cloakCloth', len: .74, hood: true },
  },
  robe: {
    s: 1.03,
    sleeves: true,
    robe: true,
    torso(k) {
      shell(k, 'purple', 1.03);
      k.lathe('purple', [[.18, .08], [.196, -.02], [.24, -.2], [.29, -.4], [.315, -.49], [0, -.49]], { scale: [1, 1, .92], seg: 18, fade: .35 });
      k.lathe('gold', [[.307, -.47], [.32, -.47], [.322, -.445], [.31, -.44]], { scale: [1, 1, .92], seg: 18 });
      k.tube('gold', [[0, .06, .165], [0, -.1, .205], [0, -.3, .255], [0, -.47, .29]], .012, { seg: 4 });
      both(s => k.tube('gold', [[s * .1, .5, .1], [s * .04, .42, .16], [0, .36, .17]], .009, { seg: 4 }));
      k.lathe('red', [[.188, .05], [.198, .075], [.198, .105], [.188, .13]], { scale: [1, 1, DEPTH + .02], seg: 16 });
      k.box('red', [.045, .2, .015], { at: [-.07, -.06, .18], rot: [-.12, 0, -.1], r: .006 });
      k.box('red', [.04, .15, .015], { at: [-.11, -.04, .17], rot: [-.1, 0, .12], r: .006 });
    },
    arm(k) {
      upperSleeve(k, 'purple', .062);
      k.lathe('purple', [[.055, -.15], [.075, -.22], [.1, -.29], [.105, -.3], [.06, -.3]], { seg: 14, fade: .2 });
      k.lathe('gold', [[.1, -.29], [.108, -.298], [.104, -.305]], { seg: 14 });
    },
  },
  quilted_armor: {
    s: 1.09,
    sleeves: true,
    torso(k) {
      shell(k, 'linen', 1.09);
      skirt(k, 'linen', 1.09, -.2, .02);
      for (const y of [.14, .22, .3, .38]) band(k, 'linenDark', y, 1.09, .006);
      for (const y of [-.06, -.14]) k.ring('linenDark', skirtR(1.09, -.2, .02, y) + .002, .006, { at: [0, y, 0], rot: [PI / 2, 0, 0], scale: [1, DEPTH + .06, 1], seg: 4 });
      k.tube('linenDark', [onChest(.12, 0, 1.09, .003), onChest(.3, 0, 1.09, .003), onChest(.44, 0, 1.09, .003)], .006, { seg: 4 });
      k.ring('rag', .1, .02, { at: [0, .5, 0], rot: [PI / 2, 0, 0], seg: 5 });
      for (const y of [.18, .28, .38]) k.ball('leatherDark', onChest(y, .1, 1.09, .006), .014, { seg: 6 });
    },
    arm(k) {
      upperSleeve(k, 'linen', .07);
      foreSleeve(k, 'linen', .066);
      for (const y of [-.08, -.2]) k.ring('linenDark', .068, .005, { at: [0, y, 0], rot: [PI / 2, 0, 0], seg: 4 });
    },
  },
  leather_armor: {
    s: 1.06,
    sleeves: true,
    torso(k) {
      shell(k, 'tan', 1.06);
      flaps(k, 'tan', 8, .1, .15, .205, { skip: i => i === 0 || i === 7 });
      // laced front, seams down the sides
      for (let i = 0; i < 4; i++) {
        const p = onChest(.2 + i * .06, 0, 1.06, .006);
        k.box('linen', [.05, .008, .008], { at: p, rot: [0, 0, .55] });
        k.box('linen', [.05, .008, .008], { at: p, rot: [0, 0, -.55] });
      }
      both(s => k.tube('leatherDark', [onChest(.1, s * 1.5, 1.06, .002), onChest(.3, s * 1.5, 1.06, .002), onChest(.42, s * 1.3, 1.06, .002)], .006, { seg: 3 }));
    },
    arm(k) { upperSleeve(k, 'tan', .064); foreSleeve(k, 'tan', .06); },
  },
  hard_leather_armor: {
    s: 1.07,
    sleeves: true,
    shoulders: true,
    torso(k) {
      shell(k, 'leatherDark', 1.07);
      for (const y of [.2, .27, .34]) band(k, 'tan', y, 1.07, .009);
      flaps(k, 'leatherDark', 12, .05, .17, .205);
      both(s => {
        k.ball('tan', [s * .22, .45, 0], [.1, .07, .095], { seg: 12 });
        k.ball('tan', [s * .24, .39, 0], [.09, .05, .085], { seg: 12, tint: .88 });
        k.ball('bronze', [s * .23, .5, .04], .012, { seg: 5 });
      });
    },
    arm(k) {
      upperSleeve(k, 'leatherDark', .064);
      foreSleeve(k, 'leatherDark', .06);
      k.limb('tan', [0, -.2, .005], [0, -.28, 0], .062, .058, { caps: false });
    },
  },
  studded_leather_armor: {
    s: 1.07,
    sleeves: true,
    torso(k) {
      shell(k, 'leatherDark', 1.07);
      flaps(k, 'leatherDark', 8, .1, .15, .205, { skip: i => i === 0 || i === 7 });
      rows(.14, .42, .056, 7, 5, (y, a) => k.ball('steel', onChest(y, a, 1.07, .004), .011, { seg: 5 }));
      for (let i = 1; i < 7; i++) { const a = (i + .5) / 8 * PI * 2; k.ball('steel', [Math.sin(a) * .21, -.06, Math.cos(a) * .21 * (DEPTH + .06)], .011, { seg: 5 }); }
      k.ring('leather', .1, .018, { at: [0, .5, 0], rot: [PI / 2, 0, 0], seg: 5 });
    },
    arm(k) {
      upperSleeve(k, 'leatherDark', .064);
      foreSleeve(k, 'leatherDark', .06);
      for (const [y, a] of [[-.07, 0], [-.1, 2], [-.2, 1], [-.23, 3]] as const) k.ball('steel', [Math.sin(a) * .062, y, Math.cos(a) * .062], .01, { seg: 5 });
    },
  },
  ring_mail: {
    s: 1.07,
    sleeves: true,
    torso(k) {
      shell(k, 'leather', 1.07);
      skirt(k, 'leather', 1.07, -.15, .015);
      rows(.12, .42, .06, 7, 5, (y, a) => k.ring('steel', .015, .005, { at: onChest(y, a, 1.07, .004), rot: [0, a, 0], seg: 3 }));
      k.ring('iron', .1, .02, { at: [0, .5, 0], rot: [PI / 2, 0, 0], seg: 5 });
    },
    arm(k) {
      upperSleeve(k, 'leather', .064);
      foreSleeve(k, 'leather', .06);
      for (const y of [-.06, -.12]) k.ring('iron', .066, .005, { at: [0, y, 0], rot: [PI / 2, 0, 0], seg: 3 });
    },
  },
  chain_mail: {
    s: 1.06,
    sleeves: true,
    torso(k) {
      shell(k, 'mail', 1.06);
      skirt(k, 'mail', 1.06, -.22, .025);
      for (let y = .12; y < .44; y += .04) band(k, 'iron', y, 1.06, .004, .001);
      for (let y = -.04; y > -.22; y -= .045) k.ring('iron', skirtR(1.06, -.22, .025, y) + .001, .004, { at: [0, y, 0], rot: [PI / 2, 0, 0], scale: [1, DEPTH + .06, 1], seg: 3 });
      k.ring('leather', .1, .018, { at: [0, .5, 0], rot: [PI / 2, 0, 0], seg: 5 });
    },
    arm(k) {
      upperSleeve(k, 'mail', .064);
      foreSleeve(k, 'mail', .06);
      for (const y of [-.06, -.12, -.2]) k.ring('iron', y < -.15 ? .058 : .063, .004, { at: [0, y, 0], rot: [PI / 2, 0, 0], seg: 3 });
    },
  },
  scale_mail: {
    s: 1.09,
    sleeves: true,
    shoulders: true,
    torso(k) {
      shell(k, 'iron', 1.06);
      skirt(k, 'iron', 1.06, -.18, .02);
      const scale: V2[] = [[-.022, 0], [.022, 0], [.02, -.036], [0, -.05], [-.02, -.036]];
      rows(.14, .46, .055, 9, 6, (y, a) => k.plate('steel', scale, .008, { at: onChest(y, a, 1.06, .005), rot: [0, a, 0], bevel: 0 }));
      for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2, r = skirtR(1.06, -.18, .02, -.05) + .004; k.plate('steel', scale, .008, { at: [Math.sin(a) * r, -.02, Math.cos(a) * r * (DEPTH + .06)], rot: [0, a, 0], bevel: 0 }); }
      both(s => { k.ball('steel', [s * .22, .45, 0], [.1, .075, .095], { seg: 12 }); k.ball('steel', [s * .24, .39, 0], [.09, .05, .085], { seg: 12, tint: .85 }); });
      k.ring('leatherDark', .1, .02, { at: [0, .5, 0], rot: [PI / 2, 0, 0], seg: 5 });
    },
    arm(k) {
      upperSleeve(k, 'iron', .064);
      foreSleeve(k, 'iron', .06);
      for (const y of [-.06, -.11, -.2, -.25]) k.ring('steel', .066, .006, { at: [0, y, 0], rot: [PI / 2, 0, 0], seg: 3 });
    },
  },
  breast_plate: {
    s: 1.1,
    torso(k) {
      shell(k, 'leather', 1.02);
      skirt(k, 'leather', 1.03, -.16, .015);
      k.lathe('steel', [[.184, .12], [.192, .2], [.214, .3], [.216, .37], [.198, .44], [.15, .49], [.1, .515]], { scale: [1, 1, DEPTH + .03] });
      k.tube('steel', [[0, .14, .18], [0, .26, .185], [0, .38, .18], [0, .47, .135]], .01, { seg: 5 });
      // shoulder straps with buckles
      both(s => {
        k.box('leatherDark', [.045, .03, .2], { at: [s * .13, .505, 0], r: .008 });
        k.box('bronze', [.024, .02, .012], { at: [s * .13, .48, .135], r: .004 });
      });
    },
    arm(k) { upperSleeve(k, 'linen', .062); },
  },
  splint_mail: {
    s: 1.09,
    sleeves: true,
    shoulders: true,
    shins: true,
    torso(k) {
      shell(k, 'leatherDark', 1.06);
      skirt(k, 'leatherDark', 1.06, -.18, .02);
      for (let i = 0; i < 16; i++) {
        const a = (i + .5) / 16 * PI * 2;
        k.box('steel', [.024, .26, .012], { at: onChest(.28, a, 1.06, .007), rot: [0, a, 0] });
        const r = skirtR(1.06, -.18, .02, -.08) + .007;
        k.box('steel', [.024, .14, .012], { at: [Math.sin(a) * r, -.08, Math.cos(a) * r * (DEPTH + .06)], rot: [0, a, 0] });
      }
      k.ring('iron', .1, .02, { at: [0, .5, 0], rot: [PI / 2, 0, 0], seg: 5 });
      both(s => k.ball('iron', [s * .22, .44, 0], [.1, .07, .095], { seg: 12 }));
    },
    arm(k) {
      upperSleeve(k, 'leatherDark', .064);
      foreSleeve(k, 'leatherDark', .06);
      for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; k.box('steel', [.022, .11, .01], { at: [Math.sin(a) * .062, -.22, Math.cos(a) * .062], rot: [0, a, 0] }); }
    },
    leg(k) {
      for (let i = 0; i < 5; i++) { const a = (i - 2) * .45; k.box('steel', [.022, .1, .01], { at: [Math.sin(a) * .072, -.33, Math.cos(a) * .072], rot: [0, a, 0] }); }
      k.ball('iron', [0, -.245, .03], [.062, .058, .048], { seg: 10 });
    },
  },
  plate_mail: plate({ metal: 'steel', trim: 'iron', under: 'mail', pauldron: 1, lames: 4 }),
  field_plate: plate({ metal: 'iron', trim: 'bronze', under: 'leatherDark', pauldron: 1.1, lames: 5 }),
  gothic_plate: plate({ metal: 'steel', trim: 'gold', under: 'mail', pauldron: 1.1, lames: 5, fluted: true, spikes: true }),
  full_plate_mail: plate({ metal: 'steel', trim: 'gold', under: 'mail', pauldron: 1.25, lames: 4, gem: true }),
};

/** No body armour: just the hero's clothes. */
export const NO_DRESS: Dress = { s: 1 };

/* ---------- helms: in the head's frame, the face toward +z ---------- */

export interface HelmLook {
  make(k: Kit): void;
  /** Open on top (a crown): the hero's hair shows. */
  open?: boolean;
}

/** A band of rivets (or pearls) around a helm at height y. */
function studs(k: Kit, slot: string, n: number, r: number, y: number, size = .007): void {
  for (let i = 0; i < n; i++) { const a = i / n * PI * 2; k.ball(slot, [Math.sin(a) * r, y, .01 + Math.cos(a) * r], size, { seg: 4 }); }
}
const rim = (k: Kit, slot: string, r: number, y: number, t = .013): void => { k.ring(slot, r, t, { at: [0, y, .01], rot: [PI / 2, 0, 0], seg: 4 }); };
/** A raised crest from the back of the helm over the top to the brow. */
const crest = (k: Kit, slot: string, top: number): void => { k.tube(slot, [[0, top - .04, -.1], [0, top + .008, .01], [0, top - .03, .1], [0, top - .1, .155]], .011, { seg: 4 }); };

/** The domed skull of a helm, from its lower edge at y0 to the crown. */
const dome = (k: Kit, slot: string, r: number, y0: number): void => {
  k.lathe(slot, [[r, y0], [r - .002, .04], [r * .88, .1], [r * .6, .148], [r * .27, .17], [0, .175]], { seg: 18, at: [0, 0, .01] });
};

export const HELMS: Record<HelmId, HelmLook> = {
  cap: { make(k) {
    dome(k, 'leather', .15, -.005);
    rim(k, 'leatherDark', .152, 0, .014);
    studs(k, 'linen', 12, .166, 0, .005);
    both(s => k.plate('leather', [[0, 0], [.045, 0], [.04, -.08], [.015, -.1], [0, -.08]], .012, { at: [s * .13, 0, .03], rot: [0, s * (PI / 2 - .3), 0] }));
    k.ball('leatherDark', [0, .172, .01], [.022, .016, .022], { seg: 6 });
  } },
  skull_cap: { make(k) {
    dome(k, 'steel', .148, -.01);
    crest(k, 'steel', .175);
    rim(k, 'iron', .15, -.005);
    studs(k, 'steel', 12, .163, -.005);
    k.ball('steel', [0, .178, .01], [.02, .016, .02], { seg: 6 });
  } },
  helm: { make(k) {
    dome(k, 'steel', .158, -.02);
    crest(k, 'steel', .178);
    rim(k, 'iron', .158, -.015, .014);
    studs(k, 'steel', 10, .172, -.015);
    k.box('steel', [.026, .11, .022], { at: [0, -.03, .17], r: .008 });
    both(s => k.plate('steel', [[0, 0], [.05, .01], [.05, -.08], [.015, -.11], [0, -.09]], .014, { at: [s * .125, -.01, .08], rot: [0, s * (PI / 2 - .5), 0] }));
  } },
  full_helm: { make(k) {
    dome(k, 'steel', .158, -.04);
    crest(k, 'steel', .178);
    // a pointed visor over the face with an eye slit and breaths, a flared neck guard
    k.lathe('steel', [[.15, -.17], [.163, -.1], [.168, -.02], [.162, .05]], { seg: 14, arc: [-1.35, 2.7], scale: [1, 1, 1.18], at: [0, 0, .01] });
    k.box('dark', [.17, .018, .03], { at: [0, .015, .205], r: .004 });
    both(s => { for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) k.box('dark', [.012, .012, .03], { at: [s * (.035 + i * .025), -.05 - j * .03 + i * .006, .203 - i * .012] }); });
    k.lathe('steel', [[.13, -.17], [.15, -.2], [.17, -.225]], { seg: 16, at: [0, 0, .01] });
    studs(k, 'iron', 8, .17, .04);
  } },
  crown: { open: true, make(k) {
    k.lathe('gold', [[.128, -.005], [.134, .01], [.134, .05], [.13, .062], [.122, .062], [.122, -.005]], { seg: 20, at: [0, 0, .01] });
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * PI * 2, tall = i === 0 ? .085 : .06, x = Math.sin(a) * .132, z = .01 + Math.cos(a) * .132;
      k.plate('gold', [[-.025, 0], [.025, 0], [0, tall]], .01, { at: [x, .058, z], rot: [0, a, 0], bevel: .003 });
      k.ball('bone', [x, .062 + tall, z], .011, { seg: 5 });
    }
    k.ball('ruby', [0, .028, .148], [.02, .022, .01], { seg: 8 });
    both(s => k.ball('gem', [Math.sin(s * .75) * .137, .028, .01 + Math.cos(s * .75) * .137], [.014, .016, .008], { seg: 6 }));
    studs(k, 'bone', 18, .136, .006, .004);
  } },
  great_helm: { make(k) {
    k.lathe('steel', [[.158, -.2], [.165, -.1], [.168, .05], [.16, .12], [.12, .16], [0, .166]], { seg: 18, at: [0, 0, .015] });
    k.ring('iron', .159, .012, { at: [0, -.2, .015], rot: [PI / 2, 0, 0], seg: 4 });
    k.ring('gold', .169, .011, { at: [0, .045, .015], rot: [PI / 2, 0, 0], seg: 4 });
    k.box('gold', [.034, .34, .014], { at: [0, -.03, .18], r: .005 });
    both(s => k.box('dark', [.06, .016, .03], { at: [s * .058, .02, .175], r: .004 }));
    for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) k.box('dark', [.01, .01, .03], { at: [.045 + i * .025, -.05 - j * .032, .176 - i * .006] });
    for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; k.ball('steel', [Math.sin(a) * .166, -.17, .015 + Math.cos(a) * .166], .007, { seg: 4 }); }
  } },
};
