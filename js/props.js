// Gulp! what a sea is dressed with: corals, rocks, weed, clouds, wrecks, bones, ice and the rest, each painted once into
// its own sprite by scenery.js. Props stand on (0, 0) with y going up. R(a, b) is a dice roll.
import { css, mix, lighten, darken } from './gfx.js';

const TAU = Math.PI * 2;
export const OUTLINE = 0x0a1c2c;
export const blob = (g, x, y, rx, ry) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); };
export const shaded = (g, color, top, bottom = 0) => {
  const grad = g.createLinearGradient(0, bottom, 0, top);
  grad.addColorStop(0, css(darken(color, 0.3)));
  grad.addColorStop(0.55, css(color));
  grad.addColorStop(1, css(lighten(color, 0.22)));
  return grad;
};
export const stroke = (g, color, width) => { g.strokeStyle = css(color); g.lineWidth = width; g.stroke(); };

export function branchCoral(g, R, color) {
  const grow = (x, y, angle, len, width) => {
    const x2 = x + Math.cos(angle) * len, y2 = y + Math.sin(angle) * len;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x, (y + y2) / 2, x2, y2);
    stroke(g, darken(color, 0.18), width * 1.3);
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x, (y + y2) / 2, x2, y2);
    stroke(g, color, width);
    if (width > 9) for (const d of [-0.55, 0.5]) grow(x2, y2, angle + d + R(-0.2, 0.2), len * R(0.66, 0.8), width * 0.68);
    else { g.fillStyle = css(lighten(color, 0.45)); blob(g, x2, y2, width * 0.8, width * 0.8); g.fill(); }
  };
  grow(0, 0, Math.PI / 2 + R(-0.15, 0.15), R(60, 75), 22);
}
export function brainCoral(g, R, color) {
  g.beginPath(); g.moveTo(-100, 0); g.bezierCurveTo(-105, 120, 105, 120, 100, 0); g.closePath();
  g.fillStyle = shaded(g, color, 95); g.fill();
  g.save(); g.clip();
  g.strokeStyle = css(darken(color, 0.28), 0.8); g.lineWidth = 5;
  for (let y = 16; y < 95; y += 17) {
    g.beginPath();
    for (let x = -110; x <= 110; x += 12) g[x === -110 ? 'moveTo' : 'lineTo'](x, y + Math.sin(x / 11 + y) * 6);
    g.stroke();
  }
  g.restore();
}
export function tubeCoral(g, R, color) {
  for (let i = 0; i < 6; i++) {
    const x = -62 + i * 25 + R(-8, 8), h = R(55, 165), w = R(15, 24), lean = R(-12, 12);
    g.beginPath(); g.moveTo(x - w / 2, 0); g.lineTo(x - w / 2 + lean, h); g.lineTo(x + w / 2 + lean, h); g.lineTo(x + w / 2, 0); g.closePath();
    g.fillStyle = shaded(g, color, h); g.fill();
    blob(g, x + lean, h, w / 2 + 2, 6); g.fillStyle = css(lighten(color, 0.35)); g.fill();
    blob(g, x + lean, h, w / 2 - 4, 3); g.fillStyle = css(darken(color, 0.45)); g.fill();
  }
}
export function fanCoral(g, R, color) {
  g.beginPath(); g.moveTo(0, 0);
  for (let i = 0; i <= 12; i++) { const a = Math.PI * (0.92 - i * 0.07), r = R(105, 140); g.lineTo(Math.cos(a) * r, 18 + Math.sin(a) * r); }
  g.closePath();
  g.fillStyle = css(color, 0.5); g.fill();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * (0.9 - i * 0.08);
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(Math.cos(a) * 30, 70, Math.cos(a) * 118, 18 + Math.sin(a) * 118);
    stroke(g, color, 5);
  }
}
export function weed(g, R, color) {
  for (let i = 0; i < 7; i++) {
    const x = R(-35, 35), h = R(90, 230), bend = R(-45, 45);
    g.beginPath(); g.moveTo(x - 8, 0); g.quadraticCurveTo(x + bend, h * 0.55, x + bend * 0.5, h); g.quadraticCurveTo(x + bend + 9, h * 0.5, x + 8, 0); g.closePath();
    g.fillStyle = css(i % 2 ? color : lighten(color, 0.18)); g.fill();
  }
}
export function anemone(g, R, color) {
  for (let i = 0; i < 17; i++) {
    const a = Math.PI * (0.08 + i * 0.052), len = R(48, 74);
    g.beginPath(); g.moveTo(Math.cos(a) * 22, 26);
    g.quadraticCurveTo(Math.cos(a) * len * 0.6, 40 + Math.sin(a) * len * 0.6, Math.cos(a) * len + R(-8, 8), 26 + Math.sin(a) * len);
    stroke(g, i % 3 ? color : lighten(color, 0.3), 9);
  }
  blob(g, 0, 18, 34, 22); g.fillStyle = shaded(g, darken(color, 0.15), 40); g.fill();
}
// A faceted boulder in a circle of radius r around (0, cy).
export function lumpy(g, R, r, cy, squash = 1) {
  const n = 9, a0 = R(0, TAU / n);
  const pts = Array.from({ length: n }, (_, i) => {
    const a = a0 + i / n * TAU + R(-0.14, 0.14), m = R(0.9, 1.1);
    return [Math.cos(a) * r * m, cy + Math.sin(a) * r * m * squash];
  });
  g.beginPath();
  pts.forEach(([x, y], i) => { // straight sides with the corners knocked off
    const [px, py] = pts[(i + n - 1) % n], [nx, ny] = pts[(i + 1) % n];
    g[i ? 'lineTo' : 'moveTo'](x + (px - x) * 0.18, y + (py - y) * 0.18);
    g.quadraticCurveTo(x, y, x + (nx - x) * 0.18, y + (ny - y) * 0.18);
  });
  g.closePath();
  return pts;
}
export function boulder(g, R, color, r, cy, squash, solid) {
  const pts = lumpy(g, R, r, cy, squash);
  const grad = g.createLinearGradient(-r * 0.5, cy + r, r * 0.4, cy - r);
  grad.addColorStop(0, css(lighten(color, 0.2)));
  grad.addColorStop(0.5, css(color));
  grad.addColorStop(1, css(darken(color, 0.45)));
  g.fillStyle = grad;
  g.fill();
  g.save(); g.clip();
  for (let i = 0; i < pts.length; i++) { // facets: each side catches the light differently
    const [x, y] = pts[i], [nx, ny] = pts[(i + 1) % pts.length], up = (y + ny) / 2 - cy;
    g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.lineTo(nx * 0.55, cy + (ny - cy) * 0.55); g.lineTo(x * 0.55, cy + (y - cy) * 0.55); g.closePath();
    g.fillStyle = up > 0 ? css(0xd8f4ff, 0.04 + 0.2 * Math.min(1, up / r)) : css(OUTLINE, 0.06 + 0.2 * Math.min(1, -up / r));
    g.fill();
  }
  if (solid) { // moss along the top
    g.beginPath(); g.moveTo(-r * 1.2, cy + r * 1.3);
    for (let x = -r * 1.2; x <= r * 1.2; x += r * 0.3) g.quadraticCurveTo(x - r * 0.15, cy + r * R(0.42, 0.62), x, cy + r * R(0.62, 0.78));
    g.lineTo(r * 1.2, cy + r * 1.3); g.closePath();
    g.fillStyle = css(0x4fae7a, 0.75); g.fill();
  }
  g.restore();
  if (solid) { lumpyStroke(g, pts, r); }
}
export const lumpyStroke = (g, pts, r) => {
  const n = pts.length;
  g.beginPath();
  pts.forEach(([x, y], i) => {
    const [px, py] = pts[(i + n - 1) % n], [nx, ny] = pts[(i + 1) % n];
    g[i ? 'lineTo' : 'moveTo'](x + (px - x) * 0.18, y + (py - y) * 0.18);
    g.quadraticCurveTo(x, y, x + (nx - x) * 0.18, y + (ny - y) * 0.18);
  });
  g.closePath();
  stroke(g, OUTLINE, r * 0.05);
};
export function spire(g, R, color, cap) { // one craggy column with ledges, narrowing to the top
  const h = R(420, 760), steps = 7, left = [], right = [];
  for (let i = 0; i <= steps; i++) {
    const y = h * i / steps, w = 165 - 125 * i / steps + R(-20, 20) + (i % 2 ? 38 : -14), lean = Math.sin(i * 0.9 + h) * 40;
    left.push([lean - w, y + R(-20, 20)]);
    right.push([lean + w * R(0.8, 1.1), y + R(-20, 20)]);
  }
  g.beginPath();
  left.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, i ? y : 0));
  right.reverse().forEach(([x, y], i) => g.lineTo(x, i === steps ? 0 : y));
  g.closePath();
  g.fillStyle = shaded(g, color, h);
  g.fill();
  g.save(); g.clip();
  g.strokeStyle = css(darken(color, 0.35), 0.6); g.lineWidth = 12;
  for (let y = h / steps; y < h; y += h / steps) { g.beginPath(); g.moveTo(-200, y + R(-25, 25)); g.lineTo(R(-20, 60), y + R(-30, 30)); g.stroke(); }
  g.restore();
  g.save(); g.translate(0, h - 20); g.scale(0.8, 0.8); branchCoral(g, R, cap); g.restore();
}
export function kelpStrand(g, R, color, h) {
  g.beginPath(); g.moveTo(0, 0);
  for (let y = 0; y <= h; y += 60) g.lineTo(Math.sin(y / 150) * 16, y);
  stroke(g, darken(color, 0.2), 17);
  for (let y = 70; y < h; y += R(62, 88)) {
    const side = Math.round(y / 75) % 2 ? 1 : -1, x = Math.sin(y / 150) * 16, len = R(75, 125);
    g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(x + side * len * 0.45, y + 40, x + side * len, y - R(6, 40));
    g.quadraticCurveTo(x + side * len * 0.4, y - 12, x, y);
    g.fillStyle = css(Math.round(y / 75) % 3 ? color : lighten(color, 0.16)); g.fill();
    blob(g, x + side * 12, y + 4, 9, 12); g.fillStyle = css(lighten(color, 0.3)); g.fill();
  }
}
export function urchin(g, R, color) {
  g.strokeStyle = css(lighten(color, 0.15)); g.lineWidth = 4;
  for (let i = 0; i < 15; i++) {
    const a = Math.PI * i / 14, len = R(42, 62);
    g.beginPath(); g.moveTo(0, 20); g.lineTo(Math.cos(a) * len, 20 + Math.sin(a) * len); g.stroke();
  }
  blob(g, 0, 20, 26, 24); g.fillStyle = shaded(g, color, 44); g.fill();
}

// ---------- Above the water ----------
// A heaped cloud: soft puffs on a flat base, sunlit on top and blue-grey underneath.
export function cloud(g, R) {
  const puff = (x, y, r, color, a) => {
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, css(color, a));
    grad.addColorStop(0.62, css(color, a * 0.85));
    grad.addColorStop(1, css(color, 0));
    g.fillStyle = grad;
    blob(g, x, y, r, r);
    g.fill();
  };
  const puffs = [];
  for (let i = 0; i < 26; i++) {
    const x = R(-230, 230), top = 40 + 150 * Math.cos(x / 270 * Math.PI / 2) ** 2, y = R(55, top);
    puffs.push([x, y, R(34, 76) * (1 - Math.abs(x) / 620)]);
  }
  for (const [x, y, r] of puffs) puff(x, y - 8, r * 1.08, 0xb4c8e0, 0.9);
  for (const [x, y, r] of puffs) puff(x - 4, y + r * 0.16, r * 0.9, 0xf2f7ff, 0.95);
  for (const [x, y, r] of puffs) if (y > 90) puff(x + 8, y + r * 0.34, r * 0.55, 0xfffcf2, 0.95);
  g.globalCompositeOperation = 'destination-out'; // shave the underside flat
  const base = g.createLinearGradient(0, 62, 0, 30);
  base.addColorStop(0, 'rgba(0,0,0,0)');
  base.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = base;
  g.fillRect(-320, -10, 640, 72);
  g.globalCompositeOperation = 'source-over';
}
// Land on the horizon, hazy with distance: a palm island off the reef, a pine-topped coast off the kelp.
export function headland(g, R, land) {
  if (land === 'bergs') { // icebergs, flat-topped and jagged
    for (const [x, w, h] of [[-250, 170, 120], [170, 230, 170], [20, 90, 60], [400, 80, 50]]) {
      const top = [[-1, 0], [-0.8, 0.55], [-0.45, 0.75], [-0.2, R(0.9, 1)], [0.25, 0.85], [0.5, R(0.5, 0.7)], [0.85, 0.42], [1, 0]].map(([a, b]) => [x + a * w, b * h]);
      g.beginPath(); top.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.closePath(); g.fillStyle = shaded(g, 0xd4e4f4, h); g.fill();
      g.beginPath(); g.moveTo(...top[3]); g.lineTo(...top[4]); g.lineTo(...top[5]); g.lineTo(...top[6]); g.lineTo(...top[7]); g.lineTo(x + w * 0.1, 0); g.closePath(); g.fillStyle = 'rgba(90,130,190,0.42)'; g.fill();
    }
    return;
  }
  if (land === 'sail') { // open water: only a sailing ship, a long way off
    const k = R(0.8, 1), wood = 0x3e465e, cloth = 0xfdfdfb;
    g.save(); g.scale(k, k);
    g.beginPath(); g.moveTo(-120, 34); g.quadraticCurveTo(-96, -4, -60, -6); g.lineTo(70, -6); g.quadraticCurveTo(120, 6, 142, 42); g.closePath(); g.fillStyle = css(wood); g.fill();
    for (const [x, h] of [[-62, 150], [4, 196], [70, 154]]) {
      g.beginPath(); g.moveTo(x, 20); g.lineTo(x, h + 28); stroke(g, wood, 5);
      for (let i = 0; i < 3; i++) { const y = 46 + i * h / 3.3, w = 33 - i * 6, d = h / 3.6; g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w + 14, y + d / 2, x - w + 4, y + d); g.lineTo(x + w - 4, y + d); g.quadraticCurveTo(x + w + 14, y + d / 2, x + w, y); g.closePath(); g.fillStyle = css(i % 2 ? cloth : 0xb4c4d8); g.fill(); }
    }
    g.beginPath(); g.moveTo(138, 40); g.lineTo(196, 66); stroke(g, wood, 4);
    g.beginPath(); g.moveTo(188, 62); g.lineTo(78, 158); g.lineTo(98, 56); g.closePath(); g.fillStyle = css(cloth); g.fill();
    g.restore();
    return;
  }
  const pines = land === 'pines';
  const hill = (color, height, spread, shift) => {
    const top = [];
    for (let x = -spread; x <= spread; x += 40) top.push([x + shift, Math.max(0, height * Math.sin((x + spread) / (2 * spread) * Math.PI) ** 0.8 + R(-9, 9))]);
    g.beginPath(); g.moveTo(shift - spread, 0); for (const p of top) g.lineTo(...p); g.lineTo(shift + spread, 0); g.closePath();
    g.fillStyle = css(color); g.fill();
    return top;
  };
  hill(0x9cbfd4, pines ? 170 : 90, 500, -20);
  const near = hill(pines ? 0x5f8a86 : 0x6fa08a, pines ? 105 : 58, 330, R(-90, 90));
  for (let i = 2; i < near.length - 2; i++) {
    const [x, y] = near[i];
    if (pines) for (const dx of [-14, 8]) {
      const h = R(26, 52);
      g.beginPath(); g.moveTo(x + dx - 11, y - 8); g.lineTo(x + dx, y + h); g.lineTo(x + dx + 11, y - 8); g.closePath(); g.fillStyle = css(0x3e6a66); g.fill();
    } else if (i % 3 === 0) {
      const h = R(55, 95), tx = x + R(-18, 18);
      g.beginPath(); g.moveTo(x, y - 6); g.quadraticCurveTo(x, y + h * 0.6, tx, y + h); stroke(g, 0x5a7068, 7);
      for (const [dx, dy] of [[-42, -8], [-30, 16], [0, 24], [32, 15], [44, -10]]) {
        g.beginPath(); g.moveTo(tx, y + h); g.quadraticCurveTo(tx + dx * 0.6, y + h + dy + 14, tx + dx, y + h + dy - 8); g.quadraticCurveTo(tx + dx * 0.5, y + h + dy, tx, y + h - 4); g.closePath(); g.fillStyle = css(0x4c8570); g.fill();
      }
    }
  }
  if (!pines) { g.beginPath(); g.ellipse(0, 4, 340, 14, 0, 0, TAU); g.fillStyle = css(0xe8ddb8); g.fill(); } // a strip of beach
  else { g.beginPath(); g.ellipse(0, 2, 350, 11, 0, 0, TAU); g.fillStyle = css(0xdfeef4, 0.8); g.fill(); } // surf on the rocks
}

// ---------- Landmarks: one big thing per level, in the middle layers ----------
export function sunkenShip(g, R) {
  g.save(); g.translate(0, 40); g.rotate(0.09);
  g.beginPath(); g.moveTo(-560, 210); g.quadraticCurveTo(-520, -20, -330, -40); g.lineTo(360, -40); g.quadraticCurveTo(520, 40, 650, 290); g.lineTo(380, 220); g.lineTo(-380, 190); g.closePath();
  g.fillStyle = shaded(g, 0x6b5138, 240, -40); g.fill();
  g.strokeStyle = css(0x34241a, 0.8); g.lineWidth = 9;
  for (let y = 15; y < 190; y += 48) { g.beginPath(); g.moveTo(-520, y); g.lineTo(540, y + 14); g.stroke(); }
  for (let x = -300; x <= 300; x += 150) { blob(g, x, 105, 27, 27); g.fillStyle = '#1b2a33'; g.fill(); stroke(g, 0x3e2c1e, 9); }
  g.fillStyle = css(0x4a3624); g.fillRect(-440, 190, 260, 140);
  g.beginPath(); g.moveTo(80, 190); g.lineTo(190, 640); stroke(g, 0x3e2c1e, 30);
  g.beginPath(); g.moveTo(30, 520); g.lineTo(330, 500); stroke(g, 0x3e2c1e, 18);
  g.beginPath(); g.moveTo(60, 512); g.quadraticCurveTo(150, 390, 95, 300); g.lineTo(190, 350); g.lineTo(170, 290); g.lineTo(290, 500); g.closePath();
  g.fillStyle = 'rgba(214,206,180,0.75)'; g.fill();
  g.restore();
}
export function arch(g, R, color, cap) {
  g.beginPath();
  g.moveTo(-330, 0); g.bezierCurveTo(-340, 470, 340, 470, 330, 0); g.lineTo(200, 0); g.bezierCurveTo(200, 290, -200, 290, -200, 0); g.closePath();
  g.fillStyle = shaded(g, color, 360); g.fill();
  for (const [x, y, s] of [[-150, 320, 0.8], [30, 355, 1], [190, 300, 0.7]]) { g.save(); g.translate(x, y); g.scale(s, s); branchCoral(g, R, cap); g.restore(); }
}
export function reefWall(g, R, color, coral) {
  for (let row = 0; row < 6; row++) for (let i = 0; i < 4; i++) {
    g.save(); g.translate(-210 + i * 140 + (row % 2) * 60 + R(-20, 20), 0);
    boulder(g, R, row % 2 ? color : darken(color, 0.12), R(90, 125), 60 + row * 140, 0.85, false);
    g.restore();
  }
  for (let i = 0; i < 5; i++) { g.save(); g.translate(R(-250, 250), R(300, 850)); g.scale(0.6, 0.6); (i % 2 ? branchCoral : tubeCoral)(g, R, coral[i % coral.length]); g.restore(); }
}
export function starRock(g, R) {
  boulder(g, R, 0x6f7d7a, 260, 190, 0.75, false);
  for (let k = 0; k < 6; k++) {
    const x = R(-190, 190), y = R(90, 330), s = R(30, 48), a0 = R(0, TAU);
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = a0 + i * Math.PI / 5, r = i % 2 ? s * 0.45 : s; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); }
    g.closePath();
    g.fillStyle = k % 2 ? '#ff7a3a' : '#c04ab0'; g.fill();
  }
}

// ---------- Props of the seas beyond the forest ----------
// A soft round light. Paint it with 'lighter' for a glow.
export function halo(g, x, y, r, color, a = 1) {
  const s = g.createRadialGradient(x, y, 0, x, y, r);
  s.addColorStop(0, css(lighten(color, 0.6), a));
  s.addColorStop(0.18, css(color, a * 0.7));
  s.addColorStop(1, css(color, 0));
  g.fillStyle = s;
  blob(g, x, y, r, r);
  g.fill();
}
export function sponge(g, R, color) { // fat ribbed barrels, open at the top
  for (const [x, w, h] of [[-52, 60, R(70, 100)], [48, 66, R(80, 120)], [0, 84, R(120, 160)]]) {
    g.beginPath(); g.moveTo(x - w * 0.36, 0); g.quadraticCurveTo(x - w * 0.72, h * 0.6, x - w * 0.42, h); g.lineTo(x + w * 0.42, h); g.quadraticCurveTo(x + w * 0.72, h * 0.6, x + w * 0.36, 0); g.closePath();
    g.fillStyle = shaded(g, color, h); g.fill();
    for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(x + i * w * 0.15, 4); g.quadraticCurveTo(x + i * w * 0.27, h * 0.6, x + i * w * 0.18, h - 4); g.strokeStyle = css(darken(color, 0.35), 0.5); g.lineWidth = 4; g.stroke(); }
    blob(g, x, h, w * 0.43, 9); g.fillStyle = css(lighten(color, 0.32)); g.fill();
    blob(g, x, h, w * 0.32, 6); g.fillStyle = css(darken(color, 0.6)); g.fill();
  }
}
export function crystal(g, R, color, k = 1) { // a cluster of ice blades, each with a lit and a shaded face
  for (const [x, lean, h, w] of [[-60, -0.34, 90, 26], [62, 0.36, 100, 28], [-28, -0.16, 150, 34], [34, 0.14, 130, 32], [0, R(-0.05, 0.05), R(180, 220), 42]]) {
    const H = h * k * R(0.85, 1.15), tx = x + Math.sin(lean) * H, ty = Math.cos(lean) * H, sh = ty * 0.78, sx_ = x + Math.sin(lean) * H * 0.78;
    g.beginPath(); g.moveTo(x - w / 2, 0); g.lineTo(sx_ - w / 2, sh); g.lineTo(tx, ty); g.lineTo(sx_ - w * 0.06, sh * 0.96); g.lineTo(x - w * 0.06, 0); g.closePath();
    g.fillStyle = css(lighten(color, 0.55), 0.95); g.fill();
    g.beginPath(); g.moveTo(x - w * 0.06, 0); g.lineTo(sx_ - w * 0.06, sh * 0.96); g.lineTo(tx, ty); g.lineTo(sx_ + w / 2, sh); g.lineTo(x + w / 2, 0); g.closePath();
    g.fillStyle = shaded(g, color, ty); g.fill();
    g.beginPath(); g.moveTo(x - w * 0.3, 8); g.lineTo(sx_ - w * 0.3, sh * 0.9); stroke(g, 0xffffff, 3);
  }
}
export function tubeworms(g, R) { // white tubes with red plumes, thick round the hot vents
  for (let i = 0; i < 9; i++) {
    const x = -78 + i * 19 + R(-6, 6), h = R(60, 170), lean = R(-16, 16);
    g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x, h * 0.6, x + lean, h); stroke(g, 0x8a8478, 17); stroke(g, 0xe8e0d0, 11);
    g.beginPath(); g.moveTo(x + lean - 9, h - 2); g.quadraticCurveTo(x + lean - 17, h + 30, x + lean, h + 44); g.quadraticCurveTo(x + lean + 17, h + 30, x + lean + 9, h - 2); g.closePath();
    g.fillStyle = shaded(g, 0xe8304a, h + 44, h); g.fill();
  }
}
export function glowCoral(g, R, color) { // dark arms with a light at every tip
  const tips = [];
  const grow = (x, y, angle, len, width) => {
    const x2 = x + Math.cos(angle) * len, y2 = y + Math.sin(angle) * len;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x, (y + y2) / 2, x2, y2); stroke(g, darken(color, 0.45), width);
    if (width > 8) for (const d of [-0.5, 0.05, 0.55]) grow(x2, y2, angle + d + R(-0.2, 0.2), len * R(0.62, 0.78), width * 0.62);
    else tips.push([x2, y2]);
  };
  grow(0, 0, Math.PI / 2 + R(-0.1, 0.1), R(58, 72), 20);
  for (const [x, y] of tips) { halo(g, x, y, 24, color, 0.85); blob(g, x, y, 5, 5); g.fillStyle = css(lighten(color, 0.75)); g.fill(); }
}
export function glowFan(g, R, color) { // tall whips, each strung with beads of light
  for (let i = 0; i < 6; i++) {
    const x = -40 + i * 16, h = R(110, 220), bend = R(-50, 50);
    g.beginPath(); g.moveTo(x * 0.4, 0); g.quadraticCurveTo(x, h * 0.6, x + bend, h); stroke(g, darken(color, 0.5), 5);
    for (let k = 0.3; k <= 1; k += 0.14) {
      const u = 1 - k, X = u * u * x * 0.4 + 2 * u * k * x + k * k * (x + bend), Y = 2 * u * k * h * 0.6 + k * k * h;
      halo(g, X, Y, 13, color, 0.8);
    }
  }
}
// Things that hang from the surface. The waterline is at y = base; ice shows a little above it.
export function weedRaft(g, R, base) { // floating golden sargassum: a tangled mat with streamers and round floats
  const gold = [0xb8862a, 0xd8a83a, 0x8a6420];
  for (let i = 0; i < 34; i++) {
    const x = R(-250, 250), edge = 1 - Math.abs(x) / 280, len = R(60, base * 0.92) * edge, sway = R(-40, 40), c = gold[i % 3];
    g.beginPath(); g.moveTo(x, base - 4); g.bezierCurveTo(x + sway, base - len * 0.4, x - sway, base - len * 0.7, x + sway * 0.5, base - len); stroke(g, darken(c, 0.2), 6);
    for (let k = 0.15; k < 1; k += 26 / Math.max(40, len)) {
      const y = base - len * k, X = x + Math.sin(k * 3) * sway * 0.4, side = Math.round(k * 20) % 2 ? 1 : -1;
      g.beginPath(); g.moveTo(X, y); g.quadraticCurveTo(X + side * 17, y + 12, X + side * 31, y - 8); g.quadraticCurveTo(X + side * 14, y - 8, X, y); g.fillStyle = css(c); g.fill();
      if (Math.round(k * 30) % 3 === 0) { blob(g, X - side * 9, y - 5, 6.5, 6.5); g.fillStyle = css(0xf4d46a); g.fill(); }
    }
  }
  for (let i = 0; i < 46; i++) { const x = R(-255, 255); blob(g, x, base - R(0, 22) * (1 - Math.abs(x) / 300), R(14, 30), R(7, 13)); g.fillStyle = css(gold[i % 3]); g.fill(); }
}
export function iceFloe(g, R, base, deep) { // most of it is under the water: blue below, snow above
  const w = 330, top = base + R(26, 60) * (deep ? 1.8 : 1), pts = [], n = 9;
  for (let i = 0; i <= n; i++) { // the keel, a jagged root pointing down
    const u = i / n, x = -w * 0.93 + u * w * 1.86, y = base - (base - 12) * Math.sin(Math.PI * u) ** 0.75 * R(0.62, 1) * (deep ? 1 : 0.5) - 14;
    pts.push([x, y]);
  }
  const keel = () => { g.beginPath(); g.moveTo(-w, base + 8); for (const p of pts) g.lineTo(...p); g.lineTo(w, base + 8); g.closePath(); };
  keel();
  const grad = g.createLinearGradient(0, base, 0, 0);
  grad.addColorStop(0, '#e2fbff'); grad.addColorStop(0.25, '#9fdcef'); grad.addColorStop(1, '#4f9cc4');
  g.fillStyle = grad; g.fill();
  g.save(); keel(); g.clip();
  const inner = pts.map(([x, y]) => [x * 0.82 + R(-28, 28), base - (base - y) * R(0.3, 0.68)]); // facets: a ring of planes round the keel, bigger ones inside
  const plane = (list, a) => { g.beginPath(); list.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.closePath(); g.fillStyle = a > 0 ? `rgba(255,255,255,${a})` : `rgba(14,66,116,${-a})`; g.fill(); };
  for (let i = 0; i < n; i++) {
    plane([pts[i], pts[i + 1], inner[i]], R(-0.24, 0.05));
    plane([pts[i + 1], inner[i + 1], inner[i]], R(-0.16, 0.16));
    if (i % 2 === 0) plane([inner[i], inner[i + 1], [inner[i][0] * 0.9 + 20, base]], R(0, 0.24));
    else plane([inner[i], inner[i + 1], [inner[i + 1][0] * 0.9, base], [inner[i - 1][0] * 0.9 + 20, base]], R(-0.1, 0.14));
  }
  g.restore();
  keel(); g.strokeStyle = 'rgba(235,252,255,0.75)'; g.lineWidth = 5; g.stroke();
  g.beginPath(); g.moveTo(-w, base - 4);
  for (let i = 0; i <= 8; i++) g.lineTo(-w + i * w / 4, (i === 0 || i === 8 ? base + 14 : base + (top - base) * R(0.55, 1)));
  g.lineTo(w, base - 4); g.closePath();
  const snow = g.createLinearGradient(0, top, 0, base);
  snow.addColorStop(0, '#ffffff'); snow.addColorStop(1, '#bfe2f2');
  g.fillStyle = snow; g.fill();
}
// ---- Their landmarks ----
export function whaleBones(g, R) { // a skull and an arcade of ribs
  const bone = 0xd8d2bc;
  g.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const x = -170 + i * 78, h = 330 * Math.sin(Math.PI * (0.22 + i * 0.075)) * R(0.92, 1.05);
    g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x - 60, h * 0.6, x - 30, h, x + 46, h * 1.02); stroke(g, darken(bone, 0.4), 27); stroke(g, bone, 19);
  }
  g.beginPath(); g.moveTo(-190, 285); g.quadraticCurveTo(170, 400, 560, 215); stroke(g, darken(bone, 0.4), 36); stroke(g, lighten(bone, 0.1), 26);
  for (let i = 0; i < 14; i++) { const u = i / 13, x = -190 + 750 * u; blob(g, x, 285 + 75 * Math.sin(Math.PI * u * 0.93) - u * 62, 17, 24); g.fillStyle = css(lighten(bone, 0.16)); g.fill(); }
  g.beginPath(); g.moveTo(-650, 40); g.quadraticCurveTo(-480, 260, -300, 245); g.quadraticCurveTo(-190, 230, -205, 120); g.quadraticCurveTo(-260, 40, -400, 62); g.quadraticCurveTo(-560, 60, -650, 40); g.closePath();
  g.fillStyle = shaded(g, bone, 260); g.fill(); stroke(g, darken(bone, 0.5), 9);
  blob(g, -290, 160, 36, 32); g.fillStyle = css(darken(bone, 0.8)); g.fill();
  g.beginPath(); g.moveTo(-640, 6); g.quadraticCurveTo(-420, 0, -230, 74); stroke(g, darken(bone, 0.3), 30); stroke(g, bone, 20);
}
export function ventStack(g, R, color, glow) { // a black smoker: knobbly chimneys, hot at the mouth
  for (const [x, h, w] of [[-150, R(230, 330), 74], [140, R(280, 420), 82], [-10, R(520, 640), 116]]) {
    g.beginPath(); g.moveTo(x - w * 1.3, 0);
    for (let i = 0; i <= 8; i++) g.lineTo(x - w * (1.1 - 0.72 * i / 8) + (i % 2 ? -15 : 11), h * i / 8);
    for (let i = 8; i >= 0; i--) g.lineTo(x + w * (1.1 - 0.72 * i / 8) + (i % 2 ? 15 : -11), h * i / 8);
    g.lineTo(x + w * 1.3, 0); g.closePath();
    g.fillStyle = shaded(g, color, h); g.fill();
    g.save(); g.clip();
    for (let i = 0; i < 9; i++) { blob(g, x + R(-w, w), R(0, h), R(14, 34), R(8, 18)); g.fillStyle = css(i % 3 ? darken(color, 0.4) : 0xd8904a, i % 3 ? 0.5 : 0.55); g.fill(); }
    g.restore();
    blob(g, x, h, w * 0.4, 11); g.fillStyle = css(glow); g.fill();
    halo(g, x, h + 6, 92, glow, 0.8);
  }
}
export function cityRuins(g, R, color) { // broken columns, a stair and a leaning arch from somewhere very old
  const stone = 0x8a86a4;
  for (let i = 0; i < 4; i++) { g.fillStyle = css(darken(stone, 0.12 + i * 0.07)); g.fillRect(-560 + i * 46, 0, 1120 - i * 92, 34 + i * 30); }
  for (const [x, h, broken] of [[-380, 430, 0], [-215, 300, 1], [-50, 430, 0], [115, 210, 1], [290, 430, 0]]) {
    g.fillStyle = shaded(g, stone, h); g.fillRect(x - 38, 120, 76, h - 120);
    for (let k = -2; k <= 2; k++) { g.fillStyle = css(darken(stone, 0.4), 0.5); g.fillRect(x + k * 15 - 3, 124, 5, h - 130); }
    if (broken) { g.beginPath(); g.moveTo(x - 38, h - 2); g.lineTo(x - 14, h + 34); g.lineTo(x + 8, h + 6); g.lineTo(x + 38, h + 22); g.lineTo(x + 38, h - 2); g.closePath(); g.fillStyle = css(stone); g.fill(); }
    else { g.fillStyle = css(lighten(stone, 0.14)); g.fillRect(x - 56, h, 112, 26); }
    g.fillStyle = css(lighten(stone, 0.06)); g.fillRect(x - 52, 118, 104, 22);
  }
  g.save(); g.translate(-215, 452); g.rotate(0.02); g.fillStyle = css(stone); g.fillRect(-235, 0, 470, 52);
  g.beginPath(); g.moveTo(-250, 52); g.lineTo(-20, 160); g.lineTo(40, 122); g.lineTo(64, 128); g.lineTo(225, 52); g.closePath(); g.fillStyle = shaded(g, stone, 160, 52); g.fill();
  blob(g, -14, 98, 24, 24); g.fillStyle = css(darken(stone, 0.5)); g.fill(); halo(g, -14, 98, 70, color, 0.9);
  g.restore();
  for (const x of [-298, -132, 33, 203]) halo(g, x, 160, 60, color, 0.55); // lights still burning between the columns
}
export function iceWall(g, R) {
  for (let i = 0; i < 6; i++) {
    const x = -250 + i * 100, w = 74, h = R(620, 960);
    g.beginPath(); g.moveTo(x - w, 0); g.lineTo(x - w * 0.8, h * 0.93); g.lineTo(x - w * 0.1, h); g.lineTo(x + w * 0.8, h * 0.88); g.lineTo(x + w, 0); g.closePath();
    g.fillStyle = shaded(g, 0x7ec4e0, h); g.fill();
    g.beginPath(); g.moveTo(x - w * 0.15, 0); g.lineTo(x - w * 0.1, h); g.lineTo(x + w * 0.8, h * 0.88); g.lineTo(x + w, 0); g.closePath();
    g.fillStyle = 'rgba(20,80,130,0.28)'; g.fill();
    for (let k = 0; k < 5; k++) { const y = R(40, h * 0.85); g.beginPath(); g.moveTo(x - w * 0.8, y); g.lineTo(x + R(-20, 10), y + R(-24, 24)); g.lineTo(x + w * 0.7, y + R(-40, 20)); g.strokeStyle = 'rgba(240,253,255,0.5)'; g.lineWidth = 5; g.stroke(); }
  }
}
export function fallenBerg(g, R) { // a block of ice that sank
  g.save(); g.rotate(R(-0.1, 0.1));
  g.beginPath(); g.moveTo(-280, 0); g.lineTo(-230, 190); g.lineTo(-90, 330); g.lineTo(60, 280); g.lineTo(200, 370); g.lineTo(290, 150); g.lineTo(270, 0); g.closePath();
  g.fillStyle = shaded(g, 0x8fd0e8, 360); g.fill();
  for (const [a, p] of [['rgba(255,255,255,0.45)', [[-230, 190], [-90, 330], [-40, 150], [-120, 60]]], ['rgba(20,80,130,0.2)', [[60, 280], [200, 370], [290, 150], [120, 130]]], ['rgba(255,255,255,0.25)', [[-40, 150], [60, 280], [120, 130], [30, 40]]], ['rgba(20,80,130,0.22)', [[120, 130], [290, 150], [270, 0], [90, 0]]]]) {
    g.beginPath(); p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...q)); g.closePath(); g.fillStyle = a; g.fill();
  }
  g.restore();
}
// ---- Small things lying on the sand ----
export const litter = {
  pebbles(g, R) { for (let i = 0; i < 6; i++) { const x = R(-46, 46), r = R(7, 17); blob(g, x, r * 0.5, r, r * 0.62); g.fillStyle = css(mix(0x8a8f96, 0xc8b89a, R(0, 1))); g.fill(); blob(g, x - r * 0.2, r * 0.75, r * 0.5, r * 0.2); g.fillStyle = 'rgba(255,255,255,0.3)'; g.fill(); } },
  star(g, R, color) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + 0.3, r = i % 2 ? 13 : 34; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, 13 + Math.sin(a) * r * 0.45); } g.closePath(); g.fillStyle = css(color); g.fill(); stroke(g, darken(color, 0.35), 3); for (let i = 0; i < 5; i++) { const a = (i * 2 + 1) * Math.PI / 5 + 0.3 - Math.PI / 5; blob(g, Math.cos(a) * 14, 14 + Math.sin(a) * 6, 2.4, 1.8); g.fillStyle = css(lighten(color, 0.5)); g.fill(); } },
  scallop(g, R, color) { g.beginPath(); g.moveTo(-5, 0); g.quadraticCurveTo(-36, 14, -24, 36); g.quadraticCurveTo(0, 52, 24, 36); g.quadraticCurveTo(36, 14, 5, 0); g.closePath(); g.fillStyle = shaded(g, lighten(color, 0.35), 46); g.fill(); for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(0, 3); g.lineTo(i * 10, 38 - Math.abs(i) * 2); g.strokeStyle = css(darken(color, 0.2), 0.7); g.lineWidth = 2.5; g.stroke(); } },
  conch(g, R, color) { for (let i = 0; i < 5; i++) { blob(g, -26 + i * 14, 12 + i * 1.6, 9 + i * 2.4, 8 + i * 3); g.fillStyle = css(i % 2 ? lighten(color, 0.45) : lighten(color, 0.25)); g.fill(); } blob(g, 36, 15, 9, 13); g.fillStyle = '#ffd9cf'; g.fill(); },
  tuft(g, R, color) { for (let i = 0; i < 8; i++) { const x = R(-22, 22), h = R(24, 60); g.beginPath(); g.moveTo(x - 4, 0); g.quadraticCurveTo(x + R(-14, 14), h * 0.6, x + R(-20, 20), h); g.quadraticCurveTo(x + 6, h * 0.5, x + 4, 0); g.closePath(); g.fillStyle = css(i % 2 ? color : darken(color, 0.2)); g.fill(); } },
};
