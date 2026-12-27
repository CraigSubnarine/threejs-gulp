// Trial: PixiJS draws the Sunny Reef's backdrop with light rays, rippling water, richer colour and caustics on the
// sand. The fish and everything you play with stay on the 2D canvas on top, so they stay sharp.
import { Application, CanvasSource, Sprite, Texture, TilingSprite, DisplacementFilter } from 'pixi.js';
import { GodrayFilter } from 'pixi-filters/godray';
import { AdjustmentFilter } from 'pixi-filters/adjustment';
import { canvas } from './gfx.js';

const FLOOR = -WORLD.y - 50;
const TAU = Math.PI * 2;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// Smooth noise that repeats edge to edge: red pushes pixels sideways, green up and down.
function rippleMap() {
  const n = 256, c = canvas(n, n), g = c.getContext('2d'), img = g.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n * TAU, v = y / n * TAU, i = (y * n + x) * 4;
    img.data[i] = 128 + 60 * Math.sin(2 * u + 3 * v) + 55 * Math.sin(5 * v - u);
    img.data[i + 1] = 128 + 60 * Math.sin(3 * u - 2 * v) + 55 * Math.sin(4 * u + v);
    img.data[i + 2] = 128;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

// The net of light that waves throw on the sea bed: bright where two cells meet. Also repeats edge to edge.
function causticMap() {
  const n = 256, cells = 5, c = canvas(n, n), g = c.getContext('2d'), img = g.createImageData(n, n), size = n / cells;
  const pts = [];
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) pts.push([(i + rand()) * size, (j + rand()) * size]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let a = Infinity, b = Infinity;
    for (const [px, py] of pts) {
      const dx = Math.min(Math.abs(x - px), n - Math.abs(x - px)), dy = Math.min(Math.abs(y - py), n - Math.abs(y - py)), d = Math.hypot(dx, dy);
      if (d < a) { b = a; a = d; } else if (d < b) b = d;
    }
    const i = (y * n + x) * 4, light = Math.max(0, 1 - (b - a) / 11) ** 2;
    img.data.set([220, 255, 245, Math.round(255 * light)], i);
  }
  g.putImageData(img, 0, 0);
  return c;
}

// White fading in from the top: a mask, so the caustics don't start on a hard line.
function fadeMap() {
  const c = canvas(4, 128), g = c.getContext('2d'), grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#000');
  grad.addColorStop(0.45, '#fff');
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 128);
  return c;
}

const repeating = c => new Texture({ source: new CanvasSource({ resource: c, addressMode: 'repeat' }) });

export function createFx(before, redraw) {
  const app = new Application(), back = canvas(1, 1), backCtx = back.getContext('2d', { alpha: false });
  let ready = false, on = true, shown = false, size = '', time = 0, last = performance.now();
  let sea, source, ripple, rays, nets, fade;

  const button = document.createElement('button');
  button.id = 'fxBtn';
  button.textContent = 'Effects: on';
  button.style.cssText = 'position:fixed;z-index:5;left:max(10px,env(safe-area-inset-left));bottom:max(10px,env(safe-area-inset-bottom));min-height:44px;padding:0 14px;font-size:.95rem';
  button.addEventListener('click', () => { on = !on; button.textContent = `Effects: ${on ? 'on' : 'off'}`; redraw(); });
  button.addEventListener('pointerdown', e => e.stopPropagation()); // don't steer the fish from the button
  document.body.append(button);

  async function start() {
    await app.init({ width: 8, height: 8, preference: 'webgl', autoStart: false, antialias: false, powerPreference: 'high-performance' });
    app.canvas.id = 'sea';
    app.canvas.style.cssText = 'position:fixed;top:0;display:none';
    document.body.insertBefore(app.canvas, before);
    source = new CanvasSource({ resource: back });
    sea = new Sprite(new Texture({ source }));
    ripple = new Sprite(repeating(rippleMap()));
    ripple.renderable = false;
    const net = repeating(causticMap());
    nets = [0, 1].map(() => new TilingSprite({ texture: net, width: 8, height: 8, blendMode: 'add' }));
    rays = new GodrayFilter({ angle: 24, gain: 0.34, lacunarity: 2.6, parallel: true, alpha: 0.28 });
    sea.filters = [
      new DisplacementFilter({ sprite: ripple, scale: { x: 9, y: 7 } }),
      new AdjustmentFilter({ saturation: 1.35, contrast: 1.14, brightness: 0.96 }),
    ];
    // The rays go over the backdrop and the caustics together.
    const world = new (app.stage.constructor)();
    const sand = new (app.stage.constructor)();
    fade = new Sprite(Texture.from(fadeMap()));
    sand.addChild(fade, ...nets);
    sand.mask = fade;
    world.addChild(sea, sand);
    world.filters = [rays];
    world.filterArea = app.screen;
    app.stage.addChild(ripple, world);
    ready = true;
    redraw();
  }
  start().catch(e => { console.warn('effects unavailable', e); button.remove(); });

  // Draws the backdrop through PixiJS. Returns false when it isn't the one to draw (off, loading, another sea).
  function draw(view2d, scenery, v, zoneKey) {
    const use = ready && on && zoneKey === 'reef';
    if (ready && use !== shown) { shown = use; app.canvas.style.display = use ? 'block' : 'none'; }
    if (!use) return false;
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!calm.matches) time += dt;
    const w = parseFloat(view2d.style.width), h = parseFloat(view2d.style.height), dpr = v.w / w;
    app.canvas.style.left = view2d.style.left;
    if (size !== `${w}x${h}x${dpr}`) {
      size = `${w}x${h}x${dpr}`;
      app.renderer.resize(w, h, dpr);
      app.canvas.style.width = `${w}px`;
      app.canvas.style.height = `${h}px`;
      back.width = v.w;
      back.height = v.h;
      source.resize(v.w, v.h);
      sea.width = w;
      sea.height = h;
    }
    scenery.drawBack(backCtx, { ...v, noRays: true });
    source.update();
    ripple.position.set((time * 22) % 256 - 256, (time * 13) % 256 - 256);
    ripple.scale.set(Math.max(w, h) / 256 + 2);
    rays.time = time * 0.55;
    const px = v.px / dpr, floor = h / 2 - (FLOOR - 30 - v.y) * px;
    fade.position.set(0, floor);
    fade.width = w;
    fade.height = Math.max(1, h - floor);
    nets.forEach((t, i) => {
      t.visible = floor < h;
      t.position.set(0, floor);
      t.width = w;
      t.height = Math.max(1, h - floor);
      const s = px * (i ? 1.9 : 1.35);
      t.tileScale.set(s, s * 0.42); // squashed, because you see the sand at a slant
      t.tilePosition.set(-v.x * px + time * (i ? -17 : 23) * px, Math.sin(time * 0.6 + i * 2) * 14 * px);
      t.alpha = 0.16;
    });
    app.render();
    return true;
  }
  return { draw };
}
