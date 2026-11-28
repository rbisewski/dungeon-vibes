import { signal } from '@preact/signals';
import type { Attrs, ClassId } from '../rules/classes';
import type { Item } from '../rules/inventory';
import type { PotionId } from '../rules/potions';
import type { SpellId } from '../rules/spells';
import type { SkillId } from '../rules/skills';

/** HUD values mirrored from game state by `syncHud` (UI never reads game objects directly). */
export const hud = {
  life: signal(70),
  maxLife: signal(70),
  mana: signal(10),
  maxMana: signal(10),
  clvl: signal(1),
  /** Progress from the current level's XP threshold to the next, 0–1. */
  xpFrac: signal(0),
  unspent: signal(0),
  /** Spell Q casts, and whether the hero has the mana for it now. */
  readied: signal<SpellId | null>(null),
  readyOk: signal(true),
  manaShield: signal(false),
  skill: signal<SkillId>('war_cry'),
  /** Remaining cooldown as a fraction of the full cooldown (0 = ready). */
  skillCd: signal(0),
  gold: signal(0),
  slain: signal(0),
  depth: signal(1),
  /** Item in each belt slot (null = empty). Replaced as a whole when any slot changes. */
  belt: signal<(Item | null)[]>(Array(8).fill(null)),
  key: signal(false),
  manual: signal(false),
  bossVisible: signal(false),
  bossFrac: signal(1),
  bossName: signal(''),
  /** Something on the ground is within reach of `E` (lights the touch PICK UP button). */
  canPickup: signal(false),
  /** Life and mana potions carried (belt and backpack), counted on the touch orbs and potion button. */
  potLife: signal(0),
  potMana: signal(0),
  /** The potion quick-drink would use for life, for the thumb button's icon. */
  nextLife: signal<PotionId | null>(null),
};

/** Everything the character screen shows. */
export interface CharSheet {
  name: string;
  cls: ClassId;
  clvl: number;
  xp: number;
  /** XP needed to reach the next level, or null at level 50. */
  nextXp: number | null;
  base: Attrs;
  cur: Attrs;
  cap: Attrs;
  unspent: number;
  life: number; maxLife: number;
  mana: number; maxMana: number;
  ac: number;
  toHit: number;
  spellHit: number;
  dmgMin: number; dmgMax: number;
  block: number;
  crit: number;
  gold: number;
}
export const sheet = signal<CharSheet | null>(null);

/**
 * `char`, `book`, `stash` and `shop` share the left half (opening one closes the others); `inv` is on the right. The
 * stash and shops open with the inventory. `menu` (Esc) stands alone: opening it closes the others.
 */
export type Panel = 'char' | 'inv' | 'book' | 'menu' | 'stash' | 'shop';
/** Open panels (character on the left, inventory on the right). Any open panel pauses the game. */
export const openPanels = signal<readonly Panel[]>([]);
export const isOpen = (p: Panel): boolean => openPanels.value.includes(p);

export const toastText = signal('');
export const toastSub = signal('');
export const toastOn = signal(false);
let toastT = 0;

/** Shows a centred banner for 2.6 s. */
export function toast(text: string, sub = ''): void {
  toastText.value = text;
  toastSub.value = sub;
  toastOn.value = true;
  toastT = 2.6;
}
export function tickToast(dt: number): void {
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) toastOn.value = false; }
}

/** Full-screen black overlay opacity used by level transitions. */
export const fade = signal(1);
export const soundOn = signal(false);
