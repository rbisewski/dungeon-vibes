import { useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { G, STASH_H, STASH_W } from '../game/state';
import { itemAt, itemSize, meetsReq, type Item } from '../rules/inventory';
import { clickStash, closePanel, depositGold, held, invVersion, stashToPack, withdrawGold } from './actions';
import { attrs, CELL, cellOf, Desc, describe, Icon } from './InventoryPanel';
import { Panel } from './Panel';
import { hint, pressable } from './touch';

/**
 * The stash (SPEC §13.1): a 10×10 grid on the left, the inventory on the right. Click to pick up or place (with
 * swap); right-click or X (a hold on touch) moves an item across. Gold is one counter: deposit or withdraw all of it.
 */
export function StashPanel() {
  void invVersion.value;
  const g = G.stash.grid;
  const [hover, setHover] = useState<Item | null>(null);
  const box = (x: number, y: number, w: number, h: number): JSX.CSSProperties => ({ left: x * CELL, top: y * CELL, width: w * CELL - 1, height: h * CELL - 1 });
  const shown = hover && g.items.some(p => p.item === hover) ? hover : null;

  return (
    <Panel id="stashPanel" side="left" title="STASH" close={() => closePanel('stash')} closeKeys="Esc"
      foot={hint('CLICK MOVES · RIGHT-CLICK SENDS AN ITEM ACROSS · ESC CLOSE', 'TAP MOVES · HOLD SENDS AN ITEM ACROSS')}>
      <div class="goldLine">
        <span class="label">GOLD</span>
        <span class="val well">{G.stash.gold}</span>
        <span style={{ flex: 1 }} />
        <button class="btn sm" onClick={depositGold} disabled={!G.hero.gold}>DEPOSIT</button>
        <button class="btn sm" onClick={withdrawGold} disabled={!G.stash.gold}>WITHDRAW</button>
      </div>
      <div class="grid" style={{ width: STASH_W * CELL - 1, height: STASH_H * CELL - 1 }}
        {...pressable(
          p => { const [x, y] = cellOf(p.el, p.x, p.y); setHover(itemAt(g, x, y)?.item ?? null); clickStash(x, y); },
          p => { const [x, y] = cellOf(p.el, p.x, p.y), it = itemAt(g, x, y)?.item; if (it && !held.value) stashToPack(it); },
        )}
        onMouseMove={e => { const [x, y] = cellOf(e.currentTarget, e.clientX, e.clientY); setHover(itemAt(g, x, y)?.item ?? null); }}
        onMouseLeave={() => setHover(null)}>
        {g.items.map(p => {
          const s = itemSize(p.item);
          return (
            <div key={p.item.uid} class={'item' + (meetsReq(p.item, attrs()) ? '' : ' bad')} style={box(p.x, p.y, s.w, s.h)}>
              <Icon it={p.item} />
            </div>
          );
        })}
      </div>
      <Desc lines={shown ? describe(shown) : null} empty={hint('HOVER AN ITEM TO SEE IT', 'TAP AN ITEM TO TAKE IT')} />
    </Panel>
  );
}
