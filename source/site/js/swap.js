// What left click does. Every line of a right-click menu has a small mouse button next to it: press it, and left click does that from now on, for everything of that kind.
Object.assign(G, { swap: {} }); // kind of thing: the action you chose. Nothing in here means the normal one
const SWP = { grab: 0, got: null, shift: 0, max: 200 };
const swapName = (t, nm) => { const s = t.replace(/ \([^)]*\)$/, ''); return nm && s === 'Take ' + nm ? 'Take' : s; }; // the action without levels, so it stays the same when a number changes
const swapKey = e => !e ? '' : e.type === 'loot' ? 'loot' : e.type === 'peer' ? 'peer' : e.type === 'mob' ? 'mob:' + e.kind : e.type === 'folk' ? 'folk:' + e.folk : e.type === 'npc' ? 'npc:' + e.id : e.type === 'node' ? 'node:' + (e.kind || e.nt) : e.stall ? 'stall:' + e.stall : 'thing:' + String(e.name).slice(0, 40);
const swapItem = s => !s?.id ? '' : openPanel === 'bank' ? 'store:' + s.id : openPanel === 'shop' ? 'sell:' + s.id : ['trade', 'pouch', 'market'].includes(openPanel) ? '' : 'item:' + s.id;
const swapOk = (t, k) => t !== 'Walk here' && !/^(Mark this|Remove the mark|Remove all|Open in the admin)/.test(t) && !(k === 'loot' && /^Take ./.test(t) && t !== 'Take all');
function swapLabel(k) { // the same in words, for the list
  const [a, id] = [k.slice(0, k.indexOf(':')), k.slice(k.indexOf(':') + 1)]; if (k === 'loot') return 'Things on the ground'; if (k === 'peer') return 'Other players'; const it = ITEMS[id]?.name || id;
  return { mob: MOBS[id]?.name, folk: FOLK[id]?.n, npc: PEOPLE[id]?.n, node: NODES[id]?.name, stall: STEALS[id]?.n && `Stall: ${STEALS[id].n}`, thing: id, item: it, store: `${it}, with the bank open`, take: `${it}, in the bank`, sell: `${it}, in a shop` }[a] || id;
}
function swapSet(k, t) { // the same one again, or the normal one, puts it back to normal
  if (!t) delete G.swap[k]; else { if (!G.swap[k] && Object.keys(G.swap).length >= SWP.max) return log(`You can change ${SWP.max} of these. Put one back to normal first.`, '#ffb08f'); G.swap[k] = t.slice(0, 40); }
  sfx('step'); log(t ? `Left click now does "${t}" here: ${swapLabel(k)}.` : `Left click is back to normal: ${swapLabel(k)}.`, '#8fd0ff'); save();
}
function swapRun(k, open) { // does your chosen action, if this thing has it right now. False: do the normal one
  const want = k && G.swap[k]; if (!want || SWP.shift) return false; SWP.grab = 1; SWP.got = null; try { open(); } finally { SWP.grab = 0; } const it = SWP.got?.items.find(([t]) => swapName(t, SWP.got.title) === want); SWP.got = null; if (!it) return false; it[1](); return true;
}
const clickOn = e => { if (!swapRun(swapKey(e), () => worldMenu(mouse.x, mouse.y, e))) aimAt(e); };
const MOUSEI = '<svg viewBox="0 0 16 20" aria-hidden="true"><rect x="2" y="1.5" width="12" height="17" rx="6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 2.3v6.2H2.8V7.4A5.1 5.1 0 0 1 8 2.3z" fill="currentColor"/></svg>';
function swapRow(c, t, title, k, first, fill) { // the small button next to one line
  const s = document.createElement('button'), id = swapName(t, title), on = () => (G.swap[k] || first) === id; s.className = 'sw'; s.innerHTML = MOUSEI; s.dataset.sw = id; s.setAttribute('aria-pressed', !!on()); s.setAttribute('aria-label', `Left click: ${id}`); s.title = on() ? 'This is what left click does' : 'Make this the left click';
  s.onclick = e => { e.stopPropagation(); swapSet(k, id === first || G.swap[k] === id ? '' : id); fill(); }; c.append(s);
}
function drawSwap() {
  const l = Object.keys(G.swap).sort((a, b) => swapLabel(a).localeCompare(swapLabel(b))); body(`<p class="gap">${TOUCH ? 'Hold your finger on' : 'Right-click'} something, then press the small mouse next to a line. From then on ${TOUCH ? 'a tap' : 'left click'} does that, for everything of that kind.${TOUCH ? '' : ' Hold Shift and click in the world to do the normal thing once.'}</p>${l.length ? `<ul class="frl swl">${l.map(k => `<li><div><b>${esc(swapLabel(k))}</b><small>${esc(G.swap[k])}</small></div><button data-unsw="${esc(k)}">Back to normal</button></li>`).join('')}</ul><div class="row"><button id="swAll">Put everything back to normal</button></div>` : '<p>You have not changed anything yet.</p>'}`);
  $('pb').querySelectorAll('[data-unsw]').forEach(b => { b.onclick = () => { swapSet(b.dataset.unsw, ''); drawSwap(); }; }); const a = $('swAll'); if (a) a.onclick = () => { if (!a.dataset.sure) { a.dataset.sure = 1; a.textContent = 'Click again to reset all of them'; return; } G.swap = {}; save(); drawSwap(); };
}
function swapRestore() { const o = {}; if (G.swap && typeof G.swap === 'object') for (const k of Object.keys(G.swap).slice(0, SWP.max)) if (typeof G.swap[k] === 'string') o[k] = G.swap[k].slice(0, 40); G.swap = o; }
addEventListener('pointerdown', e => { SWP.shift = e.shiftKey; }, true);
