// The bag: a window of its own that can stay open beside the bank, a shop, the market or a trade. Also item pop-ups, dragging, clicking away from menus, and the size of the chat box.
let bagOpen = false, bagAuto = false, bagPin = false, uiDown = false, opened = null, dragI = null, noClick = false;
const pref = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem('wickmere-' + k)); localStorage.setItem('wickmere-' + k, JSON.stringify(v)); } catch { } return null; };
const WITHBAG = { bank: ['Click to store', 'Click to put it in the bank'], shop: ['Click to sell', 'Click to sell'], market: ['Click to see its price', 'Click to see what it sells for'], trade: ['Click to offer', 'Click to offer it'], pouch: ['Click runes to put them in', 'Click to put it in the pouch'] };
const STATIONS = ['bank', 'shop', 'market', 'plot', 'build', 'ways', 'ports', 'songs']; // these close when you walk away from them
const DOLL = ['amulet', 'helm', 'ring', 'weapon', 'armour', 'shield', '', 'legs', 'boots'], GHOST = { weapon: 'sword', helm: 'helm', armour: 'armour', legs: 'legs', boots: 'boots', shield: 'shield', amulet: 'amulet', ring: 'ring' };
const nameOf = s => s.gear ? s.gear.name : ITEMS[s.id].name;

function showBag(on = !bagOpen, auto = false) {
  bagOpen = on; bagAuto = on && auto; $('bagw').hidden = !on; hideTip(); if (on) { $('talk').hidden = true; drawBag(); }
  document.querySelector('#bar [data-open=bag]').setAttribute('aria-pressed', on);
}
function drawBag() {
  const s = stats(), used = G.bag.length, w = WITHBAG[openPanel], stat = (n, v) => `<div><dt>${n}</dt><dd>${v}</dd></div>`;
  $('bagN').textContent = `${used}/${BAG}`; $('bagN').classList.toggle('full', used >= BAG); $('bagPin').setAttribute('aria-pressed', bagPin); $('bagPin').textContent = bagPin ? 'Pinned' : 'Pin';
  $('bagb').innerHTML = `<div class="gearrow"><div class="doll">${DOLL.map(k => { if (!k) return '<span></span>'; const g = G.gear[k], ic = g ? gearIcon(g) : ICON[GHOST[k] + 'iron']; return `<button class="slot${g ? '' : ' ghost'}" data-worn="${k}" ${g ? `style="--r:${RARITY[g.rarity].c}"` : ''} aria-label="${SLOTS[k]}: ${g ? esc(g.name) : 'empty'}">${ic ? `<img src="${ic}" alt="" draggable="false">` : ''}</button>`; }).join('')}</div>
    <dl class="stats">${stat('Highest hit', s.maxHit) + stat('Defence', s.def) + stat('Critical', s.crit + '%') + stat('Health', s.max)}</dl></div>
    <div class="grid baggrid">${Array.from({ length: Math.max(BAG, used) }, (_, i) => slotHtml(G.bag[i], i).replace('<img ', '<img draggable="false" ')).join('')}</div>
    <footer><span class="coinline"><img src="${ICON.coins}" alt="Coins">${G.coins.toLocaleString()}</span><em>${w ? w[0] : 'Right-click for more'}</em>${openPots(G.bag).length ? '<button data-decant="1" title="Pour open potion bottles together into full ones">Decant</button>' : ''}<button data-sort="bag">Sort</button></footer>`;
}
function sortItems(l, big = l === G.bank) { // tools, then food and potions, then gear, then everything else; loose stacks are put together
  const out = [], rank = s => s.gear ? 2 : TOOLS[s.id] || ITEMS[s.id].cat === 'tool' ? 0 : ITEMS[s.id].heal || ITEMS[s.id].buff || ITEMS[s.id].sip ? 1 : ITEMS[s.id].quest ? 9 : ITEMS[s.id].bind ? 8 : 3, sum = {};
  for (const s of l) if (s.gear) out.push(s); else sum[s.id] = (sum[s.id] || 0) + s.n;
  for (const id in sum) for (let n = sum[id], m = big ? Infinity : ITEMS[id].stack; n > 0; n -= m) out.push({ id, n: Math.min(n, m) });
  out.sort((a, b) => rank(a) - rank(b) || (a.gear ? Object.keys(SLOTS).indexOf(a.gear.slot) - Object.keys(SLOTS).indexOf(b.gear.slot) || gearValue(b.gear) - gearValue(a.gear) : ITEMS[a.id].cat.localeCompare(ITEMS[b.id].cat) || ITEMS[a.id].name.localeCompare(ITEMS[b.id].name))); l.splice(0, l.length, ...out);
}
function swapItems(l, i, j) { if (i === j || !l[i]) return; if (l[j]) [l[i], l[j]] = [l[j], l[i]]; else l.push(...l.splice(i, 1)); sfx('step'); changed(); }

function slipItem(l, i, j) { if (i === j || !l[i]) return; l.splice(Math.min(j, l.length - 1), 0, ...l.splice(i, 1)); sfx('step'); changed(); } // it takes that place, and the others move along

// ---------- opening and closing ----------
function panelBag(id) { // called whenever a window opens or closes
  opened = STATIONS.includes(id) ? [P.x, P.z, G.area] : null; hideTip();
  if (WITHBAG[id]) { if (!bagOpen) showBag(true, true); else drawBag(); } else if (bagAuto && !bagPin) showBag(false); else if (bagOpen) drawBag();
}
function clickOut() { // a click on the world closes whatever is open. Only a pinned bag and the prayer window stay, so you can switch prayers while you fight
  let did = false; if (!$('talk').hidden) { runTalk(null, null); did = true; } if (openPanel && openPanel !== 'prayer' && !deskKeep()) { show(null); did = true; } if (bagOpen && !bagPin) { showBag(false); did = true; } if (did) hideTip(); return did;
}
function uiTick(dt) {
  playTick(dt);
  if (opened && (P.dead || opened[2] !== G.area || Math.hypot(P.x - opened[0], P.z - opened[1]) > 5)) { opened = null; if (!$('talk').hidden) runTalk(null, null); if (STATIONS.includes(openPanel)) show(null); }
  if (openPanel === 'combat') for (const b of document.querySelectorAll('[data-sk]')) { const c = G.cd[b.dataset.sk] || 0, t = c > 0 ? `Ready in ${Math.ceil(c)}` : `Key ${b.dataset.sk}`, e = b.lastElementChild; if (e.textContent !== t) e.textContent = t; }
  if (tipOn && !tipOn.isConnected) { const e = document.elementFromPoint(tipAt[0], tipAt[1])?.closest('button'); e && !dragI ? tipShow(e) : hideTip(); }
}

// ---------- a pop-up beside whatever you point at ----------
let tipOn = null, tipAt = [0, 0];
function hideTip() { tipOn = null; $('itip').hidden = true; }
function tipShow(b) {
  const d = b.dataset, w = WITHBAG[openPanel], sell = openPanel === 'shop', say = (s, t) => tipFor(s).replace(/<small>[^<]*<\/small>$/, `<small>${t}</small>`); let h = '';
  if (d.bag !== undefined) { const s = G.bag[+d.bag]; h = s ? !w ? tipFor(s) : sell ? tipFor(s, true) : say(s, w[1]) : ''; } else if (d.bank !== undefined) { const s = G.bank[+d.bank]; h = s ? say(s, 'Click to take it out') : ''; }
  else if (d.worn) h = G.gear[d.worn] ? tipFor({ gear: G.gear[d.worn] }) : `<b>${SLOTS[d.worn]}</b><small>Nothing here yet</small>`;
  else if (d.toff || d.tin) { const s = d.toff ? NET.tr?.items[+d.toff] : NET.tr?.theirs?.items[+d.tin]; h = s ? say(s, d.toff ? 'Click to take it back' : 'They are offering this') : ''; }
  else if (d.buy) h = say({ id: d.buy }, `Click to buy for ${shopPrice(d.buy).toLocaleString()}`); else if (d.gear && openPanel === 'shop') { const g = SHOPS[shopId].stock[+d.gear]; h = g ? say({ gear: g }, `Click to buy for ${buyPrice(gearValue(g)).toLocaleString()}`) : ''; }
  if (!h) return hideTip(); const t = $('itip'); t.innerHTML = h; t.hidden = false; tipOn = b; tipMove();
}
function tipMove() { const t = $('itip'), q = t.getBoundingClientRect(); let x = tipAt[0] + 18, y = tipAt[1] + 16; if (x + q.width > innerWidth - 8) x = tipAt[0] - q.width - 14; t.style.transform = `translate(${Math.max(8, x)}px,${clamp(y, 8, Math.max(8, innerHeight - q.height - 8))}px)`; }

// ---------- dragging ----------
function dragEnd(e) {
  const D = dragI; dragI = null; $('ghost').hidden = true; if (!D?.on) return; noClick = true; setTimeout(() => { noClick = false; }, 0); if (e.type !== 'pointerup') return;
  const at = document.elementFromPoint(e.clientX, e.clientY); if (!at) return; const slot = at.closest('[data-bag],[data-bank],[data-worn]'), d = slot?.dataset || {}, inBag = at.closest('#bagw'), inPanel = at.closest('#panel');
  if (D.k === 'bag') { const i = G.bag.indexOf(D.s); if (i < 0) return;
    if (d.bag !== undefined) G.bag[+d.bag]?.id === 'runepouch' && D.s.id && isRune(D.s.id) ? pouchPut(D.s.id) : potOf(D.s.id) && potOf(D.s.id) === potOf(G.bag[+d.bag]?.id) && G.bag[+d.bag].id !== D.s.id ? decant(potOf(D.s.id)) : slipItem(G.bag, i, +d.bag); else if (at.closest('.doll')) { if (D.s.gear) act(() => { const k = G.bag.indexOf(D.s); if (k >= 0) useSlot(k); }); }
    else if (inPanel && openPanel === 'bank') { const t = at.closest('[data-bt]'); if (t && +t.dataset.bt >= 0) bk.tab = +t.dataset.bt; store(i, 0); } else if (inPanel && WITHBAG[openPanel]) bagClick(i, e); else if (at === canvas) { if (D.s.id && ITEMS[D.s.id].quest) return log('You need that for your story. It stays in your bag.'); if (bound(D.s)) return log('That is special. Right-click it if you really want to drop it.'); act(() => { const k = G.bag.indexOf(D.s); if (k >= 0) dropSlot(k); }); } }
  if (D.k === 'bank') { const i = G.bank.indexOf(D.s); if (i < 0) return; const tb = at.closest('[data-bt],#bkNew'); if (inBag) fetchBank(i, bk.n); else if (tb) { const t = tb.id ? newTab() : +tb.dataset.bt; if (t >= 0 && !(tb.id && !t)) toTab(D.s, t); } else if (d.bank !== undefined) { const o = G.bank[+d.bank], a = tabOf(D.s), b = o && tabOf(o); if (o && a !== b) { if (b) D.s.t = b; else delete D.s.t; } swapItems(G.bank, i, +d.bank); } }
  if (D.k === 'worn' && inBag && !at.closest('.doll')) act(() => unequip(D.w));
}
function bagClick(i, e) { // what a click on something in your bag does depends on what else is open
  const s = G.bag[i]; if (!s) return; if (!e?.shiftKey && swapRun(swapItem(s), () => bagMenu(e?.clientX || 0, e?.clientY || 0, i))) return;
  if (openPanel === 'bank') store(i, bk.n);
  else if (openPanel === 'pouch') s.id && isRune(s.id) ? pouchPut(s.id) : s.id === 'runepouch' ? show(null) : log('Only runes fit in the pouch.');
  else if (openPanel === 'trade') { if (bound(s)) return note('You cannot trade that.'); NET.change(t => { if (t.items.length >= 8) return note('Eight items at a time.'); if (s.gear) { if (!t.items.some(q => q.gear === s.gear)) t.items.push({ gear: s.gear }); } else { const q = t.items.find(q => q.id === s.id), left = count(s.id) - (q?.n || 0), n = e.shiftKey ? 1 : Math.min(left, s.n); if (left > 0) q ? q.n += n : t.items.push({ id: s.id, n }); } }); }
  else if (openPanel === 'shop') sellHere(s, 1);
  else if (openPanel === 'market') { if (bound(s) || (s.id && !TRADE.includes(s.id))) return log(potOf(s.id) ? 'The market only takes full bottles. Decant your open ones first.' : "The market doesn't trade that."); Object.assign(mk, { tab: 'mine', w: null, r: 0, p: 0, say: '', side: 'sell', g: s.gear ? s.gear.uid : null, id: s.gear ? null : s.id, n: s.gear ? 1 : count(s.id) }); PANELS.market.draw(); }
  else act(() => { const k = G.bag.indexOf(s); if (k >= 0) e.shiftKey ? dropSlot(k) : useSlot(k); }, !!(s.id && ITEMS[s.id].heal && !e.shiftKey));
}
function sellHere(s, n) { if (bound(s)) return note("You can't sell that."); const i = G.bag.indexOf(s); if (i < 0) return; const v = sellPrice(s); if (s.gear) { G.bag.splice(i, 1); n = 1; } else { n = Math.min(n, count(s.id)); take(s.id, n); } G.coins += v * n; sfx('coin'); note(`Sold ${n > 1 ? n + ' ' : ''}${nameOf(s)} for ${(v * n).toLocaleString()} coins.`); changed(); }

// ---------- chat box size ----------
function chatSize(w, h, keep) {
  const W = clamp(Math.round(w), 250, Math.max(250, Math.min(720, innerWidth * (innerWidth < 900 ? .7 : .48)))), H = clamp(Math.round(h), 70, Math.max(70, innerHeight * .5)); document.documentElement.style.setProperty('--chatw', W + 'px'); document.documentElement.style.setProperty('--chath', H + 'px'); logBox.scrollTop = logBox.scrollHeight; if (keep) pref('chat', [W, H]);
}
function bagStart() {
  { const q = pref('gfx'); if (GFXQ[q]) { GFX.set = q; gfxUse(q); } else if (TOUCH) gfxUse('mid'); const s = pref('see'); if (SEEQ[s]) SEE.set = s; LID.off = pref('roofs') === 'off'; } const wins = $('wins'); bagPin = pref('pin') === true; const c = pref('chat'), size = () => { const q = pref('chat'); Array.isArray(q) && q.every(Number.isFinite) ? chatSize(...q) : chatSize(340, 150); }; size(); addEventListener('resize', size);
  addEventListener('pointerdown', e => { uiDown = !!e.target.closest?.('#wins,#talk'); }, true); const off = () => setTimeout(() => { uiDown = false; }, 0); addEventListener('pointerup', off, true); addEventListener('pointercancel', off, true); addEventListener('blur', () => { uiDown = false; dragI = null; $('ghost').hidden = true; });
  wins.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse' || dragI?.on) return; tipAt = [e.clientX, e.clientY]; const b = e.target.closest('button'); b ? tipShow(b) : hideTip(); }); wins.addEventListener('pointerleave', hideTip); wins.addEventListener('pointermove', e => { tipAt = [e.clientX, e.clientY]; if (tipOn) tipMove(); });
  wins.addEventListener('focusin', e => { const b = e.target.closest('button'); if (b?.matches(':focus-visible')) { const q = b.getBoundingClientRect(); tipAt = [q.right - 10, q.bottom - 10]; tipShow(b); } }); wins.addEventListener('focusout', hideTip);
  wins.addEventListener('pointerdown', e => { if (e.button) return; const b = e.target.closest('[data-bag],[data-bank],[data-worn]'); if (!b) return; const d = b.dataset, k = d.bag !== undefined ? 'bag' : d.bank !== undefined ? 'bank' : 'worn', s = k === 'bag' ? G.bag[+d.bag] : k === 'bank' ? G.bank[+d.bank] : G.gear[d.worn] && { gear: G.gear[d.worn] }; if (s) dragI = { k, s, w: d.worn, x: e.clientX, y: e.clientY, on: false }; });
  addEventListener('pointermove', e => { if (!dragI) return; if (!dragI.on) { if (Math.hypot(e.clientX - dragI.x, e.clientY - dragI.y) < 7) return; dragI.on = true; hideTip(); const s = dragI.s; $('ghost').src = s.gear ? gearIcon(s.gear) : ICON[s.id]; $('ghost').hidden = false; } $('ghost').style.transform = `translate(${e.clientX - 26}px,${e.clientY - 26}px)`; });
  addEventListener('pointerup', dragEnd); addEventListener('pointercancel', dragEnd); wins.addEventListener('click', e => { if (noClick) { e.stopPropagation(); e.preventDefault(); } }, true);
  $('bagX').onclick = () => showBag(false); $('bagPin').onclick = e => { bagPin = !bagPin; bagAuto = bagAuto && !bagPin; pref('pin', bagPin); drawBag(); e.currentTarget.blur(); };
  const g = $('chgrip'); let from = null; g.onpointerdown = e => { from = [e.clientX, e.clientY, $('chatbox').offsetWidth, logBox.offsetHeight]; g.setPointerCapture(e.pointerId); e.preventDefault(); }; g.onpointermove = e => { if (from) chatSize(from[2] + e.clientX - from[0], from[3] + from[1] - e.clientY); }; g.onpointerup = g.onpointercancel = e => { if (from) chatSize($('chatbox').offsetWidth, logBox.offsetHeight, true); from = null; }; g.ondblclick = () => chatSize(340, 150, true);
  g.onkeydown = e => { const d = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, 20], ArrowDown: [0, -20] }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); chatSize($('chatbox').offsetWidth + d[0], logBox.offsetHeight + d[1], true); } };
  $('hpB').onclick = e => { act(() => skill(4), true); e.currentTarget.blur(); }; $('faB').onclick = e => { act(() => skill(5), true); e.currentTarget.blur(); }; $('faB').oncontextmenu = e => { e.preventDefault(); if (G.started) quickSetup(); };
}
