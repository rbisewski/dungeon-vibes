/**
 * Touch support for the UI. `touchUi` follows the last pointer used (a touch screen, or a mouse on a hybrid laptop),
 * starting from what the device reports. On touch, a long press stands in for the right-click.
 */
import { signal } from '@preact/signals';

export const touchUi = signal(matchMedia('(hover: none)').matches);

const syncRoot = (): void => { document.documentElement.classList.toggle('touch', touchUi.value); };
syncRoot();
touchUi.subscribe(syncRoot);
addEventListener('pointerdown', e => { touchUi.value = e.pointerType !== 'mouse'; }, { capture: true });
// The browser's own long-press menu would fire a second "right-click" on top of `pressable`'s hold.
addEventListener('contextmenu', e => { if (touchUi.value) { e.preventDefault(); e.stopPropagation(); } }, { capture: true });

/** Keyboard/mouse or touch wording for a hint. */
export const hint = (keys: string, touch: string): string => (touchUi.value ? touch : keys);

/** How long a finger has to stay down for a hold, and how far it may drift before the press is dropped (a scroll). */
const HOLD_MS = 420, SLOP = 12;

export interface Press { x: number; y: number; el: HTMLElement; touch: boolean }

let pending: { id: number; p: Press; timer: number } | null = null;
function cancel(): void { if (pending) { clearTimeout(pending.timer); pending = null; } }

/**
 * Event props for a control with a primary action (`tap`) and a secondary one (`hold`). A mouse taps with the left
 * button on press and holds with a right-click; a finger taps on release, or holds by staying down `HOLD_MS`.
 */
export function pressable(tap: (p: Press) => void, hold?: (p: Press) => void) {
  return {
    onPointerDown(e: PointerEvent) {
      const p: Press = { x: e.clientX, y: e.clientY, el: e.currentTarget as HTMLElement, touch: e.pointerType !== 'mouse' };
      if (!p.touch) { if (e.button === 0) tap(p); return; }
      cancel();
      const timer = hold ? window.setTimeout(() => { pending = null; navigator.vibrate?.(15); hold(p); }, HOLD_MS) : 0;
      pending = { id: e.pointerId, p, timer };
    },
    onPointerMove(e: PointerEvent) {
      if (pending?.id === e.pointerId && Math.hypot(e.clientX - pending.p.x, e.clientY - pending.p.y) > SLOP) cancel();
    },
    onPointerUp(e: PointerEvent) {
      if (pending?.id !== e.pointerId) return;
      const { p } = pending;
      cancel();
      tap(p);
    },
    onPointerCancel: cancel,
    onContextMenu(e: MouseEvent) {
      e.preventDefault();
      hold?.({ x: e.clientX, y: e.clientY, el: e.currentTarget as HTMLElement, touch: false });
    },
  };
}
