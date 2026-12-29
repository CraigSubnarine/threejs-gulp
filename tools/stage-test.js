// Headless checks for the continuous reef (js/stage.js). Run: node tools/stage-test.js
const { chromium } = require('playwright');
const { serve } = require('./server');
const S = require('path').resolve(__dirname, '..', 'playtest-output');
require('fs').mkdirSync(S, { recursive: true });
let failed = 0;
const check = (name, ok, detail) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}  ${JSON.stringify(detail)}`); if (!ok) failed++; };
(async () => {
  const srv = await serve(require('path').resolve(__dirname, '..')), b = await chromium.launch();
  const page = await (await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.stack));
  page.on('console', m => { if (m.type() === 'log') console.log('page', m.text()); });
  await page.goto(srv.url + '/index.html'); await page.waitForFunction(() => !!window.game);
  await page.evaluate(() => { game.manual = true; window.step = n => { for (let i = 0; i < n; i++) if (['playing','over','menu'].includes(app.state)) game.update(1/60); game.render(); }; });
  const shot = n => page.screenshot({ path: `${S}/s-${n}.png` });
  const ev = f => page.evaluate(f);
  const get = f => ev(f);
  await page.tap('#main [data-action=play]');
  await ev(() => { game.G.player.safe = 1e6; step(150); }); await shot('start');
  { const r = await get(() => { const P = game.G.player; const low = game.G.fish.map(f => f.tier); return { stage: game.G.stage, y: Math.round(P.y), depth: +game.stage.depthAt(P.y).toFixed(2), world: WORLD.y, tiers: low.sort((a, b) => a - b).join(''), deep: game.stage.deep }; }); check('starts shallow among small fish', r.stage && r.depth < 0.1 && !r.deep, r); }
  const go = async d => { await ev(`(() => { const P = game.G.player; P.safe = 1e6; const y = game.stage.yAt(${d}); for (let i = 0; i < 90; i++) { Object.assign(P, { x: 1500, y, vx: 0, vy: 0 }); game.cam.x = 1500; game.cam.y = y; game.update(1/60); } game.render(); })()`); };
  await go(0.3); await shot('edge');
  await go(0.5); await shot('deep');
  { const r = await get(() => ({ deep: game.stage.deep, hunters: game.G.fish.filter(f => f.s.behavior === 'hunter' && f.tier > 1).length, chasing: game.G.fish.filter(f => f.chase > 0).length, warn: !document.getElementById('danger').hidden })); check('too deep: warning and chasing hunters', r.deep && r.chasing > 0 && r.warn, r); }
  { const r = await get(() => { const P = game.G.player; P.safe = 0; let i = 0; for (; i < 1200 && P.alive; i++) game.update(1/60); game.render(); return { alive: P.alive, secs: +(i / 60).toFixed(1) }; }); check('a small fish that stays deep gets eaten', !r.alive, r); }
  await ev(() => step(150)); { const r = await get(() => [app.state, document.getElementById('overWho').textContent]); check('the run ends with your size', r[0] === 'over' && r[1].includes('size 1 of 12'), r); }
  await page.tap('#over [data-action=play]');
  // grow by eating through feed()
  { const r = await get(() => { const P = game.G.player; P.safe = 1e6; const out = []; for (let i = 0; i < 200 && P.tier < 3; i++) { game.feed(3); } out.push(P.tier, game.G.points); for (let i = 0; i < 200 && app.state === 'playing'; i++) game.update(1/60); out.push(app.state, document.getElementById('treeTitle').textContent); return out; }); check('growing gives a skill point and opens the tree', r[0] === 3 && r[1] === 1 && r[2] === 'tree', r); }
  await shot('tree');
  await page.tap('#treeNext');
  { const r = await get(() => { step(10); return [app.state, game.G.phase, game.G.level, game.G.player.tier]; }); check('keep swimming returns to the same sea', r[0] === 'playing' && r[1] === 'swim' && r[3] === 3, r); }
  // shards: five, deeper and deeper; the depth gauge marks them
  { const r = await get(() => ({ depths: game.G.stageShards.map(s => +game.stage.depthAt(s.y).toFixed(2)), marks: (game.update(1/60), document.querySelectorAll('#depthShards u').length), inRock: game.G.stageShards.filter(s => s.i < 4 && game.G.circles.some(c => Math.hypot(c.x - s.x, c.y - s.y) < c.r)).length })); check('five shards are hidden, each deeper', r.depths.length === 5 && r.marks === 5 && r.inRock === 0 && r.depths.every((d, i) => !i || d > r.depths[i - 1]), r); }
  // every shard can be reached by the biggest fish (the orca, at full size): flood the sea from the surface, round the rocks
  { const r = await get(() => {
      const R = STAGE.len * STAGE.grow ** STAGE.sizes * SHAPE_R.orca, stuck = [];
      for (let seed = 1; seed <= 25; seed++) {
        game.startRun(seed);
        const G = game.G, step = 24, free = (x, y) => Math.abs(x) < WORLD.x - 40 && y > -WORLD.y + R * 0.8 && y < WORLD.y && !G.circles.some(c => Math.hypot(c.x - x, c.y - y) < c.r + R);
        for (const s of G.stageShards) { // from the shard outwards, until it gets well clear of everything round it
          const reach = R + 45, todo = [], seen = new Set();
          const add = (i, j) => { const k = i + ',' + j; if (!seen.has(k) && free(s.x + i * step, s.y + j * step)) { seen.add(k); todo.push([i, j]); } };
          for (let i = -10; i <= 10; i++) for (let j = -10; j <= 10; j++) if (Math.hypot(i * step, j * step) < reach) add(i, j);
          let out = false; // "clear" = 900 away, in any direction
          while (todo.length && !out) { const [i, j] = todo.pop(); out = Math.hypot(i, j) * step > 900; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) add(i + a, j + b); }
          if (!out) stuck.push({ seed, shard: s.i });
        }
      }
      game.startRun(7); game.G.player.safe = 1e6; step(2);
      return { stuck: stuck.slice(0, 5), count: stuck.length };
    }); check('a full-size fish can reach every shard (25 seas)', r.count === 0, r); }
  { const r = await get(() => { const P = game.G.player; P.safe = 1e6; while (P.tier < STAGE.sizes) game.feed(5); game.G.points = 0; app.state = 'playing'; const s = game.G.stageShards.find(s => s.i === 4); Object.assign(P, { x: s.x, y: s.y + 700, vx: 0, vy: 0 });
      let i = 0; for (; i < 900 && !game.G.shards.has(4); i++) { app.state = 'playing'; P.safe = 1e6; game.G.points = 0; const dx = s.x - P.x, dy = s.y - P.y, d = Math.hypot(dx, dy); P.vx = dx / d * 300; P.vy = dy / d * 300; game.update(1 / 60); }
      const out = { phase: game.G.phase, took: game.G.shards.has(4), frames: i }; game.startRun(7); game.G.player.safe = 1e6; step(2); return out; }); check('a full-size fish swims down into the wreck and takes its shard, Moray awake', r.phase === 'apex' && r.took, r); }
  const take = () => ev(() => { const P = game.G.player, sh = game.G.stageShards[0]; P.safe = 1e6; Object.assign(P, { x: sh.x, y: sh.y, vx: 0, vy: 0 }); game.update(1/60); return [game.G.shards.size, game.G.stageShards.length]; });
  { const r = await take(); check('touching a shard takes it', r[0] === 1 && r[1] === 4, r); }
  // bonus rounds at sizes 5 and 9, and back to the same place afterwards
  for (const [size, kind] of [[5, 'feast'], [9, 'race']]) {
    await ev(`(() => { const P = game.G.player; P.safe = 1e6; while (P.tier < ${size}) game.feed(5); Object.assign(P, { x: 900, y: game.stage.yAt(0.3), vx: 0, vy: 0 }); for (let i = 0; i < 200 && app.state === 'playing'; i++) { P.x = 900; game.update(1/60); } })()`);
    const label = await get(() => document.getElementById('treeNext').textContent);
    await page.tap('#treeNext');
    const inside = await get(() => { for (let i = 0; i < 90; i++) game.update(1/60); game.render(); return { kind: game.G.bonus?.kind, stage: game.G.stage, world: WORLD.y }; });
    await shot(kind);
    const back = await get(() => { for (let i = 0; i < 8000 && (game.G.bonus || game.G.phase !== 'swim'); i++) game.update(1/60); const P = game.G.player; return { stage: game.G.stage, world: WORLD.y, size: P.tier, x: Math.round(P.x), shards: game.G.shards.size, left: game.G.stageShards.length }; });
    check(`${kind} bonus at size ${size}, then back where you were`, label === 'Bonus round!' && inside.kind === kind && !inside.stage && back.stage && back.world === 4200 && back.size === size && Math.abs(back.x - 900) < 300 && back.shards === 1 && back.left === 4, { label, inside, back });
  }
  await go(0.45); await shot('mid');
  await ev(() => { const P = game.G.player; while (P.tier < 10) { game.feed(5); } game.G.treeT = 0; step(200); });
  await go(0.93); await shot('bottom');
  { const r = await get(() => { const P = game.G.player; P.safe = 1e6; while (P.tier < 12) game.feed(10); const A = game.G.apex; return { phase: game.G.phase, tier: P.tier, mode: A?.mode }; }); check('full size wakes the Moray', r.phase === 'apex' && r.tier === 12, r); }
  await ev(() => { const P = game.G.player, L = game.G.lair; for (let i = 0; i < 300; i++) { P.safe = 1e6; Object.assign(P, { x: L.x + 500, y: L.y + 500, vx: 0, vy: 0 }); game.cam.x = L.x + 200; game.cam.y = L.y + 300; game.update(1/60); if (i > 100 && game.G.apex.mode === 'exposed') break; } game.render(); });
  await shot('moray');
  { const r = await get(() => { const A = game.G.apex; const P = game.G.player; for (let k = 0; k < 40 && game.G.apex && game.G.apex.mode !== 'dying'; k++) { P.safe = 1e6; A.mode = 'exposed'; A.t = 1; A.inv = 0; A.x = P.x; A.y = P.y; A.hx = 1; A.hy = 0; P.x = A.x - A.len * 0.4; game.update(1/60); for (let i = 0; i < 20; i++) game.update(1/60); } for (let i = 0; i < 400 && game.G.phase !== 'swim'; i++) game.update(1/60); return { state: app.state, phase: game.G.phase, portal: !!game.G.portal, banner: document.getElementById('banner').textContent }; }); check('beating the Moray without all shards sends you to find them', r.state === 'playing' && r.phase === 'swim' && !r.portal && r.banner.includes('4 more shards'), r); }
  for (let i = 0; i < 4; i++) await take();
  { const r = await get(() => ({ shards: game.G.shards.size, phase: game.G.phase, portal: !!game.G.portal })); check('the last shard opens the portal', r.shards === 5 && r.phase === 'portal' && r.portal, r); }
  await ev(() => { const P = game.G.player, pt = game.G.portal; Object.assign(P, { x: pt.x, y: pt.y, vx: 0, vy: 0 }); game.update(1/60); });
  { const r = await get(() => app.state); check('swimming in asks which skills to keep', r === 'keep', r); }
  await page.tap('#keep [data-action=dive]');
  { const r = await get(() => { for (let i = 0; i < 400 && game.G.phase !== 'swim'; i++) game.update(1/60); game.update(1/60); game.render(); return { zone: game.G.zone.name, stage: game.G.stage, level: game.G.level, world: WORLD.y, size: game.G.player.tier, shards: game.G.shards.size, left: game.G.stageShards.length, gauge: !document.getElementById('depth').hidden, kelp: game.G.scenery.kelp }; }); check('the portal leads to the Kelp Forest, one deep stage with kelp and five shards', r.stage && r.zone === 'Kelp Forest' && r.level === 6 && r.world === 4200 && r.size === 1 && r.shards === 0 && r.left === 5 && r.gauge && r.kelp > 0, r); }
  await shot('kelp');
  { const r = await get(() => { const G = game.G, seen = new Set(); for (let d = 0; d < 1; d += 0.02) { G.player.y = WORLD.y - d * 2 * WORLD.y; for (let i = 0; i < 60; i++) { const n = game.stage.next(false, G.spawner.rand); seen.add(n.species.key); } game.cam.y = G.player.y; game.update(1/60); } return { seen: [...seen] }; }); check('the forest spawns its own new fish and jellyfish', r.seen.length >= 20 && r.seen.includes('moonjelly') && r.seen.includes('seahorse') && !r.seen.includes('anchovy') && !r.seen.includes('minnow'), r); }
  // the forest's own rocks and wreck: the same reachability test
  { const r = await get(() => {
      const R = STAGE.len * STAGE.grow ** STAGE.sizes * SHAPE_R.orca, stuck = [];
      for (let seed = 1; seed <= 12; seed++) {
        game.startRun(seed);
        const G = game.G, step = 24; G.phase = 'keep'; game.enterWorld([]); for (let i = 0; i < 400 && G.phase !== 'swim'; i++) game.update(1 / 60);
        const free = (x, y) => Math.abs(x) < WORLD.x - 40 && y > -WORLD.y + R * 0.8 && y < WORLD.y && !G.circles.some(c => Math.hypot(c.x - x, c.y - y) < c.r + R);
        if (G.zone.key !== 'kelp' || G.stageShards.length !== 5) stuck.push({ seed, zone: G.zone.key });
        for (const s of G.stageShards) {
          const todo = [], seen = new Set();
          const add = (i, j) => { const k = i + ',' + j; if (!seen.has(k) && free(s.x + i * step, s.y + j * step)) { seen.add(k); todo.push([i, j]); } };
          for (let i = -10; i <= 10; i++) for (let j = -10; j <= 10; j++) if (Math.hypot(i * step, j * step) < R + 45) add(i, j);
          let out = false;
          while (todo.length && !out) { const [i, j] = todo.pop(); out = Math.hypot(i, j) * step > 900; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) add(i + a, j + b); }
          if (!out) stuck.push({ seed, shard: s.i });
        }
      }
      return { stuck: stuck.slice(0, 5), count: stuck.length };
    }); check('every forest shard can be reached too (12 seas)', r.count === 0, r); }
  { const r = await get(() => { const P = game.G.player; P.safe = 1e6; while (game.G.player.tier < 12) { game.G.phase = 'swim'; game.feed(10); } game.G.bonusNext = null; app.state = 'playing'; for (let i = 0; i < 200; i++) { P.safe = 1e6; game.update(1/60); } return { size: P.tier, phase: game.G.phase, apex: game.G.apex?.a.name, len: game.G.apex?.len, me: P.len, zone: game.G.zone.key }; }); check('at full size the Great White comes, bigger than you', r.size === 12 && r.zone === 'kelp' && r.phase === 'apex' && r.apex === 'The Great White' && r.len > r.me * 1.5, r); await shot('greatwhite'); }
  { const r = await get(() => { game.G.phase = 'keep'; game.enterWorld([]); for (let i = 0; i < 400 && game.G.phase !== 'swim'; i++) game.update(1/60); return { zone: game.G.zone.name, stage: game.G.stage, level: game.G.level, world: WORLD.y, shards: game.G.stageShards.length, boss: !document.getElementById('boss').hidden }; }); check('the next portal comes back to a fresh reef stage', r.stage && r.zone === 'Sunny Reef' && r.world === 4200 && r.shards === 5, r); }
  // menu, trials and the sea's size go back to normal
  { const r = await get(() => { toMenu(); const a = [WORLD.y, game.G.stage]; game.startRun(1, 'shark', 'hazards'); return [...a, WORLD.y, game.G.stage, document.getElementById('depth').hidden]; }); check('menu and try-outs use the usual sea', r[0] === 1400 && !r[1] && r[2] === 1400 && !r[3], r); }
  check('no page errors', !errors.length, errors);
  process.exitCode = failed ? 1 : 0;
  await b.close(); srv.close();
})();
