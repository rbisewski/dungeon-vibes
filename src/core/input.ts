import { G } from '../game/state';

const keys = new Set<string>();
let lastInput = -1e9, atkQueued = false, padAtkPrev = false, castQueued = false, padCastPrev = false, skillQueued = false, padSkillPrev = false;
/** On-screen stick (screen space, y up, length ≤ 1) and the held attack button (touch controls). */
let stickX = 0, stickY = 0, touchAtk = false;
/** Belt slots requested by hotkeys 1–8 or clicks, consumed by the next simulation step. */
const beltQueue: number[] = [];
const MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

addEventListener('keydown', e => {
  // UI handlers claim their keys with preventDefault; nothing reaches the game while a panel pauses it.
  if (e.defaultPrevented || G.paused) return;
  if (MOVE_KEYS.includes(e.code) || e.code === 'Space') {
    e.preventDefault();
    keys.add(e.code);
    lastInput = G.now;
    if (e.code === 'Space') atkQueued = true;
  } else if (e.code === 'KeyR' && !e.repeat) {
    e.preventDefault();
    queueSkill();
  } else if (e.code === 'KeyQ' && !e.repeat) {
    e.preventDefault();
    queueCast();
  } else if (/^Digit[1-8]$/.test(e.code) && !e.repeat) {
    e.preventDefault();
    queueBelt(+e.code.slice(5) - 1);
  }
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

/** Requests using a belt slot (0-based). Ignored while paused. Does not take control from AUTO. */
export function queueBelt(slot: number): void { if (!G.paused) beltQueue.push(slot); }
export function takeBeltPresses(): number[] { return beltQueue.splice(0); }

/** Drops held keys, the touch stick, a queued attack and queued belt uses (used when a panel opens so the hero doesn't keep walking). */
export function resetInput(): void { keys.clear(); stickX = stickY = 0; touchAtk = false; atkQueued = false; castQueued = false; skillQueued = false; beltQueue.length = 0; }

/** Requests the class skill / a cast of the readied spell (keyboard, touch); takes control from AUTO. */
export function queueSkill(): void { if (!G.paused) { skillQueued = true; lastInput = G.now; } }
export function queueCast(): void { if (!G.paused) { castQueued = true; lastInput = G.now; } }

/** The on-screen stick: screen-space direction with y up, length 0–1 (0, 0 when released). */
export function setStick(x: number, y: number): void { stickX = x; stickY = y; }
/** The on-screen attack button: attacks like a held Space while down. */
export function setTouchAttack(down: boolean): void {
  if (down && !G.paused) { atkQueued = true; lastInput = G.now; }
  touchAtk = down;
}

/** The class skill was requested (R / gamepad LB) since the last call. */
export function takeSkill(): boolean { const s = skillQueued; skillQueued = false; return s; }

/** A cast of the readied spell was requested (Q / gamepad RB) since the last call. */
export function takeCast(): boolean { const c = castQueued; castQueued = false; return c; }

export interface InputState { mx: number; mz: number; atk: boolean }

/** Reads keyboard, the touch controls and gamepads into a world-space move vector (isometric) and an attack edge. */
export function readInput(): InputState {
  let ix = 0, iy = 0, atk = atkQueued;
  atkQueued = false;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) iy += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) iy -= 1;
  ix += stickX; iy += stickY;
  if (ix || iy) lastInput = G.now;
  if (keys.has('Space') || touchAtk) { atk = true; lastInput = G.now; }
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of pads) {
    if (!p) continue;
    const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
    if (Math.hypot(ax, ay) > 0.25) { ix += ax; iy -= ay; lastInput = G.now; }
    if (p.buttons[12]?.pressed) { iy += 1; lastInput = G.now; }
    if (p.buttons[13]?.pressed) { iy -= 1; lastInput = G.now; }
    if (p.buttons[14]?.pressed) { ix -= 1; lastInput = G.now; }
    if (p.buttons[15]?.pressed) { ix += 1; lastInput = G.now; }
    const b = !!(p.buttons[0]?.pressed || p.buttons[2]?.pressed);
    if (b && !padAtkPrev) atk = true;
    if (b) lastInput = G.now;
    padAtkPrev = b;
    const rb = !!p.buttons[5]?.pressed;
    if (rb && !padCastPrev) { castQueued = true; lastInput = G.now; }
    padCastPrev = rb;
    const lb = !!p.buttons[4]?.pressed;
    if (lb && !padSkillPrev) { skillQueued = true; lastInput = G.now; }
    padSkillPrev = lb;
  }
  const l = Math.hypot(ix, iy);
  if (l > 1) { ix /= l; iy /= l; }
  return { mx: (ix - iy) * 0.7071, mz: (-ix - iy) * 0.7071, atk };
}

/** Debug only: `?auto` in the URL lets AUTO play the hero whenever the player has left it alone for 4 s (SPEC §14). */
export const AUTO_PLAY = new URLSearchParams(location.search).has('auto');

/** The player has control, unless AUTO_PLAY is on and they gave no input in the last 4 s of game time. */
export const manualActive = (): boolean => !AUTO_PLAY || G.now - lastInput < 4;
