// Gulp! graphics core: a very small scene graph and a side-on camera on a plain 2D canvas (no libraries).
// World units match data.js: x runs right, y runs up. Depth is only used for parallax: the play plane is z = 0.

export class Vec3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  set(x, y, z = this.z) { this.x = x; this.y = y; this.z = z; return this; }
  setScalar(v) { this.x = this.y = this.z = v; return this; }
  // World position -> screen position in -1..1 (x right, y up), as the camera sees it.
  project(cam) {
    const h = cam.dist * cam.spread / 2;
    this.x = (this.x - cam.position.x) / (h * cam.aspect);
    this.y = (this.y - cam.position.y) / h;
    return this;
  }
}

// A thing in the scene. draw(g) paints it in its own units with y up; position, scale and rotation.z are applied
// for you. order: what's painted over what (higher is nearer).
export class Node {
  constructor(draw = null, order = 0) {
    this.position = new Vec3();
    this.scale = new Vec3(1, 1, 1);
    this.rotation = { x: 0, y: 0, z: 0 };
    this.visible = true;
    this.children = [];
    this.parent = null;
    this.order = order;
    this.draw = draw;
  }
  add(...nodes) {
    for (const n of nodes) {
      n.parent?.remove(n);
      n.parent = this;
      this.children.push(n);
    }
    return this;
  }
  remove(...nodes) {
    for (const n of nodes) {
      const i = this.children.indexOf(n);
      if (i >= 0) this.children.splice(i, 1);
      n.parent = null;
    }
    return this;
  }
  paint(g) {
    if (!this.visible) return;
    g.save();
    g.translate(this.position.x, this.position.y);
    if (this.rotation.z) g.rotate(this.rotation.z);
    g.scale(this.scale.x, this.scale.y);
    this.draw?.(g, this);
    for (const c of this.children) c.paint(g);
    g.restore();
  }
}

// The camera: where it looks (position.x, position.y) and how far back it sits (position.z = dist). spread turns
// dist into the height of sea on screen.
export function makeCamera(spread) {
  return { position: new Vec3(0, 0, 1), dist: 1, aspect: 1, spread };
}

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

// ---------- Colours (numbers like 0x9fd8ff, as data.js writes them) ----------
export const rgb = n => [(n >> 16) & 255, (n >> 8) & 255, n & 255];
export const css = (n, a = 1) => { const [r, g, b] = rgb(n); return `rgba(${r},${g},${b},${a})`; };
export function mix(a, b, t) {
  const [r1, g1, b1] = rgb(a), [r2, g2, b2] = rgb(b), f = (x, y) => Math.round(x + (y - x) * Math.min(1, Math.max(0, t)));
  return (f(r1, r2) << 16) | (f(g1, g2) << 8) | f(b1, b2);
}
export const lighten = (n, t) => mix(n, 0xffffff, t);
export const darken = (n, t) => mix(n, 0x061722, t);
// The same colour a little further round the colour wheel (turns: 0..1).
export function hueShift(n, turns) {
  const [r, g, b] = rgb(n).map(v => v / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return n;
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = ((h / 6 + turns) % 1 + 1) % 1 * 6;
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(h % 2 - 1)), m = l - c / 2;
  const [R, G, B] = h < 1 ? [c, x, 0] : h < 2 ? [x, c, 0] : h < 3 ? [0, c, x] : h < 4 ? [0, x, c] : h < 5 ? [x, 0, c] : [c, 0, x];
  return (Math.round((R + m) * 255) << 16) | (Math.round((G + m) * 255) << 8) | Math.round((B + m) * 255);
}
