import * as THREE from 'three';
import { PI, R, TAU, ri, rr } from '../core/math';
import { mkC } from './canvas';

function ctex(c: HTMLCanvasElement, srgb = true, rep = true): THREE.CanvasTexture { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; }
function speckle(g: CanvasRenderingContext2D, w: number, h: number, n: number, a: number) { for (let i = 0; i < n; i++) { const v = R() < .5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${R() * a})`; g.fillRect(R() * w | 0, R() * h | 0, 1 + (R() * 2 | 0), 1 + (R() * 2 | 0)); } }
function crack(g: CanvasRenderingContext2D, x: number, y: number, n: number, w: number) { g.strokeStyle = 'rgba(8,6,5,.75)'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); let a = R() * TAU; for (let i = 0; i < n; i++) { a += rr(-.8, .8); x += Math.cos(a) * rr(4, 9); y += Math.sin(a) * rr(4, 9); g.lineTo(x, y); } g.stroke(); }
function texWall() {
  const S = 256, c = mkC(S, S), g = c.getContext('2d')!;
  g.fillStyle = '#151413'; g.fillRect(0, 0, S, S);
  const rows = 4, rh = S / rows;
  for (let r = 0; r < rows; r++) {
    let x = -rr(0, 60);
    while (x < S) {
      const w = rr(46, 92), v = ri(70, 112), warm = ri(0, 9);
      for (const ox of [-S, 0, S]) {
        const bx = x + ox, by = r * rh, m = 3;
        g.fillStyle = `rgb(${v + warm},${v + (warm >> 1)},${v - 7})`;
        g.beginPath(); g.moveTo(bx + m + rr(0, 3), by + m + rr(0, 2)); g.lineTo(bx + w - m - rr(0, 3), by + m + rr(0, 2)); g.lineTo(bx + w - m - rr(0, 2), by + rh - m - rr(0, 3)); g.lineTo(bx + m + rr(0, 2), by + rh - m - rr(0, 3)); g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,235,210,.09)'; g.fillRect(bx + m + 2, by + m + 1, w - 2 * m - 4, 3);
        g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(bx + m + 1, by + rh - m - 4, w - 2 * m - 2, 3);
        for (let k = 0; k < 4; k++) { g.fillStyle = `rgba(${R() < .5 ? 0 : 60},${R() < .5 ? 0 : 50},0,${R() * .12})`; g.beginPath(); g.arc(bx + rr(8, w - 8), by + rr(8, rh - 8), rr(4, 14), 0, TAU); g.fill(); }
      }
      x += w;
    }
  }
  speckle(g, S, S, 6000, .16);
  for (let i = 0; i < 6; i++) crack(g, R() * S, R() * S, ri(4, 10), 1.2);
  for (let i = 0; i < 420; i++) { const x = R() * S, y = S - Math.pow(R(), 2.2) * 80; g.fillStyle = `rgba(${ri(35, 60)},${ri(66, 92)},${ri(28, 40)},${R() * .4})`; g.fillRect(x, y, ri(1, 4), ri(1, 4)); }
  return c;
}
function texFloor() {
  const S = 512, c = mkC(S, S), g = c.getContext('2d')!;
  g.fillStyle = '#100f0e'; g.fillRect(0, 0, S, S);
  const split = (x: number, y: number, w: number, h: number, d: number, out: number[][]): void => {
    if (d >= 3 || (d >= 1 && R() < .3) || w < 80 || h < 80) { out.push([x, y, w, h]); return; }
    if (w > h || (w === h && R() < .5)) { const s = Math.round(w * rr(.38, .62)); split(x, y, s, h, d + 1, out); split(x + s, y, w - s, h, d + 1, out); }
    else { const s = Math.round(h * rr(.38, .62)); split(x, y, w, s, d + 1, out); split(x, y + s, w, h - s, d + 1, out); }
  };
  for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) {
    const rects: number[][] = []; split(tx * 256, ty * 256, 256, 256, 0, rects);
    for (const [x, y, w, h] of rects) {
      const m = 4, v = ri(58, 92);
      g.fillStyle = `rgb(${v + 5},${v + 2},${v - 4})`;
      g.beginPath(); g.moveTo(x + m + rr(0, 4), y + m + rr(0, 4)); g.lineTo(x + w - m - rr(0, 4), y + m + rr(0, 4)); g.lineTo(x + w - m - rr(0, 4), y + h - m - rr(0, 4)); g.lineTo(x + m + rr(0, 4), y + h - m - rr(0, 4)); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,240,215,.07)'; g.fillRect(x + m + 2, y + m + 2, w - 2 * m - 4, 3);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + m + 2, y + h - m - 5, w - 2 * m - 4, 3);
      const gr = g.createRadialGradient(x + w / 2, y + h / 2, 2, x + w / 2, y + h / 2, Math.max(w, h) * .6);
      gr.addColorStop(0, 'rgba(255,240,220,.05)'); gr.addColorStop(1, 'rgba(0,0,0,.18)'); g.fillStyle = gr; g.fillRect(x, y, w, h);
      if (R() < .35) crack(g, x + rr(10, w - 10), y + rr(10, h - 10), ri(4, 9), 1.4);
      if (R() < .4) for (let k = 0; k < 90; k++) { const e = ri(0, 3); const px = e < 2 ? x + rr(0, w) : x + (e === 2 ? rr(0, 6) : w - rr(0, 6)); const py = e >= 2 ? y + rr(0, h) : y + (e === 0 ? rr(0, 6) : h - rr(0, 6)); g.fillStyle = `rgba(${ri(38, 58)},${ri(70, 96)},${ri(26, 38)},${rr(.3, .8)})`; g.fillRect(px, py, ri(1, 4), ri(1, 4)); }
    }
  }
  speckle(g, S, S, 9000, .14);
  return c;
}
/** Cave rock (SPEC §12.3): rough blocks of rock in rough strata, without mortar courses, cracked, darker than brick. */
function texRock() {
  const S = 256, c = mkC(S, S), g = c.getContext('2d')!;
  g.fillStyle = '#1a1714'; g.fillRect(0, 0, S, S);
  for (let y = 0; y < S;) {
    const bh = ri(26, 52);
    for (let x = -ri(0, 40); x < S;) {
      const bw = ri(34, 90), v = ri(48, 80), tilt = rr(-5, 5), hasCrack = R() < .5;
      const pts: [number, number][] = [
        [rr(2, 8), rr(2, 7) + tilt], [bw * rr(.4, .6), rr(0, 4)], [bw - rr(2, 8), rr(2, 7) - tilt], [bw - rr(0, 5), bh * rr(.4, .6)],
        [bw - rr(2, 8), bh - rr(2, 6) - tilt], [bw * rr(.4, .6), bh - rr(0, 4)], [rr(2, 8), bh - rr(2, 6) + tilt], [rr(0, 5), bh * rr(.4, .6)],
      ];
      const cx = rr(8, bw - 8), cy = rr(6, bh - 6), seed = R();
      // blocks crossing an edge are painted again one texture over, so the texture tiles
      for (const ox of x < 0 ? [x, x + S] : x + bw > S ? [x, x - S] : [x]) for (const oy of y + bh > S ? [y, y - S] : [y]) {
        g.fillStyle = `rgb(${v + 4},${v + 1},${v - 3})`;
        g.beginPath(); pts.forEach(([px, py], i) => (i ? g.lineTo(ox + px, oy + py) : g.moveTo(ox + px, oy + py))); g.closePath(); g.fill();
        // a lit upper face and a shadowed underside on each block
        g.fillStyle = 'rgba(255,235,205,.06)'; g.fillRect(ox + 6, oy + 5, bw - 12, 4);
        g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(ox + 6, oy + bh - 9, bw - 12, 4);
        if (hasCrack) { g.strokeStyle = 'rgba(8,6,5,.75)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(ox + cx, oy + cy); g.lineTo(ox + cx + (seed - .5) * 20, oy + cy + 8); g.lineTo(ox + cx + (seed - .3) * 14, oy + cy + 16); g.stroke(); }
      }
      x += bw;
    }
    y += bh;
  }
  for (let k = 0; k < 160; k++) { g.fillStyle = `rgba(${ri(40, 60)},${ri(56, 80)},${ri(30, 42)},${rr(.2, .55)})`; g.fillRect(R() * S, R() * S, ri(1, 4), ri(1, 3)); }
  speckle(g, S, S, 7000, .18);
  return c;
}
/** Cave floor (SPEC §12.3): packed earth with gravel, pebbles and the odd flat stone. */
function texEarth() {
  const S = 256, c = mkC(S, S), g = c.getContext('2d')!;
  g.fillStyle = '#3a3128'; g.fillRect(0, 0, S, S);
  for (let k = 0; k < 60; k++) {
    const x = R() * S, y = R() * S, r = rr(14, 40), gr = g.createRadialGradient(x, y, 1, x, y, r), v = ri(-14, 14);
    gr.addColorStop(0, `rgba(${62 + v},${52 + v},${42 + v},.55)`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  for (let k = 0; k < 9; k++) {
    const x = R() * S, y = R() * S, rw = rr(10, 22), rh = rw * rr(.5, .8), v = ri(70, 96);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(x + 2, y + 3, rw, rh, R() * PI, 0, TAU); g.fill();
    g.fillStyle = `rgb(${v},${v - 4},${v - 10})`; g.beginPath(); g.ellipse(x, y, rw, rh, R() * PI, 0, TAU); g.fill();
  }
  for (let k = 0; k < 700; k++) { const v = ri(50, 110), s = rr(1, 3.2); g.fillStyle = `rgba(${v},${v - 6},${v - 12},${rr(.5, .9)})`; g.beginPath(); g.ellipse(R() * S, R() * S, s, s * rr(.6, 1), R() * PI, 0, TAU); g.fill(); }
  speckle(g, S, S, 9000, .16);
  return c;
}
function texWood() {
  const S = 128, c = mkC(S, S), g = c.getContext('2d')!;
  g.fillStyle = '#3a2616'; g.fillRect(0, 0, S, S);
  const pw = S / 4;
  for (let p = 0; p < 4; p++) {
    const v = ri(70, 100); g.fillStyle = `rgb(${v},${v * .66 | 0},${v * .4 | 0})`; g.fillRect(p * pw + 1, 0, pw - 2, S);
    for (let k = 0; k < 9; k++) { g.strokeStyle = `rgba(30,18,8,${rr(.2, .5)})`; g.lineWidth = 1; g.beginPath(); const x0 = p * pw + rr(3, pw - 3); for (let y = 0; y <= S; y += 8) g.lineTo(x0 + Math.sin(y * .08 + k) * 1.5, y); g.stroke(); }
    g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(p * pw, 0, 2, S);
  }
  speckle(g, S, S, 900, .15);
  return c;
}
function texWeb() {
  const S = 128, c = mkC(S, S), g = c.getContext('2d')!;
  g.strokeStyle = 'rgba(230,230,240,.85)'; g.lineWidth = 1;
  const ax = 64, ay = 0, spokes: number[] = [];
  for (let i = 0; i <= 8; i++) { const a = PI * .08 + i / 8 * PI * .84; spokes.push(a); g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + Math.cos(a) * 130, ay + Math.sin(a) * 130); g.stroke(); }
  for (let r = 14; r < 120; r += rr(9, 15)) { g.beginPath(); spokes.forEach((a, i) => { const rj = r + rr(-3, 3); const x = ax + Math.cos(a) * rj, y = ay + Math.sin(a) * rj; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); }
  return c;
}
function texRune() {
  const S = 256, c = mkC(S, S), g = c.getContext('2d')!;
  g.strokeStyle = '#fff'; g.lineCap = 'round';
  g.lineWidth = 4; g.beginPath(); g.arc(128, 128, 118, 0, TAU); g.stroke();
  g.lineWidth = 2.5; g.beginPath(); g.arc(128, 128, 96, 0, TAU); g.stroke();
  g.beginPath(); g.arc(128, 128, 40, 0, TAU); g.stroke();
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; g.save(); g.translate(128 + Math.cos(a) * 107, 128 + Math.sin(a) * 107); g.rotate(a + PI / 2); g.lineWidth = 2; g.beginPath(); for (let k = 0; k < 3; k++) { g.moveTo(rr(-6, 6), rr(-7, 7)); g.lineTo(rr(-6, 6), rr(-7, 7)); } g.stroke(); g.restore(); }
  g.lineWidth = 2.5; g.beginPath(); for (let i = 0; i <= 5; i++) { const a = -PI / 2 + i * (TAU * 2 / 5); const x = 128 + Math.cos(a) * 92, y = 128 + Math.sin(a) * 92; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
  return c;
}
function texGrate() {
  const S = 128, c = mkC(S, S), g = c.getContext('2d')!;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = 14 + i * 26, y = 14 + j * 26; const gr = g.createRadialGradient(x + 10, y + 10, 2, x + 10, y + 10, 18); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - 8, y - 8, 36, 36); }
  return c;
}
function texGlow() { const S = 64, c = mkC(S, S), g = c.getContext('2d')!; const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, S, S); return c; }
/**
 * Catacomb masonry (SPEC §12.4): small, worn, pale stones in uneven courses, faded under patches of old lime plaster,
 * with stones fallen out (dark hollows), cracks, grime run down from the joints and dust gathered low down.
 */
function texCryptWall() {
  const S = 256, c = mkC(S, S), g = c.getContext('2d')!;
  g.fillStyle = '#1c1b18'; g.fillRect(0, 0, S, S);
  const rows = 6, rh = S / rows;
  // stones (some missing), painted again one texture over at the edges so the texture tiles
  for (let r = 0; r < rows; r++) {
    for (let x = -rr(0, 40); x < S;) {
      const w = rr(30, 64), v = ri(92, 132), green = ri(0, 6), missing = R() < .15;
      for (const ox of [-S, 0, S]) {
        const bx = x + ox, by = r * rh, m = 2.5;
        if (missing) {
          const gr = g.createLinearGradient(0, by, 0, by + rh);
          gr.addColorStop(0, '#050505'); gr.addColorStop(1, '#17140f');
          g.fillStyle = gr; g.fillRect(bx + 1, by + 1, w - 2, rh - 2);
          continue;
        }
        g.fillStyle = `rgb(${v},${v + green},${v - 6})`;
        g.beginPath(); g.moveTo(bx + m + rr(0, 4), by + m + rr(0, 3)); g.lineTo(bx + w - m - rr(0, 4), by + m + rr(0, 3)); g.lineTo(bx + w - m - rr(0, 3), by + rh - m - rr(0, 4)); g.lineTo(bx + m + rr(0, 3), by + rh - m - rr(0, 4)); g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,250,235,.08)'; g.fillRect(bx + m + 2, by + m + 1, w - 2 * m - 4, 3);
        g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(bx + m + 1, by + rh - m - 4, w - 2 * m - 2, 3);
        // worn, chipped corners
        for (let k = 0; k < 2; k++) { g.fillStyle = 'rgba(20,18,15,.8)'; g.beginPath(); g.arc(bx + (R() < .5 ? m + 2 : w - m - 2), by + (R() < .5 ? m + 2 : rh - m - 2), rr(2, 5), 0, TAU); g.fill(); }
      }
      x += w;
    }
  }
  // patches of faded lime plaster over the stones, their edges flaking
  for (let k = 0; k < 7; k++) {
    const cx = R() * S, cy = R() * S, rx = rr(30, 70), ry = rr(20, 44), v = ri(175, 205), a = rr(.6, .85);
    const pts: [number, number][] = [];
    for (let i = 0; i < 16; i++) { const t = i / 16 * TAU, f = rr(.55, 1.1); pts.push([Math.cos(t) * rx * f, Math.sin(t) * ry * f]); }
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      g.beginPath(); pts.forEach(([px, py], i) => (i ? g.lineTo(ox + cx + px, oy + cy + py) : g.moveTo(ox + cx + px, oy + cy + py))); g.closePath();
      g.fillStyle = `rgba(${v},${v - 5},${v - 16},${a})`; g.fill();
      g.strokeStyle = 'rgba(40,36,30,.5)'; g.lineWidth = 1.5; g.stroke();
    }
  }
  // grime running down from the joints
  for (let k = 0; k < 40; k++) {
    const x = R() * S, y = R() * S, len = rr(20, 90), gr = g.createLinearGradient(0, y, 0, y + len);
    gr.addColorStop(0, `rgba(30,32,22,${rr(.15, .35)})`); gr.addColorStop(1, 'rgba(30,32,22,0)');
    g.fillStyle = gr; g.fillRect(x, y, rr(2, 6), len);
  }
  for (let i = 0; i < 9; i++) crack(g, R() * S, R() * S, ri(5, 12), 1.1);
  speckle(g, S, S, 8000, .18);
  const dust = g.createLinearGradient(0, S * .72, 0, S);
  dust.addColorStop(0, 'rgba(150,140,118,0)'); dust.addColorStop(1, 'rgba(150,140,118,.3)');
  g.fillStyle = dust; g.fillRect(0, S * .72, S, S * .28);
  return c;
}
/** Catacomb floor (SPEC §12.4): pale, worn flagstones under dust, cracked, some with an old carved cross. */
function texCryptFloor() {
  const S = 512, c = mkC(S, S), g = c.getContext('2d')!;
  g.fillStyle = '#161512'; g.fillRect(0, 0, S, S);
  for (let ty = 0; ty < 4; ty++) for (let tx = 0; tx < 4; tx++) {
    const x0 = tx * 128, y0 = ty * 128;
    for (const [x, y, w, h] of R() < .5 ? [[x0, y0, 128, 64], [x0, y0 + 64, 128, 64]] : [[x0, y0, 64, 128], [x0 + 64, y0, 64, 128]]) {
      const m = 3, v = ri(84, 118);
      g.fillStyle = `rgb(${v + 3},${v + 2},${v - 6})`;
      g.beginPath(); g.moveTo(x + m + rr(0, 3), y + m + rr(0, 3)); g.lineTo(x + w - m - rr(0, 3), y + m + rr(0, 3)); g.lineTo(x + w - m - rr(0, 3), y + h - m - rr(0, 3)); g.lineTo(x + m + rr(0, 3), y + h - m - rr(0, 3)); g.closePath(); g.fill();
      g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x + m + 2, y + h - m - 4, w - 2 * m - 4, 3);
      // a worn hollow in the middle, where feet went
      const gr = g.createRadialGradient(x + w / 2, y + h / 2, 2, x + w / 2, y + h / 2, Math.max(w, h) * .6);
      gr.addColorStop(0, 'rgba(0,0,0,.12)'); gr.addColorStop(1, 'rgba(220,210,190,.08)'); g.fillStyle = gr; g.fillRect(x, y, w, h);
      if (R() < .12) { g.strokeStyle = 'rgba(30,26,20,.55)'; g.lineWidth = 3; const cx = x + w / 2, cy = y + h / 2; g.beginPath(); g.moveTo(cx, cy - h * .3); g.lineTo(cx, cy + h * .3); g.moveTo(cx - w * .18, cy - h * .12); g.lineTo(cx + w * .18, cy - h * .12); g.stroke(); }
      if (R() < .4) crack(g, x + rr(8, w - 8), y + rr(8, h - 8), ri(3, 8), 1.2);
    }
  }
  // dust drifts
  for (let k = 0; k < 50; k++) {
    const x = R() * S, y = R() * S, r = rr(20, 60), gr = g.createRadialGradient(x, y, 1, x, y, r);
    gr.addColorStop(0, `rgba(170,160,140,${rr(.08, .18)})`); gr.addColorStop(1, 'rgba(170,160,140,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  speckle(g, S, S, 14000, .14);
  return c;
}
/**
 * Spider-den earth walls (SPEC §12.4): packed soil in soft strata, stones and roots set in it, gouged by digging and
 * by claws, with old silk caught in the hollows. Painted again one texture over at the edges, so it tiles.
 */
function texDenWall() {
  const S = 256, c = mkC(S, S), g = c.getContext('2d')!;
  g.fillStyle = '#3a2a1c'; g.fillRect(0, 0, S, S);
  for (let y = 0; y < S;) {
    const h = ri(14, 34), v = ri(-14, 14);
    g.fillStyle = `rgb(${62 + v},${46 + v},${30 + v})`; g.fillRect(0, y, S, h);
    y += h;
  }
  // soft lumps of lighter and darker soil
  for (let k = 0; k < 70; k++) {
    const x = R() * S, y = R() * S, r = rr(8, 28), v = ri(-22, 22);
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      const gr = g.createRadialGradient(ox + x, oy + y, 1, ox + x, oy + y, r);
      gr.addColorStop(0, `rgba(${70 + v},${52 + v},${34 + v},.6)`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(ox + x - r, oy + y - r, 2 * r, 2 * r);
    }
  }
  // stones set in the earth, lit from above
  for (let k = 0; k < 16; k++) {
    const x = R() * S, y = R() * S, rw = rr(8, 22), rh = rw * rr(.5, .9), a = R() * PI, v = ri(50, 80);
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(ox + x + 1.5, oy + y + 2.5, rw, rh, a, 0, TAU); g.fill();
      g.fillStyle = `rgb(${v},${v - 8},${v - 18})`; g.beginPath(); g.ellipse(ox + x, oy + y, rw, rh, a, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,235,200,.06)'; g.beginPath(); g.ellipse(ox + x - rw * .2, oy + y - rh * .35, rw * .6, rh * .35, a, 0, TAU); g.fill();
    }
  }
  // roots winding down through the soil
  for (let k = 0; k < 9; k++) {
    let x = R() * S, y = R() * S, a = PI / 2 + rr(-.6, .6);
    g.strokeStyle = `rgba(${ri(20, 40)},${ri(14, 24)},10,.85)`; g.lineWidth = rr(1.2, 3);
    g.beginPath(); g.moveTo(x, y);
    for (let i = 0; i < 12; i++) { a += rr(-.5, .5); x += Math.cos(a) * 7; y += Math.sin(a) * 7; g.lineTo(x, y); }
    g.stroke();
  }
  // gouges left by picks and claws
  for (let k = 0; k < 30; k++) {
    const x = R() * S, y = R() * S, a = rr(-.9, -.4) + (R() < .5 ? PI : 0), len = rr(8, 20);
    g.strokeStyle = 'rgba(12,8,4,.6)'; g.lineWidth = rr(1, 2.2);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke();
  }
  // old silk in the hollows
  for (let k = 0; k < 14; k++) {
    const x = R() * S, y = R() * S;
    g.strokeStyle = `rgba(220,215,200,${rr(.08, .2)})`; g.lineWidth = .8;
    for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + rr(-18, 18), y + rr(-18, 18)); g.stroke(); }
  }
  speckle(g, S, S, 5000, .12);
  return c;
}
/** Spider-den floor (SPEC §12.4): dark trodden earth with gravel and stones, and strands of silk across it. */
function texDenFloor() {
  const S = 512, c = mkC(S, S), g = c.getContext('2d')!;
  g.fillStyle = '#2e2218'; g.fillRect(0, 0, S, S);
  for (let k = 0; k < 120; k++) {
    const x = R() * S, y = R() * S, r = rr(16, 50), v = ri(-14, 14), gr = g.createRadialGradient(x, y, 1, x, y, r);
    gr.addColorStop(0, `rgba(${58 + v},${44 + v},${30 + v},.55)`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  for (let k = 0; k < 40; k++) {
    const x = R() * S, y = R() * S, rw = rr(5, 14), rh = rw * rr(.5, .8), a = R() * PI, v = ri(62, 90);
    g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(x + 2, y + 3, rw, rh, a, 0, TAU); g.fill();
    g.fillStyle = `rgb(${v},${v - 6},${v - 14})`; g.beginPath(); g.ellipse(x, y, rw, rh, a, 0, TAU); g.fill();
  }
  for (let k = 0; k < 1400; k++) { const v = ri(36, 76), s = rr(.8, 2.6); g.fillStyle = `rgba(${v},${v - 8},${v - 16},${rr(.5, .9)})`; g.beginPath(); g.ellipse(R() * S, R() * S, s, s * rr(.6, 1), R() * PI, 0, TAU); g.fill(); }
  for (let k = 0; k < 30; k++) {
    g.strokeStyle = `rgba(225,220,205,${rr(.06, .16)})`; g.lineWidth = .8;
    const x = R() * S, y = R() * S; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + rr(-60, 60), y + rr(-60, 60), x + rr(-120, 120), y + rr(-120, 120)); g.stroke();
  }
  speckle(g, S, S, 8000, .1);
  return c;
}
/**
 * Lich's-lair masonry (SPEC §12.4): large dark ashlar blocks above a panelled wooden wainscot (the bottom fifth of the
 * wall), stained and dusty.
 */
function texLairWall() {
  const S = 256, c = mkC(S, S), g = c.getContext('2d')!, wain = S * .78;
  g.fillStyle = '#100e12'; g.fillRect(0, 0, S, S);
  const rows = 3, rh = wain / rows;
  for (let r = 0; r < rows; r++) {
    for (let x = -rr(0, 60); x < S;) {
      const w = rr(70, 120), v = ri(44, 66);
      for (const ox of [-S, 0, S]) {
        const bx = x + ox, by = r * rh, m = 2;
        g.fillStyle = `rgb(${v},${v - 3},${v + 6})`; g.fillRect(bx + m, by + m, w - 2 * m, rh - 2 * m);
        g.fillStyle = 'rgba(255,240,255,.05)'; g.fillRect(bx + m, by + m, w - 2 * m, 3);
        g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(bx + m, by + rh - m - 4, w - 2 * m, 4);
      }
      x += w;
    }
  }
  for (let k = 0; k < 30; k++) { const x = R() * S, y = R() * wain, len = rr(20, 70), gr = g.createLinearGradient(0, y, 0, y + len); gr.addColorStop(0, 'rgba(0,0,0,.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x, y, rr(2, 5), len); }
  for (let i = 0; i < 5; i++) crack(g, R() * S, R() * wain, ri(4, 9), 1);
  // the wainscot: a moulded rail, then panels of dark oak
  g.fillStyle = '#2a1a10'; g.fillRect(0, wain, S, S - wain);
  g.fillStyle = '#4a3020'; g.fillRect(0, wain, S, 6);
  g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, wain + 6, S, 2);
  for (let x = 0; x < S; x += 64) {
    g.fillStyle = '#331f12'; g.fillRect(x + 6, wain + 14, 52, S - wain - 22);
    g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 2; g.strokeRect(x + 6, wain + 14, 52, S - wain - 22);
    g.strokeStyle = 'rgba(255,220,170,.08)'; g.lineWidth = 1; g.strokeRect(x + 8, wain + 16, 48, S - wain - 26);
  }
  speckle(g, S, S, 6000, .14);
  return c;
}
const BOOK_RGB = [[96, 22, 18], [30, 52, 30], [28, 34, 70], [70, 44, 24], [58, 26, 64], [104, 80, 30], [40, 30, 22]];
/**
 * A wall of bookcases (SPEC §12.4), one case per 2 m of wall and 3 m high: oak posts at the sides, a crown and a
 * plinth, six shelves of books in faded bindings with gilt bands, a gap or a leaning book here and there, dust.
 */
function texShelves() {
  const S = 256, c = mkC(S, S), g = c.getContext('2d')!;
  g.fillStyle = '#1a0f08'; g.fillRect(0, 0, S, S);
  const top = 16, bottom = S - 18, n = 6, gap = (bottom - top) / n;
  for (let s = 0; s < n; s++) {
    const y0 = top + s * gap, y1 = y0 + gap - 6;
    g.fillStyle = '#0c0704'; g.fillRect(10, y0, S - 20, gap);
    for (let x = 12; x < S - 14;) {
      const w = ri(5, 12);
      if (R() < .07) { x += ri(8, 20); continue; }
      const h = (gap - 8) * rr(.62, .95), [r, gg, b] = BOOK_RGB[ri(0, BOOK_RGB.length - 1)], v = rr(.7, 1.15), lean = R() < .05;
      g.save(); g.translate(x, y1);
      if (lean) g.rotate(-.25);
      g.fillStyle = `rgb(${r * v | 0},${gg * v | 0},${b * v | 0})`; g.fillRect(0, -h, w, h);
      g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, -h, 1, h);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(w - 1, -h, 1, h);
      if (R() < .6) { g.fillStyle = 'rgba(200,160,70,.7)'; g.fillRect(0, -h + 4, w, 1); g.fillRect(0, -h * .2, w, 1); }
      g.restore();
      x += w + (lean ? 6 : 0);
    }
    // the shelf board, with dust on it
    g.fillStyle = '#3e2616'; g.fillRect(8, y1, S - 16, 6);
    g.fillStyle = 'rgba(170,160,140,.25)'; g.fillRect(8, y1, S - 16, 1);
  }
  // posts (half on each edge, so cases join), crown and plinth
  for (const x of [0, S]) { g.fillStyle = '#3a2414'; g.fillRect(x - 10, 0, 20, S); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x - 10, 0, 2, S); g.fillRect(x + 8, 0, 2, S); }
  g.fillStyle = '#4a2e1a'; g.fillRect(0, 0, S, top); g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, top - 3, S, 3);
  g.fillStyle = '#3a2414'; g.fillRect(0, bottom, S, S - bottom);
  for (let k = 0; k < 4; k++) { const x = R() * S, y = R() * S, gr = g.createRadialGradient(x, y, 1, x, y, 30); gr.addColorStop(0, 'rgba(160,150,130,.18)'); gr.addColorStop(1, 'rgba(160,150,130,0)'); g.fillStyle = gr; g.fillRect(x - 30, y - 30, 60, 60); }
  speckle(g, S, S, 3000, .12);
  return c;
}
/** Lich's-lair floor (SPEC §12.4): dark oak boards, staggered, grained and nailed, under dust. */
function texLairFloor() {
  const S = 512, c = mkC(S, S), g = c.getContext('2d')!, pw = 32;
  g.fillStyle = '#0e0806'; g.fillRect(0, 0, S, S);
  for (let x = 0; x < S; x += pw) {
    for (let y = -rr(0, 200); y < S;) {
      const len = rr(120, 260), v = ri(38, 58);
      g.fillStyle = `rgb(${v + 10},${v - 2},${v - 14})`; g.fillRect(x + 1, y + 1, pw - 2, len - 2);
      for (let k = 0; k < 4; k++) { g.strokeStyle = `rgba(0,0,0,${rr(.15, .3)})`; g.lineWidth = 1; const gx = x + rr(3, pw - 3); g.beginPath(); g.moveTo(gx, y + 2); g.lineTo(gx + rr(-2, 2), y + len - 2); g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,.6)'; for (const ny of [y + 6, y + len - 8]) { g.fillRect(x + 6, ny, 2, 2); g.fillRect(x + pw - 8, ny, 2, 2); }
      y += len;
    }
  }
  for (let k = 0; k < 60; k++) {
    const x = R() * S, y = R() * S, r = rr(20, 70), gr = g.createRadialGradient(x, y, 1, x, y, r);
    gr.addColorStop(0, `rgba(150,140,125,${rr(.05, .14)})`); gr.addColorStop(1, 'rgba(150,140,125,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  speckle(g, S, S, 9000, .12);
  return c;
}
/** A worn red rug with a dark border and a gold pattern, frayed at the ends and holed. */
function texRug() {
  const W = 128, H = 192, c = mkC(W, H), g = c.getContext('2d')!;
  g.fillStyle = '#5a1410'; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#1a0806'; g.lineWidth = 10; g.strokeRect(9, 9, W - 18, H - 18);
  g.strokeStyle = '#a07a30'; g.lineWidth = 2; g.strokeRect(17, 17, W - 34, H - 34); g.strokeRect(24, 24, W - 48, H - 48);
  g.fillStyle = '#a07a30';
  for (const [x, y] of [[64, 96], [64, 56], [64, 136]]) { g.save(); g.translate(x, y); g.rotate(PI / 4); g.fillRect(-10, -10, 20, 20); g.fillStyle = '#5a1410'; g.fillRect(-6, -6, 12, 12); g.fillStyle = '#a07a30'; g.restore(); }
  for (let k = 0; k < 10; k++) { const x = R() * W, y = R() * H, r = rr(8, 24), gr = g.createRadialGradient(x, y, 1, x, y, r); gr.addColorStop(0, 'rgba(160,140,120,.25)'); gr.addColorStop(1, 'rgba(160,140,120,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  speckle(g, W, H, 1500, .2);
  g.globalCompositeOperation = 'destination-out';
  for (const y of [0, H]) for (let x = 0; x < W; x += 3) g.fillRect(x, y === 0 ? 0 : H - rr(2, 7), 2, rr(2, 7));
  for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(rr(20, W - 20), rr(20, H - 20), rr(3, 8), rr(3, 6), R() * PI, 0, TAU); g.fill(); }
  return c;
}
/** A faded, moth-eaten banner for the catacombs: the cathedral banner bleached, torn and holed. */
function texBannerOld() {
  const c = texBanner(), g = c.getContext('2d')!;
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = 'rgba(120,112,96,.55)'; g.fillRect(0, 0, 64, 128);
  g.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < 7; k++) { g.beginPath(); g.ellipse(rr(6, 58), rr(10, 110), rr(2, 6), rr(3, 9), R() * PI, 0, TAU); g.fill(); }
  g.beginPath(); g.moveTo(0, 128); for (let x = 0; x <= 64; x += 4) g.lineTo(x, rr(70, 110)); g.lineTo(64, 128); g.closePath(); g.fill();
  return c;
}
function texBanner() {
  const c = mkC(64, 128), g = c.getContext('2d')!;
  g.fillStyle = '#4e1915'; g.fillRect(0, 0, 64, 128);
  g.strokeStyle = '#2a0c0a'; g.lineWidth = 6; g.strokeRect(3, -4, 58, 128);
  g.strokeStyle = '#8a7040'; g.lineWidth = 2; g.strokeRect(8, 4, 48, 104);
  g.fillStyle = '#9a8048'; g.beginPath(); g.arc(32, 46, 12, 0, TAU); g.fill(); g.fillRect(25, 52, 14, 9);
  g.fillStyle = '#3a100e'; g.fillRect(26, 42, 5, 5); g.fillRect(33, 42, 5, 5); g.fillRect(28, 56, 2, 5); g.fillRect(32, 56, 2, 5);
  g.strokeStyle = '#9a8048'; g.lineWidth = 3; g.beginPath(); g.moveTo(14, 72); g.lineTo(50, 96); g.moveTo(50, 72); g.lineTo(14, 96); g.stroke();
  speckle(g, 64, 128, 700, .2);
  g.globalCompositeOperation = 'destination-out';
  g.beginPath(); g.moveTo(0, 128); for (let x = 0; x <= 64; x += 8) g.lineTo(x, 112 + (x / 8 % 2 ? 14 : 0) - rr(0, 5)); g.lineTo(64, 128); g.closePath(); g.fill();
  return c;
}
/**
 * Floor roughness (read from the green channel): mostly dry, rough stone with smoother damp patches and wet seams
 * between flagstones.
 */
function texFloorRough() {
  const S = 256, c = mkC(S, S), g = c.getContext('2d')!;
  g.fillStyle = 'rgb(240,240,240)'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 34; i++) {
    const x = R() * S, y = R() * S, r = rr(10, 34), gr = g.createRadialGradient(x, y, 1, x, y, r), v = ri(120, 180);
    gr.addColorStop(0, `rgba(${v},${v},${v},.9)`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`);
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * rr(.5, 1), R() * PI, 0, TAU); g.fill();
  }
  speckle(g, S, S, 2500, .2);
  return c;
}
/** Night grass: dark green with blades, clover tufts and bare earth patches (the town, SPEC §13). */
function texGrass() {
  const S = 256, c = mkC(S, S), g = c.getContext('2d')!;
  g.fillStyle = '#1c2a16'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(${ri(40, 60)},${ri(34, 44)},${ri(22, 30)},${rr(.25, .5)})`; g.beginPath(); g.ellipse(R() * S, R() * S, rr(10, 30), rr(6, 18), R() * PI, 0, TAU); g.fill(); }
  for (let i = 0; i < 5200; i++) {
    const x = R() * S, y = R() * S, h = rr(2, 6);
    g.strokeStyle = `rgba(${ri(36, 70)},${ri(66, 110)},${ri(28, 46)},${rr(.4, .9)})`; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + rr(-1.5, 1.5), y - h); g.stroke();
  }
  speckle(g, S, S, 1600, .12);
  return c;
}
/** Lime plaster with stains, for house walls between timber beams. */
function texPlaster() {
  const S = 128, c = mkC(S, S), g = c.getContext('2d')!;
  g.fillStyle = '#8a8070'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${ri(60, 90)},${ri(55, 80)},${ri(45, 65)},${rr(.08, .2)})`; g.beginPath(); g.ellipse(R() * S, R() * S, rr(6, 20), rr(4, 14), 0, 0, TAU); g.fill(); }
  speckle(g, S, S, 2600, .14);
  return c;
}
/** Rows of overlapping wooden shingles for roofs. */
function texRoof() {
  const S = 128, c = mkC(S, S), g = c.getContext('2d')!;
  g.fillStyle = '#20140e'; g.fillRect(0, 0, S, S);
  const rh = 16;
  for (let r = 0; r < S / rh; r++) for (let x = (r % 2) * 8 - 8; x < S; x += 16) {
    const v = ri(48, 74); g.fillStyle = `rgb(${v},${v * .62 | 0},${v * .45 | 0})`;
    g.fillRect(x + 1, r * rh + 1, 14, rh - 3);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 1, r * rh + rh - 4, 14, 2);
  }
  speckle(g, S, S, 900, .15);
  return c;
}
/** The stone wall canvas, also used as the UI panel background. */
export const WALL_CANVAS = texWall();
export const TEX = {
  wall: ctex(WALL_CANVAS), floor: ctex(texFloor()), wood: ctex(texWood()), web: ctex(texWeb(), true, false),
  rune: ctex(texRune(), true, false), grate: ctex(texGrate(), true, false), glow: ctex(texGlow(), true, false), banner: ctex(texBanner(), true, false),
  grass: ctex(texGrass()), plaster: ctex(texPlaster()), roof: ctex(texRoof()), floorRough: ctex(texFloorRough(), false),
  rock: ctex(texRock()), earth: ctex(texEarth()),
  cryptWall: ctex(texCryptWall()), cryptFloor: ctex(texCryptFloor()), bannerOld: ctex(texBannerOld(), true, false),
  denWall: ctex(texDenWall()), denFloor: ctex(texDenFloor()),
  lairWall: ctex(texLairWall()), shelves: ctex(texShelves()), lairFloor: ctex(texLairFloor()), rug: ctex(texRug(), true, false),
};
