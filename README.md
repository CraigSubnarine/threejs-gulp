# threejs-gulp

**Gulp!**: a fish-eat-fish game on a plain 2D canvas (it started out in three.js; the repo keeps the old name so the link doesn't change). You're a small fish: eat smaller fish to grow, and stay away from bigger ones. You swim side-on through a layered sea: illustrated fish drawn in code, outlined play-plane rocks and wrecks, and a reef behind that fades into the water.

No build step and no game engine: every fish and coral is drawn in code, and the sounds are synthesized, with a few real hit sounds in `assets/sound` (Kenney, CC0).

- **Play:** https://craigsubnarine.github.io/threejs-gulp/
- **Repo:** https://github.com/CraigSubnarine/threejs-gulp
- **Run locally:** the `gamedev` preview server at http://localhost:8765/threejs-gulp/ (or `node tools/server.js` from a script)
- **Controls:**
  - **Phone:** touch anywhere and drag, like a joystick. The further you drag, the faster you swim. Tap **BOOST** (bottom right) for a burst of speed. It plays upright or sideways (landscape fills the screen, with a slimmer HUD).
  - **Computer:** the fish follows the mouse, or use the arrow keys or WASD. Click or press Space to boost.
  - **Boost:** about half a second at 2.3× speed, the way you're steering. The button's ring then refills like a clock over 4 s, and it glows when it's ready (`BOOST` in `data.js`).
  - **Pause:** the top-right button, or Esc / P.
  - **Zoom:** Settings has Close / Normal / Far for how much of the sea the camera shows (`ZOOM` in `data.js`). Between levels the camera only pulls back a little (`CAMERA.widen`), then the new level eases out the rest of the way.
- **Status:** five worlds are built, each behind the last one's portal: the Sunny Reef, the Kelp Forest, the Open Sea, the Frozen Sea and the Midnight Trench. The reef has:
  - **The sea:** 5 levels in a sea 3× wider than before, with rocks to corner fish against.
  - **Things to find:** oysters with pearls, power-up bubbles, and a shard hidden in a wreck on every level.
  - **The boss:** the Giant Moray, in level 5's wreck.
  - **The portal:** with all 5 shards it opens to another world's ocean.
  - **You:** a hexagon skill tree and four starters (Shark, Barracuda, Orca, Swordfish).

  **Worlds 2-5** are deep stages of their own, each with its own fish, jellyfish, scenery, sky and boss: see "The continuous seas" and "Worlds 3 to 5" below.
- **The feedback flag** is on every screen, during play too: it pauses the game and opens the suggestion form (`js/arcade.js`).

## How it plays

- **The food chain:** every fish has a tier, from 0 (tiny fry) to 3. You start each level at tier 1. You can eat fish below your tier, fish above it eat you, and fish at your tier just bump into you.
  - The bar at the top shows each of the zone's fish: green means food, red means danger.
- **Growing:** eating fills your meter. You grow a tier at each third, and the camera pulls back so you can see more. A full meter clears the level.
- **Keeping your size (the size ladder):** every species in a zone has a size rank, from minnows (0) up to bull sharks (11). Each level shows a window of the ladder, two ranks higher than the level before.
  - When a level clears, the camera pulls back while you stay the same size. The fish you could eat at the end are still there in the next level and still food: the parrotfish you outgrew in level 1 are snacks in level 2. New bigger species join on top that you can't eat yet, and the tiniest drop out.
  - Under the hood, every level is built at the same scale. The game rescales everything by 200/70 behind the fade (one level = two ranks), so the numbers never blow up.
- **Early growth is quick:** a tiny fish gives 1.75 growth, so about 12 bites to your first size-up. While you're at your smallest, 70% of what spawns is food.
- **One life:** if a bigger fish catches you, the run is over, unless a skill or a shield saves you.
- **A wide sea:** about 7 screens across. Rock pillars and arches stand on the play plane: you and the fish can't swim through them, so a fleeing fish can be cornered against one (calm fish swim round them or turn back; panicking ones don't). Arches are tall (never two in a row), and the bottom of each leg is a **cracked door** (sandy and blotchy): boost into it to smash through and cut straight under the arch, instead of swimming over the top.
- **Oysters** (2 per level) sit on the sea floor:
  - **The cycle:** each one opens to show a pearl, shivers, then snaps shut.
  - **Pearls:** a white pearl is worth 500 × the level and a black one 2,500 × the level.
  - **The snap:** while you're small it eats you; bigger, it pinches.
  - **Bonus points:** every 5 pearls give a bonus skill point.
- **Power-ups** drift down in bubbles about every 20 s:
  - **Shock:** fish near you go limp.
  - **Shrink:** fish one size bigger than you become food for 6 s.
  - **Rush:** you swim 50% faster.
  - **Bubble Shield:** you survive the next bite.
- **Shards and the portal:**
  - **Finding them:** each level hides *its own* shard (the level card says which, e.g. "Shard 2 of 5 is hidden in a wreck here") in a wreck, out in the wide sea (a different place each run). It glints once you're close.
  - **With all five:** they make an orb, and beating the world's apex opens a **portal** to another world's ocean (the reef's portal leads to the Kelp Forest; after the Midnight Trench they loop round, recoloured and faster).
  - **Keeping skills:** at the portal you keep 1 skill, plus 1 per 10 pearls found in that world (up to 3). Your size, tree and shards start over.
  - **Missing shards:** the portal stays dark and the world replays, faster, keeping the shards you found.
- **Combos:** eats less than 1.5 s apart multiply the points (up to ×8).
- **The Sunny Reef** has 5 levels, each its own spot with its own colours, prop mix, fish mix and a landmark built in code:
  1. Coral Garden
  2. Sandy Shallows
  3. Shipwreck Cove
  4. Arch Rocks
  5. The Drop-off

  After level 5 comes the apex, then the portal (or another lap of the reef, if you're missing shards).
- **The apex predator (the Giant Moray):** a long, rippling serpent. Filling level 5's meter wakes it in its own rock with three holes, on the other side of the sea from the wreck (so the shard stays easy to reach). An arrow points the way, and the other fish clear off.
  - **Its tail is where you bite it.** Each bite takes 1 health, and boosting into it takes 2 (the boost button works during the fight; it used not to).
  - **Its jaws** (the front 40% of its body) eat you, unless a shield or Second Wind saves you.
  - **How it fights:** it hides in one of its rock's three holes. That hole shakes and bubbles with a red "!", then it strikes out at you, stays stretched out for about 2 s (its tail still in the hole: bite it there), and pulls back in.
  - **Phase 2:** at half health it gets angry, moves faster, and sometimes strikes from two holes in a row.
  - **Beating it** pays 3,000 × the level, plus a bonus skill point.
  - It's data plus an attack library (`apex` in `data.js`, `APEX_ATTACKS`). Chasing apexes use `lunge`/`flurry`; lair apexes (`lair: true`) use `ambush`/`double`.
- **The reef's fish (25 species, smallest first):**

  | Ranks | Species |
  |---|---|
  | 0-1 | minnows, gobies, butterflyfish, damselfish, pufferfish (they swell into a danger when you're close) |
  | 2-3 | parrotfish, triggerfish, groupers, snappers |
  | 4-5 | angelfish, moray eels, wrasse, jacks |
  | 6-7 | reef sharks, tarpon, goliath groupers, bumpheads |
  | 8-9 | giant trevally, humphead wrasse, tiger sharks, sunfish |
  | 10-11 | whale sharks, sawfish, bull sharks, oarfish |

  Every level has at least one hunter bigger than you. A red "!" means one is chasing you; it gives up after a few seconds.
- **The Kelp Forest (world 2):** its fish are listed under "The continuous seas". (The level-by-level version, which online
  play and `tools/playtest.js` still use, has five landmarks: Kelp Edge, Urchin Rocks, The Canopy, Urchin Barren, The Deep Stand.)
  - **Jellyfish** (`behavior: 'jelly'`) drift in slow pulses. They can't be eaten at any size, and touching one stings: a 1 s stun and a shove (`JELLY` in `data.js`; Tough Skin halves it). They get their own pink chip on the food chain bar.
  - **The Great White** is a chasing apex like the old Barracuda (circle, lunge, and a flurry in phase 2), plus a **charge**: it swims off the side of the screen, a "!" shows at the edge, then it charges straight across at your height.
- **Worlds 3 to 5:** 24 fish and 3 jellyfish each, two of every size, plus a boss with its own lines.

  | World | Looks like | Boss |
  |---|---|---|
  | 3. Open Sea | bright blue water, golden weed hanging from the surface, sea mounts, a sailing ship on the horizon | Old Barnacle, a sperm whale (10 health) |
  | 4. Frozen Sea | ice floes overhead, snow-capped rocks, ice crystals, a pink sky with northern lights | The Ice King, a walrus (11 health) |
  | 5. Midnight Trench | a moonlit night, glowing coral, smoking vents, tube worms; many fish carry lights | The Kraken, a giant squid (13 health, three phases) |

  - **A new sea** needs an entry in `ZONES` (`js/data.js`: fish, five level spots, the stage's look, the boss) and an outline per fish in `js/looks2.js`. Its `theme` picks the rocks, props, sky, horizon and what hangs from the surface.
- **Rare variants (8%):**

  | Variant | Effect |
  |---|---|
  | Golden | ×5 points |
  | Spiny | stings you for a moment, but gives ×2 growth |
  | Speedy | fast and jumpy, ×2 points |
  | Giant | one size bigger |
- **Skill tree:** three dark panels, Scales (green, survive), Jaws (red, hunt) and Fins (yellow, speed). Each is a web of 10 glowing hexagons under its emblem. On a phone held upright the panels are tabs, with smaller hexagons, so the tree, a tapped skill's description and the Learn and Next buttons fit on one screen.
  - **Unlocking:** a node opens once you own *any* node joined to it above, so paths split and join again. Cost goes by row (1, 1, 2, 3, 4).
  - **Points:** 1 per level, 1 per 5 pearls and 1 per apex, about 10 a world. A branch costs about 23 and the tree about 70, so each world you pick a direction. Unspent points carry over.
  - **Capstones:** Second Wind, Gulp, Torpedo.
  - **New skills:**
    - **Scales:** Ink Cloud, Oyster Proof, Mimic, Shell Up, Regrow.
    - **Jaws:** Pearl Diver, Sharp Teeth, Magnet, Iron Jaw, Shard Sense.
    - **Fins:** Slipstream, Double Dash, Wake, Ghost Fin, Jet Stream.
  - **Combos:** owning a pair across two branches unlocks a bonus: Feeding Frenzy, Ghost, Shark Skin, Hoarder.
- **Starters**, picked on the main menu (you're always a young one, tier 1):

  | Starter | What it's like | Unlock |
  |---|---|---|
  | Shark | all-rounder with a bigger bite | open from the start |
  | Barracuda | fast, with a quick boost, but a small bite (starts with Fast Fins) | reach level 3 |
  | Orca | survives a bite each level, but slower (starts with Camouflage) | beat the reef's apex |
  | Swordfish | Spear: eats fish its own size while boosting; the fastest boost, but a slow recharge | open a portal |

## Play online (PvP, up to 8 fish)

- **Rooms:** Play online, pick a name, then **Create a room** (you get a 5-letter code to share) or **Join** with a friend's code.
- **The lobby:**
  - Everyone picks a fish; all four are open online, with PvP tuning.
  - The host sets the **mode**, the **time limit** (off / 3 / 5 / 10 min), the score to win (10,000 or 15,000, for Most Points with no time limit), the **sea** (any of the five) and **Power-up rain**.
  - The host can **add bots** to fill seats, so you can try it alone. A match needs 2-8 fish.
- **The match:** everyone starts small, spread out, after a 3-2-1 countdown, in one level of the chosen sea, with its rocks, arch doors, oysters and power-ups.
  - **Sizes 1-5:** grow by eating. Bigger players eat smaller ones; the same size just bumps.
  - **Eating a player** scores 300 × their size² (a size-4 fish is worth 4,800), plus a big meal.
  - **Crown bounty:** the leader wears a gold crown and is worth double.
  - **Tail bites:** a player your size or bigger can be bitten on the tail (the back of its body, like an apex; its jaws are the front 40%). Each bite moves a quarter of a size from them to you (×1.6 if you're the smaller one) and scores 150 × their size. Head to head, you just bump.
- **Last Fish Standing:** eaten means out, and you watch the others (tap to switch who). The last fish wins; with a time limit, the biggest survivor wins when time's up.
- **Most Points:** eaten means back in 3 s at **the same size**, at a random spot away from bigger fish, keeping your points. The most points when time's up wins (or the first to the target, with no time limit).
- **On screen:**
  - a live scoreboard (top 3 plus you)
  - a kill feed
  - name tags with sizes
  - edge arrows to power-up bubbles and the nearest pearls
  - power-up indicators on every fish: a shield bubble, Rush's blue glow, purple shrunk fish, sparks over stunned ones
- **Power-ups online:**
  - Shock also zaps nearby players (a 1.5 s stun).
  - **Power-up rain** drops bubbles 3× as often, up to 3 at once.
- **Afterwards:** the results show place, points and fish eaten. The host's **Rematch** takes everyone back to the lobby.
- **How it works (engineering):**
  - The match runs browser to browser over **WebRTC** data channels, with the host as the hub.
  - Supabase Realtime (the Arcade's shared project) is used only to find each other: presence for who's in the room, and a two-message connection handshake. (The free plan allows only 100 Realtime messages a second for the whole project.)
  - Each player moves their own fish and sends it 20× a second. The host runs the sea fish, bubbles, bites between players, the timer and the crown, and sends each guest the sea around it 12× a second.
  - Eating a sea fish, grabbing a bubble or a pearl is claimed by whoever did it, and the host settles ties. Bots run on the host.
  - Code: `js/net.js` (rooms), `js/pvp.js` (lobby and match), and the PvP rules in `js/rules.js`.
  - **When a direct connection is blocked** (some routers and networks block them; Craig's two PCs on different networks did), the player falls back to a **relay** after 7 s. Their match messages then go through a private Supabase channel with the host. It updates 6 times a second instead of 20, so it's a little less smooth. The lobby marks them "via relay".
  - The project's message cap allows up to 3 relayed players per room. If bigger rooms need it, add a real TURN server (Cloudflare's free tier, through a small Edge Function).
  - `node tools/pvp-test.js --relay` runs the whole match test through the relay.

## Replay and competition hooks

- A score, always: points per fish × combo, plus a clear bonus per level. Your best score is saved, with the size you reached (the leaderboard shows it too: `size 7/12`, sent as the score's `seed` text).
- Seeded spawns: each run has a seed, and the same seed gives the same sea and rare fish (ready for a Daily Dive and leaderboards).
- Build variety: 4 starters × a branching skill tree you can only partly fill, reset at each portal except the skills you keep.
- Exploration: shards in wrecks, pearls in oysters, power-ups, and a different wreck spot every run.
- Leaderboard and accounts (2026-11-16): optional Google sign-in through the Arcade's shared backend (`js/arcade.js`). Signed in, every run posts its score, the game over screen shows your rank, and the main menu shows your player name (Change name / Sign out). Your best score and unlocked fish are kept in a cloud save, merged with whatever this device has. Guests play as before, and their best posts the first time they sign in.
- Next: endless mode and the Daily Dive (a second board, `mode: 'daily-<date>'`).

## Code layout

- `index.html`: the page, the import map, the menus and the HUD (all HTML/CSS).
- `js/data.js`: the world size, tiers, growth, score and the zones with their fish.
- `js/rules.js`: who eats whom, growth, score and the seeded spawner. Plain JS, tested in Node.
- `js/art.js` (module): the fish, items and badges, painted into sprites; the swimming bend.
- `js/looks.js`, `js/looks2.js`: every fish's outline and markings (`js/pen.js` is the little pen they're drawn with).
- `js/scenery.js`: each sea's water, light, mountains, rocks and sky. `js/props.js`: everything it's dressed with.
- `js/stage.js`: one continuous deep sea, from the shallows to the boss.
- `js/ui.js`: saves, sound, menus and input (the floating joystick, mouse, keys).
- `js/arcade.js`: Google sign-in, leaderboards and cloud saves through the Arcade's shared Supabase backend. The same file goes in every game (see `GameDev/CLAUDE.md`).
- `js/game.js`: the scene, camera, game loop, player, fish behaviour, collisions and HUD.

## Testing

- `node tools/check.js`: checks the rules in Node (tiers, growth, combos, the spawner's seed and food share).
- `node tools/stage-test.js`: the reef as one deep sea, its Moray and its portal.
- `node tools/worlds-test.js [world]`: worlds 2-5: their fish, shards within reach, the boss through every phase, the portal onward.
- `node tools/pvp-test.js`: online matches with 3 players as pages in one browser, over a local stand-in for the network (`?net=local`).
  - It covers the lobby, settings and bots, the countdown, syncing fish and the sea, Power-up rain, shields, edge arrows, players eating players, respawns, the crown, the timer, results, rematch, Last Fish Standing, and the host leaving.
  - `--real` plays two pages over the real Supabase + WebRTC.
  - `--tourney 20` runs bot matches to check the four starters are balanced.
- `node tools/playtest.js`: plays the real page headlessly on a phone and a desktop screen. It covers:
  - the menus and settings
  - a real joystick drag, the mouse and the arrow keys
  - eating, combos and growing (with the camera pulling back)
  - the wide sea, rocks (you can't pass them; a fleeing fish gets cornered), the surface
  - oysters, pearls and skill points, the four power-ups
  - wrecks and shards, the portal, the keep screen and the next world
  - the hexagon skill tree (tabs on a phone), the four starters, the Moray's ambushes
  - a short landscape run (812 × 375)
  - the puffer and the hunter
  - pause and auto-pause
  - getting eaten and the game over screen
  - a bot that clears the reef

  Screenshots go to `playtest-output/` (git-ignored). See `GameDev/CLAUDE.md` for the `NODE_PATH` on this PC.

## What I learned

- **No build step:** plain scripts (data, rules, ui) load first and share globals, then the game loads as a module, which can still see those globals.
- **Fish as sprites that bend:** each species is painted once into a canvas; drawing it in thin slices, each shifted on a travelling sine wave that grows towards the tail, makes it swim.
- **A side view in 2D:** depth is just a scale factor per layer: things further back are smaller, slide more slowly and are mixed with more of the water's colour. Only what you can bump into gets an outline. When the game was 3D, scenery, fish and rocks all competed for attention.
- **Growing = pulling the camera back:** the camera's distance sets how much of the plane you see (`viewHeight / 2 / tan(fov / 2)`).

## Extras (single player)
`js/extras.js`, numbers in `EXTRAS` (data.js). Sea mines, currents and falling rocks arrive over a zone's levels; level 4 of each
zone is dark (eat glowing plankton to see further); swim up hard to leap for insects while seabirds dive at you; green-and-purple
fish flip your controls; SUCK (E) pulls small fish in; bonus rounds follow levels 2 and 4; Extra Life bubbles and the Grow Fish.
The test scripts can start any of them straight away (`game.startRun(seed, cls, trial)`; those runs save no scores).

## The continuous seas
The Sunny Reef and the Kelp Forest are each one deep stage rather than the five levels described above (`js/stage.js`,
numbers in `STAGE`, each sea's look and words in its `stage` entry in `data.js`):
- **Twelve sizes**, small fish near the surface and big ones further down. Go deeper than your size is ready for and a warning
  shows and hunters come for you. Floating rocks stand on stone spires; every fish has its own silhouette (`js/looks.js`).
- **Five shards** at five depths (four on floating rocks, one in the wreck), marked on the depth gauge.
- **Bonus rounds** at sizes 5 and 9, then back to where you were.
- At size 12 the apex comes: **the Giant Moray** in the reef, **the Great White** in the forest. With all five shards, beating it
  opens the portal to the other sea; otherwise find the rest first.
- **Kelp Forest fish**, smallest first: Bay Pipefish, Clingfish, Seahorse, Lumpsucker, Fringehead, Kelpfish, Treefish, Market
  Squid, Sea Dragon, Ratfish, Red Octopus, Barracuda, Guitarfish, King Salmon, Sturgeon, Angel Shark, Conger Eel, Harbor Seal,
  Sea Lion, Swordfish, Manta Ray, Goblin Shark, Hammerhead, Megamouth. Jellyfish drift among them and sting.

Check it with `node tools/stage-test.js`. `tools/playtest.js` tests the level-by-level game (`window.classicLevels`), which
online play still uses.
