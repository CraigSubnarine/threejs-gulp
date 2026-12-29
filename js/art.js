// Gulp! art: every fish and item is drawn in code (no image files). Fish are painted once per species into a
// sprite, then swum by bending the sprite in thin slices. Fish are built by species key, so a painted picture
// could replace one later.
import { Node, canvas, css, mix, lighten, darken } from './gfx.js';
import { LOOKS } from './looks.js';

// Body length is 1; h is the body's height. nose: how pointed the head is. tail: its shape.
const SHAPES = {
  oval: { h: 0.46, nose: 0.5, tail: 'fork' },
  disc: { h: 0.72, nose: 0.35, tail: 'fan' },
  fat: { h: 0.56, nose: 0.15, tail: 'fan' },
  long: { h: 0.22, nose: 0.75, tail: 'fork' },
  round: { h: 0.68, nose: 0.1, tail: 'fan' },
  torpedo: { h: 0.29, nose: 0.85, tail: 'shark' },
  eel: { h: 0.14, nose: 0.6, tail: 'point' },
  orca: { h: 0.4, nose: 0.3, tail: 'fork' },
};
const SHARKS = new Set(['reefshark', 'tiger', 'whaleshark', 'bullshark', 'hammerhead', 'apex-greatwhite', 'class-shark',
  'thresher', 'blueshark', 'mako', 'whitetip', 'porbeagle', 'sleepershark', 'sixgill']);
// A species with its own outline (looks.js) uses that; the rest are built from a shape above.
const shapeOf = spec => (LOOKS[spec.key] ? { ...SHAPES[spec.shape], ...LOOKS[spec.key], own: true } : SHAPES[spec.shape]);
const BOX = 1.7; // a sprite's width and height in body lengths (room for bills, saws and long fins)
const OUTLINE = 0x0a1c2c;

const path = (g, pts) => { // M x y, then quadratic [cx, cy, x, y] segments, closed
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (const p of pts.slice(1)) p.length === 4 ? g.quadraticCurveTo(...p) : g.lineTo(...p);
  g.closePath();
};
let bare = false; // painting fins to be given depth: their outline goes round the finished shape instead
const ink = (g, fill, line = 0.016, stroke = css(OUTLINE, 0.85)) => {
  g.fillStyle = fill;
  g.fill();
  if (bare) return;
  g.lineWidth = line;
  g.strokeStyle = stroke;
  g.lineJoin = 'round';
  g.stroke();
};
const disc = (g, x, y, r, fill) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = fill; g.fill(); };

// The body outline, nose at +0.5, tail root at -0.34 (canvas axes: y down).
function bodyPath(g, sh) {
  if (sh.out) return path(g, sh.out);
  const h = sh.h / 2, n = sh.nose;
  g.beginPath();
  g.moveTo(0.5, 0.02);
  g.bezierCurveTo(0.5 - 0.06 * n, -h * (1.05 - 0.75 * n), 0.34, -h, 0.08, -h);
  g.bezierCurveTo(-0.14, -h, -0.24, -h * 0.34, -0.36, -h * 0.2);
  g.quadraticCurveTo(-0.39, 0, -0.36, h * 0.2);
  g.bezierCurveTo(-0.24, h * 0.34, -0.12, h * 0.96, 0.1, h * 0.96);
  g.bezierCurveTo(0.34, h * 0.96, 0.5 - 0.05 * n, h * (0.95 - 0.55 * n), 0.5, 0.02);
  g.closePath();
}

// A fin with a few soft rays, from its base point out to the edge.
function fin(g, pts, color, base = null) {
  path(g, pts);
  const ys = pts.map(p => p[p.length - 1]), lit = g.createLinearGradient(0, Math.min(...ys), 0, Math.max(...ys) + 0.01);
  lit.addColorStop(0, css(lighten(color, 0.22)));
  lit.addColorStop(1, css(darken(color, 0.12)));
  ink(g, lit, 0.012);
  if (!base) return;
  g.save();
  path(g, pts);
  g.clip();
  g.strokeStyle = css(darken(color, 0.35), 0.45);
  g.lineWidth = 0.008;
  const tip = pts.slice(1).map(p => p.slice(-2));
  for (const [x, y] of tip) for (const k of [0.35, 0.65, 0.9]) {
    g.beginPath();
    g.moveTo(base[0], base[1]);
    g.lineTo(x * k + (1 - k) * (pts[0][0]), y * k + (1 - k) * (pts[0][1]) + (k - 0.5) * 0.06);
    g.stroke();
  }
  g.restore();
}

function tailFin(g, spec, sh, color) {
  const h = sh.h, x = -0.33;
  const t = Math.max(0.16, Math.min(h, 0.5) * 0.72);
  if (spec.key === 'sunfish') return fin(g, [[-0.3, -0.24], [-0.47, -0.2, -0.45, -0.06], [-0.52, 0, -0.45, 0.07], [-0.48, 0.2, -0.3, 0.24]], color, [-0.2, 0]);
  if (spec.key === 'oarfish' || spec.key === 'sawfish') return fin(g, [[x, -0.03], [-0.5, -0.14, -0.58, -0.13], [-0.45, 0, -0.56, 0.1], [-0.46, 0.08, x, 0.03]], color, [x, 0]);
  if (sh.tail === 'shark') {
    return fin(g, [[x, -0.04], [-0.44, -0.1, -0.6, -0.25], [-0.47, -0.05, -0.45, 0], [-0.48, 0.06, -0.55, 0.15], [-0.43, 0.1, x, 0.04]], color);
  }
  if (sh.tail === 'fork') return fin(g, [[x, -0.035], [-0.46, -t * 0.55, -0.6, -t * 0.82], [-0.46, -t * 0.2, -0.46, 0], [-0.46, t * 0.2, -0.6, t * 0.82], [-0.46, t * 0.55, x, 0.035]], color, [x + 0.02, 0]);
  if (sh.tail === 'point') return fin(g, [[x, -h * 0.3], [-0.5, -h * 0.5, -0.6, 0], [-0.5, h * 0.5, x, h * 0.3]], color);
  return fin(g, [[x, -0.05], [-0.45, -t * 0.7, -0.55, -t * 0.66], [-0.62, 0, -0.55, t * 0.66], [-0.45, t * 0.7, x, 0.05]], color, [x + 0.02, 0]);
}

function dorsalFins(g, spec, sh, color) {
  const h = sh.h / 2, tall = spec.dorsal ?? 1;
  if (spec.key === 'sunfish') { // two long blades, top and bottom
    fin(g, [[-0.02, -h * 0.9], [-0.1, -0.62, -0.24, -0.66], [-0.2, -0.45, -0.24, -h * 0.55]], color, [-0.1, -h]);
    fin(g, [[-0.02, h * 0.9], [-0.1, 0.62, -0.24, 0.66], [-0.2, 0.45, -0.24, h * 0.55]], color, [-0.1, h]);
  } else if (spec.key === 'angel' || spec.key === 'butterfly') { // long flowing fins
    const k = spec.key === 'angel' ? 1 : 0.72;
    fin(g, [[0.16, -h * 0.9], [0, -h - 0.2 * k, -0.42 * k - 0.04, -h - 0.24 * k], [-0.22, -h - 0.02, -0.26, -h * 0.4]], color, [0, -h * 0.6]);
    fin(g, [[0.08, h * 0.85], [-0.06, h + 0.16 * k, -0.4 * k - 0.04, h + 0.2 * k], [-0.22, h, -0.25, h * 0.35]], color, [0, h * 0.6]);
  } else if (SHARKS.has(spec.key) || spec.shape === 'torpedo' && !spec.bill) {
    const t = 0.1 * Math.min(tall, 1.7) + 0.05;
    fin(g, [[0.12, -h * 0.9], [0.02, -h - t, -0.12, -h - t - 0.02], [-0.06, -h - t * 0.3, -0.12, -h * 0.75]], color);
    fin(g, [[-0.2, -h * 0.55], [-0.24, -h - 0.02, -0.3, -h - 0.02], [-0.28, -h * 0.6, -0.3, -h * 0.35]], color);
    fin(g, [[-0.19, h * 0.55], [-0.22, h + 0.05, -0.3, h + 0.07], [-0.26, h * 0.5, -0.29, h * 0.32]], color);
  } else if (spec.shape === 'orca') {
    fin(g, [[0.12, -h * 0.9], [0.02, -h - 0.28, -0.14, -h - 0.3], [-0.06, -h - 0.1, -0.08, -h * 0.85]], color);
  } else if (spec.bill) { // the swordfish's tall crescent
    fin(g, [[0.2, -h * 0.9], [0.12, -h - 0.24, -0.02, -h - 0.26], [0.02, -h - 0.04, -0.14, -h * 0.75]], color, [0.1, -h * 0.5]);
  } else if (spec.shape === 'long' || spec.shape === 'eel') {
    fin(g, [[0.22, -h * 0.85], [-0.02, -h - 0.09, -0.34, -h * 0.55], [-0.3, -h * 0.2, -0.3, -h * 0.2]], color, [0, 0]);
  } else if (spec.shape === 'round') {
    fin(g, [[-0.16, -h * 0.85], [-0.24, -h - 0.1, -0.34, -h - 0.06], [-0.28, -h * 0.7, -0.3, -h * 0.4]], color, [-0.1, -h * 0.5]);
  } else {
    const t = (spec.shape === 'disc' ? 0.17 : 0.13) * tall;
    fin(g, [[0.18, -h * 0.9], [0.06, -h - t, -0.14, -h - t * 0.9], [-0.2, -h - 0.02, -0.26, -h * 0.4]], color, [0, -h * 0.5]);
    fin(g, [[-0.02, h * 0.85], [-0.14, h + t * 0.75, -0.26, h + t * 0.6], [-0.22, h * 0.6, -0.26, h * 0.3]], color, [-0.08, h * 0.5]);
  }
}

// Paints a whole fish facing right into g (body length 1, centred on 0, 0).
// part: nothing for the whole fish, or one layer for a turning view: 'flat' (tail, back and belly fins), 'body'
// (no outline: the turned shape gets its own) or 'side' (the side fin).
function paintFish(g, spec, variant, part = null) {
  const want = name => !part || part === name;
  const sh = shapeOf(spec), h = sh.h / 2, golden = variant === 'golden';
  let body = golden ? 0xf5b81f : spec.body, belly = golden ? 0xfff0a8 : spec.belly, finC = golden ? 0xffd34d : spec.fin;
  if (variant === 'giant') { body = darken(body, 0.28); belly = darken(belly, 0.18); finC = darken(finC, 0.28); }
  if (variant === 'spiny') finC = 0x9a3ad8;
  if (variant === 'bad') { body = mix(body, 0x6fbf1f, 0.75); belly = mix(belly, 0xd9a0ff, 0.7); finC = 0x8a22d0; } // a dizzy fish: eat it and your controls flip
  const stripe = golden ? null : spec.stripe;

  if (want('flat')) {
  if (variant === 'spiny') spikes(g, sh, 0.085, finC);
  if (sh.own) for (const f of [sh.tail, ...sh.fins, ...(sh.tips ? [sh.tips] : [])]) fin(g, f.p, f.c !== null && !golden && !variant ? f.c : finC, f.ray);
  else { tailFin(g, spec, sh, finC); dorsalFins(g, spec, sh, finC); }
  if (spec.bill) fin(g, [[0.44, -0.035], [0.82, 0, 0.82, 0], [0.44, 0.035, 0.44, 0.035]], finC);
  if (spec.key === 'sawfish') {
    g.fillStyle = css(darken(finC, 0.2));
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
      const x = 0.47 + i * 0.033;
      path(g, [[x, s * 0.018], [x + 0.012, s * 0.065], [x + 0.022, s * 0.018]]);
      g.fill();
    }
    fin(g, [[0.44, -0.03], [0.8, -0.02], [0.82, 0, 0.8, 0.02], [0.44, 0.03]], body);
  }
  }
  if (want('body')) {

  // Body: its own colour along the back, paler below. The light from the surface goes over it further down.
  const grad = g.createLinearGradient(0, -h, 0, h);
  grad.addColorStop(0, css(body));
  grad.addColorStop(0.45, css(body));
  grad.addColorStop(0.75, css(mix(body, belly, 0.65)));
  grad.addColorStop(1, css(mix(belly, body, 0.3)));
  bodyPath(g, sh);
  g.fillStyle = grad;
  g.fill();

  g.save();
  bodyPath(g, sh);
  g.clip();
  if (sh.own) sh.marks?.(g, h, n => css(golden ? 0xd99a10 : variant === 'bad' ? mix(n, 0x8a22d0, 0.5) : variant === 'giant' ? darken(n, 0.28) : n, golden ? 0.55 : 0.94));
  else if (stripe !== null && stripe !== undefined) markings(g, spec, sh, stripe);
  if (spec.shape === 'orca' && !sh.own) { // the white eye patch, saddle and belly
    g.fillStyle = css(belly);
    g.beginPath(); g.ellipse(0.24, -h * 0.34, 0.09, 0.038, -0.25, 0, Math.PI * 2); g.fill();
    path(g, [[0.5, 0.05], [0.2, h * 0.2, -0.02, h * 0.38], [-0.12, h * 0.05, -0.28, h * 0.02], [-0.12, h * 0.5, -0.16, h], [0.5, h]]);
    g.fill();
  }
  if (!golden && !sh.smooth && sh.h > 0.3 && !SHARKS.has(spec.key) && spec.shape !== 'orca') { // a hint of scales
    g.strokeStyle = css(darken(body, 0.45), 0.2);
    g.lineWidth = 0.008;
    for (let row = -3; row <= 2; row++) for (let col = 0; col < 7; col++) {
      g.beginPath();
      g.arc(-0.26 + col * 0.075 + (row & 1) * 0.037, row * sh.h * 0.13, 0.038, -1, 1);
      g.stroke();
    }
  }
  // Lit from above: a bright back falling away to a shaded belly, which is what makes it look round.
  const light = g.createLinearGradient(0, -h, 0, h);
  light.addColorStop(0, 'rgba(255,255,255,0.5)');
  light.addColorStop(0.24, 'rgba(255,255,255,0.22)');
  light.addColorStop(0.5, 'rgba(255,255,255,0)');
  g.fillStyle = light;
  g.fillRect(-0.5, -h - 0.02, 1.05, sh.h + 0.04);
  // Multiplied, so a shaded belly stays its own colour, only deeper.
  const shade = g.createLinearGradient(0, -h, 0, h);
  shade.addColorStop(0.5, '#ffffff');
  shade.addColorStop(0.74, '#dcc9d0');
  shade.addColorStop(1, '#8f7f9e');
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = shade;
  g.fillRect(-0.5, -h - 0.02, 1.05, sh.h + 0.04);
  g.globalCompositeOperation = 'source-over';
  // The flanks turn away towards the tail.
  const turn = g.createLinearGradient(-0.4, 0, 0.05, 0);
  turn.addColorStop(0, css(OUTLINE, 0.3));
  turn.addColorStop(1, css(OUTLINE, 0));
  g.fillStyle = turn;
  g.fillRect(-0.5, -h - 0.02, 0.55, sh.h + 0.04);
  // A wet shine high on the shoulder.
  g.save();
  g.translate(0.1, -h * 0.62);
  g.rotate(0.06);
  g.scale(0.2, sh.h * 0.11);
  const shine = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  shine.addColorStop(0, `rgba(255,255,255,${golden ? 0.95 : 0.72})`);
  shine.addColorStop(1, 'rgba(255,255,255,0)');
  disc(g, 0, 0, 1, shine);
  g.restore();
  if (!golden && !sh.smooth && sh.h > 0.3 && !SHARKS.has(spec.key) && spec.shape !== 'orca') { // scales catching the light
    g.strokeStyle = 'rgba(255,255,255,0.65)';
    g.lineWidth = 0.011;
    g.lineCap = 'round';
    for (const [x, y] of [[0.09, -0.3], [0.02, -0.14], [-0.06, -0.3], [-0.11, -0.04], [0.04, 0.06], [-0.18, -0.18]]) {
      g.beginPath();
      g.arc(x, y * sh.h, 0.03, -0.75, 0.15);
      g.stroke();
    }
  }
  if (golden) for (let i = 0; i < 4; i++) { g.fillStyle = css(0xffffff, 0.28); path(g, [[-0.3 + i * 0.2, -h], [-0.24 + i * 0.2, -h], [-0.36 + i * 0.2, h], [-0.42 + i * 0.2, h]]); g.fill(); }
  // The edges turn away from you, all the way round.
  if (!part) for (const [width, alpha] of [[0.3, 0.08], [0.17, 0.1], [0.07, 0.12]]) {
    bodyPath(g, sh);
    g.lineWidth = sh.h * width;
    g.strokeStyle = css(OUTLINE, alpha);
    g.stroke();
  }
  g.restore();

  if (!part) {
    bodyPath(g, sh);
    g.lineWidth = 0.018;
    g.strokeStyle = css(OUTLINE, 0.9);
    g.lineJoin = 'round';
    g.stroke();
  }

  face(g, spec, sh, body, belly);
  if (sh.own) sh.over?.(g, h, n => css(variant === 'bad' ? mix(n, 0x8a22d0, 0.5) : variant === 'giant' ? darken(n, 0.28) : n));
  }
  if (!want('side')) return;
  // Side fin.
  if (sh.own && sh.side !== undefined) { if (sh.side) fin(g, sh.side, SHARKS.has(spec.key) ? finC : lighten(finC, 0.12)); }
  else if (sh.own || spec.shape !== 'eel') {
    const big = SHARKS.has(spec.key) || spec.shape === 'orca';
    if (big) fin(g, [[0.16, h * 0.35], [0.04, h + 0.1, -0.1, h + 0.14], [0.02, h * 0.6, 0.01, h * 0.3]], spec.shape === 'orca' ? body : finC);
    else fin(g, [[0.13, h * 0.12], [0.0, h * 0.62, -0.09, h * 0.5], [-0.04, h * 0.1, 0.05, h * 0.02]], lighten(finC, 0.12), [0.14, h * 0.1]);
  }
  if (!sh.own && spec.key === 'oarfish') for (let i = 0; i < 5; i++) fin(g, [[0.36 - i * 0.035, -h * 0.8], [0.34 - i * 0.05, -0.2 - (i % 2) * 0.05, 0.27 - i * 0.05, -0.23 - (i % 2) * 0.04], [0.33 - i * 0.035, -h * 0.6]], finC);
}

function markings(g, spec, sh, stripe) {
  const h = sh.h / 2;
  if (spec.key === 'whaleshark') return;
  g.fillStyle = css(stripe, 0.92);
  if (spec.key === 'tiger') {
    for (const x of spec.stripes) { // saddle blotches with spots under them
      g.beginPath(); g.ellipse(x, -h * 0.72, 0.033, h * 0.55, 0.25, 0, Math.PI * 2); g.fill();
    }
    return;
  }
  for (const x of spec.stripes ?? []) {
    const w = spec.shape === 'disc' ? 0.075 : 0.055;
    path(g, [[x + w / 2, -h - 0.02], [x + w / 2 + 0.035, 0, x + w / 2 - 0.02, h * 0.75], [x - w / 2 - 0.02, h * 0.75], [x - w / 2 + 0.035, 0, x - w / 2, -h - 0.02]]);
    g.fill();
  }
}

function face(g, spec, sh, body, belly) {
  const h = sh.h / 2;
  const slim = spec.shape === 'eel' || spec.shape === 'long';
  const r = (sh.er ?? 1) * Math.min(0.082, Math.max(0.033, sh.h * (slim ? 0.2 : 0.13))) * (spec.eye ?? 1) * (spec.shape === 'orca' ? 0.6 : 1);
  const [ex, ey] = sh.eye ?? [SHARKS.has(spec.key) ? 0.34 : 0.3, -h * (slim ? 0.2 : 0.24)];
  // Gill line.
  g.strokeStyle = css(darken(body, 0.5), 0.55);
  g.lineWidth = 0.012;
  if (spec.shape !== 'orca' && !(sh.own && sh.gill === null && !SHARKS.has(spec.key))) {
    const slits = SHARKS.has(spec.key) ? 4 : 1;
    for (let i = 0; i < slits; i++) {
      g.beginPath();
      const gx = sh.gill ?? 0.19;
      g.moveTo(gx - i * 0.028, -h * (slits > 1 ? 0.22 : 0.55));
      g.quadraticCurveTo(gx - 0.07 - i * 0.028, 0, gx - i * 0.028, h * (slits > 1 ? 0.34 : 0.6));
      g.stroke();
    }
  }
  // Mouth.
  const mouthY = h * (sh.nose > 0.6 ? 0.28 : 0.2);
  if (sh.own && sh.fangs) { // an open mouth full of teeth
    const [cx, cy] = sh.fangs, nx = sh.out[0][0] - 0.015, ny = sh.out[0][1];
    path(g, [[nx, ny], [(nx + cx) / 2, (ny + cy) / 2 - 0.02, cx, cy], [(nx + cx) / 2 + 0.02, cy + 0.055, nx - 0.04, ny + 0.035]]);
    ink(g, css(0x5a1424), 0.01);
    g.fillStyle = '#fff';
    for (let i = 0; i < 4; i++) {
      const t = (i + 0.3) / 4.4, x = nx + (cx - nx) * t, y = ny + (cy - ny) * t - 0.01;
      path(g, [[x, y], [x - 0.016, y + 0.044], [x - 0.032, y + 0.006]]);
      g.fill();
    }
  } else if (sh.own && sh.mouth !== undefined) {
    if (sh.mouth) {
      const [x0, y0, cx, cy, x1, y1] = sh.mouth;
      g.strokeStyle = css(OUTLINE, 0.75);
      g.lineWidth = 0.014;
      g.lineCap = 'round';
      g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(cx, cy, x1, y1); g.stroke();
    }
  } else if (spec.teeth || !sh.own && SHARKS.has(spec.key) && spec.behavior === 'hunter') {
    path(g, [[0.49, 0.03], [0.4, mouthY * 0.7, 0.26, mouthY], [0.36, mouthY + h * 0.55, 0.47, mouthY * 0.55]]);
    ink(g, css(0x5a1424), 0.01);
    g.fillStyle = '#fff';
    for (let i = 0; i < 5; i++) {
      const t = i / 5, x = 0.47 - t * 0.19, y = 0.045 + t * (mouthY - 0.045);
      path(g, [[x, y], [x - 0.016, y + 0.035], [x - 0.032, y + 0.006]]);
      g.fill();
    }
  } else {
    g.strokeStyle = css(OUTLINE, 0.75);
    g.lineWidth = 0.014;
    g.lineCap = 'round';
    g.beginPath();
    if (sh.own) g.moveTo(sh.out[0][0] - 0.02, sh.out[0][1] + 0.012), g.quadraticCurveTo(0.42, mouthY + 0.02, 0.37, mouthY * 0.7);
    else {
    g.moveTo(0.485, 0.04);
    g.quadraticCurveTo(0.42, mouthY + 0.02, spec.shape === 'fat' ? 0.32 : 0.38, mouthY * (spec.shape === 'fat' ? 1.1 : 0.8));
    }
    g.stroke();
  }
  if (!sh.own && spec.key === 'parrot') { path(g, [[0.5, 0.01], [0.46, -0.05, 0.42, -0.02], [0.43, 0.05, 0.47, 0.07]]); ink(g, css(0xf4f0d8), 0.01); }
  if (!sh.own && (spec.key === 'humphead' || spec.key === 'bumphead')) { g.beginPath(); g.ellipse(0.29, -h * 0.82, 0.12, h * 0.34, -0.35, 0, Math.PI * 2); ink(g, css(darken(body, 0.08))); }
  // Eye: white, a big pupil looking ahead, and a glint.
  disc(g, ex, ey, r * 1.12, css(OUTLINE, 0.9));
  disc(g, ex, ey, r, '#fff');
  disc(g, ex + r * 0.22, ey + r * 0.04, r * 0.62, '#10131f');
  disc(g, ex + r * 0.42, ey - r * 0.34, r * 0.3, '#fff');
  disc(g, ex - r * 0.04, ey + r * 0.36, r * 0.13, 'rgba(255,255,255,0.85)'); // a second, smaller glint
  if (spec.behavior === 'hunter') { // a frowning brow: this one means it
    g.strokeStyle = css(OUTLINE, 0.95);
    g.lineWidth = r * 0.5;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(ex - r * 1.3, ey - r * 1.45);
    g.lineTo(ex + r * 1.25, ey - r * 0.7);
    g.stroke();
  }
}

// Spikes all round the body (puffers when they puff up; spiny fish always).
function spikes(g, sh, len, color) {
  const h = sh.h / 2;
  for (let i = 0; i < 22; i++) {
    const a = i / 22 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), x = c * 0.38, y = s * h;
    const nx = c / 0.38, ny = s / h, m = Math.hypot(nx, ny);
    path(g, [[x - s * 0.035, y + c * 0.025], [x + nx / m * len, y + ny / m * len], [x + s * 0.035, y - c * 0.025]]);
    ink(g, css(color), 0.008);
  }
}

// ---------- Sprites ----------
const sprites = new Map();
function spriteFor(spec, variant) {
  const key = `${spec.key}/${variant ?? ''}`;
  if (sprites.has(key)) return sprites.get(key);
  const px = spec.key.startsWith('apex') ? 560 : 240; // pixels per body length
  const c = canvas(BOX * px, BOX * px), g = c.getContext('2d');
  g.setTransform(px, 0, 0, px, c.width / 2, c.height / 2);
  if (variant === 'speedy') { g.shadowColor = '#2a9dff'; g.shadowBlur = px * 0.1; }
  const plain = canvas(c.width, c.height), p = plain.getContext('2d');
  p.setTransform(px, 0, 0, px, c.width / 2, c.height / 2);
  paintFish(p, spec, variant);
  g.drawImage(plain, -c.width / 2 / px, -c.height / 2 / px, c.width / px, c.height / px);
  if (variant === 'speedy') g.drawImage(plain, -c.width / 2 / px, -c.height / 2 / px, c.width / px, c.height / px);
  const out = { c, px, key, tints: new Map() };
  sprites.set(key, out);
  return out;
}
// The sprite's silhouette in one colour (for outlines and flashes).
function silhouette(sp, color) {
  if (sp.tints.has(color)) return sp.tints.get(color);
  const c = canvas(sp.c.width / 2, sp.c.height / 2), g = c.getContext('2d'); // half size is plenty for an outline
  g.drawImage(sp.c, 0, 0, c.width, c.height);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = css(color);
  g.fillRect(0, 0, c.width, c.height);
  sp.tints.set(color, c);
  return c;
}

// ---------- Turning views ----------
// A fish turning round is drawn as a rounded thing, not a flat card: the side art is wrapped over a body with
// thickness (each slice across it an oval) and seen from the new angle, so the face comes round with both eyes.
export const TURNS = 6; // steps from side on (0) to head on (6)
const THICK = { oval: 0.85, disc: 0.68, fat: 0.95, long: 0.95, round: 1, torpedo: 0.95, eel: 1, orca: 0.95 }; // width / height
const turns = new Map(); // the most recently used views, so phones don't run out of canvas memory
function turnSprite(spec, variant, step) {
  const key = `${spec.key}/${variant ?? ''}/${step}`;
  let out = turns.get(key);
  if (out) { turns.delete(key); turns.set(key, out); return out; }
  const px = spec.key.startsWith('apex') ? 320 : 180, size = Math.ceil(BOX * px);
  const angle = step / TURNS * Math.PI / 2, cos = Math.cos(angle), sin = Math.sin(angle);
  const layer = part => {
    const c = canvas(size, size), g = c.getContext('2d', { willReadFrequently: part === 'body' });
    g.setTransform(px, 0, 0, px, size / 2, size / 2);
    bare = part === 'flat';
    paintFish(g, spec, variant, part);
    bare = false;
    return c;
  };
  const flat = layer('flat'), side = layer('side'), texture = layer('body'), body = wrap(texture, bodyDepth(texture, THICK[spec.shape]), cos, sin, 250);
  const fins = wrap(flat, finDepth(flat, px), cos, sin, 110);
  const c = canvas(size, size), g = c.getContext('2d');
  const half = shapeOf(spec).h / 2 * THICK[spec.shape] * 0.85; // how far out the side fins are fixed
  // The side fins are paddles fixed to the flanks: they spread outwards and droop a little as the fish faces you.
  const sideFin = z => { // near side (z > 0) comes round to the left, the far one to the right
    const out = z > 0 ? 1 : -1, root = 0.1 * px;
    g.save();
    g.translate(size / 2 + (0.1 * cos * px) - z * sin * px, size / 2);
    g.rotate(-out * 0.4 * sin);
    g.scale(z > 0 ? Math.max(cos, 0.7 * sin) : -0.7 * sin, 1 + 0.15 * sin);
    g.drawImage(side, -size / 2 - root, -size / 2);
    g.restore();
  };
  if (step > 1) sideFin(-half);
  const r0 = canvas(size, size), r1 = r0.getContext('2d'); // the fins' outline goes under the body
  r1.drawImage(fins, 0, 0);
  r1.globalCompositeOperation = 'source-in';
  r1.fillStyle = css(OUTLINE, 0.85);
  r1.fillRect(0, 0, size, size);
  for (let i = 0; i < 8; i++) g.drawImage(r0, Math.cos(i * Math.PI / 4) * px * 0.01, Math.sin(i * Math.PI / 4) * px * 0.01);
  g.drawImage(fins, 0, 0);
  const rim = canvas(size, size), r = rim.getContext('2d');
  const outlined = shape => { // a thin dark line round it, then the shape itself
    r.globalCompositeOperation = 'copy';
    r.drawImage(shape, 0, 0);
    r.globalCompositeOperation = 'source-in';
    r.fillStyle = css(OUTLINE, 0.9);
    r.fillRect(0, 0, size, size);
    for (let i = 0; i < 8; i++) g.drawImage(rim, Math.cos(i * Math.PI / 4) * px * 0.01, Math.sin(i * Math.PI / 4) * px * 0.01);
    g.drawImage(shape, 0, 0);
  };
  outlined(body);
  sideFin(half);
  for (const used of [flat, side, texture, fins, body, rim, r0]) used.width = used.height = 0; // hand the memory straight back
  out = { c, px, tints: new Map() };
  turns.set(key, out);
  if (turns.size > 120) turns.delete(turns.keys().next().value);
  return out;
}
// Views are built ahead of time, one at a time between frames, so a fish's first turn doesn't stutter.
const queue = [];
let building = false;
function prepareTurns(spec, variant) {
  for (let step = 1; step <= TURNS; step++) queue.push([spec, variant, step]);
  if (queue.length > 120) queue.splice(0, queue.length - 120);
  if (!building) { building = true; setTimeout(buildNext, 30); }
}
function buildNext() {
  let job = queue.shift();
  while (job && turns.has(`${job[0].key}/${job[1] ?? ''}/${job[2]}`)) job = queue.shift();
  if (job) turnSprite(...job);
  building = queue.length > 0;
  if (building) setTimeout(buildNext, 30);
}
// How far each pixel of a layer's side art stands out from the middle (pixels), or -1 where there's nothing.
// A body is an oval in every slice across it.
function bodyDepth(source, thick) {
  const n = source.width, src = source.getContext('2d').getImageData(0, 0, n, n).data, depth = new Float32Array(n * n).fill(-1);
  for (let x = 0; x < n; x++) {
    let top = -1, end = -1;
    for (let y = 0; y < n; y++) if (src[(y * n + x) * 4 + 3] > 250) { if (top < 0) top = y; end = y; }
    if (top < 0) continue;
    const half = (end - top) / 2 + 0.5;
    for (let y = top; y <= end; y++) {
      const u = Math.max(-1, Math.min(1, (y - top - half + 0.5) / half));
      depth[y * n + x] = half * thick * Math.sqrt(1 - u * u);
    }
  }
  return depth;
}
// Fins and tail are rounded blades: plump in the middle and near the body, thin at their edges and tips.
function finDepth(source, px) {
  const n = source.width, src = source.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, n, n).data;
  const edge = new Float32Array(n * n); // distance to the nearest edge, in pixels (two sweeps are close enough)
  for (let i = 0; i < n * n; i++) edge[i] = src[i * 4 + 3] > 110 ? n : 0;
  for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) {
    const i = y * n + x;
    if (edge[i]) edge[i] = Math.min(edge[i], edge[i - 1] + 1, edge[i - n] + 1);
  }
  for (let y = n - 2; y > 0; y--) for (let x = n - 2; x > 0; x--) {
    const i = y * n + x;
    if (edge[i]) edge[i] = Math.min(edge[i], edge[i + 1] + 1, edge[i + n] + 1);
  }
  const depth = new Float32Array(n * n).fill(-1);
  for (let y = 0; y < n; y++) {
    const reach = Math.abs(y - n / 2) / px, taper = 1 - 0.75 * Math.max(0, Math.min(1, (reach - 0.12) / 0.2));
    for (let x = 0; x < n; x++) if (edge[y * n + x]) depth[y * n + x] = 0.09 * px * taper * Math.sqrt(Math.min(1, edge[y * n + x] / (0.05 * px)));
  }
  return depth;
}
// Side art with depth, seen after turning it towards you. Row by row: every point of the near and far sides moves
// to where it now shows, and the one closest to you wins. solid: how opaque a pixel must be to count.
function wrap(source, depthMap, cos, sin, solid) {
  const n = source.width, mid = n / 2, src = source.getContext('2d').getImageData(0, 0, n, n).data;
  const out = canvas(n, n), o = out.getContext('2d'), img = o.createImageData(n, n), near = new Float32Array(n);
  for (let y = 0; y < n; y++) {
    near.fill(-Infinity);
    const fill = (x0, z0, i0, x1, z1, i1) => { // the pixels of this row between two points of the skin
      const a = Math.max(0, Math.floor(Math.min(x0, x1))), b = Math.min(n - 1, Math.ceil(Math.max(x0, x1)));
      for (let p = a; p <= b; p++) {
        const t = x1 === x0 ? 1 : Math.max(0, Math.min(1, (p - x0) / (x1 - x0))), z = z0 + (z1 - z0) * t;
        if (z <= near[p]) continue;
        near[p] = z;
        const k = t < 0.5 ? i0 : i1, q = (y * n + p) * 4;
        img.data[q] = src[k];
        img.data[q + 1] = src[k + 1];
        img.data[q + 2] = src[k + 2];
        img.data[q + 3] = 255;
      }
    };
    const ends = [[], []]; // where each unbroken run of this row ends, on the near and far sides
    for (const flank of [1, -1]) {
      let last = null, run = 0;
      for (let x = 0; x <= n; x++) {
        const i = (y * n + x) * 4, deep = x < n ? depthMap[y * n + x] : -1;
        if (deep < 0 || src[i + 3] <= solid) {
          if (last) ends[flank > 0 ? 0 : 1][run++] = last;
          last = null;
          continue;
        }
        const z = flank * deep, dx = x - mid, X = mid + dx * cos - z * sin, Z = dx * sin + z * cos;
        if (last) fill(last[0], last[1], last[2], X, Z, i);
        last = [X, Z, i];
      }
    }
    if (sin > 0) ends[0].forEach(([x0, z0, i0], k) => { // the front of each run, where the two sides meet
      const [x1, z1, i1] = ends[1][k];
      fill(x0, z0 - 1, i0, x1, z1 - 1, i1);
    });
    // Round it off: each row darkens towards where the skin turns out of sight.
    let l = 0, r = n - 1;
    while (l < n && near[l] === -Infinity) l++;
    while (r > l && near[r] === -Infinity) r--;
    for (let p = l; p <= r; p++) {
      const u = (p - (l + r) / 2) / ((r - l) / 2 + 1), light = 0.72 + 0.28 * Math.sqrt(1 - u * u * 0.9), q = (y * n + p) * 4;
      img.data[q] *= light;
      img.data[q + 1] *= light;
      img.data[q + 2] *= light;
    }
  }
  o.putImageData(img, 0, 0);
  return out;
}

// Draws a sprite canvas (1 unit = one body length) with a swimming wave: slices towards the tail move more.
function wave(g, img, px, amp, phase, slices) {
  const W = img.width / px, H = img.height / px, x0 = -W / 2;
  if (slices < 2 || Math.abs(amp) < 0.002) return g.drawImage(img, x0, -H / 2, W, H);
  const head = 0.2; // the head (right of this) holds still
  const hx = Math.round((head - x0) * px);
  g.drawImage(img, hx, 0, img.width - hx, img.height, x0 + hx / px, -H / 2, (img.width - hx) / px, H);
  const sw = hx / slices;
  for (let i = 0; i < slices; i++) {
    const sx = i * sw, mid = x0 + (sx + sw / 2) / px, u = Math.min(1.25, (head - mid) / 0.75);
    const dy = amp * u * u * Math.sin(phase + mid * 4.5);
    g.drawImage(img, sx, 0, sw + 1.5, img.height, x0 + sx / px, -H / 2 + dy, (sw + 1.5) / px, H);
  }
}
const slicesFor = g => { // fewer slices for a fish that's small on screen
  const m = g.getTransform(), size = Math.hypot(m.a, m.b);
  return size < 26 ? 0 : size < 90 ? 7 : size < 260 ? 12 : 20;
};

// ---------- A fish in the scene ----------
// One fish at length 1, facing +x. root: position and size. The game turns it with yaw.rotation.y (0 = facing
// right, -PI = left), tips it with pitch.rotation.z, rolls it with pitch.rotation.x, and swims it with swim/swing.
function fishObj(draw, order = 30) {
  const o = { root: null, yaw: { rotation: { y: 0 } }, pitch: { rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, set(x, y) { this.x = x; this.y = y; } } },
    tail: { rotation: { x: 0, y: 0, z: 0 } }, spikes: null, swim: 0, swing: 0.6, flash: 0, rim: null, mats: null };
  const emissive = { setRGB: r => { o.flash = r; } };
  o.mats = { body: { emissive }, stripe: { emissive } };
  o.root = new Node(g => draw(g, o), order);
  return o;
}
// Turns the canvas to the fish's facing, tilt and roll. Leaves it in canvas axes (y down), body length 1.
// squash: thin the picture as the fish turns (the moray). Fish with turning views only need mirroring.
function orient(g, o, squash = true) {
  const yaw = o.yaw.rotation.y, c = Math.cos(yaw), side = c >= 0 ? 1 : -1;
  const sx = side * (squash ? Math.max(0.14, Math.min(1, Math.abs(c) / 0.939)) : 1);
  const rx = o.pitch.rotation.x, roll = Math.cos(rx);
  const sy = rx > 1.15 && rx < 1.45 ? -0.9 : Math.abs(roll) < 0.35 ? (roll < 0 ? -0.35 : 0.35) : roll; // 1.3: stunned, belly up
  g.rotate(o.pitch.rotation.z * side);
  g.scale(sx * o.pitch.scale.x, -sy * o.pitch.scale.y);
}

function drawFish(g, o) {
  g.save();
  orient(g, o, false);
  g.scale(1.14, 1.14); // drawn a touch bigger than its touch circle, so it reads on a phone
  const turned = Math.acos(Math.min(1, Math.abs(Math.cos(o.yaw.rotation.y)) / 0.939)) / (Math.PI / 2), step = Math.round(turned * TURNS);
  const sp = step ? turnSprite(o.spec, o.variant, step) : o.sprite, slices = slicesFor(g);
  const amp = 0.075 * o.swing * (o.spec.shape === 'eel' ? 1.5 : o.spec.shape === 'round' ? 0.4 : 1) * (1 - turned);
  if (o.rim?.visible) { // an outline: the silhouette nudged out in eight directions, then the fish on top
    const sil = silhouette(sp, o.rim.color), t = o.rim.t * 0.8;
    for (let i = 0; i < 8; i++) {
      g.save();
      g.translate(Math.cos(i * Math.PI / 4) * t, Math.sin(i * Math.PI / 4) * t);
      wave(g, sil, sp.px / 2, amp, o.swim, Math.min(slices, 7));
      g.restore();
    }
  }
  if (o.spikes && o.spec.behavior === 'puff' && o.spikes.scale.x > 0.05) spikes(g, shapeOf(o.spec), 0.13 * o.spikes.scale.x, o.spec.fin);
  wave(g, sp.c, sp.px, amp, o.swim, slices);
  if (o.flash > 0.02) { g.globalAlpha = Math.min(0.7, o.flash); wave(g, silhouette(sp, 0xff2030), sp.px / 2, amp, o.swim, slices); }
  g.restore();
}

// A jellyfish at size 1: a see-through glowing bell and tentacles that trail and wave. spec.style changes the build:
// float (a sail of gas on the surface, long blue strings), crown (a grooved, spiky-edged bell), ribs (a clear dome
// full of fine lines), comb (an egg with shimmering rainbow rows and two strings), veil (a wide hat over long ribbons).
function drawJelly(g, o) {
  const s = o.spec, style = s.style ?? 'bell', t = o.swim;
  g.save();
  g.scale(o.pitch.scale.x, o.pitch.scale.y);
  const glow = g.createRadialGradient(0, 0.1, 0.05, 0, 0.1, 0.75);
  glow.addColorStop(0, css(lighten(s.body, 0.3), 0.35));
  glow.addColorStop(1, css(s.body, 0));
  disc(g, 0, 0.1, 0.75, glow);
  g.lineCap = 'round';
  const strings = (n, spread, length, wide) => {
    for (let i = 0; i < n; i++) {
      const x = -spread + i * 2 * spread / Math.max(1, n - 1), len = length * (0.8 + (i % 3) * 0.18), sway = Math.sin(t + i * 0.9) * 0.08 + o.tail.rotation.z * 0.5;
      g.strokeStyle = css(i % 2 ? s.fin : lighten(s.fin, 0.25), 0.8);
      g.lineWidth = i % 2 ? wide * 0.55 : wide;
      g.beginPath();
      g.moveTo(x, 0.02);
      g.bezierCurveTo(x + sway, -len * 0.35, x - sway, -len * 0.7, x + sway * 1.4, -len);
      g.stroke();
    }
  };
  if (style === 'veil') for (const [x, k] of [[-0.12, 0], [0.12, 2]]) { // two long ribbons, thinning to a point
    const sway = Math.sin(t * 0.7 + k) * 0.1;
    g.beginPath(); g.moveTo(x - 0.1, 0.05); g.bezierCurveTo(x - 0.16 + sway, -0.4, x + 0.1 - sway, -0.7, x + sway * 1.6, -1.15);
    g.bezierCurveTo(x + 0.2 - sway, -0.7, x + sway, -0.4, x + 0.1, 0.05); g.closePath();
    g.fillStyle = css(k ? s.fin : darken(s.body, 0.15), 0.8); g.fill();
  } else if (style === 'comb') strings(2, 0.14, 0.75, 0.016);
  else strings(style === 'float' ? 7 : style === 'crown' ? 8 : 9, style === 'float' ? 0.24 : 0.34, style === 'float' ? 0.95 : style === 'ribs' ? 0.55 : 0.7, style === 'crown' ? 0.034 : 0.026);
  const grad = g.createRadialGradient(-0.12, 0.28, 0.02, 0, 0.1, 0.55);
  const clear = style === 'ribs' || style === 'comb' ? 0.55 : 1;
  grad.addColorStop(0, css(s.belly, 0.95 * clear));
  grad.addColorStop(0.55, css(s.body, 0.72 * clear));
  grad.addColorStop(1, css(s.fin, 0.85 * clear));
  const line = css(darken(s.fin, 0.35), 0.9);
  g.beginPath();
  if (style === 'float') {
    g.moveTo(-0.48, 0.02); g.quadraticCurveTo(-0.3, 0.16, -0.18, 0.3); g.quadraticCurveTo(0.02, 0.5, 0.2, 0.36); g.quadraticCurveTo(0.42, 0.2, 0.46, 0.04); g.quadraticCurveTo(0, -0.1, -0.48, 0.02);
  } else if (style === 'comb') g.ellipse(0, 0.08, 0.3, 0.42, 0, 0, Math.PI * 2);
  else if (style === 'crown') {
    g.moveTo(-0.44, -0.04); g.bezierCurveTo(-0.5, 0.34, -0.2, 0.5, 0, 0.52); g.bezierCurveTo(0.2, 0.5, 0.5, 0.34, 0.44, -0.04);
    for (let i = 0; i < 6; i++) { const x = 0.44 - i * 0.147; g.lineTo(x - 0.05, 0.08); g.lineTo(x - 0.147, i === 5 ? -0.04 : -0.07); }
  } else if (style === 'veil') {
    g.moveTo(-0.56, 0.02); g.bezierCurveTo(-0.42, 0.42, 0.42, 0.42, 0.56, 0.02); g.quadraticCurveTo(0.28, 0.1, 0, 0.03); g.quadraticCurveTo(-0.28, 0.1, -0.56, 0.02);
  } else {
    g.moveTo(-0.5, 0);
    g.bezierCurveTo(-0.52, 0.52, 0.52, 0.52, 0.5, 0);
    for (let i = 0; i < 5; i++) g.quadraticCurveTo(0.4 - i * 0.2, 0.1, 0.3 - i * 0.2, 0);
  }
  g.closePath();
  ink(g, grad, 0.018, line);
  if (style === 'float') { // the pink ridge along the sail
    g.beginPath(); g.moveTo(-0.4, 0.08); g.quadraticCurveTo(-0.08, 0.5, 0.14, 0.4); g.quadraticCurveTo(0.3, 0.32, 0.4, 0.12);
    g.strokeStyle = css(s.belly, 0.95); g.lineWidth = 0.035; g.stroke();
    for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-0.2 + i * 0.12, 0.05); g.lineTo(-0.14 + i * 0.1, 0.3); g.strokeStyle = css(0xffffff, 0.4); g.lineWidth = 0.014; g.stroke(); }
  } else if (style === 'comb') for (let i = 0; i < 4; i++) for (let j = 0; j < 9; j++) { // rainbow lights running down each row
    const x = (-0.75 + i * 0.5) * 0.3 * Math.sqrt(1 - ((j - 4) / 5.2) ** 2), y = 0.4 - j * 0.08;
    disc(g, x, y, 0.017, `hsla(${(j * 40 + i * 30 + t * 40) % 360},100%,72%,0.95)`);
  } else if (style === 'crown') {
    for (const x of [-0.26, -0.09, 0.09, 0.26]) { g.beginPath(); g.moveTo(x * 1.25, 0.04); g.quadraticCurveTo(x * 1.2, 0.3, x * 0.4, 0.46); g.strokeStyle = css(darken(s.fin, 0.2), 0.7); g.lineWidth = 0.02; g.stroke(); }
    g.beginPath(); g.moveTo(-0.42, 0.13); g.quadraticCurveTo(0, 0.06, 0.42, 0.13); g.strokeStyle = css(s.belly, 0.8); g.lineWidth = 0.02; g.stroke();
  } else if (style === 'ribs') {
    for (let i = 0; i < 9; i++) { const x = -0.4 + i * 0.1; g.beginPath(); g.moveTo(x, 0.05); g.quadraticCurveTo(x * 1.05, 0.26, x * 0.2, 0.36); g.strokeStyle = css(s.belly, 0.6); g.lineWidth = 0.011; g.stroke(); }
    for (let i = 0; i < 9; i++) disc(g, -0.42 + i * 0.105, 0.045, 0.02, css(lighten(s.body, 0.5), 0.6 + 0.4 * Math.sin(t * 2 + i)));
  } else if (style === 'veil') {
    for (let i = 0; i < 7; i++) { const x = -0.42 + i * 0.14; g.beginPath(); g.moveTo(x, 0.08); g.quadraticCurveTo(x, 0.22, x * 0.3, 0.3); g.strokeStyle = css(s.belly, 0.45); g.lineWidth = 0.014; g.stroke(); }
  } else for (let i = 0; i < 4; i++) disc(g, -0.21 + i * 0.14, 0.17 + (i % 2) * 0.06, 0.035, css(0xffffff, 0.55));
  g.restore();
}

// The Giant Moray at length 1, drawn like the real thing: one thick muscular body (segs ripple it) running into a
// heavy head with long jaws that gape, fang teeth, tube nostrils, a gill hole, a low fin all down its back and
// mottled skin.
function drawSerpent(g, o) {
  const s = o.spec, T = s.thick ?? 0.09, n = o.segs.length;
  g.save();
  orient(g, o);
  const flash = o.flash, col = c => css(mix(c, 0xff2030, flash)), line = css(OUTLINE, 0.9);
  const ripple = i => -o.segs[i].position.y, hy = ripple(0);
  // The body behind the head: thick to a blunt tail, a touch fuller at the nape.
  const pts = [];
  for (let i = 0; i < n; i++) {
    const x = 0.36 - i * 0.88 / (n - 1), t = (0.3 - x) / 0.82;
    if (t >= 0) pts.push({ x, y: ripple(i), r: T * (1 - t * t * 0.68) * (1 + 0.1 * Math.sin(Math.PI * Math.min(1, t * 3))) });
  }
  const tail = pts[pts.length - 1];
  const smooth = list => { // curve on through the points, from wherever the pen is
    for (let i = 0; i < list.length - 1; i++) g.quadraticCurveTo(list[i][0], list[i][1], (list[i][0] + list[i + 1][0]) / 2, (list[i][1] + list[i + 1][1]) / 2);
    g.lineTo(...list[list.length - 1]);
  };
  const H = (x, y) => [x, hy + y * T]; // a point on the head, its height in body half-widths
  const back = pts.map(p => [p.x, p.y - p.r]), belly = pts.map(p => [p.x, p.y + p.r]);
  // The fins: along the whole back, and under the rear half.
  for (const [from, rise, side] of [[1, 0.55, -1], [Math.floor(pts.length * 0.5), 0.36, 1]]) {
    const part = pts.slice(from), edge = part.map((p, i) => [p.x - 0.012, p.y + side * (p.r + T * rise * Math.sin(Math.PI * (0.12 + 0.82 * i / part.length)))]);
    g.beginPath();
    g.moveTo(part[0].x, part[0].y + side * part[0].r * 0.7);
    smooth([...edge, [tail.x - 0.03, tail.y]]);
    smooth(part.map(p => [p.x, p.y + side * p.r * 0.5]).reverse());
    g.closePath();
    ink(g, col(s.fin), 0.005, line);
    g.strokeStyle = css(OUTLINE, 0.3);
    g.lineWidth = 0.003;
    for (let i = 1; i < part.length; i++) { g.beginPath(); g.moveTo(part[i].x, part[i].y + side * part[i].r * 0.9); g.lineTo(...edge[i]); g.stroke(); }
  }
  const gape = 0.14 - o.jaw.rotation.z, hinge = H(0.365, 0.2);
  const swing = (x, y) => { // a point of the lower jaw, swung open about its hinge
    const [px, py] = H(x, y), c = Math.cos(gape), k = Math.sin(gape), dx = px - hinge[0], dy = py - hinge[1];
    return [hinge[0] + dx * c - dy * k, hinge[1] + dx * k + dy * c];
  };
  const fang = (x, y, len, lean) => { // a thin hooked tooth: down from the upper jaw (len > 0), up from the lower
    g.beginPath(); g.moveTo(x - 0.0045, y); g.quadraticCurveTo(x - lean, y + len * 0.6, x - lean * 1.6, y + len); g.quadraticCurveTo(x, y + len * 0.45, x + 0.0045, y); g.closePath();
    g.fillStyle = '#f3efdc'; g.fill();
  };
  // Inside the mouth.
  g.beginPath(); g.moveTo(...hinge); g.lineTo(...H(0.522, -0.18)); g.lineTo(...swing(0.515, 0.16)); g.closePath();
  g.fillStyle = col(0x4a1420); g.fill();
  // Lower jaw, then its teeth.
  g.beginPath();
  g.moveTo(...H(0.29, 0.3));
  g.lineTo(...hinge);
  g.quadraticCurveTo(...swing(0.44, 0.22), ...swing(0.516, 0.12));
  g.quadraticCurveTo(...swing(0.532, 0.36), ...swing(0.49, 0.54));
  g.quadraticCurveTo(...swing(0.42, 0.9), ...H(0.31, 1.02));
  g.closePath();
  ink(g, col(mix(s.body, s.belly, 0.25)), 0.006, line);
  for (let i = 0; i < 9; i++) disc(g, ...swing(0.37 + i * 0.015, 0.5 + (i % 3) * 0.14), T * (0.05 + (i % 2) * 0.04), css(s.stripe, 0.45));
  for (const [x, len] of [[0.502, 0.5], [0.478, 0.34], [0.456, 0.42], [0.434, 0.26], [0.414, 0.22]]) fang(...swing(x, 0.2), -len * T, 0.006);
  // Head and body in one piece.
  const outline = () => {
    g.beginPath();
    g.moveTo(tail.x - 0.026, tail.y);
    g.quadraticCurveTo(tail.x - 0.026, tail.y - tail.r, tail.x, tail.y - tail.r);
    smooth(back.slice().reverse());
    g.bezierCurveTo(...H(0.34, -1.24), ...H(0.39, -1.2), ...H(0.425, -0.98)); // the heavy nape
    g.quadraticCurveTo(...H(0.455, -0.78), ...H(0.483, -0.75));               // brow
    g.quadraticCurveTo(...H(0.535, -0.62), ...H(0.53, -0.2));                 // blunt snout
    g.quadraticCurveTo(...H(0.47, 0.06), ...hinge);                           // upper lip
    g.quadraticCurveTo(...H(0.34, 0.75), pts[0].x, pts[0].y + pts[0].r);      // throat
    smooth(belly.slice(1));
    g.quadraticCurveTo(tail.x - 0.026, tail.y + tail.r, tail.x - 0.026, tail.y);
    g.closePath();
  };
  outline();
  const skin = g.createLinearGradient(0, hy - T * 1.2, 0, hy + T * 1.1); // dark back, pale belly
  skin.addColorStop(0, col(darken(s.body, 0.3)));
  skin.addColorStop(0.5, col(s.body));
  skin.addColorStop(1, col(mix(s.body, s.belly, 0.6)));
  g.fillStyle = skin;
  g.fill();
  g.save();
  g.clip();
  const rnd = k => { const v = Math.sin(k * 91.7) * 4375.85; return v - Math.floor(v); };
  const spine = [{ x: 0.47, y: hy, r: T * 0.8 }, { x: 0.41, y: hy, r: T }, { x: 0.35, y: hy, r: T }, ...pts];
  spine.forEach((p, i) => { // mottling: irregular dark blotches and pale flecks that ride with the body
    for (let j = 0; j < 9; j++) {
      const k = i * 17 + j, x = p.x + (rnd(k) - 0.5) * 0.06, y = p.y + (rnd(k + 0.3) - 0.62) * 2 * p.r, size = p.r * (0.05 + rnd(k + 0.6) * (j < 5 ? 0.17 : 0.06));
      g.beginPath();
      g.ellipse(x, y, size * (1 + rnd(k + 0.8)), size, rnd(k + 0.9) * 3, 0, Math.PI * 2);
      g.fillStyle = j < 5 ? css(s.stripe, 0.6) : css(s.belly, 0.6);
      g.fill();
    }
  });
  g.lineCap = 'round';
  for (const [k, shade, width] of [[-0.55, 'rgba(255,255,255,0.16)', 0.42], [-0.62, 'rgba(255,255,255,0.22)', 0.14], [0.95, css(OUTLINE, 0.28), 0.6]]) { // wet and round
    g.strokeStyle = shade;
    g.lineWidth = T * width;
    g.beginPath();
    g.moveTo(...H(0.47, k * 0.85));
    smooth(pts.slice(0, -1).map(p => [p.x, p.y + k * p.r]));
    g.stroke();
  }
  g.restore();
  outline();
  g.strokeStyle = line;
  g.lineWidth = 0.007;
  g.lineJoin = 'round';
  g.stroke();
  g.strokeStyle = css(OUTLINE, 0.3);
  g.lineWidth = 0.004;
  g.lineCap = 'round';
  for (const [x, a, b] of [[0.33, -0.6, 0.65], [0.3, -0.4, 0.75]]) { // skin folds behind the head
    g.beginPath(); g.moveTo(...H(x, a)); g.quadraticCurveTo(...H(x - 0.022, (a + b) / 2), ...H(x - 0.004, b)); g.stroke();
  }
  g.beginPath(); g.moveTo(...H(0.522, -0.2)); g.quadraticCurveTo(...H(0.45, 0.0), ...H(0.35, 0.3)); g.stroke(); // the line of the mouth runs back past the eye
  g.beginPath(); g.ellipse(...H(0.31, 0.12), 0.008, T * 0.17, -0.3, 0, Math.PI * 2); g.fillStyle = css(OUTLINE, 0.9); g.fill(); // gill hole
  for (const [x, len] of [[0.51, 0.52], [0.488, 0.34], [0.466, 0.44], [0.443, 0.26], [0.422, 0.22], [0.402, 0.18]]) fang(...H(x, -0.2 + (0.51 - x) * 3.4), len * T, 0.007);
  for (const [x, y, dx, dy] of [[0.519, -0.52, 0.01, -0.09], [0.492, -0.72, 0.001, -0.08]]) { // tube nostrils
    g.beginPath(); g.moveTo(...H(x, y)); g.lineTo(...H(x + dx, y + dy));
    g.strokeStyle = line; g.lineWidth = 0.012; g.stroke();
    g.strokeStyle = col(s.belly); g.lineWidth = 0.006; g.stroke();
  }
  const [ex, ey] = H(0.47, -0.45);
  disc(g, ex, ey, T * 0.21, line);
  disc(g, ex, ey, T * 0.17, col(0xd9d27a));
  disc(g, ex + T * 0.02, ey, T * 0.085, '#0b0d16');
  disc(g, ex - T * 0.035, ey - T * 0.06, T * 0.035, 'rgba(255,255,255,0.9)');
  g.strokeStyle = line;
  g.lineWidth = 0.007;
  g.beginPath(); g.moveTo(...H(0.438, -0.72)); g.quadraticCurveTo(...H(0.47, -0.76), ...H(0.502, -0.56)); g.stroke(); // hooded brow
  g.restore();
}

export function makeFish(spec, variant = null) {
  const o = buildFish(spec, variant);
  o.root.fish = o; // so the shadows on the sand can find every fish in the scene
  return o;
}
function buildFish(spec, variant) {
  if (spec.shape === 'jelly') {
    const o = fishObj(drawJelly, 28);
    o.spec = spec;
    return o;
  }
  if (spec.serpent) {
    const o = fishObj(drawSerpent, 32);
    Object.assign(o, { spec, segs: Array.from({ length: 20 }, () => ({ position: { y: 0, z: 0 } })), jaw: { rotation: { z: 0 } } });
    return o;
  }
  const o = fishObj(drawFish);
  o.spec = spec;
  o.variant = variant;
  o.sprite = spriteFor(spec, variant);
  prepareTurns(spec, variant);
  if (spec.behavior === 'puff' || variant === 'spiny') { // puffers grow theirs when they puff up; spiny fish have them painted on
    const v = variant === 'spiny' ? 0.85 : 0.001;
    o.spikes = { scale: { x: v, setScalar(k) { this.x = k; } } };
  }
  return o;
}

// The soft shadows fish throw on the sand: one blurred blob, stretched to each fish. They fade out with height.
// floorAt(x): the sea bed's height there.
export function makeShadows(scene, floorAt) {
  const c = canvas(128, 128), g = c.getContext('2d'), blur = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  blur.addColorStop(0, 'rgba(8,34,48,1)');
  blur.addColorStop(0.55, 'rgba(8,34,48,0.7)');
  blur.addColorStop(1, 'rgba(8,34,48,0)');
  g.fillStyle = blur;
  g.fillRect(0, 0, 128, 128);
  return new Node(g => {
    const alpha = g.globalAlpha;
    for (const n of scene.children) {
      if (!n.fish || !n.visible) continue;
      const floor = floorAt(n.position.x) - 34, up = Math.max(0, n.position.y - floor), near = 1 - up / 900;
      if (near <= 0) continue;
      const size = Math.abs(n.scale.x) * (n.fish.spec.shape === 'jelly' ? 0.8 : 1), w = size * (1.25 - near * 0.2), h = w * 0.2;
      g.globalAlpha = 0.5 * near;
      g.drawImage(c, n.position.x - w / 2, floor - h / 2, w, h);
    }
    g.globalAlpha = alpha;
  }, 9); // under the rocks and everything that swims
}

// A coloured outline round a fish. t is how thick (in body lengths); 0 hides it. Jellies and serpents get none.
export function setRim(o, color, t) {
  if (!o.sprite) return;
  if (!t) { if (o.rim) o.rim.visible = false; return; }
  o.rim = { color, t, visible: true };
}

// Small pictures of each fish for the food chain bar.
export function makeIcons(specs) {
  const c = canvas(96, 64), g = c.getContext('2d'), out = {};
  for (const s of specs) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, 96, 64);
    const k = s.shape === 'jelly' ? 46 : s.bill || s.key === 'sawfish' ? 58 : Math.min(LOOKS[s.key]?.icon ?? 74, 52 / ((SHAPES[s.shape]?.h ?? 0.4) + 0.3));
    g.setTransform(k, 0, 0, k, 49, s.shape === 'jelly' ? 26 : 32);
    if (s.shape === 'jelly') {
      g.scale(1, -1);
      const o = makeFish(s);
      drawJelly(g, o);
    } else paintFish(g, s, null);
    out[s.key] = c.toDataURL();
  }
  return out;
}

// ---------- Badges, bubbles and marks ----------
const badges = new Map();
function badgeImage(text, color) {
  const key = `${text}/${color}`;
  if (!badges.has(key)) {
    const c = canvas(96, 96), g = c.getContext('2d');
    disc(g, 48, 48, 44, color);
    g.lineWidth = 6;
    g.strokeStyle = '#fff';
    g.beginPath(); g.arc(48, 48, 41, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#fff';
    g.font = 'bold 56px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 48, 52);
    badges.set(key, c);
  }
  return badges.get(key);
}
// Draws an upright picture inside a y-up world.
const stamp = (g, img, x, y, w, h = w) => {
  g.save();
  g.translate(x, y);
  g.scale(1, -1);
  g.drawImage(img, -w / 2, -h / 2, w, h);
  g.restore();
};
// A round badge with a symbol on it, always on top: the "!" over a hunter that starts chasing, power-up symbols.
export function makeBadge(text, color, size = 54) {
  const img = badgeImage(text, color), n = new Node(g => stamp(g, img, 0, 0, 1), 60);
  n.scale.setScalar(size);
  return n;
}
export const makeWarn = () => makeBadge('!', '#ff3b3b');

// A rising bubble (effects and scenery).
let bubble;
export function bubbleImage() {
  if (bubble) return bubble;
  bubble = canvas(48, 48);
  const g = bubble.getContext('2d');
  g.strokeStyle = 'rgba(255,255,255,0.95)';
  g.lineWidth = 3.5;
  g.fillStyle = 'rgba(220,248,255,0.22)';
  g.beginPath(); g.arc(24, 24, 20, 0, Math.PI * 2); g.fill(); g.stroke();
  disc(g, 17, 16, 5, 'rgba(255,255,255,0.9)');
  return bubble;
}

// ---------- Oysters and power-ups ----------
function shell(g, fill) { // a ridged half shell, flat side down (y up), width 1
  g.beginPath();
  g.moveTo(-0.5, 0);
  for (let i = 0; i < 6; i++) {
    const a = Math.PI - (i + 0.5) * Math.PI / 6, b = Math.PI - (i + 1) * Math.PI / 6;
    g.quadraticCurveTo(Math.cos(a) * 0.57, Math.sin(a) * 0.34, Math.cos(b) * 0.5, Math.sin(b) * 0.28);
  }
  g.closePath();
  ink(g, fill, 0.022);
  g.strokeStyle = css(OUTLINE, 0.3);
  g.lineWidth = 0.012;
  for (let i = 1; i < 6; i++) {
    const a = Math.PI - i * Math.PI / 6;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 0.46, Math.sin(a) * 0.26); g.stroke();
  }
}
export function makeOyster() {
  const hinge = { rotation: { x: 0 } }, pearl = { visible: true, black: false };
  const root = new Node(g => {
    const open = Math.max(0, Math.min(1, -hinge.rotation.x / 0.95));
    g.translate(0, 0.17);
    g.save(); g.scale(1, -0.62); shell(g, css(0x8c7f9a)); g.restore(); // the bottom shell
    if (open > 0.03) { // the pink inside
      g.beginPath(); g.ellipse(0, 0.02, 0.44, 0.02 + open * 0.07, 0, 0, Math.PI * 2);
      ink(g, css(0xff9fbc), 0.012);
    }
    if (pearl.visible && open > 0.1) {
      const p = g.createRadialGradient(-0.035, 0.12, 0.005, 0, 0.09, 0.11);
      p.addColorStop(0, '#ffffff');
      p.addColorStop(0.5, pearl.black ? '#59456e' : '#f1eaf6');
      p.addColorStop(1, pearl.black ? '#1b1326' : '#b7a9c6');
      disc(g, 0, 0.09, 0.11, p);
    }
    g.save(); // the lid tips up from the back
    g.translate(-0.47, 0.02);
    g.rotate(open * 0.85);
    g.translate(0.47, 0);
    shell(g, css(0xa99bb8));
    g.restore();
  }, 12);
  return { root, hinge, pearl, setBlack: black => { pearl.black = black; } };
}

// A power-up: a bubble with its symbol inside.
export function makePickup(kind) {
  const k = PICKUPS.kinds[kind], img = badgeImage(k.symbol, k.color);
  return new Node(g => {
    stamp(g, bubbleImage(), 0, 0, 124);
    stamp(g, img, 0, 0, 62);
  }, 55);
}

// ---------- Shards and the portal ----------
// A glowing crystal shard, and a sparkle that shows where it is once you're close.
export function makeShard() {
  const gem = { rotation: { y: 0 } };
  const root = new Node(g => {
    const w = 30 * Math.max(0.35, Math.abs(Math.cos(gem.rotation.y)));
    const glow = g.createRadialGradient(0, 0, 4, 0, 0, 96);
    glow.addColorStop(0, 'rgba(150,240,255,0.7)');
    glow.addColorStop(1, 'rgba(150,240,255,0)');
    disc(g, 0, 0, 96, glow);
    path(g, [[0, 58], [w, 8], [0, -58], [-w, 8]]);
    ink(g, '#7fe6ff', 6, '#0d6c98');
    path(g, [[0, 58], [0, 2], [-w, 8]]);
    g.fillStyle = '#e4fbff';
    g.fill();
  }, 14);
  const glint = makeBadge('✦', '#2bb8ef', 70);
  glint.position.y = 118;
  root.add(glint);
  return { root, gem, glint };
}
// The portal: a glowing ring with a swirl inside, and the orb (the five shards made whole) at its heart. Size 1.
export function makePortal() {
  const swirl = { rotation: { z: 0 } }, orb = { scale: { x: 1, setScalar(v) { this.x = v; } } };
  const root = new Node(g => {
    const glow = g.createRadialGradient(0, 0, 0.6, 0, 0, 1.7);
    glow.addColorStop(0, 'rgba(170,90,255,0.65)');
    glow.addColorStop(1, 'rgba(170,90,255,0)');
    disc(g, 0, 0, 1.7, glow);
    disc(g, 0, 0, 1, '#3a1680');
    g.save();
    g.rotate(swirl.rotation.z);
    g.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      g.rotate(Math.PI / 3);
      g.strokeStyle = i % 2 ? '#b77bff' : '#7a45e0';
      g.lineWidth = 0.15;
      g.beginPath(); g.moveTo(0.1, 0); g.quadraticCurveTo(0.65, 0.1, 0.62, 0.66); g.stroke();
    }
    g.restore();
    g.lineWidth = 0.2; g.strokeStyle = '#d9a8ff';
    g.beginPath(); g.arc(0, 0, 1, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 0.06; g.strokeStyle = '#fff';
    g.beginPath(); g.arc(0, 0, 1.07, 0, Math.PI * 2); g.stroke();
    const r = 0.24 * orb.scale.x, o = g.createRadialGradient(-r * 0.3, r * 0.3, 0.01, 0, 0, r);
    o.addColorStop(0, '#fff'); o.addColorStop(1, '#4fd0ff');
    disc(g, 0, 0, r, o);
  }, 16);
  return { root, swirl, orb };
}

// ---------- Power-up indicators ----------
// Worn by a fish (in its own size units, so they grow with it): a bubble for a shield, a blue glow for Rush,
// a purple glow on a shrunk fish, and sparks over a stunned one.
const glowNode = (color, rx, ry, order) => {
  const n = new Node(g => {
    g.scale(rx, ry);
    const grad = g.createRadialGradient(0, 0, 0.3, 0, 0, 1);
    grad.addColorStop(0, css(color, 0.1));
    grad.addColorStop(0.75, css(color, 0.9));
    grad.addColorStop(1, css(color, 0));
    g.globalAlpha = n.material.opacity;
    disc(g, 0, 0, 1, grad);
  }, order);
  n.material = { opacity: 0.6 };
  n.visible = false;
  return n;
};
export function makeAura() {
  const group = new Node(null, 45);
  const shield = new Node(g => {
    g.fillStyle = 'rgba(190,244,255,0.16)';
    g.strokeStyle = 'rgba(220,250,255,0.85)';
    g.lineWidth = 0.025;
    g.beginPath(); g.ellipse(0, 0, 0.68, 0.44, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(0, 0, 0.56, 0.34, 0, 1.9, 2.7); g.stroke();
  });
  shield.visible = false;
  const rush = glowNode(0x3fc8ff, 0.72, 0.36), shrink = glowNode(0xb36bff, 0.66, 0.38);
  const spark = makeBadge('✦', '#ffb000', 0.3);
  spark.position.y = 0.42;
  spark.visible = false;
  group.add(shield, rush, shrink, spark);
  return { group, shield, rush, shrink, spark };
}
// A ring on the play plane (radius 1), for Shock's jolt and Shrink's wave; the game grows and fades it.
export function makeRing(color) {
  const n = new Node(g => {
    g.globalAlpha = n.material.opacity;
    g.strokeStyle = css(color);
    g.lineWidth = 0.06;
    g.beginPath(); g.arc(0, 0, 0.95, 0, Math.PI * 2); g.stroke();
  }, 50);
  n.material = { opacity: 0.8 };
  return n;
}
// A gold crown, worn above the online match's leader (size 1; the game scales it).
export function makeCrown() {
  return new Node(g => {
    path(g, [[-0.55, -0.2], [-0.62, 0.42], [-0.3, 0.14], [0, 0.55], [0.3, 0.14], [0.62, 0.42], [0.55, -0.2]]);
    ink(g, '#ffd23b', 0.06, '#8a5a00');
    for (const [x, y] of [[-0.62, 0.45], [0, 0.6], [0.62, 0.45]]) disc(g, x, y, 0.09, '#ff5a7a');
  }, 62);
}
// A name tag over another player's fish: their name and size, redrawn when either changes. Scale sets its size.
export function makeTag() {
  const cv = canvas(256, 64);
  const n = new Node(g => stamp(g, cv, 0, 0, 1), 65);
  let last = '';
  n.userData = {
    set(name, size, color = '#ffffff') {
      const key = `${name}/${size}/${color}`;
      if (key === last) return;
      last = key;
      const g = cv.getContext('2d');
      g.clearRect(0, 0, 256, 64);
      g.font = 'bold 26px Nunito, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const text = `${name} · ${size}`, w = Math.min(250, g.measureText(text).width + 24);
      g.fillStyle = 'rgba(8,30,45,0.6)';
      g.beginPath(); g.roundRect(128 - w / 2, 12, w, 40, 20); g.fill();
      g.fillStyle = color;
      g.fillText(text, 128, 33, 230);
    },
  };
  return n;
}
