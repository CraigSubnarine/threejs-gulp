// Gulp! scenery: each level's water, sea floor, parallax reef, landmark, rocks, wreck and lair, painted in code.
// Depth does the work of keeping the game readable: the further back a layer is, the more it fades into the water,
// and only things you can bump into are solid and outlined.
import { Node, canvas, css, mix, lighten, darken } from './gfx.js';
import { bubbleImage } from './art.js';
import * as Props from './props.js';
import { OUTLINE, blob, shaded, stroke, branchCoral, brainCoral, tubeCoral, fanCoral, weed, anemone, boulder, spire, kelpStrand, urchin, cloud, headland, sunkenShip, arch, reefWall, starRock, litter } from './props.js';

const SPAN = WORLD.x + 300, WIDE = SPAN / 4200;
let BASE = -WORLD.y - 50; // the sea floor on the play plane (set by each level: the stage's sea is deeper)
const TAU = Math.PI * 2;
// How a sea is dressed, unless its zone says otherwise (theme in data.js). rock, stem: the stone and the columns under
// the floating rocks. crust, moss: what grows on them. land: what's on the horizon. hang: what hangs from the surface.
// props: how often each prop turns up in the background.
const THEME = { rock: null, stem: 0x4a6672, crust: [0xd9728f, 0xd98a5a], moss: [0x2f7d63, 0x55b57a], cap: 'coral', land: 'palms', hang: null, sky: 'day', glow: false,
  props: { branch: 0.26, brain: 0.16, tube: 0.16, fan: 0.12, rock: 0.14, weed: 0.14, anemone: 0.08, sponge: 0.06 } };
let TRIM = THEME; // the theme of the level being built: rocks are painted with it
// The sky's colours, zenith to horizon; the sun (or moon) and how strong the clouds are.
const SKIES = {
  day: { air: ['#2f7fd0', '#7bbdee', '#c4e6f7', '#f4eee0'], sun: [255, 246, 205], size: 1, height: 390, clouds: 1, wisps: 0.2 },
  ice: { air: ['#28407f', '#6f86c4', '#e6b7c8', '#ffe3c2'], sun: [255, 222, 170], size: 0.8, height: 150, clouds: 0.55, wisps: 0.12, aurora: true },
  night: { air: ['#050a24', '#0e1c4a', '#24407c', '#5a78a8'], sun: [226, 236, 255], size: 0.62, height: 430, clouds: 0.22, wisps: 0.08, stars: true },
};
// k: how big and fast a layer looks against the play plane. fade: how much water is between you and it.
const LAYERS = [{ k: 0.34, fade: 0.8 }, { k: 0.54, fade: 0.62 }, { k: 0.78, fade: 0.4 }];

export const waterAt = (water, y) => mix(water.bottom, water.top, (y + WORLD.y) / (2 * WORLD.y));
export const floorY = x => BASE + 26 * Math.sin(x / 420) + 16 * Math.sin(x / 190 + 1.7);

// ---------- Painting a prop into its own sprite ----------
// Props are drawn standing on (0, 0) with y going up, w wide and h tall.
function sprite(w, h, scale, draw) {
  const c = canvas(w * scale, h * scale), g = c.getContext('2d');
  g.setTransform(scale, 0, 0, -scale, c.width / 2, c.height);
  g.lineJoin = g.lineCap = 'round';
  draw(g);
  return { c, w, h };
}
// Mixes a sprite with the water colour: things further away go hazy.
function haze(sp, color, amount) {
  const c = canvas(sp.c.width, sp.c.height), g = c.getContext('2d');
  g.drawImage(sp.c, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = css(color, amount);
  g.fillRect(0, 0, c.width, c.height);
  return { c, w: sp.w, h: sp.h };
}
// ---------- One level ----------
// rand is a seeded generator, so a level looks the same every time. clear: x positions to keep free of rocks.
// Returns group (the play-plane things), circles (what you can't swim through), drawBack / drawFront (the water and
// the layers around the play plane), update(dt) and dispose().
export function makeZone(zone, spot, scene, rand, clear = []) {
  BASE = -WORLD.y - 50;
  const R = (a, b) => a + rand() * (b - a), water = spot.water ?? zone.water;
  const CORAL = zone.palette ?? [0xff6f91, 0xff9f43, 0xb36bff, 0xffd166, 0x2fd6a8, 0xff5e5e];
  const pick = list => list[Math.floor(rand() * list.length)];
  const kelpColors = zone.kelpColors ?? [0x7a8a2a];
  const theme = { ...THEME, land: zone.key === 'kelp' ? 'pines' : THEME.land, ...zone.theme };
  dress(theme);
  const STONE = theme.rock ?? 0x6f8796;
  const rockRand = mulberry32(Math.floor(rand() * 1e9)); // the rocks get their own dice, so changing the art never moves them
  const group = new Node(null, 10);
  scene.add(group);
  const made = []; // this level's own canvases, emptied when it goes (phones have a tight limit on canvas memory)
  const keep = sp => (made.push(sp.c), sp);
  const paint = (w, h, scale, draw) => keep(sprite(w, h, scale, draw));
  const fade = (sp, color, amount) => keep(haze(sp, color, amount));

  // A few versions of each prop, painted once; each layer then gets a hazed copy.
  const kinds = {
    branch: () => paint(330, 270, 0.9, g => branchCoral(g, R, pick(CORAL))),
    brain: () => paint(220, 100, 1, g => brainCoral(g, R, pick(CORAL))),
    tube: () => paint(190, 180, 1, g => tubeCoral(g, R, pick(CORAL))),
    fan: () => paint(300, 170, 0.8, g => fanCoral(g, R, pick(CORAL))),
    weed: () => paint(200, 240, 0.8, g => weed(g, R, pick([0x3fae5a, 0x5cbf52, 0x2f9868]))),
    anemone: () => paint(170, 110, 1, g => anemone(g, R, pick(CORAL))),
    rock: () => paint(280, 190, 0.8, g => boulder(g, R, STONE, 115, 62, 0.62, false)),
    sponge: () => paint(230, 175, 0.9, g => Props.sponge(g, R, pick(CORAL))),
    crystal: () => paint(270, 260, 0.8, g => Props.crystal(g, R, pick([0x6cc0e8, 0x8ad8f0, 0x9ab0f0]))),
    tubeworm: () => paint(230, 225, 0.9, g => Props.tubeworms(g, R)),
    glowcoral: () => paint(330, 250, 0.9, g => Props.glowCoral(g, R, pick(CORAL))),
    glowfan: () => paint(260, 240, 0.8, g => Props.glowFan(g, R, pick(CORAL))),
  };
  const GLOWS = new Set(['glowcoral', 'glowfan', 'tubeworm']); // their own light cuts through the haze
  const bank = new Map();
  const hazed = (kind, layer, variant) => {
    const key = `${kind}/${layer}/${variant}`, src = `${kind}/${variant}`;
    if (!bank.has(src)) bank.set(src, kinds[kind]());
    if (!bank.has(key)) bank.set(key, fade(bank.get(src), waterAt(water, BASE + 300), LAYERS[layer].fade * (GLOWS.has(kind) ? 0.45 : 1)));
    return bank.get(key);
  };

  // ---- The parallax layers ----
  const layers = LAYERS.map(() => []), MURK = BASE + 650; // how high up the far rocks are: they fade into the water there
  const dune = (x, i) => Math.sin(x / 1300 + i * 2.1) * 75 + Math.sin(x / 520 + i * 4.3) * 32; // each layer's sand rolls its own way
  // Props stand on their layer's own floor; x is where they are across the sea.
  const put = (layer, sp, x, { y = floorY(x * 1.3), s = 1, flip = rand() < 0.5 } = {}) => layers[layer].push({ sp, x, y, s, flip });
  const weights = { ...theme.props };
  if (weights.rock) weights.rock *= spot.rocks ?? 1;
  if (weights.weed) weights.weed *= spot.weed ?? 1;
  const total = Object.values(weights).reduce((a, b) => a + b);
  const roll = () => { let v = rand() * total; for (const [k, w] of Object.entries(weights)) if ((v -= w) < 0) return k; return 'brain'; };
  const coral = spot.coral ?? 150;
  for (let layer = 0; layer < 3; layer++) {
    const n = Math.round(coral * WIDE * [0.3, 0.42, 0.5][layer]);
    for (let i = 0; i < n; i++) put(layer, hazed(roll(), layer, Math.floor(rand() * 3)), R(-SPAN, SPAN), { s: R(0.65, 1.35), y: BASE - R(0, 40) });
  }
  // Rock spires in the far layers.
  const spires = [0, 1, 2].map(() => paint(360, 900, 0.5, g => spire(g, R, theme.rock ? STONE : 0x6d8798, pick(CORAL))));
  const spireH = [0, 1].map(l => spires.map(sp => fade(sp, waterAt(water, MURK), LAYERS[l].fade)));
  for (let i = 0, n = Math.round((spot.spires ?? 14) * WIDE); i < n; i++) {
    const layer = i % 2, x = -SPAN + (i + 0.5) * 2 * SPAN / n + R(-200, 200);
    put(layer, spireH[layer][i % 3], x, { s: R(0.8, 1.9), y: BASE - 30 });
  }
  const mounds = [0, 1].map(() => fade(paint(1000, 620, 0.35, g => {
    for (let i = 0; i < 9; i++) { g.save(); g.translate(R(-330, 330), 0); boulder(g, R, theme.rock ? darken(STONE, 0.1) : 0x5f7f90, R(110, 190), R(60, 300), 0.8, false); g.restore(); }
    for (let i = 0; i < 6; i++) { g.save(); g.translate(R(-330, 330), R(240, 370)); (i % 2 ? branchCoral : tubeCoral)(g, R, pick(CORAL)); g.restore(); }
  }), waterAt(water, MURK), 0.84));
  for (let i = 0, n = Math.round(5 * WIDE); i < n; i++) put(0, mounds[i % 2], -SPAN + (i + 0.5) * 2 * SPAN / n + R(-300, 300), { s: R(1, 2), y: BASE - 60 });
  landmark();
  function landmark() {
    const big = (w, h, scale, draw, layer, count, s = [0.8, 1.2]) => {
      const vs = [0, 1].map(() => fade(paint(w, h, scale, draw), waterAt(water, MURK - 200), LAYERS[layer].fade * 0.82));
      for (let i = 0; i < count; i++) put(layer, vs[i % 2], -SPAN + (i + 0.5) * 2 * SPAN / count + R(-250, 250), { s: R(...s), y: BASE - 20 });
    };
    const kind = spot.landmark;
    if (kind === 'garden') big(520, 420, 0.7, g => { brainCoral(g, R, pick(CORAL)); for (const x of [-170, -40, 110, 180]) { g.save(); g.translate(x, 0); g.scale(1.5, 1.5); branchCoral(g, R, pick(CORAL)); g.restore(); } }, 2, Math.round(6 * WIDE));
    else if (kind === 'grass') {
      const vs = [0, 1, 2].map(() => paint(420, 260, 0.7, g => { for (const x of [-140, -60, 20, 100, 150]) { g.save(); g.translate(x, 0); weed(g, R, pick([0x58b85c, 0x7fcf5a])); g.restore(); } }));
      for (let layer = 1; layer < 3; layer++) {
        const hz = vs.map(v => fade(v, waterAt(water, -900), LAYERS[layer].fade * 0.75));
        for (let x = -SPAN; x < SPAN; x += R(160, 300)) put(layer, hz[Math.floor(rand() * 3)], x, { s: R(0.6, 1.15), y: BASE - 20 });
      }
    } else if (kind === 'wreck') big(1400, 760, 0.5, g => sunkenShip(g, R), 1, 3, [1, 1.3]);
    else if (kind === 'arches') big(720, 500, 0.55, g => arch(g, R, theme.rock ?? 0x76889a, pick(CORAL)), 1, Math.round(5 * WIDE), [0.9, 1.5]);
    else if (kind === 'wall') big(640, 1000, 0.45, g => reefWall(g, R, theme.rock ?? 0x6d7f92, CORAL), 1, Math.round(11 * WIDE), [0.8, 1.35]);
    else if (kind === 'sargasso' || kind === 'glow') big(460, 420, 0.7, g => { for (const x of [-120, 20, 130]) { g.save(); g.translate(x, 0); g.scale(1.4, 1.4); (kind === 'glow' ? Props.glowCoral : Props.sponge)(g, R, pick(CORAL)); g.restore(); } }, 2, Math.round(6 * WIDE));
    else if (kind === 'seamounts') big(1100, 760, 0.35, g => { for (let i = 0; i < 12; i++) { g.save(); const x = R(-380, 380); g.translate(x, 0); boulder(g, R, STONE, R(110, 170), R(40, 560 - Math.abs(x) * 1.3), 0.8, false); g.restore(); } }, 1, Math.round(5 * WIDE), [1, 1.8]);
    else if (kind === 'bones') big(1360, 440, 0.6, g => Props.whaleBones(g, R), 2, Math.round(3 * WIDE), [0.7, 1]);
    else if (kind === 'bergs') big(620, 420, 0.6, g => Props.fallenBerg(g, R), 2, Math.round(5 * WIDE), [0.7, 1.3]);
    else if (kind === 'crystals') big(420, 460, 0.7, g => Props.crystal(g, R, pick([0x6cc0e8, 0x9ab0f0]), 1.8), 2, Math.round(7 * WIDE), [0.8, 1.5]);
    else if (kind === 'icewall') big(700, 1000, 0.45, g => Props.iceWall(g, R), 1, Math.round(9 * WIDE), [0.8, 1.3]);
    else if (kind === 'ruins') big(1240, 640, 0.55, g => Props.cityRuins(g, R, CORAL[0]), 1, Math.round(4 * WIDE), [0.9, 1.3]);
    else if (kind === 'boulders') big(640, 480, 0.6, g => starRock(g, R), 2, Math.round(6 * WIDE), [0.7, 1.3]);
    else if (kind === 'kelpEdge') for (let i = 0, n = Math.round(30 * WIDE); i < n; i++) put(i % 2 + 1, hazed('rock', i % 2 + 1, i % 3), R(-SPAN, SPAN), { s: R(1.2, 2.2), y: BASE - 30 });
    else if (kind === 'barren') {
      const vs = [0, 1].map(() => paint(150, 90, 1.2, g => urchin(g, R, 0x6a2f8c)));
      for (let layer = 1; layer < 3; layer++) {
        const hz = vs.map(v => fade(v, waterAt(water, -1000), LAYERS[layer].fade * 0.6));
        for (let i = 0; i < 90 * WIDE; i++) put(layer, hz[i % 2], R(-SPAN, SPAN), { s: R(0.6, 1.3), y: BASE - R(0, 30) });
      }
    }
  }

  // Kelp: strands from the floor towards the surface that sway, in the two nearer layers.
  const kelp = [];
  if (spot.kelp) {
    const tall = 2 * WORLD.y, strands = [0, 1, 2].map(() => paint(280, tall, tall > 3000 ? 0.3 : 0.42, g => kelpStrand(g, R, pick(kelpColors), tall)));
    for (let layer = 1; layer < 3; layer++) {
      const hz = strands.map(s => fade(s, waterAt(water, 0), Math.min(0.9, LAYERS[layer].fade * 1.2)));
      for (let i = 0, n = Math.round(spot.kelp * WIDE * (layer === 1 ? 0.42 : 0.24)); i < n; i++) {
        kelp.push({ layer, sp: hz[i % 3], x: R(-SPAN, SPAN), h: R(0.45, spot.landmark === 'canopy' ? 1.12 : 1), w: spot.landmark === 'stand' && i % 5 === 0 ? 1.8 : R(0.8, 1.2), phase: R(0, TAU) });
      }
    }
  }
  // Hot vents: chimneys that never stop smoking.
  const vents = [];
  if (theme.glow) {
    const count = Math.round((spot.landmark === 'vents' ? 9 : 3) * WIDE), stacks = [0, 1].map(() => paint(560, 760, 0.55, g => Props.ventStack(g, R, STONE, 0xff8a3a)));
    const hz = [1, 2].map(l => stacks.map(sp => fade(sp, waterAt(water, BASE + 300), LAYERS[l].fade * 0.6)));
    for (let i = 0; i < count; i++) {
      const layer = 1 + i % 2, x = -SPAN + (i + 0.5) * 2 * SPAN / count + R(-300, 300), s = R(0.7, 1.15);
      put(layer, hz[layer - 1][i % 2], x, { s, y: BASE - 25, flip: false });
      vents.push({ layer, x: x - 10 * s, y: BASE - 25 + 600 * s, s, phase: R(0, 9) });
    }
  }
  // What hangs from the surface: far ones smaller and hazier, all at the waterline.
  const hanging = [];
  if (theme.hang && spot.hang) {
    const ice = theme.hang === 'ice', H = ice ? 620 : 420, up = ice ? 120 : 40;
    const art = [0, 1, 2].map(i => paint(ice ? 700 : 560, H + up, 0.6, g => (ice ? Props.iceFloe(g, R, H, i !== 1) : Props.weedRaft(g, R, H))));
    const tones = [0.5, 0.26, 0.06].map(f => art.map(sp => fade(sp, waterAt(water, WORLD.y), f)));
    const n = Math.round(spot.hang * WIDE);
    for (let i = 0; i < n; i++) {
      const d = i % 3;
      hanging.push({ d, k: [0.45, 0.68, 0.92][d], sp: tones[d][Math.floor(rand() * 3)], x: R(-SPAN, SPAN), s: R(0.75, 1.35) * [0.55, 0.8, 1.05][d], up, phase: R(0, TAU), flip: rand() < 0.5 });
    }
    hanging.sort((a, b) => a.d - b.d);
  }
  // Two ranges of mountains far behind everything, reaching up into the middle of the sea.
  const ranges = [{ k: 0.1, top: 0.62, dark: 0.16, a: R(0, 99) }, { k: 0.2, top: 0.3, dark: 0.3, a: R(0, 99) }];
  const nRays = Math.round((spot.rays ?? 9) * WIDE);
  const rays = Array.from({ length: nRays }, (_, i) => ({ x: -SPAN + (i + 0.5) * 2 * SPAN / nRays + R(-200, 200), w: R(90, 260), phase: R(0, TAU), lean: R(0.7, 1.3) }));
  // Drifting specks and bubbles, kept around the screen (in screen fractions).
  const motes = Array.from({ length: 70 }, (_, i) => ({ x: rand(), y: rand(), v: R(0.008, 0.03), s: i % 12 ? R(2, 6) : R(16, 34), a: i % 12 ? R(0.3, 0.75) : R(0.05, 0.13), k: R(1.05, 1.5), c: theme.glow ? i % 3 : 0 }));
  const bubbles = Array.from({ length: 16 }, () => ({ x: rand(), y: rand(), v: R(0.03, 0.09), s: R(5, 13), k: R(0.6, 1.2) }));
  // Far-off schools, small and faint.
  const schools = Array.from({ length: Math.round(9 * WIDE * WORLD.y / 1400) }, () => ({ x: R(-SPAN, SPAN), y: R(-0.5, 0.8) * WORLD.y, v: R(25, 55) * (rand() < 0.5 ? -1 : 1), k: R(0.3, 0.5), phase: R(0, TAU),
    fish: Array.from({ length: 6 + Math.floor(rand() * 8) }, () => [R(-170, 170), R(-80, 80), R(0.7, 1.3)]) }));
  // Foreground weeds that slide past quickly, only down at the floor.
  const front = [];
  const frontSprites = [0, 1].map(() => fade(paint(220, 250, 0.8, g => (theme.glow ? Props.tubeworms(g, R) : theme.hang === 'ice' ? Props.crystal(g, R, 0x5a9ac0) : weed(g, R, theme.moss[0] === THEME.moss[0] ? 0x1e5a48 : theme.moss[0]))), 0x07222e, 0.45));
  for (let x = -SPAN * 1.2; x < SPAN * 1.2; x += R(520, 1100)) front.push({ sp: frontSprites[Math.floor(rand() * 2)], x, s: R(0.7, 1.2) });

  // Odds and ends lying on the sand of the play plane.
  const bits = [];
  const bitArt = [['pebbles', 120, 40], ['pebbles', 120, 40], ['star', 90, 40], ['scallop', 90, 60], ['conch', 110, 45], ['tuft', 90, 75]].map(([kind, w, h]) => paint(w, h, 1.1, g => litter[kind](g, R, kind === 'tuft' ? theme.moss[1] : pick(CORAL))));
  for (let x = -SPAN; x < SPAN; x += R(70, 230)) bits.push({ sp: bitArt[Math.floor(rand() * bitArt.length)], x, y: R(-150, -8), s: R(0.7, 1.25) });

  const circles = obstacles(rockRand, CORAL, clear, group);
  const stalks = spot.floating ? floatingRocks(rockRand, spot.floating, clear, group, circles, zone.theme && CORAL) : [];
  // The rock spire each floating rock stands on, set back behind it and faded into the water: a crooked, layered
  // stem with ledges, spreading into a broad foot on the sea bed.
  function column(g, v, s) {
    const X = sx(v, s.x, 1), reach = 420 * v.px;
    if (X < -reach || X > v.w + reach) return;
    const low = floorY(s.x) - 60;
    const top = Math.min(s.y, v.y + v.h / 2 / v.px + 80), bottom = Math.max(low, v.y - v.h / 2 / v.px - 80);
    if (bottom >= top) return;
    const mid = y => s.x + (Math.sin(y / 610 + s.phase) * 70 + Math.sin(y / 233 + s.phase * 3) * 22) * Math.min(1, (s.y - y) / 400);
    const half = (y, side) => {
      const foot = Math.max(0, 1 - (y - low) / 800), ledge = ((y / 310 + s.phase + side * 0.37) % 1 + 1) % 1; // widest just above each ledge's edge
      return s.r * (0.27 + foot * foot * 0.75) + s.r * 0.17 * Math.max(0, 1 - ledge * 2.2) + Math.sin(y / 71 + s.phase * 5 + side * 2) * 9 + Math.sin(y / 31 + side * 4) * 5;
    };
    const ys = [top];
    for (let y = Math.floor(top / 45) * 45; y > bottom; y -= 45) if (y < top) ys.push(y);
    ys.push(bottom);
    const edge = (side, k = 1) => ys.map(y => [sx(v, mid(y) + side * half(y, side) * k, 1), sy(v, y, 1)]);
    const trace = (a, b) => { g.beginPath(); [...a, ...b.reverse()].forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.closePath(); };
    const tint = (color, y, amount) => css(mix(color, waterAt(water, y), amount));
    // Solid just under its rock, then melting into the murk: otherwise the sea floor is a fence of stripes.
    const near = y => Math.max(0, Math.min(1, 1 - (s.y - y) / 800));
    const down = stops => {
      const grad = g.createLinearGradient(0, sy(v, s.y, 1), 0, sy(v, s.y - 800, 1));
      stops.forEach((c, i) => grad.addColorStop(i, c));
      return grad;
    };
    const stone = mix(theme.stem, waterAt(water, s.y), 0.42), fill = down([css(stone), css(stone, 0.12)]);
    trace(edge(-1), edge(1));
    g.fillStyle = fill;
    g.fill();
    trace(edge(1, 0.15), edge(1)); // the side away from the light
    g.fillStyle = down(['rgba(5,22,36,0.22)', 'rgba(5,22,36,0)']);
    g.fill();
    trace(edge(-1), edge(-1, 0.62)); // and the side towards it
    g.fillStyle = down(['rgba(200,238,255,0.12)', 'rgba(200,238,255,0)']);
    g.fill();
    for (let n = Math.floor(top / 155); n * 155 > bottom; n--) { // layers, and weed on some of the ledges
      const y = n * 155 + Math.sin(n * 12.7 + s.phase) * 40;
      if (y > s.y || y < low || !near(y)) continue;
      const side = n % 2 ? 1 : -1, w = half(y, side), x = mid(y);
      g.beginPath();
      g.moveTo(sx(v, x + side * w, 1), sy(v, y, 1));
      g.quadraticCurveTo(sx(v, x + side * w * 0.4, 1), sy(v, y - 34, 1), sx(v, x - side * w * 0.25, 1), sy(v, y - 16, 1));
      g.strokeStyle = `rgba(5,22,36,${0.3 * near(y)})`;
      g.lineWidth = Math.max(1, 7 * v.px);
      g.lineCap = 'round';
      g.stroke();
      if (near(y) < 0.35 || ((n * 7 + Math.floor(s.phase * 5)) % 4 + 4) % 4) continue;
      g.strokeStyle = tint(n % 3 ? mix(...theme.moss, 0.4) : theme.crust[0], y, 0.3);
      g.lineWidth = Math.max(1, 6 * v.px);
      for (const [dx, dy] of [[2, 62], [14, 66], [27, 54], [38, 40], [46, 22], [44, 4]]) {
        g.beginPath();
        g.moveTo(sx(v, x + side * (w - 6), 1), sy(v, y, 1));
        g.quadraticCurveTo(sx(v, x + side * (w + dx * 0.4), 1), sy(v, y + 6, 1), sx(v, x + side * (w + dx), 1), sy(v, y + dy, 1));
        g.stroke();
      }
    }
  }

  let t = 0;
  // v: { w, h: the canvas in pixels, x, y: where the camera looks, px: pixels per world unit on the play plane }
  const sx = (v, x, k) => v.w / 2 + (x - v.x) * v.px * k;
  const sy = (v, y, k) => v.h / 2 - (y - v.y) * v.px * k;
  // A sandy ridge: wavy top, filled to the bottom of the screen.
  function ridge(g, v, k, base, top, bottom, roll = () => 0) {
    const step = 24;
    g.beginPath();
    g.moveTo(-2, v.h + 2);
    let highest = v.h;
    for (let X = -2; X <= v.w + step; X += step) {
      const wx = v.x + (X - v.w / 2) / (v.px * k), y = sy(v, floorY(wx) - BASE + base + roll(wx), k);
      highest = Math.min(highest, y);
      g.lineTo(X, y);
    }
    if (highest > v.h) return;
    g.lineTo(v.w + step, v.h + 2);
    g.closePath();
    const grad = g.createLinearGradient(0, highest, 0, v.h);
    grad.addColorStop(0, css(top));
    grad.addColorStop(1, css(bottom));
    g.fillStyle = grad;
    g.fill();
  }
  const sand = spot.floor ?? zone.floor;

  // ---- Above the water: a sun, soft heaped clouds, land on the horizon ----
  const cumulus = [0, 1, 2].map(() => paint(640, 300, 0.7, g => cloud(g, R)));
  const coast = [0, 1].map(() => paint(1100, 260, 0.6, g => headland(g, R, theme.land)));
  const sky = SKIES[theme.sky];
  function drawSky(g, v, surf, wave) {
    const H = 760 * v.px, air = g.createLinearGradient(0, surf - H, 0, surf);
    sky.air.forEach((c, i) => air.addColorStop([0, 0.55, 0.86, 1][i], c));
    g.fillStyle = air;
    g.beginPath();
    g.moveTo(-20, -2);
    for (const [X, Y] of wave) g.lineTo(X, Y);
    g.lineTo(v.w + 20, -2);
    g.closePath();
    g.fill();
    g.save();
    g.clip();
    if (sky.stars) for (let i = 0; i < 90; i++) {
      const r = n => Math.abs(Math.sin((i + 1) * n) * 43758.5453) % 1, X = ((r(12.9) * v.w - v.x * v.px * 0.015) % v.w + v.w) % v.w;
      g.fillStyle = `rgba(230,240,255,${0.35 + 0.5 * r(3.7) * (0.7 + 0.3 * Math.sin(t * 2 + i))})`;
      const size = (0.8 + r(5.1) * 1.5) * Math.max(1, v.px * 2);
      g.fillRect(X, surf - (110 + r(7.7) * 640) * v.px, size, size);
    }
    if (sky.aurora) { // slow green and violet curtains
      g.globalCompositeOperation = 'lighter';
      for (const [base, tint, k] of [[420, '90,255,190', 1], [520, '150,130,255', 1.7]]) for (let X = 0; X < v.w; X += 9) {
        const wx = X / v.px + v.x * 0.03, y = surf - (base + Math.sin(wx / 260 * k + t * 0.2) * 70 + Math.sin(wx / 97 + t * 0.33) * 22) * v.px, h = (150 + 70 * Math.sin(wx / 61 + t * 0.7)) * v.px;
        const a = 0.13 + 0.1 * Math.sin(wx / 43 * k + t * 0.9);
        const curtain = g.createLinearGradient(0, y - h, 0, y);
        curtain.addColorStop(0, `rgba(${tint},0)`); curtain.addColorStop(0.85, `rgba(${tint},${Math.max(0, a)})`); curtain.addColorStop(1, `rgba(${tint},0)`);
        g.fillStyle = curtain;
        g.fillRect(X, y - h, 9.5, h);
      }
      g.globalCompositeOperation = 'source-over';
    }
    const sunX = v.w * 0.74 - v.x * v.px * 0.02, sunY = surf - sky.height * v.px, sunR = 380 * sky.size * v.px, sun = sky.sun.join();
    const glow = g.createRadialGradient(sunX, sunY, 0, sunX, sunY, sunR);
    glow.addColorStop(0, 'rgba(255,253,240,1)');
    glow.addColorStop(0.11, `rgba(${sun},0.95)`);
    glow.addColorStop(0.16, `rgba(${sun},0.42)`);
    glow.addColorStop(1, `rgba(${sun},0)`);
    g.fillStyle = glow;
    g.fillRect(sunX - sunR, sunY - sunR, sunR * 2, sunR * 2);
    // Repeating things, k: how much they move with you (small = far away).
    const row = (k, gap, draw) => {
      const mid = v.x * k, half = v.w / 2 / v.px + 700;
      for (let i = Math.floor((mid - half) / gap); i <= Math.ceil((mid + half) / gap); i++) draw(i, v.w / 2 + (i * gap - mid) * v.px, n => Math.abs(Math.sin(i * n) * 43758.5453) % 1);
    };
    const stamp = (sp, X, Y, s, alpha) => {
      g.globalAlpha = alpha;
      g.drawImage(sp.c, X - sp.w * s * v.px / 2, Y - sp.h * s * v.px, sp.w * s * v.px, sp.h * s * v.px);
      g.globalAlpha = 1;
    };
    // high wisps
    g.strokeStyle = `rgba(255,255,255,${sky.wisps})`;
    g.lineCap = 'round';
    row(0.05, 520, (i, X, r) => {
      const Y = surf - (480 + r(12.9) * 230) * v.px;
      for (let j = 0; j < 4; j++) {
        g.lineWidth = (7 - j) * v.px;
        g.beginPath(); g.moveTo(X + j * 34 * v.px, Y + j * 17 * v.px); g.quadraticCurveTo(X + (150 + j * 20) * v.px, Y + (j * 17 - 24) * v.px, X + (290 - j * 12) * v.px, Y + (j * 14 - 8) * v.px); g.stroke();
      }
    });
    // far clouds low down, small and faint; nearer ones higher and bigger
    row(0.07, 430, (i, X, r) => stamp(cumulus[((i % 3) + 3) % 3], X + r(3.1) * 200 * v.px, surf - (70 + r(7.7) * 70) * v.px, 0.34 + r(5.3) * 0.2, 0.75 * sky.clouds));
    row(0.2, 780, (i, X, r) => stamp(cumulus[((i + 1) % 3 + 3) % 3], X + r(9.2) * 300 * v.px, surf - (200 + r(4.7) * 230) * v.px, 0.6 + r(2.9) * 0.45, 0.97 * sky.clouds));
    if (theme.land !== 'none') row(0.12, 2100, (i, X, r) => stamp(coast[((i % 2) + 2) % 2], X + r(6.1) * 600 * v.px, surf + 34 * v.px, 0.75 + r(8.3) * 0.35, 1));
    g.restore();
  }
  // The waterline itself: a lit green lip under it, glints of sun and scraps of foam riding the swell.
  function drawSurface(g, v, surf, wave) {
    const lip = g.createLinearGradient(0, surf - 30 * v.px, 0, surf + 90 * v.px);
    lip.addColorStop(0, 'rgba(170,250,235,0.75)');
    lip.addColorStop(1, 'rgba(170,250,235,0)');
    g.fillStyle = lip;
    g.beginPath();
    wave.forEach(([X, Y], i) => g[i ? 'lineTo' : 'moveTo'](X, Y));
    for (let i = wave.length - 1; i >= 0; i--) g.lineTo(wave[i][0], wave[i][1] + 90 * v.px);
    g.closePath();
    g.fill();
    g.beginPath();
    wave.forEach(([X, Y], i) => g[i ? 'lineTo' : 'moveTo'](X, Y));
    stroke(g, 0xf4fdff, Math.max(1, 5 * v.px));
    for (let i = 0; i < wave.length; i++) {
      const [X, Y] = wave[i], n = Math.round((v.x + (X - v.w / 2) / v.px) / 40);
      const r = Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1;
      if (r < 0.3) { g.fillStyle = `rgba(255,255,255,${0.45 + 0.4 * Math.sin(t * 3 + n)})`; g.beginPath(); g.ellipse(X, Y + (12 + r * 90) * v.px, (10 + r * 40) * v.px, 2.4 * v.px, 0, 0, TAU); g.fill(); }
      else if (r > 0.86) { g.fillStyle = 'rgba(255,255,255,0.9)'; for (let j = 0; j < 3; j++) { g.beginPath(); g.ellipse(X + (j * 13 - 13) * v.px, Y - (j === 1 ? 5 : 2) * v.px, (11 - j * 2) * v.px, 5 * v.px, 0, 0, TAU); g.fill(); } }
    }
  }

  function drawBack(g, v) {
    // The water: lighter towards the surface.
    const top = v.y + v.h / 2 / v.px, bottom = v.y - v.h / 2 / v.px;
    const sea = g.createLinearGradient(0, 0, 0, v.h);
    for (let i = 0; i <= 4; i++) sea.addColorStop(i / 4, css(waterAt(water, top + (bottom - top) * i / 4)));
    g.fillStyle = sea;
    g.fillRect(0, 0, v.w, v.h);
    for (const m of ranges) mountains(g, v, m);
    // Light from the surface: soft shafts that fan out and die away with depth.
    const shallow = Math.max(0, 1 - (WORLD.y - top) / Math.min(6200, WORLD.y * 1.7));
    if (shallow > 0.02) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      const from = Math.max(-40, sy(v, WORLD.y + 60, 1));
      for (const r of rays) {
        const x = sx(v, r.x, 0.45), w = r.w * v.px * 1.5, reach = v.h * 1.15 - Math.min(0, from);
        if (x < -v.h || x > v.w + v.h) continue;
        g.globalAlpha = shallow * (theme.sky === 'night' ? 0.26 : 0.42) * (0.7 + 0.3 * Math.sin(t * 0.6 + r.phase));
        g.setTransform(w / 64, 0, (0.24 + Math.sin(t * 0.25 + r.phase) * 0.07) * r.lean * reach / 256, reach / 256, x - w / 2, from);
        g.drawImage(shaft(), 0, 0);
      }
      g.restore();
    }
    for (const s of schools) {
      const wrap = 2 * SPAN, x = ((s.x + t * s.v + SPAN) % wrap + wrap) % wrap - SPAN, X = sx(v, x, s.k), Y = sy(v, s.y + Math.sin(t * 0.4 + s.phase) * 40, s.k);
      if (X < -200 || X > v.w + 200 || Y < -100 || Y > v.h + 100) continue;
      g.fillStyle = css(darken(waterAt(water, s.y), 0.22), 0.75);
      const k = v.px * s.k, dir = Math.sign(s.v);
      for (const [dx, dy, size] of s.fish) {
        const fx = X + dx * k, fy = Y + (dy + Math.sin(t * 1.7 + dx) * 6) * k, l = 26 * size * k;
        g.beginPath(); g.ellipse(fx, fy, l, l * 0.42, 0, 0, TAU); g.fill();
        g.beginPath(); g.moveTo(fx - dir * l * 0.8, fy); g.lineTo(fx - dir * l * 1.6, fy - l * 0.5); g.lineTo(fx - dir * l * 1.6, fy + l * 0.5); g.fill();
      }
    }
    for (let i = 0; i < 3; i++) {
      const L = LAYERS[i], haze_ = waterAt(water, BASE + 250);
      ridge(g, v, L.k, BASE - 10, mix(sand, haze_, L.fade), mix(darken(sand, 0.15), haze_, L.fade), x => dune(x, i));
      for (const s of kelp) {
        if (s.layer !== i) continue;
        const X = sx(v, s.x, L.k), w = s.sp.w * s.w * v.px * L.k, h = s.sp.h * s.h * v.px * L.k, foot = sy(v, BASE - 20 + dune(s.x, i), L.k);
        if (X + w < 0 || X - w > v.w || foot - h > v.h || foot < 0) continue;
        const n = 9, sh = s.sp.c.height / n;
        for (let j = 0; j < n; j++) { // j = 0 is the top: it sways most
          const up = 1 - (j + 0.5) / n, dx = Math.sin(t * 0.8 + s.phase + up * 2.2) * 75 * up * up * v.px * L.k;
          g.drawImage(s.sp.c, 0, j * sh, s.sp.c.width, sh + 1, X - w / 2 + dx, foot - h + j * h / n, w, h / n + 1);
        }
      }
      for (const p of layers[i]) {
        const scale = p.s * v.px * L.k, w = p.sp.w * scale, h = p.sp.h * scale, X = sx(v, p.x, L.k);
        if (X + w / 2 < 0 || X - w / 2 > v.w) continue;
        const Y = sy(v, p.y + dune(p.x, i), L.k);
        if (Y - h > v.h || Y < 0) continue;
        if (p.flip) { g.save(); g.translate(X, Y); g.scale(-1, 1); g.drawImage(p.sp.c, -w / 2, -h, w, h); g.restore(); }
        else g.drawImage(p.sp.c, X - w / 2, Y - h, w, h);
      }
      for (const s of vents) if (s.layer === i) smoke(g, v, s, L);
    }
    for (const s of stalks) if (s.y > v.y - v.h / 2 / v.px - 200) column(g, v, s);
    // The play plane's own sand.
    ridge(g, v, 1, BASE, sand, darken(sand, 0.28));
    // Ripples of sunlight on the sand.
    g.strokeStyle = 'rgba(255,255,240,0.28)';
    g.lineWidth = Math.max(1, 5 * v.px);
    g.lineCap = 'round';
    for (let row = 0; row < 3; row++) {
      const y = sy(v, BASE - 55 - row * 55, 1);
      if (y > v.h + 20 || y < -20) continue;
      const gap = 230, off = row * 90 + Math.sin(t * 0.7 + row) * 25;
      for (let wx = Math.floor((v.x - v.w / 2 / v.px) / gap) * gap + off; wx < v.x + v.w / 2 / v.px + gap; wx += gap) {
        const X = sx(v, wx, 1), len = 80 * v.px, yy = y + Math.sin(wx) * 12 * v.px;
        g.beginPath(); g.moveTo(X, yy); g.quadraticCurveTo(X + len / 2, yy - 16 * v.px, X + len, yy); g.stroke();
      }
    }
    for (const b of bits) {
      const X = sx(v, b.x, 1), w = b.sp.w * b.s * v.px, h = b.sp.h * b.s * v.px, Y = sy(v, floorY(b.x) + b.y, 1);
      if (X + w < 0 || X - w > v.w || Y - h > v.h || Y < 0) continue;
      g.drawImage(b.sp.c, X - w / 2, Y - h, w, h);
    }
    // The surface, and the sky above it.
    const surf = sy(v, WORLD.y + 100, 1);
    if (surf > -100 * v.px) {
      const wave = [];
      for (let X = -20; X <= v.w + 20; X += 14) {
        const wx = v.x + (X - v.w / 2) / v.px;
        wave.push([X, surf + (Math.sin(wx / 190 + t * 1.6) * 15 + Math.sin(wx / 87 - t * 2.3) * 8 + Math.sin(wx / 37 + t * 3.1) * 3) * v.px]);
      }
      drawSky(g, v, surf, wave);
      drawSurface(g, v, surf, wave);
    }
    if (surf > -700 * v.px) for (const f of hanging) {
      const X = sx(v, f.x, f.k), w = f.sp.w * f.s * v.px, h = f.sp.h * f.s * v.px, up = f.up * f.s * v.px;
      if (X + w / 2 < 0 || X - w / 2 > v.w) continue;
      g.save();
      g.translate(X, surf + Math.sin(t * 1.1 + f.phase) * 7 * v.px);
      g.rotate(Math.sin(t * 0.7 + f.phase) * 0.014);
      if (f.flip) g.scale(-1, 1);
      g.drawImage(f.sp.c, -w / 2, -up, w, h);
      g.restore();
    }
  }
  // A far range: its skyline comes from a few waves, its foot melts into the water.
  function mountains(g, v, m) {
    const peak = -WORLD.y + 2 * WORLD.y * m.top, Y = y => sy(v, y, m.k);
    const skyline = x => {
      const crag = theme.hang === 'ice' ? Math.abs(((x / 330 + m.a) % 2 + 2) % 2 - 1) * 500 : Math.abs(Math.sin(x / 270 + m.a * 3)) * 380;
      return peak - 1150 + Math.sin(x / 1100 + m.a) * 1100 + Math.sin(x / 430 + m.a * 2) * 420 + crag + Math.sin(x / 71) * 45;
    };
    const color = mix(waterAt(water, v.y), darken(water.bottom, 0.5), m.dark), pts = [];
    let high = v.h;
    for (let X = -4; X <= v.w + 12; X += 12) { const y = Y(skyline(v.x + (X - v.w / 2) / (v.px * m.k))); high = Math.min(high, y); pts.push([X, y]); }
    if (high >= v.h) return;
    g.beginPath();
    g.moveTo(-4, v.h + 2);
    for (const p of pts) g.lineTo(...p);
    g.lineTo(v.w + 12, v.h + 2);
    g.closePath();
    const grad = g.createLinearGradient(0, Math.max(high, -v.h), 0, Math.max(high, -v.h) + v.h * 0.95);
    grad.addColorStop(0, css(color, 0.8));
    grad.addColorStop(1, css(color, 0.05));
    g.fillStyle = grad;
    g.fill();
  }
  // Smoke rolling up out of a vent.
  function smoke(g, v, s, L) {
    const X = sx(v, s.x, L.k), Y = sy(v, s.y + dune(s.x, s.layer), L.k), k = s.s * v.px * L.k;
    if (X < -300 * k || X > v.w + 300 * k || Y < -20 || Y - 1100 * k > v.h) return;
    for (let i = 0; i < 12; i++) {
      const u = ((t * 0.13 + s.phase + i / 12) % 1 + 1) % 1, r = (26 + u * 135) * k;
      g.globalAlpha = 0.5 * Math.min(1, u * 8) * (1 - u);
      g.drawImage(puffImage(), X + (Math.sin(u * 7 + s.phase + i) * 40 + u * 130) * k - r, Y - u * 980 * k - r, r * 2, r * 2);
    }
    g.globalAlpha = 1;
  }

  function drawFront(g, v) {
    for (const p of front) {
      const k = 1.3, scale = p.s * v.px * k, w = p.sp.w * scale, h = p.sp.h * scale, X = sx(v, p.x, k);
      let Y = sy(v, BASE - 110, k);
      if (X + w / 2 < 0 || X - w / 2 > v.w || Y - h > v.h) continue;
      Y = Math.max(Y, v.h + 2); // never a flat-bottomed tuft hanging over the sand
      g.drawImage(p.sp.c, X - w / 2, Y - h, w, h);
    }
    const wrap = a => a - Math.floor(a);
    const unit = Math.min(v.w, v.h) / 390;
    for (const m of motes) {
      const x = wrap(m.x - v.x * v.px * m.k / v.w + Math.sin(t * 0.3 + m.v * 500) * 0.01) * v.w;
      const y = wrap(m.y + t * m.v * 0.5 + v.y * v.px * m.k / v.h) * v.h;
      g.globalAlpha = m.a * (m.c ? 0.65 + 0.35 * Math.sin(t * 2 + m.v * 900) : 1);
      g.drawImage(speck(m.c), x, y, m.s * unit, m.s * unit);
    }
    const img = bubbleImage();
    g.globalAlpha = 0.55;
    for (const b of bubbles) {
      const x = wrap(b.x - v.x * v.px * b.k / v.w + Math.sin(t * 1.6 + b.v * 90) * 0.008) * v.w;
      const y = wrap(b.y - t * b.v + v.y * v.px * b.k / v.h) * v.h;
      g.drawImage(img, x, y, b.s * unit, b.s * unit);
    }
    // The corners sink into shadow the deeper you go.
    g.globalAlpha = Math.min(0.62, 0.14 + 0.5 * Math.max(0, Math.min(1, (WORLD.y - v.y) / (2 * WORLD.y))));
    g.drawImage(vignette(), 0, 0, v.w, v.h);
    g.globalAlpha = 1;
  }

  return {
    group,
    circles,
    floating: stalks, // the floating rock clusters: { x, y, r }
    kelp: kelp.length,
    drawBack,
    drawFront,
    update(dt) { t += dt; },
    dispose() { scene.remove(group); for (const c of made) c.width = c.height = 0; },
  };
}

// ---------- Small pictures every sea shares, painted once ----------
const pictures = new Map();
function picture(key, w, h, draw) {
  if (!pictures.has(key)) { const c = canvas(w, h); draw(c.getContext('2d'), w, h); pictures.set(key, c); }
  return pictures.get(key);
}
const round = (g, w, stops) => { const s = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); for (const [at, c] of stops) s.addColorStop(at, c); g.fillStyle = s; g.fillRect(0, 0, w, w); };
const shaft = () => picture('shaft', 64, 256, (g, w, h) => { // soft at both sides, fading downwards
  const across = g.createLinearGradient(0, 0, w, 0);
  for (const [at, a] of [[0, 0], [0.25, 0.22], [0.42, 0.5], [0.55, 0.42], [0.75, 0.2], [1, 0]]) across.addColorStop(at, `rgba(190,240,255,${a})`);
  g.fillStyle = across; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'destination-in';
  const down = g.createLinearGradient(0, 0, 0, h);
  down.addColorStop(0, 'rgba(0,0,0,1)'); down.addColorStop(0.45, 'rgba(0,0,0,0.5)'); down.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = down; g.fillRect(0, 0, w, h);
});
const speck = c => picture(`speck${c}`, 32, 32, (g, w) => { const k = ['235,250,255', '90,255,220', '255,130,220'][c]; round(g, w, [[0, `rgba(${k},1)`], [0.35, `rgba(${k},0.7)`], [1, `rgba(${k},0)`]]); });
const puffImage = () => picture('puff', 64, 64, (g, w) => round(g, w, [[0, 'rgba(30,26,44,0.95)'], [0.5, 'rgba(38,34,56,0.6)'], [1, 'rgba(44,40,66,0)']]));
const vignette = () => picture('vignette', 160, 160, (g, w) => { const s = g.createRadialGradient(w / 2, w / 2, w * 0.36, w / 2, w / 2, w * 0.74); s.addColorStop(0, 'rgba(1,10,26,0)'); s.addColorStop(1, 'rgba(1,10,26,1)'); g.fillStyle = s; g.fillRect(0, 0, w, w); });

// ---------- Things on the play plane ----------
// A node that draws a sprite standing with its foot at (0, 0).
const standing = (sp, x, y) => {
  const n = new Node(g => { g.scale(1, -1); g.drawImage(sp.c, -sp.w / 2, -sp.h, sp.w, sp.h); });
  n.position.set(x, y);
  return n;
};
// Rock sprites are shared by every level: a few shapes in each colour. Each has a back (its dark edge), a fill (plain
// stone) and a face (the detail, fading out at the edge). A formation paints all the backs, then the fills, then the
// faces, so touching rocks melt into one mass with one outline.
const rocks = new Map(), caps = new Map();
// Picks the trimmings for a new level's rocks. A different sea throws the last one's rock pictures away.
function dress(theme) {
  if (JSON.stringify(theme) === JSON.stringify(TRIM)) return;
  TRIM = theme;
  for (const sp of rocks.values()) for (const im of Object.values(sp)) im.c.width = im.c.height = 0;
  for (const sp of caps.values()) sp.c.width = sp.c.height = 0;
  rocks.clear();
  caps.clear();
}
function rockSprite(color, i, crack = false) {
  const key = `${color}/${i}/${crack}`;
  if (rocks.has(key)) return rocks.get(key);
  let seed = i * 97 + color % 1009 + 3;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647, R = (a, b) => a + rand() * (b - a);
  const cy = 118, p1 = R(0, TAU), p2 = R(0, TAU);
  const pts = Array.from({ length: 26 }, (_, k) => { // a craggy outline: broad lumps with small knocks in them
    const a = k / 26 * TAU, m = 100 * (1 + 0.05 * Math.sin(a * 3 + p1) + 0.035 * Math.sin(a * 5 + p2) + R(-0.04, 0.035));
    return [Math.cos(a) * m, cy + Math.sin(a) * m];
  });
  const trace = g => { g.beginPath(); pts.forEach(([x, y], k) => g[k ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); };
  const back = sprite(244, 236, 1.6, g => { trace(g); g.fillStyle = css(OUTLINE); g.fill(); stroke(g, OUTLINE, 11); });
  const fill = sprite(244, 236, 1.6, g => { trace(g); g.fillStyle = css(darken(color, 0.08)); g.fill(); });
  const face = sprite(244, 236, 1.6, g => {
    trace(g);
    const grad = g.createLinearGradient(-60, cy + 100, 40, cy - 100);
    grad.addColorStop(0, css(lighten(color, 0.24)));
    grad.addColorStop(0.45, css(color));
    grad.addColorStop(1, css(darken(color, 0.5)));
    g.fillStyle = grad;
    g.fill();
    g.save();
    g.clip();
    for (let k = 0; k < 4; k++) { // layers in the stone, each with a lit lip under a dark seam
      const y = cy - 62 + k * 40 + R(-10, 10), tilt = R(-14, 14);
      for (const [dy, style, w] of [[0, css(OUTLINE, 0.3), 6], [-6, css(0xd8f4ff, 0.16), 4]]) {
        g.strokeStyle = style;
        g.lineWidth = w;
        g.beginPath();
        g.moveTo(-115, y + dy - tilt);
        g.quadraticCurveTo(-55, y + dy + 12, 0, y + dy);
        g.quadraticCurveTo(55, y + dy - 14, 115, y + dy + tilt);
        g.stroke();
      }
    }
    for (let k = 0; k < 16; k++) { // holes
      const x = R(-80, 80), y = cy + R(-75, 60), r = R(2.5, 7.5);
      blob(g, x, y - 2, r, r * 0.75); g.fillStyle = css(0xd8f4ff, 0.22); g.fill();
      blob(g, x, y, r, r * 0.75); g.fillStyle = css(OUTLINE, 0.5); g.fill();
    }
    for (let k = 0; k < 5; k++) { // pink and orange crusts
      const x = R(-85, 85), y = cy + R(-55, 45), tint = TRIM.crust[k % 2 ? 0 : 1];
      for (let j = 0; j < 7; j++) { blob(g, x + R(-14, 14), y + R(-9, 9), R(3, 8), R(3, 6)); g.fillStyle = css(tint, 0.75); g.fill(); }
    }
    const patches = Array.from({ length: 4 }, () => [R(0.6, 2.5), R(16, 34)]); // weed in clumps over the top: angle, size
    for (const [col, lift] of [[TRIM.moss[0], 0], [TRIM.moss[1], 6]]) {
      g.fillStyle = css(col);
      for (const [a, size] of patches) for (let j = -3; j <= 3; j++) {
        const t = a + j * 0.085, r = 99 + lift, len = size * (1 - Math.abs(j) / 4.5) * (0.6 + ((j * j * 7 + size) % 5) / 6) - lift;
        if (len <= 2) continue;
        blob(g, Math.cos(t) * r, cy + Math.sin(t) * r - len / 2, 8, len / 2 + 5);
        g.fill();
      }
    }
    const under = g.createLinearGradient(0, cy - 105, 0, cy - 30); // the underside, out of the light
    under.addColorStop(0, css(OUTLINE, 0.34));
    under.addColorStop(1, css(OUTLINE, 0));
    g.fillStyle = under;
    g.fillRect(-120, cy - 120, 240, 100);
    if (crack) { // cracks to read as breakable
      for (let k = 0; k < 3; k++) {
        let x = R(-40, 40), y = R(90, 160), a = R(0, TAU);
        g.beginPath(); g.moveTo(x, y);
        for (let j = 0; j < 4; j++) { a += R(-0.9, 0.9); x += Math.cos(a) * R(18, 34); y += Math.sin(a) * R(18, 34); g.lineTo(x, y); }
        stroke(g, 0x3a2a1a, 7);
      }
    }
    g.restore();
    g.globalCompositeOperation = 'destination-in'; // feather the edge, more underneath
    const soft = g.createRadialGradient(0, cy + 14, 66, 0, cy + 4, 108);
    soft.addColorStop(0, 'rgba(0,0,0,1)');
    soft.addColorStop(1, 'rgba(0,0,0,0.15)');
    g.fillStyle = soft;
    g.fillRect(-122, 0, 244, 240);
    g.globalCompositeOperation = 'source-over';
  });
  const sp = { back, fill, face };
  rocks.set(key, sp);
  return sp;
}
// Rocks painted as one piece. parts: { x, y, r, color, i, crack } boulders, lowest or furthest first.
// The sprites are made right way up, so they're flipped back in the sea's y-up world (moss on top).
function formation(parts, under = null) {
  const list = parts.map(p => ({ ...p, sp: rockSprite(p.color, p.i % 4, p.crack) }));
  return new Node(g => {
    under?.(g);
    for (const layer of ['back', 'fill', 'face']) for (const p of list) {
      const im = p.sp[layer], k = p.r / 100;
      g.save();
      g.translate(p.x, p.y);
      g.scale(k, -k);
      g.drawImage(im.c, -im.w / 2, 118 - im.h, im.w, im.h);
      g.restore();
    }
  });
}
// A boulder centred on a collision circle.
const rockAt = (x, y, r, color, i, crack = false) => formation([{ x, y, r, color, i, crack }]);
function capSprite(color) {
  if (caps.has(color)) return caps.get(color);
  let seed = color % 9973 + 5;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647, R = (a, b) => a + rand() * (b - a);
  const sp = sprite(240, 130, 1.3, g => {
    if (TRIM.cap === 'ice') { g.scale(0.62, 0.62); Props.crystal(g, R, 0x8ad0ee); return; }
    if (TRIM.cap === 'glow') { g.scale(0.62, 0.62); Props.glowCoral(g, R, color); return; }
    for (const [x, s] of [[-65, 0.7], [62, 0.8]]) { g.save(); g.translate(x, 4); g.scale(s, s); anemone(g, R, color); g.restore(); }
    g.save(); g.translate(0, 6); g.scale(0.5, 0.5); branchCoral(g, R, color); g.restore();
  });
  caps.set(color, sp);
  return sp;
}

// Rocks hanging in open water, up and down a deep sea. Each is one to three solid boulders; returns where each
// cluster's column goes (drawn behind it, down to the sea bed).
function floatingRocks(rand, count, clear, group, circles, CORAL) {
  const trim = TRIM, R = (a, b) => a + rand() * (b - a), stalks = [], half = WORLD.x - 400, floor = -WORLD.y - 50;
  const low = floor + 1900, high = WORLD.y - 800;
  for (let i = 0; i < count; i++) {
    const x = -half + ((i + 0.5) / count) * 2 * half + R(-90, 90), y = low + ((i * 0.618034) % 1) * (high - low) + R(-90, 90);
    if (Math.abs(x) < 750 && y > WORLD.y - 1500) continue; // open water where you start
    const r = R(95, 165);
    if (circles.some(c => Math.hypot(c.x - x, c.y - y) < c.r + r + 260)) continue;
    const n = 1 + Math.floor(rand() * 3), parts = [{ x, y, r }];
    for (let k = 1; k < n; k++) parts.push({ x: x + (k === 1 ? -1 : 1) * r * R(1, 1.25), y: y + R(-35, 25), r: r * R(0.55, 0.75) });
    for (const p of parts) circles.push({ x: p.x, y: p.y, r: p.r * 0.9 });
    const color = TRIM.rock ? (i % 2 ? TRIM.rock : darken(TRIM.rock, 0.1)) : i % 2 ? 0x6f8798 : 0x647f86;
    const keel = [{ x: x + R(-25, 25), y: y - r * 0.95, r: r * 0.34 }, { x: x + R(-20, 20), y: y - r * 0.55, r: r * 0.62 }];
    const weeds = Array.from({ length: 6 }, () => ({ x: x + R(-0.85, 0.85) * r, y: y - R(0.35, 0.7) * r, len: R(0.5, 1.3) * r, lean: R(-40, 40) }));
    group.add(formation([...keel, ...parts.slice(1), parts[0]].map((p, k) => ({ ...p, color, i: i + k })), g => {
      g.lineCap = 'round';
      for (const w of weeds) {
        g.beginPath();
        g.moveTo(w.x, w.y);
        g.bezierCurveTo(w.x + w.lean, w.y - w.len * 0.4, w.x - w.lean, w.y - w.len * 0.7, w.x + w.lean * 0.6, w.y - w.len);
        stroke(g, trim.moss[0], 9);
      }
    }));
    if (rand() < 0.6) {
      const cap = standing(capSprite(CORAL ? CORAL[i % CORAL.length] : 0xff6f91 + (i % 3) * 0x1800), x, y + r * 0.62);
      cap.scale.setScalar(r / 150);
      group.add(cap);
    }
    stalks.push({ x, y: y - r * 0.3, r, phase: R(0, TAU) });
  }
  return stalks;
}

// Rock pillars rising from the floor, and tall arches (never two in a row). Each rock is a collision circle
// (x, y, r) that you and the fish can't pass through. None near where you start. The bottom of each arch leg is a
// cracked door: boost into it and it smashes. A door's circles carry crack (its id) and mesh (its rocks).
function obstacles(rand, CORAL, clear, group) {
  const R = (a, b) => a + rand() * (b - a), circles = [], floor = -WORLD.y - 50, half = WORLD.x - 300, n = OBSTACLES.count;
  let lastArch = false, arches = 0, edge = -Infinity; // edge: where the last pillar or arch ends
  const GAP = 420; // open water between neighbours, so there's always a run-up to an arch's cracked door
  let parts = [];
  const rock = (x, y, r, k) => {
    const color = TRIM.rock ?? 0x647d8c, last = parts[parts.length - 1];
    if (last && Math.hypot(x - last.x, y - last.y) < (r + last.r) * 1.2) parts.push({ x: (x + last.x) / 2, y: (y + last.y) / 2, r: Math.min(r, last.r) * 0.92, color, i: Math.abs(k) + 1 }); // fills the waist between two
    parts.push({ x, y, r, color, i: Math.abs(k) });
    circles.push({ x, y, r: r * 0.9 });
  };
  const build = () => { group.add(formation(parts)); parts = []; };
  const cap = (x, y, r) => {
    const node = standing(capSprite(CORAL[Math.floor(rand() * CORAL.length)]), x, y - r * 0.2);
    node.scale.setScalar(r / 130);
    group.add(node);
  };
  for (let i = 0; i < n; i++) {
    let x = -half + (i + 0.5) * 2 * half / n + R(-250, 250);
    const roll = rand();
    if (Math.abs(x) < OBSTACLES.clear) continue; // open water where you start
    if (clear.some(c => Math.abs(x - c) < 1500)) continue; // room for the level's wreck (and lair)
    const arch = (roll >= 0.65 || !arches && i >= n / 2) && !lastArch; // arches side by side looked like a wall of rings
    lastArch = arch;
    const w = arch ? R(380, 600) : 0, r0 = arch ? R(100, 140) : R(150, 240), reach = w + r0;
    x = Math.max(x, edge + GAP + reach);
    if (x + reach > WORLD.x - 100 || clear.some(c => Math.abs(x - c) < 1500)) continue;
    edge = x + reach;
    if (arch) arches++;
    if (!arch) { // a pillar: a stack of rocks getting smaller towards the top
      let y = floor, r = r0, last = r, lx = x;
      for (let k = 0, h = 3 + Math.floor(rand() * 6); k < h; k++, r *= R(0.8, 0.9)) { // 3-8 rocks: some reach mid-water
        y += k ? r * 1.5 : r * 0.6;
        rock(lx = x + R(-30, 30), y, r, k);
        last = r;
      }
      build();
      if (rand() < 0.75) cap(lx, y + last * 0.86, last * 1.1);
    } else { // a tall arch: going over the top is a long way round, smashing through its doors is the shortcut
      const h = R(1150, 1700), r = r0, doorTop = floor + Math.min(h * 0.45, 640);
      for (const side of [-1, 1]) {
        const door = [], id = `${i}/${side}`;
        for (let y = floor + r * 0.5; y < floor + h - r; y += r * 1.4) {
          if (y < doorTop) door.push(y);
          else rock(x + side * w, y, r, Math.abs(Math.round(y)));
        }
        const mesh = new Node();
        door.forEach((y, k) => mesh.add(rockAt(x + side * w, y, r * 1.02, 0xc09a68, k, true)));
        build(); // each leg's solid part
        group.add(mesh);
        for (const y of door) circles.push({ x: x + side * w, y, r: r * 0.9, crack: id, mesh });
      }
      for (let k = 0; k <= 8; k++) {
        const a = Math.PI * k / 8;
        rock(x - Math.cos(a) * w, floor + h - r + Math.sin(a) * r * 2.2, r, k);
      }
      build();
      cap(x, floor + h + r * 2.1, r * 1.3);
    }
  }
  return circles;
}

// A wrecked boat on the play plane, built around x = 0 on the floor: a hull broken in two (with a gap between the
// halves where the shard hides), a mast fallen across the top, and crates. Returns the node, its collision
// circles, where the shard sits and the openings an eel could hide in (all relative to x = 0).
export function makeWreck(rand) {
  const R = (a, b) => a + rand() * (b - a), circles = [], floor = -WORLD.y - 20, hulls = [], crates = [];
  const hull = (cx, cy, len, h, tilt, color) => {
    hulls.push({ cx, cy, len, h, tilt, color });
    const n = Math.ceil(len / (h * 0.75));
    for (let k = 0; k < n; k++) {
      const t = -len / 2 + h / 2 + k * (len - h) / Math.max(1, n - 1);
      circles.push({ x: cx + Math.cos(tilt) * t, y: cy + Math.sin(tilt) * t, r: h * 0.55 });
    }
  };
  hull(-470, floor + 150, 680, 230, 0.22, 0x7a593c);
  hull(450, floor + 165, 620, 240, -0.3, 0x6b4e34);
  const mx0 = -560, my0 = floor + 520, mx1 = 560, my1 = floor + 400;
  // The mast snapped in the middle: the way down to the shard, wide enough for the biggest fish.
  const snap = 210, mastY = x => my0 + (my1 - my0) * (x - mx0) / (mx1 - mx0), mast = [[mx0, -snap], [snap, mx1]];
  for (const [a, b] of mast) for (let k = 0; k <= 4; k++) { const x = a + (b - a) * k / 4; circles.push({ x, y: mastY(x), r: 40 }); }
  for (const x of [-980 + R(-60, 60), 920 + R(-60, 60), -1130 + R(-40, 40)]) {
    const s = R(90, 130), a = R(-0.2, 0.2);
    crates.push({ x, s, a });
    circles.push({ x, y: floor + s / 2, r: s * 0.62 });
  }
  const mesh = new Node(g => {
    g.lineJoin = g.lineCap = 'round';
    for (const { cx, cy, len, h, tilt, color } of hulls) {
      g.save(); g.translate(cx, cy); g.rotate(tilt);
      const end = cx < 0 ? 1 : -1; // the broken end faces the gap
      g.beginPath();
      g.moveTo(-end * len / 2, h / 2); g.quadraticCurveTo(-end * (len / 2 + 40), -h * 0.2, -end * len * 0.36, -h / 2);
      g.lineTo(end * len * 0.46, -h / 2);
      for (const [dx, dy] of [[0.53, -0.3], [0.45, -0.1], [0.55, 0.12], [0.44, 0.3], [0.5, 0.5]]) g.lineTo(end * len * dx, h * dy);
      g.closePath();
      g.fillStyle = shaded(g, color, h / 2, -h / 2); g.fill();
      stroke(g, OUTLINE, 11);
      g.save(); g.clip();
      g.strokeStyle = css(0x2e2016, 0.85); g.lineWidth = 8;
      for (let k = 1; k < 4; k++) { const y = -h / 2 + k * h / 4; g.beginPath(); g.moveTo(-len, y); g.lineTo(len, y); g.stroke(); }
      g.restore();
      for (let k = -1; k <= 1; k++) { blob(g, k * len * 0.22 - end * 30, 6, 30, 30); g.fillStyle = '#142630'; g.fill(); stroke(g, 0xc9a24a, 9); }
      g.fillStyle = css(0x3e2c1e); g.fillRect(-len / 2 * 0.9, h / 2 - 8, len * 0.85, 22);
      g.restore();
    }
    for (const [a, b] of mast) {
      g.beginPath(); g.moveTo(a, mastY(a)); g.lineTo(b, mastY(b)); stroke(g, OUTLINE, 70); stroke(g, 0x6a4c33, 52);
      g.beginPath(); g.moveTo(a + 25, mastY(a) + 6); g.lineTo(b - 25, mastY(b) + 6); stroke(g, 0x8a684a, 12);
    }
    g.beginPath(); g.moveTo(-160, my0 - 45); g.quadraticCurveTo(-60, my0 - 260, -190, my0 - 290); g.quadraticCurveTo(-240, my0 - 180, -300, my0 - 30); g.closePath();
    g.fillStyle = 'rgba(226,218,190,0.8)'; g.fill();
    for (const { x, s, a } of crates) {
      g.save(); g.translate(x, floor + s / 2); g.rotate(a);
      g.fillStyle = css(0x9a7648); g.beginPath(); g.rect(-s / 2, -s / 2, s, s); g.fill(); stroke(g, OUTLINE, 9);
      g.beginPath(); g.moveTo(-s / 2, -s / 2); g.lineTo(s / 2, s / 2); g.moveTo(-s / 2, s / 2); g.lineTo(s / 2, -s / 2); stroke(g, 0x5e4428, 10);
      g.restore();
    }
  });
  return { mesh, circles, shard: { x: 0, y: floor + 95 }, holes: [{ x: -470, y: floor + 150, dir: -1 }, { x: 0, y: floor + 95, dir: 1 }, { x: 450, y: floor + 165, dir: 1 }] };
}

// A lair apex's home: a rock mound on the floor around x = 0 with three dark holes (left, right and on top) it
// strikes out of. Returns the node, collision circles (the mound), and the holes (dir: the side it strikes towards;
// 0 = towards you).
export function makeLair(rand) {
  const R = (a, b) => a + rand() * (b - a), floor = -WORLD.y - 20;
  const circles = [{ x: 0, y: floor + 260, r: 380 }, { x: -330, y: floor + 150, r: 240 }, { x: 330, y: floor + 170, r: 240 }, { x: 0, y: floor + 560, r: 230 }];
  const mesh = new Node(), parts = [];
  for (const i of [3, 1, 2, 0]) { // the top first, so the big rock overlaps it
    const c = circles[i];
    parts.push({ x: c.x, y: c.y, r: c.r * 1.04, color: i ? 0x56626e : 0x4b5662, i });
    for (let k = 0; k < 3; k++) {
      const a = R(0, TAU), d = R(c.r * 0.25, c.r * 0.55);
      parts.push({ x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d, r: c.r * R(0.3, 0.45), color: 0x525e6a, i: k });
    }
  }
  mesh.add(formation(parts));
  const holes = [{ x: -560, y: floor + 170, dir: -1 }, { x: 560, y: floor + 190, dir: 1 }, { x: 0, y: floor + 790, dir: 0 }];
  for (const h of holes) { // a dark cave mouth on the rock's face, turned the way the eel comes out
    const mouth = new Node(g => {
      blob(g, 0, 0, 92, 100); g.fillStyle = '#3d4853'; g.fill(); stroke(g, OUTLINE, 10);
      const grad = g.createRadialGradient(0, 0, 10, 0, 0, 78);
      grad.addColorStop(0, '#000204'); grad.addColorStop(1, '#0e1a22');
      blob(g, 0, 0, 68, 76); g.fillStyle = grad; g.fill();
    });
    mouth.position.set(h.x * 0.93, h.y - (h.dir ? 0 : 25));
    mesh.add(mouth);
  }
  return { mesh, circles, holes };
}
