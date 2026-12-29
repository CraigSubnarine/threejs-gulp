// Plays through the milestones of every sea after the reef (stage-test.js does the reef and its Moray): its own fish at every depth, all five shards within reach, its boss (every
// attack, then beaten by biting its tail), and the portal on to the next sea. Run: node tools/worlds-test.js
const { chromium } = require('playwright');
const { serve } = require('./server');
const out = require('path').resolve(__dirname, '..', 'playtest-output');
require('fs').mkdirSync(out, { recursive: true });
let failed = 0;
const check = (name, ok, detail) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}  ${JSON.stringify(detail)}`); if (!ok) failed++; };
async function sea(b, url, world) {
  const page = await (await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true })).newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.stack));
  await page.goto(url + '/index.html');
  await page.waitForFunction(() => !!window.game);
  const start = await page.evaluate(world => {
    game.manual = true;
    window.run = n => { for (let i = 0; i < n; i++) { app.state = 'playing'; game.G.points = 0; game.G.bonusNext = null; game.G.player.safe = 1e6; game.update(1 / 60); } game.render(); };
    window.dive = w => { game.startRun(1); if (w) { game.G.world = w - 1; game.G.phase = 'keep'; game.enterWorld([]); } for (let i = 0; i < 400 && game.G.phase !== 'swim'; i++) run(1); };
    dive(world);
    const G = game.G;
    return { zone: G.zone.name, want: ZONES[world].name, stage: G.stage, size: G.player.tier, shards: G.stageShards.length };
  }, world);
  const name = start.want;
  check(`${name}: opens as world ${world + 1}, one deep sea with five shards`, start.zone === name && start.stage && start.size === 1 && start.shards === 5, start);
  await page.screenshot({ path: `${out}/world${world + 1}-top.png` });

  const fish = await page.evaluate(() => {
    const G = game.G, seen = new Set(), off = [];
    for (let d = 0; d < 1; d += 0.02) {
      G.player.y = game.stage.yAt(d); game.cam.y = G.player.y; run(1);
      for (let i = 0; i < 60; i++) seen.add(game.stage.next(false, G.spawner.rand).species.key);
      if (G.player.tier !== 1) G.player.tier = 1;
    }
    for (const k of seen) if (!G.zone.fish.some(f => f.key === k)) off.push(k);
    return { seen: seen.size, of: G.zone.fish.length, off };
  });
  check(`${name}: nearly all of its own fish turn up, and nobody else's`, fish.seen >= fish.of - 3 && !fish.off.length, fish);

  const reach = await page.evaluate(world => {
    const R = STAGE.len * STAGE.grow ** STAGE.sizes * SHAPE_R.orca, stuck = [], step = 24;
    for (let seed = 1; seed <= 4; seed++) {
      game.startRun(seed);
      const G = game.G;
      if (world) { G.world = world - 1; G.phase = 'keep'; game.enterWorld([]); for (let i = 0; i < 400 && G.phase !== 'swim'; i++) run(1); }
      const free = (x, y) => Math.abs(x) < WORLD.x - 40 && y > -WORLD.y + R * 0.8 && y < WORLD.y && !G.circles.some(c => Math.hypot(c.x - x, c.y - y) < c.r + R);
      for (const s of G.stageShards) {
        const todo = [], seen = new Set(), add = (i, j) => { const k = i + ',' + j; if (!seen.has(k) && free(s.x + i * step, s.y + j * step)) { seen.add(k); todo.push([i, j]); } };
        for (let i = -10; i <= 10; i++) for (let j = -10; j <= 10; j++) if (Math.hypot(i * step, j * step) < R + 45) add(i, j);
        let ok = false;
        while (todo.length && !ok) { const [i, j] = todo.pop(); ok = Math.hypot(i, j) * step > 900; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) add(i + a, j + b); }
        if (!ok) stuck.push({ seed, shard: s.i });
      }
    }
    return stuck;
  }, world);
  check(`${name}: the biggest fish can reach every shard (4 seas)`, !reach.length, reach);

  const boss = await page.evaluate(() => {
    const G = game.G, P = G.player;
    Object.assign(P, { x: 0, y: game.stage.yAt(0.5) }); game.cam.x = 0; game.cam.y = P.y;
    for (let i = 0; i < 500 && P.tier < 12; i++) { G.phase = 'swim'; game.feed(10); }
    run(60);
    const A = G.apex, modes = new Set();
    for (let i = 0; i < 60 * 60 && modes.size < 4; i++) { run(1); if (G.apex) modes.add(G.apex.mode); P.stun = 0; }
    return { phase: G.phase, boss: A?.a.name, want: G.zone.apex.name, bigger: A && +(A.len / P.len).toFixed(1), modes: [...modes] };
  });
  check(`${name}: at full size ${boss.want} wakes, much bigger than you, and attacks`, boss.phase === 'apex' && boss.boss === boss.want && boss.bigger > 1.5 && boss.modes.length >= 3, boss);
  await page.screenshot({ path: `${out}/world${world + 1}-boss.png` });

  const beaten = await page.evaluate(() => {
    const G = game.G, P = G.player, A = G.apex, rage = new Set([A.stage]);
    let bites = 0;
    for (; bites < 80 && G.phase === 'apex'; bites++) {
      Object.assign(A, { mode: 'recover', t: 1, inv: 0, x: 0, y: game.stage.yAt(0.5), vx: 0, vy: 0, face: 1 });
      Object.assign(P, { x: A.x - A.len * 0.45, y: A.y, vx: 0, vy: 0 });
      run(1); rage.add(A.stage); run(20);
    }
    for (let i = 0; i < 600 && G.phase !== 'swim' && G.phase !== 'portal'; i++) run(1);
    return { bites, phases: rage.size, want: A.a.phases.length, phase: G.phase, banner: document.getElementById('banner').textContent };
  });
  check(`${name}: tail bites wear it down through every phase; then the shards are still to find`, beaten.phase === 'swim' && beaten.phases === beaten.want && /IS YOURS/.test(beaten.banner), beaten);

  const portal = await page.evaluate(() => {
    const G = game.G, P = G.player;
    for (let n = 0; n < 8 && G.stageShards.length; n++) { const s = G.stageShards[0]; Object.assign(P, { x: s.x, y: s.y, vx: 0, vy: 0 }); game.cam.x = s.x; game.cam.y = s.y; run(2); }
    const open = G.phase === 'portal' && !!G.portal;
    if (!open) return { open, phase: G.phase, shards: G.shards.size };
    Object.assign(P, { x: G.portal.x, y: G.portal.y, vx: 0, vy: 0 });
    game.update(1 / 60);
    const asks = app.state;
    game.enterWorld([]);
    for (let i = 0; i < 400 && G.phase !== 'swim'; i++) run(1);
    return { open, asks, next: G.zone.name, want: ZONES[G.world % ZONES.length].name, world: G.world, size: P.tier };
  });
  check(`${name}: five shards open the portal, and it leads to ${portal.want}`, portal.open && portal.asks === 'keep' && portal.next === portal.want && portal.world === world + 1 && portal.size === 1, portal);
  check(`${name}: no page errors`, !errors.length, errors);
}
(async () => {
  const srv = await serve(require('path').resolve(__dirname, '..')), b = await chromium.launch();
  const worlds = process.argv[2] ? [process.argv[2] - 1] : [1, 2, 3, 4];
  while (worlds.length) await Promise.all(worlds.splice(0, 2).map(w => sea(b, srv.url, w).catch(e => check(`world ${w + 1} ran`, false, e.message))));
  console.log(failed ? `${failed} FAILED` : 'all checks passed');
  process.exitCode = failed ? 1 : 0;
  await b.close(); srv.close();
})();
