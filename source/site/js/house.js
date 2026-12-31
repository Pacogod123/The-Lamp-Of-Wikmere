// The portal to your house, next to the plot in Wickmere, and the window where you choose a cape. The house itself is in home.js.
const HPORT = [-20.6, -4.8]; let hPortal = null;
{ const f = clearTrees; clearTrees = (...a) => { const r = f(...a); mobQuiet(() => { hPortal = [homePortal('#8fd8ff'), homePortal(null)]; for (const m of hPortal) put(over, m, ...HPORT, 0, 1.4); over.lamps.push([HPORT[0], 1.8, HPORT[1] + 1, '#8fd8ff', 10]);
    addThing('Portal to your house', 'Step through the', over, ...HPORT, 1.5, 3, () => enterHome(), { reach: 2.8, more: () => G.house >= 3 ? [['Go in and build', () => enterHome(false, true)], ['House plans', () => openBuild()]] : [['House plans', () => openBuild()]] }); }); return r; }; }
{ const f = showHouse; showHouse = () => { f(); if (hPortal) { hPortal[0].visible = G.house >= 3; hPortal[1].visible = G.house < 3; } }; }

// ---------- capes ----------
const capeOf = () => G.me[13] ? mastName(G.me[13]) : G.me[11] & 1 ? 'Plain cape' : '';
function capeIcon() { // the little picture in the cape slot
  const i = G.me[13], c = i === MASTALL ? '#2a2036' : i ? MASTC[SK[i - 1]] : G.me[11] & 1 ? DYES[G.me[12]] : '#8a7a94', t = i ? '#e8b844' : shade(c, .62); return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M17 8q7 5 14 0l5 5q3 14 5 27-4 3-7 0-4 3-7 0-3 3-6 0-4 3-7 0-3 3-7 0 2-13 5-27z" fill="${c}" stroke="${t}" stroke-width="2.4" stroke-linejoin="round"/><path d="M19 17l-3 20M29 17l3 20M24 19v18" stroke="#0004" stroke-width="2" fill="none"/>${i ? '<circle cx="24" cy="24" r="4.5" fill="#e8b844"/>' : ''}</svg>`);
}
function wearCape(col) { // a plain one in any colour, or none
  G.me[13] = 0; if (col === null) G.me[11] &= ~1; else { G.me[11] |= 1; G.me[12] = col; } makeHero(); NET.t = 0; sfx('equip'); changed(); save();
}
function drawCapes() {
  const on = G.me[13], plain = !on && G.me[11] & 1, l = SK.map((k, i) => i + 1); body(`<div class="row"><button data-cp="none" aria-pressed="${!on && !plain}">No cape</button></div><h3>Plain cape</h3><div class="dyes">${DYES.map((c, i) => `<button data-cp="${i}" aria-pressed="${!!plain && G.me[12] === i}" aria-label="Colour ${i + 1}" style="background:${c}"></button>`).join('')}</div><h3>Capes for level 99</h3><ul class="recipes">${[MASTALL, ...l].sort((a, b) => hasMast(b) - hasMast(a)).map(i => { const h = hasMast(i), k = SK[i - 1]; return `<li class="${h ? '' : 'lock'}"><img src="${i === MASTALL ? ICON.crown || ICON.coins : ICON[SICON[k]] || ICON.coins}" alt=""><div><b>${mastName(i)}</b><p>${h ? 'Yours to wear' : i === MASTALL ? 'Get every skill to 99' : `${SKILLS[k].n} is level ${L(k)} of 99`}</p></div>${h ? `<button data-mast="${on === i ? 0 : i}">${on === i ? 'Take off' : 'Wear'}</button>` : ''}</li>`; }).join('')}</ul>`);
  $('pb').querySelectorAll('[data-cp]').forEach(b => { b.onclick = () => { wearCape(b.dataset.cp === 'none' ? null : +b.dataset.cp); drawCapes(); }; });
}
{ const f = wearMast; wearMast = i => { f(i); if (openPanel === 'capes') drawCapes(); }; }
{ const f = drawBag; drawBag = () => { f(); const s = $('bagb').querySelector('.doll > span'); if (!s) return; const b = document.createElement('button'), n = capeOf(); b.className = 'slot' + (n ? '' : ' ghost'); b.dataset.openp = 'capes'; b.title = n ? 'Cape: ' + n : 'Choose a cape'; b.setAttribute('aria-label', b.title); b.innerHTML = `<img src="${capeIcon()}" alt="" draggable="false">`; s.replaceWith(b); }; }
