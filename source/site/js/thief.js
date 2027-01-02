// Thieving: pockets that go on by themselves, pouches, stalls with an owner who watches, guards who run after you, locked houses and trapped chests.
// What can be stolen and from whom is in rogue.js. Loaded after everything that builds the towns, and before ui.js.

// ---------- how good a thief you are ----------
const silent = () => count('softgloves') > 0, roguePieces = () => Object.values(G.gear).filter(g => g?.q && ROGUESET.includes(g.q)).length;
const doubleOdds = () => { const n = roguePieces(), l = L('thief'); return Math.min(.8, (n > 3 ? .6 : n * .1) + (l >= 90 ? .2 : l >= 75 ? .1 : l >= 60 ? .05 : 0)); };
const thiefOdds = (lvl, base = .65) => L('thief') >= 99 ? 1 : clamp(base + (L('thief') >= 50 ? .06 : 0) + (L('thief') - lvl) * .01 + (silent() ? .05 : 0), .45, silent() ? .98 : .96);
const slipAway = () => { if (!count('luckycharm') || Math.random() > 1 / 3) return false; take('luckycharm', 1); floater(P, 'Lucky!', 'crit'); sfx('rare'); log('Your lucky necklace breaks, and nobody saw a thing.', '#8fd672'); return true; };
const stunned = t => { P.goal = null; P.stun = G.time + t; P.held = G.time + t / 2; floater(P, 'Stunned', 'miss'); };
const tooLow = (v, what) => L('thief') < v && (log(`You need Thieving level ${v} ${what}.`, '#ffb08f'), true), stillDizzy = () => P.stun > G.time && (log('Wait until they calm down.'), true);

// ---------- pockets ----------
function openPurse(id) { const n = count(id), f = FOLK[ITEMS[id].purse]; if (!n || !take(id, n)) return; let c = 0; for (let i = 0; i < n; i++) c += Math.round(rr(...f.coins)); G.coins += c; sfx('coin'); log(`You open ${n === 1 ? 'the pouch' : n + ' pouches'} and find ${coinsT(c)} coins.`, '#ffe08a'); changed(); }
function pickpocket(e) {
  const f = FOLK[e.folk]; if (tooLow(f.lvl, `to rob a ${f.n.toLowerCase()}`) || stillDizzy()) return; if (e.chase) return log('Not that one. Not now.');
  handsFree(); P.job = { act: 'steal', t: 0, dur: 2 * TICK, at: .5, fn: () => {
    if (lucky('thief', thiefOdds(f.lvl))) { const two = Math.random() < doubleOdds(), id = 'purse_' + e.folk; if (count(id) >= 28) openPurse(id); if (room(id) > 0) gain(id, Math.min(two ? 2 : 1, room(id)), true); else { const c = Math.round(rr(...f.coins)) * (two ? 2 : 1); G.coins += c; } floater(P, two ? '+2 pouches' : '+1 pouch', 'heal'); sfx('coin'); addSkill('thief', f.xp); tally('steal'); petRoll('thief', 2500); if (Math.random() < f.loot[1] && room(f.loot[0]) > 0) gain(f.loot[0], f.loot[2] * (two ? 2 : 1)); changed(); if (!(P.hurtT < 1)) P.goal = { e, verb: 'steal' }; } // and again, until you are caught or walk away
    else if (!slipAway()) { log(`"Hey! Thief!" The ${f.n.toLowerCase()} hits you.`, '#ffb08f'); hurtHero(f.hit, { name: 'An angry ' + f.n.toLowerCase() }); stunned(4.8); } else P.goal = { e, verb: 'steal' }; } };
}

// ---------- stalls. The owner looks up and looks away again. Steal while nobody is looking ----------
const STALLS = [], facing = (e, x, z, w) => { const a = Math.atan2(x - e.x, z - e.z) - e.rot; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < w; };
const ownerLooks = e => (G.time + e.beat) % 8 < 4, guardSees = e => ents.here.find(o => o.type === 'folk' && o.folk === 'guard' && !(o.when && !o.when()) && Math.hypot(o.x - e.x, o.z - e.z) < 8 && facing(o, e.x, e.z, 1) && over.clear(o.x, o.z, P.x, P.z));
const stallSeen = e => ownerLooks(e) ? 'owner' : guardSees(e) ? 'guard' : '';
function robStall(e) {
  const s = STEALS[e.stall]; if (tooLow(s.lvl, 'for that stall') || stillDizzy()) return; if (e.empty > G.time) return log(`There is nothing left. More in about ${Math.ceil(e.empty - G.time)} seconds.`);
  handsFree(); P.job = { act: 'grab', t: 0, dur: 2 * TICK, at: .5, fn: () => { const who = L('thief') >= 99 ? '' : stallSeen(e), got = !who || Math.random() < .1 + (silent() ? .1 : 0) + clamp((L('thief') - s.lvl) * .005, 0, .2);
    if (got) { e.empty = G.time + s.wait; const two = Math.random() < doubleOdds(), id = pick(s.loot), n = (s.many || 1) * (two ? 2 : 1); gain(id, n, true); floater(P, two ? 'Double!' : '+' + ITEMS[id].name, 'heal'); sfx('pickup'); addSkill('thief', s.xp); tally('steal'); petRoll('thief', 1200); changed(); return; }
    if (slipAway()) return; e.empty = G.time + 4; if (!G.flags.stallhint) { G.flags.stallhint = 1; log('Watch the eye above the stall. Steal while it is green and shut.', '#ffe08a'); } callGuard(e, s, who); } };
}
function callGuard(e, s, who) {
  const g = ents.here.filter(o => o.type === 'folk' && o.folk === 'guard' && !o.chase && !(o.when && !o.when()) && Math.hypot(o.x - P.x, o.z - P.z) < 34).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0], o = e.owner || g; if (o) { o.say = who === 'guard' ? 'You there! Stop!' : 'Guards! Thief!'; o.sayT = 4; }
  if (!g) { log('"Thief!" You get a whack with a broom.', '#ffb08f'); hurtHero(8 + s.lvl * .5, { name: 'A stall owner' }); return stunned(3); }
  log('"Guards!" A town guard is coming for you. Run!', '#ffb08f'); sfx('roar'); g.chase = { t: 16, p: 0, lvl: s.lvl }; g.path = [];
}
function guardRun(e, dt) { // faster than a walk, slower than a run
  const C = e.chase, d = Math.hypot(P.x - e.x, P.z - e.z), stop = t => { e.chase = null; e.path = over.path(e.x, e.z, e.hx, e.hz, 30000) || []; e.wait = 20; if (t) { e.say = t; e.sayT = 4; } };
  if ((C.t -= dt) <= 0 || P.dead || G.area !== over || d > 45) { if (!P.dead && G.area === over) log('The guard gives up and walks back.', '#8fd672'); return stop('Hmph.'); }
  if (d < 1.7) { const fine = Math.min(G.coins, Math.round(C.lvl * 3 * MONEY)); G.coins -= fine; face(e, P.x, P.z, 1, 9); hurtHero(8 + C.lvl * .7, { name: 'A town guard' }); stunned(3); log(`The guard catches you${fine ? ` and takes ${coinsT(fine)} coins` : ''}. "Let that be a lesson."`, '#ffb08f'); changed(); return stop('Move along.'); }
  if ((C.p -= dt) <= 0) { C.p = .5; e.path = over.path(e.x, e.z, P.x, P.z, 12000) || []; } walk(e, 4.1, dt); e.move = 1;
}
{ const f = updateFolk; updateFolk = (e, dt) => { if (e.chase) { const keep = e.wait; e.wait = 9; const p = e.path; e.path = []; f(e, dt); e.path = p; e.wait = keep; guardRun(e, dt); return; } f(e, dt); const S = e.stallOf; if (!S || P.goal?.e === e) return; const look = ownerLooks(S), near = Math.hypot(P.x - e.x, P.z - e.z) < 9, to = look ? near ? Math.atan2(P.x - e.x, P.z - e.z) : S.ry : S.ry + Math.PI, a = to - e.rot; e.rot += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 6); }; }
const EYES = {}; function eyePic(k) { // open: somebody is looking. shut: now. empty: nothing there
  if (EYES[k]) return EYES[k]; const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d'), col = k === 'open' ? '#ff6a55' : k === 'shut' ? '#8fe07a' : '#a89cb0'; x.lineCap = 'round'; x.beginPath(); x.arc(48, 48, 41, 0, 7); x.fillStyle = '#24172de0'; x.fill(); x.lineWidth = 5; x.strokeStyle = col; x.stroke(); x.beginPath();
  if (k === 'open') { x.moveTo(20, 48); x.quadraticCurveTo(48, 20, 76, 48); x.quadraticCurveTo(48, 76, 20, 48); x.fillStyle = '#fff4dc'; x.fill(); x.beginPath(); x.arc(48, 48, 11, 0, 7); x.fillStyle = col; x.fill(); } else if (k === 'shut') { x.moveTo(20, 44); x.quadraticCurveTo(48, 68, 76, 44); x.moveTo(33, 57); x.lineTo(28, 66); x.moveTo(48, 60); x.lineTo(48, 70); x.moveTo(63, 57); x.lineTo(68, 66); x.stroke(); } else { x.moveTo(48, 26); x.lineTo(48, 50); x.lineTo(63, 59); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return EYES[k] = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false });
}
function stallTick() { for (const e of STALLS) { const near = G.area === over && Math.hypot(e.x - P.x, e.z - P.z) < 13 && L('thief') >= STEALS[e.stall].lvl; if (!near) { if (e.eye) e.eye.visible = false; continue; } if (!e.eye) { e.eye = new THREE.Sprite(eyePic('shut')); e.eye.scale.setScalar(.85); over.root.add(e.eye); } const k = e.empty > G.time ? 'empty' : stallSeen(e) ? 'open' : 'shut'; e.eye.visible = true; e.eye.material = eyePic(k); e.eye.position.set(e.x, over.y(e.x, e.z) + 3.15 + Math.sin(G.time * 2) * .04, e.z); } }
const STALLAT = [['bake', 'Barleyholt'], ['bake', 'Petalbrook'], ['cloth', 'Merrowfair'], ['fish', 'Port Coral'], ['fish', 'Gullhaven'], ['spice', 'Sunscar camp'], ['spice', 'Dunehaven'], ['gems', 'Stonebridge'], ['silver', 'Hoarfell'], ['silver', 'Thornwick'], ['fur', 'Skarhold'], ['fur', 'Hoarfell'], ['runes', 'Silverbough'], ['runes', 'Glimmerhold'], ['forge', 'Cinderwatch'], ['forge', 'Redrock'], ['jewel', 'Glimmerhold'], ['jewel', 'Port Coral']];
const STALLLOOK = { bake: 'stallcart', cloth: 'stallcart', fish: 'stallcart', fruit: 'stallveg', spice: 'stallpot', runes: 'stallpot', jewel: 'stallpot', gems: 'stallpot', silver: 'stallsmith', forge: 'stallsmith', fur: 'stallcart' }, FOLKLOOK = {
  sailor: { top: '#3f6f9a', pants: '#e8e0d0', scarf: '#c9483a' }, pirate: { top: '#8a2f2a', pants: '#2f2a3a', hat: '#2f2a3a', beard: '#8a8a8a' }, prospector: { top: '#8a6a3a', pants: '#4a3a2a', hat: '#c9a24a', beard: '#4b2e1e' }, rogue: { top: '#3a3448', pants: '#2a2433', cape: '#2a2433', scarf: '#8a4a7a' }, pilgrim: { top: '#e8dcc2', robe: '#e8dcc2', scarf: '#d9b45a' }, stargazer: { top: '#2f2a6a', robe: '#2f2a6a', hat: '#2f2a6a', scarf: '#7fe8ff' }, spy: { art: 'noble', top: '#2f2a3a', robe: '#2f2a3a', cape: '#8a2f4a', scarf: '#d9b45a' }, keeper: { top: '#b87a3a', apron: '#efe6d2', pants: '#4a4038' } };
const FOLKAT = { sailor: [['Saltmarket', 9, 12], ['Port Coral', -6, 9], ['Gullhaven', 7, 8]], pirate: [['Saltmarket', -9, 11], ['Port Coral', 8, -9], ['Sporehollow', 5, 6]], prospector: [['Stonebridge', 8, 9], ['Redrock', -7, 8], ['Stonebridge', -9, 9]], rogue: [['Thornwick', 7, 9], ['Dunehaven', -9, 9], ['Redrock', 10, -8]], pilgrim: [['Silverbough', 8, 9], ['Hoarfell', -6, 7], ['Petalbrook', -9, 9]], stargazer: [['Glimmerhold', -9, 9], ['Silverbough', -9, -8], ['Cinderwatch', 7, 8]], spy: [['Glimmerhold', 10, 11], ['Cinderwatch', -6, -8], ['Saltmarket', 10, -10]] };
function folkAdd(k, x, z, o = {}, L1 = FOLKLOOK[k]) {
  const fem = Math.random() < .5 && !L1.beard, m = humanoid({ skin: pick(['#eab896', '#c98f6b', '#8a5a40', '#6b4630', '#e3b08c']), hair: L1.hat ? null : pick(['#2f2320', '#6b4630', '#c9713a', '#c9a24a', '#1a1210']), long: fem, beard: !fem && Math.random() < .4 ? '#4b2e1e' : null, ...L1 }); over.root.add(m.root);
  const f = o.folk || k, e = add({ type: 'folk', folk: f, id: 'folk', name: FOLK[f].n, verb: 'Talk to', area: over, x, z, hx: x, hz: z, r: .55, h: 1.9, reach: 2, m, rot: 0, path: [], wait: rr(0, 6), move: 0, ...o }); e.y = over.y(x, z); place3(e); return e;
}
function stallPlace(t, turn) { // a level open place near the square, with room in front, and the same one for everybody
  const ok = (x, z, r) => { for (let a = -r; a <= r; a += .5) for (let b = -r; b <= r; b += .5) { const i = over.cell(x + a, z + b); if (i < 0 || over.blocked[i] || homeAt[i] !== undefined) return false; } return true; };
  for (const R of [1.3, 1]) for (let r = 7; r < 34; r += .5) for (let k = 0; k < 24; k++) { const a = k * .2618 + turn, x = Math.round((t.x + Math.sin(a) * r) * 2) / 2, z = Math.round((t.z + Math.cos(a) * r) * 2) / 2; if (!ok(x, z, 2 + R) || roadAt(x, z) < (R > 1 ? 3 : 2) || !flatAt(x, z, 2, .5) || over.ents.some(e => e.type !== 'mob' && e.type !== 'folk' && Math.hypot(e.x - x, e.z - z) < 4)) continue; return [x, z, Math.atan2(t.x - x, t.z - z)]; } return null;
}
function thiefBuild() {
  for (const e of over.ents) if (e.stall && e.type === 'thing') { e.ry = 0; STALLS.push(e); }
  STALLAT.forEach(([k, town], i) => { const t = TOWNS.find(q => q.n === town), at = t && stallPlace(t, i * 1.9); if (!at) return console.warn('no place for a stall', k, town); const [x, z, a] = at, ry = Math.round(a / HP2) * HP2, sx = Math.sin(ry), sz = Math.cos(ry); put(over, CIVKIT[STALLLOOK[k]][2](), x, z, ry); for (let u = -1.4; u <= 1.5; u += .7) over.block(x + sz * u, z - sx * u, .45);
    const e = addThing(STEALS[k].n, 'Steal from the', over, x, z, 1.3, 1.9, robStall, { stall: k, reach: 2.7, ry }), q = over.nearestFree(x - sx * 1.9, z - sz * 1.9); STALLS.push(e); if (q) { e.owner = folkAdd('keeper', q[0], q[1], { folk: 'trader', name: 'Stall owner', wait: 1e9, rot: ry, stallOf: e }); } });
  STALLS.forEach((e, i) => { e.beat = i * 2.7; }); for (const [k, l] of Object.entries(FOLKAT)) for (const [town, dx, dz] of l) { const t = TOWNS.find(q => q.n === town); if (!t) { console.warn('no town', town); continue; } const q = over.nearestFree(t.x + dx, t.z + dz); if (q) folkAdd(k, ...q); }
  lockBuild(); over.dirty = true; actT = 0;
}

// ---------- locks: doors, chests and the needles inside ----------
const LOCKED = [], LOCKCH = [], lockXp = v => Math.max(paceXp('thief', v, 90 + v * 9 + v * v * .16), Math.round(.087 * (60 + v) * Object.values(FOLK).filter(f => f.lvl <= v).pop().xp)); // one house is worth a bit more than half of what pockets give in the same time
function pickLock(e, v, what, done) {
  if (tooLow(v, `to pick ${what}`) || stillDizzy()) return; if (!count('lockpick')) return log('You need a lockpick. General stores sell them, and so does Quick Quill in Dunehaven.', '#ffb08f');
  handsFree(); P.job = { act: 'grab', t: 0, dur: 3 * TICK, loops: 2, at: .95, beat: () => sfx('pick'), fn: () => { if (lucky('lock', thiefOdds(v, .55))) return done(); if (Math.random() < .3) { take('lockpick', 1); sfx('ouch'); log(`Your lockpick breaks. You have ${count('lockpick')} left.`, '#ffb08f'); } else floater(P, 'It will not turn', 'miss'); if (!(P.hurtT < 1)) P.goal = { e }; } };
}
const LOCKHOME = [['Saltmarket', 15], ['Barleyholt', 25], ['Petalbrook', 35], ['Gullhaven', 44], ['Redrock', 52], ['Thornwick', 60], ['Silverbough', 68], ['Hoarfell', 76], ['Port Coral', 84], ['Glimmerhold', 92]];
const LOCKDEEP = [['tomb', 48], ['wreck', 40], ['cave', 30], ['keep', 66], ['den', 74]];
const ownsUniq = q => G.bag.concat(G.bank).some(s => s.gear?.q === q) || Object.values(G.gear).some(g => g?.q === q);
function lockLoot(e) {
  const v = e.lvl, two = Math.random() < doubleOdds() ? 2 : 1, c = MONEY * Math.round(rr(10, 18) + v * rr(1.6, 2.8)) * two; e.empty = G.time + 60 + v; G.coins += c; sfx('chest'); if (e.obj?.lid) e.lidT = G.time + 4; const id = v > 70 ? pick(['goldbar', 'pearl', 'sunstone', 'garnet']) : v > 40 ? pick(['garnet', 'silverbar', 'goldbar']) : pick(['quartz', 'silverbar', 'cloth']); gain(id, (1 + Math.floor(Math.random() * 2)) * two, true); addSkill('thief', Math.round(lockXp(v) * (e.trap ? 1.25 : 1))); tally('steal'); petRoll('thief', 800); log(`Click. ${coinsT(c)} coins and some ${ITEMS[id].name.toLowerCase()}${two > 1 ? '. Double' : ''}.`, '#ffe08a');
  const miss = ROGUESET.filter(q => !ownsUniq(q)); if (miss.length && Math.random() < 1 / 45) { const q = pick(miss); gain(makeUnique(q)); logAdd('u_' + q); banner(UNIQ[q].n, 'A thief left it here, for a better one'); sfx('quest'); } changed();
}
function openLocked(e) {
  if (e.empty > G.time) return log(`It is empty. Somebody will fill it again in about ${Math.ceil((e.empty - G.time) / 10) * 10} seconds.`);
  pickLock(e, e.lvl, 'this lock', () => { if (e.trap && !(e.safe > G.time) && Math.random() < .75) { sfx('zap'); burst(e.x, e.y + 1, e.z, '#b8ff6a', 18, 3); if (!slipAway()) { log('A needle shoots out of the lock! Search a chest for traps first.', '#ffb08f'); hurtHero(8 + e.lvl * .8, { name: 'A trapped chest' }); if (P.dead) return; } } e.safe = 0; lockLoot(e); });
}
function findTrap(e) { if (tooLow(e.lvl, 'to read this lock') || stillDizzy()) return; if (e.empty > G.time) return openLocked(e); if (e.safe > G.time) return log('You have already made it safe.'); handsFree(); P.job = { act: 'grab', t: 0, dur: 3 * TICK, loops: 2, at: .95, beat: () => sfx('pick'), fn: () => { if (!e.trap) return log('You find no traps.'); e.safe = G.time + 90; addSkill('thief', Math.round(lockXp(e.lvl) * .12)); sfx('equip'); log('You find a needle behind the lock, and bend it out of the way.', '#8fd672'); P.goal = { e }; } }; }
function lockChest(area, x, z, ry, lvl, trap, o = {}) { const obj = mobQuiet(() => put(area, PROPS.chest(), x, z, ry)); const c = area.cell(x, z); if (c >= 0) area.blocked[c] = 1; const e = addThing(trap ? 'Trapped chest' : 'Locked chest', 'Pick the lock of the', area, x, z, .8, 1, openLocked, { lvl, trap, obj, reach: 2.2, rob: findTrap, more: () => [[`Search for traps`, () => aimAt(e, 'steal')]], ...o }); if (o.y !== undefined) obj.position.y = o.y; e.y ??= area.y(x, z); LOCKCH.push(e); return e; }
const chestCell = (H, u) => { const clear = m => c => { const [p, q] = toLocal(H, ...over.mid(c)); return !over.blocked[c] && !(H.taken ||= new Set()).has(c) && !(Math.abs(p) < 1.1 && q > 0) && !H.boxes.some(b => Math.abs(b[0] - p) < b[2] + m && Math.abs(b[1] - q) < b[3] + m) && [1, -1, over.w, -over.w].some(d => homeAt[c + d] === H.id && !over.blocked[c + d]); }, by = c => { const [p, q] = toLocal(H, ...over.mid(c)); return Math.hypot(p - u, (q + H.d / 2 - 1.3) * .6); }; for (const m of [.5, .35, .2, 0]) { const l = H.cells.filter(clear(m)).sort((a, b) => by(a) - by(b)); if (l.length) return l[0]; } }; // a free corner, not in the fireplace
function lockBuild() {
  const busy = H => over.ents.some(e => e.home === undefined && e.type !== 'folk' && e !== H.door && Math.hypot(e.x - H.x, e.z - H.z) < Math.min(H.w, H.d) / 2);
  for (const [town, v] of LOCKHOME) { const t = TOWNS.find(q => q.n === town), H = HOMES.filter(H => H.door && !H.K.role && !H.K.chapel && !H.lock && tlTown(H.x, H.z) === t && !busy(H) && civFree(H, 0, 0) !== undefined).sort((a, b) => Math.hypot(b.x - t.x, b.z - t.z) - Math.hypot(a.x - t.x, a.z - t.z))[0]; if (!H) { console.warn('no house to lock in', town); continue; }
    H.lock = { v, town, until: 0, open: true }; LOCKED.push(H); [[-H.w / 2 + 1.2, 0], [H.w / 2 - 1.2, 1]].forEach(([u, trap]) => { const c = chestCell(H, u); if (c === undefined) return; H.taken.add(c); const [x, z] = over.mid(c); lockChest(over, x, z, Math.atan2(H.x - x, H.z - z), v, trap, { home: H.id, when: () => inHome === H.id, y: H.y + H.fl }); });
    const d = H.door; d.use = () => lockShut(H) ? pickLock(d, v, 'the lock of this house', () => { H.lock.until = G.time + 60; sfx('door'); addSkill('thief', Math.round(lockXp(v) * .5)); log('The lock turns. You have a minute before somebody notices and locks it again.', '#8fd672'); lockTick(true); throughDoor(H); }) : throughDoor(H); }
  for (const [k, v] of LOCKDEEP) { const D = DEEPS[k]; if (!D) { console.warn('no place', k); continue; } const r = D.rooms.slice().sort((a, b) => b[2] * b[3] - a[2] * a[3]); for (const i of [0, 1]) { const q = r[i % r.length], p = dpos(k, q[0] + (i ? q[2] - 1.5 : 1.5), q[1] + 1.5), at = deep.nearestFree(...p); if (at) lockChest(deep, at[0], at[1], 0, v + i * 4, 1, { zone: k }); } } deep.dirty = true;
  lockTick(true);
}
const lockShut = H => !(inHome === H.id || H.lock.until > G.time);
let lockT = 0; function lockTick(now) {
  if (!now && G.time < lockT) return; lockT = G.time + .5; for (const H of LOCKED) { const open = !lockShut(H); if (open === H.lock.open) continue; if (!open && H.way.includes(over.cell(P.x, P.z))) continue; H.lock.open = open; for (const c of H.way) over.blocked[c] = open ? 0 : 1; over.dirty = true; H.door.name = open ? 'Door' : 'Locked door'; H.door.verb = open ? 'Go through the' : 'Pick the lock of the'; }
}
{ const f = insideTick; insideTick = dt => { f(dt); lockTick(); stallTick(); }; } { const f = somebodyHome; somebodyHome = H => H.lock ? undefined : f(H); }
{ const f = buildInside; buildInside = () => { f(); const s = seed; mobQuiet(thiefBuild); wildBuild(); seed = s; }; }
for (const k in SHOPS) if (k.startsWith('gen_') && !SHOPS[k].items.includes('lockpick')) SHOPS[k].items.push('lockpick');
PERKS.thief = [[1, 'Pouches: everybody you rob gives one'], [50, 'You are caught less often'], [60, 'You steal double 1 time in 20'], [75, 'You steal double 1 time in 10'], [90, 'You steal double 1 time in 5'], [99, 'Nobody ever catches you'], ...(PERKS.thief || []).filter(p => p[0] !== 50 && p[0] !== 99), ...LOCKHOME.map(([t, v]) => [v, `Pick the lock of a house in ${t}`])];
