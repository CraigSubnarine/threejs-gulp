// Arcade accounts: optional Google sign-in, leaderboards and cloud saves through the Arcade's shared Supabase project
// (setup in GameDev/CLAUDE.md). The same file goes in every game; each game passes its own folder name.
// Plain script; needs supabase-js (its UMD build) loaded first. Nothing here ever blocks play: signed out, offline or
// with the CDN unreachable, calls just return null, and scores wait in a local queue until they can be posted.
const ARCADE_URL = 'https://xatgyulmwulwyizghcuc.supabase.co';
const ARCADE_KEY = 'sb_publishable_xp9EL9y0Zais0aUlKvirpw_frE_AJCf'; // public by design: Row Level Security guards the data
const NAME_RULE = /^[A-Za-z0-9][A-Za-z0-9 _.-]{1,18}[A-Za-z0-9]$/; // the database checks this too, plus a bad-word list
// The flag icon for suggestions (account.openSuggest()).
const ARCADE_FLAG = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V3.5"/><path d="M5 4h12l-2.5 4L17 12H5" fill="currentColor" fill-opacity=".3"/></svg>';
const SUGGEST_FORM = `<dialog id="arcade-suggest" aria-labelledby="arcade-suggest-h"><form method="dialog">
  <h2 id="arcade-suggest-h">${ARCADE_FLAG} Send a suggestion</h2><p class="as-about"></p>
  <div class="as-kind" role="radiogroup" aria-label="What kind">${['idea:An idea', 'bug:Something broke', 'other:Other'].map((x, i) => `<label><input type="radio" name="kind" value="${x.split(':')[0]}" ${i ? '' : 'checked'}>${x.split(':')[1]}</label>`).join('')}</div>
  <textarea name="text" maxlength="1000" rows="5" placeholder="What would make it better?" aria-label="Your suggestion"></textarea>
  <p class="as-note" role="status"></p>
  <div class="as-row"><button class="as-close" value="cancel" formnovalidate>Close</button><button class="as-send" value="send">Send</button></div></form></dialog>
<style>
  #arcade-suggest { box-sizing: border-box; width: min(92vw, 420px); max-height: 92dvh; border: 3px solid #5a4a9a; border-radius: 18px; padding: 16px; background: #1e1838; color: #fff; font: inherit; touch-action: manipulation; }
  #arcade-suggest::backdrop { background: rgb(0 0 0 / .65); }
  #arcade-suggest h2 { display: flex; align-items: center; gap: 8px; margin: 0 0 2px; font-size: 1.25rem; color: #ffd23a; }
  #arcade-suggest p { margin: 0 0 10px; font-size: .9rem; color: #cfc8ee; }
  #arcade-suggest .as-kind { display: flex; gap: 6px; margin-bottom: 10px; }
  #arcade-suggest .as-kind label { flex: 1; display: grid; place-items: center; min-height: 48px; padding: 0 4px; border-radius: 12px; background: #2e2656; font-weight: 700; font-size: .85rem; text-align: center; cursor: pointer; }
  #arcade-suggest .as-kind input { position: absolute; opacity: 0; pointer-events: none; }
  #arcade-suggest .as-kind label:has(input:checked) { background: #ffd23a; color: #2a1600; }
  #arcade-suggest .as-kind label:has(input:focus-visible) { outline: 3px solid #fff; }
  #arcade-suggest textarea { box-sizing: border-box; width: 100%; min-height: 120px; padding: 10px; border: 2px solid #5a4a9a; border-radius: 12px; background: #120c24; color: #fff; font: inherit; font-size: 16px; resize: vertical; user-select: text; -webkit-user-select: text; touch-action: manipulation; }
  #arcade-suggest .as-note { min-height: 1.3em; margin: 8px 0 0; color: #ffd23a; font-weight: 700; }
  #arcade-suggest .as-row { display: flex; gap: 8px; margin-top: 8px; }
  #arcade-suggest button { flex: 1; min-height: 48px; border: 0; border-radius: 12px; font: inherit; font-weight: 800; cursor: pointer; }
  #arcade-suggest .as-send { background: #ffd23a; color: #2a1600; } #arcade-suggest .as-close { background: #2e2656; color: #fff; }
  #arcade-suggest button:disabled { opacity: .5; }
</style>`;

// The flag button, fixed over every screen of every game (menus, play and pause), so feedback is always one tap away.
// It sits in the top right corner; a game moves it clear of its own buttons with --flag-top, --flag-right, --flag-left
// and --flag-bottom on <body>. On a phone held upright, menus (#ui) leave a strip at the top for it.
const FLAG_BUTTON = `<button type="button" class="arcade-flag" aria-label="Send a suggestion or report a problem">${ARCADE_FLAG}</button>
<style>
  .arcade-flag { all: unset; box-sizing: border-box; position: fixed; z-index: 90; width: 44px; height: 44px; display: grid; place-items: center; border-radius: 14px; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent;
    top: calc(max(10px, env(safe-area-inset-top)) + var(--flag-top, 0px)); right: calc(max(10px, env(safe-area-inset-right)) + var(--flag-right, 0px)); bottom: var(--flag-bottom, auto); left: var(--flag-left, auto);
    color: #ffd23a; background: rgb(30 24 56 / .72); border: 2px solid rgb(255 255 255 / .35); }
  .arcade-flag:hover { background: #1e1838; } .arcade-flag:active { transform: scale(.94); } .arcade-flag:focus-visible { outline: 3px solid #fff; }
  @media (max-width: 600px) and (orientation: portrait) { body #ui { padding-top: calc(max(10px, env(safe-area-inset-top)) + 52px); } }
  @media print { .arcade-flag { display: none; } }
</style>`;

// Field by field: the larger number, either true flag. Keeps unlocks and records from any device.
function mergeMax(a = {}, b = {}) {
  const out = { ...b, ...a };
  for (const k of Object.keys(out)) {
    if (typeof a[k] === 'number' && typeof b[k] === 'number') out[k] = Math.max(a[k], b[k]);
    else if (typeof a[k] === 'boolean' || typeof b[k] === 'boolean') out[k] = !!(a[k] || b[k]);
  }
  return out;
}

// game: this game's folder name, e.g. 'threejs-gulp'. onChange(account) runs whenever sign-in or the name changes.
function createArcade(game, onChange = () => {}) {
  const local = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };
  let sb = null;
  try { sb = window.supabase.createClient(ARCADE_URL, ARCADE_KEY, { auth: { flowType: 'pkce' } }); } catch {} // CDN didn't load
  const account = {
    online: !!sb,
    user: null, // the signed-in Supabase user, or null
    name: null, // their public player name
    // Leaves the page for Google, then comes back to this same page signed in.
    async signIn() {
      if (!sb) return false;
      const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } });
      return !error;
    },
    async signOut() {
      if (sb) await sb.auth.signOut({ scope: 'local' }).catch(() => {});
      setUser(null);
    },
    // Returns null when saved, or a message to show.
    async rename(name) {
      name = name.trim().replace(/\s+/g, ' ');
      if (!NAME_RULE.test(name)) return 'Use 3-20 letters, numbers, spaces, - _ or . (starting and ending with a letter or number).';
      if (!account.user) return 'Sign in first.';
      const { error } = await sb.from('profiles').update({ display_name: name, updated_at: new Date().toISOString() }).eq('id', account.user.id);
      if (error) return error.code === '23514' ? "That name isn't allowed. Try another." : "Couldn't save. Check your connection.";
      account.name = name;
      onChange(account);
      return null;
    },
    // Posts a score (queued first, so a dropped connection doesn't lose it). Resolves true once it's on the board.
    async post(score, mode = '', seed = null) {
      if (!account.user) return false;
      const id = Math.random().toString(36).slice(2);
      local.set('arcade-pending', [...local.get('arcade-pending', []), { id, game, score: Math.floor(score), mode, seed: seed == null ? null : String(seed).slice(0, 40), user: account.user.id }]);
      await flush();
      return sent.has(id);
    },
    // The top n players (their best scores) on a board: [{ name, score, me, note }], or null if it can't load. note: the
    // short text posted with that score (post()'s third argument), if any. Other players wrote it: check it before use.
    async top(mode = '', n = 10) {
      if (!sb) return null;
      const { data, error } = await sb.from('leaderboard').select('display_name, score, user_id').eq('game', game).eq('mode', mode).order('score', { ascending: false }).limit(n);
      if (error) return null;
      // The leaderboard view doesn't carry the note, so it's read from the scores themselves (the board still shows without it).
      const { data: notes } = data.length ? await sb.from('scores').select('user_id, score, seed').eq('game', game).eq('mode', mode)
        .in('user_id', data.map(r => r.user_id)).in('score', data.map(r => r.score)).not('seed', 'is', null) : { data: [] };
      return data.map(r => ({ name: r.display_name, score: r.score, me: r.user_id === account.user?.id, note: notes?.find(n => n.user_id === r.user_id && n.score === r.score)?.seed }));
    },
    // Where the signed-in player stands on a board: { rank, of, score } (their best), or null.
    async standing(mode = '') {
      if (!sb || !account.user) return null;
      const board = () => sb.from('leaderboard').select('user_id', { count: 'exact', head: true }).eq('game', game).eq('mode', mode);
      const { data: mine } = await sb.from('leaderboard').select('score').eq('game', game).eq('mode', mode).eq('user_id', account.user.id).maybeSingle();
      if (!mine) return null;
      const [above, all] = await Promise.all([board().gt('score', mine.score), board()]);
      if (above.error || all.error) return null;
      return { rank: above.count + 1, of: all.count, score: mine.score };
    },
    // A suggestion (kind: 'idea' | 'bug' | 'other'). Anyone can send one, signed in or not. Returns { ok, note }: the note
    // is what to tell the player. Offline it waits on this device and goes on a later visit, so it's never lost.
    async suggest(kind, text) {
      text = String(text ?? '').trim();
      if (text.length < 3) return { ok: false, note: 'Write a few words first.' };
      if (Date.now() - local.get('arcade-suggested', 0) < 60000) return { ok: false, note: 'One a minute, please. Try again shortly.' };
      local.set('arcade-suggested', Date.now());
      local.set('arcade-suggestions', [...local.get('arcade-suggestions', []), { game, kind, message: text.slice(0, 1000) }]);
      return (await sendSuggestions()) ? { ok: true, note: 'Thanks! Every suggestion gets read.' } : { ok: true, note: "Thanks! It's saved and will send when you're back online." };
    },
    // The suggestion form, over the page: the flag opens it. One form for every game. The page hears 'arcade-suggest'
    // first, so a game that's running can pause itself.
    openSuggest() {
      window.dispatchEvent(new Event('arcade-suggest'));
      let d = document.getElementById('arcade-suggest');
      if (!d) {
        document.body.insertAdjacentHTML('beforeend', SUGGEST_FORM);
        d = document.getElementById('arcade-suggest');
        const f = d.querySelector('form'), note = d.querySelector('.as-note'), send = d.querySelector('.as-send');
        // Typing and taps here are for the form, never the game underneath (its keys, steering or pause).
        for (const t of ['keydown', 'keyup', 'pointerdown', 'pointerup', 'touchstart', 'touchend', 'click']) d.addEventListener(t, e => e.stopPropagation());
        d.addEventListener('click', e => { if (e.target === d) d.close(); }); // a tap outside the box
        f.addEventListener('submit', async e => {
          if (e.submitter?.value !== 'send') return;
          e.preventDefault();
          send.disabled = true;
          const r = await account.suggest(f.elements.kind.value, f.elements.text.value);
          send.disabled = false;
          note.textContent = r.note;
          if (r.ok) { f.elements.text.value = ''; setTimeout(() => d.open && d.close(), 1800); }
        });
      }
      d.querySelector('.as-about').textContent = `About ${document.title}. No sign-in needed.`;
      d.querySelector('.as-note').textContent = '';
      d.showModal();
    },
    // Cloud save: merges this device's data with the saved copy, saves the result and returns it (or `data` as it
    // was, when signed out or offline). merge(local, cloud) decides what wins.
    async sync(data, merge = mergeMax) {
      if (!account.user) return data;
      try {
        const { data: row, error } = await sb.from('saves').select('data').eq('game', game).eq('user_id', account.user.id).maybeSingle();
        if (error) return data;
        const merged = merge(data, row?.data ?? {});
        await sb.from('saves').upsert({ game, user_id: account.user.id, data: merged, updated_at: new Date().toISOString() });
        return merged;
      } catch { return data; }
    },
  };

  // Sends the signed-in player's queued scores in one request; the rest stay queued (another player's on this
  // device). One flush at a time, so a score is never sent twice. `sent` holds the ids that made it up this visit.
  const sent = new Set();
  let flushing = Promise.resolve();
  const flush = () => (flushing = flushing.then(async () => {
    if (!account.user) return;
    const queue = local.get('arcade-pending', []);
    const mine = queue.filter(s => s.user === account.user.id), others = queue.filter(s => s.user !== account.user.id);
    if (!mine.length) return;
    const { error } = await sb.from('scores').insert(mine.map(({ game, score, mode, seed }) => ({ game, score, mode, seed })));
    // No connection (no database code): keep them for next time. Refused by the database: they never will be, so drop them.
    const keep = error && !error.code ? mine : [];
    local.set('arcade-pending', [...others, ...keep, ...local.get('arcade-pending', []).slice(queue.length)]); // + any queued meanwhile
    if (!error) mine.forEach(s => sent.add(s.id));
  }).catch(() => {}));

  // Sends the suggestions waiting on this device in one request. Offline, or the database busy (its per-minute cap),
  // they wait for later; refused for good (too long, say), they're dropped. True if they went.
  async function sendSuggestions() {
    const waiting = local.get('arcade-suggestions', []);
    if (!sb || !waiting.length) return false;
    let error;
    try { ({ error } = await sb.from('feedback').insert(waiting)); } catch { error = { code: '' }; }
    if (error && (!error.code || error.code === 'P0001')) return false;
    local.set('arcade-suggestions', local.get('arcade-suggestions', []).slice(waiting.length));
    return !error;
  }

  async function setUser(user) {
    account.user = user;
    account.name = null;
    if (user) {
      const { data } = await sb.from('profiles').select('display_name').eq('id', user.id).maybeSingle();
      account.name = data?.display_name ?? 'Player';
      flush();
    }
    onChange(account);
  }

  if (sb) {
    // Supabase warns against awaiting its own calls inside this callback, so the work runs just after it.
    sb.auth.onAuthStateChange((event, session) => {
      const user = session?.user ?? null;
      if (user?.id !== account.user?.id) setTimeout(() => setUser(user));
    });
    setTimeout(sendSuggestions, 3000); // any left waiting from an offline visit
    // Coming back from Google: once the sign-in code has been swapped for a session, tidy it out of the address bar.
    sb.auth.getSession().finally(() => {
      const q = new URLSearchParams(location.search);
      if (q.has('code') || q.has('error')) history.replaceState(null, '', location.pathname);
    });
  }
  // The flag: a page's own buttons marked data-arcade-suggest, or else the fixed one over everything.
  if (typeof document !== 'undefined') {
    if (!document.querySelector('[data-arcade-suggest], .arcade-flag')) document.body.insertAdjacentHTML('beforeend', FLAG_BUTTON);
    for (const b of document.querySelectorAll('[data-arcade-suggest], .arcade-flag')) {
      if (!b.innerHTML.trim()) b.innerHTML = ARCADE_FLAG;
      let pressed = false; // a press that began elsewhere (a pause button the flag has just slid over) doesn't count
      b.addEventListener('pointerdown', () => { pressed = true; });
      for (const t of ['pointerdown', 'pointerup', 'mousedown', 'touchstart', 'touchend']) b.addEventListener(t, e => e.stopPropagation()); // never steers or fires
      b.addEventListener('click', e => {
        e.stopPropagation();
        if (!pressed && e.detail) return;
        pressed = false;
        b.blur();
        account.openSuggest();
      }); // blur: Space and Enter go back to the game after
    }
  }
  return account;
}
