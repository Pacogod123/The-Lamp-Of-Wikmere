// The desk around the game: frames, latency and the away timer above the mini map, menus on the F keys, and menu windows of the bag's size that open in the bag's place.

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

// ---------- the F keys ----------
const FKMENU = [['bag', 'Bag', 'I'], ['combat', 'Combat', 'C'], ['magic', 'Magic', 'Z'], ['prayer', 'Prayer', 'P'], ['skills', 'Skills', 'K'], ['journal', 'Quests', 'J'], ['tasks', 'Tasks', 'T'], ['log', 'Log', 'L'], ['pets', 'Pets', 'Y'], ['market', 'Market', 'V'], ['friends', 'Friends', 'N'], ['map', 'Map', 'M'], ['wiki', 'Wiki', 'G'], ['menu', 'Menu', 'Esc']];
const FKFREE = ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F12'], FKBASE = { bag: 'F1', combat: 'F2', magic: 'F3', prayer: 'F4', skills: 'F5', journal: 'F6', tasks: 'F7', log: 'F8', pets: 'F9', market: 'F10', map: 'F12' }; // F11 stays full screen
const FK = { map: { ...FKBASE }, wait: null };
function fkLoad() { const p = pref('fkeys'); if (p && typeof p === 'object') { FK.map = {}; for (const [k] of FKMENU) if (FKFREE.includes(p[k]) && !Object.values(FK.map).includes(p[k])) FK.map[k] = p[k]; } }
function fkMarks() { for (const [k, n, l] of FKMENU) { const b = document.querySelector(`#bar [data-open=${k}]`); if (!b) continue; const f = FK.map[k]; b.title = `${n} (${f ? f + ' or ' : ''}${l})`; let e = b.querySelector('kbd'); if (!e) { e = document.createElement('kbd'); b.append(e); } e.textContent = f || ''; e.hidden = !f; } }
function fkSet(menu, key) { // a key that is taken changes places
  const had = Object.keys(FK.map).find(k => FK.map[k] === key), old = FK.map[menu]; if (key) { FK.map[menu] = key; if (had && had !== menu) { if (old) FK.map[had] = old; else delete FK.map[had]; } } else delete FK.map[menu]; FK.wait = null; pref('fkeys', FK.map); fkMarks(); if (openPanel === 'menu') PANELS.menu.draw();
}
const fkHtml = () => `<h3>Menu keys</h3><p class="gap">Click a menu, then press the F key you want for it. Backspace takes the key away.</p><div class="fkl">${FKMENU.map(([k, n]) => `<button data-fk="${k}" class="${FK.wait === k ? 'wait' : ''}"><span>${n}</span><kbd>${FK.wait === k ? 'Press a key' : FK.map[k] || 'None'}</kbd></button>`).join('')}</div><div class="row"><button id="fkBack">Put the keys back</button></div>`;
function fkPress(e) {
  if (!G.started || G.hold || e.ctrlKey || e.altKey || e.metaKey) return;
  if (FK.wait) { if (openPanel !== 'menu') FK.wait = null; else { if (FKFREE.includes(e.key)) fkSet(FK.wait, e.key); else if (e.key === 'Backspace' || e.key === 'Delete') fkSet(FK.wait, null); else { FK.wait = null; if (e.key === 'F11') log('F11 is for full screen. Pick another key.', '#ffb08f'); PANELS.menu.draw(); } e.preventDefault(); e.stopImmediatePropagation(); return; } }
  const k = Object.keys(FK.map).find(m => FK.map[m] === e.key); if (!k) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat || !$('talk').hidden) return; document.activeElement?.blur?.(); document.querySelector(`#bar [data-open=${k}]`).click();
}

// ---------- windows of one size, in one place ----------
const NARROW = new Set(['combat', 'magic', 'prayer', 'skills', 'journal', 'tasks', 'btasks', 'log', 'pets', 'market', 'friends', 'players', 'map', 'wiki', 'menu', 'slayer', 'foe', 'capes', 'pouch', 'songs', 'ways', 'guild', 'plot']), WIDEN = ['market', 'log', 'wiki', 'map', 'btasks', 'magic', 'skills'];
const DESK = { pin: false, big: {} }, deskSlim = id => !TOUCH && NARROW.has(id), deskKeep = () => DESK.pin && deskSlim(openPanel);
function deskMark() { const p = $('panel'), s = deskSlim(openPanel), big = !!DESK.big[openPanel]; p.classList.toggle('desk', s && !big); $('panPin').hidden = !s; $('panBig').hidden = !(s && WIDEN.includes(openPanel)); $('panBig').textContent = big ? 'Smaller' : 'Bigger'; $('panPin').textContent = DESK.pin ? 'Pinned' : 'Pin'; $('panPin').setAttribute('aria-pressed', DESK.pin); }
function deskStart() {
  fkLoad(); fkMarks(); DESK.pin = pref('pinmenu') === true; const b = pref('bigmenu'); if (b && typeof b === 'object') for (const k of WIDEN) if (b[k] === true) DESK.big[k] = true; addEventListener('keydown', fkPress, true);
  const mk = (id, t, f) => { const e = document.createElement('button'); e.id = id; e.title = t; e.onclick = () => { f(); e.blur(); }; $('px').before(e); }; mk('panBig', 'Make this window bigger or smaller', () => { DESK.big[openPanel] = !DESK.big[openPanel]; pref('bigmenu', DESK.big); deskMark(); PANELS[openPanel].draw(); }); mk('panPin', 'Keep this window open while you play', () => { DESK.pin = !DESK.pin; pref('pinmenu', DESK.pin); deskMark(); });
  const s = show; show = id => { if (id && id !== 'bag' && id !== openPanel && deskSlim(id) && bagOpen && !bagPin && !WITHBAG[id]) showBag(false); s(id); FK.wait = openPanel === 'menu' ? FK.wait : null; deskMark(); };
  const g = showBag; showBag = (on = !bagOpen, auto = false) => { if (on && !auto && deskSlim(openPanel) && !DESK.pin && !WITHBAG[openPanel]) show(null); g(on, auto); };
  const d = PANELS.menu.draw; PANELS.menu.draw = () => { d(); if (TOUCH || $('pb').querySelector('.fkl')) return; const h = [...$('pb').querySelectorAll('h3')].find(x => x.textContent === 'Controls'); if (!h) return; h.insertAdjacentHTML('beforebegin', fkHtml()); $('pb').querySelectorAll('[data-fk]').forEach(x => { x.onclick = () => { FK.wait = FK.wait === x.dataset.fk ? null : x.dataset.fk; x.blur(); PANELS.menu.draw(); }; }); $('fkBack').onclick = () => { FK.map = { ...FKBASE }; FK.wait = null; pref('fkeys', FK.map); fkMarks(); PANELS.menu.draw(); }; };
}
