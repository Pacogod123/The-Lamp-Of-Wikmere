// Potions: every bottle holds four doses. Each sip takes one, and half-empty bottles can be poured together again.
// The plain item is the full bottle. potion_3, potion_2 and potion_1 are the same potion with less left in it.
const DOSES = 4, POTS = Object.keys(ITEMS).filter(k => ITEMS[k].cat === 'potion' && (ITEMS[k].heal || ITEMS[k].buff || ITEMS[k].sip)), dosesWord = n => `${n} dose${n > 1 ? 's' : ''}`;
for (const k of POTS) {
  const t = ITEMS[k]; t.price *= 2; t.doses = DOSES; t.of = k; t.stack = 5; const d = t.desc; t.desc = `${d} Every sip does this, and a full bottle has ${dosesWord(DOSES)}.`;
  for (let n = DOSES - 1; n > 0; n--) ITEMS[`${k}_${n}`] = { ...t, name: `${t.name} (${n})`, desc: `${d} ${dosesWord(n)} left.`, price: t.price && Math.max(1, Math.round(t.price * n / DOSES)), doses: n };
}
for (const R of Object.values(RECIPES)) for (const r of R.list) if (r.item && ITEMS[r.item]?.doses) r.n = 1; // one full bottle a brew
HEALS.splice(0, HEALS.length, ...Object.keys(ITEMS).filter(k => ITEMS[k].heal).sort((a, b) => ITEMS[a].heal - ITEMS[b].heal || (ITEMS[a].doses || 0) - (ITEMS[b].doses || 0))); // opened bottles are used up first
const potOf = id => id && ITEMS[id]?.of, potId = (k, n) => n >= DOSES ? k : `${k}_${n}`, pips = s => s?.id && potOf(s.id) ? `<em class="ds" aria-hidden="true">${ITEMS[s.id].doses}</em>` : '', openPots = l => { const c = {}; for (const s of l) if (potOf(s.id) && ITEMS[s.id].doses < DOSES) c[ITEMS[s.id].of] = (c[ITEMS[s.id].of] || 0) + s.n; return Object.keys(c).filter(k => c[k] > 1); };
function sipFrom(s) { // take one dose out of this bottle. Food and other things are simply used up
  const t = ITEMS[s.id]; if (!t.doses) return take(s.id, 1); const left = t.doses - 1, id = left && potId(t.of, left), same = left && G.bag.find(b => b.id === id && b.n < t.stack);
  if (s.n === 1 && left && !same) s.id = id; else { if (!--s.n) G.bag.splice(G.bag.indexOf(s), 1); if (left) same ? same.n++ : G.bag.splice(s.n ? G.bag.indexOf(s) + 1 : G.bag.length, 0, { id, n: 1 }); }
  if (left) log(`${ITEMS[t.of].name}: ${dosesWord(left)} left in the bottle.`, '#cdbcc9'); else log(`${ITEMS[t.of].name}: that was the last dose.`, '#cdbcc9'); changed(); return true;
}
const potTotal = (l, k) => l.reduce((n, s) => n + (potOf(s.id) === k ? s.n * ITEMS[s.id].doses : 0), 0);
function decant(k, size = DOSES, quiet) { // pour every bottle of this potion in your bag into bottles of this size
  const all = potTotal(G.bag, k); if (!all) return false; const m = ITEMS[k].stack, out = [], add = (id, n) => { for (; n > 0; n -= m) out.push({ id, n: Math.min(n, m) }); }; add(potId(k, size), Math.floor(all / size)); if (all % size) add(potId(k, all % size), 1);
  const at = G.bag.findIndex(s => potOf(s.id) === k), rest = G.bag.filter(s => potOf(s.id) !== k); if (out.length + rest.length > Math.max(BAG, G.bag.length)) { log('You need more free places in your bag for that many bottles.', '#ffb08f'); return false; }
  const pos = G.bag.slice(0, at).filter(s => potOf(s.id) !== k).length; rest.splice(pos, 0, ...out); G.bag.splice(0, G.bag.length, ...rest); if (!quiet) { sfx('drink'); log(`${ITEMS[k].name}: ${out.map(s => `${s.n} with ${dosesWord(ITEMS[s.id].doses)}`).join(', ')}.`, '#a8e0ff'); } changed(); save(); return true;
}
function decantBag() { const l = openPots(G.bag); let n = 0; for (const k of l) if (decant(k, DOSES, true)) n++; if (n) { sfx('drink'); log(`You pour your open bottles together: ${l.map(k => ITEMS[k].name.toLowerCase()).join(', ')}.`, '#a8e0ff'); } else log('There are no open bottles to pour together.'); }
function decantBank() { // the same for everything stored in the bank
  const l = openPots(G.bank); for (const k of l) { const all = potTotal(G.bank, k), i = G.bank.findIndex(s => potOf(s.id) === k), t = G.bank[i].t ? { t: G.bank[i].t } : {}, out = [{ id: k, n: Math.floor(all / DOSES), ...t }, { id: potId(k, all % DOSES || 1), n: all % DOSES ? 1 : 0, ...t }].filter(s => s.n); const rest = G.bank.filter(s => potOf(s.id) !== k); rest.splice(Math.min(i, rest.length), 0, ...out); G.bank.splice(0, G.bank.length, ...rest); }
  if (l.length) { sfx('drink'); note(`Poured together: ${l.map(k => ITEMS[k].name.toLowerCase()).join(', ')}.`); changed(); save(); }
}
function decantMenu(x, y, k) { const all = potTotal(G.bag, k); menu(x, y, `${ITEMS[k].name}: ${dosesWord(all)}`, [4, 3, 2, 1].filter(n => all >= n).map(n => [`Bottles with ${dosesWord(n)}: ${Math.floor(all / n)}${all % n ? `, and one with ${all % n}` : ''}`, () => decant(k, n)])); }
