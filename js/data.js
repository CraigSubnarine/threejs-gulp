// Gulp! data: the sea, the fish, the levels, the skill tree, the classes and the tuning numbers. Plain script
// (globals), so tools/check.js can load it in Node.

// The world is a flat plane at z = 0 (side view): x runs left-right, y up (surface) and down (sea floor).
//
// The size ladder: every species in a zone has a fixed size rank (0 = tiniest). Each level shows a window of the
// ladder, two ranks higher than the level before, so when a level ends you keep your size: the fish you could eat
// are still there (and still food), and new bigger ones join on top. A fish's tier is its size compared with the
// level: tier = rank - 2 × (level in zone - 1). You start every level at tier 1 and grow to tier 3.
//
// All sizes are "level units": every level is built at the same scale (tier 1 is 70 long). Between levels the game
// zooms out and rescales by LEVEL_SCALE (one level = two ranks), so numbers never blow up.
const WORLD = { x: 6600, y: 1400 };   // half-width and half-height (a wide sea to explore, about 7 screens across)
// Rock pillars and arches on the play plane: you and the fish can't swim through them, so prey can be cornered
// against them (and you can hide behind them). count per level; clear: no obstacles this close to where you start.
const OBSTACLES = { count: 13, clear: 1400 }; // arches have cracked doors at the bottom of their legs: boost to smash through
const VIEW_H = [0, 1200, 1500, 1850, 2250, 2700]; // how much of the plane the camera shows (height) at your tier 1, 2, 3 (4, 5: PvP) (× the Zoom setting)
// The Zoom setting: how much further out (or closer) the camera sits than normal.
const ZOOM = { close: 0.85, normal: 1, far: 1.2 };
// lead: seconds of your movement the camera looks ahead.
// widen: how far it pulls back between levels, × the tier-3 view (then the new level eases out the rest of the way).
const CAMERA = { lead: 0.25, widen: 1.2 };
const LEVEL_SCALE = 200 / 70;                                // a full-grown you (200) is a tier-1 fish (70) one level on
const fishLen = tier => 70 * LEVEL_SCALE ** ((tier - 1) / 2); // tier -1: 24, 0: 41, 1: 70, 2: 118, 3: 200, 4: 338
const RANKS_PER_LEVEL = 2;
// Meter gained for eating a fish of tier -1 (leftover snacks from the level before) to 3. Tiny fish are filling
// enough that the first size-up takes about 12 bites.
const GROW = { '-1': 0.5, 0: 1.75, 1: 3, 2: 6, 3: 10 };
const METER_NEED = 60;                // a full meter clears the level; you grow a tier at 1/3 and 2/3
const COMBO_GAP = 1.5;                // seconds between eats that keeps a combo going
const COMBO_MAX = 8;
const CLEAR_BONUS = 400;              // × the level number, when a level's meter fills
const LEVELS_PER_ZONE = 5;
const SHAPE_R = { oval: 0.3, disc: 0.36, fat: 0.33, long: 0.2, round: 0.38, torpedo: 0.24, eel: 0.15, orca: 0.3, jelly: 0.34 }; // touch radius, as a share of length

const PLAYER = {
  speed: 380,       // units per second at full stick
  turn: 7,          // how quickly velocity catches up with the stick (per second)
  safe: 2,          // seconds nothing can eat you at the start of a level
};

// The boost button: a burst of speed, then it has to recharge.
const BOOST = { speed: 2.3, time: 0.55, recharge: 4 }; // × your speed, seconds it lasts, seconds to recharge

const TUNING = {
  population: 26,   // fish alive around you at once
  spawnEvery: 0.35, // seconds between spawns while below the population
  edibleShare: 0.6, // share of spawns you can eat
  edibleSmall: 0.7, // ... while you're still at your smallest (tier 1), so the start of a level isn't a slog
  fleeRange: 260,   // prey this close to a bigger you swim away
  chaseRange: 340,  // hunters bigger than you this close give chase
  chaseTime: 4,     // seconds a hunter chases before giving up
  chaseRest: 3,     // seconds before it can chase again
  chaseSpeed: 0.78, // a hunter's top chase speed, as a share of your base speed
  harder: 0.025,    // each level: fish +2.5% faster
};

// Apex predators: the boss at the end of each zone's last level. You bite its tail (the back part of its body);
// its jaws (the front headShare of its body) eat you. Attacks come from APEX_ATTACKS; each apex lists them per phase.
const APEX = {
  headShare: 0.6,   // the front 40% of the body is jaws
  inv: 0.6,         // seconds it can't be bitten again after a bite
  bitePoints: 150,  // per point of damage
  boostDamage: 2,   // a bite while boosting
  bonus: 3000,      // × the level number, for beating it
  view: 1.15,       // the camera shows this much more than at tier 3 during the fight
  toughness: 0.5,   // each time round the zones, apexes get 50% more health
};
// lunge: shake, then dash at you; flurry: three quick short lunges; ambush (lair apexes): a hole glows and shakes, it
// strikes out and stays stretched out (bite its tail!), then pulls back in; double: two holes in a row; charge: it swims
// off the side of the screen, a "!" shows at the edge, then it charges straight across.
const APEX_ATTACKS = ['lunge', 'flurry', 'ambush', 'double', 'charge'];

// Oysters on the sea floor (perLevel each level): closed, then open with a pearl showing, then a shiver (the tell),
// then they snap shut (seconds for each). A pearl is worth white/black × the level in points and counts 1 or
// blackPearls towards your next bonus skill point. The snap catches a fish of catchTier or smaller (that's the end
// of the run, unless something saves you); a bigger you just gets pinched. size: the shell's width.
const OYSTER = { perLevel: 2, closed: 3, open: 2.5, tell: 0.6, snap: 0.4, regrow: 15, white: 500, black: 2500, blackChance: 0.2, blackPearls: 3, catchTier: 1, pinch: 0.6, size: 170 };
// Jellyfish stings: seconds stunned (× Tough Skin), seconds before another can sting, and how hard it shoves you.
const JELLY = { stun: 1, again: 1.2, push: 450 };
const PEARLS_PER_POINT = 5; // every 5 pearls: +1 skill point

// Power-ups: a bubble drifts down from the top of the view about every `every` seconds (at most one at a time) and
// pops after `life` seconds. w: how often each kind comes up; time: seconds it lasts.
const PICKUPS = {
  every: 20, life: 12, fall: 70,
  kinds: {
    shock: { name: 'Shock', w: 1, time: 3, range: 900, symbol: '⚡', color: '#ffb000', desc: 'fish near you go limp' },
    shrink: { name: 'Shrink', w: 1, time: 6, symbol: '▼', color: '#b36bff', desc: 'fish one size bigger than you shrink into food' },
    rush: { name: 'Rush', w: 1, time: 6, speed: 1.5, symbol: '»', color: '#1fb5ff', desc: 'swim 50% faster' },
    shield: { name: 'Bubble Shield', w: 0.8, symbol: '◎', color: '#2ec98a', desc: 'survive the next bite' },
    life: { name: 'Extra Life', w: 0.3, solo: true, max: 2, symbol: '♥', color: '#ff4f7b', desc: 'come back where you are when you\'re eaten' },
  },
};

// The extras (js/extras.js), single player only.
const EXTRAS = {
  mine: { count: 8, r: 48, blast: 330 },
  current: { count: 4, speed: 260 },
  rock: { every: [3.5, 7], warn: 1, speed: 800, stun: 1.2, lose: 6 }, // lose: meter points a hit costs you
  dark: { base: 240, max: 900, gain: 70, fade: 9, plankton: 34 },      // glow radius in world units; fade: per second
  leap: { from: 220, boost: 1.5, min: 880, max: 1300, gravity: 1500 }, // swim up into the surface faster than from: you jump
  bugs: { count: 7, points: 40 },
  bird: { warn: 1, speed: 950, every: [3.5, 7] },
  suck: { time: 1.1, recharge: 6, range: 260, pull: 900 },
  bad: { share: 0.1, time: 4 },                                        // share of the fish you can eat that are dizzy ones
  grow: { first: 25, every: 50, big: 12,                               // big: meter it gives when you're already full size
    fish: { key: 'growfish', name: 'Grow Fish', shape: 'round', body: 0xff5fc0, belly: 0xfff2a0, fin: 0x35e0c8, speed: 70, behavior: 'skittish', weight: 0 } },
  // Bonus rounds come after these levels of a zone (0 = the first).
  after: { 1: 'feast', 3: 'race' },
  feast: { time: 25, population: 36, perFish: 25 },
  race: { time: 12, add: 2.5, gates: 10, spacing: 620, r: 130, points: 150, perSecond: 120 },
};

// The Sunny Reef as one continuous stage (js/stage.js). depth: half the sea's height (the surface is at the top).
// Sizes: your size s eats fish of rank below s; a fish of rank r is len * grow^r long. safe: how far down (0 surface,
// 1 floor) size 1 may go, and how much further each size may. food: meter from a fish 0 (never), 1, 2, 3+ sizes below.
const STAGE = {
  depth: 4200, start: 600, len: 46, grow: 1.17, sizes: 12, topRank: 11,
  safe: { base: 0.24, per: 0.072 }, margin: 120,
  need: { base: 14, per: 2 }, food: [0, 3.4, 2.4, 1.3],
  foodShare: 0.4, deepHunters: 0.4, population: 34, jellies: .09, floating: 42,
  shardDepths: [0.15, 0.32, 0.5, 0.68], // the shards on floating rocks (the fifth is in the wreck on the floor)
  view: { base: 1000, per: 4.6 }, // how much sea the camera shows: base + per * your length
};

// Each level hides a shard in a wreck, somewhere out in the wide sea (at least wreckFrom × the half-width from where
// you start). Five shards (one per level of a world) make an orb, which opens a portal after the apex. Missing
// ones: the portal stays dark and the world replays, faster; the shards you have are kept. At the portal you keep
// some skills for the next world: keep.base, plus one per keep.pearls pearls found in this world, up to keep.max.
// worldHue: each new world's water is tinted a little further round the colour wheel.
const SHARDS = { wreckFrom: 0.4, points: 1000, keep: { base: 1, pearls: 10, max: 3 }, worldHue: 0.12 };

// Rare variants of ordinary fish. chance: share of spawns (before Treasure Nose).
const VARIANT_CHANCE = 0.08;
const VARIANTS = {
  golden: { name: 'Golden', points: 5, desc: 'worth ×5 points' },
  spiny: { name: 'Spiny', growth: 2, stun: 0.7, desc: 'stings when you bite it, but gives ×2 growth' },
  speedy: { name: 'Speedy', points: 2, speed: 1.8, desc: 'fast and jumpy, worth ×2 points' },
  giant: { name: 'Giant', tier: 1, desc: 'one size bigger than usual' },
};

// shape: oval | disc (tall, flat) | fat (big head) | long (thin) | round (puffer) | torpedo (sharks) | eel
// behavior: cruise (swims across) | school (comes in a group) | skittish (flees a bigger you) | hunter (chases a smaller you) | puff
// | jelly (a jellyfish: drifts, can't be eaten at any size, and stings you on touch: JELLY)
// rank: place on the zone's size ladder (see the top of this file); every rank 0-11 needs at least one species.
// Each zone has LEVELS_PER_ZONE levels: its own spot with a look (water, floor, props, landmark) and a fish mix
// (weights multiplied for that level).
const ZONES = [
  {
    key: 'reef', name: 'Sunny Reef', sub: 'Warm, shallow and full of snacks',
    water: { top: 0x8be3f2, bottom: 0x1d86b0 }, sun: 1.9, sky: 0xd8f8ff, ground: 0x3a8fa8, floor: 0xf2d9a0,
    // size: × a full-grown you; speed: circling speed × your base speed (apexes that chase); lunge: dash speed × your base speed;
    // tell: seconds of shaking before a lunge. Taunts are original lines.
    // lair: it lives in the level's wreck and strikes out of its holes (attacks: ambush, double) instead of chasing.
    // touch: its body's radius for bites, × its length (a slim serpent).
    stage: { sub: 'Start in the shallows. Grow to go deeper', hint: 'Small fish live up here, big ones down deep.\nGrow to go deeper. The Moray waits at the bottom.',
      at: 0, spot: { spires: 16, water: { top: 0x8be3f2, bottom: 0x06223e } } },
    apex: { key: 'moray', name: 'The Giant Moray', short: 'Moray', size: 4.2, hp: 6, lunge: 2.6, tell: 0.9, lair: true, touch: 0.085,
      phases: [['ambush'], ['ambush', 'double']],
      intro: 'You swam into MY wreck? Bold little snack.', rage: 'OW! Right, no more hiding.', defeat: 'Fine... the wreck is yours.',
      spec: { shape: 'eel', serpent: true, thick: 0.085, body: 0x6c7a30, belly: 0xd9d492, fin: 0x55601f, stripe: 0x2f3b14 } }, // drawn by drawSerpent in art.js
    // The reef's size ladder, smallest first. Level 1 shows ranks 0-3, level 2 ranks 1-5 (1 = leftover snacks),
    // level 3 ranks 3-7, level 4 ranks 5-9, level 5 ranks 7-11. puffBy: how many sizes a puffer grows when it puffs up.
    fish: [
      { key: 'minnow', name: 'Minnow', rank: 0, shape: 'oval', body: 0x9fd8ff, belly: 0xf4fbff, fin: 0x7fc0ef, speed: 130, behavior: 'school', group: [4, 7], weight: 3 },
      { key: 'goby', name: 'Goby', rank: 0, shape: 'oval', body: 0xd9b27a, belly: 0xfff0d6, fin: 0xb08850, stripe: 0x8a6a40, stripes: [-0.15, 0.1], speed: 100, behavior: 'skittish', weight: 1.5 },
      { key: 'butterfly', name: 'Butterflyfish', rank: 1, shape: 'disc', body: 0xffd23b, belly: 0xfff2b0, fin: 0xffb000, stripe: 0x2b2b38, stripes: [0.05], speed: 110, behavior: 'skittish', weight: 2.2 },
      { key: 'damsel', name: 'Damselfish', rank: 1, shape: 'oval', body: 0x2f6bff, belly: 0x9fc0ff, fin: 0x1fd1ff, speed: 140, behavior: 'school', group: [2, 4], weight: 1.6 },
      { key: 'puffer', name: 'Pufferfish', rank: 1, shape: 'round', body: 0xe8c34a, belly: 0xfff4c8, fin: 0xd09a20, stripe: 0x8a6a20, stripes: [0], speed: 70, behavior: 'puff', weight: 0.8, puffBy: 2 },
      { key: 'parrot', name: 'Parrotfish', rank: 2, shape: 'oval', body: 0x2ec9b5, belly: 0xa6f2e0, fin: 0xff6fb0, stripe: 0xff6fb0, stripes: [-0.2, 0.25], speed: 140, behavior: 'skittish', weight: 1.6 },
      { key: 'trigger', name: 'Triggerfish', rank: 2, shape: 'disc', body: 0x3a3f5c, belly: 0xffd27a, fin: 0xff8a3d, stripe: 0x9be7ff, stripes: [-0.12, 0.12], speed: 120, behavior: 'hunter', weight: 0.9 },
      { key: 'grouper', name: 'Grouper', rank: 3, shape: 'fat', body: 0x8a6a3a, belly: 0xd9c08a, fin: 0x6b4f28, stripe: 0x5a4220, stripes: [-0.3, 0, 0.3], speed: 90, behavior: 'hunter', weight: 1.2 },
      { key: 'snapper', name: 'Snapper', rank: 3, shape: 'oval', body: 0xe8504a, belly: 0xffc2a8, fin: 0xff7a5c, speed: 120, behavior: 'cruise', group: [1, 3], weight: 1 },
      { key: 'angel', name: 'Angelfish', rank: 4, shape: 'disc', body: 0x2e5bd8, belly: 0xffd23b, fin: 0xffd23b, stripe: 0xffe680, stripes: [-0.12, 0.1], speed: 110, behavior: 'skittish', weight: 1.8 },
      { key: 'moray', name: 'Moray Eel', rank: 4, shape: 'eel', body: 0x4f7a2e, belly: 0xb8d070, fin: 0x35561d, stripe: 0x2e4a18, stripes: [-0.3, -0.1, 0.1, 0.3], speed: 120, behavior: 'hunter', weight: 1 },
      { key: 'wrasse', name: 'Wrasse', rank: 5, shape: 'fat', body: 0x3fb8a8, belly: 0xbff0e0, fin: 0x2a8f86, stripe: 0x1f6b66, stripes: [-0.1, 0.15], speed: 100, behavior: 'cruise', weight: 1.5 },
      { key: 'jack', name: 'Jack', rank: 5, shape: 'oval', body: 0xb8c4cc, belly: 0xf2f6f8, fin: 0xe8c040, speed: 170, behavior: 'school', group: [2, 4], weight: 1.6 },
      { key: 'reefshark', name: 'Reef Shark', rank: 6, shape: 'torpedo', body: 0x8a96a0, belly: 0xeef2f4, fin: 0x5a6670, speed: 140, behavior: 'hunter', weight: 1 },
      { key: 'tarpon', name: 'Tarpon', rank: 6, shape: 'oval', body: 0xc9d6de, belly: 0xffffff, fin: 0x8a9cab, stripe: 0xa8b8c4, stripes: [-0.25, 0, 0.25], speed: 150, behavior: 'skittish', weight: 1.6 },
      { key: 'goliath', name: 'Goliath Grouper', rank: 7, shape: 'fat', body: 0x6b5a3a, belly: 0xb8a578, fin: 0x4f4228, stripe: 0x3e3220, stripes: [-0.25, 0.05, 0.3], speed: 80, behavior: 'hunter', weight: 1 },
      { key: 'bumphead', name: 'Bumphead', rank: 7, shape: 'fat', body: 0x5f8f6a, belly: 0xc9e0c0, fin: 0x3f6f4a, speed: 90, behavior: 'cruise', group: [2, 3], weight: 1.4 },
      { key: 'trevally', name: 'Giant Trevally', rank: 8, shape: 'oval', body: 0x4a5a66, belly: 0xc8d2d8, fin: 0x2e3a44, speed: 160, behavior: 'hunter', weight: 1 },
      { key: 'humphead', name: 'Humphead Wrasse', rank: 8, shape: 'fat', body: 0x2f8fa8, belly: 0x9fe0e8, fin: 0x1f6f88, stripe: 0x56c0d8, stripes: [-0.2, 0, 0.2], speed: 95, behavior: 'skittish', weight: 1.6 },
      { key: 'tiger', name: 'Tiger Shark', rank: 9, shape: 'torpedo', body: 0x7d8a6a, belly: 0xe8eadc, fin: 0x5d6a4a, stripe: 0x4a5538, stripes: [-0.3, -0.15, 0, 0.15], speed: 130, behavior: 'hunter', weight: 1 },
      { key: 'sunfish', name: 'Sunfish', rank: 9, shape: 'disc', body: 0x9aa4ae, belly: 0xdfe4e8, fin: 0x7f8a94, speed: 60, behavior: 'cruise', weight: 1.4 },
      { key: 'whaleshark', name: 'Whale Shark', rank: 10, shape: 'torpedo', body: 0x34567a, belly: 0xe6eef4, fin: 0x2a4562, stripe: 0xd8e6f0, stripes: [-0.3, -0.18, -0.06, 0.06, 0.18, 0.3], speed: 70, behavior: 'cruise', weight: 1.3 },
      { key: 'sawfish', name: 'Sawfish', rank: 10, shape: 'eel', body: 0x9a8f78, belly: 0xe8e0cc, fin: 0x7a705c, speed: 120, behavior: 'hunter', weight: 1 },
      { key: 'bullshark', name: 'Bull Shark', rank: 11, shape: 'torpedo', body: 0x6f7a80, belly: 0xdfe4e6, fin: 0x56626a, speed: 135, behavior: 'hunter', weight: 1.1 },
      { key: 'oarfish', name: 'Oarfish', rank: 11, shape: 'eel', body: 0xd8dde4, belly: 0xf4f6f8, fin: 0xff4d4d, speed: 80, behavior: 'cruise', weight: 0.8 },
    ],
    levels: [
      { name: 'Coral Garden', sub: 'Coral as far as you can see', landmark: 'garden', coral: 220, rocks: 0.6, weed: 0.6, spires: 10, rays: 9,
        water: { top: 0x8be3f2, bottom: 0x1d86b0 }, floor: 0xf2d9a0, mix: { butterfly: 1.5 } },
      { name: 'Sandy Shallows', sub: 'Open sand and seagrass, nowhere to hide', landmark: 'grass', coral: 50, rocks: 0.4, weed: 3, spires: 4, rays: 14,
        water: { top: 0xb5f3f0, bottom: 0x3aa7c2 }, floor: 0xfbe9bd, mix: { jack: 2, trigger: 1.5 } },
      { name: 'Shipwreck Cove', sub: 'Something big sank here long ago', landmark: 'wreck', coral: 110, rocks: 1, weed: 1, spires: 8, rays: 7,
        water: { top: 0x6fd0d8, bottom: 0x13627e }, floor: 0xd8c497, mix: { goliath: 2, moray: 1.5, snapper: 1.5 } },
      { name: 'Midnight Arches', sub: 'Pitch black: eat the glowing plankton to see further', landmark: 'arches', coral: 120, rocks: 1.6, weed: 0.8, spires: 16, rays: 4, dark: true,
        water: { top: 0x2a5a80, bottom: 0x06182e }, floor: 0x8a7c66, mix: { trevally: 1.5, humphead: 1.4 } },
      { name: 'The Drop-off', sub: 'The reef ends in a wall over deep blue', landmark: 'wall', coral: 140, rocks: 1, weed: 0.6, spires: 6, rays: 6,
        water: { top: 0x5fc4e6, bottom: 0x0b4a80 }, floor: 0xcfc0a0, mix: { whaleshark: 1.5, bullshark: 1.2 } },
    ],
  },
  {
    // World 2, through the portal. Its hazard is jellyfish: they can't be eaten, at any size, and touching one
    // stings you (a stun and a shove). Kelp sways behind the play area; palette: the anemones and sponges.
    key: 'kelp', name: 'Kelp Forest', sub: 'Tall, swaying and full of hiding places',
    water: { top: 0x86dcc0, bottom: 0x0f4a52 }, sun: 1.5, sky: 0xd0ffe8, ground: 0x2a6a5a, floor: 0xc0b088,
    palette: [0xc0504a, 0xe08a3a, 0x9a5ab8, 0xd8b04a, 0x5aa88a, 0xb83a5a], kelpColors: [0x7a8a2a, 0x9a8a32, 0x6a7a24],
    // How it plays as one continuous deep stage (js/stage.js), like the reef but greener, with a forest to the bottom.
    stage: { sub: 'Down through the forest. Grow to go deeper', hint: 'Small fish live up here, big ones down deep.\nGrow to go deeper. Jellyfish sting at any size.',
      at: 2, spot: { kelp: 90, coral: 60, spires: 12, rays: 10, water: { top: 0x9ae8c4, bottom: 0x03201e } } },
    // charge: it swims off the side of the screen, a "!" shows at the edge, then it charges straight across.
    apex: { key: 'greatwhite', name: 'The Great White', short: 'Great White', size: 3.2, hp: 8, speed: 0.8, lunge: 2.6, tell: 0.7,
      phases: [['lunge', 'charge'], ['lunge', 'flurry', 'charge']],
      intro: 'You got big. Big enough to be worth eating.', rage: 'Now you have my attention.', defeat: 'The forest... is yours...',
      spec: { shape: 'torpedo', body: 0x56687a, belly: 0xf6f4ee, fin: 0x45566a } },
    // The kelp's size ladder, smallest first (two fish per rank, plus a jellyfish at ranks 1, 5 and 9).
    fish: [
      { key: 'pipefish', name: 'Bay Pipefish', rank: 0, shape: 'long', body: 0x7fa838, belly: 0xd8e890, fin: 0x6a8a2a, speed: 95, behavior: 'school', group: [3, 6], weight: 2.6 },
      { key: 'clingfish', name: 'Clingfish', rank: 0, shape: 'long', body: 0xe0584a, belly: 0xf8c8b0, fin: 0xb8382e, speed: 110, behavior: 'skittish', weight: 1.8 },
      { key: 'seahorse', name: 'Seahorse', rank: 1, shape: 'round', body: 0xf0a832, belly: 0xffe09a, fin: 0xd8862a, speed: 60, behavior: 'cruise', weight: 1.8 },
      { key: 'lumpsucker', name: 'Lumpsucker', rank: 1, shape: 'round', body: 0x8ac24a, belly: 0xe8f4b0, fin: 0x5a9a3a, speed: 65, behavior: 'skittish', weight: 1.6 },
      { key: 'moonjelly', name: 'Moon Jelly', rank: 1, shape: 'jelly', body: 0xd8c8ff, belly: 0xffffff, fin: 0xb8a0ff, glow: 0x5a3a90, speed: 35, behavior: 'jelly', weight: 0.9 },
      { key: 'fringehead', name: 'Fringehead', rank: 2, shape: 'long', body: 0x8a5a3a, belly: 0xd8b890, fin: 0x6a3a28, speed: 125, behavior: 'hunter', weight: 1 },
      { key: 'kelpfish', name: 'Kelpfish', rank: 2, shape: 'long', body: 0xa89a2a, belly: 0xe8d870, fin: 0x8a7a1a, speed: 120, behavior: 'school', group: [2, 4], weight: 1.6 },
      { key: 'treefish', name: 'Treefish', rank: 3, shape: 'fat', body: 0xf0d858, belly: 0xfff0b0, fin: 0xd8b830, speed: 90, behavior: 'cruise', weight: 1.3 },
      { key: 'squid', name: 'Market Squid', rank: 3, shape: 'long', body: 0xe8a0b0, belly: 0xfff0f0, fin: 0xd07890, speed: 160, behavior: 'skittish', group: [2, 4], weight: 1.5 },
      { key: 'seadragon', name: 'Sea Dragon', rank: 4, shape: 'long', body: 0xd8b838, belly: 0xf8e890, fin: 0xa89028, speed: 70, behavior: 'cruise', weight: 1.3 },
      { key: 'ratfish', name: 'Ratfish', rank: 4, shape: 'long', body: 0x8a6a5a, belly: 0xe8e4ec, fin: 0x6a4a48, speed: 115, behavior: 'cruise', weight: 1.4 },
      { key: 'octopus', name: 'Red Octopus', rank: 5, shape: 'round', body: 0xd8502e, belly: 0xf8a878, fin: 0xb03a22, speed: 110, behavior: 'cruise', weight: 1.2 },
      { key: 'barracuda', name: 'Barracuda', rank: 5, shape: 'long', body: 0x6a8aa8, belly: 0xf0f6fa, fin: 0x52708c, speed: 165, behavior: 'hunter', weight: 1.2 },
      { key: 'nettle', name: 'Sea Nettle', rank: 5, shape: 'jelly', body: 0xffb04a, belly: 0xffe0b0, fin: 0xd86a20, glow: 0x6a3010, speed: 30, behavior: 'jelly', weight: 0.9 },
      { key: 'guitarfish', name: 'Guitarfish', rank: 6, shape: 'torpedo', body: 0xa88a58, belly: 0xf0e4c4, fin: 0x8a6c40, speed: 100, behavior: 'cruise', weight: 1.3 },
      { key: 'salmon', name: 'King Salmon', rank: 6, shape: 'torpedo', body: 0x5a8494, belly: 0xf0e8e8, fin: 0x45646e, speed: 170, behavior: 'school', group: [2, 4], weight: 1.5 },
      { key: 'sturgeon', name: 'Sturgeon', rank: 7, shape: 'torpedo', body: 0x7a7460, belly: 0xd8d0b8, fin: 0x5e5a48, speed: 90, behavior: 'cruise', weight: 1.3 },
      { key: 'angelshark', name: 'Angel Shark', rank: 7, shape: 'torpedo', body: 0x8a7450, belly: 0xe8dcc0, fin: 0x74603e, speed: 110, behavior: 'hunter', weight: 1 },
      { key: 'conger', name: 'Conger Eel', rank: 8, shape: 'eel', body: 0x585c70, belly: 0xb8bcc8, fin: 0x3e4254, speed: 115, behavior: 'hunter', weight: 1 },
      { key: 'seal', name: 'Harbor Seal', rank: 8, shape: 'torpedo', body: 0x8a909c, belly: 0xdcdce0, fin: 0x646a78, speed: 150, behavior: 'cruise', weight: 1.4 },
      { key: 'sealion', name: 'Sea Lion', rank: 9, shape: 'torpedo', body: 0x9a6a3a, belly: 0xd8b078, fin: 0x6e4824, speed: 150, behavior: 'hunter', weight: 1 },
      { key: 'swordfish', name: 'Swordfish', rank: 9, shape: 'torpedo', body: 0x32508a, belly: 0xe0e8f4, fin: 0x283e6e, speed: 180, behavior: 'cruise', weight: 1.4 },
      { key: 'lionsmane', name: 'Lion\'s Mane Jelly', rank: 9, shape: 'jelly', body: 0xe86a3a, belly: 0xffc0a0, fin: 0xb8401a, glow: 0x5a2010, speed: 25, behavior: 'jelly', weight: 0.7 },
      { key: 'manta', name: 'Manta Ray', rank: 10, shape: 'disc', body: 0x26304a, belly: 0xc8d0e0, fin: 0x1c2438, speed: 90, behavior: 'cruise', weight: 1.3 },
      { key: 'goblin', name: 'Goblin Shark', rank: 10, shape: 'torpedo', body: 0xd89a9c, belly: 0xf8dcd8, fin: 0xb87884, speed: 120, behavior: 'hunter', weight: 1 },
      { key: 'hammerhead', name: 'Hammerhead', rank: 11, shape: 'torpedo', body: 0x6a7c86, belly: 0xeef2f4, fin: 0x52626c, speed: 140, behavior: 'hunter', weight: 1.1 },
      { key: 'megamouth', name: 'Megamouth', rank: 11, shape: 'torpedo', body: 0x2e3a4c, belly: 0xa8b4c4, fin: 0x222c3a, speed: 70, behavior: 'cruise', weight: 1 },
    ],
    // kelp: how many strands sway behind the play area.
    levels: [
      { name: 'Kelp Edge', sub: 'Where the forest meets the open sand', landmark: 'kelpEdge', kelp: 70, coral: 60, rocks: 1.2, weed: 1.5, spires: 6, rays: 9,
        water: { top: 0x9ae4c8, bottom: 0x1a6a6a }, floor: 0xd8c8a0, mix: { pipefish: 1.5 } },
      { name: 'Urchin Rocks', sub: 'Boulders, urchins and sea stars', landmark: 'boulders', kelp: 110, coral: 70, rocks: 2, weed: 1, spires: 10, rays: 8,
        water: { top: 0x86dcc0, bottom: 0x0f5a5a }, floor: 0xc8b890, mix: { treefish: 2, seadragon: 1.5 } },
      { name: 'The Canopy', sub: 'Kelp all the way to the surface', landmark: 'canopy', kelp: 190, coral: 40, rocks: 1, weed: 2, spires: 5, rays: 12,
        water: { top: 0x7ad4a8, bottom: 0x0c4a44 }, floor: 0xb8a878, mix: { sturgeon: 1.5, salmon: 1.5 } },
      { name: 'Black Barren', sub: 'No light down here: eat the glowing plankton to see further', landmark: 'barren', kelp: 30, coral: 30, rocks: 1.6, weed: 0.3, spires: 8, rays: 4, dark: true,
        water: { top: 0x2a5a58, bottom: 0x041616 }, floor: 0x6a6458, mix: { conger: 1.5, salmon: 1.4 } },
      { name: 'The Deep Stand', sub: 'Ancient kelp in the cold and dark', landmark: 'stand', kelp: 150, coral: 50, rocks: 1, weed: 0.8, spires: 6, rays: 5,
        water: { top: 0x5ab0a0, bottom: 0x082e3a }, floor: 0x9a9070, mix: { hammerhead: 1.3, goblin: 1.3 } },
    ],
  },
  {
    // World 3. theme: how js/scenery.js dresses a sea (rock and its trim, props and how often, sky, land, what hangs
    // from the surface). Seas without one look like the reef.
    key: 'open', name: 'Open Sea', sub: 'Blue in every direction, and nowhere to hide',
    water: { top: 0x4fb4ea, bottom: 0x0a3a78 }, sun: 1.8, sky: 0xc8ecff, ground: 0x2a5a8a, floor: 0xb8b4a4,
    palette: [0xe8a03a, 0xd8604a, 0x8a6ad0, 0xe8c85a, 0x4ab0c0, 0xc85a8a],
    theme: { rock: 0x5c7494, crust: [0xe0a04a, 0xc86a5a], moss: [0x8a7424, 0xc8a83a], stem: 0x3e587a, land: 'sail', hang: 'weed',
      props: { branch: 0.1, brain: 0.1, tube: 0.18, fan: 0.2, rock: 0.3, sponge: 0.14, anemone: 0.1 } },
    stage: { sub: 'Out past the last rocks. Grow to go deeper', hint: 'Small fish live up here, big ones down deep.\nHide in the floating weed. Something huge sleeps below.',
      at: 1, spot: { coral: 90, spires: 9, rays: 16, hang: 34, water: { top: 0x58bcf0, bottom: 0x04143c } } },
    apex: { key: 'spermwhale', name: 'Old Barnacle', short: 'Old Barnacle', size: 4, hp: 10, speed: 0.72, lunge: 2.7, tell: 0.85,
      phases: [['charge', 'lunge'], ['charge', 'flurry', 'lunge']],
      intro: 'I have sunk ships, little fish. Ships.', rage: 'Mind the barnacles! I grew those myself!', defeat: 'Enough... let an old whale nap.',
      spec: { shape: 'orca', body: 0x5a626e, belly: 0xa4a8b0, fin: 0x444c58 } },
    fish: [
      { key: 'anchovy', name: 'Anchovy', rank: 0, shape: 'long', body: 0x6ab8c8, belly: 0xf4fbff, fin: 0x8ac8d4, speed: 135, behavior: 'school', group: [4, 7], weight: 2.8 },
      { key: 'pilotfish', name: 'Pilotfish', rank: 0, shape: 'oval', body: 0xa8c4dc, belly: 0xf4f8fc, fin: 0x5a7a9c, speed: 115, behavior: 'skittish', weight: 1.6 },
      { key: 'flyingfish', name: 'Flying Fish', rank: 1, shape: 'long', body: 0x4a8ad0, belly: 0xf0f8ff, fin: 0x6aa8e0, speed: 160, behavior: 'school', group: [2, 5], weight: 1.8 },
      { key: 'sargassumfish', name: 'Sargassumfish', rank: 1, shape: 'round', body: 0xd8a83a, belly: 0xf6e29a, fin: 0xb8842a, speed: 60, behavior: 'cruise', weight: 1.6 },
      { key: 'bluebottle', name: 'Bluebottle', rank: 1, shape: 'jelly', style: 'float', body: 0x6a8aff, belly: 0xffd0f4, fin: 0x3a4ae0, glow: 0x2a3a90, speed: 35, behavior: 'jelly', weight: 0.9 },
      { key: 'remora', name: 'Remora', rank: 2, shape: 'long', body: 0x7c8794, belly: 0xc4ccd4, fin: 0x5a6470, speed: 120, behavior: 'cruise', weight: 1.6 },
      { key: 'needlefish', name: 'Needlefish', rank: 2, shape: 'long', body: 0x3a9a7a, belly: 0xeaf8f4, fin: 0x2a7a62, speed: 170, behavior: 'hunter', weight: 0.9 },
      { key: 'mackerel', name: 'Mackerel', rank: 3, shape: 'long', body: 0x3aa8a0, belly: 0xf4fafa, fin: 0x2a7a84, speed: 160, behavior: 'school', group: [3, 5], weight: 1.8 },
      { key: 'lookdown', name: 'Lookdown', rank: 3, shape: 'disc', body: 0xb8c8d8, belly: 0xffffff, fin: 0xd8c86a, speed: 100, behavior: 'skittish', weight: 1.4 },
      { key: 'cuttlefish', name: 'Cuttlefish', rank: 4, shape: 'long', body: 0xb87a52, belly: 0xf4dcc0, fin: 0xd8a888, speed: 105, behavior: 'cruise', weight: 1.4 },
      { key: 'bonito', name: 'Bonito', rank: 4, shape: 'oval', body: 0x5a7eb0, belly: 0xf0f4fa, fin: 0x3a5a8c, speed: 170, behavior: 'school', group: [2, 4], weight: 1.5 },
      { key: 'dorado', name: 'Dorado', rank: 5, shape: 'oval', body: 0xd8c832, belly: 0xfff29a, fin: 0x2aa0a8, speed: 165, behavior: 'hunter', weight: 1.1 },
      { key: 'opah', name: 'Opah', rank: 5, shape: 'disc', body: 0x7a7ec0, belly: 0xf0a0a0, fin: 0xe84a3a, speed: 85, behavior: 'cruise', weight: 1.4 },
      { key: 'crownjelly', name: 'Purple Crown', rank: 5, shape: 'jelly', style: 'crown', body: 0xa04ad8, belly: 0xf0c0ff, fin: 0x6a2ab0, glow: 0x4a1a80, speed: 30, behavior: 'jelly', weight: 0.9 },
      { key: 'wahoo', name: 'Wahoo', rank: 6, shape: 'long', body: 0x5aa0d0, belly: 0xe8f4fa, fin: 0x2a5a90, speed: 185, behavior: 'hunter', weight: 1 },
      { key: 'seaturtle', name: 'Sea Turtle', rank: 6, shape: 'round', body: 0x7a9a4a, belly: 0xf0e4b0, fin: 0x5f8a4a, speed: 80, behavior: 'cruise', weight: 1.5 },
      { key: 'bluefin', name: 'Bluefin Tuna', rank: 7, shape: 'fat', body: 0x4a6a9a, belly: 0xf0f4f8, fin: 0x34507a, speed: 175, behavior: 'school', group: [2, 3], weight: 1.5 },
      { key: 'thresher', name: 'Thresher Shark', rank: 7, shape: 'torpedo', body: 0x6a62a0, belly: 0xf0eef8, fin: 0x504a84, speed: 135, behavior: 'hunter', weight: 1 },
      { key: 'sailfish', name: 'Sailfish', rank: 8, shape: 'torpedo', body: 0x3a62b0, belly: 0xe4ecf8, fin: 0x2a4690, speed: 190, behavior: 'cruise', weight: 1.4 },
      { key: 'blueshark', name: 'Blue Shark', rank: 8, shape: 'torpedo', body: 0x2f6ad0, belly: 0xf4f8ff, fin: 0x2452a8, speed: 135, behavior: 'hunter', weight: 1 },
      { key: 'dolphin', name: 'Dolphin', rank: 9, shape: 'torpedo', body: 0x6a86a4, belly: 0xf0f4f8, fin: 0x506a88, speed: 170, behavior: 'cruise', group: [1, 3], weight: 1.4 },
      { key: 'mako', name: 'Mako Shark', rank: 9, shape: 'torpedo', body: 0x34489a, belly: 0xf4f8fc, fin: 0x28387a, speed: 160, behavior: 'hunter', weight: 1 },
      { key: 'crystaljelly', name: 'Crystal Jelly', rank: 9, shape: 'jelly', style: 'ribs', body: 0x9af0ff, belly: 0xffffff, fin: 0x4ac0e8, glow: 0x1a5a80, speed: 25, behavior: 'jelly', weight: 0.7 },
      { key: 'marlin', name: 'Black Marlin', rank: 10, shape: 'torpedo', body: 0x2c4a7c, belly: 0xd8e4f4, fin: 0x1f3560, speed: 165, behavior: 'hunter', weight: 1 },
      { key: 'pilotwhale', name: 'Pilot Whale', rank: 10, shape: 'orca', body: 0x3a4050, belly: 0x5a6070, fin: 0x2c3140, speed: 95, behavior: 'cruise', group: [1, 2], weight: 1.3 },
      { key: 'whitetip', name: 'Whitetip Shark', rank: 11, shape: 'torpedo', body: 0x8a7a68, belly: 0xf0ece4, fin: 0x74644f, speed: 130, behavior: 'hunter', weight: 1.1 },
      { key: 'humpback', name: 'Humpback', rank: 11, shape: 'orca', body: 0x3e4c60, belly: 0xe8eef2, fin: 0x34404f, speed: 65, behavior: 'cruise', weight: 1 },
    ],
    levels: [
      { name: 'Sargasso Drift', sub: 'Golden weed hangs from the surface', landmark: 'sargasso', hang: 60, coral: 60, rocks: 1, weed: 0.4, spires: 4, rays: 14,
        water: { top: 0x7ad0e8, bottom: 0x1a5a98 }, floor: 0xd8ccac, mix: { sargassumfish: 2, flyingfish: 1.5 } },
      { name: 'Blue Water', sub: 'Mountains under the sea, a long way off', landmark: 'seamounts', hang: 20, coral: 50, rocks: 1, weed: 0.3, spires: 8, rays: 16,
        water: { top: 0x5abcec, bottom: 0x0c4488 }, floor: 0xb8b4a4, mix: { mackerel: 1.5, bonito: 1.5 } },
      { name: 'The Lost Fleet', sub: 'Three ships went down in one storm', landmark: 'wreck', hang: 24, coral: 80, rocks: 1.2, weed: 0.4, spires: 6, rays: 9,
        water: { top: 0x4aa4d8, bottom: 0x0a3468 }, floor: 0xa8a490, mix: { bluefin: 1.5, seaturtle: 1.5 } },
      { name: 'Whale Graves', sub: 'Dark and quiet: eat the glowing plankton to see further', landmark: 'bones', hang: 0, coral: 50, rocks: 1.6, weed: 0.2, spires: 10, rays: 3, dark: true,
        water: { top: 0x1c4478, bottom: 0x040f28 }, floor: 0x6c7080, mix: { sailfish: 1.5, dolphin: 1.3 } },
      { name: 'The Edge', sub: 'The sea bed stops here', landmark: 'wall', hang: 10, coral: 70, rocks: 1, weed: 0.2, spires: 8, rays: 7,
        water: { top: 0x3a94d8, bottom: 0x062a60 }, floor: 0x98988c, mix: { humpback: 1.4, whitetip: 1.2 } },
    ],
  },
  {
    // World 4: ice overhead, seals and whales below, and the Ice King on the bottom.
    key: 'ice', name: 'Frozen Sea', sub: 'Ice above, teeth below',
    water: { top: 0xa8ecf0, bottom: 0x1a5a80 }, sun: 1.6, sky: 0xe4f8ff, ground: 0x4a8aa0, floor: 0xd4e4ec,
    palette: [0xf08a9a, 0xf0b85a, 0x9a8af0, 0xf4e0a0, 0x5ad0c8, 0xe86a6a],
    theme: { rock: 0x7f9fb8, crust: [0xf0a0a8, 0xe8c070], moss: [0xc4e4f2, 0xf8feff], stem: 0x5a86a0, cap: 'ice', land: 'bergs', hang: 'ice', sky: 'ice',
      props: { branch: 0.1, tube: 0.12, fan: 0.12, rock: 0.22, crystal: 0.26, sponge: 0.1, anemone: 0.12 } },
    stage: { sub: 'Under the ice. Grow to go deeper', hint: 'Small fish live up here, big ones down deep.\nMind the ice overhead. The King waits on the bottom.',
      at: 0, spot: { coral: 120, spires: 14, rays: 13, hang: 15, water: { top: 0xaeeef0, bottom: 0x04203c } } },
    apex: { key: 'walrus', name: 'The Ice King', short: 'Ice King', size: 3.3, hp: 11, speed: 0.85, lunge: 2.75, tell: 0.7,
      phases: [['lunge', 'flurry'], ['flurry', 'charge', 'lunge']],
      intro: 'Kneel. Oh, no knees? Then swim lower.', rage: 'You CHIPPED it! My good tusk!', defeat: 'Fine. The crown was cold anyway.',
      spec: { shape: 'orca', body: 0x9a6248, belly: 0xd8a88a, fin: 0x7e4c38 } },
    fish: [
      { key: 'krill', name: 'Krill', rank: 0, shape: 'long', body: 0xf0707a, belly: 0xffd0c8, fin: 0xf09a9a, speed: 100, behavior: 'school', group: [4, 7], weight: 2.8 },
      { key: 'capelin', name: 'Capelin', rank: 0, shape: 'long', body: 0x8ac09a, belly: 0xf4fcf8, fin: 0x6aa888, speed: 130, behavior: 'skittish', weight: 1.7 },
      { key: 'icefish', name: 'Icefish', rank: 1, shape: 'long', body: 0xb4d8ec, belly: 0xf4fcff, fin: 0xd0ecf8, speed: 95, behavior: 'skittish', weight: 1.8 },
      { key: 'snailfish', name: 'Snailfish', rank: 1, shape: 'round', body: 0xf0a0b8, belly: 0xffe4ec, fin: 0xf8c0d0, speed: 70, behavior: 'cruise', weight: 1.7 },
      { key: 'combjelly', name: 'Comb Jelly', rank: 1, shape: 'jelly', style: 'comb', body: 0xc8f0ff, belly: 0xffffff, fin: 0x8ad8f8, glow: 0x2a6a80, speed: 35, behavior: 'jelly', weight: 0.9 },
      { key: 'arcticcod', name: 'Arctic Cod', rank: 2, shape: 'oval', body: 0xa88f5a, belly: 0xf4ecd4, fin: 0x8a7444, speed: 125, behavior: 'school', group: [2, 5], weight: 1.8 },
      { key: 'sculpin', name: 'Horned Sculpin', rank: 2, shape: 'fat', body: 0xa06a48, belly: 0xe8d0b0, fin: 0xc88a5a, speed: 115, behavior: 'hunter', weight: 0.9 },
      { key: 'eelpout', name: 'Eelpout', rank: 3, shape: 'eel', body: 0xc0a0b8, belly: 0xf0e0ea, fin: 0x9a7a98, speed: 90, behavior: 'cruise', weight: 1.4 },
      { key: 'puffin', name: 'Puffin', rank: 3, shape: 'oval', body: 0x2c3444, belly: 0xf8f8f4, fin: 0x3a4456, speed: 155, behavior: 'skittish', group: [1, 3], weight: 1.5 },
      { key: 'wolffish', name: 'Wolffish', rank: 4, shape: 'eel', body: 0x6a84a0, belly: 0xc8d4e0, fin: 0x4e6480, speed: 115, behavior: 'hunter', weight: 1.1 },
      { key: 'redfish', name: 'Rosefish', rank: 4, shape: 'oval', body: 0xf0603a, belly: 0xffd0b8, fin: 0xf48a5a, speed: 95, behavior: 'cruise', weight: 1.6 },
      { key: 'penguin', name: 'Penguin', rank: 5, shape: 'oval', body: 0x26324a, belly: 0xfaf8ee, fin: 0x34425c, speed: 185, behavior: 'skittish', group: [2, 4], weight: 1.7 },
      { key: 'skate', name: 'Thorny Skate', rank: 5, shape: 'disc', body: 0x8a9a98, belly: 0xe0e8e4, fin: 0x74868a, speed: 90, behavior: 'cruise', weight: 1.3 },
      { key: 'helmetjelly', name: 'Helmet Jelly', rank: 5, shape: 'jelly', style: 'crown', body: 0xe0405a, belly: 0xffc0c8, fin: 0xa01a3a, glow: 0x6a1020, speed: 30, behavior: 'jelly', weight: 0.9 },
      { key: 'halibut', name: 'Halibut', rank: 6, shape: 'disc', body: 0x7a8052, belly: 0xc8c4a0, fin: 0x666c44, speed: 95, behavior: 'cruise', weight: 1.4 },
      { key: 'toothfish', name: 'Toothfish', rank: 6, shape: 'long', body: 0x667a8c, belly: 0xc4d0d8, fin: 0x4c5e70, speed: 125, behavior: 'hunter', weight: 1 },
      { key: 'harpseal', name: 'Harp Seal', rank: 7, shape: 'round', body: 0xe4e8f0, belly: 0xffffff, fin: 0xc4ccd8, speed: 120, behavior: 'skittish', weight: 1.5 },
      { key: 'porbeagle', name: 'Porbeagle', rank: 7, shape: 'torpedo', body: 0x5a7088, belly: 0xf0f4f6, fin: 0x465a70, speed: 140, behavior: 'hunter', weight: 1 },
      { key: 'narwhal', name: 'Narwhal', rank: 8, shape: 'orca', body: 0x9aaaba, belly: 0xf4f6f8, fin: 0x74869a, speed: 105, behavior: 'cruise', group: [1, 2], weight: 1.5 },
      { key: 'leopardseal', name: 'Leopard Seal', rank: 8, shape: 'torpedo', body: 0x7a8898, belly: 0xe4e8ec, fin: 0x5c6a7a, speed: 150, behavior: 'hunter', weight: 1.1 },
      { key: 'beluga', name: 'Beluga', rank: 9, shape: 'orca', body: 0xe8f0f6, belly: 0xffffff, fin: 0xd0dee8, speed: 95, behavior: 'cruise', group: [1, 2], weight: 1.4 },
      { key: 'sleepershark', name: 'Greenland Shark', rank: 9, shape: 'torpedo', body: 0x6e7672, belly: 0xa4aaa4, fin: 0x565e5c, speed: 95, behavior: 'hunter', weight: 1 },
      { key: 'snowjelly', name: 'Snowflake Jelly', rank: 9, shape: 'jelly', style: 'ribs', body: 0xe8f4ff, belly: 0xffffff, fin: 0xa0c8f0, glow: 0x3a5a80, speed: 25, behavior: 'jelly', weight: 0.7 },
      { key: 'elephantseal', name: 'Elephant Seal', rank: 10, shape: 'round', body: 0x8a6e60, belly: 0xc4a890, fin: 0x6c5448, speed: 115, behavior: 'hunter', weight: 1 },
      { key: 'minke', name: 'Minke Whale', rank: 10, shape: 'orca', body: 0x4a5a6c, belly: 0xeef3f6, fin: 0x3c4a5a, speed: 100, behavior: 'cruise', weight: 1.3 },
      { key: 'killerwhale', name: 'Killer Whale', rank: 11, shape: 'orca', body: 0x1e2430, belly: 0xf8f8f4, fin: 0x181d28, speed: 145, behavior: 'hunter', weight: 1.1 },
      { key: 'bowhead', name: 'Bowhead Whale', rank: 11, shape: 'orca', body: 0x343c48, belly: 0x5a626c, fin: 0x282f3a, speed: 60, behavior: 'cruise', weight: 1 },
    ],
    levels: [
      { name: 'Floe Edge', sub: 'Where the ice breaks up', landmark: 'bergs', hang: 22, coral: 90, rocks: 1, weed: 0.3, spires: 6, rays: 13,
        water: { top: 0xb0f0f0, bottom: 0x2a7898 }, floor: 0xe4f0f4, mix: { penguin: 2, krill: 1.5 } },
      { name: 'Crystal Garden', sub: 'Ice flowers growing on the sea bed', landmark: 'crystals', hang: 14, coral: 160, rocks: 1, weed: 0.2, spires: 8, rays: 10,
        water: { top: 0x98e0f0, bottom: 0x1c6090 }, floor: 0xd8e8f4, mix: { icefish: 1.5, redfish: 1.5 } },
      { name: 'The Frozen Ship', sub: 'It never found the way through', landmark: 'wreck', hang: 16, coral: 90, rocks: 1.2, weed: 0.2, spires: 8, rays: 8,
        water: { top: 0x84ccdc, bottom: 0x144c70 }, floor: 0xc8d8e0, mix: { harpseal: 1.5, narwhal: 1.5 } },
      { name: 'Under the Shelf', sub: 'No light gets through: eat the glowing plankton to see further', landmark: 'arches', hang: 26, coral: 70, rocks: 1.6, weed: 0, spires: 14, rays: 2, dark: true,
        water: { top: 0x24587a, bottom: 0x041424 }, floor: 0x7c90a0, mix: { leopardseal: 1.4, beluga: 1.4 } },
      { name: 'The Blue Crack', sub: 'Walls of old ice, all the way down', landmark: 'icewall', hang: 14, coral: 70, rocks: 1, weed: 0, spires: 6, rays: 7,
        water: { top: 0x70c8e8, bottom: 0x0a3c70 }, floor: 0xb4c8d8, mix: { minke: 1.4, killerwhale: 1.2 } },
    ],
  },
  {
    // World 5, the last: night above, no light below. Nearly everything down here makes its own.
    key: 'deep', name: 'Midnight Trench', sub: 'If it glows, think twice',
    water: { top: 0x2a5aa8, bottom: 0x0a1440 }, sun: 0.7, sky: 0x1a2a50, ground: 0x1a2a50, floor: 0x5c5870,
    palette: [0x3ae8d0, 0xf05ac0, 0x8a6aff, 0xffa04a, 0x5aff9a, 0x4aa8ff],
    theme: { rock: 0x4c4a6c, crust: [0x3ad8c8, 0xd05ac8], moss: [0x1f6a72, 0x35c8b0], stem: 0x2c2c4e, cap: 'glow', land: 'none', hang: null, sky: 'night', glow: true,
      props: { rock: 0.2, tubeworm: 0.24, glowcoral: 0.3, glowfan: 0.16, sponge: 0.1 } },
    stage: { sub: 'Night above, nothing but glow below. Grow to go deeper', hint: 'Small fish live up here, big ones down deep.\nFollow the lights. Not all of them are friendly.',
      at: 1, spot: { coral: 170, spires: 16, rays: 7, water: { top: 0x2c62b4, bottom: 0x05061e } } },
    apex: { key: 'kraken', name: 'The Kraken', short: 'Kraken', size: 3.7, hp: 13, speed: 0.85, lunge: 2.9, tell: 0.65,
      phases: [['lunge', 'charge'], ['flurry', 'charge', 'lunge'], ['flurry', 'charge']],
      intro: 'Ten arms. No waiting.', rage: 'I will need a bigger plate. No. Smaller.', defeat: 'The deep... will remember... you...',
      spec: { shape: 'torpedo', body: 0xb03048, belly: 0xf0907a, fin: 0x8a2038 } },
    fish: [
      { key: 'bristlemouth', name: 'Bristlemouth', rank: 0, shape: 'long', body: 0x7a86c0, belly: 0xd0dcf8, fin: 0x94a4d8, speed: 120, behavior: 'school', group: [4, 7], weight: 2.6 },
      { key: 'lanternfish', name: 'Lanternfish', rank: 0, shape: 'oval', body: 0x5a9ae0, belly: 0xe0f0ff, fin: 0x90c0f0, speed: 110, behavior: 'school', group: [3, 5], weight: 2 },
      { key: 'hatchetfish', name: 'Hatchetfish', rank: 1, shape: 'disc', body: 0x90a8c4, belly: 0xf4faff, fin: 0xa8c0dc, speed: 85, behavior: 'cruise', weight: 1.8 },
      { key: 'dumbo', name: 'Dumbo Octopus', rank: 1, shape: 'round', body: 0xf0906a, belly: 0xffd0b0, fin: 0xf4a88a, speed: 65, behavior: 'skittish', weight: 1.7 },
      { key: 'ghostjelly', name: 'Ghost Jelly', rank: 1, shape: 'jelly', style: 'ribs', body: 0x7af0e0, belly: 0xe0fffa, fin: 0x3ac0c8, glow: 0x1a7a80, speed: 35, behavior: 'jelly', weight: 0.9 },
      { key: 'barreleye', name: 'Barreleye', rank: 2, shape: 'oval', body: 0x5a6a8c, belly: 0x9ab0d0, fin: 0x48587c, speed: 80, behavior: 'cruise', weight: 1.6 },
      { key: 'viperfish', name: 'Viperfish', rank: 2, shape: 'long', body: 0x3a6a94, belly: 0x90b8d8, fin: 0x5a8ab4, speed: 140, behavior: 'hunter', weight: 1 },
      { key: 'dragonfish', name: 'Dragonfish', rank: 3, shape: 'eel', body: 0x4a3a68, belly: 0x8a74a8, fin: 0x6a5890, speed: 135, behavior: 'hunter', weight: 1 },
      { key: 'glasssquid', name: 'Glass Squid', rank: 3, shape: 'round', body: 0xa8d8e8, belly: 0xf0fcff, fin: 0xc0e4f0, speed: 90, behavior: 'skittish', group: [1, 3], weight: 1.7 },
      { key: 'anglerfish', name: 'Anglerfish', rank: 4, shape: 'fat', body: 0x6a4a5c, belly: 0x9a7484, fin: 0x54384a, speed: 100, behavior: 'hunter', weight: 1.1 },
      { key: 'grenadier', name: 'Rattail', rank: 4, shape: 'long', body: 0x8a80b0, belly: 0xd8d0ec, fin: 0x6c6296, speed: 105, behavior: 'cruise', group: [1, 3], weight: 1.6 },
      { key: 'gulper', name: 'Gulper Eel', rank: 5, shape: 'eel', body: 0x4c4070, belly: 0x7a6a9c, fin: 0x625490, speed: 110, behavior: 'hunter', weight: 1.1 },
      { key: 'blobfish', name: 'Blobfish', rank: 5, shape: 'round', body: 0xe8a0a4, belly: 0xffd4d0, fin: 0xd8888e, speed: 50, behavior: 'cruise', weight: 1.6 },
      { key: 'firejelly', name: 'Firework Jelly', rank: 5, shape: 'jelly', style: 'crown', body: 0xff7a5a, belly: 0xfff0a0, fin: 0xe03a8a, glow: 0x902a50, speed: 30, behavior: 'jelly', weight: 0.9 },
      { key: 'vampiresquid', name: 'Vampire Squid', rank: 6, shape: 'round', body: 0xa02a34, belly: 0xd86a5a, fin: 0x841e2c, speed: 100, behavior: 'cruise', weight: 1.5 },
      { key: 'fangtooth', name: 'Fangtooth', rank: 6, shape: 'fat', body: 0x5a4a44, belly: 0x8a7468, fin: 0x463832, speed: 125, behavior: 'hunter', weight: 1.1 },
      { key: 'coelacanth', name: 'Coelacanth', rank: 7, shape: 'fat', body: 0x3e6aa0, belly: 0x8ab0d4, fin: 0x305688, speed: 85, behavior: 'cruise', weight: 1.4 },
      { key: 'frilledshark', name: 'Frilled Shark', rank: 7, shape: 'eel', body: 0x6a5a5c, belly: 0xa0908c, fin: 0x524446, speed: 125, behavior: 'hunter', weight: 1 },
      { key: 'nautilus', name: 'Giant Nautilus', rank: 8, shape: 'round', body: 0xf8ecd4, belly: 0xffffff, fin: 0xe89a6a, speed: 60, behavior: 'cruise', weight: 1.4 },
      { key: 'lancetfish', name: 'Lancetfish', rank: 8, shape: 'long', body: 0x8aa4b8, belly: 0xe4f0f8, fin: 0x4a6484, speed: 145, behavior: 'hunter', weight: 1 },
      { key: 'swallower', name: 'Black Swallower', rank: 9, shape: 'fat', body: 0x54486a, belly: 0xa890b0, fin: 0x6c5e88, speed: 75, behavior: 'cruise', weight: 1.4 },
      { key: 'sixgill', name: 'Sixgill Shark', rank: 9, shape: 'torpedo', body: 0x5a6a5c, belly: 0xa4b0a0, fin: 0x465448, speed: 120, behavior: 'hunter', weight: 1 },
      { key: 'moonveil', name: 'Phantom Jelly', rank: 9, shape: 'jelly', style: 'veil', body: 0x8a3a5a, belly: 0xe08aa0, fin: 0x702040, glow: 0x5a1a3a, speed: 22, behavior: 'jelly', weight: 0.7 },
      { key: 'plesiosaur', name: 'Lost Plesiosaur', rank: 10, shape: 'orca', body: 0x4a8a88, belly: 0xc0dcc8, fin: 0x3a706e, speed: 105, behavior: 'cruise', weight: 1.2 },
      { key: 'bigsquid', name: 'Colossal Squid', rank: 10, shape: 'torpedo', body: 0xd0506a, belly: 0xf4b0b0, fin: 0xb03a56, speed: 135, behavior: 'hunter', weight: 1 },
      { key: 'dunkle', name: 'Dunkleosteus', rank: 11, shape: 'fat', body: 0x5a6a5a, belly: 0xa8a488, fin: 0x485848, speed: 125, behavior: 'hunter', weight: 1.1 },
      { key: 'beakedwhale', name: 'Beaked Whale', rank: 11, shape: 'orca', body: 0x7a7470, belly: 0xc0b8b0, fin: 0x5e5854, speed: 75, behavior: 'cruise', weight: 1 },
    ],
    levels: [
      { name: 'Glow Garden', sub: 'The coral lights itself', landmark: 'glow', coral: 240, rocks: 0.6, weed: 0, spires: 8, rays: 6,
        water: { top: 0x2a5aa8, bottom: 0x0c1a50 }, floor: 0x6c6684, mix: { lanternfish: 1.5, dumbo: 1.5 } },
      { name: 'Smoker Field', sub: 'Chimneys of hot black water', landmark: 'vents', coral: 150, rocks: 1.2, weed: 0, spires: 12, rays: 4,
        water: { top: 0x264a98, bottom: 0x0c1038 }, floor: 0x5c5470, mix: { anglerfish: 1.4, blobfish: 1.5 } },
      { name: 'Whale Fall', sub: 'A feast that lasts a hundred years', landmark: 'bones', coral: 110, rocks: 1, weed: 0, spires: 10, rays: 4,
        water: { top: 0x20448c, bottom: 0x080e34 }, floor: 0x58546c, mix: { coelacanth: 1.5, gulper: 1.4 } },
      { name: 'Lights Out', sub: 'Eat the glowing plankton to see further', landmark: 'barren', coral: 60, rocks: 1.6, weed: 0, spires: 14, rays: 0, dark: true,
        water: { top: 0x141f50, bottom: 0x03040f }, floor: 0x45425a, mix: { lancetfish: 1.4, nautilus: 1.4 } },
      { name: 'The Drowned City', sub: 'Someone lived here before the Kraken', landmark: 'ruins', coral: 120, rocks: 0.8, weed: 0, spires: 6, rays: 4,
        water: { top: 0x24509c, bottom: 0x0a0c30 }, floor: 0x605a78, mix: { dunkle: 1.3, plesiosaur: 1.4 } },
    ],
  },
];

// ---------- The skill tree ----------
// Three branches, each a web of 10 nodes on a 3-column grid (col -1, 0, 1; row 0 at the top): a spine down the
// middle with side nodes branching off it. A node opens once you own ANY one of the nodes in its `needs`, so paths
// split and join again. Its cost goes by its row (ROW_COST). Points come from levels (1 each), pearls (1 per 5) and
// apexes (1 each): about 10 a world, against about 23 to fill a single branch, so each world you pick a direction.
// The portal resets the tree (you keep a skill or two), so the next world can try another.
// mods: numbers multiply speed, reach, growth, boostRecharge (time), boostTime, boostSpeed, variants, notice, chase,
// stun, oysterOpen, pearlMul; and add to shields, gulps, secondWind, refund, comboGap, comboMax, apexDamage,
// boostCharges, regrow (seconds). true switches a power on. icon: a glyph from ui.js.
const ROW_COST = [1, 1, 2, 3, 4];
const SKILLS = [
  { key: 'scales', name: 'Scales', color: '#4fe07a', emblem: 'target', blurb: 'Survive', nodes: [
    { id: 'camouflage', name: 'Camouflage', row: 0, col: 0, needs: [], icon: 'eye', desc: 'Hunters notice you 35% later', mods: { notice: 0.65 } },
    { id: 'toughSkin', name: 'Tough Skin', row: 1, col: -1, needs: ['camouflage'], icon: 'shield', desc: 'Stings and pinches stun you half as long', mods: { stun: 0.5 } },
    { id: 'inkCloud', name: 'Ink Cloud', row: 1, col: 1, needs: ['camouflage'], icon: 'cloud', desc: 'When a hunter starts to chase you, a puff of ink makes it lose you (every 10 s)', mods: { ink: true } },
    { id: 'oysterProof', name: 'Oyster Proof', row: 2, col: -1, needs: ['toughSkin'], icon: 'shell', desc: 'Oysters can\'t catch you, whatever your size', mods: { oysterProof: true } },
    { id: 'spines', name: 'Spines', row: 2, col: 0, needs: ['toughSkin', 'inkCloud'], icon: 'spikes', desc: 'Once per level, a bite on you gets spat out', mods: { shields: 1 } },
    { id: 'mimic', name: 'Mimic', row: 2, col: 1, needs: ['inkCloud'], icon: 'rock', desc: 'Hunters ignore you while you hold still', mods: { mimic: true } },
    { id: 'slippery', name: 'Slippery', row: 3, col: -1, needs: ['oysterProof', 'spines'], icon: 'drop', desc: 'Hunters give up 40% sooner', mods: { chase: 0.6 } },
    { id: 'shellUp', name: 'Shell Up', row: 3, col: 1, needs: ['spines', 'mimic'], icon: 'bubble', desc: 'Start every level with one more shield', mods: { shields: 1 } },
    { id: 'regrow', name: 'Regrow', row: 4, col: -1, needs: ['slippery'], icon: 'regrow', desc: 'A used shield grows back after 45 s', mods: { regrow: 45 } },
    { id: 'secondWind', name: 'Second Wind', row: 4, col: 0, needs: ['slippery', 'shellUp'], icon: 'heart', desc: 'Once per world, survive being eaten', mods: { secondWind: 1 } },
  ] },
  { key: 'jaws', name: 'Jaws', color: '#ff5a4a', emblem: 'skull', blurb: 'Hunt', nodes: [
    { id: 'bigMouth', name: 'Big Mouth', row: 0, col: 0, needs: [], icon: 'mouth', desc: 'Bite from 20% further away', mods: { reach: 1.2 } },
    { id: 'glutton', name: 'Glutton', row: 1, col: -1, needs: ['bigMouth'], icon: 'bowl', desc: '+25% growth from every bite', mods: { growth: 1.25 } },
    { id: 'pearlDiver', name: 'Pearl Diver', row: 1, col: 1, needs: ['bigMouth'], icon: 'pearl', desc: 'Oysters stay open 60% longer, and pearls count double', mods: { oysterOpen: 1.6, pearlMul: 2 } },
    { id: 'frenzy', name: 'Frenzy', row: 2, col: -1, needs: ['glutton'], icon: 'star', desc: 'Combos last 1 s longer and go up to ×12', mods: { comboGap: 1, comboMax: 4 } },
    { id: 'sharpTeeth', name: 'Sharp Teeth', row: 2, col: 0, needs: ['glutton', 'pearlDiver'], icon: 'tooth', desc: '+1 damage on every bite on an apex', mods: { apexDamage: 1 } },
    { id: 'magnet', name: 'Magnet', row: 2, col: 1, needs: ['pearlDiver'], icon: 'magnet', desc: 'Pearls, power-ups and shards are pulled towards you', mods: { magnet: true } },
    { id: 'ironJaw', name: 'Iron Jaw', row: 3, col: -1, needs: ['frenzy', 'sharpTeeth'], icon: 'jaw', desc: 'Spiny fish don\'t sting, and puffed-up puffers are still food', mods: { ironJaw: true } },
    { id: 'shardSense', name: 'Shard Sense', row: 3, col: 1, needs: ['sharpTeeth', 'magnet'], icon: 'compass', desc: 'An arrow at the edge of the screen points to the level\'s shard', mods: { shardSense: true } },
    { id: 'treasureNose', name: 'Treasure Nose', row: 4, col: 1, needs: ['shardSense'], icon: 'gem', desc: 'Rare fish show up 2.5× as often', mods: { variants: 2.5 } },
    { id: 'gulp', name: 'Gulp', row: 4, col: 0, needs: ['ironJaw', 'shardSense'], icon: 'gulp', desc: 'Once per level, swallow a fish one size bigger than you', mods: { gulps: 1 } },
  ] },
  { key: 'fins', name: 'Fins', color: '#ffd23b', emblem: 'bolt', blurb: 'Speed', nodes: [
    { id: 'fastFins', name: 'Fast Fins', row: 0, col: 0, needs: [], icon: 'fin', desc: '+12% swim speed', mods: { speed: 1.12 } },
    { id: 'quickCharge', name: 'Quick Charge', row: 1, col: -1, needs: ['fastFins'], icon: 'gauge', desc: 'Boost recharges 30% faster', mods: { boostRecharge: 0.7 } },
    { id: 'slipstream', name: 'Slipstream', row: 1, col: 1, needs: ['fastFins'], icon: 'wind', desc: 'Boosts are 25% faster', mods: { boostSpeed: 1.25 } },
    { id: 'doubleDash', name: 'Double Dash', row: 2, col: -1, needs: ['quickCharge'], icon: 'double', desc: 'Hold two boost charges', mods: { boostCharges: 1 } },
    { id: 'longBoost', name: 'Long Boost', row: 2, col: 0, needs: ['quickCharge', 'slipstream'], icon: 'arrow', desc: 'Boosts last 60% longer', mods: { boostTime: 1.6 } },
    { id: 'wake', name: 'Wake', row: 2, col: 1, needs: ['slipstream'], icon: 'wave', desc: 'Boosting past a fish knocks it out for a moment', mods: { wake: true } },
    { id: 'afterburn', name: 'Afterburn', row: 3, col: -1, needs: ['doubleDash', 'longBoost'], icon: 'flame', desc: 'Each bite during a boost gives back a third of the charge', mods: { refund: 0.35 } },
    { id: 'ghostFin', name: 'Ghost Fin', row: 3, col: 1, needs: ['longBoost', 'wake'], icon: 'ghost', desc: 'For 2 s after a boost, hunters can\'t see you', mods: { ghostFin: true } },
    { id: 'jetStream', name: 'Jet Stream', row: 4, col: -1, needs: ['afterburn'], icon: 'jet', desc: '+15% swim speed', mods: { speed: 1.15 } },
    { id: 'torpedo', name: 'Torpedo', row: 4, col: 0, needs: ['afterburn', 'ghostFin'], icon: 'torpedo', desc: 'While boosting you can eat fish your own size', mods: { torpedo: true } },
  ] },
];
// Owning both nodes unlocks a bonus.
const COMBOS = [
  { key: 'frenzyFuel', name: 'Feeding Frenzy', needs: ['quickCharge', 'frenzy'], desc: 'Every ×5 combo refills your boost' },
  { key: 'ghost', name: 'Ghost', needs: ['fastFins', 'camouflage'], desc: 'While boosting, hunters lose track of you' },
  { key: 'sharkSkin', name: 'Shark Skin', needs: ['glutton', 'toughSkin'], desc: 'Spiny fish never sting you and give ×3 growth' },
  { key: 'hoarder', name: 'Hoarder', needs: ['treasureNose', 'spines'], desc: 'Eating a golden fish regrows a used shield' },
];

// ---------- Classes: the kind of fish you start as ----------
// You start as a young one (tier 1) whatever you are. mods work like skill mods; free: a skill you start with (and
// keep through portals); unlock: what opens it up (best level reached, beating an apex, opening a portal).
// pvp: its mods and description in online matches (all four are open there), tuned so none dominates.
// spec: how it looks.
const CLASSES = [
  { key: 'shark', name: 'Shark', desc: 'An all-rounder with a bigger bite', mods: { reach: 1.12 }, free: null, unlock: null,
    pvp: { mods: { reach: 1.08 }, desc: 'An all-rounder with a slightly bigger bite' },
    spec: { shape: 'torpedo', body: 0x3f86d6, belly: 0xf4f9ff, fin: 0x2c5f9e, eye: 1.2, dorsal: 1.7 } },
  { key: 'barracuda', name: 'Barracuda', desc: '+20% speed and a quicker boost, but a smaller bite', mods: { speed: 1.2, boostRecharge: 0.8, reach: 0.85 }, free: 'fastFins',
    pvp: { mods: { speed: 1.15, boostRecharge: 0.8, reach: 0.85 }, desc: '+15% speed and a quicker boost, but a smaller bite' },
    unlock: { level: 3, text: 'Reach level 3' },
    spec: { shape: 'torpedo', body: 0x8fa3b4, belly: 0xeef4f8, fin: 0x4f6a7c, stripe: 0x34495a, stripes: [-0.3, -0.15, 0, 0.15], eye: 1.3, teeth: true } },
  { key: 'orca', name: 'Orca', desc: 'Tough: survives one bite per level, but 13% slower', mods: { speed: 0.87, shields: 1 }, free: 'camouflage',
    pvp: { mods: { speed: 0.93, reach: 1.05, shields: 1, regrow: 40 }, desc: 'A shield that spits out one bite and regrows after 40 s, but 7% slower' },
    unlock: { apex: true, text: 'Beat the reef\'s apex' },
    spec: { shape: 'orca', body: 0x16181d, belly: 0xf4f6f8, fin: 0x16181d, eye: 0.9, dorsal: 2.2, patch: true } },
  { key: 'swordfish', name: 'Swordfish', desc: 'Spear: eats fish its own size while boosting. The fastest boost, but a slow recharge', mods: { boostSpeed: 1.3, boostRecharge: 1.35, torpedo: true }, free: null,
    pvp: { mods: { boostSpeed: 1.2, boostRecharge: 1.45, torpedo: true }, desc: 'Spear: eats sea fish its own size while boosting (not players), but its boost recharges slowly' },
    unlock: { portal: true, text: 'Open a portal' },
    spec: { shape: 'torpedo', body: 0x3b5f8f, belly: 0xdde8f2, fin: 0x2a4670, eye: 1.3, bill: true, dorsal: 1.4 } },
];

// ---------- PvP: online rooms of up to 8 fish ----------
// Sizes go from 1 to 5 (tiers): the meter fills perTier for each size up. Eating another player scores eatPoints ×
// their size², and the leader (wearing the crown) is worth crown × as much. In Most Points you come back respawn
// seconds after being eaten, at the same size, somewhere away from bigger fish, safe for safe seconds.
// rain: Power-up rain makes bubbles this many times as frequent, with up to this many at once.
// stateHz / snapHz: how often each player sends its fish, and how often the host sends the sea.
const PVP = {
  max: 8, tiers: 5, perTier: 20, eatPoints: 300, eatGrow: 12, crown: 2, respawn: 3, safe: 2, rain: 3, countdown: 3,
  stateHz: 20, snapHz: 12,
  modes: { lfs: 'Last Fish Standing', points: 'Most Points' },
  times: [0, 180, 300, 600],          // seconds; 0 = no time limit
  targets: [10000, 15000],            // Most Points with no time limit: first to this score
  // Tail bites: a fish your size or bigger can be bitten on its tail (the back of its body, like an apex): it loses
  // take meter and you gain it (x small if you're the smaller one), plus points x its size. again: seconds before the
  // same fish can bite the same tail again.
  nip: { take: 5, small: 1.6, points: 150, again: 0.7 },
  seas: ['reef', 'kelp', 'open', 'ice', 'deep'],
  botNames: ['Bubbles', 'Finn', 'Coral', 'Nemo-ish', 'Gill', 'Snapper', 'Kelpie', 'Murk'],
};
