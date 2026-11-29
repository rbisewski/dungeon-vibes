import { openNpc, openPanel } from '../ui/actions';
import type { NpcId } from '../game/shops';
import { glowSprite } from '../render/geometry';
import type * as THREE from 'three';
import { BARREL_R, BARREL_REACH, breakBarrel, damageMonster, loseLife, missMonster, openChest, unlockDoor } from './combat';
import { fxAdd } from '../render/particles';
import { drinkFromBelt, drinkPotion, recompute, startingInventory } from './heroStats';
import { meleeHitChance, rollDamage, roll } from '../rules/combat';
import { CLASS, KITS, type ClassId } from '../rules/classes';
import { derive, MANA_REGEN } from '../rules/stats';
import { autoDrink, heroAuto } from './heroAuto';
import { castReadied, readScroll } from '../ui/actions';
import { autoCastWanted, startCast, updateCast } from './spells';
import { countPotions, removeFromGrid } from '../rules/inventory';
import { POTIONS } from '../rules/potions';
import { SFX } from '../audio/sfx';
import { manualActive, readInput, takeBeltPresses, takeCast, takeSkill } from '../core/input';
import { autoSkillWanted, useSkill } from './skills';
import { dropBelongings } from '../game/death';
import { toast } from '../ui/store';
import { PI, R, clamp, damp, lerp, rr, wrapA } from '../core/math';
import { G, addShake } from '../game/state';
import { trailMat } from '../render/materials';
import { T } from '../world/consts';
import type { Barrel, Hero, Monster } from '../game/types';
import { buildHero } from './models/heroModel';
import { bowAim, fireArrow } from './arrows';

/** Builds a new character of class `cls` (model added to the scene) with its D1 starting kit. */
export function createHero(cls: ClassId, name: string): Hero {
  const stats = { cls, clvl: 1, xp: 0, unspent: 0, base: { ...CLASS[cls].base } };
  const d = derive(stats), kit = KITS[cls];
  const h: Hero = {
    ...buildHero(cls),
    x: 0, z: 0, vx: 0, vz: 0, kx: 0, kz: 0, face: PI * 1.25, r: .36, mass: 2.5, rise: 0,
    stats, d, dShown: d, gearOk: new Set(), life: d.maxLife, mana: d.maxMana,
    gold: kit.gold, inv: startingInventory(cls), key: false, slain: 0,
    cd: 0, atkT: -1, hitDone: false, invuln: 0, flinch: 0, flash: 0, drink: 0, phase: 0,
    path: null, pi: 0, goal: null, goalKey: '', goalT: 0, repath: 0, aiT: 0,
    dead: false, deadT: 0, descend: 0,
    stuckT: 0, stuck: 0, sx: 0, sz: 0, unstickT: 0, ux: 0, uz: 0, killsAtGoal: 0, waitTrap: false,
    spells: Object.fromEntries(kit.spells), readied: kit.spells[0]?.[0] ?? null, hotkeys: [null, null, null, null], cast: null, manaShield: false,
    shieldFx: null as unknown as THREE.Sprite, name, skillCd: 0, held: null, shield: null, dress: null, helm: null, onExit: null, stairsT: 0, slowT: 0, poisonT: 0, lifeDrain: 0,
  };
  h.shieldFx = glowSprite(0x4a7aff, 2.4, h.root, 0, 1, 0);
  h.shieldFx.visible = false;
  recompute(h);
  h.life = h.d.maxLife; h.mana = h.d.maxMana;
  return h;
}

function startAttack(): void {
  const h = G.hero; h.atkT = 0; h.hitDone = false; h.cd = h.d.attackTime;
  if (h.d.weaponKind === 'bow') h.face = bowAim(h);
  else SFX.swing();
}
/** Mid-swing: every monster in the arc gets its own to-hit, damage and crit roll. */
function heroHitCheck(): void {
  const h = G.hero, s = h.stats; let any = false, crit = false;
  for (const m of G.L.monsters) {
    if (m.dead || m.rise > 0) continue;
    const dx = m.x - h.x, dz = m.z - h.z, d = Math.hypot(dx, dz) || .001;
    if (d > h.r + m.r + 1.0) continue;
    if (Math.abs(wrapA(Math.atan2(dx, dz) - h.face)) > 1.5 && d > h.r + m.r + .2) continue;
    if (!roll(R, meleeHitChance(s.cls, h.d, s.clvl, m.roll.ac))) { missMonster(m, dx / d, dz / d); continue; }
    const hit = rollDamage(R, h.d);
    damageMonster(m, hit.dmg, dx / d, dz / d, true, hit.crit);
    // D1 life/mana steal returns a share of the damage dealt.
    h.life = Math.min(h.d.maxLife, h.life + hit.dmg * h.d.lifeSteal / 100);
    h.mana = Math.min(h.d.maxMana, h.mana + hit.dmg * h.d.manaSteal / 100);
    any = true; crit ||= hit.crit;
  }
  // D1: any blow breaks a barrel.
  for (const b of G.L.barrels) {
    if (b.broken) continue;
    const dx = b.x - h.x, dz = b.z - h.z, d = Math.hypot(dx, dz);
    if (d > h.r + BARREL_R + BARREL_REACH) continue;
    if (Math.abs(wrapA(Math.atan2(dx, dz) - h.face)) > 1.5 && d > h.r + BARREL_R + .2) continue;
    breakBarrel(b); any = true;
  }
  if (any) { G.hitstop = crit ? .11 : .055; addShake(crit ? .4 : .22); }
}
/** What the hero stood by last step: the stash, someone in town, or nothing. */
let atTrade: 'stash' | NpcId | null = null;

export function updateHero(dt: number): void {
  const h = G.hero;
  h.cd -= dt; h.invuln -= dt; h.flinch -= dt; h.flash -= dt; h.slowT -= dt;
  if (h.poisonT > 0 && !h.dead) {
    h.poisonT -= dt;
    loseLife(h.d.maxLife * .02 * dt);
    if (R() < dt * 8) fxAdd.spawn(h.x + rr(-.3, .3), rr(.3, 1.3), h.z + rr(-.3, .3), 0, rr(.4, 1), 0, rr(.5, .9), .4, 1.4, .3, rr(.04, .07), -.3, .5, 2);
  }
  const fl = Math.max(0, h.flash) / .2;
  for (const m of h.flashMats) m.emissive.setRGB(fl * 1.2, fl * .15, fl * .1);
  if (h.dead) {
    if (h.deadT === 0) dropBelongings();
    h.deadT += dt; h.body.rotation.x = damp(h.body.rotation.x, -PI / 2, 8, dt); h.body.position.y = damp(h.body.position.y, .15, 8, dt);
    h.trail.visible = false;
    if (h.deadT > 2.4 && !G.transition) { G.transition = { t: 0, kind: 'death' }; }
    return;
  }
  if (h.descend > 0) {
    // Leaving: down the stairs (into the stairwell), in through a town entrance's doorway (on level ground, a step
    // down once out of sight in the dark), up the steps, or into the portal's light.
    h.descend += dt; const k = Math.min(1, h.descend / 1.4), tr = G.transition, ex = tr?.kind === 'travel' ? tr.exit : null;
    if (ex?.door) {
      // the threshold starts about a metre in from the exit's centre
      const [dx, dz] = ex.door.in, s = k * 3.4 - .5;
      if (dx) { h.x = ex.x + dx * s; h.z = damp(h.z, ex.z, 6, dt); } else { h.z = ex.z + dz * s; h.x = damp(h.x, ex.x, 6, dt); }
      h.root.position.y = ex.door.rise * clamp((s - .7) / .5, 0, 1) - Math.max(0, k - .6) * 1.2; h.face = Math.atan2(dx, dz); walkAnim(dt, 1.6);
    } else if (!ex || ex.kind === 'down') { const sx = ex ? ex.x : G.L.stairs.x, sz = ex ? ex.z : G.L.stairs.z; h.x = damp(h.x, sx, 6, dt); h.z = sz + .9 - k * 1.6; h.root.position.y = -k * 1.9; h.face = PI; walkAnim(dt, 1.6); }
    else if (ex.kind === 'up') { h.x = damp(h.x, ex.x, 6, dt); h.z = damp(h.z, ex.z, 6, dt); h.root.position.y = k * .8; walkAnim(dt, 1.6); }
    else { h.x = damp(h.x, ex.x, 8, dt); h.z = damp(h.z, ex.z, 8, dt); h.root.scale.setScalar(Math.max(.05, 1 - k)); h.root.rotation.y = h.face += dt * 8; }
    h.root.position.x = h.x; h.root.position.z = h.z; h.root.rotation.y = h.face;
    return;
  }
  const inp = readInput(), manual = manualActive();
  let mx: number, mz: number, atk: boolean, faceT: number | null = null;
  if (manual) {
    mx = inp.mx; mz = inp.mz; atk = inp.atk; h.goal = null; h.path = null;
    if (atk && !mx && !mz) { let bm: Monster | null = null, bd = 2.8; for (const m of G.L.monsters) { if (m.dead || m.rise > 0) continue; const d = Math.hypot(m.x - h.x, m.z - h.z); if (d < bd) { bd = d; bm = m; } } if (bm) faceT = Math.atan2(bm.x - h.x, bm.z - h.z);
      // no monster in reach: turn to the nearest barrel instead
      else { let bb: Barrel | null = null; bd = 2; for (const b of G.L.barrels) { if (b.broken) continue; const d = Math.hypot(b.x - h.x, b.z - h.z); if (d < bd) { bd = d; bb = b; } } if (bb) faceT = Math.atan2(bb.x - h.x, bb.z - h.z); } }
  } else { const o = heroAuto(dt); mx = o.mx; mz = o.mz; atk = o.atk; faceT = o.face; }
  for (const slot of takeBeltPresses()) {
    if (h.inv.belt[slot]?.kind === 'scroll') readScroll({ belt: slot });
    else drinkFromBelt(slot);
  }
  h.mana = Math.min(h.d.maxMana, h.mana + h.d.maxMana * MANA_REGEN * dt);
  if (takeCast()) castReadied();
  else if (!manual && h.readied && autoCastWanted(h, countPotions(h.inv, p => POTIONS[p].life !== 'none'))) startCast(h.readied, false);
  updateCast(dt);
  h.skillCd = Math.max(0, h.skillCd - dt);
  if (takeSkill() || (!manual && autoSkillWanted(h))) useSkill();
  h.shieldFx.visible = h.manaShield;
  if (h.manaShield) h.shieldFx.material.opacity = .35 + .1 * Math.sin(G.now * 4);
  if (!manual && h.drink <= 0 && h.atkT < 0) {
    const src = autoDrink(h);
    if (src && 'belt' in src) drinkFromBelt(src.belt);
    else if (src) { removeFromGrid(h.inv.pack, src.pack); if (src.pack.kind === 'potion') drinkPotion(src.pack.potion); }
  }
  h.drink -= dt;
  if (atk && h.cd <= 0 && h.atkT < 0 && h.flinch <= 0 && !h.cast) { if (faceT !== null) h.face = faceT; startAttack(); }
  const attacking = h.atkT >= 0;
  const sp = (manual ? 4.3 : 4.0) * (h.slowT > 0 ? .6 : 1) * (attacking || h.cast ? .3 : 1) * (h.drink > 0 ? .5 : 1) * (h.flinch > 0 ? .3 : 1);
  h.vx = damp(h.vx, mx * sp, 14, dt); h.vz = damp(h.vz, mz * sp, 14, dt);
  h.x += (h.vx + h.kx) * dt; h.z += (h.vz + h.kz) * dt; h.kx *= Math.exp(-9 * dt); h.kz *= Math.exp(-9 * dt);
  const spd = Math.hypot(h.vx, h.vz);
  if (!attacking) { let want: number | null = null; if (faceT !== null && (spd < 1 || (h.goal && h.goal.kind === 'mon' && Math.hypot(h.goal.ref.x - h.x, h.goal.ref.z - h.z) < 3.5))) want = faceT; else if (spd > .3) want = Math.atan2(h.vx, h.vz); if (want !== null) h.face += wrapA(want - h.face) * Math.min(1, 14 * dt); }
  // attack anim
  if (attacking && h.d.weaponKind === 'bow') {
    // Bow: draw the string back, release at 60 % of the class's bow time (no swing trail).
    h.atkT += dt; const k = Math.min(1, h.atkT / h.d.attackTime);
    const draw = Math.min(1, k / .6);
    h.armR.rotation.x = lerp(-.4, -1.55, draw); h.shR.rotation.y = lerp(0, .35, draw); h.torso.rotation.y = lerp(0, -.35, draw);
    h.sword.rotation.x = PI / 2;
    if (!h.hitDone && k >= .6) { h.hitDone = true; h.face = bowAim(h); fireArrow(h, h.face); }
    if (k >= 1) h.atkT = -1;
    h.trail.visible = false;
  } else if (attacking) {
    // The 0.42 s swing animation speeds up when attack-speed items make the attack faster than that.
    h.atkT += dt * Math.max(1, .42 / h.d.attackTime); const t = h.atkT;
    let sw: number, ax: number, wx: number, tw: number;
    if (t < .1) { const k = t / .1; sw = lerp(0, -1.7, k); ax = lerp(-.4, -1.45, k); wx = lerp(PI / 2, PI, k); tw = lerp(0, -.5, k); trailMat.uniforms.uA.value = 0; }
    else if (t < .22) { const k = 1 - Math.pow(1 - (t - .1) / .12, 2); sw = lerp(-1.7, 1.5, k); ax = -1.45; wx = PI; tw = lerp(-.5, .5, k); trailMat.uniforms.uA.value = 1; if (!h.hitDone && k > .4) { h.hitDone = true; heroHitCheck(); } }
    else { const k = Math.min(1, (t - .22) / .2); sw = lerp(1.5, 0, k); ax = lerp(-1.45, -.4, k); wx = lerp(PI, PI / 2, k); tw = lerp(.5, 0, k); trailMat.uniforms.uA.value = Math.max(0, 1 - k * 2.5); if (k >= 1) h.atkT = -1; }
    h.shR.rotation.y = sw; h.armR.rotation.x = ax; h.sword.rotation.x = wx; h.torso.rotation.y = tw;
    const ang = sw + tw; trailMat.uniforms.uCur.value = Math.atan2(-Math.cos(ang), Math.sin(ang));
    h.trail.visible = true;
  } else { h.trail.visible = false; h.shR.rotation.y = damp(h.shR.rotation.y, 0, 10, dt); h.torso.rotation.y = damp(h.torso.rotation.y, 0, 10, dt); }
  walkAnim(dt, spd);
  if (h.drink > 0) { h.armR.rotation.x = -2.2; h.shR.rotation.y = .6; }
  // Casting: sword arm raised overhead.
  if (h.cast) { h.armR.rotation.x = damp(h.armR.rotation.x, -2.7, 16, dt); h.shR.rotation.y = damp(h.shR.rotation.y, .3, 16, dt); }
  h.body.rotation.x = h.flinch > 0 ? -.35 * (h.flinch / .28) : damp(h.body.rotation.x, attacking ? .12 : 0, 10, dt);
  // interactions
  for (const c of G.L.chests) if (!c.open && Math.hypot(c.x - h.x, c.z - h.z) < 1.5) openChest(c);
  // The stash and the townsfolk open when the player walks into them (never in AUTO); again only after stepping away.
  const st = G.L.stash, npc = G.L.npcs.find(n => Math.hypot(n.x - h.x, n.z - h.z) < 1.5);
  const near = st && Math.hypot(st.x - h.x, st.z - h.z) < 1.9 ? 'stash' : npc?.id ?? null;
  if (near && near !== atTrade && manual) { if (near === 'stash') openPanel('stash'); else openNpc(near); }
  atTrade = near;
  const ld = G.L.lockedDoor;
  if (G.L.locked && h.key && ld && Math.hypot(ld.x - h.x, ld.z - h.z) < 2.2) unlockDoor();
  // Exits (SPEC §11, §13): stepping onto stairs, a town entrance or a portal leaves the level. With a grave pile still
  // here, the first step only warns; stepping on again leaves. AUTO uses only the exit it is heading for, and after a
  // warning leaves once it has stood there 2 s.
  const L = G.L;
  const ex = L.exits.find(e => e.open && !(e.kind === 'down' && L.locked) && Math.abs(h.x - e.x) < e.r && Math.abs(h.z - e.z) < e.r) ?? null;
  if (ex && (manual || (h.goal?.kind === 'exit' && h.goal.ref === ex))) {
    const stepped = ex !== h.onExit;
    if (stepped && L.graves.length && !L.descendWarned) {
      L.descendWarned = true; h.stairsT = 0;
      toast('YOUR BELONGINGS REMAIN HERE', 'STEP ON AGAIN TO LEAVE');
    } else if (stepped || (!manual && (h.stairsT += dt) > 2)) {
      h.descend = .001;
      if (ex.kind === 'portal') SFX.cast(); else SFX.descend();
      G.transition = { t: 0, kind: 'travel', exit: ex };
    }
  }
  h.onExit = ex;
  const rid = G.L.roomId[clamp(Math.round(h.z / T), 0, G.L.H - 1) * G.L.W + clamp(Math.round(h.x / T), 0, G.L.W - 1)]; if (rid >= 0) G.L.rooms[rid].visited = true;
}
function walkAnim(dt: number, spd: number): void {
  const h = G.hero, amt = clamp(spd / 3.5, 0, 1);
  const prev = Math.sin(h.phase); h.phase += dt * (2 + spd * 2.6); const s = Math.sin(h.phase);
  if (amt > .3 && Math.sign(prev) !== Math.sign(s)) SFX.step(.8);
  h.legs[0].rotation.x = s * .7 * amt; h.legs[1].rotation.x = -s * .7 * amt;
  h.body.position.y = Math.abs(s) * .055 * amt + Math.sin(G.now * 2) * .008;
  if (h.atkT < 0 && h.drink <= 0 && !h.cast) h.armR.rotation.x = damp(h.armR.rotation.x, -.35 - s * .35 * amt, 12, dt);
  h.armL.rotation.z = Math.sin(h.phase) * .09 * amt + Math.sin(G.now * 1.3) * .03;
  h.armL.rotation.x = -2.3 + Math.cos(h.phase * 2) * .06 * amt;
  h.torch.rotation.x = 2.3 - Math.cos(h.phase * 2) * .06 * amt;
  h.cloak.rotation.x = damp(h.cloak.rotation.x, -spd * .09, 6, dt) + Math.sin(G.now * 2.2) * .01;
  h.head.rotation.z = Math.sin(h.phase) * .04 * amt;
}
