/**
 * Held weapons and shields on the hero (SPEC §10.5): one look per weapon and shield base. Weapons are built along +y
 * from the grip in the weapon anchor's frame (staves: world up is -z; bows: +y forward, ±z up and down). Shields are
 * built facing +z with their top along +y, centred on the forearm strap.
 */
import { PI } from '../../core/math';
import type { ShieldId, WeaponId } from '../../rules/bases';
import type { Kit, V2, V3 } from './kit';

/** A weapon's mesh and an optional glow sprite (staff crystals). */
export interface HeldLook { make(k: Kit): void; glow?: { at: V3; color: number; size: number } }

/* ---------- swords ---------- */

interface SwordLook {
  /** Blade length and width at the guard. */
  len: number; w: number;
  /** How much narrower the blade gets toward the tip (negative: wider, a falchion). */
  taper?: number;
  /** Bend toward the back edge (sabres). */
  curve?: number;
  guard: number; guardStyle?: 'straight' | 'curved' | 'knuckle' | 'rings';
  grip?: number; fuller?: boolean;
  /** Guard and pommel metal. */
  fit?: string;
}

function sword(o: SwordLook): HeldLook {
  return {
    make(k) {
      const grip = o.grip ?? .125, fit = o.fit ?? 'steel', n = 8, pts: V2[] = [], back: V2[] = [];
      const c = (t: number) => -(o.curve ?? 0) * o.len * t * t * .2, hw = (t: number) => o.w / 2 * (1 - (o.taper ?? .15) * t);
      for (let i = 0; i <= n; i++) {
        const t = i / n * .9, y = .07 + t * o.len;
        pts.push([c(t) + hw(t), y]);
        back.push([c(t) - hw(t) * ((o.curve ?? 0) > 0 ? .7 : 1), y]);
      }
      const tipX = c(1) + ((o.curve ?? 0) > 0 ? hw(1) * .4 : 0);
      k.plate('steel', [...pts, [tipX, .07 + o.len], ...back.reverse()], .016, { bevel: .006 });
      if (o.fuller) k.plate('steelDark', [[-.007, .1], [.007, .1], [.007, .1 + o.len * .66], [0, .1 + o.len * .71], [-.007, .1 + o.len * .66]], .018, { bevel: .002 });
      // grip with wraps, pommel, guard
      k.limb('leather', [0, .055 - grip, 0], [0, .055, 0], .021, .021, { seg: 7 });
      for (let y = .06 - grip; y < .05; y += .022) k.ring('leatherDark', .022, .005, { at: [0, y, 0], rot: [PI / 2, 0, .3], seg: 4 });
      k.ball(fit, [0, .025 - grip, 0], [.03, .028, .03], { seg: 10 });
      const g = o.guard, style = o.guardStyle ?? 'straight';
      if (style === 'curved') k.tube(fit, [[-g, .085, 0], [-g / 2, .065, 0], [0, .062, 0], [g / 2, .065, 0], [g, .085, 0]], .014, { seg: 6 });
      else k.tube(fit, [[-g, .062, 0], [0, .062, 0], [g, .062, 0]], .014, { seg: 6 });
      if (style === 'knuckle') k.tube(fit, [[g, .062, 0], [g + .02, .0, 0], [.03, .04 - grip, 0], [0, .025 - grip, 0]], .008, { seg: 4 });
      if (style === 'rings') for (const s of [-1, 1]) k.ring(fit, .022, .006, { at: [s * .04, .04, 0], rot: [0, PI / 2, 0], seg: 4 });
      k.ball(fit, [0, .068, 0], [.026, .022, .02], { seg: 8 });
    },
  };
}

/* ---------- axes ---------- */

const CRESCENT: V2[] = [[0, -.1], [-.05, -.1], [-.17, -.16], [-.25, -.12], [-.28, 0], [-.25, .12], [-.17, .16], [-.05, .1], [0, .1]];
const BEARDED: V2[] = [[0, -.06], [-.05, -.06], [-.12, -.16], [-.17, -.14], [-.18, .02], [-.13, .08], [-.04, .07], [0, .07]];
const BROAD: V2[] = [[0, -.08], [-.06, -.08], [-.1, -.17], [-.24, -.18], [-.24, .14], [-.1, .12], [-.05, .08], [0, .08]];

interface AxeLook { handle: number; head: V2[]; size: number; double?: boolean; spike?: boolean; wood?: string }

function axe(o: AxeLook): HeldLook {
  return {
    make(k) {
      const top = o.handle, y = top - .14 * o.size, wood = o.wood ?? 'wood';
      k.limb(wood, [0, -.1, 0], [0, top, 0], .022, .024, { seg: 7, fade: .2 });
      for (const yy of [-.08, -.04, 0]) k.ring('leatherDark', .025, .006, { at: [0, yy, 0], rot: [PI / 2, 0, 0], seg: 4 });
      const head = o.head.map(([x, hy]) => [x * o.size, y + hy * o.size] as const);
      k.plate('steel', head, .026, { bevel: .008 });
      if (o.double) k.plate('steel', head.map(([x, hy]) => [-x, hy] as const), .026, { bevel: .008 });
      else k.plate('steel', [[.02, y - .04 * o.size], [.11 * o.size, y], [.02, y + .04 * o.size]], .022, { bevel: .006 });
      k.box('steelDark', [.06, .2 * o.size, .05], { at: [0, y, 0], r: .012 });
      if (o.spike) k.spike('steel', [0, top, 0], [0, top + .12, 0], .025, { seg: 6 });
      else k.ball('steelDark', [0, top, 0], .026, { seg: 8 });
    },
  };
}

/* ---------- clubs ---------- */

const haft = (k: Kit, len: number, wood = 'wood'): void => {
  k.limb(wood, [0, -.1, 0], [0, len, 0], .022, .024, { seg: 7 });
  for (const y of [-.08, -.04, 0]) k.ring('leatherDark', .025, .006, { at: [0, y, 0], rot: [PI / 2, 0, 0], seg: 4 });
};

/** A spiked ball at height y. */
function spikedBall(k: Kit, y: number, r: number): void {
  k.ball('steelDark', [0, y, 0], r, { seg: 12 });
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4, e = Math.acos(1 - 2 * (i + .5) / 12), d: V3 = [Math.sin(e) * Math.cos(a), Math.cos(e), Math.sin(e) * Math.sin(a)];
    k.spike('steel', [d[0] * r * .8, y + d[1] * r * .8, d[2] * r * .8], [d[0] * r * 1.6, y + d[1] * r * 1.6, d[2] * r * 1.6], .014, { seg: 4 });
  }
}

const CLUBS = {
  club: { make(k) {
    k.lathe('wood', [[.02, -.1], [.024, .05], [.034, .25], [.05, .44], [.056, .52], [.04, .58], [0, .6]], { seg: 9, fade: .2 });
    for (const [x, y, z] of [[.04, .4, .02], [-.035, .48, -.03], [.02, .52, -.045], [-.045, .33, .01]] as const) k.ball('wood', [x, y, z], .016, { seg: 5, tint: .8 });
    for (const y of [-.08, -.04]) k.ring('leatherDark', .023, .006, { at: [0, y, 0], rot: [PI / 2, 0, 0], seg: 4 });
  } },
  mace: { make(k) {
    haft(k, .44);
    k.lathe('steelDark', [[0, .42], [.045, .43], [.055, .52], [.04, .6], [0, .62]], { seg: 10 });
    for (let i = 0; i < 6; i++) k.plate('steel', [[0, .42], [.06, .46], [.075, .54], [.05, .6], [0, .6]], .012, { rot: [0, i / 6 * PI * 2, 0], bevel: .004 });
    k.spike('steel', [0, .61, 0], [0, .67, 0], .02, { seg: 6 });
  } },
  morning_star: { make(k) {
    haft(k, .48);
    k.ring('steelDark', .028, .008, { at: [0, .47, 0], rot: [PI / 2, 0, 0], seg: 4 });
    spikedBall(k, .55, .06);
  } },
  war_hammer: { make(k) {
    haft(k, .56);
    k.box('steel', [.15, .065, .065], { at: [.02, .52, 0], r: .01 });
    k.box('steelDark', [.03, .08, .08], { at: [.095, .52, 0], r: .008 });
    k.spike('steel', [-.05, .52, 0], [-.16, .49, 0], .026, { seg: 5 });
    k.spike('steel', [0, .555, 0], [0, .64, 0], .018, { seg: 5 });
  } },
  flail: { make(k) {
    haft(k, .34);
    k.ball('steelDark', [0, .345, 0], .028, { seg: 8 });
    for (let i = 0; i < 5; i++) k.ring('steelDark', .016, .005, { at: [0, .385 + i * .032, 0], rot: [0, i % 2 ? PI / 2 : 0, 0], scale: [1, 1.3, 1], seg: 3 });
    spikedBall(k, .6, .05);
  } },
  maul: { make(k) {
    haft(k, .82, 'woodDark');
    k.box('steelDark', [.22, .13, .13], { at: [0, .8, 0], r: .02 });
    for (const x of [-.08, .08]) k.box('steel', [.025, .14, .14], { at: [x, .8, 0], r: .008 });
  } },
} satisfies Record<string, HeldLook>;

/* ---------- staves: held upright, world up is -z in the anchor frame ---------- */

function staffShaft(k: Kit, top: number, r: number, wood = 'wood'): void {
  k.tube(wood, [[0, 0, .42], [.01, 0, .1], [-.01, 0, -.3], [.01, 0, -.7 * top], [0, 0, -top]], t => r - t * r * .2, { seg: 7, segs: 24 });
  k.ball('steelDark', [0, 0, .43], [r * 1.1, r * 1.1, r * 1.4], { seg: 6 });
}

const STAVES = {
  short_staff: { make(k) {
    staffShaft(k, .86, .026);
    k.ball('wood', [0, 0, -.9], [.052, .052, .066], { seg: 10 });
    k.ball('wood', [.03, 0, -.86], .026, { seg: 6, tint: .8 });
  } },
  long_staff: { make(k) {
    staffShaft(k, 1.08, .027);
    for (const z of [-.2, .15]) k.ring('steelDark', .029, .007, { at: [0, 0, z], seg: 4 });
    k.lathe('steel', [[.03, 0], [.034, .04], [.02, .1], [0, .12]], { rot: [-PI / 2, 0, 0], at: [0, 0, -1.06], seg: 8 });
  } },
  composite_staff: {
    make(k) {
      staffShaft(k, 1.06, .027, 'woodDark');
      for (let z = -.9; z < .3; z += .15) k.ring('gold', .029, .005, { at: [0, 0, z], seg: 4 });
      for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2; k.tube('gold', [[Math.cos(a) * .02, Math.sin(a) * .02, -1.04], [Math.cos(a) * .045, Math.sin(a) * .045, -1.1], [Math.cos(a) * .015, Math.sin(a) * .015, -1.16]], .007, { seg: 3 }); }
      k.ball('ruby', [0, 0, -1.11], [.032, .032, .045], { seg: 9 });
    },
    glow: { at: [0, 0, -1.11], color: 0xff6a50, size: .35 },
  },
  quarter_staff: { make(k) {
    staffShaft(k, 1.12, .033);
    for (const z of [.36, -1.06]) k.limb('iron', [0, 0, z - .06], [0, 0, z + .06], .037, .037, { seg: 7 });
    k.ring('leatherDark', .036, .01, { at: [0, 0, -.05], seg: 4, scale: [1, 1, 3] });
  } },
  war_staff: {
    make(k) {
      k.tube('wood', [[0, 0, .42], [.01, 0, .1], [-.01, 0, -.3], [.01, 0, -.7], [0, 0, -1.02]], t => .028 - t * .006, { seg: 7, segs: 24 });
      for (const z of [-.1, .2]) k.ball('wood', [.01, 0, z], [.034, .034, .04], { seg: 8 });
      for (let i = 0; i < 4; i++) {
        const a = i / 4 * PI * 2, c = Math.cos(a), s = Math.sin(a);
        k.tube('wood', [[c * .02, s * .02, -1.0], [c * .07, s * .07, -1.1], [c * .045, s * .045, -1.19], [c * .015, s * .015, -1.22]], t => .016 - t * .01, { seg: 5 });
      }
      k.ball('gem', [0, 0, -1.12], [.05, .05, .065], { seg: 10 });
      k.ring('gold', .03, .008, { at: [0, 0, -1.0], seg: 4 });
    },
    glow: { at: [0, 0, -1.12], color: 0x8ab8ff, size: .55 },
  },
} satisfies Record<string, HeldLook>;

/* ---------- bows: +y forward, ±z world up and down; the limbs curve back toward the archer ---------- */

interface BowLook { span: number; recurve?: number; wood?: string; tips?: string; r?: number; grip?: string }

function bow(o: BowLook): HeldLook {
  return {
    make(k) {
      const span = o.span, rc = o.recurve ?? .03, r = o.r ?? .026;
      const pts = (s: number): V3[] => [0, .25, .5, .75, .9, 1].map(u => [0, -.16 * span / .44 * u * u + (u > .8 ? rc * (u - .8) / .2 : 0), s * span * u] as const);
      for (const s of [1, -1]) k.tube(o.wood ?? 'wood', pts(s), t => r - t * r * .5, { seg: 6, segs: 16 });
      const tipY = -.16 * span / .44 + rc;
      for (const s of [1, -1]) k.ball(o.tips ?? 'bone', [0, tipY, s * span], .014, { seg: 6 });
      k.limb('bone', [0, tipY, -span], [0, tipY, span], .004, .004, { caps: false, seg: 3 });
      k.limb(o.grip ?? 'leather', [0, .005, -.07], [0, .005, .07], r + .006, r + .006, { seg: 8 });
      for (const z of [-.07, .07]) k.ring(o.tips === 'gold' ? 'gold' : 'leatherDark', r + .007, .006, { at: [0, .005, z], seg: 4 });
    },
  };
}

/* ---------- every weapon ---------- */

export const WEAPONS: Record<WeaponId, HeldLook> = {
  dagger: sword({ len: .3, w: .045, taper: .3, guard: .06, grip: .1 }),
  short_sword: sword({ len: .55, w: .055, guard: .09 }),
  sabre: sword({ len: .66, w: .045, taper: .05, curve: .5, guard: .07, guardStyle: 'knuckle', fit: 'gold' }),
  falchion: sword({ len: .6, w: .055, taper: -.45, curve: .15, guard: .08, fit: 'steelDark' }),
  scimitar: sword({ len: .68, w: .05, taper: -.1, curve: .9, guard: .1, guardStyle: 'curved', fit: 'gold' }),
  long_sword: sword({ len: .79, w: .06, guard: .12, guardStyle: 'curved', fuller: true, fit: 'gold' }),
  broad_sword: sword({ len: .74, w: .085, taper: .08, guard: .13, fuller: true, fit: 'steelDark' }),
  bastard_sword: sword({ len: .88, w: .065, guard: .13, guardStyle: 'rings', grip: .2, fuller: true }),
  great_sword: sword({ len: 1.12, w: .085, guard: .19, guardStyle: 'curved', grip: .26, fuller: true, fit: 'gold' }),
  small_axe: axe({ handle: .5, head: BEARDED, size: .9 }),
  axe: axe({ handle: .74, head: CRESCENT, size: 1 }),
  large_axe: axe({ handle: .82, head: CRESCENT, size: 1.25 }),
  broad_axe: axe({ handle: .82, head: BROAD, size: 1.1, wood: 'woodDark' }),
  battle_axe: axe({ handle: .9, head: CRESCENT, size: 1.05, double: true }),
  great_axe: axe({ handle: 1.05, head: CRESCENT, size: 1.35, double: true, spike: true, wood: 'woodDark' }),
  ...CLUBS,
  ...STAVES,
  short_bow: bow({ span: .36 }),
  hunters_bow: bow({ span: .42, grip: 'linen' }),
  long_bow: bow({ span: .56, r: .024 }),
  composite_bow: bow({ span: .42, recurve: .1, tips: 'bone', wood: 'tan' }),
  short_battle_bow: bow({ span: .42, recurve: .08, wood: 'woodDark', tips: 'steel' }),
  long_battle_bow: bow({ span: .58, recurve: .06, wood: 'woodDark', tips: 'steel', r: .028 }),
  short_war_bow: bow({ span: .46, recurve: .12, wood: 'red', tips: 'gold', grip: 'leatherDark' }),
  long_war_bow: bow({ span: .62, recurve: .1, wood: 'woodDark', tips: 'gold', r: .03, grip: 'leatherDark' }),
};

/* ---------- shields: facing +z, top along +y, centred on the strap ---------- */

/** A shield cut from a right-half outline (top to bottom), mirrored: a metal rim, an inset face, a strap behind. */
function cutShield(k: Kit, half: readonly V2[], rim: string, face: string): void {
  const full: V2[] = [...half, ...[...half].reverse().map(([x, y]) => [-x, y] as const)];
  k.plate(rim, full, .03, { bevel: .008 });
  k.plate(face, full.map(([x, y]) => [x * .88, y * .9] as const), .02, { at: [0, 0, .012], bevel: .004 });
  k.box('leatherDark', [.03, .14, .02], { at: [0, 0, -.022], r: .006 });
}

function roundShield(k: Kit, r: number, face: string, rim: string, wooden: boolean): void {
  k.lathe(face, [[0, .03], [r * .6, .022], [r, 0], [r, -.012], [0, -.012]], { rot: [PI / 2, 0, 0], seg: 20 });
  k.ring(rim, r, .012, { seg: 5 });
  if (wooden) for (let i = -2; i <= 2; i++) k.box('woodDark', [.006, Math.sqrt(r * r - (i * r / 3) ** 2) * 1.9, .003], { at: [i * r / 3, 0, .021 - Math.abs(i) * .003] });
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; k.ball('steel', [Math.cos(a) * r * .86, Math.sin(a) * r * .86, .012], .008, { seg: 4 }); }
  k.ball('iron', [0, 0, .02], [r * .32, r * .32, .03], { seg: 10 });
  k.ball('steel', [0, 0, .04], [r * .22, r * .22, .03], { seg: 10 });
  k.box('leatherDark', [.03, .14, .02], { at: [0, 0, -.022], r: .006 });
}

export const SHIELDS: Record<ShieldId, (k: Kit) => void> = {
  buckler: k => roundShield(k, .13, 'steel', 'iron', false),
  small_shield: k => roundShield(k, .17, 'wood', 'iron', true),
  large_shield(k) {
    cutShield(k, [[0, .23], [.21, .23], [.22, .05], [.17, -.12], [.09, -.23], [0, -.27]], 'iron', 'wood');
    k.box('iron', [.36, .035, .012], { at: [0, .07, .026], r: .005 });
    k.box('iron', [.035, .44, .012], { at: [0, -.01, .026], r: .005 });
    k.ball('steel', [0, .07, .036], [.05, .05, .025], { seg: 10 });
  },
  kite_shield(k) {
    cutShield(k, [[0, .3], [.12, .29], [.19, .24], [.2, .1], [.15, -.12], [.08, -.3], [0, -.42]], 'gold', 'red');
    k.box('gold', [.035, .56, .012], { at: [0, -.04, .026], r: .005 });
    k.box('gold', [.3, .035, .012], { at: [0, .13, .026], r: .005 });
    k.ball('gold', [0, .13, .036], [.035, .035, .02], { seg: 8 });
  },
  tower_shield(k) {
    cutShield(k, [[0, .4], [.17, .4], [.21, .36], [.21, -.36], [.17, -.4], [0, -.4]], 'iron', 'wood');
    for (const y of [.22, 0, -.22]) k.box('iron', [.37, .045, .012], { at: [0, y, .026], r: .005 });
    k.ball('steel', [0, 0, .038], [.05, .085, .03], { seg: 10 });
  },
  gothic_shield(k) {
    cutShield(k, [[0, .33], [.045, .36], [.13, .34], [.2, .36], [.21, .2], [.18, 0], [.12, -.2], [.06, -.32], [0, -.42]], 'gold', 'steel');
    for (const x of [-.12, -.06, .06, .12]) k.box('steelDark', [.006, .3, .004], { at: [x, .02, .024], rot: [0, 0, -x * 1.2] });
    k.box('gold', [.03, .6, .012], { at: [0, -.04, .028], r: .005 });
    k.plate('gold', [[0, .09], [.07, 0], [0, -.09], [-.07, 0]], .016, { at: [0, .1, .03], bevel: .004 });
    k.ball('gem', [0, .1, .044], [.026, .03, .014], { seg: 8 });
  },
};
