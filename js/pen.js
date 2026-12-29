// Gulp! the little pen the fish outlines are drawn with (looks.js, looks2.js). Everything is in body lengths.
export const fin = (p, ray = null, c = null) => ({ p, ray, c });
export const ell = (g, x, y, rx, ry, a = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, Math.PI * 2); g.fill(); };
export const shape = (g, p) => {
  g.beginPath();
  g.moveTo(...p[0]);
  for (const s of p.slice(1)) s.length === 4 ? g.quadraticCurveTo(...s) : g.lineTo(...s);
  g.closePath();
  g.fill();
};
export const curve = (g, width, color, ...p) => { // M, then [cx, cy, x, y] or [x, y]
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(...p[0]);
  for (const s of p.slice(1)) s.length === 4 ? g.quadraticCurveTo(...s) : g.lineTo(...s);
  g.stroke();
};
export const dots = (g, color, list, r) => { g.fillStyle = color; for (const [x, y, k = 1] of list) ell(g, x, y, r * k, r * k); };
export const scatter = (n, x0, x1, y0, y1) => Array.from({ length: n }, (_, i) => [x0 + ((i * 0.618) % 1) * (x1 - x0), y0 + ((i * 0.377 + 0.1) % 1) * (y1 - y0), 0.7 + ((i * 0.29) % 1) * 0.7]);
// Like scatter, but without the rows: for freckles and warts.
export const speckle = (n, x0, x1, y0, y1) => Array.from({ length: n }, (_, i) => { const r = k => (Math.sin((i + 1) * k) * 43758.5453 % 1 + 1) % 1; return [x0 + r(12.9898) * (x1 - x0), y0 + r(78.233) * (y1 - y0), 0.7 + r(39.425) * 0.7]; });
export const teeth = (g, pts, len) => { g.fillStyle = '#fff'; for (const [x, y, d = 1] of pts) shape(g, [[x - 0.016, y], [x, y + len * d], [x + 0.016, y]]); };

// Sharks share a build; what differs is the snout, the girth and the fins.
export const shark = (h, snout, dorsal, girth = 1) => ({
  h,
  out: [[0.5, 0.03], [0.5 - snout, -h * 0.2 * girth, 0.3, -h * 0.42], [0.08, -h * 0.66 * girth, -0.36, -0.03], [-0.38, 0, -0.36, 0.03],
    [-0.1, h * 0.6 * girth, 0.18, h * 0.46], [0.42, h * 0.34, 0.5, 0.03]],
  tail: fin([[-0.33, -0.03], [-0.43, -0.09, -0.56, -0.28], [-0.46, -0.06, -0.45, 0], [-0.47, 0.06, -0.54, 0.16], [-0.42, 0.09, -0.33, 0.03]]),
  fins: [
    fin([[0.14, -h * 0.4], [0.03, -h * 0.5 - dorsal, -0.09, -h * 0.5 - dorsal], [-0.04, -h * 0.55, -0.11, -h * 0.34]]),
    fin([[-0.19, -h * 0.24], [-0.23, -h * 0.55, -0.29, -h * 0.55], [-0.26, -h * 0.28, -0.29, -h * 0.14]]),
    fin([[-0.17, h * 0.22], [-0.21, h * 0.55, -0.29, h * 0.6], [-0.25, h * 0.24, -0.28, h * 0.12]]),
  ],
  side: [[0.17, h * 0.2], [0.05, h * 0.6, -0.09, h * 0.5 + 0.12], [0.03, h * 0.34, 0.03, h * 0.16]],
  eye: [0.34, -h * 0.13], er: 0.7, gill: null,
});
