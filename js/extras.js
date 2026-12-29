// Gulp! extras: sea mines, currents and falling rocks; the dark level's glow and plankton; leaps out of the water with
// insects and diving seabirds; the suck-in; the dizzy fish and the grow fish; and the two bonus rounds. Single player
// only: online matches and the menu's sea leave all of it off. The numbers are EXTRAS in data.js.
import { Node, canvas, css } from './gfx.js';
import { floorY } from './scenery.js';

const TAU = Math.PI * 2;
export let SURFACE = WORLD.y + 100; // the waterline scenery.js draws

export function createExtras(api) {
  const { G, P, scene, view, burst, popup, banner, kick, removeFish, bitten, playerR } = api;
  const X = EXTRAS;
  let on = {}; // which features this level has
  let mines = [], currents = [], rocks = [], plankton = [], bugs = [], bird = null, gates = [];
  let rockT = 0, birdT = 0, growT = 0, sucking = 0;
  let rand = Math.random;
  const R = (a, b) => a + rand() * (b - a);
  const solo = () => G.mode === 'play' && !G.pvp;
  const clearOfRocks = (x, y, r) => G.circles.every(c => Math.hypot(c.x - x, c.y - y) > c.r + r);

  // ---------- A new level ----------
  function level() {
    rand = mulberry32(hashSeed(`${G.seed}/${G.stage ? G.world * LEVELS_PER_ZONE + 1 : G.level}/extras`));
    mines = []; currents = []; rocks = []; plankton = []; bugs = []; bird = null; gates = [];
    SURFACE = WORLD.y + 100;
    sucking = 0;
    Object.assign(P, { air: false, confused: 0, suckCharge: 1 });
    on = {};
    if (!solo() || G.bonus) { on = { leap: solo() && !!G.bonus }; if (G.bonus?.kind === 'race') makeGates(); return; }
    const t = G.trial, later = i => !!G.stage || G.world > 0 || G.index >= i, dark = !!G.spot.dark;
    on = {
      currents: t === 'hazards' || later(1),
      mines: t === 'hazards' || later(2),
      rocks: !dark && (t === 'hazards' || later(3)),
      dark: dark || !!G.stage, leap: !dark, // the stage: only its bottom is dark
      birds: !dark && (t === 'surface' || later(1)),
      bad: t === 'tricks' || later(1),
      grow: true,
    };
    if (on.mines) placeMines(t === 'hazards');
    if (on.currents) placeCurrents(t === 'hazards');
    rockT = t === 'hazards' ? 2 : 6;
    birdT = 2;
    growT = t === 'tricks' ? 1.5 : X.grow.first;
  }

  function placeMines(near) {
    const spots = near ? [{ x: 260, y: -270 }, { x: -520, y: 80 }, { x: 900, y: -100 }] : [];
    const want = X.mine.count * (G.stage ? 3 : 1) + spots.length;
    for (let i = 0; i < 400 && spots.length < want; i++) {
      const x = R(-WORLD.x + 700, WORLD.x - 700), y = R(-WORLD.y + 250, G.stage ? WORLD.y * 0.35 : WORLD.y - 400); // the stage: none in the shallows
      if (Math.abs(x) < 900 || Math.abs(x - G.wreck.x) < 1100 || (G.lair && Math.abs(x - G.lair.x) < 1500)) continue;
      if (spots.every(m => Math.hypot(m.x - x, m.y - y) > 600) && clearOfRocks(x, y, 140)) spots.push({ x, y });
    }
    mines = spots.map(s => ({ x: s.x, y0: s.y, y: s.y, phase: R(0, TAU), live: true }));
  }
  function placeCurrents(near) {
    if (near) currents.push({ x: 0, y: 420, w: 1700, h: 300, dir: 1 });
    for (let i = 0; i < X.current.count * (G.stage ? 2 : 1); i++) {
      const w = R(1400, 2200), h = R(260, 360), side = i % 2 ? 1 : -1;
      currents.push({ x: side * R(900 + w / 2, WORLD.x - w / 2), y: R(-WORLD.y + 500, WORLD.y - 450), w, h, dir: rand() < 0.5 ? -1 : 1 });
    }
  }
  function makeGates() {
    let x = 280, y = 0;
    for (let i = 0; i < X.race.gates; i++) {
      for (let k = 0; k < 40; k++) {
        const ty = Math.max(-750, Math.min(850, y + R(-450, 450)));
        if (clearOfRocks(x, ty, 130) || k === 39) { y = ty; break; }
      }
      while (!clearOfRocks(x, y, 130) && y < WORLD.y - 200) y += 60;
      gates.push({ x, y });
      x += X.race.spacing;
    }
  }

  // ---------- Each frame ----------
  function update(dt) {
    if (!solo()) return;
    const swim = G.phase === 'swim', playing = swim && P.alive, boss = G.phase === 'apex' || G.phase === 'apexdown';
    if (P.confused > 0) P.confused -= dt;
    P.suckCharge = Math.min(1, P.suckCharge + (sucking > 0 ? 0 : dt / X.suck.recharge));
    if (sucking > 0) { sucking -= dt; suckPull(dt); }
    if (on.mines) updateMines(playing);
    if (on.currents && !boss) updateCurrents(dt);
    if (on.rocks && !boss) updateRocks(dt, playing);
    if (on.dark && (!G.stage || api.depth(P.y) > 0.7)) updatePlankton(dt, playing);
    if (on.leap && !boss) updateBugs(dt, playing);
    if (on.birds && !boss && !(G.stage && P.tier < 3)) updateBird(dt, playing); else bird = null; // the stage spares the smallest
    if (on.grow && playing && (growT -= dt) <= 0) spawnGrow();
    if (G.bonus) updateBonus(dt);
  }

  function updateMines(playing) {
    for (const m of mines) {
      if (!m.live) continue;
      m.y = m.y0 + Math.sin(G.t * 1.2 + m.phase) * 14;
      if (playing && P.safe <= 0 && Math.hypot(P.x - m.x, P.y - m.y) < X.mine.r + playerR() * 0.7) explode(m);
    }
  }
  function explode(m) {
    m.live = false;
    burst(m.x, m.y, 40, 460);
    api.ring(m.x, m.y, X.mine.blast, 0xffb347);
    boom(700, 0.16);
    sample('bite', 1, 0.5);
    kick(0.03);
    buzz(220);
    for (const f of [...G.fish]) if (Math.hypot(f.x - m.x, f.y - m.y) < X.mine.blast) { burst(f.x, f.y, 8, 160); removeFish(f); }
    bitten({ s: { name: 'sea mine' }, how: 'Blown up by a sea mine', x: m.x, y: m.y });
  }

  const inCurrent = (c, x, y) => Math.abs(x - c.x) < c.w / 2 && Math.abs(y - c.y) < c.h / 2;
  function updateCurrents(dt) {
    for (const c of currents) {
      const push = e => { // strongest in the middle, fading out at the ends
        if (!inCurrent(c, e.x, e.y)) return false;
        const fade = Math.min(1, (c.w / 2 - Math.abs(e.x - c.x)) / 250 + 0.25);
        e.x += c.dir * X.current.speed * fade * dt;
        return true;
      };
      if (P.alive && !P.air && push(P)) pushOut(P, playerR(), G.circles);
      for (const f of G.fish) push(f);
    }
  }

  function updateRocks(dt, playing) {
    if (playing && (!G.stage || P.y < WORLD.y * 0.2) && (rockT -= dt) <= 0) {
      rockT = R(X.rock.every[0], X.rock.every[1]);
      const x = Math.max(-WORLD.x + 100, Math.min(WORLD.x - 100, P.x + P.vx * 0.9 + R(-160, 160)));
      rocks.push({ x, y: Math.min(SURFACE - 80, view().y1 - 340), r: R(55, 85), vy: 0, warn: X.rock.warn, spin: R(0, TAU), turn: R(-2, 2), hit: false });
      beep(150, 300, 0.04, 'sawtooth', 0.5);
    }
    for (const k of [...rocks]) {
      if (k.warn > 0) { k.warn -= dt; continue; }
      k.vy = Math.max(-X.rock.speed, k.vy - 900 * dt);
      k.y += k.vy * dt;
      k.spin += k.turn * dt;
      if (playing && !k.hit && P.safe <= 0 && Math.hypot(P.x - k.x, P.y - k.y) < k.r + playerR()) { // a knock, not the end of the run
        k.hit = true;
        P.stun = X.rock.stun * G.stats.stun;
        P.vy = -600;
        G.meter = Math.max(P.tier > 1 ? (P.tier - 1) * METER_NEED / 3 : 0, G.meter - X.rock.lose); // you never shrink a size
        popup('BONK!', P.x, P.y + P.len * 0.8, 'ouch');
        boom(250, 0.1);
        kick(0.018);
        buzz(120);
      }
      for (const f of [...G.fish]) if (f.tier <= 1 && Math.hypot(f.x - k.x, f.y - k.y) < k.r) { burst(f.x, f.y, 8, 120); removeFish(f); }
      const rock = G.circles.some(c => Math.hypot(c.x - k.x, c.y - k.y) < c.r + k.r * 0.5);
      if (k.y < floorY(k.x) + k.r * 0.6 || rock) {
        burst(k.x, k.y, 18, 240);
        if (Math.abs(k.x - P.x) < 900) boom(160, 0.06);
        rocks.splice(rocks.indexOf(k), 1);
      }
    }
  }

  // ---------- The dark level ----------
  function updatePlankton(dt, playing) {
    P.glow = Math.max(X.dark.base, (P.glow ?? X.dark.base) - X.dark.fade * dt);
    for (const p of [...plankton]) if (Math.hypot(p.x - P.x, p.y - P.y) > 2200) plankton.splice(plankton.indexOf(p), 1);
    for (let i = 0; i < 4 && plankton.length < X.dark.plankton; i++) {
      const x = P.x + R(-1500, 1500), y = R(-WORLD.y + 100, WORLD.y - 100);
      if (Math.abs(x) < WORLD.x && Math.abs(y - P.y) < 1200 && clearOfRocks(x, y, 30)) plankton.push({ x, y, phase: R(0, TAU) });
    }
    for (const p of [...plankton]) {
      p.x += Math.sin(G.t * 0.9 + p.phase) * 14 * dt;
      p.y += Math.cos(G.t * 0.7 + p.phase) * 14 * dt;
      if (playing && Math.hypot(p.x - P.x, p.y - P.y) < playerR() + 34) {
        plankton.splice(plankton.indexOf(p), 1);
        P.glow = Math.min(X.dark.max, P.glow + X.dark.gain);
        G.score += 5 * G.level;
        beep(1500 + rand() * 500, 60, 0.03, 'sine', 1.5);
      }
    }
  }

  // ---------- Above the water ----------
  function updateBugs(dt, playing) {
    for (const b of [...bugs]) if (Math.abs(b.x - P.x) > 1700) bugs.splice(bugs.indexOf(b), 1);
    while (bugs.length < X.bugs.count) {
      const far = bugs.length >= X.bugs.count / 2 && G.t > 1;
      const x = P.x + (far ? (rand() < 0.5 ? -1 : 1) * R(900, 1500) : R(-800, 800));
      bugs.push({ x, y0: SURFACE + R(50, 300), y: SURFACE + 100, v: R(30, 90) * (rand() < 0.5 ? -1 : 1), phase: R(0, TAU) });
    }
    for (const b of [...bugs]) {
      b.x += b.v * dt;
      b.y = b.y0 + Math.sin(G.t * 3 + b.phase) * 28;
      if (playing && Math.hypot(b.x - P.x, b.y - P.y) < playerR() * G.stats.reach + 40) eatBug(b);
    }
  }
  function eatBug(b) {
    bugs.splice(bugs.indexOf(b), 1);
    const pts = X.bugs.points * G.level;
    G.score += pts;
    popup(`BUG +${pts}`, b.x, b.y, 'combo');
    burst(b.x, b.y, 8, 90);
    beep(900, 70, 0.06, 'square', 1.5);
    sample('eat', 0.4, 1.6);
    P.pulse = 1;
    api.feed(GROW[0] * G.stats.growth);
  }
  function updateBird(dt, playing) {
    const near = P.air || P.y > WORLD.y - 320;
    if (!bird) {
      if (playing && near && (birdT -= dt) <= 0) {
        const side = rand() < 0.5 ? -1 : 1;
        const v = view(), y = Math.max(SURFACE + 20, Math.min(SURFACE + 420, v.y1 - 480)); // low enough to be on screen
        bird = { x: P.x + side * Math.min(340, (v.x1 - v.x0) * 0.36), y, mode: 'warn', t: X.bird.warn, vx: -side * 60, vy: 0 };
        beep(1600, 130, 0.06, 'square', 1.4);
      }
      return;
    }
    const b = bird;
    b.t -= dt;
    if (b.mode === 'warn') {
      b.x += b.vx * dt;
      b.y += Math.sin(G.t * 8) * 30 * dt;
      if (b.t <= 0) { // it commits to where you are now: move!
        const tx = P.x, ty = Math.max(WORLD.y - 260, P.y), d = Math.hypot(tx - b.x, ty - b.y) || 1;
        Object.assign(b, { mode: 'dive', vx: (tx - b.x) / d * X.bird.speed, vy: (ty - b.y) / d * X.bird.speed, low: ty });
        beep(700, 260, 0.05, 'sawtooth', 0.6);
      }
    } else {
      if (b.mode === 'dive' && b.y <= b.low) { b.mode = 'rise'; b.vy = X.bird.speed * 0.8; b.vx *= 0.6; burst(b.x, SURFACE, 16, 220); }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.mode === 'rise' && b.y > SURFACE + 700) { bird = null; birdT = R(X.bird.every[0], X.bird.every[1]); return; }
    }
    if (b.mode !== 'warn' && playing && P.safe <= 0 && Math.hypot(P.x - b.x, P.y - b.y) < playerR() + 55) {
      b.mode = 'rise'; b.vy = X.bird.speed * 0.8;
      bitten({ s: { name: 'seabird' }, how: 'Snatched by a seabird', x: b.x, y: b.y });
    }
  }

  // ---------- The suck-in ----------
  function suck() {
    if (!solo() || !P.alive || P.suckCharge < 1 || sucking > 0 || G.phase !== 'swim') return;
    sucking = X.suck.time;
    P.suckCharge = 0;
    beep(160, 500, 0.07, 'sawtooth', 3.5);
    buzz(40);
  }
  const suckRange = () => X.suck.range + P.len * 2;
  // In front of you: a cone that widens with distance.
  function inCone(e) {
    const dx = (e.x - P.x) * P.face, dy = e.y - P.y;
    return dx > -P.len * 0.2 && Math.hypot(dx, dy) < suckRange() && Math.abs(dy) < P.len * 0.5 + Math.max(0, dx) * 0.7;
  }
  function suckPull(dt) {
    const mx = P.x + P.face * P.len * 0.35, my = P.y;
    const pull = (e, k = 1) => {
      const dx = mx - e.x, dy = my - e.y, d = Math.hypot(dx, dy) || 1, step = Math.min(d, X.suck.pull * k * dt);
      e.x += dx / d * step;
      e.y += dy / d * step;
    };
    for (const f of G.fish) if (f.s.behavior !== 'jelly' && canEat(P, f) && inCone(f)) pull(f);
    for (const b of bugs) if (inCone(b)) { pull(b); b.y0 = b.y; }
    for (const p of plankton) if (inCone(p)) pull(p);
  }

  // ---------- The grow fish ----------
  function spawnGrow() {
    growT = G.trial === 'tricks' ? 9 : X.grow.every;
    if (G.fish.some(f => f.s.key === 'growfish')) return;
    const side = P.x + 700 > WORLD.x ? -1 : rand() < 0.5 ? -1 : 1, v = view();
    const x = P.x + side * Math.min(650, (v.x1 - v.x0) * 0.32), y = Math.max(-WORLD.y + 200, Math.min(WORLD.y - 200, P.y + R(-200, 200)));
    const f = api.spawnFish({ ...X.grow.fish, tier: 0, rank: G.stage ? Math.max(0, P.tier - 1) : 2 * G.index }, x, y, -side);
    f.shine = true;
    popup('GROW FISH!', x, y + 90, 'gold');
    jingle([988, 1319, 1760], 60);
  }

  // ---------- Bonus rounds ----------
  function updateBonus(dt) {
    const b = G.bonus;
    if (G.phase !== 'swim' || b.over) return;
    b.t -= dt;
    if (b.kind === 'race') {
      const g = gates[b.next];
      if (g && Math.hypot(P.x - g.x, P.y - g.y) < X.race.r + playerR() * 0.5) {
        b.next++;
        b.t += X.race.add;
        const pts = X.race.points * G.level;
        G.score += pts;
        popup(`+${X.race.add}s  +${pts}`, g.x, g.y + X.race.r, 'gold');
        burst(g.x, g.y, 20, 260);
        jingle([784, 1175], 50);
        P.charge = G.stats.boostCharges; // every ring refills your boost
        if (b.next >= gates.length) return finishBonus(true);
      }
    }
    if (b.t <= 0) finishBonus(false);
  }
  function finishBonus(won) {
    const b = G.bonus;
    b.over = true;
    let title, sub;
    if (b.kind === 'race') {
      const bonus = won ? Math.round(b.t * X.race.perSecond) * G.level : 0;
      G.score += bonus;
      title = won ? 'FINISHED!' : 'TIME\'S UP!';
      sub = won ? `All ${gates.length} rings · +${bonus.toLocaleString()} for ${b.t.toFixed(1)}s to spare` : `${b.next}/${gates.length} rings`;
    } else {
      const bonus = b.eaten * X.feast.perFish * G.level;
      G.score += bonus;
      title = 'FEAST OVER!';
      sub = `${b.eaten} fish gulped · +${bonus.toLocaleString()}`;
    }
    banner(title, sub, 2400);
    jingle([523, 659, 784, 1047], 90);
    api.bonusDone();
  }

  // ---------- Drawing ----------
  const line = (g, color, w) => { g.strokeStyle = color; g.lineWidth = w; g.stroke(); };
  const blob = (g, x, y, rx, ry, fill, rot = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); g.fillStyle = fill; g.fill(); };

  scene.add(new Node(g => { // currents: streaks sliding along the band, arrows showing the way
    g.lineCap = g.lineJoin = 'round';
    const v = view();
    for (const c of currents) {
      if (!on.currents || c.x + c.w / 2 < v.x0 || c.x - c.w / 2 > v.x1) continue;
      const band = g.createLinearGradient(0, c.y - c.h / 2, 0, c.y + c.h / 2);
      band.addColorStop(0, 'rgba(180,240,255,0)'); band.addColorStop(0.5, 'rgba(180,240,255,0.14)'); band.addColorStop(1, 'rgba(180,240,255,0)');
      g.fillStyle = band;
      for (let i = 0; i < 10; i++) { // in steps, so the ends fade away too
        g.globalAlpha = Math.min(1, (Math.min(i, 9 - i) + 0.5) / 3.5);
        g.fillRect(c.x + (i / 10 - 0.5) * c.w, c.y - c.h / 2, c.w / 10, c.h);
      }
      g.globalAlpha = 1;
      for (let i = 0; i < 16; i++) {
        const u = ((i * 0.618 + G.t * X.current.speed * 1.5 / c.w) % 1), x = c.x + c.dir * (u - 0.5) * c.w, y = c.y + ((i * 0.377) % 1 - 0.5) * c.h * 0.8;
        g.globalAlpha = Math.sin(u * Math.PI) * 0.75;
        g.beginPath(); g.moveTo(x - c.dir * 110, y); g.quadraticCurveTo(x - c.dir * 55, y + Math.sin(G.t * 3 + i) * 14, x, y); line(g, '#e8fbff', 7);
        if (i % 3 === 0) { g.beginPath(); g.moveTo(x - c.dir * 28, y + 24); g.lineTo(x + c.dir * 6, y); g.lineTo(x - c.dir * 28, y - 24); line(g, '#ffffff', 9); }
      }
      g.globalAlpha = 1;
    }
  }, 8));

  function drawMine(g, m) {
    const r = X.mine.r, floor = floorY(m.x);
    g.lineCap = 'round';
    g.setLineDash([16, 12]);
    // The stage's chains run a long way down: there they fade out below the mine, not dashed lines down the whole screen.
    let chain = '#2b3a44';
    if (G.stage) {
      chain = g.createLinearGradient(0, m.y - r, 0, m.y - r - 260);
      chain.addColorStop(0, 'rgba(43,58,68,0.8)');
      chain.addColorStop(1, 'rgba(43,58,68,0)');
    }
    g.beginPath(); g.moveTo(m.x, m.y - r); g.quadraticCurveTo(m.x + Math.sin(G.t + m.phase) * 30, (m.y + floor) / 2, m.x, floor); line(g, chain, G.stage ? 8 : 11);
    g.setLineDash([]);
    g.save();
    g.translate(m.x, m.y);
    for (let i = 0; i < 8; i++) { // horns
      g.save(); g.rotate(i * TAU / 8 + 0.3);
      g.beginPath(); g.moveTo(-13, r - 8); g.lineTo(-7, r + 24); g.lineTo(7, r + 24); g.lineTo(13, r - 8); g.closePath();
      g.fillStyle = '#56646e'; g.fill(); line(g, '#0a1c2c', 6);
      blob(g, 0, r + 26, 9, 9, '#c9d2d8');
      g.restore();
    }
    const metal = g.createRadialGradient(-r * 0.35, r * 0.4, r * 0.1, 0, 0, r);
    metal.addColorStop(0, '#8e9ca6'); metal.addColorStop(1, '#27333c');
    blob(g, 0, 0, r, r, metal); line(g, '#0a1c2c', 8);
    blob(g, 0, 0, 17, 17, G.t * 2 % 1 < 0.5 ? '#ff4b3a' : '#7a1d16'); line(g, '#0a1c2c', 5);
    g.restore();
  }
  scene.add(new Node(g => { const v = view(); for (const m of mines) if (m.live && m.x > v.x0 - 200 && m.x < v.x1 + 200) drawMine(g, m); }, 25));

  scene.add(new Node(g => { // falling rocks, and the "!" where one is about to come from
    for (const k of rocks) {
      g.save();
      g.translate(k.x, k.y);
      if (k.warn > 0) {
        if (G.t * 7 % 1 < 0.65) {
          g.beginPath(); g.moveTo(0, 46); g.lineTo(52, -40); g.lineTo(-52, -40); g.closePath(); g.fillStyle = '#ffd23b'; g.fill(); line(g, '#0a1c2c', 9);
          g.fillStyle = '#0a1c2c'; g.fillRect(-6, -10, 12, 36); g.fillRect(-6, -30, 12, 12);
        }
      } else {
        g.rotate(k.spin);
        const pts = [1, 0.86, 1.08, 0.94, 0.82, 1.1, 0.9, 1.04, 0.84, 1, 0.92].map((s, i, all) => [Math.cos(i * TAU / all.length) * k.r * s, Math.sin(i * TAU / all.length) * k.r * s]);
        const outline = () => { g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); };
        const stone = g.createRadialGradient(-k.r * 0.3, k.r * 0.4, k.r * 0.1, 0, 0, k.r * 1.2);
        stone.addColorStop(0, '#a9bcc8'); stone.addColorStop(1, '#3f5666');
        outline(); g.fillStyle = stone; g.fill(); line(g, '#0a1c2c', 9);
        for (const [dx, dy, rr] of [[0.35, 0.2, 0.17], [-0.3, -0.35, 0.22], [-0.45, 0.25, 0.1], [0.25, -0.45, 0.12]]) blob(g, dx * k.r, dy * k.r, rr * k.r, rr * k.r * 0.8, 'rgba(20,40,54,0.45)');
        g.beginPath(); g.moveTo(-k.r * 0.6, -k.r * 0.05); g.lineTo(-k.r * 0.1, k.r * 0.05); g.lineTo(k.r * 0.05, -k.r * 0.2); g.lineTo(k.r * 0.45, -k.r * 0.18); line(g, '#1f3442', 6);
      }
      g.restore();
    }
  }, 50));

  scene.add(new Node(g => { // insects: dragonflies, two pairs of glassy veined wings and a long ringed tail
    for (const b of bugs) {
      g.save();
      g.translate(b.x, b.y);
      g.scale(Math.sign(b.v) || 1, 1);
      g.rotate(Math.sin(G.t * 3 + b.phase + 1.6) * 0.12);
      const flap = Math.sin(G.t * 34 + b.phase);
      const wing = (x, lean, len, alpha) => {
        g.save(); g.translate(x, 6); g.rotate(lean); g.scale(1, 0.35 + 0.65 * Math.abs(flap));
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-13, len * 0.6, -3, len); g.quadraticCurveTo(10, len * 0.85, 4, 0); g.closePath();
        g.fillStyle = `rgba(225,245,255,${alpha})`; g.fill(); line(g, 'rgba(70,100,120,0.8)', 1.6);
        g.beginPath(); g.moveTo(1, 3); g.quadraticCurveTo(-4, len * 0.55, -2, len * 0.92); line(g, 'rgba(70,100,120,0.6)', 1);
        g.restore();
      };
      wing(10, 0.15, 38, 0.4); wing(-2, 0.62, 34, 0.35); // the far pair
      for (let i = 0; i < 7; i++) { blob(g, -10 - i * 7, -i * 0.7 - Math.sin(i * 0.5) * 2, 5.5, 4.6 - i * 0.35, i % 2 ? '#1f5f74' : '#2f9fb0'); line(g, '#0d2630', 1.5); }
      blob(g, 1, 1, 12, 8, '#3a6a44'); line(g, '#0d2630', 2);
      for (const x of [-4, 2, 8]) { g.beginPath(); g.moveTo(x, -5); g.quadraticCurveTo(x + 6, -14, x + 2, -20); line(g, '#14252c', 1.8); }
      blob(g, 15, 3, 7.5, 7, '#2c4a38'); line(g, '#0d2630', 2);
      blob(g, 18, 6, 5, 5, '#c8552e'); blob(g, 19.5, 8, 1.6, 1.6, '#fff');
      wing(8, -0.2, 41, 0.6); wing(-4, 0.35, 37, 0.55); // the near pair
      g.restore();
    }
  }, 52));

  scene.add(new Node(g => { // the seabird: a gull, long crooked wings tipped black
    const b = bird;
    if (!b) return;
    if (b.mode === 'warn' && G.t * 8 % 1 < 0.7) {
      blob(g, b.x, b.y + 130, 34, 34, '#ff3b3b'); line(g, '#ffffff', 6);
      g.fillStyle = '#fff'; g.fillRect(b.x - 5, b.y + 124, 10, 28); g.fillRect(b.x - 5, b.y + 108, 10, 10);
    }
    g.save();
    g.translate(b.x, b.y);
    g.scale(Math.sign(b.vx) || 1, 1);
    const dive = b.mode === 'dive';
    if (dive) g.rotate(Math.atan2(b.vy, Math.abs(b.vx)));
    const flap = Math.sin(G.t * 8);
    // A wing from its shoulder: elbow and tip move with the beat; folded back to stoop.
    const wing = (far) => {
      const ex = dive ? -14 : -4, ey = dive ? 36 : 52 * flap + 10, tx = dive ? -112 : -62, ty = dive ? 40 : 100 * flap + 4;
      g.save(); g.translate(far ? 14 : -2, far ? 9 : 6);
      const path = () => {
        g.beginPath(); g.moveTo(24, 2);
        g.quadraticCurveTo(ex + 34, ey * 0.8, ex + 6, ey);
        g.quadraticCurveTo(tx + 26, ty + 6, tx, ty);
        g.quadraticCurveTo(tx + 24, ty - 16, ex - 16, ey - 19);
        g.quadraticCurveTo(ex - 36, ey * 0.45 - 16, -34, -4);
        g.closePath();
      };
      path(); g.fillStyle = far ? '#8d9aa6' : '#aab6c0'; g.fill();
      g.save(); path(); g.clip();
      blob(g, tx, ty, 34, 34, '#22272e'); blob(g, tx + 6, ty - 2, 5, 4, '#fff'); // black tip with a white spot
      for (let i = 1; i <= 5; i++) { g.beginPath(); g.moveTo(-34 + (ex + 22) * i / 5, (ey - 18) * i / 5); g.lineTo(-10 + (ex + 14) * i / 5, ey * i / 5); line(g, 'rgba(40,55,70,0.35)', 2); }
      g.restore();
      path(); line(g, '#2c3844', 3);
      g.restore();
    };
    wing(true);
    g.beginPath(); g.moveTo(-40, 8); g.quadraticCurveTo(-70, 12, -94, 8); g.lineTo(-90, -12); g.quadraticCurveTo(-64, -12, -40, -10); g.closePath(); g.fillStyle = '#f4f6f8'; g.fill(); line(g, '#2c3844', 3); // fan of a tail
    for (const x of [-20, -8]) { g.beginPath(); g.moveTo(x, -18); g.lineTo(x - 26, -30); line(g, '#e79a7a', 5); } // tucked legs
    const body = () => { g.beginPath(); g.moveTo(-50, 6); g.bezierCurveTo(-20, 28, 18, 24, 40, 30); g.bezierCurveTo(56, 40, 76, 34, 76, 20); g.bezierCurveTo(74, 8, 56, 8, 46, -2); g.bezierCurveTo(24, -30, -24, -24, -50, -8); g.closePath(); };
    const feathers = g.createLinearGradient(0, -24, 0, 34);
    feathers.addColorStop(0, '#c9d3dc'); feathers.addColorStop(0.45, '#ffffff'); feathers.addColorStop(1, '#eef2f5');
    body(); g.fillStyle = feathers; g.fill(); line(g, '#2c3844', 3);
    g.beginPath(); g.moveTo(73, 27); g.quadraticCurveTo(96, 26, 104, 18); g.quadraticCurveTo(108, 13, 103, 9); g.quadraticCurveTo(101, 15, 92, 15); g.lineTo(75, 15); g.closePath(); g.fillStyle = '#f2b51d'; g.fill(); line(g, '#5a3c08', 2.5); // hooked bill
    g.beginPath(); g.moveTo(75, 20); g.lineTo(100, 17); line(g, '#8a5a08', 2);
    blob(g, 90, 16.5, 3, 2.4, '#d8362a');
    blob(g, 64, 25, 5.5, 5.5, '#f2c94c'); blob(g, 65, 25, 3, 3, '#11151c'); blob(g, 66, 26.5, 1.1, 1.1, '#fff');
    g.beginPath(); g.moveTo(55, 31); g.quadraticCurveTo(64, 33, 73, 29); line(g, '#5a6a78', 2);
    wing(false);
    g.restore();
  }, 58));

  scene.add(new Node(g => { // the suck-in's swirl, and the sparkle round a grow fish
    for (const f of G.fish) {
      if (!f.shine) continue;
      const r = f.len * 0.75 + Math.sin(G.t * 6) * 6;
      g.beginPath(); g.arc(f.x, f.y, r, 0, TAU); g.setLineDash([22, 18]); g.lineDashOffset = -G.t * 60; line(g, '#ffe066', 7); g.setLineDash([]);
    }
    if (sucking <= 0) return;
    const mx = P.x + P.face * P.len * 0.4, range = suckRange();
    g.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const u = 1 - (G.t * 2.4 + i / 9) % 1, a = (i % 3 - 1) * 0.42 + Math.sin(i * 2.7) * 0.12;
      const x = mx + P.face * Math.cos(a) * range * u, y = P.y + Math.sin(a) * range * u, len = 70 * u + 20;
      g.globalAlpha = 0.85 * Math.min(1, (1 - u) * 4, u * 6);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + P.face * Math.cos(a) * len, y + Math.sin(a) * len); line(g, '#eafcff', 8);
    }
    g.globalAlpha = 1;
  }, 46));

  scene.add(new Node(g => { // the race's rings
    if (G.bonus?.kind !== 'race') return;
    gates.forEach((gate, i) => {
      if (i < G.bonus.next) return;
      const now = i === G.bonus.next, r = X.race.r * (now ? 1 + Math.sin(G.t * 7) * 0.05 : 1);
      g.globalAlpha = now ? 1 : 0.45;
      g.beginPath(); g.ellipse(gate.x, gate.y, r * 0.55, r, 0, 0, TAU); line(g, '#0a1c2c', 34); line(g, now ? '#ffd23b' : '#e8fbff', 22);
      g.globalAlpha = 1;
    });
  }, 24));

  scene.add(new Node(g => { // dizzy: stars circling your head
    if (!(P.confused > 0) || !P.alive) return;
    for (let i = 0; i < 4; i++) {
      const a = G.t * 5 + i * TAU / 4, x = P.x + P.face * P.len * 0.15 + Math.cos(a) * P.len * 0.42, y = P.y + P.len * 0.42 + Math.sin(a) * P.len * 0.12, s = P.len * 0.09;
      g.beginPath();
      for (let k = 0; k < 10; k++) { const q = k * TAU / 10 + Math.PI / 2, d = k % 2 ? s * 0.45 : s; g[k ? 'lineTo' : 'moveTo'](x + Math.cos(q) * d, y + Math.sin(q) * d); }
      g.closePath(); g.fillStyle = i % 2 ? '#b9ff4a' : '#e0a0ff'; g.fill(); line(g, '#2a0a3a', 3);
    }
  }, 62));

  // Round gradients, painted once and stretched to size.
  const pictures = new Map();
  function picture(key, inner, stops) {
    if (pictures.has(key)) return pictures.get(key);
    const c = canvas(128, 128), g = c.getContext('2d'), grad = g.createRadialGradient(64, 64, inner, 64, 64, 64);
    for (const [at, color] of stops) grad.addColorStop(at, color);
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    pictures.set(key, c);
    return c;
  }

  // Over everything, on the dark level: black, except round your glow, and whatever makes its own light.
  function drawDark(g, v) {
    if (!on.dark || !solo()) return;
    const boss = G.phase === 'apex' || G.phase === 'apexdown'; // you can't fight what you can't see: the Moray's lair stays dim
    const strength = G.stage ? Math.min(boss ? 0.45 : G.zone.theme?.glow ? 0.74 : 0.84, Math.max(0, (api.depth(v.y) - 0.74) / 0.16)) : 1;
    if (!strength) return;
    g.save();
    g.globalAlpha = strength;
    const sx = x => v.w / 2 + (x - v.x) * v.px, sy = y => v.h / 2 - (y - v.y) * v.px;
    // The dark is one small picture with a clear middle, stretched round you, and flat black outside it (cheap on phones).
    const r = Math.ceil(((P.glow ?? X.dark.base) + P.len * 0.5) * v.px), x = Math.round(sx(P.x)), y = Math.round(sy(P.y));
    g.fillStyle = 'rgb(1,4,10)';
    // Whole pixels, edge to edge: any overlap is painted twice and shows as a line while the dark is see-through.
    g.fillRect(0, 0, v.w, Math.max(0, y - r));
    g.fillRect(0, y + r, v.w, Math.max(0, v.h - y - r));
    g.fillRect(0, y - r, Math.max(0, x - r), r * 2);
    g.fillRect(x + r, y - r, Math.max(0, v.w - x - r), r * 2);
    g.drawImage(picture('dark', 0, [[0.3, 'rgba(1,4,10,0)'], [0.65, 'rgba(1,4,10,0.55)'], [1, 'rgba(1,4,10,1)']]), x - r, y - r, r * 2, r * 2);
    const light = (wx, wy, rad, color) => {
      const X_ = sx(wx), Y = sy(wy), s = rad * v.px;
      if (X_ < -s || X_ > v.w + s || Y < -s || Y > v.h + s) return;
      g.drawImage(picture(color, 0, [[0, css(color, 1)], [0.3, css(color, 0.45)], [1, css(color, 0)]]), X_ - s, Y - s, s * 2, s * 2);
    };
    g.save();
    g.globalCompositeOperation = 'lighter';
    light(P.x, P.y, P.len * 1.1, 0x123a44);
    for (const p of plankton) light(p.x, p.y, 30 + Math.sin(G.t * 4 + p.phase) * 7, 0x7dffd8);
    for (const m of mines) if (m.live && G.t * 2 % 1 < 0.5) light(m.x, m.y, 46, 0xff3b2a);
    for (const f of G.fish) if (canEat(f, P) && f.s.behavior !== 'jelly') light(f.x + f.face * f.len * 0.32, f.y + f.len * 0.07, f.len * 0.09 + 12, 0xff3030); // a hunter's eye
    for (const f of G.fish) if (f.s.behavior === 'jelly') light(f.x, f.y, f.len * 0.6, 0x6a4aa0);
    if (G.zone.theme?.glow) for (const f of G.fish) if (f.s.behavior !== 'jelly') light(f.x, f.y, f.len * 0.55, 0x1c4a66); // the trench's fish carry lamps
    for (const q of G.pickups) light(q.x, q.y, 80, 0x3a90b0);
    if (G.shard) light(G.shard.x, G.shard.y, 90, 0x3fc8ff);
    for (const f of G.fish) if (f.shine) light(f.x, f.y, f.len, 0x907020);
    g.restore();
    g.restore();
  }

  return {
    level, update, suck, drawDark,
    canLeap: () => !!on.leap && solo(),
    makesBad: () => !!on.bad && solo() && !G.bonus,
    gate: () => (G.bonus?.kind === 'race' && !G.bonus.over ? gates[G.bonus.next] : null),
    get on() { return on; },
    get sucking() { return sucking > 0; },
    get list() { return { mines, currents, rocks, plankton, bugs, bird, gates }; },
    set bird(b) { bird = b; },
  };
}
