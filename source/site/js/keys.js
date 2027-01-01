// The keys: everything the keyboard does, with two keys each, and the window where you change them.
// An action is named after the key it had from the start (KeyW, Digit4). The rest of the game only knows those names: kbOf turns a real key into one.
const KBACTS = [ // [action, what it does, the keys it starts with]
  ['Walking', [['KeyW', 'Walk forward', 'KeyW'], ['KeyS', 'Walk back', 'KeyS'], ['KeyA', 'Walk left', 'KeyA'], ['KeyD', 'Walk right', 'KeyD'], ['KeyR', 'Run or walk', 'KeyR'], ['KeyH', 'Get on or off your mount', 'KeyH']]],
  ['Camera', [['KeyQ', 'Turn one way', 'KeyQ', 'ArrowLeft'], ['KeyE', 'Turn the other way', 'KeyE', 'ArrowRight'], ['ArrowUp', 'Look from higher up', 'ArrowUp'], ['ArrowDown', 'Look from lower down', 'ArrowDown'], ['KeyX', 'Roofs on or off', 'KeyX']]],
  ['Fighting', [['Digit1', 'Special attack', 'Digit1', 'Numpad1'], ['Digit2', 'Next fighting style', 'Digit2', 'Numpad2'], ['Digit3', 'Fight back by yourself, on or off', 'Digit3', 'Numpad3'], ['Digit4', 'Eat or drink', 'Digit4', 'Numpad4'], ['Digit5', 'Quick prayers, on or off', 'Digit5', 'Numpad5']]],
  ['Other', [['KeyF', 'Pick up everything nearby', 'KeyF'], ['Enter', 'Chat', 'Enter', 'NumpadEnter']]],
  ['Windows', [['KeyI', 'Bag', 'KeyI', 'F1'], ['KeyC', 'Combat', 'KeyC', 'F2'], ['KeyZ', 'Magic', 'KeyZ', 'F3'], ['KeyP', 'Prayer', 'KeyP', 'F4'], ['KeyK', 'Skills', 'KeyK', 'F5'], ['KeyJ', 'Quests', 'KeyJ', 'F6'], ['KeyT', 'Tasks', 'KeyT', 'F7'], ['KeyU', 'Boss tasks', 'KeyU'], ['KeyL', 'Collection log', 'KeyL', 'F8'], ['KeyY', 'Pets and mounts', 'KeyY', 'F9'], ['KeyV', 'Market', 'KeyV', 'F10'], ['KeyN', 'Friends', 'KeyN'], ['KeyO', 'Players', 'KeyO'], ['Comma', 'High scores', 'Comma'], ['KeyM', 'Map', 'KeyM', 'F12'], ['KeyG', 'Wiki', 'KeyG'], ['MenuKey', 'Menu (Esc always works too)']]],
];
const KBMENU = { KeyI: 'bag', KeyC: 'combat', KeyZ: 'magic', KeyP: 'prayer', KeyK: 'skills', KeyJ: 'journal', KeyT: 'tasks', KeyU: 'btasks', KeyL: 'log', KeyY: 'pets', KeyV: 'market', KeyN: 'friends', KeyO: 'players', Comma: 'scores', KeyM: 'map', KeyG: 'wiki', MenuKey: 'menu' };
const KBNO = /^(Escape|F11|PrintScreen|ContextMenu|CapsLock|NumLock|ScrollLock|Pause|(Control|Alt|Meta|OS|Shift)(Left|Right)|Fn|Power|Sleep|WakeUp|Audio.*|Media.*|Browser.*|Launch.*)$/, KBCODE = /^[A-Za-z0-9]{1,20}$/;
const KB = { map: {}, of: {}, base: {}, name: {}, wait: null, same: true };
for (const [, l] of KBACTS) for (const [id, n, a, b] of l) { KB.base[id] = [a || null, b || null]; KB.name[id] = n; }
const KBWORD = { ArrowLeft: 'Left arrow', ArrowRight: 'Right arrow', ArrowUp: 'Up arrow', ArrowDown: 'Down arrow', Space: 'Space', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', IntlBackslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', NumpadEnter: 'Num Enter', NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadMultiply: 'Num *', NumpadDivide: 'Num /', NumpadDecimal: 'Num .', PageUp: 'Page up', PageDown: 'Page down' };
const kbWord = c => !c ? 'None' : KBWORD[c] || (/^Key[A-Z]$/.test(c) ? c[3] : /^Digit\d$/.test(c) ? c[5] : /^Numpad\d$/.test(c) ? 'Num ' + c[6] : c);
const kbFirst = id => (KB.map[id] || []).find(Boolean) || null, kbName = id => kbFirst(id) ? kbWord(kbFirst(id)) : 'no key', kbBoth = id => (KB.map[id] || []).filter(Boolean).map(kbWord).join(' or ');
const kbOf = code => KB.of[code] || (code === 'KeyB' ? 'KeyI' : ''); // B has always opened the bag too, as long as it does nothing else
const kbFresh = () => Object.fromEntries(Object.entries(KB.base).map(([k, v]) => [k, [...v]]));
function kbIndex() { KB.of = {}; for (const id in KB.map) for (const c of KB.map[id]) if (c) KB.of[c] = id; KB.same = Object.keys(KB.base).every(id => KB.map[id][0] === KB.base[id][0] && KB.map[id][1] === KB.base[id][1]); for (const k in keys) keys[k] = false; kbMarks(); }
function kbLoad() { // takes only what makes sense; every key once
  const s = pref('keys'), old = pref('fkeys'), m = kbFresh(), okay = c => typeof c === 'string' && KBCODE.test(c) && !KBNO.test(c);
  if (s && typeof s === 'object') { const used = new Set(), fill = []; for (const id in m) { const l = Array.isArray(s[id]) ? s[id] : null; if (!l) { fill.push(id); continue; } m[id] = [0, 1].map(i => okay(l[i]) && !used.has(l[i]) ? (used.add(l[i]), l[i]) : null); } for (const id of fill) m[id] = m[id].map(c => c && !used.has(c) ? (used.add(c), c) : null); }
  else if (old && typeof old === 'object') { const used = new Set(); for (const id in KBMENU) { const c = old[KBMENU[id]]; m[id][1] = /^F\d+$/.test(c) && okay(c) && !used.has(c) ? (used.add(c), c) : null; } } // the F keys someone picked in an earlier version
  KB.map = m; kbIndex();
}
const kbKeep = () => { pref('keys', KB.map); kbIndex(); if (openPanel === 'keys') PANELS.keys.draw(); };
function kbSet(id, i, code) { // a key that is taken changes places
  const old = KB.map[id][i], had = code && KB.of[code]; KB.wait = null; if (code && had) { const j = KB.map[had].indexOf(code); if (had === id && j === i) return kbKeep(); KB.map[had][j] = old; if (had !== id) log(`${kbWord(code)} was "${KB.name[had]}". ${kbFirst(had) ? `That is on ${kbBoth(had)} now.` : 'That has no key now.'}`, '#ffe08a'); } KB.map[id][i] = code || null; kbKeep();
}
function kbMarks() { // the names on the buttons along the bottom and on the bars
  for (const id in KBMENU) for (const b of document.querySelectorAll(`#bar [data-open=${KBMENU[id]}]`)) { const c = KB.map[id][1] || KB.map[id][0], n = b.dataset.kn ||= KB.name[id].replace(/ \(.*/, ''), all = [kbBoth(id), id === 'MenuKey' ? 'Esc' : ''].filter(Boolean).join(' or '); b.title = all ? `${n} (${all})` : n; let e = b.querySelector('kbd'); if (!e) { e = document.createElement('kbd'); b.append(e); } e.textContent = c ? kbWord(c) : ''; e.hidden = !c; }
  const t = (el, a, id, more = '') => { const k = kbFirst(id) ? ` (${kbName(id)})` : ''; $(el).title = `${a}${k}${more}`; }; t('hpB', 'Click to eat or drink', 'Digit4'); t('faB', 'Click to switch your quick prayers on or off', 'Digit5', '. Right-click to choose them'); t('enB', 'Click to run or walk', 'KeyR'); const s = $('spB'); if (s) s.sig = '';
}
// Words on the screen name the keys from the start. This puts in the ones you chose.
const kbId = c => /\d/.test(c) ? 'Digit' + c : 'Key' + c;
function keyText(t) {
  if (KB.same || TOUCH || typeof t !== 'string') return t; const N = c => KB.map[kbId(c)] ? kbName(kbId(c)) : c;
  return t.replace(/\bW, A, S and D\b/g, () => `${N('W')}, ${N('A')}, ${N('S')} and ${N('D')}`).replace(/\b([Pp]ress) Q and E\b/g, (_, p) => `${p} ${N('Q')} and ${N('E')}`).replace(/\b([Pp]ress|[Kk]ey) ([A-Z]|[1-5])\b(?!['’])(?:( to choose, and) H\b)?/g, (_, p, c, h) => `${p} ${N(c)}${h ? `${h} ${N('H')}` : ''}`).replace(/\b(bag|map|open) \(([A-Z])\)/g, (_, w, c) => `${w} (${N(c)})`);
}
// ---------- pressing ----------
function kbDo(id, e) { // one press of a key that does something
  keys[id] = true; if (/^Digit[1-5]$/.test(id)) { const n = +id[5]; return act(() => skill(n), n > 3); } const m = KBMENU[id];
  if (m === 'market') return openPanel === 'market' ? show(null) : openMarket(); if (m === 'scores') return openPanel === 'scores' ? show(null) : scoOpen(); if (m) { if (m === 'skills') guide = ''; if (m === 'journal') questId = ''; if (m === 'pets') stable = false; document.querySelector(`#bar [data-open=${m}]`)?.classList.remove('new'); return show(m); }
  if (id === 'KeyR') toggleRun(); else if (id === 'KeyH') act(() => ride()); else if (id === 'KeyF') takeAll(); else if (id === 'KeyX') lidFlip(); else if (id === 'Enter') $('chat').focus();
}
function kbPress(e) { // comes before everything else: picking a new key, and the F keys, which also work while you type
  if (!G.started || G.hold || e.ctrlKey || e.altKey || e.metaKey) return;
  if (KB.wait) { if (openPanel !== 'keys') KB.wait = null; else { if (/^(Shift|Control|Alt|Meta|OS)/.test(e.code)) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; const [id, i] = KB.wait; if (e.code === 'Escape') { KB.wait = null; PANELS.keys.draw(); } else if (e.code === 'Backspace' || e.code === 'Delete') kbSet(id, i, null); else if (KBNO.test(e.code) || !KBCODE.test(e.code)) { log(e.code === 'F11' ? 'F11 is for full screen. Pick another key.' : 'That key cannot be used. Pick another one.', '#ffb08f'); } else kbSet(id, i, e.code); return; } }
  const id = /^F\d+$/.test(e.code) && KB.of[e.code]; if (!id) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat || !$('talk').hidden) return; document.activeElement?.blur?.(); kbDo(id, e);
}
// ---------- the window ----------
function kbDraw() {
  const cell = (id, i) => { const w = KB.wait && KB.wait[0] === id && KB.wait[1] === i; return `<button data-kb="${id}:${i}" class="${w ? 'wait' : ''}${KB.map[id][i] ? '' : ' nokey'}" aria-label="${KB.name[id]}, ${i ? 'second' : 'first'} key: ${kbWord(KB.map[id][i])}">${w ? 'Press a key' : esc(kbWord(KB.map[id][i]))}</button>`; };
  body(`<p class="gap">Click a key, then press the one you want. Everything can have two keys. Backspace takes a key away, Esc leaves it as it was.</p><div class="row kbt"><button id="kbBack"${KB.same ? ' disabled' : ''}>Put all keys back</button><button id="kbMenu">Back to the menu</button></div>${KBACTS.map(([t, l]) => `<h3>${t}</h3><div class="kbl">${l.map(([id, n]) => `<span>${n}</span>${cell(id, 0)}${cell(id, 1)}`).join('')}</div>`).join('')}`);
  $('pb').querySelectorAll('[data-kb]').forEach(b => { b.onclick = () => { const [id, i] = b.dataset.kb.split(':'); KB.wait = KB.wait && KB.wait[0] === id && KB.wait[1] === +i ? null : [id, +i]; kbDraw(); }; });
  $('kbBack').onclick = () => { KB.map = kbFresh(); KB.wait = null; kbKeep(); log('All keys are back to how they were at the start.', '#ffe08a'); }; $('kbMenu').onclick = () => { KB.wait = null; show('menu'); };
}
function kbStart() {
  PANELS.keys = { t: 'Keys', draw: kbDraw }; kbLoad(); addEventListener('keydown', kbPress, true);
  const l = log, b = body, n = banner; log = (t, c, chat) => l(chat ? t : keyText(t), c, chat); body = h => b(openPanel === 'keys' || openPanel === 'friends' ? h : keyText(h)); banner = (t, s = '') => n(t, keyText(s));
}
