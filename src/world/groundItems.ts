/** Gold and items on the floor: spawning with D1's toss arc, meshes and pixel sprites. SPEC.md §6.3, §10.4. */
import * as THREE from 'three';
import { itemIcon, CELL_PX } from '../art/itemIcons';
import { PI, R, TAU, rr } from '../core/math';
import { G } from '../game/state';
import { gCyl, glowSprite, gSph, mesh } from '../render/geometry';
import { MAT, POTION_MAT } from '../render/materials';
import { addItem, fitsSlot, meetsReq, quality, type EquipSlot, type Item, type Quality } from '../rules/inventory';
import { recompute } from '../actors/heroStats';
import type { LightSrc, Pickup } from '../game/types';
import { SFX } from '../audio/sfx';
import { fxAdd } from '../render/particles';
import { toast } from '../ui/store';
import { circleBlocked } from './nav';
import type { Drop } from '../rules/loot';
import { POTIONS } from '../rules/potions';

/** Ground sprite size per backpack cell, in world units. */
const SPRITE_PER_CELL = .36;

type PickupKind = { kind: 'coin'; amount: number } | { kind: 'item'; item: Item; discarded: boolean; slot?: EquipSlot };

function toss(p: PickupKind, o: THREE.Object3D, x: number, z: number, speed = 1): Pickup {
  const a = R() * TAU, s = rr(.8, 2.4) * speed;
  o.position.set(x, .5, z);
  G.L.group.add(o);
  // Uniques borrow a pooled warm light so they show in the dark (SPEC §10.4).
  const light: LightSrc | undefined = p.kind === 'item' && quality(p.item) === 'unique' ? { x, y: .8, z, base: 6, cold: false, seed: R() * 100, steady: true, d: 0 } : undefined;
  if (light) G.L.lights.push(light);
  const pickup: Pickup = { ...p, o, x, z, y: .5, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: rr(2.5, 4.5), t: 0, light };
  G.L.pickups.push(pickup);
  return pickup;
}

function coinMesh(): THREE.Object3D {
  const o = mesh(gCyl(.11, .11, .035, 10), MAT.gold, 0, 0, 0, null, false); o.rotation.x = PI / 2;
  return o;
}

/** A gold pile: up to 6 coins share the amount. Returns the coins. */
export function spawnGold(amount: number, x: number, z: number, speed = 1): Pickup[] {
  const n = Math.min(6, Math.max(1, Math.ceil(amount / 10))), out: Pickup[] = [];
  for (let k = 0; k < n; k++) {
    const share = Math.floor(amount / n) + (k < amount % n ? 1 : 0);
    if (share <= 0) continue;
    out.push(toss({ kind: 'coin', amount: share }, coinMesh(), x, z, speed));
  }
  return out;
}

const spriteMats = new Map<HTMLCanvasElement, THREE.SpriteMaterial>();
function itemSprite(it: Item): THREE.Sprite {
  const icon = itemIcon(it);
  let mat = spriteMats.get(icon.canvas);
  if (!mat) {
    // Icons have far more pixels than a sprite covers on screen: mipmaps keep them from shimmering, and the lower
    // alpha cutoff keeps thin blades and staves from breaking up in the smaller mip levels.
    const tex = new THREE.CanvasTexture(icon.canvas);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    mat = new THREE.SpriteMaterial({ map: tex, color: 0xd8d0c8, transparent: true, alphaTest: .3 });
    spriteMats.set(icon.canvas, mat);
  }
  const s = new THREE.Sprite(mat);
  s.center.set(.5, 0);
  s.scale.set(icon.w / CELL_PX * SPRITE_PER_CELL, icon.h / CELL_PX * SPRITE_PER_CELL, 1);
  return s;
}

/** Potions keep their 3D flask; everything else lies on the floor as its pixel icon. */
/** Magic and unique items glow blue and gold under their sprite. */
const GLOW: Partial<Record<Quality, number>> = { magic: 0x3a6aff, unique: 0xffb040 };

function itemObject(it: Item): THREE.Object3D {
  if (it.kind !== 'potion') {
    const glow = GLOW[quality(it)];
    if (glow === undefined) return itemSprite(it);
    const o = new THREE.Group();
    o.add(itemSprite(it));
    glowSprite(glow, 1.1, o, 0, .15, 0);
    return o;
  }
  const o = new THREE.Group(), p = POTIONS[it.potion], full = p.life === 'full' || p.mana === 'full';
  mesh(gSph(.12, 8, 6), POTION_MAT[it.potion], 0, 0, 0, o, false);
  mesh(gCyl(.04, .04, .1, 6), full ? MAT.gold : MAT.iron, 0, .14, 0, o, false);
  if (full) o.scale.setScalar(1.35);
  return o;
}

/** Puts an item on the floor at (x, z). `discarded` marks items the player dropped (picked up only with E). */
export function spawnItem(it: Item, x: number, z: number, discarded = false, slot?: EquipSlot): Pickup {
  return toss({ kind: 'item', item: it, discarded, slot }, itemObject(it), x, z, discarded || slot ? .4 : 1);
}

/** A floor item or gold pile as stored in a save (SPEC §12.2). */
export type SavedPickup = { x: number; z: number } & ({ gold: number } | { item: Item; discarded: boolean; slot?: EquipSlot });

export const savePickup = (p: Pickup): SavedPickup =>
  p.kind === 'coin' ? { x: p.x, z: p.z, gold: p.amount } : { x: p.x, z: p.z, item: p.item, discarded: p.discarded, ...(p.slot ? { slot: p.slot } : {}) };

/** Puts a saved pickup back exactly where it lay, at rest and ready to pick up. */
export function restorePickup(s: SavedPickup): Pickup {
  const p = 'gold' in s
    ? toss({ kind: 'coin', amount: s.gold }, coinMesh(), s.x, s.z, 0)
    : toss({ kind: 'item', item: s.item, discarded: s.discarded, slot: s.slot }, itemObject(s.item), s.x, s.z, 0);
  p.vx = p.vz = p.vy = 0; p.y = .18; p.t = 1;
  return p;
}

export function spawnDrops(drops: Drop[], x: number, z: number): void {
  for (const d of drops) d.kind === 'gold' ? spawnGold(d.amount, x, z) : spawnItem(d.item, x, z);
}

/** Walk-over distance. A pickup stuck inside a prop (on a chest, against a barrel) is reachable from arm's length. */
export const pickupReach = (p: Pickup): number => (circleBlocked(p.x, p.z, .12, true) ? 1.4 : .55);

/** Moves a pickup into the hero's gold or inventory. Returns false (leaving it on the floor) when there is no room. */
export function collect(p: Pickup): boolean {
  const h = G.hero;
  if (p.kind === 'coin') {
    h.gold += p.amount; SFX.coin();
    for (let k = 0; k < 6; k++) fxAdd.spawn(p.x, p.y + .2, p.z, rr(-.6, .6), rr(1, 2), rr(-.6, .6), rr(.3, .5), 1.6, 1.2, .4, .045, 3, 1, 1);
  } else {
    // Gear recovered from the hero's own grave goes back into the slot it was worn in, if that slot is free and the
    // hero can use it [OURS, SPEC §11]; anything else follows the normal belt/backpack rules.
    const it = p.item, slot = p.slot;
    if (slot && it.kind === 'equip' && !h.inv.equip[slot] && fitsSlot(it, slot) && meetsReq(it, h.d.attr)) {
      h.inv.equip[slot] = it;
      recompute(h);
    } else if (!addItem(h.inv, it)) return false;
    if (it.kind === 'potion') SFX.potion(); else SFX.pickup();
  }
  G.L.group.remove(p.o);
  G.L.pickups.splice(G.L.pickups.indexOf(p), 1);
  if (p.light) G.L.lights.splice(G.L.lights.indexOf(p.light), 1);
  return true;
}

/** The nearest item within 1.5 m that `E` would pick up, including ones the player dropped. */
export function nearestPickup(): Pickup | null {
  const h = G.hero;
  if (h.dead || h.descend > 0) return null;
  let best: Pickup | null = null, bd = 1.5;
  for (const p of G.L.pickups) { const d = Math.hypot(p.x - h.x, p.z - h.z); if (d < bd && p.t > .3) { bd = d; best = p; } }
  return best;
}

/** `E`: picks up the nearest item within reach. */
export function pickupNearest(): void {
  const best = nearestPickup();
  if (best && !collect(best)) toast(best.kind === 'item' && best.item.kind === 'potion' ? 'BELT AND PACK FULL' : 'BACKPACK FULL');
}
