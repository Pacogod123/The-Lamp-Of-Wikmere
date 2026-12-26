// The rune pouch: up to four kinds of runes in one bag place. Spells take runes from it first.
G.pouch = {}; G.pouchFill = true; const POUCHN = 4;
SHAPE.pouch = () => [ball(.36, '#6a4a9a', 0, -.08, 0, 0, 0, 0, 1, .95, .8), cyl(.2, .13, .18, 8, '#8a68c0', 0, .3), cyl(.15, .15, .07, 8, '#ffd45a', 0, .22), cyl(.13, .14, .08, 7, '#7fe8ff', 0, -.08, .29, HP2)];
ITEMS.runepouch = I('Rune pouch', 'Holds four kinds of runes in one place of your bag. Your spells use them straight from the pouch.', 900, 'tool', ['pouch'], { stack: 1, bind: 1, pouch: 1 });
RECIPES.bench.list.push(ri('runepouch', { silk: 4, hide: 6, wayrune: 10 }, 30, 420, 'tailor')); sells('nessa', ['runepouch']); sells('sable', ['runepouch']);
const isRune = id => ITEMS[id]?.cat === 'rune', hasPouch = () => count('runepouch') > 0, runeHave = k => count(k) + (hasPouch() ? G.pouch[k] || 0 : 0);
const hasRunes = r => !r || Object.entries(r).every(([k, n]) => runeHave(k) >= n);
function payRunes(r) { for (const k in r || {}) { let n = r[k]; if (hasPouch() && G.pouch[k]) { const q = Math.min(n, G.pouch[k]); n -= q; G.pouch[k] -= q; if (!G.pouch[k]) { log(`Your rune pouch is out of ${ITEMS[k].name.toLowerCase()}s.`, '#ffb08f'); G.pouch[k] = 0; } } if (n) take(k, n); } changed(); }
function pouchPut(id, all = true) { // from the bag into the pouch
  if (!hasPouch()) return log('You need a rune pouch in your bag.'); if (!isRune(id)) return log('Only runes fit in the pouch.'); if (G.pouch[id] === undefined) { const old = Object.keys(G.pouch).find(k => !G.pouch[k]); if (Object.keys(G.pouch).length >= POUCHN) { if (!old) return log('The pouch already holds four kinds of runes. Take one kind out first.', '#ffb08f'); delete G.pouch[old]; } G.pouch[id] = 0; }
  const n = all ? count(id) : Math.min(1, count(id)); take(id, n); G.pouch[id] += n; sfx('pickup'); changed(); save();
}
function pouchTake(id) { const n = G.pouch[id]; if (n && room(id) < n) return log('Make room in your bag first.', '#ffb08f'); delete G.pouch[id]; if (n) gain(id, n, true); sfx('step'); changed(); save(); }
function pouchFill() { let n = 0; const ids = [...new Set(G.bag.filter(s => s.id && isRune(s.id)).map(s => s.id))].sort((a, b) => (G.pouch[b] !== undefined) - (G.pouch[a] !== undefined)); for (const id of ids) if (G.pouch[id] !== undefined || Object.keys(G.pouch).filter(k => G.pouch[k]).length < POUCHN) { pouchPut(id); n++; } if (!n) log(ids.length ? 'The pouch already holds four other kinds.' : 'There are no loose runes in your bag.'); }
const pouchCatch = (id, n) => { if (!G.pouchFill || !(G.pouch[id] >= 0) || !isRune(id) || !hasPouch()) return false; G.pouch[id] += n; return true; }; // runes you pick up go straight in
// ---------- saved sets: remember what is in the pouch and fill it the same way again later ----------
G.psets = []; const PSETS = 12; let poEd = -1;
const nearBank = () => G.area.ents.some(e => (e.type === 'thing' && /bank chest/i.test(e.name) || e.type === 'npc' && PEOPLE[e.id]?.bank) && Math.hypot(e.x - P.x, e.z - P.z) < 9 && (!e.when || e.when())), runesOf = o => Object.entries(o).filter(([k, n]) => n > 0 && isRune(k));
function psetSave(i, name) {
  const r = runesOf(G.pouch); if (!r.length) return log('Put some runes in the pouch first, then save them as a set.', '#ffb08f');
  if (i === undefined) { if (G.psets.length >= PSETS) return log(`You can save ${PSETS} sets. Delete one first.`, '#ffb08f'); G.psets.push({ n: name || `Set ${G.psets.length + 1}`, r }); } else G.psets[i].r = r; sfx('quest'); log(`Saved the rune set "${G.psets[i ?? G.psets.length - 1].n}".`, '#9ff0a0'); changed(); save();
}
function psetLoad(i) { // runes come from the pouch, then the bag, then the bank when one is close by
  const S = G.psets[i]; if (!S) return; if (!hasPouch()) return log('You need a rune pouch in your bag.', '#ffb08f'); const want = S.r.filter(([k]) => isRune(k)), W = Object.fromEntries(want), bank = nearBank(), old = { ...G.pouch }, inBank = k => G.bank.find(s => s.id === k), miss = [];
  const out = runesOf(old).filter(([k]) => !W[k]), full = bank ? G.bank.length + out.filter(([k]) => !inBank(k)).length > BANK : (() => { let free = BAG - G.bag.length; for (const [k, n] of want) if (count(k) && count(k) + (old[k] || 0) <= n) free++; return out.filter(([k]) => !count(k)).length > free; })();
  if (full) return log(bank ? 'Your bank is too full to take the other runes.' : 'Make room in your bag for the runes that are in the pouch now.', '#ffb08f');
  const next = {}; for (const [k, n] of want) {
    let have = old[k] || 0; if (have > n && bank) { const b = inBank(k); if (b) { b.n += have - n; have = n; } }
    const a = Math.min(Math.max(0, n - have), count(k)); if (a) { take(k, a); have += a; } if (have < n && bank) { const b = inBank(k); if (b) { const q = Math.min(n - have, b.n); b.n -= q; have += q; if (!b.n) G.bank.splice(G.bank.indexOf(b), 1); } }
    next[k] = have; if (have < n) miss.push(`${coinsT(n - have)} ${ITEMS[k].name.toLowerCase()}${n - have > 1 ? 's' : ''}`);
  }
  G.pouch = next; for (const [k, n] of out) if (bank) { const b = inBank(k); if (b) b.n += n; else G.bank.push({ id: k, n }); } else gain(k, n, true);
  sfx('pickup'); log(miss.length ? `Loaded "${S.n}", but you are short of ${miss.join(', ')}${bank ? '' : '. At a bank it also uses the runes you store there'}.` : `Loaded "${S.n}" into your rune pouch.`, miss.length ? '#ffb08f' : '#9ff0a0'); changed(); save();
}
function drawPsets(have) {
  const bank = nearBank(), av = k => (G.pouch[k] || 0) + count(k) + (bank ? G.bank.find(s => s.id === k)?.n || 0 : 0), now = JSON.stringify(runesOf(G.pouch).sort());
  return `<h3>Saved sets</h3><p><small>${bank ? 'You are at a bank, so loading a set takes the runes from your bank and puts the others back there.' : 'Loading a set uses the runes in your bag. Do it at a bank to use the runes you store there.'}</small></p>
  <div class="psl">${G.psets.map((s, i) => `<div class="pst${JSON.stringify([...s.r].sort()) === now ? ' on' : ''}">${poEd === i ? `<form id="psF"><input id="psR" maxlength="18" autocomplete="off" aria-label="Name of this set" value="${esc(s.n)}"><button class="big">Save name</button></form>` : `<b>${esc(s.n)}</b>`}<span class="psr">${s.r.map(([k, n]) => `<span title="${ITEMS[k]?.name || ''}, ${coinsT(n)}" class="${av(k) < n ? 'lo' : ''}"><img src="${ICON[k] || ''}" alt="${ITEMS[k]?.name || ''}">${short(n)}</span>`).join('')}</span><span class="psb"><button class="big" data-ps="load,${i}" ${have ? '' : 'disabled'}>Load</button><button data-ps="over,${i}" title="Replace this set with what is in the pouch now">Update</button><button data-ps="name,${i}">Rename</button><button data-ps="del,${i}">Delete</button></span></div>`).join('') || '<p class="none">No sets yet. Fill the pouch the way you like it, then save it here.</p>'}</div>
  <form class="row" id="psN"><input id="psQ" maxlength="18" autocomplete="off" placeholder="Name, like Fire spells" aria-label="Name of the new set"><button class="big" ${runesOf(G.pouch).length && G.psets.length < PSETS ? '' : 'disabled'}>Save this pouch</button></form>`;
}
function drawPouch() {
  const keepQ = $('psQ')?.value || ''; if ($('psR') && document.activeElement === $('psR')) return; const have = hasPouch(), k = Object.keys(G.pouch), loose = [...new Set(G.bag.filter(s => s.id && isRune(s.id)).map(s => s.id))];
  body(`${have ? '' : '<p class="gap">You need a rune pouch in your bag. Nessa in Wickmere sells them, or make one at a workbench.</p>'}<div class="pch">${Array.from({ length: POUCHN }, (_, i) => { const id = k[i]; return `<button class="slot" data-po="${id || ''}" ${id ? '' : 'disabled'} aria-label="${id ? `${ITEMS[id].name}, ${G.pouch[id]}. Take out` : 'Empty place'}">${id ? `<img src="${ICON[id]}" alt=""><i>${short(G.pouch[id])}</i>` : ''}</button><span>${id ? `<b>${ITEMS[id].name}</b><small>${G.pouch[id] ? 'Click to take out' : 'Used up'}</small>` : '<small>Empty</small>'}</span>`; }).join('')}</div>
  <div class="row"><button class="big" id="poF" ${have && loose.length ? '' : 'disabled'}>Fill from my bag</button><button id="poE" ${k.some(i => G.pouch[i]) ? '' : 'disabled'}>Empty it</button></div>${drawPsets(have)}<label class="ck"><input type="checkbox" id="poA" ${G.pouchFill ? 'checked' : ''}> Put runes I get straight into the pouch when it holds that kind</label>
  <p class="gap"><small>Runes in the pouch count for every spell. Take them out to sell them or to hand them in for a quest.</small></p>${nearBank() ? '<div class="row"><button id="psK">Open the bank</button></div>' : ''}`);
  const pb = $('pb'); if ($('psK')) $('psK').onclick = openBank; $('psQ').value = keepQ; $('psN').onsubmit = e => { e.preventDefault(); const n = str($('psQ').value, 18).trim(); $('psQ').value = ''; document.activeElement.blur(); psetSave(undefined, n); drawPouch(); };
  if ($('psF')) { $('psF').onsubmit = e => { e.preventDefault(); G.psets[poEd].n = str($('psR').value, 18).trim() || G.psets[poEd].n; poEd = -1; document.activeElement.blur(); drawPouch(); save(); }; }
  pb.querySelectorAll('[data-ps]').forEach(b => { b.onclick = () => { const [w, j] = b.dataset.ps.split(','), i = +j; if (w === 'load') return psetLoad(i); if (w === 'name') { poEd = i; drawPouch(); return $('psR').select(); } if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = w === 'del' ? 'Really delete?' : 'Replace it?'; return; } if (w === 'over') return psetSave(i); G.psets.splice(i, 1); poEd = -1; drawPouch(); save(); }; }); pb.querySelectorAll('[data-po]').forEach(b => { b.onclick = () => pouchTake(b.dataset.po); }); $('poF').onclick = pouchFill; $('poE').onclick = () => { for (const i of Object.keys(G.pouch)) pouchTake(i); }; $('poA').onchange = e => { G.pouchFill = e.target.checked; save(); };
}
