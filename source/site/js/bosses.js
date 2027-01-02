// Boss fights. Every boss has its own list of attacks, drawn on the ground before they land. Also what each monster is weak and strong against.
const HURT = { slash: ['Slash', 'swordsteel', 'swords and axes'], stab: ['Stab', 'daggersteel', 'daggers and spears'], crush: ['Crush', 'hammersteel', 'hammers, fists and stone spells'], arrow: ['Arrows', 'bowsteel', 'bows and crossbows'], fire: ['Fire', 'emberrune', 'ember spells and Sunburst'], frost: ['Frost', 'frostrune', 'tide spells and Frost lance'], storm: ['Storm', 'stormrune', 'gale spells, Spark and Storm call'] };
const WEAKUP = 1.35, STRONGDOWN = .75;
const KINDHURT = { sword: 'slash', axe: 'slash', dagger: 'stab', spear: 'stab', hammer: 'crush', bow: 'arrow', crossbow: 'arrow' };
const myHurt = () => { const w = SHOT ? SHOT.w : G.gear.weapon; if (!w) return 'crush'; if (KINDHURT[w.kind]) return moveNow(w.kind)[1] || KINDHURT[w.kind]; const sp = spell(), r = sp.rune; if (sp.hurt) return sp.hurt; return r === 'emberrune' ? 'fire' : r === 'frostrune' ? 'frost' : 'storm'; };
const FOE = Object.fromEntries(Object.entries({ // weak against | strong against
  chicken: 'slash|', rat: 'crush|', cow: 'stab|', goose: 'arrow|', bee: 'fire arrow|stab', boar: 'stab|crush', wolf: 'slash fire|frost', stag: 'arrow|', hob: 'slash|', spider: 'fire crush|stab', mireling: 'stab storm|frost', badger: 'stab|slash', strawman: 'fire slash|stab arrow', crab: 'crush storm|slash arrow', sprite: 'arrow frost|fire', bandit: 'stab|', skeleton: 'crush|stab arrow', bear: 'stab fire|crush', smuggler: 'slash|', wight: 'fire crush|frost stab', sporeling: 'fire slash|storm', lurker: 'crush frost|slash stab',
  scorpion: 'crush frost|stab fire', archer: 'slash|arrow', glowtoad: 'stab frost|storm', witch: 'arrow stab|fire storm', jackal: 'slash arrow|', icewolf: 'fire slash|frost', pirate: 'stab storm|', mummy: 'fire slash|frost stab', ape: 'stab arrow|crush', golem: 'crush frost|slash arrow', ogre: 'stab arrow|crush', drowned: 'storm slash|frost', treant: 'fire slash|crush storm', giantcrab: 'crush storm|slash arrow', imp: 'frost arrow|fire', raider: 'crush|', siren: 'arrow storm|frost', sniper: 'slash|arrow', direwolf: 'fire stab|frost',
  troll: 'fire stab|frost crush', snowcat: 'fire slash|frost', raptor: 'arrow frost|stab', guardian: 'fire slash|storm crush', stormling: 'stab frost|storm', drake: 'frost stab|fire', threehorn: 'stab storm|slash crush', ashhound: 'frost slash|fire', icewraith: 'fire crush|frost arrow', yeti: 'fire slash|frost crush', crystalgolem: 'crush storm|slash arrow', magmite: 'frost crush|fire slash', cinderknight: 'frost crush|fire slash', forgeguard: 'frost storm|fire slash', gargoyle: 'crush storm|arrow stab', husk: 'crush fire|stab', voidmote: 'arrow fire|storm', whisper: 'slash fire|storm arrow', comethound: 'stab crush|frost storm',
  gulp: 'stab fire|crush', queenbee: 'fire arrow|stab', king: 'crush fire|stab frost', mouldking: 'fire slash|storm crush', thornmother: 'fire crush|stab arrow', pharaoh: 'crush frost|fire storm', blacktide: 'storm stab|frost', sandjaw: 'frost crush|fire arrow', admiral: 'storm crush|frost arrow', gnasher: 'stab frost|crush', stormcaller: 'arrow stab|storm frost', cindermaw: 'frost stab|fire crush', frostmaw: 'fire slash|frost arrow', warden: 'storm crush|frost stab', ignarok: 'frost storm|fire arrow', skarn: 'crush fire|stab arrow', choir: 'slash fire|storm arrow', astraxis: 'stab crush|fire storm', colossus: 'crush storm|arrow frost', hush: 'fire slash|frost storm'
}).map(([k, v]) => { const [a, b] = v.split('|').map(s => s.split(' ').filter(Boolean)); return [k, { weak: a, strong: b }]; }));
const foeMult = (kind, h) => FOE[kind]?.weak.includes(h) ? WEAKUP : FOE[kind]?.strong.includes(h) ? STRONGDOWN : 1;
const styleOf = e => e.sty || e.d;

// ---------- danger on the ground ----------
const zones = [], laters = [], ZR = '#ff4a3a';
const zoneMat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, depthTest: false, side: THREE.DoubleSide });
function zoneGeo(g, s, turn) { // lay a flat shape over the ground
  const p = g.attributes.position, A = s.from.area, sn = Math.sin(s.a || 0), cs = Math.cos(s.a || 0); for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getY(i), x = turn ? sn * v + cs * u : v, z = turn ? cs * v - sn * u : u; p.setXYZ(i, x, (A === over ? A.y(s.x + x, s.z + z) : 0) + .13, z); } return g;
}
function drawZone(s) {
  const c = s.c || ZR, ms = s.ms = [], add = (g, col, o, grow, turn) => { const m = new THREE.Mesh(zoneGeo(g, s, turn), zoneMat(col, o)); m.position.set(s.x, 0, s.z); m.renderOrder = 5; m.frustumCulled = false; m.grow = grow; scene.add(m); ms.push(m); return m; }, rg = (a, b, n = 40, k = 1, ...q) => new THREE.RingGeometry(a, b, n, k, ...q);
  if (s.sh === 'circle') { add(rg(0, s.r, 32, 2), c, .2); if (s.t) add(rg(0, s.r, 32, 2), c, .3, 1); add(rg(s.r - .13, s.r), c, .95); }
  else if (s.sh === 'donut') { s.pulse = add(rg(s.r0, s.r, 48, 4), c, .2); add(rg(s.r - .13, s.r, 48), c, .95); add(rg(s.r0, s.r0 + .13), c, .95); add(rg(0, s.r0 - .1, 32, 1), '#6fe08a', .22); }
  else if (s.sh === 'line') { const n = Math.max(2, Math.ceil(s.len / 1.6)), pl = (w, x) => new THREE.PlaneGeometry(w, s.len, 1, n).translate(x, s.len / 2, 0); add(pl(s.w, 0), c, .2, 0, 1); add(pl(s.w, 0), c, .3, 1, 1); add(pl(.12, s.w / 2 - .06), c, .95, 0, 1); add(pl(.12, .06 - s.w / 2), c, .95, 0, 1); }
  else if (s.sh === 'cone') { const q = [s.a - s.half, s.half * 2]; s.a0 = s.a; s.a = 0; add(rg(.01, s.r, 24, 4, ...q), c, .2); add(rg(.01, s.r, 24, 4, ...q), c, .3, 1); add(rg(s.r - .14, s.r, 24, 1, ...q), c, .95); for (const e of [q[0], q[0] + q[1] - .02]) add(rg(.01, s.r, 1, 5, e, .02), c, .95); s.a = s.a0; }
  else if (s.sh === 'safe') { s.pulse = add(rg(0, s.r, 48, 6), c, .16); add(rg(s.r - .16, s.r, 48), c, .95); for (const [x, z] of s.spots) { const o = { ...s, x, z }, m = new THREE.Mesh(zoneGeo(rg(0, s.sr, 28, 2), o), zoneMat('#6fe08a', .62)), k = new THREE.Mesh(zoneGeo(rg(s.sr - .14, s.sr, 28), o), zoneMat('#d8ffe0', 1)); for (const q of [m, k]) { q.position.set(x, 0, z); q.renderOrder = 6; q.frustumCulled = false; scene.add(q); ms.push(q); } } }
  if (s.v) { const b = mesh([gem(.42, c, 0, .9), gem(.24, '#ffffff', 0, .9)], true); b.position.set(s.x, s.from.area.y(s.x, s.z), s.z); scene.add(b); s.ball = b; }
}
function inZone(s, x, z, pad = 0) {
  const dx = x - s.x, dz = z - s.z, h = Math.hypot(dx, dz);
  if (s.sh === 'circle') return h < s.r + pad; if (s.sh === 'donut') return h > s.r0 - pad && h < s.r + pad;
  if (s.sh === 'line') { const l = dx * Math.sin(s.a) + dz * Math.cos(s.a), w = dx * Math.cos(s.a) - dz * Math.sin(s.a); return l > -pad && l < s.len + pad && Math.abs(w) < s.w / 2 + pad; }
  if (s.sh === 'cone') { let a = Math.atan2(dx, dz) - s.a; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); return h < s.r + pad && (h < .5 || a < s.half + pad / Math.max(1, h)); }
  if (s.sh === 'safe') return h < s.r && !s.spots.some(q => Math.hypot(x - q[0], z - q[1]) < s.sr - pad); return false;
}
function endZone(s) { for (const m of s.ms || []) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); } if (s.ball) { scene.remove(s.ball); s.ball.traverse(o => o.geometry?.dispose()); } s.ms = null; s.gone = 1; }
function clearZones(e) { for (let i = zones.length - 1; i >= 0; i--) if (!e || zones[i].from === e) { endZone(zones[i]); zones.splice(i, 1); } for (let i = laters.length - 1; i >= 0; i--) if (!e || laters[i].e === e) laters.splice(i, 1); }
function updateZones(dt) {
  for (let i = laters.length - 1; i >= 0; i--) { const l = laters[i]; if (l.e.dead || l.e.area !== G.area) { laters.splice(i, 1); continue; } if ((l.t -= dt) <= 0) { laters.splice(i, 1); l.fn(); } }
  for (let i = zones.length - 1; i >= 0; i--) {
    const s = zones[i], e = s.from; if (s.gone || e.dead || e.area !== G.area) { endZone(s); zones.splice(i, 1); continue; }
    if (s.wait > 0) { s.wait -= dt; continue; } if (!s.ms) { if (s.follow) { s.x = P.x; s.z = P.z; } drawZone(s); } s.at += dt; const f = s.t ? clamp(s.at / s.t, .01, 1) : 1;
    if (s.follow) { s.x = P.x; s.z = P.z; for (const m of s.ms) m.position.set(P.x, over === G.area ? P.y - over.y(P.x, P.z) : 0, P.z); }
    if (s.v) { s.x += Math.sin(s.va) * s.v * dt; s.z += Math.cos(s.va) * s.v * dt; const y = e.area.y(s.x, s.z); s.ball.position.set(s.x, y, s.z); s.ball.rotation.y += dt * 4; for (const m of s.ms) m.position.set(s.x, y - e.area.y(s.x - 0, s.z) + .02, s.z); if (e.area === over) for (const m of s.ms) { if (s.y0 === undefined) s.y0 = m.geometry.attributes.position.getY(0) - .13; m.position.y = y - s.y0; } if (!P.dead && Math.hypot(P.x - s.x, P.z - s.z) < s.r) { hurtHero(s.dmg, e, null, s.mv || true); s.hit?.(); burst(s.x, y + 1, s.z, s.c || ZR, 14, 4); s.gone = 1; } if (s.at > s.life) s.gone = 1; continue; }
    if (!s.live) {
      for (const m of s.ms) if (m.grow) m.scale.set(f, 1, f); if (s.pulse) s.pulse.material.opacity = .14 + f * .36; if (s.at < s.t) continue;
      if (s.follow) { s.done?.(s.x, s.z); s.gone = 1; continue; }
      if (s.dmg0 !== 0) { const near = Math.hypot(P.x - s.x, P.z - s.z) < 26; if (near) { boomZone(s); if (!calm) cam.shake = Math.max(cam.shake, s.quiet ? .15 : .42); } if (!P.dead && inZone(s, P.x, P.z)) { hurtHero(s.dmg, e, s.how, s.mv || true); s.hit?.(); } } s.done?.(s.x, s.z);
      if (s.life) { s.live = 1; s.at = 0; s.tk = .6; for (const m of s.ms) if (m.grow) m.visible = false; else if (m.material.opacity < .5) m.material.opacity = .34; } else s.gone = 1; continue;
    }
    if ((s.tk -= dt) <= 0) { s.tk = .6; if (!P.dead && inZone(s, P.x, P.z)) { hurtHero(s.dot, e, null, s.mv || true); s.hit?.(); } burst(s.x + rr(-1, 1) * s.r * .6, e.area.y(s.x, s.z) + .2, s.z + rr(-1, 1) * s.r * .6, s.c || ZR, 2, 1.6); } if (s.at > s.life) s.gone = 1;
  }
}
function boomZone(s) { const y = s.from.area.y(s.x, s.z), c = s.boom || '#cbb89a'; if (!s.quiet) sfx('slam'); const p = (x, z, n) => burst(x, y + .2, z, c, n, 5); if (s.sh === 'line') for (let k = 0; k < 5; k++) p(s.x + Math.sin(s.a) * s.len * (k + .5) / 5, s.z + Math.cos(s.a) * s.len * (k + .5) / 5, 5); else if (s.sh === 'cone') for (let k = 0; k < 5; k++) { const a = s.a + s.half * (k / 2 - 1) * .8; p(s.x + Math.sin(a) * s.r * .65, s.z + Math.cos(a) * s.r * .65, 5); } else if (s.sh === 'circle') p(s.x, s.z, 18); else for (let k = 0; k < 10; k++) { const a = k * .628, r = ((s.r0 || 2) + s.r) / 2; p(s.x + Math.sin(a) * r, s.z + Math.cos(a) * r, 4); } }

// ---------- the pieces that attacks are made of. C: who, where, and how hard ----------
const zone = (C, sh, x, z, o) => { const s = { sh, x, z, from: C.e, mv: C.mv, wait: 0, t: C.t, at: 0, ...o }; s.dmg0 = o.k; s.dmg = C.D * (o.k ?? 1); s.dot = C.D * (o.dot ?? .16); zones.push(s); return s; };
const circ = (C, x, z, r, o = {}) => zone(C, 'circle', x, z, { r, ...o }), donut = (C, x, z, r0, r, o = {}) => zone(C, 'donut', x, z, { r0, r, ...o }), line = (C, x, z, a, len, w, o = {}) => zone(C, 'line', x, z, { a, len, w, ...o }), fan = (C, x, z, a, r, half, o = {}) => zone(C, 'cone', x, z, { a, r, half, ...o });
const pool = (C, x, z, r, life, c, o = {}) => circ(C, x, z, r, { life, c, k: .5, ...o });
const orb = (C, x, z, a, v, o = {}) => zone(C, 'circle', x, z, { r: .85, v, va: a, t: 0, life: 14 / v, k: .6, ...o });
const later = (C, t, fn) => laters.push({ e: C.e, t, fn });
const mark = (C, r, o = {}) => zone(C, 'circle', P.x, P.z, { r, follow: 1, ...o }); // follows each player, wherever they go
function safe(C, n, sr, o = {}) { const A = C.e.area, spots = []; for (let k = 0; k < 60 && spots.length < n; k++) { const a = C.r() * 6.283, d = 3.5 + C.r() * 4.5, x = C.X[0] + Math.sin(a) * d, z = C.X[1] + Math.cos(a) * d; if (A.free(x, z) && A.clear(C.X[0], C.X[1], x, z) && !spots.some(s => Math.hypot(s[0] - x, s[1] - z) < 5)) spots.push([Math.floor(x) + .5, Math.floor(z) + .5]); } if (!spots.length) spots.push(A.free(...C.X) ? C.X : C.B); return zone(C, 'safe', C.B[0], C.B[1], { r: 17, sr, spots, ...o }); }
const spin = (n, f, a0 = 0) => { for (let i = 0; i < n; i++) f(a0 + i / n * 6.283, i); }, lanes = (C, a, n, gap, w, o = {}, off = 0) => { const [x, z] = C.X; for (let i = 0; i < n; i++) { const s = (i - (n - 1) / 2) * gap + off; line(C, x + Math.cos(a) * s - Math.sin(a) * 9, z - Math.sin(a) * s - Math.cos(a) * 9, a, 18, w, typeof o === 'function' ? o(i) : o); } };
const spotBy = (C, R, k = 0) => { const a = C.r() * 6.283, d = k + C.r() * (R - k); return [C.X[0] + Math.sin(a) * d, C.X[1] + Math.cos(a) * d]; };
function reachOf(A, x, z, a, len) { let d = 0; while (d < len && A.free(x + Math.sin(a) * (d + .5), z + Math.cos(a) * (d + .5))) d += .5; return [Math.max(0, d), x + Math.sin(a) * d, z + Math.cos(a) * d]; }
const tileOf = (x, z) => [Math.floor(x) + .5, Math.floor(z) + .5];
function shove(a, d) { if (P.dead || P.vault) return; const [n, x, z] = reachOf(G.area, P.x, P.z, a, d); if (n < 1) return; const b = tileOf(x, z); if (!G.area.free(...b)) return; Object.assign(P, { steps: null, path: [], job: null }); P.vault = { a: [P.x, P.z], b, t: 0, dur: .35, h: .5, fn() { } }; }
const awayFrom = e => Math.atan2(P.x - e.x, P.z - e.z), closeBy = (e, r = 26) => !P.dead && G.area === e.area && Math.hypot(P.x - e.x, P.z - e.z) < r;
function jump(C, x, z, wait, dur, h = 6) { // the boss leaps, dashes or flies to a place
  const e = C.e, go = () => { if (!e.area.clear(...C.X, x, z)) [, x, z] = reachOf(e.area, ...C.X, Math.atan2(x - C.X[0], z - C.X[1]), Math.hypot(x - C.X[0], z - C.X[1])); const [a, b] = e.area.nearestFree(x, z, e.x, e.z) || [e.x, e.z]; e.steps = null; e.path = []; e.leap = { a: [e.x, e.z], b: tileOf(a, b), t: 0, dur, h, own: C.own }; }; wait ? later(C, wait, go) : go();
}
function vanish(C, t, how) { C.e.away = t; C.e.awayHow = how; C.e.steps = null; C.e.path = []; burst(C.e.x, C.e.y + .5, C.e.z, how === 'dig' ? '#a8865a' : '#e8f4ff', 40, 6); }
function adds(C, kind, n, o = {}) { // each player nearby gets their own helpers to deal with
  const e = C.e; if (!closeBy(e)) return []; const old = e.area.ents.filter(m => m.minion && m.boss === e && !m.dead).length, out = []; for (let i = 0; i < Math.min(n, 5 - old); i++) { const a = i / n * 6.283 + C.r() * 2, [, x, z] = reachOf(e.area, e.x, e.z, a, 5), m = addMob(kind, e.area, x, z, { minion: true, state: 'fight' }); m.boss = e; if (m.d.raid) { m.d = vD(kind, RAID.lvl); m.d.hp = Math.round(m.d.hp * vSoft(RAID.seed)); } m.max = m.hp = Math.max(2, Math.round(m.d.hp * (o.hp || .5))); burst(x, e.y + 1, z, o.c || '#7fdcff', 18, 4); out.push(m); } actT = 0; caHelp(e, out); if (o.ward && out.length) { e.wards = out; e.wardT = 30; } return out;
}
const swap = (C, style, t, o = {}) => { C.e.sty = { style, t, range: style === 'melee' ? 3.2 : 9, bolt: '#fff', ...o }; }, mirror = (C, wait, t) => later(C, wait, () => { C.e.mirror = t; sfx('equip'); });
const hold2 = t => { P.held = G.time + t; P.steps = null; P.path = []; }, slowMe = t => { P.slowT = G.time + t; }, drain = n => { G.faith = Math.max(0, G.faith - n); };

// ---------- the fights. n: name, h: what to do about it, d: what it does, go: the attack. at: only below this much health. once: at these points ----------
const MV = (n, h, d, go, o = {}) => ({ n, h, d, go, ...o }), QT = Math.PI / 4;
const FIGHTS = {
  gulp: [
    MV('Belly flop', 'Get off the red circle', 'He jumps high and lands where you were standing.', C => { circ(C, ...C.X, 2.7); jump(C, ...C.X, C.t - .7, .7, 6); }),
    MV('Tongue lash', 'Step to the side', 'His tongue shoots out in a long straight line.', C => line(C, ...C.B, C.a, 9, 1.8, { k: .9, boom: '#ff8fa0' })),
    MV('Marsh bubbles', 'Keep out of the green', 'Below half health he burps up bubbling pools that slow you down.', C => { for (let i = 0; i < 3; i++) pool(C, ...spotBy(C, 5), 1.7, 7, '#7fc85a', { wait: i * .3, hit: () => slowMe(1) }); }, { at: .5 })],
  queenbee: [
    MV('Sting dive', 'Step to the side', 'She flies straight through you.', C => { const [n, x, z] = reachOf(C.e.area, ...C.B, C.a, 11); line(C, ...C.B, C.a, Math.max(3, n), 2.2); jump(C, x, z, C.t - .1, .4, 1); }),
    MV('Honey spill', 'Keep out of the honey', 'Sticky honey that slows you to a crawl.', C => { for (let i = 0; i < 3; i++) pool(C, ...spotBy(C, 4.5), 2, 9, '#ffb43d', { wait: i * .25, dot: .08, hit: () => slowMe(1.2) }); }),
    MV('Buzz', 'Back away from her', 'Her wings beat so hard that everything close to her gets hurt.', C => circ(C, ...C.B, 4.4, { k: .8 })),
    MV('Call the hive', 'Deal with the bees', 'Two bees come to help her at half health.', C => adds(C, 'bee', 2, { hp: 1, c: '#ffd45a' }), { once: [.5] })],
  king: [
    MV('Snuffer sweep', 'Get in close to him', 'His long snuffer swings all the way round. Only the ground right beside him is safe.', C => donut(C, ...C.B, 3.6, 10)),
    MV('Hammerfall', 'Keep moving', 'Three blows, one after another, each aimed at you.', C => { circ(C, ...C.X, 2.7); later(C, .9, () => circ(C, P.x, P.z, 2.7, { k: .8 })); later(C, 1.8, () => circ(C, P.x, P.z, 2.7, { k: .8 })); }),
    MV('Grave cold', 'Stand between the lines', 'Cold cracks open the floor in a cross.', C => spin(4, a => line(C, ...C.B, a, 12, 2, { k: .8, c: '#7fd8ff', boom: '#a8e8ff' }), C.a), { at: .7 }),
    MV('Call the guard', 'Defeat his guards first', 'While his two guards stand, he takes very little damage.', C => adds(C, 'skeleton', 2, { ward: 1 }), { once: [.5] })],
  mouldking: [
    MV('Spore rain', 'Find a gap', 'Six clouds of spores fall around you.', C => { for (let i = 0; i < 6; i++) circ(C, ...spotBy(C, 7, i ? 2 : 0), 1.9, { wait: i * .22, k: .7, c: '#c8f060', boom: '#c8f060', quiet: i % 2 }); }),
    MV('Itchy mark', 'Walk away, then keep out', 'A cloud follows you, then drops where you stand and stays there.', C => mark(C, 2.2, { c: '#c8f060', done: (x, z) => pool(C, x, z, 2.4, 9, '#c8f060', { t: 1.1 }) })),
    MV('Puff', 'Back away from him', 'His cap bursts. Everyone near him gets a faceful.', C => circ(C, ...C.B, 5.2, { t: C.t + .3, c: '#c8f060', boom: '#c8f060' })),
    MV('Royal slap', 'Switch to Protect from melee', 'He runs at you and fights up close for a while.', C => swap(C, 'melee', 9), { at: .6 })],
  thornmother: [
    MV('Pounce', 'Get off the red circle', 'She leaps onto you.', C => { circ(C, ...C.X, 3); jump(C, ...C.X, C.t - .6, .6, 5); }),
    MV('Web shot', 'Step to the side', 'Three strands of web. If one hits, you are stuck fast.', C => [-.42, 0, .42].forEach(q => line(C, ...C.B, C.a + q, 11, 1.5, { k: .4, c: '#f0e8ff', boom: '#fff', hit: () => { hold2(2); log('You are stuck in the web!', '#ffb08f'); } }))),
    MV('Thorn burst', 'Get behind her', 'Thorns fly out in front of her in a wide fan.', C => fan(C, ...C.B, C.a, 8, 1.05)),
    MV('Hatch the eggs', 'Defeat the spiders', 'Her young climb out of the ground.', C => adds(C, 'spider', 3, { hp: 1, c: '#d86ae0' }), { once: [.7, .35] })],
  pharaoh: [
    MV('Sun beams', 'Stand between the beams', 'Four beams of light, then four more in the gaps.', C => { spin(4, a => line(C, ...C.B, a, 12, 1.9, { k: .8, c: '#ffb43d', boom: '#ffe08a' }), C.a); spin(4, a => line(C, ...C.B, a, 12, 1.9, { wait: 1.5, k: .8, c: '#ffb43d', boom: '#ffe08a' }), C.a + QT); }),
    MV('Sandstorm', 'Slip between them', 'Balls of sand roll out from him in a spiral.', C => spin(12, (a, i) => orb(C, ...C.B, a * 1.0 + i * .12, 3.4, { wait: .9 + i * .16, c: '#ffcf6a' }), C.a)),
    MV('Judgement', 'Stand in the green', 'The whole tomb burns, apart from two small spots.', C => safe(C, 2, 1.9, { t: C.t + 1.8, k: 1.3, c: '#ffb43d' }), { at: .75 }),
    MV('Wake the dead', 'Defeat his servants first', 'He takes very little damage while his two servants stand.', C => adds(C, 'mummy', 2, { ward: 1, c: '#ffd45a' }), { once: [.5] })],
  blacktide: [
    MV('Powder kegs', 'Run for a gap', 'Five kegs roll out and go off one after another.', C => { for (let i = 0; i < 5; i++) circ(C, ...spotBy(C, 6, i ? 2.5 : 0), 2.5, { wait: i * .35, k: .8, boom: '#ff9a3d' }); }),
    MV('Broadside', 'Stand between the lines', 'His ship fires three times, in rows.', C => lanes(C, C.a + Math.PI / 2, 4, 4.4, 2.3, i => ({ wait: i * .25, boom: '#ff9a3d' }))),
    MV('Pistols', 'Switch to Protect from arrows', 'He draws two pistols and shoots from a distance.', C => swap(C, 'arch', 8)),
    MV('Cutlass rush', 'Step to the side', 'Two charges, one straight after the other.', C => { const go = () => { const e = C.e, a = Math.atan2(P.x - e.x, P.z - e.z), [n, x, z] = reachOf(e.area, e.x, e.z, a, 10); line(C, e.x, e.z, a, Math.max(3, n), 2, { t: 1.5 }); jump(C, x, z, 1.4, .35, .5); }; go(); later(C, 2.3, go); }, { at: .6 })],
  sandjaw: [
    MV('Burrow', 'Keep moving', 'It dives under the sand and bursts out beneath you, three times.', C => { vanish(C, 5.4, 'dig'); for (let i = 0; i < 3; i++) later(C, .6 + i * 1.5, () => { circ(C, P.x, P.z, 2.8, { t: 1.4, boom: '#e0b878' }); if (i === 2) jump(C, P.x, P.z, 1.2, .2, 0); }); }, { busy: 5.6 }),
    MV('Tail sweep', 'Back away from it', 'Its tail whips round in a full circle.', C => circ(C, ...C.B, 5.6, { boom: '#e0b878' })),
    MV('Pincers', 'Get right in front, or behind', 'Both claws snap shut, left and right. The middle is safe.', C => [-.85, .85].forEach(q => fan(C, ...C.B, C.a + q, 8, .6))),
    MV('Quicksand', 'Walk out of it', 'The sand gives way under you.', C => { for (let i = 0; i < 3; i++) pool(C, ...spotBy(C, 5, i ? 2 : 0), 2.4, 8, '#d8a860', { wait: i * .2, hit: () => slowMe(1.2) }); }, { at: .6 })],
  admiral: [
    MV('Tidal wave', 'Run through behind the wave', 'A wave rolls across the whole court, one strip at a time.', C => { const a = C.a; for (let i = 0; i < 7; i++) { const s = (i - 3) * 2.6; line(C, C.X[0] + Math.sin(a) * s - Math.cos(a) * 9, C.X[1] + Math.cos(a) * s + Math.sin(a) * 9, a + Math.PI / 2, 18, 2.6, { wait: i * .42, t: 1.5, k: .75, c: '#5fb8e8', boom: '#a8e8ff', quiet: i % 2 }); } }),
    MV('Anchor swing', 'In close, then get out', 'The anchor swings wide, then comes down at his feet.', C => { donut(C, ...C.B, 3.8, 10); circ(C, ...C.B, 4.4, { wait: C.t - .4, t: 1.9 }); }),
    MV('Shell up', 'Stop attacking!', 'He closes his shell. Every hit on it hurts you instead.', C => mirror(C, .9, 4.5)),
    MV('Whirlpool', 'Run the other way', 'The water drags you to him, then crashes down.', C => { later(C, .5, () => closeBy(C.e, 14) && shove(awayFrom(C.e) + Math.PI, 5)); circ(C, ...C.B, 5, { t: C.t + .6, c: '#5fb8e8', boom: '#a8e8ff' }); }, { at: .6 })],
  gnasher: [
    MV('Stampede', 'Step to the side each time', 'Three charges, each aimed at you.', C => { const go = () => { const e = C.e, a = Math.atan2(P.x - e.x, P.z - e.z), [n, x, z] = reachOf(e.area, e.x, e.z, a, 11); line(C, e.x, e.z, a, Math.max(4, n), 2.8, { t: 1.5 }); jump(C, x, z, 1.4, .4, 0); }; go(); later(C, 2.2, go); later(C, 4.4, go); }, { busy: 6.6 }),
    MV('Great bite', 'Get behind him', 'His jaws snap shut on everything in front.', C => fan(C, ...C.B, C.a, 8.5, .8, { k: 1.25 })),
    MV('Ground shaker', 'Out, then follow the rings in', 'He stamps, and the shock rolls outward in rings.', C => { circ(C, ...C.B, 4.4); donut(C, ...C.B, 4.4, 8, { wait: .9 }); donut(C, ...C.B, 8, 12, { wait: 1.8 }); }),
    MV('Roar', 'Brace, then move', 'He blows you backwards, and rocks start to fall.', C => { later(C, .7, () => { sfx('roar'); closeBy(C.e, 12) && shove(awayFrom(C.e), 5); }); for (let i = 0; i < 5; i++) later(C, 1.2 + i * .3, () => circ(C, P.x + C.r() * 6 - 3, P.z + C.r() * 6 - 3, 2.1, { k: .7, t: 1.7 })); }, { at: .65 })],
  stormcaller: [
    MV('Forked lightning', 'Find a gap', 'Lightning runs along the ground in five forks.', C => [-.9, -.45, 0, .45, .9].forEach((q, i) => line(C, ...C.B, C.a + q, 13, 1.5, { wait: Math.abs(i - 2) * .2, k: .85, c: '#c9a2ff', boom: '#e8d8ff' }))),
    MV('Eye of the storm', 'Stand in the green', 'The storm hits everywhere except inside its eye.', C => safe(C, 2, 1.9, { t: C.t + 1.9, k: 1.4, c: '#9a7ae8', boom: '#e8d8ff' })),
    MV('Ball lightning', 'Slip between them', 'Two rings of crackling balls drift outward.', C => { spin(9, a => orb(C, ...C.B, a, 3.2, { wait: .9, c: '#c9a2ff' })); spin(9, a => orb(C, ...C.B, a, 3.2, { wait: 2.2, c: '#c9a2ff' }), .35); }),
    MV('Ride the wind', 'Find it, and move', 'It vanishes and comes back somewhere else, throwing lightning at your feet.', C => { vanish(C, 1.6, 'air'); const [x, z] = spotBy(C, 8, 5); jump(C, x, z, 1.3, .2, 0); for (let i = 0; i < 3; i++) later(C, .5 + i * .6, () => circ(C, P.x, P.z, 2.1, { t: 1.3, k: .75, c: '#c9a2ff', boom: '#e8d8ff' })); }, { at: .7 }),
    MV('Wake the imps', 'Defeat the storm imps', 'Storm imps come out of the clouds.', C => adds(C, 'stormling', 2, { hp: .7, c: '#c9a2ff' }), { once: [.45] })],
  cindermaw: [
    MV('Fire breath', 'Get behind her', 'A wall of fire sweeps from one side to the other, and the ground keeps burning.', C => { const s = C.r() < .5 ? -1 : 1; [-.75, 0, .75].forEach((q, i) => fan(C, ...C.B, C.a + q * s, 10, .42, { wait: i * .7, k: .9, c: '#ff7a2e', boom: '#ff9a3d' })); for (let i = 0; i < 2; i++) pool(C, ...spotBy(C, 4, 1), 1.8, 7, '#ff7a2e', { wait: 2.2, t: 1.2 }); }),
    MV('Wing beat', 'Dodge as you land', 'Her wings throw you back, into falling embers.', C => { later(C, .8, () => closeBy(C.e, 13) && shove(awayFrom(C.e), 6)); for (let i = 0; i < 6; i++) later(C, 1.3 + i * .22, () => circ(C, P.x + C.r() * 8 - 4, P.z + C.r() * 8 - 4, 2.1, { k: .7, t: 1.7, boom: '#ff9a3d', quiet: i % 2 })); }),
    MV('Tail lash', 'Get in close', 'Her tail swings wide. Right beside her you are safe.', C => donut(C, ...C.B, 4.3, 10.5)),
    MV('Take flight', 'Run out of the flames', 'She takes off and burns three long strips. You cannot hit her in the air.', C => { vanish(C, 5.6, 'fly'); for (let i = 0; i < 3; i++) later(C, .7 + i * 1.4, () => { const a = C.r() * 6.28; line(C, P.x - Math.sin(a) * 9, P.z - Math.cos(a) * 9, a, 18, 3.4, { t: 1.6, k: 1.1, c: '#ff7a2e', boom: '#ff9a3d' }); }); circ(C, ...C.B, 4, { wait: 3.8, t: 1.9 }); }, { at: .65, busy: 5.8 })],
  frostmaw: [
    MV('Icicles', 'Find a gap', 'Icicles fall all around you.', C => { for (let i = 0; i < 8; i++) circ(C, ...spotBy(C, 8, i ? 2 : 0), 1.8, { wait: i * .2, k: .75, c: '#8fd8ff', boom: '#d8f4ff', quiet: i % 2 }); }),
    MV('Frozen breath', 'Get behind him', 'Ice breath in a wide fan. It freezes you to the spot.', C => fan(C, ...C.B, C.a, 9.5, .95, { k: .8, c: '#8fd8ff', boom: '#d8f4ff', hit: () => { hold2(1.8); log('You are frozen!', '#a8e8ff'); } })),
    MV('Avalanche', 'Stand in the gaps', 'Snow comes down in long strips, then in the gaps between them.', C => { lanes(C, C.a, 4, 4.8, 2.4, { c: '#d8f0ff', boom: '#ffffff' }); lanes(C, C.a, 4, 4.8, 2.4, { wait: 1.5, c: '#d8f0ff', boom: '#ffffff' }, 2.4); }),
    MV('Boulder throw', 'Switch to Protect from arrows', 'He throws blocks of ice from a distance.', C => swap(C, 'arch', 8), { at: .7 }),
    MV('Call the pack', 'Deal with the lynxes', 'Two snow lynxes join him at half health.', C => adds(C, 'snowcat', 2, { hp: .7 }), { once: [.5] })],
  warden: [
    MV('Drag chains', 'Run away from him', 'Chains pull you to him before his lantern comes down.', C => { later(C, .7, () => closeBy(C.e, 16) && shove(awayFrom(C.e) + Math.PI, 7)); circ(C, ...C.B, 5.4, { t: C.t + 1, k: 1.2 }); }),
    MV('Lock the door', 'Stand in the green', 'The whole hall floods apart from one cell.', C => safe(C, 2, 1.8, { t: C.t + 2, k: 1.4, c: '#4f8fc8', boom: '#a8e8ff' })),
    MV('Prison bars', 'Stand between the bars', 'Bars slam down one way, then the other.', C => { lanes(C, C.a, 5, 4, 1.7, { k: .9 }); lanes(C, C.a + Math.PI / 2, 5, 4, 1.7, { wait: 1.4, k: .9 }); }),
    MV('Lantern swing', 'In close, then get out', 'A wide swing, then a blow at his feet.', C => { donut(C, ...C.B, 3.8, 11); circ(C, ...C.B, 4.6, { wait: C.t - .4, t: 1.8 }); }, { at: .8 }),
    MV('Call the crew', 'Defeat the sailors first', 'He takes very little damage while his sailors stand.', C => adds(C, 'drowned', 3, { ward: 1, hp: 1.4 }), { once: [.5] })],
  skarn: [
    MV('Hunt from below', 'Never stop moving', 'He digs down and bursts out under you five times.', C => { vanish(C, 7.4, 'dig'); for (let i = 0; i < 5; i++) later(C, .5 + i * 1.25, () => { circ(C, P.x, P.z, 2.6, { t: 1.3, k: .9 }); if (i === 4) jump(C, P.x, P.z, 1.1, .2, 0); }); }, { busy: 7.6 }),
    MV('Acid spray', 'Keep out of the pink', 'Acid pools that stay for a long time.', C => { for (let i = 0; i < 5; i++) pool(C, ...spotBy(C, 7, i ? 2.5 : 0), 2, 11, '#ff6ad0', { wait: i * .2 }); }),
    MV('Pincers', 'Get right in front, or behind', 'Both claws close from the sides. The middle is safe.', C => [-.85, .85].forEach(q => fan(C, ...C.B, C.a + q, 9, .62, { k: 1.1 }))),
    MV('Tail spikes', 'Step between them', 'Spikes fly out in every direction, twice.', C => { spin(8, a => line(C, ...C.B, a, 11, 1.4, { k: .85 }), C.a); spin(8, a => line(C, ...C.B, a, 11, 1.4, { wait: 1.2, k: .85 }), C.a + QT / 2); }, { at: .7 }),
    MV('Call the husks', 'Deal with the husks', 'Hollow husks crawl out of his tunnels.', C => adds(C, 'husk', 2, { hp: .6, c: '#ff6ad0' }), { once: [.6, .3] })],
  choir: [
    MV('Low note', 'Back away from it', 'A deep note shakes everything close by.', C => circ(C, ...C.B, 6, { c: '#b8a0ff', boom: '#e8dcff' })),
    MV('High note', 'Get in close', 'A high note hurts everyone who stands far away.', C => donut(C, ...C.B, 4, 13, { c: '#fff0b0', boom: '#fff6d8' })),
    MV('Harmony', 'Watch both, then move', 'A low note and a high note, one after the other.', C => { const lo = w => circ(C, ...C.B, 5, { wait: w, c: '#b8a0ff', boom: '#e8dcff' }), hi = w => donut(C, ...C.B, 4.2, 13, { wait: w, c: '#fff0b0', boom: '#fff6d8' }); if (C.r() < .5) { lo(0); hi(C.t); } else { hi(0); lo(C.t); } }, { at: .8 }),
    MV('Change of key', 'Switch your protection prayer', 'It stops casting and starts throwing feathers like arrows.', C => swap(C, 'arch', 9)),
    MV('Chorus', 'Slip between them', 'Notes float out in three rings.', C => [0, 1, 2].forEach(k => spin(8, a => orb(C, ...C.B, a, 3.4, { wait: .8 + k * 1.1, c: '#f0e8ff' }), k * .26)), { at: .6 }),
    MV('Second voices', 'Defeat the voices first', 'It takes very little damage while its two voices sing.', C => adds(C, 'whisper', 2, { ward: 1, hp: .6, c: '#f0e8ff' }), { once: [.5] })],
  ignarok: [
    MV('Magma veins', 'Stand between the cracks', 'Cracks of fire run out from him, then open again in the gaps.', C => { spin(6, a => line(C, ...C.B, a, 12, 1.8, { k: .9, c: '#ff7a2e', boom: '#ff9a3d' }), C.a); spin(6, a => line(C, ...C.B, a, 12, 1.8, { wait: 1.5, k: .9, c: '#ff7a2e', boom: '#ff9a3d' }), C.a + Math.PI / 6); }),
    MV('Eruption', 'Step from square to square', 'Fire comes up in a pattern, then where it was not.', C => { for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) circ(C, C.X[0] + i * 3.6, C.X[1] + j * 3.6, 1.95, { wait: (i + j) % 2 ? 1.6 : 0, k: .85, c: '#ff7a2e', boom: '#ff9a3d', quiet: i || j }); }),
    MV('Molten shell', 'Stop attacking!', 'His skin glows white. Every hit on him burns you.', C => { mirror(C, .9, 5); for (let i = 0; i < 3; i++) pool(C, ...spotBy(C, 6, 1), 1.9, 6, '#ff7a2e', { wait: 1 + i * .5 }); }),
    MV('Forge blow', 'Out, then in', 'He strikes the ground at his feet, and the shock runs outward.', C => { circ(C, ...C.B, 5, { k: 1.2 }); donut(C, ...C.B, 5, 11, { wait: 1.3 }); }),
    MV('Heart of the mountain', 'Stand in the green', 'The whole crater boils over.', C => safe(C, 2, 1.9, { t: C.t + 1.9, k: 1.5, c: '#ff7a2e', boom: '#ff9a3d' }), { at: .5 })],
  astraxis: [
    MV('Falling stars', 'Find a gap', 'A shower of stars, and one of them has your name on it.', C => { for (let i = 0; i < 9; i++) circ(C, ...spotBy(C, 8, i ? 2 : 0), 1.9, { wait: i * .18, k: .8, c: '#8fe8ff', boom: '#e8fbff', quiet: i % 2 }); later(C, 1.8, () => circ(C, P.x, P.z, 2.4, { t: 1.6 })); }),
    MV('Constellation', 'Stay out of the lines', 'Stars join up around you, and then the lines burn.', C => { const p = []; spin(5, a => p.push([C.X[0] + Math.sin(a) * 7, C.X[1] + Math.cos(a) * 7]), C.r() * 6); for (let i = 0; i < 5; i++) { const a = p[i], b = p[(i + 2) % 5]; line(C, ...a, Math.atan2(b[0] - a[0], b[1] - a[1]), Math.hypot(b[0] - a[0], b[1] - a[1]), 1.5, { t: C.t + .4, c: '#8fe8ff', boom: '#e8fbff', quiet: i }); } }),
    MV('Supernova', 'Stand in the green', 'It burns brighter than the sun. Two shadows are your only cover.', C => safe(C, 2, 1.8, { t: C.t + 2, k: 1.6, c: '#ffd45a', boom: '#fff6c8' })),
    MV('Gravity', 'Run out, then come back in', 'It pulls you in, bursts, and then the far edge burns.', C => { later(C, .7, () => closeBy(C.e, 16) && shove(awayFrom(C.e) + Math.PI, 7)); circ(C, ...C.B, 5, { t: C.t + .9, k: 1.1, c: '#b9a2ff' }); donut(C, ...C.B, 5, 12, { wait: C.t + .4, t: 2, c: '#8fe8ff' }); }, { at: .75 }),
    MV('Comet tail', 'Step to the side each time', 'It crosses the sky three times.', C => { const go = () => { const e = C.e, a = Math.atan2(P.x - e.x, P.z - e.z), [n, x, z] = reachOf(e.area, e.x, e.z, a, 12); line(C, e.x, e.z, a, Math.max(4, n), 2.6, { t: 1.4, c: '#8fe8ff', boom: '#e8fbff' }); jump(C, x, z, 1.3, .35, 1); }; go(); later(C, 2, go); later(C, 4, go); }, { at: .55, busy: 6 }),
    MV('Burning up', 'Switch to Protect from melee', 'It drops from the sky and fights with its claws.', C => swap(C, 'melee', 9, { range: 4 }), { at: .4 })],
  colossus: [
    MV('Shatter', 'Get well away', 'Both fists come down. The biggest blow in the Hollow.', C => circ(C, ...C.B, 7, { t: C.t + .9, k: 1.4, c: '#8fe0ff', boom: '#d8f8ff' })),
    MV('Shard lanes', 'Step across at the right time', 'Rows of crystal burst up, then the rows between them.', C => { lanes(C, C.a, 5, 4.4, 2.2, { c: '#8fe0ff', boom: '#d8f8ff' }); lanes(C, C.a, 5, 4.4, 2.2, { wait: 1.4, c: '#8fe0ff', boom: '#d8f8ff' }, 2.2); }),
    MV('Crystal prison', 'Move as soon as it stops', 'A ring follows you, stops, and closes.', C => [0, 1.5, 3].forEach(w => mark(C, 2.3, { wait: w, t: 1.2, c: '#c0a8ff', done: (x, z) => circ(C, x, z, 2.3, { t: 1.1, k: .8, c: '#c0a8ff', boom: '#e8dcff', hit: () => hold2(1.6) }) }))),
    MV('Mirror skin', 'Stop attacking!', 'Its skin turns to glass. Every hit comes back at you.', C => mirror(C, .9, 5)),
    MV('Arm sweep', 'Get in close', 'Its arms swing right round.', C => { donut(C, ...C.B, 4.2, 11, { k: 1.1 }); donut(C, ...C.B, 4.2, 11, { wait: 2, k: 1.1 }); }, { at: .7 })],
  hush: [
    MV('Lights out', 'Stand in the green', 'Darkness everywhere, except in two patches of light.', C => safe(C, 2, 1.7, { t: C.t + 2.1, k: 1.6, c: '#ff3a7a', boom: '#ffb0d0' })),
    MV('Silence', 'Switch your prayers back on', 'It puts out your prayers, then strikes.', C => { later(C, 1, () => { if (!closeBy(C.e, 24)) return; if (G.pray.length) { G.pray = []; sfx('unpray'); changed(); log('The Hush silences your prayers!', '#ff8ae8'); } drain(4); }); circ(C, ...C.X, 3, { wait: .8, c: '#ff8ae8', boom: '#ffd0f8' }); }),
    MV('Echo', 'Dodge it, then dodge it again', 'Lines of dark cross the hall, and the echo follows a moment later.', C => { const a = C.r() * 3; [0, 1.7].forEach((w, k) => spin(4, b => line(C, ...C.X, b, 9, 2, { wait: w, c: '#ff8ae8', boom: '#ffd0f8' }), a + k * QT)); }),
    MV('Step through the dark', 'Turn round and move', 'It vanishes and comes back right behind you.', C => { vanish(C, 1.5, 'air'); later(C, 1.1, () => { const a = P.rot + Math.PI, x = P.x + Math.sin(a) * 3, z = P.z + Math.cos(a) * 3; jump(C, x, z, 0, .2, 0); fan(C, x, z, a + Math.PI, 8, 1, { t: 1.7, k: 1.2, c: '#ff8ae8', boom: '#ffd0f8' }); }); }, { at: .8 }),
    MV('Last words', 'Slip between them', 'Dark orbs drift out in every direction, ring after ring.', C => [0, 1, 2, 3].forEach(k => spin(8, a => orb(C, ...C.B, a, 3.6, { wait: .8 + k * .95, c: '#ff8ae8' }), k * .2)), { at: .6 }),
    MV('Nightmare', 'Switch to Protect from melee', 'It reaches out with real hands.', C => swap(C, 'melee', 8, { range: 4 }), { at: .45 }),
    MV('Call the whispers', 'Defeat the whispers first', 'It takes very little damage while its whispers are there.', C => adds(C, 'whisper', 2, { ward: 1, hp: .7, c: '#ff8ae8' }), { once: [.7, .35] })]
};
// long enough to see what they can do, and worth it: more health, more coins, and better odds on everything rare
const BOSSHP = { gulp: 360, queenbee: 440, king: 900, mouldking: 2200, thornmother: 1900, pharaoh: 3100, blacktide: 4000, sandjaw: 4300, admiral: 4800, gnasher: 8000, stormcaller: 9500, cindermaw: 9800, frostmaw: 11500, warden: 12000, ignarok: 15000, skarn: 12500, choir: 17500, astraxis: 22000, colossus: 21000, hush: 28000 };
for (const k in FIGHTS) { const m = MOBS[k]; delete m.calls; m.hp = mobHp(BOSSHP[k], 1); m.coins = m.coins.map(c => Math.round(c * (m.lvl < 30 ? 1.3 : 1.8))); }

// ---------- choosing and starting an attack ----------
const lvlMix = (e, a, b) => lerp(a, b, clamp((e.d.lvl - 14) / 91, 0, 1));
const furious = e => e.hp < e.max * (e.d.raid && hasTw('bitter') ? .5 : .3);
function bossCast(e, i, X, B, seed, own) { // the same numbers give every player the same attack
  const m = FIGHTS[e.kind]?.[i]; if (!m) return; let s = seed % 2147483646 + 1; const r = () => (s = s * 16807 % 2147483647) / 2147483647; r();
  caCast(e, m); m.go({ e, mv: m.n, X, B, a: Math.atan2(X[0] - B[0], X[1] - B[1]), r, own, t: lvlMix(e, 2.5, 1.95), D: e.d.slam[2] * lvlMix(e, 1, 2.7) }); e.cast = { n: m.n, h: m.h, t: Math.max(3, (m.busy || 0) * .7) }; e.act = 0; e.big = true; if (closeBy(e, 40)) sfx('roar');
}
function bossThink(e, dist, hx, hz) { // true when it starts something
  const F = FIGHTS[e.kind], f = e.hp / e.max; if (!e.ft) { e.ft = { bag: [], last: -1 }; e.slamT = 2.4; } e.done ||= {}; if (dist > 16 || e.away > 0 || e.leap) return false; let i = -1, key = '';
  for (let k = 0; k < F.length && i < 0; k++) (F[k].once || []).forEach((o, j) => { if (i < 0 && f <= o && !e.done[k + ':' + j]) { i = k; key = k + ':' + j; } });
  if (i < 0) { if (e.slamT > 0) return false; const ok = k => !F[k].once && f <= (F[k].at || 2) && !(e.sty && /^Switch/.test(F[k].h)); e.ft.bag = e.ft.bag.filter(ok); if (!e.ft.bag.length) e.ft.bag = F.map((_, k) => k).filter(ok).sort(() => Math.random() - .5); if (e.ft.bag.length > 1 && e.ft.bag[0] === e.ft.last) e.ft.bag.push(e.ft.bag.shift()); i = e.ft.bag.shift(); if (i === undefined) return false; e.ft.last = i; } else if (e.slamT > 5) return false;
  if (furious(e) && !e.done.mad) { e.done.mad = 1; banner(`${e.name.replace(/^The /, 'The ')} is furious`, 'It attacks faster now'); }
  if (key) e.done[key] = 1; const m = F[i], seed = Math.floor(Math.random() * 1e6) + 1; e.slamT = lvlMix(e, 5.6, 3.4) * (furious(e) ? .75 : 1) * (e.d.raid && hasTw('swift') ? .75 : 1) + (m.busy || 1.6); e.cool = Math.max(e.cool, /^Switch/.test(m.h) ? 2 : Math.ceil((m.busy || 1.8) / TICK)); e.steps = null; e.path = [];
  bossCast(e, i, [hx, hz], [e.x, e.z], seed, true); NET.cast(e, i, hx, hz, seed, key); return true;
}
const guarded = e => e.wardT > 0 && !!e.wards?.some(m => !m.dead);
function bossFrame(e, dt) { // every frame, for whoever is watching. True while the boss is moving by itself
  if (!FIGHTS[e.kind]) return false; if (e.cast && (e.cast.t -= dt) <= 0) e.cast = null; if (e.mirror > 0) e.mirror -= dt; if (e.wardT > 0) e.wardT -= dt; if (e.sty && (e.sty.t -= dt) <= 0) e.sty = null;
  if (e.state !== 'fight' && !e.pup && !NET.claims.has(e.mid) && e.ft && !e.leap) { if (e.state === 'idle' && e.hp >= e.max) resetBoss(e); else if (zones.length && zones.some(z => z.from === e)) clearZones(e); }
  if (e.away > 0) { e.away -= dt; const up = e.awayHow === 'fly'; e.lift = up ? Math.min(14, (e.lift || 0) + dt * 14) : -(e.d.h + 2); if (e.awayHow === 'dig' && Math.random() < dt * 14) burst(lerp(e.x, P.x, Math.random()), G.area.y(P.x, P.z) + .1, lerp(e.z, P.z, Math.random()), '#a8865a', 2, 2); if (e.away <= 0) { if (!up) burst(e.x, e.y + .5, e.z, e.awayHow === 'dig' ? '#a8865a' : '#e8f4ff', 40, 6); } }
  else if (e.lift && !e.leap) { e.lift = Math.abs(e.lift) < .3 ? 0 : e.lift > 0 ? Math.max(0, e.lift - dt * 26) : Math.min(0, e.lift + dt * 30); }
  const on = e.mirror > 0 ? '#fff0b8' : guarded(e) ? '#7fc8ff' : null; if (on !== (e.auraC || null)) { if (e.aura) { scene.remove(e.aura); e.aura.geometry.dispose(); e.aura.material.dispose(); e.aura = null; } e.auraC = on; if (on) { e.aura = new THREE.Mesh(new THREE.IcosahedronGeometry(Math.max(e.d.h * .62, e.d.r * 1.25), 1), new THREE.MeshBasicMaterial({ color: on, transparent: true, opacity: .3, depthWrite: false, wireframe: false })); scene.add(e.aura); } } if (e.aura) { e.aura.position.set(e.x, e.y + e.d.h * .5 + (e.lift || 0), e.z); e.aura.rotation.y += dt; e.aura.material.opacity = .24 + Math.sin(G.time * 6) * .08; }
  if (e.leap) { const l = e.leap; l.t += dt / l.dur; const q = clamp(l.t, 0, 1); if (e.away <= 0 || !e.away) e.lift = Math.sin(q * Math.PI) * l.h; if (l.own) { e.x = lerp(l.a[0], l.b[0], q); e.z = lerp(l.a[1], l.b[1], q); } if (q >= 1) { e.leap = null; if (l.own) { [e.x, e.z] = l.b; e.steps = null; e.path = []; } if (!(e.away > 0)) e.lift = 0; } return l.own; }
  return e.away > 0;
}
function resetBoss(e) { clearZones(e); for (const m of e.area.ents) if (m.minion && m.boss === e && !m.dead) m.dead = 2.01; if (e.aura) { scene.remove(e.aura); e.aura = null; } Object.assign(e, { ft: null, done: {}, sty: null, leap: null, away: 0, lift: 0, mirror: 0, wards: null, wardT: 0, cast: null, auraC: null, ca: null }); }
function strikeFoe(e, v, h) { // your hit, after armour, shields and mirrors
  if (e.frozen) { if (!(e.told > G.time)) { e.told = G.time + 8; log('He is frozen solid. Light all four braziers first!', '#8fd0ff'); } floater(e, 'frozen', 'miss'); return -1; } if (hasFx('giant')) v *= 1 + .35 * clamp((e.d.lvl - 40) / 65, 0, 1); if (hasFx('finish') && e.hp < e.max / 3) v *= 1.3;
  if (e.away > 0) { floater(e, 'out of reach', 'miss'); return -1; } if (guarded(e)) { if (!(e.told > G.time)) { e.told = G.time + 9; log(`${e.name} is shielded. Defeat the helpers first!`, '#8fd0ff'); } v *= .2; }
  if (e.mirror > 0) { v *= .3; hurtHero(e.d.slam[2] * .3, e, null, 'mirror'); if (!(e.told > G.time)) { e.told = G.time + 6; log(`Your hits come back at you. Stop attacking ${e.name}!`, '#ffb08f'); } }
  const q = foeMult(e.kind, h); if (q < 1 && e.d.boss && !(e.told2 > G.time)) { e.told2 = G.time + 60; log(`${e.name} is tough against ${HURT[h][0].toLowerCase()}. Try ${FOE[e.kind].weak.map(w => HURT[w][0].toLowerCase()).join(' or ')}.`, '#ffe08a'); } return v * q * offSide(h) * (e.d.boss ? bossDmg() : 1);
}

// ---------- what you can find out about a monster ----------
let foeKind = 'wolf'; const chip = (h, c) => `<span class="chip ${c}"><img src="${ICON[HURT[h][1]]}" alt="">${HURT[h][0]}</span>`, STY = { melee: ['up close', 'Protect from melee'], arch: ['with arrows', 'Protect from arrows'], magic: ['with magic', 'Protect from magic'] };
function openFoe(k) { foeKind = k; if (openPanel === 'foe') { $('pb').scrollTop = 0; PANELS.foe.draw(); } else show('foe'); }
function foeHtml(k) {
  const d = MOBS[k], F = FIGHTS[k], f = FOE[k], s = stats(), h = myHurt(), q = foeMult(k, h), acc = hitOdds({ d, kind: k }, s), hit = v => hpu(v * 48 / (48 + s.def)), D = d.slam ? d.slam[2] * (F ? lvlMix({ d }, 1, 2.7) : 1) : 0;
  return `<p class="gap">Level ${d.lvl}${d.boss ? ' boss' : ''}. ${d.passive ? 'Will not attack first. ' : ''}Defeated ${(G.kills[k] || 0).toLocaleString()} time${G.kills[k] === 1 ? '' : 's'}.</p>
  <div class="foeg"><section><h3>Weak against</h3><div>${f.weak.map(w => chip(w, 'up')).join('') || '<small>Nothing special</small>'}</div><small>These do ${Math.round(WEAKUP * 100 - 100)}% more damage</small></section><section><h3>Tough against</h3><div>${f.strong.map(w => chip(w, 'down')).join('') || '<small>Nothing special</small>'}</div><small>These do ${Math.round(100 - STRONGDOWN * 100)}% less damage</small></section></div>
  <dl class="sum foes"><dt>Health</dt><dd>${d.hp.toLocaleString()}</dd><dt>Fights</dt><dd>${STY[d.style][0]}</dd><dt>Best prayer</dt><dd>${STY[d.style][1]}</dd><dt>Its highest normal hit</dt><dd>${hurtMax(d.dmg)}, and it lands ${Math.round(hurtOdds(d.style, s) * 100)} times in 100</dd>${D ? `<dt>${F ? 'A special attack' : 'Its ground slam'}</dt><dd>about ${hit(D)}</dd>` : ''}<dt>Attacks every</dt><dd>${d.ticks} ticks</dd><dt>You hit it</dt><dd>${Math.round(acc * 100)} times in 100</dd><dt>Your ${HURT[h][0].toLowerCase()} damage</dt><dd class="${q > 1 ? 'up' : q < 1 ? 'down' : ''}">${q > 1 ? 'works very well' : q < 1 ? 'works badly' : 'works normally'}</dd></dl>
  ${F ? `<h3>Its attacks</h3><ul class="moves2">${F.map(m => `<li><b>${m.n}</b>${m.at || m.once ? `<em>${m.once ? `At ${m.once.map(o => o * 100 + '%').join(' and ')} health` : `Below ${Math.round(m.at * 100)}% health`}</em>` : ''}<p>${m.d}</p><p class="do">${m.h}.</p></li>`).join('')}</ul><p class="gap"><small>Below 30% health it gets furious and attacks faster.</small></p>` : ''}`;
}
function drawFoe() {
  const k = foeKind; $('pt').textContent = MOBS[k].name; body(`${foeHtml(k)}${BTASK[k] ? `<h3>Boss tasks</h3>${btRows(k)}` : ''}<p class="gap row"><button data-tolog="1">Collection log</button><button data-towiki="1">Where it lives and what it drops</button></p>`); $('pb').querySelector('[data-towiki]').onclick = () => wikiOpen('m:' + k);
  $('pb').querySelector('[data-tolog]').onclick = () => { if (LOG[k]) { lgroup = LOG[k].group; lpage = k; } show('log'); };
}
const foeSay = k => FOE[k].weak.length ? `weak to ${FOE[k].weak.map(w => HURT[w][0].toLowerCase()).join(' and ')}` : '';
let bossSig = '';
function bossHud(e) { // the line under a boss's health
  const b = $('bossI'), S = styleOf(e), c = e.cast, sig = e.kind + S.style + (c?.n || '') + (guarded(e) ? 1 : 0) + (e.mirror > 0 ? 1 : 0) + (e.away > 0 ? 1 : 0); if (sig === bossSig) return; bossSig = sig; const f = FOE[e.kind];
  b.innerHTML = `<div class="bline"><span>Weak</span>${f.weak.map(w => chip(w, 'up')).join('')}<span>Tough</span>${f.strong.map(w => chip(w, 'down')).join('')}</div><div class="bline">Attacks ${STY[S.style][0]}</div>${e.mirror > 0 ? '<div class="bcast hot"><b>Reflecting</b> Stop attacking!</div>' : guarded(e) && !c ? '<div class="bcast"><b>Shielded</b> Defeat the helpers</div>' : c ? `<div class="bcast"><b>${c.n}</b> ${c.h}</div>` : ''}`;
}
