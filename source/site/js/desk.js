// The desk around the game: frames, latency and the away timer above the mini map, and menu windows of the bag's size that open in the bag's place.

// ---------- frames a second, latency, and how long until you are signed out ----------
const PERF = { n: 0, t: performance.now(), ms: null, busy: false, miss: 0 }, AFK = { max: 30 * 60e3, at: Date.now(), out: false, told: 0 };
const deskShow = (id, t, c) => { const e = $(id); if (e.textContent !== t) e.textContent = t; if (e.className !== c) e.className = c; };
function perfStart() {
  const el = document.createElement('div'); el.id = 'perf'; el.innerHTML = '<span id="perfF" title="Pictures drawn each second">-- FPS</span><span id="perfL" title="How long the game server takes to answer">-- ms</span><span id="perfA" title="Signs you out when this reaches zero. Any click or key starts it again">AFK 30:00</span>'; document.querySelector('#hud aside').prepend(el);
  const d = drawHud; drawHud = dt => { d(dt); PERF.n++; const now = performance.now(), s = (now - PERF.t) / 1000; if (s < .5) return; const f = Math.round(PERF.n / s); PERF.n = 0; PERF.t = now; if (s < 3) deskShow('perfF', `${f} FPS`, f >= 50 ? 'ok' : f >= 30 ? 'mid' : 'bad'); };
  const far = !!HOME_URL && !HOME_URL.startsWith(location.origin), url = (far ? HOME_URL.replace(/\/$/, '') : '') + '/health';
  const ping = async () => { // the smallest question the server answers, timed there and back
    if (document.hidden || PERF.busy) return; PERF.busy = true; const t = performance.now(), c = new AbortController(), w = setTimeout(() => c.abort(), 4000);
    try { const r = await fetch(url, { cache: 'no-store', signal: c.signal, mode: far ? 'no-cors' : 'same-origin' }); if (!r.ok && !far) throw 0; const e = performance.getEntriesByType('resource').filter(x => x.name.endsWith('/health')).pop(); PERF.ms = e && e.responseStart > e.requestStart && e.requestStart ? e.responseStart - e.requestStart : performance.now() - t; performance.clearResourceTimings(); PERF.miss = 0; PERF.l = [...(PERF.l || []), PERF.ms].slice(-3); const m = Math.max(1, Math.round([...PERF.l].sort((a, b) => a - b)[PERF.l.length >> 1])); deskShow('perfL', `${m} ms`, m < 90 ? 'ok' : m < 200 ? 'mid' : 'bad'); } catch { if (++PERF.miss > 1) deskShow('perfL', ONLINE.on ? '-- ms' : 'no answer', ONLINE.on ? '' : 'bad'); } clearTimeout(w); PERF.busy = false;
  }; setTimeout(ping, 2500); setInterval(ping, 3000);
  for (const k of ['pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(k, () => { AFK.at = Date.now(); AFK.told = 0; }, { capture: true, passive: true }); setInterval(afkTick, 1000);
}
function afkTick() { // counted by the clock, so it goes on when the game is in the background
  if (!G.started || AFK.out) { AFK.at = Date.now(); return; } if (G.hold) return; const left = Math.max(0, AFK.max - (Date.now() - AFK.at)), s = Math.ceil(left / 1000); deskShow('perfA', `AFK ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, s > 600 ? '' : s > 120 ? 'mid' : 'bad');
  if (s <= 120 && !AFK.told && s > 0) { AFK.told = 1; log('You will be signed out in 2 minutes because you are away. Click or press any key to stay.', '#ffb08f'); banner('Are you still there?', 'Click or press any key to stay in the game'); sfx('quest'); }
  if (!s) afkOut();
}
function afkOut() { // saves, leaves the world and waits at a "Sign in again" button
  AFK.out = true; const why = 'You were away for 30 minutes, so the game signed you out. Your progress is saved.'; if (openPanel === 'trade') NET.endTrade?.(''); save(); if (!ONLINE.use) return ONLINE.cover('Signed out', why, 'Play again');
  ONLINE.flush(true); ONLINE.stop = why; const w = ONLINE.ws; if (!w) return ONLINE.cover('Signed out', why, 'Sign in again'); setTimeout(() => w.close(), 400);
}

// ---------- windows of one size, in one place ----------
const NARROW = new Set(['combat', 'magic', 'prayer', 'skills', 'journal', 'tasks', 'btasks', 'log', 'pets', 'market', 'friends', 'players', 'map', 'wiki', 'menu', 'keys', 'slayer', 'foe', 'capes', 'pouch', 'songs', 'ways', 'guild', 'plot']), WIDEN = ['market', 'log', 'wiki', 'map', 'btasks', 'magic', 'skills'];
const DESK = { pin: false, big: {} }, deskSlim = id => !TOUCH && NARROW.has(id), deskKeep = () => DESK.pin && deskSlim(openPanel);
function deskMark() { const p = $('panel'), s = deskSlim(openPanel), big = !!DESK.big[openPanel]; p.classList.toggle('desk', s && !big); $('panPin').hidden = !s; $('panBig').hidden = !(s && WIDEN.includes(openPanel)); $('panBig').textContent = big ? 'Smaller' : 'Bigger'; $('panPin').textContent = DESK.pin ? 'Pinned' : 'Pin'; $('panPin').setAttribute('aria-pressed', DESK.pin); }
function deskStart() {
  kbStart(); DESK.pin = pref('pinmenu') === true; const b = pref('bigmenu'); if (b && typeof b === 'object') for (const k of WIDEN) if (b[k] === true) DESK.big[k] = true;
  const mk = (id, t, f) => { const e = document.createElement('button'); e.id = id; e.title = t; e.onclick = () => { f(); e.blur(); }; $('px').before(e); }; mk('panBig', 'Make this window bigger or smaller', () => { DESK.big[openPanel] = !DESK.big[openPanel]; pref('bigmenu', DESK.big); deskMark(); PANELS[openPanel].draw(); }); mk('panPin', 'Keep this window open while you play', () => { DESK.pin = !DESK.pin; pref('pinmenu', DESK.pin); deskMark(); });
  const s = show; show = id => { if (id && id !== 'bag' && id !== openPanel && deskSlim(id) && bagOpen && !bagPin && !WITHBAG[id]) showBag(false); s(id); if (openPanel !== 'keys') KB.wait = null; deskMark(); };
  const g = showBag; showBag = (on = !bagOpen, auto = false) => { if (on && !auto && deskSlim(openPanel) && !DESK.pin && !WITHBAG[openPanel]) show(null); g(on, auto); };
  const d = PANELS.menu.draw; PANELS.menu.draw = () => { d(); const b = $('mKeys'); if (b) b.onclick = () => show('keys'); };
}
