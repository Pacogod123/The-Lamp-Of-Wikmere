// Runecarving: every rune has an altar of its own somewhere in the world. The plain altars that were there before only tell you where they are.
// Built at the very end, so nothing else in the world moves. altarAt (ui.js) is the rune of the altar you are working at, or 'tuned' for the altars in the crafting guild and at home.
const ALTARS = { // rune: [near x, near z, the name of the place, what stands around it]
  galerune: [-24, -14, 'The whistling stones', 'wind'], emberrune: [30, 2, 'The ember ring', 'fire'], mindrune: [-46, 30, 'The thinking stones', 'mind'], tiderune: [96, 6, 'The tide ring', 'water'], rootrune: [-50, -34, 'The rooted stones', 'leaf'],
  wayrune: [44, 62, 'The wayfarers\' ring', 'crystal'], frostrune: [-24, -106, 'The frozen ring', 'ice'], chaosrune: [150, 148, 'The broken ring', 'spikes'], leafrune: [-212, 24, 'The green ring', 'leaf'], stormrune: [140, -82, 'The storm ring', 'spikes'],
  moonrune: [22, 248, 'The moon ring', 'crystal'], graverune: [52, -60, 'The silent stones', 'bones'], sunrune: [196, 214, 'The sun ring', 'fire'], voidrune: [-190, 244, 'The hollow ring', 'ice'], dawnrune: [330, -146, 'The dawn ring', 'crystal'] };
const ALTSPOT = {}; // rune: [x, z] once built
const altName = id => `${ITEMS[id].name.replace(/ rune$/, '')} altar`, altLvl = id => RECIPES.altar.list.find(r => r.item === id).lvl, altList = () => Object.keys(ALTARS).sort((a, b) => altLvl(a) - altLvl(b));
const altarHas = id => !altarAt || (altarAt === 'tuned' ? !!G.flags['ra_' + id] : altarAt === id); // can this rune be carved where you are?
function altarModel(id) {
  const [, c, g] = ITEMS[id].shape, kind = ALTARS[id][3], o = new THREE.Group(), pale = shade(c, 1.1), paint = { dais: landTint('MI_UnevenBrick', c, .35, 1.1), rim: landTint('MI_RockTrim', c, .7, 1.15), stone: landTint('MI_UnevenBrick', c, .55, .95) };
  const ring = [1, 2, 3, 4, 5].map(i => { const a = i * 1.0472, h = 1.75 + (i % 2) * .5; return [Math.sin(a) * 2.75, Math.cos(a) * 2.75, a + Math.PI, h]; }); // open to the front, where you walk in
  o.add(landMake('runealtar' + id, () => [[artTube(2.15, 2.35, .18, 28), artM(0, .09, 0), 'dais'], [artTube(1.55, 1.7, .18, 24), artM(0, .26, 0), 'rim'], [artTube(.5, .74, .75, 8), artM(0, .7, 0), 'stone'], [artTube(.98, .72, .24, 8), artM(0, 1.18, 0), 'rim'], ...ring.flatMap(([x, z, a, h], i) => [[artBox(.72, h, .4), artM(x, h / 2 - .05, z, a, 1, 1, 1, i % 2 ? .05 : -.05, (i - 2) * .025), 'stone'], [artBox(.86, .2, .54), artM(x, .1, z, a), 'dais'], [artBox(.8, .14, .48), artM(x, h, z, a, 1, 1, 1, 0, (i - 2) * .025), 'rim']])], paint));
  const lit = [cyl(1.62, 1.62, .03, 28, shade(c, .8), 0, .335, 0), cyl(1.48, 1.48, .034, 28, shade(c, .3), 0, .336, 0), cyl(.8, .8, .03, 8, pale, 0, 1.3, 0)], mark = (T, s) => { for (const [w, h, x, y, r] of GLYPHS[g % 9]) { const b = box(w * s, h * s, .06, pale, x * s, y * s, 0, 0, 0, r); b[0].applyMatrix4(T); lit.push(b); } };
  for (const [x, z, a, h] of ring) mark(artM(x + Math.sin(a) * .2, h * .6, z + Math.cos(a) * .2, a), .85);
  const at = (i, r, t = .5) => { const a = (i + t) * 1.0472; return [Math.sin(a) * r, Math.cos(a) * r]; }, dull = [];
  for (let i = 1; i < 5; i++) { const [x, z] = at(i, 2.6); // what belongs to this rune, between the stones
    if (kind === 'fire') { dull.push(cyl(.3, .18, .5, 8, '#4a3a40', x, .45, z), cyl(.05, .05, .4, 6, '#4a3a40', x, .15, z)); lit.push(cone(.2, .62, 7, c, x, .95, z), cone(.11, .42, 6, '#fff0b0', x, .9, z)); }
    else if (kind === 'crystal' || kind === 'ice') { for (const [dx, dz, h] of [[0, 0, 1], [.24, .1, .62], [-.18, .18, .5]]) (kind === 'ice' ? dull : lit).push(cone(.16, h, 5, dx ? shade(c, .8) : c, x + dx, h / 2, z + dz)); }
    else if (kind === 'leaf') { for (const [dx, dz, s] of [[0, 0, .36], [.3, .12, .25], [-.2, .24, .22]]) dull.push(ball(s, dx ? '#5f9a4a' : '#4a8440', x + dx, s * .7, z + dz)); lit.push(ball(.07, pale, x + .1, .5, z + .2), ball(.06, pale, x - .2, .38, z - .2)); }
    else if (kind === 'spikes') for (const [dx, dz, h, r] of [[0, 0, 1.15, .3], [.22, .1, .7, -.35]]) dull.push(cone(.15, h, 4, dx ? '#4b4658' : shade(c, .6), x + dx, h / 2, z + dz, 0, 0, r));
    else if (kind === 'bones') dull.push(ball(.2, '#e8e0cc', x, .2, z), box(.06, .06, .04, '#2a2030', x - .07, .22, z + .18), box(.06, .06, .04, '#2a2030', x + .07, .22, z + .18), cyl(.05, .05, .5, 6, '#e8e0cc', x + .3, .06, z, 0, 1.57));
    else if (kind === 'water') { dull.push(cyl(.42, .34, .24, 12, '#8d99a8', x, .12, z)); lit.push(cyl(.35, .35, .03, 12, c, x, .24, z)); }
    else if (kind === 'wind') { dull.push(cyl(.03, .04, 1.7, 6, '#6b4630', x, .85, z)); lit.push(box(.5, .22, .02, c, x + .26, 1.55, z, 0, .3), box(.34, .16, .02, pale, x + .62, 1.5, z - .05, 0, .6)); }
    else dull.push(ball(.3, shade(c, .8), x, .3, z), ball(.2, shade(c, .95), x, .68, z), ball(.12, pale, x, .92, z)); }
  if (dull.length) o.add(mesh(dull)); o.add(mesh(lit, true, 0)); const r = new THREE.Group(); r.add(mesh(SHAPE.rune(c, g))); r.position.y = 2.25; r.scale.setScalar(1.35); o.add(r); o.userData.rune = r; return o;
}
const ALTTURN = [];
function altarBuild() {
  const far = (x, z) => over.ents.some(e => e.type === 'mob' ? e.d.boss && Math.hypot(e.hx - x, e.hz - z) < 14 : Math.hypot(e.x - x, e.z - z) < 4.4); // not beside a boss
  for (const id of altList()) {
    const [ax, az, place] = ALTARS[id]; let at = null; for (const loose of [0, 1]) for (let r = 0; r < 46 && !at; r++) for (let k = 0, n = Math.max(1, Math.ceil(r * 3)); k < n && !at; k++) { const a = k / n * 6.2832, x = Math.floor(ax + Math.sin(a) * r) + .5, z = Math.floor(az + Math.cos(a) * r) + .5; if (roofFree(x, z, loose ? 3 : 4) && roofFree(x, z + 4 + !loose, loose ? 0 : 1) && roadAt(x, z) > (loose ? 3.4 : 5) && flatAt(x, z, 3.2, loose ? 1.9 : .9) && groundY(x, z) > .05 && !far(x, z) && Object.values(ALTSPOT).every(q => Math.hypot(q[0] - x, q[1] - z) > 20)) at = [x, z]; }
    if (!at) { console.warn('no place for', id); continue; } const [x, z] = ALTSPOT[id] = at, o = altarModel(id), lo = Math.min(...[0, 1, 2, 3, 4, 5, 6, 7].map(i => groundY(x + Math.sin(i * .785) * 2.2, z + Math.cos(i * .785) * 2.2)), groundY(x, z)); put(over, o, x, z, 0); o.position.y = Math.max(lo, groundY(x, z) - .25) + .02; ALTTURN.push(o);
    over.block(x, z, .7); for (let i = 1; i < 6; i++) over.block(x + Math.sin(i * 1.0472) * 2.75, z + Math.cos(i * 1.0472) * 2.75, .25); over.lamps.push([x, 2.2, z, ITEMS[id].shape[1], 12]);
    addThing(altName(id), 'Carve at the', over, x, z, 1, 1.6, () => altarOpen(id), { reach: 2.6, altar: id, note: place });
  }
  for (const e of over.ents) if (e.type === 'thing' && e.name === 'Rune altar' && !Object.entries(GLD).some(([k, g]) => k === 'craft' && Math.hypot(g.x - e.x, g.z - e.z) < 15)) { e.name = 'Quiet altar'; e.verb = 'Look at the'; e.use = () => altarGuide(e); }
  if (ALTSPOT.emberrune) { const [x, z] = ALTSPOT.emberrune; HINT.runes.w[0] = x; HINT.runes.w[1] = z + 2.6; }
  over.dirty = true;
}
function altarOpen(id) { if (!G.flags['ra_' + id]) { G.flags['ra_' + id] = 1; sfx('quest'); banner(altName(id), ALTARS[id][2]); log(`You found the ${altName(id)}. You can now also carve ${ITEMS[id].name.toLowerCase()}s at an altar in your own house and in the crafting guild.`, '#d8c8ff'); changed(); } openCraft('altar', id); }
const altarWay = id => { const q = ALTSPOT[id]; if (!q) return; addWaypoint(q[0], q[1] + 3, altName(id)); };
const altarGuide = e => runTalk({ name: 'Quiet altar' }, altarPage(0));
function altarPage(from) { const l = altList().filter(id => ALTSPOT[id]), n = 7, part = l.slice(from, from + n); return say(from ? 'More marks are cut into the other side.' : 'This altar has gone quiet. Its magic moved into fifteen altars, one for every rune. The marks on it show where they are. Which one do you want to find?', ...part.map(id => [`${altName(id)} (level ${altLvl(id)}, ${whereIs(...ALTSPOT[id])})`, () => { altarWay(id); return null; }]), ...(from + n < l.length ? [['Show me more', () => altarPage(from + n)]] : []), bye('Leave it')); }
{ const f = buildInside; buildInside = () => { f(); const s = seed; mobQuiet(altarBuild); seed = s; }; }
{ const f = insideTick; insideTick = dt => { f(dt); if (G.area !== over) return; for (const o of ALTTURN) if (Math.abs(o.position.x - P.x) < 70 && Math.abs(o.position.z - P.z) < 70) { const r = o.userData.rune; r.rotation.y = G.time * .9; r.position.y = 2.25 + Math.sin(G.time * 1.6 + o.position.x) * .1; } }; }
