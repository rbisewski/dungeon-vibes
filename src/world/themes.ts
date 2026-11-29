/**
 * Level themes (SPEC §12.4): every five depths the dungeon takes on a new look, each band ending in its boss. Depths
 * 1–5 are the Cathedral (dressed brick, flagstones, banners); depths 6–10 the Catacombs (faded, partly collapsed
 * masonry, burial niches, coffins, urns and graves); depths 11–15 the Spider Dens (tunnels dug through earth, webs,
 * cocoons and egg clutches). The theme sets the wall, pillar and floor materials, the colour drift of the stone, the
 * ambient light and the mist; each theme's dressing is in its own module (catacombs.ts, dens.ts, lair.ts). Depths
 * 16–20 are the Lich's Lair (an abandoned library: walls of bookcases, oak floors, furniture, summoning circles).
 */
import * as THREE from 'three';
import { MAT } from '../render/materials';
import type { Tint } from './floorWalls';

export type ThemeId = 'cathedral' | 'catacombs' | 'dens' | 'lair';

export interface Theme {
  /** Toasted under the depth on the first level of the band (when no boss is announced). */
  name: string;
  side: THREE.Material; top: THREE.Material; pillar: THREE.Material; floor: THREE.Material;
  /** Stone colour per depth, cycled. */
  tints: readonly Tint[];
  /** Strength of the green moss patches on the floor. */
  moss: number;
  /** Ambient light colour, and a factor on its depth-dimmed intensity. */
  ambient: number; ambientMul: number;
  mist: number;
  /** Share of wall blocks fallen to part height (with rubble on and below them). */
  collapse: number;
  /** Walls are lumpy dug earth throughout, cave rooms included (no masonry courses). */
  rough: boolean;
  /** Another wall finish on this share of the masonry blocks (the lair's bookcases); walls carrying a fixture keep the main one. */
  alt?: { side: THREE.Material; share: number };
}

export const THEMES: Record<ThemeId, Theme> = {
  cathedral: {
    name: 'THE CATHEDRAL', side: MAT.wallSide, top: MAT.wallTop, pillar: MAT.pillar, floor: MAT.floor,
    tints: [{ r: 1, g: .96, b: .9 }, { r: .9, g: .98, b: .88 }, { r: .88, g: .92, b: 1.02 }, { r: 1.02, g: .9, b: .86 }],
    moss: 1, ambient: 0x56688a, ambientMul: 1, mist: .7, collapse: 0, rough: false,
  },
  catacombs: {
    name: 'THE CATACOMBS', side: MAT.cryptSide, top: MAT.cryptTop, pillar: MAT.cryptPillar, floor: MAT.cryptFloor,
    // bleached bone and ash, a little green with age
    tints: [{ r: .96, g: .95, b: .88 }, { r: .9, g: .93, b: .86 }, { r: .94, g: .92, b: .9 }, { r: .88, g: .9, b: .86 }],
    moss: .35, ambient: 0x4e6a64, ambientMul: .9, mist: .95, collapse: .28, rough: false,
  },
  dens: {
    name: 'THE SPIDER DENS', side: MAT.denSide, top: MAT.denTop, pillar: MAT.denPillar, floor: MAT.denFloor,
    // loam, clay and peat
    tints: [{ r: 1.04, g: .95, b: .84 }, { r: .98, g: .92, b: .84 }, { r: 1.06, g: .9, b: .8 }, { r: .96, g: .94, b: .86 }],
    moss: .2, ambient: 0x5a4c3e, ambientMul: .85, mist: .85, collapse: 0, rough: true,
  },
  lair: {
    name: "THE LICH'S LAIR", side: MAT.lairSide, top: MAT.lairTop, pillar: MAT.lairPillar, floor: MAT.lairFloor,
    // dark stone and old oak, cold
    tints: [{ r: .92, g: .88, b: .96 }, { r: .96, g: .9, b: .92 }, { r: .9, g: .9, b: 1 }, { r: .95, g: .88, b: .94 }],
    moss: 0, ambient: 0x56486c, ambientMul: .9, mist: 1, collapse: 0, rough: false, alt: { side: MAT.shelfSide, share: .45 },
  },
};

/** The theme of a dungeon depth: Catacombs on 6–10, Spider Dens on 11–15, the Lich's Lair on 16–20, the Cathedral on every other. */
export const themeFor = (depth: number): ThemeId => (depth >= 6 && depth <= 10 ? 'catacombs' : depth >= 11 && depth <= 15 ? 'dens' : depth >= 16 && depth <= 20 ? 'lair' : 'cathedral');
