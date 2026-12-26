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
function drawPouch() {
  const have = hasPouch(), k = Object.keys(G.pouch), loose = [...new Set(G.bag.filter(s => s.id && isRune(s.id)).map(s => s.id))];
  body(`${have ? '' : '<p class="gap">You need a rune pouch in your bag. Nessa in Wickmere sells them, or make one at a workbench.</p>'}<div class="pch">${Array.from({ length: POUCHN }, (_, i) => { const id = k[i]; return `<button class="slot" data-po="${id || ''}" ${id ? '' : 'disabled'} aria-label="${id ? `${ITEMS[id].name}, ${G.pouch[id]}. Take out` : 'Empty place'}">${id ? `<img src="${ICON[id]}" alt=""><i>${short(G.pouch[id])}</i>` : ''}</button><span>${id ? `<b>${ITEMS[id].name}</b><small>${G.pouch[id] ? 'Click to take them out' : 'Used up. More go in when you find them'}</small>` : '<small>Empty</small>'}</span>`; }).join('')}</div>
  <div class="row"><button class="big" id="poF" ${have && loose.length ? '' : 'disabled'}>Fill from my bag</button><button id="poE" ${k.some(i => G.pouch[i]) ? '' : 'disabled'}>Empty it</button></div><label class="ck"><input type="checkbox" id="poA" ${G.pouchFill ? 'checked' : ''}> Put runes I get straight into the pouch when it holds that kind</label>
  <p class="gap"><small>Runes in the pouch count for every spell. Take them out to sell them or to hand them in for a quest.</small></p>`);
  const pb = $('pb'); pb.querySelectorAll('[data-po]').forEach(b => { b.onclick = () => pouchTake(b.dataset.po); }); $('poF').onclick = pouchFill; $('poE').onclick = () => { for (const i of Object.keys(G.pouch)) pouchTake(i); }; $('poA').onchange = e => { G.pouchFill = e.target.checked; save(); };
}
