// The game is online only. This file connects to the game server: signing in, saving, reconnecting and update countdowns.
// The copy that runs inside Claude cannot reach the server, so there it uses Claude's own live room instead.
const HOSTED = !!window.WICK?.hosted, HOME_URL = HOSTED ? location.origin : typeof SERVER === 'string' ? SERVER : '';
const NEWHOME = 'https://realmsofwickmere.com', OLDHOME = HOSTED && /\.synology\.me$/.test(location.hostname); // the game moved house in January 2027. The old address only points the way
const mem = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { } } };
const ONLINE = {
  use: typeof SERVER === 'string', ws: null, on: false, id: '', name: '', owner: false, token: null, stop: '', tries: 0, peers: {}, onP: null, onC: null, making: false, asked: null, old: null, dirty: null, sentAt: 0, sn: 0, roster: null, told: '',
  start() {
    this.token = mem.get('wickmere-token'); const o = readLocal(); if (o && !mem.get('wickmere-moved')) this.old = o; $('whoL').hidden = true; this.screen();
    $('sign').onsubmit = e => { e.preventDefault(); this.submit(); }; $('sNew').onclick = () => { this.making = !this.making; this.err(''); this.screen(); $('sName').focus(); }; $('other').onclick = () => this.signOut(); $('bring').onclick = () => { const s = this.old; mem.set('wickmere-moved', '1'); this.old = null; begin(s); save(); };
    if (window.WICK?.check) { const c = WICK.check.bind(WICK); WICK.check = asked => { if (asked || !this.on) return c(asked); }; } // while connected, the server says when an update is coming
    if (OLDHOME) { this.stop = 'moved'; const go = () => location.replace(NEWHOME); this.cover('The game has moved', 'Play at realmsofwickmere.com from now on. Sign in with the same name and password: your character is waiting there.', 'Take me there'); $('offB').onclick = go; setTimeout(go, 9000); return; }
    setInterval(() => this.flush(), 1000); if (!HOME_URL) return this.err('This copy does not know where the game server is yet.'); this.connect();
  },
  connect() {
    if (this.ws || this.stop) return; let w; try { w = new WebSocket(HOME_URL.replace(/^http/, 'ws').replace(/\/$/, '') + '/play'); } catch { return this.err('Could not connect to the game server.'); } this.ws = w; const slow = setTimeout(() => w.close(), 12000);
    w.onopen = () => { }; w.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } if (this.ws !== w) return; if (m.t === 'hello') { clearTimeout(slow); this.up = true; this.first = m.first; this.tries = 0; if (this.token) this.tell({ t: 'in', token: this.token }); else { if (!G.started) { if (m.first) this.making = true; this.err(''); } this.screen(); } return; } this.hear(m); };
    w.onclose = () => { clearTimeout(slow); if (this.ws !== w) return; this.ws = null; this.up = false; this.asked = null; this.lost(); };
  },
  tell(m) { if (this.ws?.readyState === 1) { this.ws.send(JSON.stringify(m)); return true; } return false; },
  lost() { // a lost connection stops the game until it is back, so nobody plays on their own
    const was = this.on; this.on = false; MKT.on = false; this.peers = {}; if (was) this.onC?.(false); this.screen(); if (this.stop) return this.cover('Signed out', this.stop, 'Sign in again'); if (G.started) this.cover('Connection lost', 'Trying to get you back in. Your progress is kept.'); else if (this.tries > 0) this.err(location.protocol === 'wickmere:' && !('hosted' in WICK) ? 'This Windows app is too old to play online. Install the newest one.' : location.protocol === 'wickmere:' && this.tries > 3 ? "Can't reach the game server. If this stays, your Windows app is from before the game moved: get the new one, or play at realmsofwickmere.com in your browser." : "Can't reach the game server. Trying again."); const wait = Math.min(15, 1.5 * 1.6 ** this.tries++) * 1000 * (.7 + Math.random() * .6); clearTimeout(this.again); this.again = setTimeout(() => this.connect(), wait);
  },
  cover(h, p, b) { G.hold = !!h; $('offline').hidden = !h; if (!h) return; $('offH').textContent = h; $('offP').textContent = p; $('offB').hidden = !b; if (b) { $('offB').textContent = b; $('offB').onclick = () => location.reload(); } },
  hear(m) {
    if (admHear(m) || mkHear(m)) return; if (m.t === 'ok') {
      this.asked = null; this.on = true; this.id = m.id; this.name = m.name; this.owner = m.owner; this.mod = !!m.mod; this.can = m.can; ADM.mail = []; admBtn(); if (m.token) { this.token = m.token; mem.set('wickmere-token', m.token); } this.peers = m.peers || {}; this.err(''); $('sPass').value = '';
      if (G.started) { G.name = m.name; this.cover(''); this.dirty = null; this.sentAt = 0; save(); log('You are back online.', '#8fd672'); } else { saved = null; try { const s = JSON.parse(m.save); if (s?.v === 1 || s?.v === 2) saved = s; } catch { } G.name = m.name; }
      this.onC?.(true); this.onP?.({ peers: [{ peer: this.id, sameTab: true }, ...Object.entries(this.peers).map(([id, d]) => this.peer(id, d))], left: [] }); this.screen(); if (!G.started) NOTICE.resume();
    } else if (m.t === 'no') { this.asked = null; if (m.out) { this.token = null; mem.set('wickmere-token', null); if (G.started) { this.stop = m.why; this.ws?.close(); return; } } this.err(m.why); this.screen(); if (this.token && !this.on) { const w = this.ws; setTimeout(() => { if (this.ws === w) w?.close(); }, 15000); } }
    else if (m.t === 'p') { const ch = []; for (const id in m.d) { if (id === this.id) continue; const d = this.peers[id] = { ...this.peers[id] }; for (const k in m.d[id]) m.d[id][k] === null ? delete d[k] : d[k] = m.d[id][k]; ch.push(this.peer(id, d)); } if (ch.length) this.onP?.({ peers: ch, left: [] }); }
    else if (m.t === 'left') { delete this.peers[m.id]; this.onP?.({ peers: [], left: [{ peer: m.id }] }); }
    else if (m.t === 'saved') { this.sending = false; cloudOk = !!m.ok; if (!m.ok && G.started) log('The server could not save your game. It will try again.', '#ffb08f'); if (m.n === this.asking) { this.asking = 0; log('Game saved.'); } }
    else if (m.t === 'notice') m.off ? NOTICE.clear() : NOTICE.set(Date.now() + num(m.left, 0, 4e6), str(m.note, 160));
    else if (m.t === 'last') { if (G.started) { mem.set('wickmere-resume', String(Date.now())); save(); this.flush(true); } }
    else if (m.t === 'restart') { if (G.started) mem.set('wickmere-resume', String(Date.now())); this.stop = 'x'; setTimeout(() => location.reload(), 300 + Math.random() * 1200); }
    else if (m.t === 'bye') { this.stop = m.why; if (/password|blocked/.test(m.why)) { this.token = null; mem.set('wickmere-token', null); } }
    else if (m.t === 'told') { if (m.token) { this.token = m.token; mem.set('wickmere-token', m.token); } this.told = m.why; if ($('pwS')) { $('pwS').textContent = m.why; if (m.ok) $('pwO').value = $('pwN').value = ''; } }
    else if (m.t === 'roster') { this.roster = m; this.drawRoster(); } else if (m.t === 'temp') { ADM.pass = m.pass; ADM.say = `New password for ${m.name}.`; ADM.bad = false; admTell('list'); admDraw(); this.temp = `New password for ${m.name}: ${m.pass}`; this.drawRoster(); }
  },
  peer: (id, d) => ({ peer: id, kind: 'viewer', sameTab: false, presence: d }),
  room: { presence(d) { return ONLINE.on && ONLINE.tell({ t: 'p', d }) ? Promise.resolve() : Promise.reject(new Error('offline')); }, onPeers(f) { ONLINE.onP = f; }, onConnection(f) { ONLINE.onC = f; } },
  // saving: at most every two seconds, and always the newest state
  save(s) { this.dirty = s; this.flush(); },
  pack(s) { let j = JSON.stringify(s); if (j.length > 370000) j = JSON.stringify({ ...s, pms: {}, mlog: [], marks: [] }); return j; }, // a very full bank must never stop the game from saving
  flush(now) { if (!this.dirty || !this.on || (!now && Date.now() - this.sentAt < 2000)) return; if (this.tell({ t: 'save', s: this.pack(this.dirty), n: ++this.sn })) { this.dirty = null; this.sentAt = Date.now(); } },
  // the title screen
  err(t) { $('sErr').textContent = t; },
  submit() {
    const name = $('sName').value.trim(), pass = $('sPass').value; if (!name || !pass) return this.err('Fill in your name and password.'); if (this.making && pass.length < 8) return this.err('Pick a password with at least 8 characters.'); if (this.asked) return; this.err('');
    if (!this.tell({ t: 'in', name, pass, ...(this.making ? { make: 1, code: $('sCode').value } : {}) })) return this.err("Can't reach the game server. Trying again."); this.asked = 1; this.screen();
  },
  signOut() { if (G.started) { save(); this.flush(true); } this.tell({ t: 'out', token: this.token }); mem.set('wickmere-token', null); this.stop = 'x'; setTimeout(() => location.reload(), 250); },
  screen() {
    if (G.started) return; const s = this.on, go = $('go'), form = !s && !this.token && this.up; $('sign').hidden = !form; $('play').hidden = !!form; $('other').hidden = !s; $('bring').hidden = !(s && !saved && this.old); if (this.old) $('bring').textContent = `Bring my level ${num(this.old.lvl, 1, 200, 1)} character from this computer`;
    $('sCodeL').hidden = !this.making; $('sGo').textContent = this.asked ? 'One moment' : this.making ? 'Create account' : 'Sign in'; $('sGo').disabled = !!this.asked; $('sNew').textContent = this.making ? 'I already have an account' : 'Make a new account'; $('sPass').autocomplete = this.making ? 'new-password' : 'current-password';
    if (s) { titleButtons(); $('hiya').textContent = `Signed in as ${this.name}`; } else { $('hiya').textContent = ''; go.disabled = true; $('fresh').hidden = true; go.textContent = 'Connecting to the world'; }
  },
  // the account part of the menu
  menu() { return `<h3>Your account</h3><p class="gap">Signed in as ${esc(this.name)}. Your character is kept on the game server.</p><div class="row"><button id="acO">Sign out</button><button id="acP">Change password</button></div><form id="pwF" hidden><input type="password" id="pwO" placeholder="Current password" aria-label="Current password" autocomplete="current-password" maxlength="100"><input type="password" id="pwN" placeholder="New password" aria-label="New password" autocomplete="new-password" maxlength="100"><button>Change it</button></form><p id="pwS" role="status"></p>${admOn() ? '<h3>Running the game</h3><div class="row"><button id="acA" class="big">Open the admin menu</button></div>' : this.owner ? '<h3>Running the game</h3><p class="gap">The full admin menu needs the newest server.js on your Synology.</p><p class="gap" id="roC"></p><p id="roT" role="status"></p><div class="menu" id="roL"></div>' : ''}`; },
  menuOn() { $('acO').onclick = () => this.signOut(); $('acP').onclick = () => { $('pwF').hidden = !$('pwF').hidden; if (!$('pwF').hidden) $('pwO').focus(); }; $('pwF').onsubmit = e => { e.preventDefault(); this.tell({ t: 'pass', old: $('pwO').value, pass: $('pwN').value }); }; this.temp = ''; if ($('acA')) $('acA').onclick = () => admOpen(); else if (this.owner) { this.drawRoster(); this.tell({ t: 'roster' }); } },
  drawRoster() {
    const box = $('roL'), r = this.roster; if (!box || !r) return; $('roC').textContent = `Join code for new players: ${r.code}`; $('roT').textContent = this.temp || ''; box.replaceChildren();
    for (const a of r.list) { const d = document.createElement('div'), b = document.createElement('b'), t = document.createElement('small'); d.className = 'pl'; b.textContent = a.name; t.textContent = a.owner ? 'You run this game' : a.blocked ? 'Blocked' : a.on ? `Level ${a.lvl}, playing now` : `Level ${a.lvl}, last here ${a.seen ? new Date(a.seen).toLocaleDateString() : 'never'}`; d.append(b, t); if (!a.owner) { const mk = (n, f, sure) => { const x = document.createElement('button'); x.textContent = n; x.onclick = () => { if (sure && !x.dataset.sure) { x.dataset.sure = 1; x.textContent = 'Sure?'; return; } this.tell({ t: f, key: a.key }); }; d.append(x); }; mk('New password', 'reset', 1); mk(a.blocked ? 'Unblock' : 'Block', 'block', !a.blocked); } box.append(d); }
  }
};
