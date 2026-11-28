import { useEffect, useRef } from 'preact/hooks';
import { queueCast, queueSkill, setStick, setTouchAttack } from '../core/input';
import { potionIcon, skillIcon, spellIcon } from '../art/itemIcons';
import { quickDrink } from './actions';
import { pickupNearest } from '../world/groundItems';
import { hud, openPanels } from './store';
import { touchUi } from './touch';

/** Stick radius in CSS px; the knob stops at the rim and the base follows a finger that goes further. */
const RADIUS = 56;
/** Deflection (fraction of the radius) below which the hero stands still, and from which on he runs at full speed. */
const DEAD = 0.18, FULL = 0.6;

/**
 * A floating stick: a finger put down anywhere on the game view steers from that point. Between touches a faint stick
 * rests at the bottom left to show where it lives.
 */
function Stick() {
  const base = useRef<HTMLDivElement>(null), knob = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const c = document.getElementById('c')!;
    let id: number | null = null, ox = 0, oy = 0;
    const show = (x: number, y: number, kx: number, ky: number): void => {
      const b = base.current!, k = knob.current!;
      b.classList.add('on');
      b.style.left = `${x}px`; b.style.top = `${y}px`; b.style.bottom = 'auto';
      k.style.transform = `translate(${kx}px,${ky}px)`;
    };
    const release = (): void => {
      id = null;
      setStick(0, 0);
      const b = base.current, k = knob.current;
      if (b && k) { b.classList.remove('on'); b.style.left = b.style.top = b.style.bottom = ''; k.style.transform = ''; }
    };
    const down = (e: PointerEvent): void => {
      if (e.pointerType === 'mouse' || id !== null) return;
      id = e.pointerId; ox = e.clientX; oy = e.clientY;
      c.setPointerCapture(id);
      show(ox, oy, 0, 0);
    };
    const move = (e: PointerEvent): void => {
      if (e.pointerId !== id) return;
      let dx = e.clientX - ox, dy = e.clientY - oy;
      const d = Math.hypot(dx, dy);
      if (d > RADIUS) { ox += dx * (1 - RADIUS / d); oy += dy * (1 - RADIUS / d); dx = e.clientX - ox; dy = e.clientY - oy; }
      const m = Math.min(d, RADIUS) / RADIUS, k = m < DEAD ? 0 : Math.min(1, (m - DEAD) / (FULL - DEAD)) / (d || 1);
      setStick(dx * k, -dy * k);
      show(ox, oy, dx, dy);
    };
    const up = (e: PointerEvent): void => { if (e.pointerId === id) release(); };
    c.addEventListener('pointerdown', down);
    c.addEventListener('pointermove', move);
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    return () => {
      c.removeEventListener('pointerdown', down);
      c.removeEventListener('pointermove', move);
      c.removeEventListener('pointerup', up);
      c.removeEventListener('pointercancel', up);
      release();
    };
  }, []);
  return <div id="stick" ref={base}><div ref={knob} /></div>;
}

/** Attack while held; the button keeps the finger even if it slides off. */
function AttackButton() {
  const set = (e: PointerEvent, down: boolean): void => {
    const el = e.currentTarget as HTMLElement;
    if (down) el.setPointerCapture(e.pointerId);
    el.classList.toggle('down', down);
    setTouchAttack(down);
  };
  useEffect(() => () => setTouchAttack(false), []);
  return (
    <div id="tAtk" class="tBtn well disp" onPointerDown={e => set(e, true)} onPointerUp={e => set(e, false)} onPointerCancel={e => set(e, false)}>
      ATTACK
    </div>
  );
}

/** Thumb buttons for a touch screen, bottom right: attack, class skill, readied spell, pick up and a healing potion. */
function Buttons() {
  const sk = skillIcon(hud.skill.value), cd = hud.skillCd.value, id = hud.readied.value, sp = id ? spellIcon(id) : null;
  const pot = hud.nextLife.value, pi = pot ? potionIcon(pot) : null;
  return (
    <div id="touchBtns">
      <AttackButton />
      <div id="tSkill" class={'tBtn well' + (cd > 0 ? ' cooling' : '')} onPointerDown={queueSkill}>
        <img src={sk.src} width={sk.w * 2} height={sk.h * 2} alt="" draggable={false} />
        {cd > 0 && <div class="sweep" style={{ background: `conic-gradient(rgba(0,0,0,.72) ${(cd * 360).toFixed(1)}deg, transparent 0)` }} />}
      </div>
      <div id="tCast" class={'tBtn well' + (sp && !hud.readyOk.value ? ' low' : '') + (sp ? '' : ' none')} onPointerDown={queueCast}>
        {sp ? <img src={sp.src} width={sp.w * 2} height={sp.h * 2} alt="" draggable={false} /> : <span class="disp">SPELL</span>}
      </div>
      <div id="tGrab" class={'tBtn well disp' + (hud.canPickup.value ? ' ready' : '')} onPointerDown={pickupNearest}>
        PICK<br />UP
      </div>
      <div id="tHeal" class={'tBtn well' + (pi ? '' : ' none')} onPointerDown={() => quickDrink('life')}>
        {pi && <img src={pi.src} width={pi.w * 2} height={pi.h * 2} alt="" draggable={false} />}
        <span class="potCount">{hud.potLife.value}</span>
      </div>
    </div>
  );
}

/** On-screen controls, shown on touch screens while no panel is open. */
export function TouchControls() {
  if (!touchUi.value || openPanels.value.length) return null;
  return <><Stick /><Buttons /></>;
}
