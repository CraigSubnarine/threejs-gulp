// Gulp! a sea as one continuous stage (the Sunny Reef and the Kelp Forest): one deep sea, no level breaks. You start near the top among small fish
// and grow through STAGE.sizes sizes; bigger fish live further down. Go below the depth your size is ready for and a
// warning shows and hunters come for you. The numbers are STAGE in data.js. A fish's tier here is its rank on the
// size ladder, and your tier is your size, so "bigger eats smaller" works as it does everywhere else.
import { Node, css } from './gfx.js';

export function createStage(api) {
  const { G, P, scene, view, banner } = api;
  const S = STAGE;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const len = size => S.len * S.grow ** size;
  // Depth: 0 at the surface, 1 at the sea floor.
  const depthAt = y => clamp((WORLD.y - y) / (2 * WORLD.y), 0, 1);
  const yAt = depth => WORLD.y - depth * 2 * WORLD.y;
  const safeDepth = size => Math.min(1, S.safe.base + S.safe.per * (size - 1));
  const safeY = () => yAt(safeDepth(P.tier));
  const sizeFor = depth => clamp(Math.ceil((depth - S.safe.base - 0.001) / S.safe.per) + 1, 1, S.sizes); // the size a depth is safe at
  const need = size => S.need.base + S.need.per * (size - 1);
  const growth = rank => S.food[clamp(P.tier - rank, 0, S.food.length - 1)]; // fish about your size fill you most
  let deep = false, warnT = 0, shownSize = 0, shownShards = '';

  function reset() {
    deep = false;
    warnT = 0;
    shownSize = 0;
    shownShards = '';
  }

  // ---------- The sea's fish ----------
  const fishing = () => G.zone.fish.filter(f => f.behavior !== 'jelly');
  const cache = new Map();
  const species = f => {
    const key = `${G.zone.key}/${f.key}`;
    if (!cache.has(key)) cache.set(key, { ...f, tier: f.rank, puffTo: f.puffBy && f.rank + f.puffBy });
    return cache.get(key);
  };
  function pick(rand, rank) { // a species from around this rank
    const list = fishing(), w = f => f.weight * Math.exp(-((f.rank - rank) ** 2) / 1.3);
    let r = rand() * list.reduce((a, f) => a + w(f), 0);
    for (const f of list) if ((r -= w(f)) < 0) return species(f);
    return species(list[list.length - 1]);
  }
  // The next fish (or school): where it appears and what it is, by how deep that spot is.
  function next(inside, rand) {
    const v = view(), fromLeft = rand() < 0.5, dir = fromLeft ? 1 : -1;
    let y = clamp((v.y0 + v.y1) / 2 + (rand() * 2 - 1) * (v.y1 - v.y0) * 0.6, -WORLD.y + 80, WORLD.y - 80);
    let sp = pick(rand, clamp(depthAt(y) * S.topRank + rand() * 2 - 1.2, 0, S.topRank)), hunting = false;
    const roll = rand();
    if (deep && roll < S.deepHunters) { // where you shouldn't be: something bigger comes looking
      const big = fishing().filter(f => f.behavior === 'hunter' && f.rank > P.tier && f.rank <= P.tier + 4);
      if (big.length) {
        sp = species(big[Math.floor(rand() * big.length)]);
        hunting = true;
        y = clamp(P.y - 150 - rand() * 350, -WORLD.y + 80, WORLD.y - 80); // up from below
      }
    } else if (!deep && roll < S.foodShare) { // at a safe depth there's always something your size can grow on
      sp = pick(rand, Math.max(0, P.tier - 1 - rand()));
      if (sp.tier >= P.tier) sp = pick(rand, 0);
    } else if (!deep && sp.tier > P.tier && rand() < 0.5) sp = pick(rand, Math.max(0, P.tier - 2)); // and not too many mouths
    const x0 = inside ? v.x0 + rand() * (v.x1 - v.x0) : dir > 0 ? v.x0 - 80 - len(sp.tier) : v.x1 + 80 + len(sp.tier);
    const x = inside && Math.abs(x0 - P.x) < 320 ? P.x + Math.sign(x0 - P.x || 1) * 320 : x0;
    const stingers = G.zone.fish.filter(f => f.behavior === 'jelly');
    if (!hunting && stingers.length && rand() < S.jellies) { // jellyfish: the little ones up top, the big ones down deep
      const at = depthAt(y) * S.topRank;
      sp = species(stingers.reduce((a, b) => (Math.abs(b.rank - at) < Math.abs(a.rank - at) ? b : a)));
    }
    const count = sp.group ? sp.group[0] + Math.floor(rand() * (sp.group[1] - sp.group[0] + 1)) : 1;
    let variant = null;
    if (sp.behavior !== 'puff' && rand() < VARIANT_CHANCE * G.stats.variants) variant = ['golden', 'spiny', 'speedy'][Math.floor(rand() * 3)];
    return { species: sp, x: clamp(x, -WORLD.x - 600, WORLD.x + 600), y, dir, count: variant ? 1 : count, variant, hunting };
  }

  // ---------- Each frame ----------
  function update(dt) {
    if (!G.stage) { show(false); return; }
    show(G.mode === 'play' && app.state === 'playing');
    const live = G.phase === 'swim' && P.alive, limit = safeY();
    const was = deep;
    deep = live && P.y < limit - (deep ? 20 : S.margin) && P.tier < S.sizes;
    if (deep && !was) {
      banner('TOO DEEP!', `Hunters are on to you. Swim up, or grow to size ${sizeFor(depthAt(P.y))}`, 2400);
      beep(150, 500, 0.08, 'sawtooth', 0.6);
      buzz(200);
      warnT = 0;
    }
    if (deep && (warnT += dt) > 1.6) { warnT = 0; beep(150, 180, 0.05, 'sawtooth', 0.7); }
    hud();
  }

  // ---------- HUD: a depth gauge down the left side, and a red edge when you're too deep ----------
  const $ = id => document.getElementById(id);
  function show(on) {
    $('depth').hidden = !on;
    $('danger').hidden = !(on && deep);
  }
  function hud() {
    $('depthSafe').style.height = `${safeDepth(P.tier) * 100}%`;
    $('depthYou').style.top = `${depthAt(P.y) * 100}%`;
    $('depth').classList.toggle('deep', deep);
    const left = G.stageShards.map(s => s.i).join();
    if (shownShards !== `${left}.`) { // gold marks on the gauge: the depths that still hide a shard
      shownShards = `${left}.`;
      $('depthShards').replaceChildren(...G.stageShards.map(s => {
        const m = document.createElement('u');
        m.style.top = `${depthAt(s.y) * 100}%`;
        return m;
      }));
    }
    if (shownSize !== P.tier) {
      shownSize = P.tier;
      chain();
    }
  }
  // The food chain bar: what feeds you now, your own size, and what can eat you.
  function chain() {
    const s = P.tier, list = fishing();
    const chip = (cls, fish, label) => {
      const d = document.createElement('div');
      d.className = `chip ${cls}`;
      d.title = fish.map(f => f.name).join(', ');
      d.innerHTML = fish.map(f => `<img src="${api.icons[f.key]}" alt="">`).join('') + `<i>${label}</i>`; // game data only
      return d;
    };
    const some = (from, to, n) => list.filter(f => f.rank >= from && f.rank <= to).slice(-n);
    $('chain').replaceChildren(...[
      [chip('food', some(s - 2, s - 1, 3), 'eat'), some(s - 2, s - 1, 3)],
      [chip('same', some(s, s, 2), 'same'), some(s, s, 2)],
      [chip('danger', some(s + 1, s + 3, 3), 'run'), some(s + 1, s + 3, 3)],
    ].filter(([, f]) => f.length).map(([c]) => c));
  }

  // A shaft of gold light over each shard still hidden, so you can spot it from a way off.
  scene.add(new Node(g => {
    if (!G.stage || G.mode !== 'play') return;
    const v = view();
    for (const sh of G.stageShards) {
      if (sh.x < v.x0 - 100 || sh.x > v.x1 + 100 || sh.y > v.y1 + 100 || sh.y + 900 < v.y0) continue;
      const beam = g.createLinearGradient(0, sh.y - 40, 0, sh.y + 900), a = 0.34 + 0.1 * Math.sin(G.t * 3 + sh.i);
      beam.addColorStop(0, css(0xffe680, a));
      beam.addColorStop(1, css(0xffe680, 0));
      g.fillStyle = beam;
      g.beginPath();
      g.moveTo(sh.x - 30, sh.y - 40); g.lineTo(sh.x - 95, sh.y + 900); g.lineTo(sh.x + 95, sh.y + 900); g.lineTo(sh.x + 30, sh.y - 40);
      g.fill();
    }
  }, 6));

  // In the sea: a dashed line where your safe water ends.
  scene.add(new Node(g => {
    if (!G.stage || G.mode !== 'play' || P.tier >= S.sizes) return;
    const y = safeY(), v = view();
    if (y < v.y0 - 50 || y > v.y1 + 50) return;
    g.save();
    g.beginPath(); g.moveTo(v.x0 - 50, y); g.lineTo(v.x1 + 50, y);
    g.setLineDash([46, 34]);
    g.lineWidth = 8;
    g.strokeStyle = css(deep ? 0xff5a4a : 0xffd23b, 0.75);
    g.stroke();
    g.setLineDash([]);
    g.translate((v.x0 + v.x1) / 2, y);
    g.scale(1, -1);
    g.font = '800 30px Nunito, system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillStyle = g.strokeStyle;
    g.fillText(deep ? `TOO DEEP FOR SIZE ${P.tier}` : `deeper water: size ${P.tier + 1} and up`, 0, 42);
    g.restore();
  }, 7));

  return {
    reset, update, next, len, need, growth, depthAt, yAt, safeDepth,
    get deep() { return deep; },
  };
}
