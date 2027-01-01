// Game: state, controls, fighting, gathering, quests and the main loop.
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = document.getElementById('view');
const renderer = (() => { try { return new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { const b = document.getElementById('go'); b.disabled = true; b.textContent = "This computer or browser can't show 3D graphics"; throw e; } })();
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.debug.checkShaderErrors = false; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, .3, 420);
const cam = { yaw: .45, pitch: .82, dist: 17, x: 0, z: 26, y: 1, shake: 0 };

const G = { me: MEBASE.slice(), started: false, paused: true, area: over, stage: 0, side: {}, qk: {}, qs: {}, cdq: {}, kills: {}, flags: {}, hp: 10, coins: 150, bag: [], bank: [], bankCoins: 0, gear: {}, skills: Object.fromEntries(SK.map(k => [k, 0])), style: 'all', spell: 0, pray: [], quick: [], faith: 12, energy: 100, run: true, wps: [], track: null, best: {}, log: {}, ldry: {}, gifts: 0, name: '', look: 0, mapOpt: {}, mini: 1, focus: 'main', tut: null, tags: true, plots: {}, hbag: {}, herbday: {}, house: 0, found: {}, bounty: null, treasure: null, offers: [], market: {}, news: '', earned: 0, buff: {}, cd: {}, gmk: {}, dry: {}, rares: {}, tries: {}, time: 0, playtime: 0 };
const BAG = 28, BANK = 1200;

// ---------- lights ----------
const hemi = new THREE.HemisphereLight('#fff', '#888', 1), sun = new THREE.DirectionalLight('#fff', 1);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04;
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 110 });
scene.add(hemi, sun, sun.target);
const MOOD = {
  dusk: { sky: '#a98fae', hs: '#b9b4e6', hg: '#7d6a5c', hi: 2.1, sun: '#ffab78', si: 2.5, dir: [-24, 26, 14], near: 34, far: 88, lamp: 1 },
  dawn: { sky: '#f3d9ae', hs: '#dcecff', hg: '#9a8a62', hi: 2.3, sun: '#fff0c8', si: 2.9, dir: [20, 34, 16], near: 48, far: 130, lamp: .35 },
  snowy: { sky: '#c3cfe2', hs: '#e2ecff', hg: '#8a96ac', hi: 1.55, sun: '#ffe0cc', si: 1.55, dir: [-22, 28, 16], near: 24, far: 82, lamp: 1 },
  ashen: { sky: '#6e4a4e', hs: '#d8a8a0', hg: '#5a4048', hi: 1.9, sun: '#ff9a68', si: 2.1, dir: [18, 28, -14], near: 26, far: 80, lamp: 1.3 },
  sands: { sky: '#eec796', hs: '#ffeccb', hg: '#a07c52', hi: 1.6, sun: '#ffdcaa', si: 2.3, dir: [16, 32, 20], near: 44, far: 115, lamp: .6 },
  isle: { sky: '#9fdcec', hs: '#d8f4ff', hg: '#8a9a5c', hi: 2, sun: '#fff0c8', si: 2.9, dir: [18, 34, 14], near: 46, far: 125, lamp: .5 }, stormy: { sky: '#56647a', hs: '#a8b8d8', hg: '#4a5058', hi: 1.8, sun: '#b9c4f0', si: 1.5, dir: [-14, 30, 12], near: 24, far: 74, lamp: 1.4 },
  glitter: { sky: '#8fa8e0', hs: '#cfe0ff', hg: '#7f86b8', hi: 1.7, sun: '#e8d8ff', si: 1.7, dir: [-20, 28, 14], near: 28, far: 88, lamp: 1.2 }, canyon: { sky: '#e8a880', hs: '#ffdcc0', hg: '#8a5a48', hi: 1.8, sun: '#ffd0a0', si: 2.5, dir: [22, 26, 16], near: 40, far: 112, lamp: .8 },
  honeyed: { sky: '#f4d9a0', hs: '#eef4ff', hg: '#9a9a68', hi: 2, sun: '#fff0cc', si: 2.5, dir: [20, 34, 14], near: 48, far: 128, lamp: .4 }, glowy: { sky: '#3f4a78', hs: '#a8b8f0', hg: '#4a5a6a', hi: 1.9, sun: '#b8c8ff', si: 1.4, dir: [-16, 30, 12], near: 24, far: 78, lamp: 1.5 }, drowned: { sky: '#8fb8b8', hs: '#d0f0ec', hg: '#6a7f78', hi: 1.8, sun: '#e0fff4', si: 1.9, dir: [-20, 28, 14], near: 22, far: 76, lamp: 1.1 },
  primal: { sky: '#c8d8a8', hs: '#f0ffd8', hg: '#8a8458', hi: 2, sun: '#fff0b8', si: 2.8, dir: [18, 32, 16], near: 42, far: 116, lamp: .6 }, scorched: { sky: '#7a3a34', hs: '#e8a890', hg: '#4f343a', hi: 1.8, sun: '#ff9a5a', si: 2.2, dir: [16, 28, -14], near: 26, far: 84, lamp: 1.5 }, starry: { sky: '#1c1a40', hs: '#a8a0f0', hg: '#4a4570', hi: 1.9, sun: '#c0b8ff', si: 1.5, dir: [-18, 30, 14], near: 28, far: 92, lamp: 1.5 },
  elder: { sky: '#7fae9c', hs: '#c8f0dc', hg: '#4a5f4a', hi: 1.8, sun: '#e8ffd0', si: 2, dir: [-16, 32, 14], near: 24, far: 80, lamp: 1.2 }, moor: { sky: '#a89ab8', hs: '#d8ccec', hg: '#6f6660', hi: 1.9, sun: '#ffdcc8', si: 2, dir: [-24, 24, 12], near: 26, far: 86, lamp: 1.1 }, cherry: { sky: '#f3c6d2', hs: '#ffe8f0', hg: '#8f8a5c', hi: 2.1, sun: '#ffe8d0', si: 2.6, dir: [20, 30, 16], near: 42, far: 116, lamp: .7 },
  barrow: { sky: '#0b1020', hs: '#8ea2d6', hg: '#39405a', hi: 1.55, sun: '#a9bcf0', si: .75, dir: [10, 34, 12], near: 22, far: 48, lamp: 1.5 }
};
scene.fog = new THREE.Fog('#000', 30, 90); scene.background = new THREE.Color('#000');
const SKY = new THREE.Mesh(new THREE.SphereGeometry(150, 16, 10), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uT: TIMEU, lo: { value: scene.background }, hi: { value: new THREE.Color('#88aadd') }, cl: { value: 1 } }, vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec3 d; uniform vec3 lo, hi; uniform float uT, cl; float h(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
    void main() { vec3 v = normalize(d); float y = max(0., v.y); vec3 c = mix(lo, hi, smoothstep(.0, .55, y)); vec2 p = v.xz / (y + .16) * 1.5 + uT * .012 + 40.; float k = n(p) * .55 + n(p * 2.1) * .28 + n(p * 4.3) * .17; c = mix(c, mix(lo, vec3(1.), .55), smoothstep(.5, .78, k) * smoothstep(.03, .22, y) * .7 * cl); gl_FragColor = vec4(c, 1.);
#include <colorspace_fragment>
}` })); SKY.scale.setScalar(2.6); SKY.frustumCulled = false; SKY.renderOrder = -5; scene.add(SKY);
const mood = { near: 34, far: 88, lamp: 1, dir: new V3(...MOOD.dusk.dir) };
const moodKey = () => G.area === barrow ? 'barrow' : G.area === hollow ? 'hollow' : G.area === vault ? 'vault' : G.area === deep ? deepAt(P.x) : G.area === homeA ? 'home' : REG[landAt(P.x, P.z)].mood || (G.stage >= 10 ? 'dawn' : 'dusk');
function blendMood(t) {
  const m = MOOD[moodKey()], C = c => new THREE.Color(c);
  scene.background.lerp(C(m.sky), t); scene.fog.color.copy(scene.background); mood.near = lerp(mood.near, m.near, t); mood.far = lerp(mood.far, m.far, t); seeTick(t);
  hemi.color.lerp(C(m.hs), t); hemi.groundColor.lerp(C(m.hg), t); hemi.intensity = lerp(hemi.intensity, m.hi, t);
  sun.color.lerp(C(m.sun), t); sun.intensity = lerp(sun.intensity, m.si, t); mood.dir.lerp(new V3(...m.dir), t); mood.lamp = lerp(mood.lamp, m.lamp, t); SKYU.value.copy(hemi.color).multiplyScalar(Math.min(1, hemi.intensity * .5)); SKY.material.uniforms.hi.value.copy(scene.background).lerp(hemi.color, .25).lerp(C('#4f7fd0'), G.area === over ? .42 : 0); SKY.visible = G.area === over;
}
const lampPool = Array.from({ length: 6 }, () => { const l = new THREE.PointLight('#fff', 0, 13, 1.6); l.src = null; scene.add(l); return l; });
const heroLight = new THREE.PointLight('#ffd9a0', 0, 12, 1.5); scene.add(heroLight);
function updateLamps(dt) {
  const near = G.area.lamps.map(s => [Math.hypot(s[0] - P.x, s[2] - P.z), s]).filter(a => a[0] < 34).sort((a, b) => a[0] - b[0]).slice(0, 6).map(a => a[1]);
  for (const l of lampPool) {
    if (l.src && !near.includes(l.src)) { l.intensity -= dt * 60; if (l.intensity <= 0) { l.intensity = 0; l.src = null; } }
    if (!l.src) { const s = near.find(n => !lampPool.some(q => q.src === n)); if (s) { l.src = s; l.position.set(s[0], (G.area === over ? groundY(s[0], s[2]) : 0) + s[1], s[2]); l.color.set(s[3]); } }
    if (l.src && near.includes(l.src)) l.intensity = lerp(l.intensity, l.src[4] * mood.lamp * (1 + Math.sin(G.time * 9 + l.src[0]) * .07), dt * 3);
  }
  heroLight.intensity = lerp(heroLight.intensity, G.area !== over ? 16 : 0, dt * 2); heroLight.position.set(P.x, P.y + 3, P.z);
}

// ---------- entities ----------
let active = [], actT = 0; // only things near the hero are updated
const ents = { get here() { return active; } };
function refresh(dt) {
  actT -= dt; if (actT > 0) return; actT = .35; const A = G.area, S = seeThings(); let next = A.ents.concat(NET.ents(A), loot.filter(l => l.area === A)).filter(e => Math.abs(e.x - P.x) < S && Math.abs(e.z - P.z) < S); { const l = next.filter(e => e.type === 'mob' && !e.m); if (l.length > 2 && !G.fresh && active.length) { l.sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z)); const later = new Set(l.slice(2)); next = next.filter(e => !later.has(e)); actT = .05; } G.fresh = 0; } const set = new Set(next);
  for (const e of active) if (!set.has(e)) { if (e.m) { e.m.root.visible = false; if (e.type === 'peer') { if (e.mm) e.mm.root.visible = false; if (e.pt?.m) e.pt.m.root.visible = false; } if (e.type === 'mob') e.m.root.removeFromParent(); } if (e.obj && e.type === 'node') e.obj.visible = false; if (e.bar) { e.bar.remove(); e.bar = null; } if (e.type === 'mob' && e.state === 'fight') { e.state = 'back'; e.path = []; } }
  for (const e of next) if (e.type === 'mob') { wake(e); if (e.state === 'fight' && !inPlay(e)) { e.state = 'back'; e.path = []; } } else if (e.m) e.m.root.visible = true; active = next; cullChunks(P.x, P.z, G.started ? scene.fog.far + 8 : 100);
}
const inPlay = e => Math.abs(e.x - P.x) < 58 && Math.abs(e.z - P.z) < 58; // near enough for a monster to think and move; further off it is only seen
const add = e => { e.area.ents.push(e); e.y = e.area.y(e.x, e.z); if (e.m) { e.m.root.visible = false; e.m.root.position.set(e.x, e.y, e.z); } return e; }; // hidden until you come near, and never left in the middle of the map
function addNode(key, area, x, z, o = {}) { const n = NODES[key]; return add({ ...n, type: 'node', nt: n.type, kind: key, area, x, z, left: n.hits, ...o }); }
let mobN = 0; const mobById = new Map();
function addMob(kind, area, x, z, o = {}) {
  const d = MOBS[kind]; [x, z] = area.nearestFree(x, z) || [x, z]; x = Math.floor(x) + .5; z = Math.floor(z) + .5;
  const e = add({ type: 'mob', kind, d, name: d.name, area, x, z, hx: x, hz: z, r: d.r, h: d.h, hp: d.hp, max: d.hp, m: null, mid: o.minion ? 90000 + mobN++ : mobN++, rot: Math.random() * 6, path: [], state: 'idle', wait: rr(0, 6), atk: 0, act: -1, dead: 0, move: 0, slamT: 4, ...o }); mobById.set(e.mid, e); if (e.minion) wake(e); return e;
}
function wake(e) { if (!e.m) e.m = e.d.make(); if (!e.m.root.parent) e.area.root.add(e.m.root); }
function addNpc(id, name, look, item, rot) { const [x, z] = PEOPLE[id].at || AT[id], m = humanoid(look); over.root.add(m.root); if (item) hold(m, 'grip', item); over.block(x, z, .3); return add({ type: 'npc', id, name, verb: 'Talk to', area: over, x, z, r: .55, h: 1.9, reach: 2.2, m, rot, look }); }
const addThing = (name, verb, area, x, z, r, h, use, o = {}) => add({ type: 'thing', name, verb, area, x, z, r, h, use, reach: r + 1.3, ...o });

// ---------- the hero ----------
const heroLook = { skin: '#e3b08c', hair: '#5a3320', top: '#3f6f78', sleeve: '#e8dcc2', pants: '#5c4a3c', boots: '#4a3022', belt: '#7a4a2c', cape: '#b8473a', scarf: '#b8473a' };
function makeHero() { const old = P.m; scene.remove(old.root); P.m = humanoid(meLook(G.me)); P.m.phase = old.phase; scene.add(P.m.root); dressHero(); if (P.ride) P.sat = true; }
function sail(n, x, z, c = 250) { if (G.coins < c) return say(`Come back with ${c} coins and we will talk.`, bye()); G.coins -= c; sfx('coin'); show(null); fade(() => { travel(over, ...over.nearestFree(x, z)); banner(n, 'You step off the boat'); save(); }, `Sailing to ${n}`); return null; }
let SHOT = null; // while an arrow or a spell lands: the weapon, arrow and spell it was sent off with, so changing gear in the meantime changes nothing
const P = { type: 'hero', x: 0, z: 27, y: 0, r: .45, h: 1.9, rot: Math.PI, path: [], move: 0, m: humanoid(heroLook), goal: null, job: null, steps: null, cool: 0, make: null, dead: 0, hurtT: 99, repath: 0 };
scene.add(P.m.root);
const lvlOf = x => { let a = 1, b = MAXL; while (a < b) { const m = (a + b + 1) >> 1; XPT[m] <= x ? a = m : b = m - 1; } return a; };
const skillLvl = k => { const x = G.skills[k], l = lvlOf(x); return { l, x: x - XPT[l], need: l >= MAXL ? 1 : XPT[l + 1] - XPT[l] }; }, L = k => lvlOf(G.skills[k]);
const combatLvl = () => Math.max(1, Math.floor((L('hp') + L('def')) / 4 + Math.max((L('atk') + L('str')) / 4, L('arch') / 2, L('magic') / 2) + L('devo') / 12)), totalLvl = () => SK.reduce((n, k) => n + L(k), 0);
const bonus = k => Object.values(G.gear).reduce((s, g) => s + (g?.bonus[k] || 0), 0), buffed = k => (G.buff[k] || 0) > 0, praying = id => G.pray.includes(id);
const ammo = () => SHOT ? SHOT.a : ['dawnarrow', 'voidarrow', 'cometarrow', 'obsidianarrow', 'stararrow', 'cobaltarrow', 'steelarrow', 'arrow'].find(k => count(k)), spell = () => { if (SHOT?.sp) return SHOT.sp; const s = SPELLS[G.spell]; return s && L('magic') >= s.lvl && (!s.q || won(s.q)) && hasRunes(s.runes) ? s : SPELLS[0]; };
const hasFx = k => Object.values(G.gear).some(g => g?.q && UNIQ[g.q].fx === k), NORM = { melee: .95, arch: 1.1, magic: 1.3 };
function stats() {
  const w = SHOT ? SHOT.w : G.gear.weapon, K = w ? KIND[w.kind] : null, style = K ? K.style : 'melee', worn = Object.values(G.gear).filter(Boolean), b = worn.reduce((n, g) => n + (g.boost?.[0] === style ? g.boost[1] : 0), 0), spd = K ? K.spd : 1, fs = styleFx(style); let skill, acc;
  if (style === 'melee') { skill = .5 * (L('str') - 1 + (fs.str || 0)); acc = L('atk'); } else if (style === 'arch') { skill = (ITEMS[ammo()]?.dmg || 0) + .55 * (L('arch') - 1); acc = L('arch'); } else { skill = spell().dmg + .55 * (L('magic') - 1); acc = L('magic'); }
  const tk = K ? K.ticks : 4, d = (w?.dmg || 2) + skill * (K ? spd / NORM[style] : 1); // your skill counts the same with a fast weapon as with a slow one
  const dmg = d * tk * .6 / spd * (style === 'arch' ? .9 : 1) * (1 + (bonus('power') + b) / 100) * (buffed('titan') ? 1.38 : buffed('fury') ? 1.3 : buffed('might') ? 1.2 : 1) * (style === 'arch' && buffed('eagle') || style === 'magic' && buffed('sage') ? 1.18 : 1) * (praying('lamp') ? 1.32 : praying('power3') ? 1.26 : praying('dawn') ? 1.22 : praying('power2') ? 1.15 : praying({ melee: 'str1', arch: 'eye1', magic: 'mind1' }[style]) ? (style === 'melee' ? 1.08 : 1.1) : 1), arm_ = worn.reduce((n, g) => n + (g.def || 0), 0), other = bonus('armour') + (fs.def || 0) * 2, defs = {}; for (const h of ['melee', 'arch', 'magic']) defs[h] = Math.round(worn.reduce((n, g) => n + (g.def || 0) * MATCH[clothOf(g)][h], 0) + other + (h === 'magic' ? L('def') * .2 + L('magic') * .4 : L('def') * .6));
  return { style, ticks: tk - (fs.fast || 0), max: 9 + L('hp') + Math.round(bonus('hp') / HPU), dmg, maxHit: Math.max(1, Math.round(dmg / HPU)), acc: acc + (fs.acc || 0) + (praying('aim') ? 10 : 0), accB: gearAcc(w), defs, def: worn.reduce((n, g) => n + (g.def || 0), 0) + other + Math.round(L('def') * .6), crit: (K?.crit || 0) + bonus('crit') + (praying('aim') ? 6 : 0) + (buffed('fox') ? 12 : 0), leech: bonus('leech'), spd, range: K?.range ? Math.min(10, K.range + (fs.far || 0)) : 0, arm: 1.35 + (K?.long || 0) };
}
// the best tool you carry for a job: from your bag, or an axe you hold or carry
const AXESP = { rusty: .9, iron: 1, steel: 1.2, barrow: 1.35, cobalt: 1.42, star: 1.5, crystal: 1.8, comet: 1.95, void: 2.2, dawn: 2.5 }, ACTSKILL = { chop: 'wood', mine: 'mine', fish: 'fish', dig: 'dig' };
function toolFor(act) { let best = null; const l = L(ACTSKILL[act]), see = o => { if (!best || o.sp > best.sp) best = o; }; for (const s of G.bag) { const t = s.id && TOOLS[s.id]; if (t?.act === act && t.lvl <= l) see(t); if (act === 'chop' && s.gear?.kind === 'axe') see({ k: 'axe', t: s.gear.tier, sp: AXESP[s.gear.tier] }); } const w = G.gear.weapon; if (act === 'chop' && w?.kind === 'axe') see({ k: 'axe', t: w.tier, sp: AXESP[w.tier] }); return best; }
function noTool(act) { const low = G.bag.some(s => TOOLS[s.id]?.act === act); log(low ? 'Your skill is too low for the tool you carry.' : `You need ${TOOLFOR[act]} in your bag${act === 'chop' ? ', or an axe,' : ''} to do that. ${{ chop: 'Bram and Odo sell them.', mine: 'Bram sells them.', fish: 'Odo sells them.', dig: 'Bram and Gretta sell them.' }[act]}`, '#ffb08f'); }
function handsFree() { if (P.tool !== 'none') { dressHero(); hold(P.m, 'grip', null); hold(P.m, 'off', null); P.tool = 'none'; } }
function dressHero(tool, tier = 'iron') {
  const w = G.gear.weapon; hold(P.m, 'grip', tool ? GEAR[tool](tier) : w ? GEAR[w.kind](lookOf(w)) : null); const a = G.gear.armour;
  hold(P.m, 'off', G.gear.shield && !tool ? GEAR.shield(lookOf(G.gear.shield)) : null); wearBody(P.m, a && { kind: a.kind, tier: lookOf(a) }); wearHelm(P.m, lookOf(G.gear.helm)); wearLegs(P.m, G.gear.legs); wearBoots(P.m, G.gear.boots); P.tool = tool || null; const f = lookOf(G.gear.helm) + '/' + (a ? a.kind + lookOf(a) : ''); if (G.started && f !== P.faceSig) { P.faceSig = f; setTimeout(faceShot, 50); }
}

// ---------- bag ----------
const count = id => G.bag.reduce((n, s) => n + (s.id === id ? s.n : 0), 0);
const room = id => { const m = ITEMS[id].stack; return herbRoom(id) + G.bag.reduce((n, s) => n + (s.id === id ? Math.max(0, m - s.n) : 0), 0) + Math.max(0, (ITEMS[id].quest ? BAG + 2 : BAG) - G.bag.length) * m; };
function gain(what, n = 1, quiet) {
  if (typeof what === 'object') { if (G.bag.length >= BAG) { dropLoot(P.x + rr(-1, 1), P.z + 1, { gear: what }); log('Your bag is full, so it fell on the ground.', '#ffb08f'); return false; } G.bag.push({ gear: what }); if (!quiet) log(`You got: ${what.name}`, RARITY[what.rarity].c); }
  else if (pouchCatch(what, n)) { if (!quiet) log(`You got: ${ITEMS[what].name}${n > 1 ? ' x' + n : ''}, in your pouch`); }
  else { const fit = Math.min(n, room(what)), m = ITEMS[what].stack; let left = fit - herbCatch(what, fit); for (const s of G.bag) if (s.id === what && left && s.n < m) { const k = Math.min(left, m - s.n); s.n += k; left -= k; } while (left > 0) { const k = Math.min(left, m); G.bag.push({ id: what, n: k }); left -= k; }
    if (fit && !quiet) log(`You got: ${ITEMS[what].name}${fit > 1 ? ' x' + fit : ''}`); if (fit < n) { dropLoot(P.x + rr(-1, 1), P.z + 1, { id: what, n: n - fit }); log('Your bag is full, so some fell on the ground.', '#ffb08f'); } }
  if (!quiet) sfx('pickup'); changed(); return true;
}
function take(id, n) { if (count(id) < n) return false; for (let i = G.bag.length - 1; i >= 0 && n; i--) { const s = G.bag[i]; if (s.id !== id) continue; const k = Math.min(n, s.n); s.n -= k; n -= k; if (!s.n) G.bag.splice(i, 1); } changed(); return true; }
function useSlot(i) {
  const s = G.bag[i]; if (!s) return; if (aimSpell && aimBag(i)) return;
  if (s.gear) { const g = s.gear, [k, l] = gearReq(g), old = G.gear[g.slot]; if (L(k) < l) return log(`You need ${SKILLS[k].n} level ${l} to use that.`, '#ffb08f'); G.gear[g.slot] = g; if (old) G.bag[i] = { gear: old }; else G.bag.splice(i, 1); G.hp = Math.min(G.hp, stats().max); dressHero(); sfx('equip'); changed(); return; }
  const t = ITEMS[s.id]; if (t.heal) return drink(s.id, s); if (t.buff) { caAte(); sipFrom(s); G.buff[t.buff] = t.sec || 180; if (t.also) G.buff[t.also] = t.sec; sfx('drink'); P.m.sipT = .8; burst(P.x, P.y + 1, P.z, '#ffe08a', 14, 2); return log(`${ITEMS[t.of || s.id].name}: ${t.desc.split('. ')[0]}.`); }
  if (t.sip) { if (G.cd.potion > 0) return log('Wait a moment before the next one.'); caAte(); sipFrom(s); G.cd.potion = 1.8; sfx('drink'); P.m.sipT = .8; if (t.sip === 'energy') G.energy = 100; else G.faith = Math.min(faithMax(), G.faith + (t.much || 25)); return log(t.sip === 'energy' ? 'Your legs feel fresh again.' : 'You feel your prayers grow stronger.'); }
  if (s.id === 'horn') return useHorn(); if (s.id === 'waystone') return useStone();
  if (t.bury) { if (P.job) return; handsFree(); P.job = { act: 'bury', t: 0, dur: 2 * TICK - .05, loops: 2, at: 2, fn() { } }; take(s.id, 1); sfx('dig'); const hx_ = holyX(); addSkill('devo', t.bury * hx_); if (hx_ > 1) { floater(P, hx_ + '× xp', 'heal'); if (!P.holy) { P.holy = 1; log(`Bones are worth ${hx_} times the xp here.`, '#ffe9b0'); } } tally('bury'); logRoll('devo', 160); burst(P.x, P.y + .2, P.z, '#8a6a4a', 8, 2); G.faith = Math.min(faithMax(), G.faith + 1); return; }
  if (t.trap) return layTrap(t.trap); if (t.opens) return openPanel === t.opens ? null : show(t.opens); if (s.id === 'warrentoken') return useToken(); if (t.box) return openBox(s.id); if (t.crack) return openFind(s.id); if (t.pouch) return openPanel === 'pouch' ? null : show('pouch'); if (t.fire) return lightFire(s.id); if (s.id === 'map') return readMap(); if (SEEDS[s.id]) return log(SEEDS[s.id].herb ? 'Click a herb bed to plant this. There is one in the herb field southwest of Wickmere.' : 'Click a farm plot to plant seeds.'); log(t.desc);
}
function unequip(slot) { const g = G.gear[slot]; if (!g) return; if (G.bag.length >= BAG) return log('Your bag is full.', '#ffb08f'); delete G.gear[slot]; G.bag.push({ gear: g }); G.hp = Math.min(G.hp, stats().max); dressHero(); sfx('equip'); changed(); }
function drink(id, s = G.bag.find(b => b.id === id)) {
  if (G.cd.potion > 0) return log('Wait a moment before the next one.'); const t = ITEMS[id]; if (G.hp >= overCap(t) && !(t.pep && G.energy < 95)) return log(t.over && G.hp > stats().max ? 'You could not eat another bite.' : 'You are already at full health.');
  if (!s || !sipFrom(s)) return; caAte(); heal(Math.round(t.heal * (perk('hp', 40) ? 1.1 : 1)), overCap(t)); if (t.fx) { G.buff[t.fx[0]] = Math.max(G.buff[t.fx[0]] || 0, t.fx[1]); log(`${t.name}: ${BUFFS[t.fx[0]][0]} for ${t.fx[1]} seconds.`, '#ffe08a'); } if (t.pep) G.energy = Math.min(100, G.energy + t.pep); if (t.bless) G.faith = Math.min(faithMax(), G.faith + t.bless); G.cd.potion = 1.8; P.cool = Math.max(P.cool, 3); sfx('drink'); P.m.sipT = .8; burst(P.x, P.y + 1, P.z, '#ff8f8f', 12, 2);
}
const HEALS = Object.keys(ITEMS).filter(k => ITEMS[k].heal).sort((a, b) => ITEMS[a].heal - ITEMS[b].heal), foodCount = () => HEALS.reduce((n, k) => n + count(k), 0);
const quickPotion = () => { const id = HEALS.filter(count); if (!id.length) return log('You have nothing to drink or eat. Cook some food, or buy potions from Odo.'); const miss = stats().max - G.hp; if (miss <= 0 && G.energy >= 95) return log('You are already at full health.'); drink(id.find(k => ITEMS[k].heal >= miss * .8) || id.find(k => ITEMS[k].heal === ITEMS[id[id.length - 1]].heal)); };
function heal(v, m = stats().max) { v = Math.max(v, 0); const d = Math.min(v, m - G.hp); if (d >= 1) floater(P, '+' + Math.round(d), 'heal'); if (d > 0) G.hp += d; }

// ---------- experience and story ----------
function addSkill(k, v) {
  v = Math.round(v * (guildXp(k) + homeBoost(k))); const a = L(k), max = stats().max; G.skills[k] += v; const b = L(k); if (v > 0) xpNow[k] = (xpNow[k] || 0) + v; G.last = k;
  if (b > a) { if (k === 'hp') G.hp += stats().max - max; const u = unlocks(k).filter(x => x[0] > a && x[0] <= b).map(x => x[1]); sfx('level'); burst(P.x, P.y + 1, P.z, '#ffe08a', 30, 5); banner(`${SKILLS[k].n} level ${b}`, u.length ? 'New: ' + u.slice(0, 2).join(', ') : ''); log(`${SKILLS[k].n} is now level ${b}.`, '#ffe08a'); }
  changed();
}
function addXp(v) { ['atk', 'str', 'def', 'hp'].forEach(k => addSkill(k, v * 6)); } // story rewards train all four fighting skills
function reward(xp, coins) { if (coins) { G.coins += coins; log(`You got: ${coins} coins`, '#ffe08a'); } addXp(xp); sfx('quest'); }
function advance(stage, xp, coins) { const nt = STORY[stage].t !== STORY[G.stage].t; G.stage = stage; reward(xp, coins); if (nt && stage !== 11 && stage < LASTSTAGE) banner(STORY[stage].t, 'New chapter'); changed(); save(); }
const goalAt = () => tutAt() || aimSpot();
const aimSpot = () => G.area === over && G.track !== null && G.wps[G.track] ? [G.wps[G.track].x, G.wps[G.track].z] : G.area === over && G.treasure ? [G.treasure.x, G.treasure.z] : storyLoot() || (G.focus && G.focus !== 'main' && G.side[G.focus] === 1 ? questSpot(G.focus) : G.focus === 'none' ? null : STORY[G.stage].at());
const storyLoot = () => { const l = loot.find(o => o.area === G.area && o.id && ITEMS[o.id].quest); return l && [l.x, l.z]; };
const onWay = () => G.area === over && G.track !== null && !!G.wps[G.track];

// ---------- effects ----------
const BITS = 260, bits = [], bitMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.09), new THREE.MeshBasicMaterial(), BITS); bitMesh.frustumCulled = false; scene.add(bitMesh);
for (let i = 0; i < BITS; i++) { bits.push({ t: 0 }); bitMesh.setColorAt(i, new THREE.Color('#fff')); }
let bitN = 0; const _o = new THREE.Object3D(), _c = new THREE.Color();
function burst(x, y, z, color, n = 10, power = 3) { for (let i = 0; i < n; i++) { const b = bits[bitN]; Object.assign(b, { x, y, z, vx: rr(-1, 1) * power, vy: rr(.3, 1.2) * power, vz: rr(-1, 1) * power, t: rr(.4, .9), s: rr(.6, 1.5) }); bitMesh.setColorAt(bitN, _c.set(color)); bitN = (bitN + 1) % BITS; } bitMesh.instanceColor.needsUpdate = true; }
function updateBits(dt) { bits.forEach((b, i) => { if (b.t > 0) { b.t -= dt; b.vy -= 9 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; } _o.position.set(b.x || 0, b.y || -50, b.z || 0); _o.rotation.set(b.t * 9, b.t * 7, 0); _o.scale.setScalar(b.t > 0 ? b.s * Math.min(1, b.t * 3) : 0); _o.updateMatrix(); bitMesh.setMatrixAt(i, _o.matrix); }); bitMesh.instanceMatrix.needsUpdate = true; }
const flat = (r0, r1, c, o = .9, top = true) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 40), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, depthTest: !top })); m.rotation.x = -Math.PI / 2; m.renderOrder = 5; m.visible = false; scene.add(m); return m; };
const targetRing = flat(.84, 1, '#ff5a48', .95, false), clickRing = flat(.8, 1, '#ffe08a', .95, false), hoverRing = flat(.9, 1, '#ffffff', .55, false);
const marker = mesh([gem(.24, '#ffd45a', 0, 0, 0, 0, 0, 0, 1, 1.5, 1)], true); scene.add(marker);
const beacon = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, 46, 12, 1, true), new THREE.MeshBasicMaterial({ color: '#7fe8ff', transparent: true, opacity: .3, depthWrite: false, side: THREE.DoubleSide, fog: false })); beacon.geometry.translate(0, 23, 0); beacon.visible = false; scene.add(beacon);
const _gt = {}, guardIcon = () => G.pray.find(id => PRAY[id]?.grp === 'guard'); // the symbol that floats above someone using a protection prayer
function guardTex(id) { if (_gt[id]) return _gt[id]; const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d'), p = PRAY[id]; x.fillStyle = '#24172dcc'; x.beginPath(); x.arc(48, 48, 44, 0, 7); x.fill(); x.strokeStyle = p.c; x.lineWidth = 5; x.stroke(); x.scale(1.55, 1.55); x.translate(11, 11); x.fillStyle = p.c; x.strokeStyle = p.c; x.lineWidth = 3.4; x.lineCap = x.lineJoin = 'round'; for (const [d, f] of PICONS[p.icon]) { const q = new Path2D(d); f ? x.fill(q) : x.stroke(q); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return _gt[id] = t; }
const iconSprite = () => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: null, transparent: true, depthWrite: false, fog: false })); m.scale.setScalar(.72); m.visible = false; return m; }, overhead = iconSprite(); scene.add(overhead);
const PICONS = { shield: [['M20 4 34 9v11c0 9-7 14-14 17C13 34 6 29 6 20V9z', 1]], fist: [['M8 32 26 14l-4-5 9-3 5 5-3 9-5-4L12 36z', 1]], arrow: [['M7 33 31 9M31 9h-9M31 9v9M7 33l1-7M7 33l7-1', 0]], spark: [['M20 4l4 12 12 4-12 4-4 12-4-12-12-4 12-4z', 1]], guardm: [['M29 5 34 10 18 26l-5-5zM10 20l10 10-3 3-3-3-6 6-4-4 6-6-3-3z', 1]], guarda: [['M8 32 30 10M30 10H20M30 10v10M12 8c10 3 17 10 20 20', 0]], guards: [['M20 5l4 11 11 4-11 4-4 11-4-11-11-4 11-4z', 1]], eye: [['M4 20c8-12 24-12 32 0-8 12-24 12-32 0z', 0], ['M20 14a6 6 0 1 0 .1 0z', 1]], heart: [['M20 34C4 23 6 9 14 9c4 0 6 4 6 4s2-4 6-4c8 0 10 14-6 25z', 1]], star: [['M20 4l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z', 1]], wing: [['M6 30C10 12 22 8 35 8 32 13 30 15 26 16c3 0 4 0 6 1-3 4-6 5-10 5 2 1 3 1 4 2-6 5-13 5-20 6z', 1]], sun: [['M20 12a8 8 0 1 0 .1 0z', 1], ['M20 3v4M20 33v4M3 20h4M33 20h4M8 8l3 3M29 29l3 3M32 8l-3 3M8 32l3-3', 0]] };
const slams = [];
function slam(x, z, r, delay, dmg, from) { const a = flat(r - .14, r, '#ff4a3a'), b = flat(0, r, '#ff4a3a', .32); a.position.set(x, G.area.y(x, z) + .12, z); b.position.copy(a.position); a.visible = b.visible = true; slams.push({ x, z, r, t: 0, delay, dmg, a, b, from }); }
function updateSlams(dt) {
  for (let i = slams.length - 1; i >= 0; i--) { const s = slams[i]; s.t += dt; s.b.scale.setScalar(clamp(s.t / s.delay, .01, 1)); if (s.t < s.delay && !s.from.dead) continue;
    scene.remove(s.a, s.b); slams.splice(i, 1); if (s.from.dead) continue; burst(s.x, s.a.position.y, s.z, '#cbb89a', 26, 5); sfx('slam'); cam.shake = .5; if (Math.hypot(P.x - s.x, P.z - s.z) < s.r) hurtHero(s.dmg, s.from, null, true); }
}
const loot = [];
// Things on the ground: they lie where they fall, matching items join into one stack, and you pick them up yourself.
const FLAT = ['tool', 'fish', 'feather', 'arrow', 'scroll', 'bones', 'key', 'wheat', 'flower', 'ring', 'amulet', 'root'];
const lootName = l => l.coins ? `${l.coins.toLocaleString()} coins` : l.gear ? l.gear.name : ITEMS[l.id].name + (l.n > 1 ? ` x${l.n.toLocaleString()}` : ''), lootColor = l => l.coins ? '#ffe08a' : l.gear ? RARITY[l.gear.rarity].c : ITEMS[l.id].quest ? '#ffd45a' : '#f6ecd9';
function dropLoot(x, z, l) {
  const A = G.area; [x, z] = A.nearestFree(x, z, P.x, P.z) || [P.x, P.z]; if (l.id && !(l.n > 0)) l = { ...l, n: 1 };
  if (!l.gear) { const s = loot.find(o => !o.gone && o.area === A && (l.coins ? o.coins : o.id === l.id) && Math.hypot(o.x - x, o.z - z) < 3.5); if (s) { l.coins ? s.coins += l.coins : s.n += l.n; s.t = Math.min(s.t, .5); s.warned = 0; s.name = lootName(s); actT = 0; return s; } }
  const lie = itemModel(l), m = group(lie); if (l.gear ? !['ring', 'amulet', 'helm'].includes(l.gear.kind) : l.id && FLAT.includes(ITEMS[l.id].shape[0])) lie.rotation.x = -HP2; if (l.gear?.kind === 'ring' || l.gear?.kind === 'amulet') lie.rotation.x = -HP2;
  m.scale.setScalar(l.gear ? .8 : .72); m.updateMatrixWorld(true); lie.position.y = -new THREE.Box3().setFromObject(m).min.y / m.scale.y + .02; m.rotation.y = rr(0, 6.3); A.root.add(m);
  const e = { ...l, type: 'loot', verb: 'Take', x, z, y: A.y(x, z), r: .55, h: .4, reach: 1.25, m: null, model: m, t: 0, area: A }; e.name = lootName(e); m.position.set(x, e.y + 1.1, z); loot.push(e); actT = 0; if (l.gear?.rarity > 1) sfx('rare'); if (l.gear?.q) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.16, .3, 14, 10, 1, true), new THREE.MeshBasicMaterial({ color: UNIQ[l.gear.q].c, transparent: true, opacity: .45, side: THREE.DoubleSide, depthWrite: false })); b.position.y = 7; m.add(b); } return e;
}
function itemModel(l) { return l.coins ? mesh(SHAPE.coins()) : l.gear ? gearModel(l.gear) : modelOf(l.id); }
function modelOf(id) { const i = ITEMS[id], [s, ...a] = i.shape; if (TOOLS[id]) return GEAR[TOOLS[id].k](TOOLS[id].t); return mesh(SHAPE[s](...a), !!i.glow); }
function removeLoot(l) { l.gone = 1; l.dead = 1; l.area.root.remove(l.model); l.model.traverse(o => o.geometry?.dispose()); loot.splice(loot.indexOf(l), 1); active = active.filter(o => o !== l); if (l.tag) { l.tag.remove(); l.tag = null; } }
function updateLoot(dt) { for (let i = loot.length - 1; i >= 0; i--) { const l = loot[i]; l.t += dt; if (l.t < .5) { const f = clamp(l.t / .3, 0, 1); l.model.position.y = l.y + 1.1 * (1 - f * f); } else l.model.position.y = l.y; if (l.id && ITEMS[l.id].quest) continue; const left = lootLeft(l); l.model.visible = left > 15 || Math.sin(left * 9) > -.45; if (left < 60 && !l.warned && l.area === G.area) { l.warned = 1; if (l.gear?.rarity > 1 || l.gear?.q || l.coins > 50000) log(`${l.name} will disappear from the ground in a minute!`, '#ffb08f'); } if (left <= 0) removeLoot(l); } }
// Things on the ground last 4 minutes. Rare gear and big piles of coins last 5, and quest items never disappear
const lootLeft = l => (l.gear?.rarity > 1 || l.gear?.q || l.coins > 50000 ? 300 : 240) - l.t;
function takeLoot(l) { // pick up one stack, or as much of it as fits
  if (l.gone) return false; P.m.grabT = .5; if (l.coins) { G.coins += l.coins; log(`You got: ${l.coins} coins`, '#ffe08a'); sfx('coin'); changed(); }
  else if (l.gear) { if (G.bag.length >= BAG) { log('Your bag is full. Use a bank to store things.', '#ffb08f'); return false; } gain(l.gear); }
  else { const n = Math.min(l.n, room(l.id)); if (!n) { log('Your bag is full. Use a bank to store things.', '#ffb08f'); return false; } gain(l.id, n); if (n < l.n) { l.n -= n; l.name = lootName(l); log('Your bag is full, so the rest stays on the ground.', '#ffb08f'); return false; } }
  G.took = (G.took || 0) + 1; removeLoot(l); return true;
}
const nearLoot = r => loot.filter(l => l.area === G.area && !l.gone).map(l => [Math.hypot(l.x - P.x, l.z - P.z), l]).filter(a => a[0] < r).sort((a, b) => a[0] - b[0])[0]?.[1];
function takeAll() { if (G.paused || P.dead || P.vault || !G.started) return; const l = nearLoot(12); if (!l) return log('There is nothing on the ground nearby.'); aimAt(l, 'all'); }

// ---------- moving ----------
const face = (e, x, z, dt, s = 12) => { let d = Math.atan2(x - e.x, z - e.z) - e.rot; d = Math.atan2(Math.sin(d), Math.cos(d)); e.rot += d * Math.min(1, dt * s); };
function walk(e, speed, dt) {
  const p = e.path[0]; if (!p) return false; const dx = p[0] - e.x, dz = p[1] - e.z, d = Math.hypot(dx, dz), st = speed * dt;
  if (d <= st) { [e.x, e.z] = p; e.path.shift(); } else { e.x += dx / d * st; e.z += dz / d * st; }
  if (d > .05) face(e, p[0], p[1], dt); return true;
}
// ---------- fighting ----------
const shots = [];
function shoot(from, e, color, big, fn, rot = P.rot, dur = 0) { // dur: seconds until it lands, otherwise it flies at one speed
  const m = color ? mesh([gem(big ? .3 : .2, color), gem(big ? .16 : .1, '#fff')], true) : mesh([cyl(.02, .02, .9, 4, '#a8763f', 0, 0, 0, HP2), cone(.05, .16, 4, '#d3dbe2', 0, 0, .5, HP2), box(.12, .02, .2, '#f1e6cd', 0, 0, -.4)]); m.position.set(from.x + Math.sin(rot) * .5, from.y + Math.max(1, (from.h || 1.9) * .68), from.z + Math.cos(rot) * .5); scene.add(m); shots.push({ m, e, fn, color, t: 0, dur }); }
function updateShots(dt) { for (let i = shots.length - 1; i >= 0; i--) { const s = shots[i], q = s.m.position, dx = s.e.x - q.x, dy = s.e.y + s.e.h * .55 - q.y, dz = s.e.z - q.z, d = Math.hypot(dx, dy, dz), st = s.dur ? d * dt / Math.max(dt, s.dur - s.t) : 24 * dt; s.t += dt; if ((s.dur ? s.t >= s.dur : d < st + .2 || s.t > 2) || (s.e.area && s.e.area !== G.area)) { scene.remove(s.m); s.m.traverse(o => o.geometry?.dispose()); shots.splice(i, 1); if (!s.e.dead && (!s.e.area || s.e.area === G.area)) s.fn(); continue; } q.x += dx / d * st; q.y += dy / d * st; q.z += dz / d * st; s.m.lookAt(s.e.x, s.e.y + s.e.h * .55, s.e.z); if (s.color && Math.random() < .5) burst(q.x, q.y, q.z, s.color, 1, .5); } }
function hitMob(e, mult = 1, extra, sharp = 1) { // extra: a second strike or a spark from a mega rare, which cannot set off another
  if (e.dead || slayLocked(e)) return; caHit(e); const s = stats(), sb = slayBoost(e); mult *= sb; if (!extra && hasFx('starfall') && Math.random() < 1 / 7) { mult *= 2.5; burst(e.x, e.y + 4, e.z, '#c8f4ff', 40, 9); burst(e.x, e.y + 1, e.z, '#ffffff', 24, 6); sfx('zap'); } const rest = G.time - Math.max(e.seen ?? -99, e.swung ?? -99) > PJ; e.seen = G.time; if (rest || e.state !== 'fight') e.cool = Math.max(e.cool || 0, Math.ceil((e.d.ticks || 4) / 2 + 1)); if (e.state !== 'fight') { e.state = 'fight'; foeSwing(e); if (inMulti(e.x, e.z)) ents.here.forEach(o => { if (o.type === 'mob' && o !== e && o.kind === e.kind && !o.dead && !o.d.passive && !o.d.waits && Math.hypot(o.x - e.x, o.z - e.z) < 5) o.state = 'fight'; }); }
  if (e.d.still ? Math.random() > .9 : Math.random() > hitOdds(e, s, sharp)) { floater(e, 0, 'block'); sfx('swing'); return 0; }
  const crit = Math.random() * 100 < s.crit, hurtBy = myHurt(), v0 = strikeFoe(e, s.dmg / HPU * mult, hurtBy); if (v0 < 0) return 0; const top = Math.max(1, Math.round(v0)), v = slayCap(e, crit ? top : 1 + Math.floor(Math.random() * top)), real = Math.min(v, e.hp), fits = foeMult(e.kind, hurtBy);
  NET.hit(e, real); e.hp -= v; e.flash = .14; floater(e, v, v >= top && top > 2 ? 'crit' : 'hit'); burst(e.x, e.y + e.h * .6, e.z, e.kind === 'skeleton' || e.kind === 'king' ? '#e8e0c8' : e.kind === 'wight' ? '#8fe8ff' : e.kind === 'golem' ? '#d3ab6d' : e.kind === 'treant' ? '#6fae52' : '#e2584a', crit ? 14 : 7, 3); sfx(crit ? 'crit' : 'hit');
  const back = G.lch = (G.lch || 0) + s.leech * 2 / HPU + real * HITK * ((hasFx('drain') ? .08 : 0) + (buffed('blood') ? .1 : 0)); if (back >= 1) { heal(Math.floor(back)); G.lch = back % 1; } if (crit && !calm) cam.shake = Math.max(cam.shake, .18);
  train(real * (e.d.still ? .35 : 1), e.d.lvl);
  if (e.hp <= 0) killMob(e); if (extra) return real;
  if (hasFx('chain') && inMulti(P.x, P.z)) ents.here.filter(o => o !== e && o.type === 'mob' && !o.dead && !o.d.passive && Math.hypot(o.x - e.x, o.z - e.z) < 5).slice(0, 3).forEach(o => { burst(o.x, o.y + 1, o.z, UNIQ[G.gear.weapon.q].c, 8, 3); hitMob(o, mult * .5, true); });
  if (!e.dead && hasFx('twin') && Math.random() < .25) hitMob(e, mult * .7, true); return real;
}
function dropRare(e) { // the big one: every boss with a mega rare has its own
  const id = RAREOF[e.kind]; if (!id || e.minion) return; if (Math.random() >= rareChance(e.kind)) { G.dry[e.kind] = (G.dry[e.kind] || 0) + 1; return; }
  G.dry[e.kind] = 0; G.rares[id] = (G.rares[id] || 0) + 1; logAdd('u_' + id); const g = makeUnique(id); dropLoot(e.x, e.z + .5, { gear: g }); burst(e.x, e.y + 2, e.z, UNIQ[id].c, 90, 10); setTimeout(() => { banner(g.name, 'Mega rare drop!'); sfx('quest'); }, 1500); log(`Mega rare drop: ${g.name}!`, RARITY[4].c); NET.found(id);
}
const BOSSBACK = 30, timedBoss = e => e.d.boss && !e.minion && !e.d.raid && e.area !== hollow && e.area !== vault; // seconds until a boss stands up again. The guardians of the Hollow and the Vault wait for your next run
function reviveMob(e) { const d = e.d; if (FIGHTS[e.kind]) resetBoss(e); Object.assign(e, { dead: 0, mine: 0, grp: 1, max: d.hp, hp: d.hp, x: e.hx, z: e.hz, state: 'idle', path: [], steps: null, act: -1, half: false }); if (e.back) { e.back = 0; e.calm = G.time + 4; e.wait = 4; if (G.area === e.area && Math.hypot(P.x - e.x, P.z - e.z) < 40) { burst(e.x, e.area.y(e.x, e.z) + 1, e.z, '#ffd45a', 50, 6); sfx('roar'); log(`${e.name} is back!`, '#ffe08a'); } } wake(e); e.m.root.visible = true; e.m.root.rotation.z = 0; }
function killMob(e, theirs, by) {
  if (e.dead) return; if (timedBoss(e)) e.back = G.time + BOSSBACK; const ca = e.ca; NET.killed(e, theirs); const mine = !theirs || (e.mine || 0) > e.max * .04 || !!(by && inParty(by) && nearMate(by) && !P.dead && e.area === G.area); e.mine = 0; hollowKill(e); raidKill(e);
  if (!mine) { e.dead = .001; e.hp = 0; e.act = -1; if (P.goal?.e === e) P.goal = null; return; }
  const d = e.d; e.dead = .001; e.hp = 0; e.act = -1; G.kills[e.kind] = (G.kills[e.kind] || 0) + 1; e.ca = ca; caKill(e); sfx(d.boss ? 'bossdie' : 'die'); if (P.goal?.e === e) P.goal = null;
  const lucky = praying('luck') && Math.random() < .2; if (lucky) { floater(P, 'Double drops!', 'crit'); }
  if (!e.minion || Math.random() < .3) { for (const l of rollDrops(e.kind)) dropLoot(e.x + rr(-1, 1), e.z + rr(-1, 1), { ...l, ...(l.id ? { n: l.n * (lucky ? 2 : 1) } : { coins: l.coins * (lucky ? 2 : 1) }) }); const lu = buffed('luck'); if (Math.random() < d.gear[0] * (lu ? 1.5 : 1)) dropLoot(e.x + rr(-1, 1), e.z + rr(-1, 1), { gear: randomGear(d.gear[1], (d.gear[2] || 0) + (lu ? .06 : 0)) }); } dropRare(e); if (!e.minion) { tally('kill:' + e.kind); tally('any'); tally(stats().style); if (PETS[e.kind]) petRoll(e.kind, PETIN(e.kind)); else logRoll(e.kind); }
  slayKill(e);
  if (G.stage === 4 && e.kind === 'wolf' && G.kills.wolf >= 4) advance(5, 20); if (G.stage === 6 && e.kind === 'gulp') dropLoot(e.x, e.z + 1, { id: 'key', n: 1 });
  if (FIGHTS[e.kind]) resetBoss(e); if (e.kind === 'king') { slams.forEach(s => { s.t = 99; }); if (G.stage === 7 || G.stage === 8) { G.stage = 8; dropLoot(e.x, e.z + 1.5, { id: 'ember', n: 1 }); if (!G.flags.kingsaid) { G.flags.kingsaid = 1; setTimeout(() => { if (!P.dead) kingTalk(); }, 2200); } } } if (d.boss) banner(`${d.name} is defeated`, ''); changed();
}
function hurtHero(v, from, how, spec) {
  if (P.dead) return; const s_ = stats(), plain = !spec && from?.type === 'mob' && s_.defs[how] !== undefined, k = slayPain(from) * guardMult(how, from) * (from?.weak > G.time ? from.weakBy : 1) * (praying('skin3') ? .76 : praying('skin2') ? .84 : praying('skin1') ? .92 : 1) * (praying('lamp') ? .85 : praying('dawn') ? .9 : 1) * (buffed('aegis') ? .62 : buffed('ward') ? .7 : buffed('stone') ? .8 : 1) * (hasFx('guard') ? .88 : 1), n = k <= 0 ? 0 : plain ? Math.random() < hurtOdds(how, s_) ? 1 + Math.floor(Math.random() * hurtMax(v, k)) : 0 : Math.max(1, Math.round(v / HPU * rr(.8, 1.15) * 48 / (48 + s_.def) * k));
  if (from?.type === 'mob') foeSwing(from); if (!n) { P.hurtT = Math.min(P.hurtT, 5); splat(P, 0, 'zero'); sfx('swing'); return hitBack(from); }
  caHurt(from, n, spec, how); if (how === 'melee' && from?.type === 'mob' && !from.dead && hasFx('thorns')) { const t = slayCap(from, Math.min(from.hp, Math.max(1, Math.round(n * .4 / HITK)))); NET.hit(from, t); from.hp -= t; from.seen = G.time; floater(from, t, 'hit'); if (from.hp <= 0) killMob(from); }
  G.hp -= n; P.hurtT = 0; P.flash = .14; flinch(P.m); floater(P, n, 'ouch'); sfx('ouch'); if (!calm) cam.shake = Math.max(cam.shake, .2); hurtFlash();
  if (G.hp <= 0 && hasFx('phoenix') && !(G.phx > 0)) { G.phx = 300; G.hp = Math.round(stats().max * .5); banner('The Last Light flares', 'It saves you, this once'); sfx('lamp'); burst(P.x, P.y + 1, P.z, '#ffe9a0', 70, 8); changed(); }
  if (G.hp <= 0 && praying('second') && G.faith >= 1) { G.hp = Math.round(stats().max * .25); G.faith = 0; G.pray = []; banner('Second chance', 'Your prayers held, just this once'); sfx('lamp'); burst(P.x, P.y + 1, P.z, '#fff3c4', 50, 6); changed(); }
  if (G.hp <= 0) { rideOff(); G.pray = []; G.hp = 0; P.dead = .001; P.goal = P.job = P.vault = null; P.path = []; sfx('die'); const lost = G.area === vault ? 0 : Math.floor(G.coins * .1); G.coins -= lost; setTimeout(() => fade(() => { G.hp = stats().max; P.dead = 0; if (RAID.on && G.area === vault) { vault.ents.forEach(calmDown); return raidDeath(); } travel(over, 0, 25.5); over.ents.concat(barrow.ents, hollow.ents, deep.ents).forEach(calmDown); log(`You wake beside the lamp tower.${lost ? ` You lost ${lost} coins. Coins in the bank are safe.` : ''}`, '#ffb08f'); save(); }, `${from?.name || 'The dark'} got the better of you`), 1100); }
  hitBack(from);
}
const holyX = () => G.area === homeA ? altarX() : ents.here.some(e => (e.name === 'Shrine' || e.name === 'Altar') && Math.hypot(e.x - P.x, e.z - P.z) < 9) ? won('bones') ? 1.75 : 1.5 : 1; // how much more bones are worth next to a shrine, a church altar or your own altar
function hitBack(from) { if (G.cs.ar && !dozing() && !P.goal && !P.dead && !P.path.length && !keysMove() && from?.type === 'mob' && !from.dead) { P.goal = { e: from }; P.cool = Math.max(P.cool, Math.ceil(stats().ticks / 2)); } }
// experience for damage: trains whatever you are fighting with
const xpFor = l => 3.8 * HPU * HITK / (1 + l / 38); // experience for each point of damage: high level heroes hit far harder, so each point counts for less
function train(real, l = 1) { const s = stats(), f = xpFor(l), x = real * f; if (s.style === 'arch') { const f2 = G.cs.r === 'long' ? .5 : 1; addSkill('arch', x * f2); if (f2 < 1) addSkill('def', x * .5); } else if (s.style === 'magic') { const f2 = G.cs.m === 'dfn' ? .5 : 1; addSkill('magic', x * f2 + spell().lvl * .5); if (f2 < 1) addSkill('def', x * .5); } else if (G.style === 'all') ['atk', 'str', 'def'].forEach(k => addSkill(k, x * .5)); else addSkill(G.style, x); addSkill('hp', x * .42); }
const calmDown = e => { if (e.type === 'mob' && e.state === 'fight') { e.state = 'back'; e.act = -1; e.path = []; } }, faithMax = () => 10 + 2 * L('devo');
const PRAY = Object.fromEntries(PRAYERS.map(p => [p.id, p])), GUARDS = { melee: 'melee', arch: 'arrow', magic: 'spell' };
const guardMult = (how, from) => { if (!how || !praying(GUARDS[how])) return 1; burst(P.x, P.y + 1.2, P.z, PRAY[GUARDS[how]].c, 6, 2.5); return from?.d?.boss ? L('devo') >= 80 ? .4 : .5 : 0; };
function setPray(id) { // switch a prayer on or off; a new one replaces another from the same group
  const p = PRAY[id]; if (praying(id)) { G.pray = G.pray.filter(x => x !== id); sfx('unpray'); return changed(); }
  if (p.q && !won(p.q)) return log(`You learn ${p.n} from the quest "${qname(p.q)}".`, '#ffb08f'); if (L('devo') < p.lvl) return log(`${p.n} needs Prayer level ${p.lvl}. Bury bones to train it.`, '#ffb08f'); if (P.dead) return; if (G.faith < 1) return log('You are out of prayer points. Pray at a shrine, bury bones or drink a prayer potion.', '#ffb08f');
  G.pray = G.pray.filter(x => PRAY[x].grp !== p.grp).concat(id); sfx('pray'); burst(P.x, P.y + 2.2, P.z, p.c, 12, 2); changed();
}
// Quick prayers: the player picks a set in the Prayer window (G.quick, saved); the prayer bar or key 5 switches that set on and off.
let prayPick = false; // true while the Prayer window is used for picking them
const prayKnown = id => !!PRAY[id] && L('devo') >= PRAY[id].lvl && (!PRAY[id].q || won(PRAY[id].q)), quickOnes = () => G.quick.filter(prayKnown);
function pickQuick(id) { if (G.quick.includes(id)) G.quick = G.quick.filter(x => x !== id); else { const p = PRAY[id]; if (p.q && !won(p.q)) return log(`You learn ${p.n} from the quest "${qname(p.q)}".`, '#ffb08f'); if (L('devo') < p.lvl) return log(`${p.n} needs Prayer level ${p.lvl}. Bury bones to train it.`, '#ffb08f'); G.quick = G.quick.filter(x => PRAY[x] && PRAY[x].grp !== p.grp).concat(id); } sfx('pray'); changed(); save(); }
function quickSetup() { const open = openPanel === 'prayer'; prayPick = true; if (open) changed(); else show('prayer'); }
function quickPray() {
  const q = quickOnes(); if (G.pray.length && q.every(praying)) { G.pray = []; sfx('unpray'); return changed(); }
  if (!q.length) { quickSetup(); return log('Pick your quick prayers. After that, one click on the prayer bar switches them on and off.', '#ffe08a'); }
  if (G.faith < 1) return log('You are out of prayer points. Pray at a shrine, bury bones or drink a prayer potion.', '#ffb08f'); G.pray = q; sfx('pray'); burst(P.x, P.y + 2.2, P.z, PRAY[q[0]].c, 12, 2); changed();
}
function skill(n) {
  if (P.dead || G.paused || !G.started || P.vault) return; if (n === 4) return quickPotion(); if (n === 5) return quickPray();
  if (n === 1) { if (G.cd[1] > 0) return; G.cd[1] = .3; return armSpec(); }
  if (n === 2) { const l = STYLES[stats().style], i = l.indexOf(styleRow(stats().style)); return setStyle(l[(i + 1) % l.length][0]); }
  if (n === 3) { G.cs.ar = G.cs.ar ? 0 : 1; sfx('step'); log(G.cs.ar ? 'You fight back by yourself again.' : 'You no longer fight back by yourself.'); return changed(); }
}
const nearestMob = r => ents.here.filter(e => e.type === 'mob' && !e.dead).map(e => [Math.hypot(e.x - P.x, e.z - P.z), e]).filter(a => a[0] < r).sort((a, b) => a[0] - b[0])[0]?.[1];

const keys = {}; const keysMove = () => keys.KeyW || keys.KeyA || keys.KeyS || keys.KeyD;
const nearCosy = () => G.area === over && (fires.some(f => Math.hypot(f.x - P.x, f.z - P.z) < 4) || ents.here.some(e => e.name === 'Campfire' && Math.hypot(e.x - P.x, e.z - P.z) < 4));
function toggleRun() { if (!G.run && G.energy < 1) return log('Catch your breath first.'); G.run = !G.run; sfx('step'); changed(); }
// ---------- the 0.6 second tick ----------
// Attacks, gathering, making and monsters go by ticks. What you click starts at once: you set off or turn in the middle of a tick (stepNow), for only as much ground as is left of it, so nobody gets faster.
const TICK = .6, queue = [];
const act = (fn, now) => { if (!G.started || G.paused) return fn(); if (P.dead || P.vault) return; if (now || P.job?.act !== 'attack' && !queue.length) return fn(); if (queue.length < 28) queue.push(fn); }; // what you click happens at once. In the middle of a swing it waits for the next tick, so gear cannot be swapped before the blow lands; food and prayers never wait (now)
const endOf = e => e.steps ? e.steps[e.steps.length - 1] : [e.x, e.z];
const arrive = e => { if (e.steps) { [e.x, e.z] = endOf(e); e.steps = null; } };
function runTicks(dt) { G.tk = (G.tk || 0) + dt; while (G.tk >= TICK - 1e-4) { G.tk = Math.max(0, G.tk - TICK); gameTick(); } }
function gameTick() {
  G.tickN = (G.tickN || 0) + 1; arrive(P); const mobs = ents.here.filter(e => e.type === 'mob' && !e.dead && inPlay(e)); mobs.forEach(arrive); heroTick(); if (G.paused) return;
  for (const e of mobs) if (!e.pup && !e.dead) mobTick(e, mobs);
}
function glide(e, dt, turn = 14) { // the picture between two ticks
  if (!e.steps) return false; if (e.steps.far) return glideOn(e, dt, turn); const n = e.steps.length - 1, q = clamp((G.tk || 0) / TICK, 0, 1) * n, i = Math.min(n - 1, Math.floor(q)), a = e.steps[i], b = e.steps[i + 1]; e.x = lerp(a[0], b[0], q - i); e.z = lerp(a[1], b[1], q - i); face(e, e.x + b[0] - a[0], e.z + b[1] - a[1], dt, turn); return true;
}
function glideOn(e, dt, turn) { // your hero runs along a straight line at an even speed, not from tile to tile
  const s = e.steps, q0 = s.from || 0; let go = clamp(((G.tk || 0) / TICK - q0) / (1 - q0), 0, 1) * s.far; for (let i = 1; i < s.length; i++) { const a = s[i - 1], b = s[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (go <= d) { const q = d ? go / d : 1; e.x = lerp(a[0], b[0], q); e.z = lerp(a[1], b[1], q); const n = d - go < .35 && s[i + 1] || b; face(e, e.x + n[0] - (n === b ? a[0] : b[0]), e.z + n[1] - (n === b ? a[1] : b[1]), dt, turn); return true; } go -= d; }
  [e.x, e.z] = s[s.length - 1]; return false;
}
function stride(steps, way, far, stop) { // go this far along the way; stop(x, z) says when you are close enough
  let [x, z] = steps[steps.length - 1], left = far; steps.far = far;
  while (left > .001 && way.length) {
    const [a, b] = way[0], d = Math.hypot(a - x, b - z); if (d < .02) { way.shift(); continue; } const go = stop ? Math.min(d, left, .5) : Math.min(d, left);
    x += (a - x) * go / d; z += (b - z) * go / d; left -= go; if (go > d - .001) { way.shift(); [x, z] = [a, b]; } const p = steps[steps.length - 1], o = steps[steps.length - 2];
    if (o && Math.abs((p[0] - o[0]) * (z - p[1]) - (p[1] - o[1]) * (x - p[0])) < 1e-4) steps[steps.length - 1] = [x, z]; else steps.push([x, z]); if (stop && stop(x, z)) { way.length = 0; break; }
  }
}
const fits = (A, x, z) => A.free(x - .26, z - .26) && A.free(x + .26, z - .26) && A.free(x - .26, z + .26) && A.free(x + .26, z + .26);
function nudge(steps, dx, dz, far) { // walking with the keys: any direction, sliding along walls
  const A = G.area, st = .2; let [x, z] = steps[0]; steps.far = far; for (let l = far; l > .01; l -= st) { const k = Math.min(st, l), loose = !fits(A, x, z), ok = (a, b) => loose ? A.free(a, b) : fits(A, a, b), to = [[x + dx * k, z + dz * k], ...(Math.abs(dx) > .2 ? [[x + dx * k, z]] : []), ...(Math.abs(dz) > .2 ? [[x, z + dz * k]] : [])].find(p => ok(...p)); if (!to) break; [x, z] = to; steps.push(to); }
}
const PACE = 1.14; // how much ground one step covers, so that slanted lines are not slower than before
function nextTile(o, x, z) { // the next single tile on a path
  for (let k = 0; k < 4; k++) {
    const p = o.path[0]; if (!p) return null; const far = Math.max(Math.abs(p[0] - x), Math.abs(p[1] - z)); if (far < .05) { o.path.shift(); continue; }
    if (far <= 1.05) return o.path.shift(); const r = G.area.path(x, z, p[0], p[1], 220000, true); o.path.shift(); if (r.length) { o.path.unshift(...r); if (Math.max(Math.abs(r[0][0] - x), Math.abs(r[0][1] - z)) > 1.6) return o.path.shift(); return o.path.shift(); }
  } return null;
}
function pace() { const run = G.run && G.energy > 0; P.ran = run; return P.held > G.time ? 0 : P.slowT > G.time ? 1 : P.ride ? MOUNTS[P.ride].sp : run ? buffed('speed') ? 4 : 3 : 2; } // tiles in one tick
function keyStep(steps, n) { const f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), r = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0); if (!f && !r) return; P.goal = P.make = null; P.path = []; if (P.job?.act !== 'spin') P.job = null; const a = Math.atan2(-Math.sin(cam.yaw) * f + Math.cos(cam.yaw) * r, -Math.cos(cam.yaw) * f - Math.sin(cam.yaw) * r); nudge(steps, Math.sin(a), Math.cos(a), n * PACE); }
let keySig = ''; const keySay = () => keysMove() ? [keys.KeyW, keys.KeyA, keys.KeyS, keys.KeyD].map(k => k ? 1 : 0).join('') + Math.round(cam.yaw * 10) : '';
function keyWatch() { const k = keySay(); if (k === keySig || P.job) return; const was = keySig; keySig = k; if (k || was) stepNow(); } // a key that goes down or up counts at once too
function stepNow() { // set off, turn or stop right away, with what is left of this tick
  if (P.dead || P.vault || P.job || P.roof || G.paused || !G.started || !G.area.free(P.x, P.z)) return; const from = clamp((G.tk || 0) / TICK, 0, 1), left = 1 - from, n = pace(); if (!n || left < .04) return; const steps = [[P.x, P.z]]; P.steps = null;
  if (keysMove()) keyStep(steps, n * left); else if (P.goal?.e) heroGoal(n * left, steps, true); else if (P.path.length) stride(steps, P.path, n * left * PACE);
  if (steps.length > 1) { steps.from = from; P.steps = steps; P.make = null; if (openPanel === 'craft') show(null); }
}
function heroTick() {
  P.cool = Math.max(0, P.cool - 1); fightTick(); { const j = P.job; if (j && j.t >= j.dur - .08) { if (!j.done) { j.done = true; j.fn(); } if (P.job === j) P.job = null; } }
  if (P.dead || P.vault) { queue.length = 0; return; } for (const f of queue.splice(0)) f(); if (P.dead || P.vault || G.paused) return;
  if (P.roof) { P.goal = null; P.path = []; P.steps = null; P.make = null; return roofKeys(); }
  const n = pace(), steps = [[P.x, P.z]]; keySig = keySay();
  if (keysMove()) {
    keyStep(steps, n);
  } else if (P.goal?.e) { if (!P.job) heroGoal(n, steps); }
  else if (P.path.length && !P.job) stride(steps, P.path, n * PACE);
  if (steps.length > 1) { P.steps = steps; P.make = null; if (openPanel === 'craft') show(null); } else if (P.make) makeTick();
}
function heroGoal(n, steps, early) { // early: between two ticks, only walking and talking
  const g = P.goal, e = g.e, s = stats(), A = G.area, live = ['mob', 'folk', 'peer'].includes(e.type) || !!(e.type === 'node' && e.m), [ex, ez] = e.type === 'mob' ? endOf(e) : [e.x, e.z], dist = (x, z) => Math.hypot(ex - x, ez - z);
  const reach = (x, z) => e.type === 'peer' ? 2.2 : e.type === 'mob' ? (s.range && A.clear(x, z, ex, ez) ? s.range : s.arm) + e.r : e.reach, side = e.type === 'mob' && !s.range && s.arm < 1.5 && e.r < 1, near = (x, z) => (side ? beside(x, z, ex, ez) : dist(x, z) <= reach(x, z)) && (e.home === undefined || homeAt[A.cell(x, z)] === e.home) && (g.loose || (s.range && e.type === 'mob' && dist(x, z) > s.arm + e.r) || A.sees(x, z, ex, ez, e.r || .5)), far = (e.type === 'peer' ? 2.2 : e.type === 'mob' ? (s.range || s.arm) + e.r : e.reach) + .1, d = dist(P.x, P.z);
  if (e.dead || (e.type === 'node' && e.gone) || e.area !== A) { P.goal = null; P.path = []; return; }
  if (!near(P.x, P.z) && !(!live && g.tried && !P.path.length && d < reach(P.x, P.z) + 1.6)) {
    const at = A.cell(ex, ez); if (!g.tried || (live && (!P.path.length || g.at !== at))) { // walk to the closest side of it; plan again only when it has moved
      const plan = () => { P.path = A.path(P.x, P.z, ex, ez, 200000, false, { r: far, ok: near }); if (A === over && !live && d > 24 && P.path.length) { const e2 = P.path[P.path.length - 1], w = wayPath(P.x, P.z, ...e2); if (w.length) P.path = w; } if (!P.path.length && A.hit) { const c = A.mid(A.cell(P.x, P.z)); if (Math.hypot(c[0] - P.x, c[1] - P.z) > .03) P.path = [c]; } }; plan(); if (!A.hit && !g.loose) { g.loose = true; plan(); g.loose = live ? false : true; } g.tried = true; g.at = at; }
    if (!P.path.length) { if (d > reach(P.x, P.z) + 1.6 || (g.stuck = (g.stuck || 0) + 1) > 4) { P.goal = null; log("You can't get there."); } return; }
    stride(steps, P.path, n * PACE, near); return;
  }
  P.path = []; if (early && (['mob', 'node', 'peer'].includes(e.type) || g.verb)) return;
  if (P.ride && (e.type === 'mob' || e.type === 'node' || g.verb === 'steal' || e.type === 'loot' && ents.here.some(o => o.state === 'fight'))) rideOff();
  if (e.type === 'mob') { if (P.tool) dressHero(); if (P.cool <= 0 && !(e.away > 0) && !slayLocked(e)) attack(e, s, reach(P.x, P.z)); }
  else if (e.type === 'node') gather(e);
  else if (e.type === 'peer' && g.verb === 'follow') {} else { P.goal = null; if (e.type === 'loot') { const ok = takeLoot(e); if (ok && g.verb === 'all') { const n = nearLoot(12); if (n) P.goal = { e: n, verb: 'all' }; } } else if (e.type === 'peer') NET.trade(e); else if (e.type === 'npc') openTalk(e); else if (e.type === 'folk') g.verb === 'steal' ? pickpocket(e) : openTalk(e); else if (g.verb === 'steal') robStall(e); else e.use(e); }
}
// making things at an anvil, campfire, bench and so on: one every few ticks, until you run out or walk away
const MAKEPOSE = { anvil: ['forge', 'hammer'], fire: ['cook', 'ladle'], cauldron: ['cook', 'ladle'], bench: ['craft', 'knife'], loom: ['weave'], altar: ['pray'] };
const MAKETICKS = { anvil: 4, fire: 3, cauldron: 3, bench: 3, loom: 3, altar: 3 };
const craftNear = () => !craftFrom || G.area === craftFrom.a && Math.hypot(P.x - craftFrom.x, P.z - craftFrom.z) < 3.2; // still next to what you opened?
function craftStop(why) { P.make = null; if (openPanel === 'craft') show(null); if (why) log(why, '#ffb08f'); }
function startMake(i, all) { if (!craftNear()) return craftStop('You have walked too far away.'); if (station === 'altar' && !altarHas(RECIPES.altar.list[i].item)) return; P.goal = null; P.path = []; P.make = { i, st: station, left: all ? 500 : 1, wait: 0, n: 0 }; }
function makeTick() {
  const m = P.make; if (!craftNear()) return craftStop(); if (openPanel !== 'craft') station = m.st; if (m.wait > 0 && --m.wait === 0) { const st = station; station = m.st; const ok = make(m.i); station = st; m.left--; m.n++; if (!ok || m.left <= 0) { P.make = null; return; } }
  if (m.wait === 0) { const x = RECIPES[m.st].list[m.i]; if (L(x.skill) < x.lvl || !Object.entries(x.need).every(([k, q]) => haveH(k) >= q)) { if (m.n) log('You have run out of materials.'); P.make = null; return; } m.wait = makeTime(m.st, x); const [how, tl] = MAKEPOSE[m.st] || ['craft']; if (!tl) handsFree(); else if (P.tool !== tl) dressHero(tl); P.job = { act: how, t: 0, dur: m.wait * TICK, loops: 2, at: 2, fn() { } }; }
}
function updateHero(dt) { // every frame: timers, health, and the picture
  const s = stats(); P.hurtT += dt; for (const k in G.cd) if (G.cd[k] > 0) G.cd[k] -= dt; for (const k in G.buff) if (G.buff[k] > 0) { G.buff[k] -= dt; if (G.buff[k] <= 0) { log(`${BUFFS[k][0]} has worn off.`); changed(); } }
  overTick(dt); if (hasFx('mend') && !P.dead && G.hp < s.max) G.hp = Math.min(s.max, G.hp + s.max * .006 * dt);
  if (buffed('regen') && !P.dead && G.hp < s.max) G.hp = Math.min(s.max, G.hp + s.max * .014 * dt);
  if (G.pray.length) { G.faith -= dt * G.pray.reduce((n, id) => n + PRAY[id].cost, 0) * (hasFx('calm') ? .067 : .1); if (praying('mend') && G.hp < s.max && !P.dead) G.hp = Math.min(s.max, G.hp + s.max * .012 * dt); if (praying('mend2') && G.hp < s.max && !P.dead) G.hp = Math.min(s.max, G.hp + s.max * .024 * dt); if (G.faith <= 0) { G.faith = 0; G.pray = []; sfx('unpray'); log('You are out of prayer points. Pray at a shrine, bury bones or drink a prayer potion.', '#ffb08f'); changed(); } }
  let moving = 0, act = -1, verb; const running = !!P.ran && G.run;
  if (P.dead) { P.dead = Math.min(.7, P.dead + dt); P.steps = null; }
  else if (P.vault) { const v = P.vault; P.steps = null; v.t += dt / v.dur; const f = clamp(v.t, 0, 1), top = v.via ? 1 - .4 / v.dur : 0, [A, B, q] = !v.via ? [v.a, v.b, f] : f < top ? [v.a, v.via, f / top] : [v.via, v.b, (f - top) / (1 - top)]; if (v.via) { v.up = Math.min(1, f / top); if (f >= top) { v.pose = null; v.still = 0; } } P.x = lerp(A[0], B[0], q); P.z = lerp(A[1], B[1], q); face(P, v.b[0], v.b[1], dt, 20); moving = v.still ? 0 : 1; if (f >= 1) { P.vault = null; v.fn(); } }
  else {
    if (P.hurtT > 6 && G.hp < s.max) G.hp = Math.min(s.max, G.hp + s.max * (perk('hp', 70) ? .02 : .01) * dt);
    if (P.job) { const j = P.job, g = P.goal; j.t += dt; const q = j.t / j.dur * (j.loops || 1); act = j.loops ? q % 1 : q; verb = j.act; if (j.loops && Math.floor(q + .5) > (j.beats || 0) && q < j.loops) { j.beats = Math.floor(q + .5); j.beat?.(); } if (!j.done && j.t / j.dur >= j.at) { j.done = true; j.fn(); } if (j.t >= j.dur) { if (!j.done && j.at <= 1) { j.done = true; j.fn(); } if (P.job === j) P.job = null; act = -1; } if (g?.e && j.act !== 'spin') face(P, g.e.x, g.e.z, dt); else if (j.act === 'light' && P.lit) face(P, ...P.lit, dt); }
    if (glide(P, dt)) moving = 1; else if (!P.job && P.goal?.e?.type === 'mob') face(P, P.goal.e.x, P.goal.e.z, dt);
  }
  P.move = lerp(P.move, moving, Math.min(1, dt * 14)); P.y = (P.vault?.y ? lerp(P.vault.y[0], P.vault.y[1], P.vault.up ?? clamp(P.vault.t, 0, 1)) : P.roof ? P.roof.y : G.area.y(P.x, P.z)) + (P.vault ? Math.sin(clamp(P.vault.t, 0, 1) * Math.PI) ** .6 * P.vault.h : 0); place3(P);
  if (P.spinT > 0) { P.spinT -= dt; P.m.root.rotation.y += (.5 - P.spinT) * 25; }
  if (P.vault?.pose) { act = P.vault.cyc ? P.vault.t * P.vault.dur * P.vault.cyc % 1 : clamp(P.vault.t, 0, .99); verb = P.vault.pose; } else if (P.vault?.h) { act = clamp(P.vault.t, 0, .99); verb = 'leap'; } else if (P.telT > 0 && act < 0) { P.telT -= dt; act = clamp(1 - P.telT / P.telD, 0, .99); verb = 'spell'; }
  { const e = P.goal?.e, f = P.job?.act === 'fish' && e?.type === 'node'; if (f && P.m.verb === 'fish') fishLine(P, P.m, e.x, WATER, e.z, G.time); else fishLine(P, P.m); }
  animate(P.m, { move: P.move, act, verb, dead: P.dead, guard: !!nearFight, rate: running ? buffed('speed') ? 1.4 : 1.16 : .84, tip: 1 }, G.time, dt);
  if (P.ride && rideM) sit(P.m, rideM, P.ride, P.x, P.y, P.z, P.rot, moving ? 1 : 0, dt); else if (P.sat) unseat(P.m); P.sat = !!P.ride;
  if (moving && running && !P.vault && !P.ride) { G.energy = Math.max(0, G.energy - (hasFx('tireless') || perk('agil', 99) ? 0 : dt * (perk('agil', 50) ? .76 : perk('agil', 25) ? .86 : .95)) * (1 - Math.min(60, bonus('swift')) / 100) * (1 - L('agil') * .006) * (praying('swift') ? .5 : 1) * (buffed('speed') ? .6 : 1)); if (!G.energy) { G.run = false; log('You are out of breath. You will walk until you switch running back on.', '#ffb08f'); changed(); } } else if (!P.dead) G.energy = Math.min(100, G.energy + dt * (moving ? .9 : 2.2) * (perk('agil', 75) ? 2 : 1) * (runnerOn() ? 1.5 : 1) * (1 + L('agil') * .012) * (nearCosy() ? 3 : 1));
  if (moving) { P.stepT = (P.stepT || 0) - dt; if (P.stepT < 0) { P.stepT = running ? .26 : .38; sfx('step'); } }
}
function attack(e, s, reach) {
  let sp = P.spec ? specNow() : null; P.spec = false; if (sp && G.cs.sp < sp.c) { log('Not enough special energy.', '#ffb08f'); sp = null; } P.cool = s.ticks; const by = { w: G.gear.weapon, a: ammo(), sp: s.style === 'magic' ? spell() : null }, fly = flight(P, e, s.style), land = f => () => { SHOT = by; try { f(); } finally { SHOT = null; } }; let fn;
  if (s.style === 'arch') { const a = ammo(); if (!a) { P.goal = null; return log('You are out of arrows. Ivo sells them, or make some at a workbench.', '#ffb08f'); } take(a, 1); fn = () => { sfx('bow'); const one = () => { if (!e.dead) shoot(P, e, null, !!sp, land(() => { specHit(e, sp); if (Math.random() < (won('raiders') ? .68 : .5)) dropLoot(e.x + rr(-1, 1), e.z + rr(-1, 1), { id: a, n: 1 }); }), P.rot, fly); }; one(); if (sp?.twin) setTimeout(() => { if (P.dead || G.paused || e.dead) return; shoot(P, e, null, true, land(() => hitMob(e, sp.m, true, sp.a)), P.rot, fly); }, 160); }; }
  else if (s.style === 'magic') { const sl = spell(); if (sl.rune && !(won('storm') && myHurt() === 'storm' && Math.random() < 1 / 3)) payRunes(sl.runes); fn = () => { sfx('zap'); shoot(P, e, sl.c, !!sp || sl.size > 2, land(() => { if (sl.slow) e.slow = 2.5; specHit(e, sp); burst(e.x, e.y + 1, e.z, sl.c, 12 + (sl.size || 0) * 8, 4 + (sl.size || 0)); }), P.rot, fly); }; if (sp?.quick) P.cool = 1; }
  else { sfx('swing'); fn = () => { if (Math.hypot(e.x - P.x, e.z - P.z) < reach + 1) specHit(e, sp); }; }
  if (sp) { G.cs.sp -= sp.c; sfx('spin'); burst(P.x, P.y + 1, P.z, '#ffd45a', 16, 4); changed(); }
  P.job = { act: 'attack', t: 0, dur: TICK, at: .5, fn };
}
// Chance of getting something on each try. It grows with your level above what the spot needs, and with a better tool.
const gatherChance = (e, tool) => { const over = Math.max(0, L(e.skill) - e.lvl); return clamp((e.act === 'snare' ? .66 : .47) + Math.min(.24, over * .008) + (tool ? Math.min(.24, (tool.sp - 1) * .16) : 0) + (buffed('gather') ? .12 : 0) + (guildXp(e.skill) >= 1.1 ? .08 : 0), .5, .95); };
// Fair luck: after two misses in a row the odds rise quickly, so you never stand there with nothing for long.
function lucky(key, p) { const m = G.tries[key] || 0, ok = Math.random() < p + Math.max(0, m - 1) * .25; G.tries[key] = ok ? 0 : m + 1; return ok; }
const questLuck = e => e.skill === 'fish' && won('derbyday') || e.skill === 'mine' && won('lurkers') ? +(Math.random() < .125) : e.act === 'snare' && won('snares') ? +(Math.random() < .2) : e.kind === 'honeycomb' && won('badgers') ? 1 : e.kind === 'oyster' && won('pearls') ? +(Math.random() < .25) : 0; // what finished quests add
function gather(e) {
  const l = L(e.skill); if (l < e.lvl) { P.goal = null; return log(`You need ${SKILLS[e.skill].n} level ${e.lvl} for that.`, '#ffb08f'); } if (room(e.item) < (e.yield || 1)) { P.goal = null; return log('Your bag is full. Use a bank to store things.', '#ffb08f'); }
  const finish = () => { if (P.goal?.e === e) P.goal = null; }; // an empty spot ends the work: the player picks the next one
  const puff = () => { sfx({ snare: 'pick' }[e.act] || e.act); if (e.act === 'chop') burst(e.x, e.y + 1.2, e.z, '#d9b17c', 6, 2.4); if (e.act === 'mine') burst(e.x, e.y + .9, e.z, '#c9c0b6', 8, 3); if (e.act === 'fish') burst(e.x, WATER + .1, e.z, '#dff6ff', 5, 1.6); if (e.act === 'dig') burst(e.x, e.y + .2, e.z, '#8a6a4a', 8, 2.6); e.shake = .25; };
  if (TOOLFOR[e.act]) { // tool work: try every 4 ticks, and stay until it runs out
    const tool = toolFor(e.act); if (!tool) { P.goal = null; return noTool(e.act); } if (P.tool !== tool.k || P.toolT !== tool.t) { dressHero(tool.k, tool.t); P.toolT = tool.t; }
    if (!(e.stock > 0)) e.stock = Math.round(rr(...spotHolds(e)));
    P.job = { act: e.act, t: 0, dur: (tool.sp >= 2.4 ? 2 : tool.sp >= 1.5 ? 3 : 4) * TICK, loops: e.act === 'fish' ? 1 : 2, at: 1, beat: puff, fn: () => {
      if (e.gone) return finish(); if (!lucky(e.skill, gatherChance(e, tool))) return; P.m.tug = 1; setTimeout(() => { P.m.tug = 0; }, 900);
      const n = (e.yield || 1) * (Math.random() < Math.min(.6, (l - e.lvl) * .015) ? 2 : 1) + questLuck(e) + extraFind(e); gain(e.item, n); addSkill(e.skill, e.xp); tally('get:' + e.item, n); skillPet(e.skill, e.lvl); rareFind(e);
      if (e.act === 'mine' && Math.random() < .05 + l * .0006) gain(l > 25 && Math.random() < .35 ? 'garnet' : 'quartz', 1); if (e.act === 'dig' && Math.random() < (won('relics') ? .24 : .14) * (perk('dig', 35) ? 1.5 : 1)) { gain('map', 1); log('You found a treasure map. Open your bag and click it.', '#ffe08a'); }
      if (--e.stock > 0) return; e.stock = 0; e.gone = e.regrow * rr(.8, 1.3); e.fall = 0; log({ chop: 'The tree falls.', mine: 'This rock is empty for now.', fish: 'The fish have moved on.', dig: 'There is nothing left here for now.' }[e.act], '#cdbcc9'); finish();
    } }; return;
  }
  handsFree();
  P.job = { act: e.act === 'snare' ? 'snare' : 'pick', t: 0, dur: e.act === 'snare' ? 2 * TICK : TICK, at: .6, fn: () => {
    if (e.gone) return; puff(); if (e.act === 'snare' && !lucky('hunt', gatherChance(e))) { floater(P, 'It got away', 'miss'); e.dash = .6; e.dir = rr(0, 6.3); return; } e.left--; if (e.left > 0) return;
    const n = (herbYield(e, l) || (e.yield || 1) * (Math.random() < Math.min(.6, (l - e.lvl) * .015) ? 2 : 1)) + questLuck(e); gain(e.item, n); herbSeedLuck(e); if (e.extra) gain(...e.extra); addSkill(e.skill, e.xp); tally('get:' + e.item, n); skillPet(e.skill, e.lvl); e.gone = e.regrow * rr(.8, 1.3); e.fall = 0; finish();
  } };
}
// ---------- thieving, running courses, fires, maps, farming, building ----------
function pickpocket(e) {
  const f = FOLK[e.folk], l = L('thief'); if (l < f.lvl) return log(`You need Thieving level ${f.lvl} to rob a ${f.n.toLowerCase()}.`, '#ffb08f'); if (P.stun > G.time) return log('Wait until they calm down.');
  handsFree(); P.job = { act: 'steal', t: 0, dur: 2 * TICK, at: .5, fn: () => { if (lucky('thief', l >= 99 ? 1 : clamp(.65 + (l >= 50 ? .06 : 0) + (l - f.lvl) * .01, .5, .96))) { const c = Math.round(rr(...f.coins)); G.coins += c; log(`You lift ${c} coins from the ${f.n.toLowerCase()}.`); sfx('coin'); addSkill('thief', f.xp); tally('steal'); petRoll('thief', 2500); if (Math.random() < f.loot[1]) gain(f.loot[0], f.loot[2]); changed(); } else { log(`"Hey! Thief!" The ${f.n.toLowerCase()} hits you.`, '#ffb08f'); hurtHero(f.hit, { name: 'An angry ' + f.n.toLowerCase() }); P.stun = G.time + 4.8; P.held = G.time + 2.4; floater(P, 'Stunned', 'miss'); } } };
}
function robStall(e) { const s = STEALS[e.stall], l = L('thief'); if (l < s.lvl) return log(`You need Thieving level ${s.lvl} for that stall.`, '#ffb08f'); if (e.empty > G.time) return log('The owner is watching. Try again soon.'); handsFree(); P.job = { act: 'grab', t: 0, dur: 2 * TICK, at: .5, fn: () => { e.empty = G.time + s.wait; if (lucky('thief', clamp(.7 + (l - s.lvl) * .01, .5, .95))) { gain(pick(s.loot), 1); addSkill('thief', s.xp); tally('steal'); petRoll('thief', 2500); } else { log('"Guards!" You get a whack with a broom.', '#ffb08f'); hurtHero(8 + s.lvl * .5, { name: 'A stall owner' }); } } }; }
const fires = [];
function lightFire(id) { const [l, xp] = ITEMS[id].fire; if (G.area !== over) return log('It is too damp to light a fire here.'); if (L('fire') < l) return log(`You need Firemaking level ${l} to burn that.`, '#ffb08f'); if (P.job || P.vault || P.roof) return; const [x, z] = over.nearestFree(P.x + Math.sin(P.rot) * 1.4, P.z + Math.cos(P.rot) * 1.4) || []; if (x === undefined || fires.some(f => Math.hypot(f.x - x, f.z - z) < 1)) return log('There is already a fire here. Step away a little.'); P.goal = null; P.path = [];
  handsFree(); P.lit = [x, z]; P.job = { act: 'light', t: 0, dur: 3 * TICK, loops: 3, at: .95, beat: () => { sfx('pick'); burst(x, over.y(x, z) + .25, z, '#ffb45a', 5, 1.6); }, fn: () => { P.lit = null; if (!take(id, 1)) return; sfx('fire'); addSkill('fire', xp); logRoll('fire', 220); const o = put(over, PROPS.campfire(), x, z, rr(0, 6)), e = addThing('Campfire', 'Cook at', over, x, z, .7, 1, () => openCraft('fire', e)), lamp = [x, 1.2, z, '#ff9a4a', 16]; over.lamps.push(lamp); fires.push({ o, e, lamp, x, z, t: 50 + l * 2 }); actT = 0; } }; }
function readMap() { if (G.treasure) return log(`You already have a map open. Dig in ${regionAt(G.treasure.x, G.treasure.z)}.`); let x, z, i = 0; const w = 60 + L('explore') * 4; do { x = rr(-260, 190); z = rr(-260, 260); i++; } while (i < 400 && (!over.free(x, z) || inDoors(x, z) || inWalls(x, z) || Math.hypot(x, z - 20) > w || Math.hypot(x - P.x, z - P.z) < 30 || over.y(x, z) > 7)); if (!take('map', 1)) return; G.treasure = { x, z, v: L('explore') }; placeTreasure(); log(`The map points to a spot in ${regionAt(x, z)}. It's marked on your map.`, '#ffe08a'); sfx('quest'); changed(); }
let xMark = null;
const inWalls = (x, z) => Object.keys(GLD).find(k => Math.abs(x - GLD[k].x) < GH + 1.5 && Math.abs(z - GLD[k].z) < GH + 1.5);
function placeTreasure() { const t = G.treasure; if (!t || xMark) return; { const k = inWalls(t.x, t.z); if (k) [t.x, t.z] = over.nearestFree(...gAt(k, GH + 5, 5)) || [t.x, t.z]; } const o = put(over, mesh([box(1.6, .06, .3, '#d8473a', 0, .08, 0, 0, .78), box(1.6, .06, .3, '#d8473a', 0, .08, 0, 0, -.78)]), t.x, t.z); xMark = addThing('X on the ground', 'Dig at', over, t.x, t.z, .9, .6, () => { const sp = toolFor('dig'); if (!sp) return noTool('dig'); dressHero('spade', sp.t); P.job = { act: 'dig', t: 0, dur: 4 * TICK, loops: 2, at: .95, beat: () => { sfx('dig'); burst(t.x, over.y(t.x, t.z) + .2, t.z, '#8a6a4a', 8, 2.6); }, fn: () => { sfx('chest'); const l = L('explore'), d = Math.hypot(t.x, t.z - 20); addSkill('explore', 160 + d * 3 + l * 12 + l * l * 1.6); G.coins += perk('explore', 30) ? MONEY * Math.round(20 + l * 3) : 0; addSkill('dig', 60 + l * 5); dropLoot(t.x + 1, t.z, { coins: MONEY * Math.round(rr(40, 90) + d * 1.2 + l * 12) }); dropLoot(t.x - 1, t.z, { gear: randomGear(l >= 97 ? ['void', 'dawn'] : l >= 88 ? ['comet', 'void'] : l >= 70 ? ['crystal', 'comet'] : l > 55 ? ['star', 'crystal'] : l > 38 ? ['cobalt', 'star'] : l > 16 ? ['steel', 'barrow'] : ['iron', 'steel'], .18) }); if (Math.random() < .35) dropLoot(t.x, t.z + 1, { id: 'map', n: 1 }); over.root.remove(o); over.ents.splice(over.ents.indexOf(xMark), 1); xMark = null; G.treasure = null; logRoll('map', 7); actT = 0; changed(); save(); } }; }); actT = 0; }
const grownBy = i => { const p = G.plots[i]; return p ? clamp((Date.now() - p.t) / (SEEDS[p.seed].sec * plotFast(i) * 1000), 0, 1) : 0; }, isSick = i => { const p = G.plots[i]; return !!p?.s && grownBy(i) >= p.s; }, ripe = i => isSick(i) ? G.plots[i].s : grownBy(i);
const plotFast = i => (won('strawmen') ? .75 : 1) * (i >= 16 && i < HBED0 ? .67 : 1) * (perk('farm', 85) ? .9 : 1);
function usePlot(e) { const p = G.plots[e.i]; if (!p) return openPlot(e); const s = SEEDS[p.seed]; if (isSick(e.i)) return sickPlot(e); if (ripe(e.i) < 1) return log(`The ${ITEMS[s.item].name.toLowerCase()} needs ${Math.ceil(s.sec * plotFast(e.i) * (1 - ripe(e.i)))} more seconds.`); if (room(s.item) < s.n) return log('Your bag is full.', '#ffb08f'); handsFree(); P.job = { act: 'pick', t: 0, dur: 2 * TICK, loops: 2, at: .5, fn: () => { if (!G.plots[e.i]) return; delete G.plots[e.i]; tally('harvest'); gain(s.item, s.n + (p.c ? 1 : 0) + (perk('farm', 60) ? 1 : 0) + (won('hobs') ? 1 : 0) + (Math.random() < L('farm') * .01 ? 2 : 0)); if (Math.random() < (won('harvestmoon') ? .85 : .35)) gain(p.seed, 1); addSkill('farm', s.xp); petRoll('farm', 400); save(); } }; }
function plant(e, seed) { if (L('farm') < SEEDS[seed].lvl || !take(seed, 1)) return; G.plots[e.i] = newPlot(seed); addSkill('farm', SEEDS[seed].xp * .2); sfx('dig'); save(); if (!P.job) { handsFree(); P.job = { act: 'sow', t: 0, dur: 2 * TICK, at: 2, fn() { } }; } }
function tryBuild() { const h = HOUSE[G.house]; if (!h || L('build') < h.lvl || !haveAll(h.need, 0)) return; payAll(h.need, 0); if (G.area === homeA) setTimeout(homeDraw, 0); G.house++; addSkill('build', h.xp); sfx('forge'); showHouse(); burst(-24, 2, -14, '#ffe08a', 40, 7); banner(h.n, 'Your house is growing'); save(); }
function updateWorld(dt) { // slow checks: fires burning out, places discovered, crops growing
  for (let i = fires.length - 1; i >= 0; i--) { const f = fires[i]; f.t -= dt; if (f.t < 0) { if (craftFrom?.fire === f.e && (openPanel === 'craft' && station === 'fire' || P.make?.st === 'fire')) { craftStop('The campfire has burnt out.'); craftFrom = null; } over.root.remove(f.o); over.ents.splice(over.ents.indexOf(f.e), 1); over.lamps.splice(over.lamps.indexOf(f.lamp), 1); fires.splice(i, 1); actT = 0; } }
  P.lookT = (P.lookT || 0) - dt; if (P.lookT > 0) return; P.lookT = .5; if (G.area !== over || !G.started) return;
  for (const [n, x, z, xp] of PLACES) if (!G.found[n] && Math.hypot(P.x - x, P.z - z) < 13) { G.found[n] = 1; if (n !== 'Wickmere') banner(n, 'New place discovered'); addSkill('explore', xp); }
  const r = regionAt(P.x, P.z); if (r !== P.region) { if (P.region) log(`You are entering ${/^(Sunscar|Salt|Gold|Mire)/.test(r) ? 'the ' : ''}${r.replace(/^The/, 'the')}.`, '#cdbcc9'); P.region = r; } plotObjs.forEach((o, i) => { const p = G.plots[i], k = p ? p.seed + (isSick(i) ? 'x' : '') + (ripe(i) >= 1 ? 3 : 1 + Math.floor(ripe(i) * 2)) : ''; if (o.k !== k) { o.k = k; o.g.clear(); if (p) o.g.add(cropMesh(p.seed, ripe(i), isSick(i))); } }); herbBeds();
}
function cropMesh(seed, f, ill) { const s = .35 + f * .65, c = { wheatseed: '#efcf66', potatoseed: '#6fae52', pumpkinseed: '#e8842e', starseed: '#ffe05a' }[seed], a = []; for (let i = 0; i < 9; i++) { const x = (i % 3 - 1) * .7, z = (Math.floor(i / 3) - 1) * .65; a.push(cyl(.02, .04, .7 * s, 4, ill ? '#7a6a3a' : '#5f9148', x, .35 * s + .1, z), cone(.18 * s, .3 * s, 4, ill ? '#a89a4a' : '#6fae52', x, .3 * s + .1, z)); if (f >= 1) a.push(seed === 'wheatseed' ? cyl(.07, .05, .4, 5, c, x, .85, z) : seed === 'potatoseed' ? ball(.08, '#f1e6f5', x, .75, z) : ball(seed === 'pumpkinseed' ? .24 : .16, c, x, seed === 'pumpkinseed' ? .3 : .75, z)); } return mesh(a); }
const plotObjs = [];
function updateFolk(e, dt) { const d = Math.hypot(P.x - e.x, P.z - e.z), hold = P.goal?.e === e && d < 3; e.wait -= dt; if (e.wait <= 0 && !e.path.length) { e.wait = rr(3, 10); const x = e.hx + rr(-9, 9), z = e.hz + rr(-9, 9); if (over.free(x, z)) e.path = over.path(e.x, e.z, x, z, 1500); } const mv = !hold && walk(e, 1.7, dt); if (hold) face(e, P.x, P.z, dt, 5); e.y = over.y(e.x, e.z); e.move = lerp(e.move, mv ? .5 : 0, Math.min(1, dt * 8)); place3(e); animate(e.m, { move: e.move, act: -1, rate: .7, talk: talkingTo === e, look: d < 4 && e.move < .1 ? clamp(Math.atan2(Math.sin(Math.atan2(P.x - e.x, P.z - e.z) - e.rot), Math.cos(Math.atan2(P.x - e.x, P.z - e.z) - e.rot)), -1, 1) : 0 }, G.time + e.hx, dt); }
function updateNode(e, dt) {
  if (e.gone > 0) { e.gone -= dt; if (e.gone <= 0) { e.gone = 0; e.left = e.hits; e.fall = undefined; e.grow = 0; if (e.nt === 'fishspot') fishMove(e); } }
  if (e.nt === 'tree') {
    const busy = e.fall !== undefined && e.fall < 1.2 || e.grow < 1 || e.shake > 0; if (!busy) return;
    const [x, z, s, r] = e.spot; _o.position.set(x, e.y, z); _o.rotation.set(0, r, 0); let sc = s;
    if (e.gone) { e.fall += dt * 1.3; const f = clamp(e.fall, 0, 1); _o.rotation.set(0, 0, 0); _o.rotateOnWorldAxis(new V3(Math.cos(P.rot), 0, -Math.sin(P.rot)), f * f * 1.5); _o.rotateY(r); if (e.fall > 1.1) sc = .0001; e.stumps.setMatrixAt(e.sidx, new THREE.Matrix4().compose(new V3(x, e.y, z), new THREE.Quaternion(), new V3(s, s, s))); e.stumps.instanceMatrix.needsUpdate = true; }
    else if (e.grow < 1) { e.grow += dt * .8; sc = s * smooth(0, 1, e.grow); if (e.grow >= 1) { e.stumps.setMatrixAt(e.sidx, new THREE.Matrix4().makeScale(.0001, .0001, .0001)); e.stumps.instanceMatrix.needsUpdate = true; } }
    if (e.shake > 0) { e.shake -= dt; _o.rotation.z += Math.sin(G.time * 45) * e.shake * .12; } _o.scale.setScalar(sc); _o.updateMatrix(); e.inst.setMatrixAt(e.idx, _o.matrix); e.inst.instanceMatrix.needsUpdate = true; return;
  }
  if (e.m) { // small animals hop about
    e.m.root.visible = !e.gone; if (e.gone) return; e.hop = (e.hop || rr(0, 5)) - dt; if (e.hop < 0 && !e.dash && P.goal?.e !== e) { e.hop = rr(2, 6); e.dash = .4; e.dir = Math.atan2(e.hx - e.x, e.hz - e.z) + rr(-1.4, 1.4); } let mv = 0;
    if (e.dash > 0) { e.dash -= dt; const x = e.x + Math.sin(e.dir) * dt * 3.5, z = e.z + Math.cos(e.dir) * dt * 3.5; if (over.free(x, z)) { e.x = x; e.z = z; } e.rot = e.dir; mv = 1; } e.y = over.y(e.x, e.z); place3(e); animate(e.m, { move: mv, act: -1, rate: 1.6 }, G.time, dt); return;
  }
  if (!e.obj) return; e.obj.visible = !e.gone; if (e.nt === 'ore') { e.obj.visible = true; e.obj.scale.setScalar(lerp(e.obj.scale.x, e.gone ? .45 : 1.15, dt * 5)); }
  if (e.nt === 'fishspot') e.obj.children.forEach((c, i) => { const f = (G.time * .5 + i / 3) % 1; c.scale.setScalar(.3 + f * 1.6); c.material.opacity = (1 - f) * .8; });
}
function place3(e) { const y = e.y + (e.lift || 0); e.m.baseY = y; e.m.root.position.set(e.x, y, e.z); e.m.root.rotation.y = e.rot; }

// ---------- monsters, people and plants ----------
let nearFight = null, talkingTo = null;
function updateMob(e, dt) {
  const d = e.d, dist = Math.hypot(P.x - e.x, P.z - e.z);
  if (e.dead) { e.dead += dt * .6; if (e.dead < 1.6) { place3(e); animate(e.m, { dead: e.dead }, G.time, dt); } else e.m.root.visible = false;
    if (e.minion && e.dead > 2) { e.m.root.removeFromParent(); mobById.delete(e.mid); const i = e.area.ents.indexOf(e); if (i >= 0) e.area.ents.splice(i, 1); active = active.filter(o => o !== e); return; }
    if (e.back ? G.time >= e.back : e.dead > (d.boss ? 110 : e.area !== over ? 75 : 26) && dist > 9) reviveMob(e); return; }
  if (dist > 48) return seeStill(e, dist, dt); e.m.root.visible = true; scaleBoss(e, dt);
  const self = bossFrame(e, dt), S = styleOf(e); if (NET.puppet(e, dt)) { e.steps = null; return; } if (e.slow > 0) e.slow -= dt; const reach = (S.range || 1.5 + d.r) + .2;
  if (e.state === 'idle' && e.hp < e.max && G.time - (e.seen || 0) > 8) e.hp = Math.min(e.max, e.hp + e.max * dt * .25);
  if (e.state === 'fight') { nearFight = e; e.slamT -= dt;  }
  const mv = self ? !!e.leap : glide(e, dt, 10), n = e.steps ? e.steps.length - 1 : 0;
  if (e.act >= 0) { e.act += dt / (e.big ? 1.3 : .7); face(e, P.x, P.z, dt, 5); if (!e.big && !e.hitDone && e.act > .5) { e.hitDone = true; if (S.style !== 'melee') { sfx(S.style === 'magic' ? 'zap' : 'bow'); shoot(e, P, S.style === 'magic' ? S.bolt : null, d.boss, () => hurtHero(d.dmg, e, S.style), e.rot, d.boss ? 0 : flight(e, P, S.style)); } else if (dist < reach + 1.5) hurtHero(d.dmg, e, 'melee'); } if (e.act >= 1) e.act = -1; }
  else if (e.state === 'fight' && !mv) face(e, P.x, P.z, dt, 8);
  e.y = e.area.y(e.x, e.z); e.move = lerp(e.move, mv ? n > 1 ? .95 : .6 : 0, Math.min(1, dt * 10)); place3(e);
  if (e.flash > 0) { if (!e.fl) { e.fl = 1; flinch(e.m); } e.flash -= dt; } else e.fl = 0;
  if (!e.m.still) animate(e.m, { move: e.move, act: e.act, verb: 'attack', dead: 0, rate: n > 2 ? 1.3 : n > 1 ? 1 : .62 }, G.time, dt);
}
function mobTick(e, mobs) { // what a monster decides, once every tick
  const d = e.d, A = e.area, [hx, hz] = endOf(P), dist = Math.hypot(hx - e.x, hz - e.z), S = styleOf(e), reach = (S.range || 1.5 + d.r) + .2; if (dist > 48 || e.leap || e.away > 0 || e.frozen) return; if (d.still) { e.hp = e.max; e.x = e.hx; e.z = e.hz; if (G.time - (e.seen || 0) > 4) e.state = 'idle'; return; }
  const same = (a, b) => Math.floor(a[0]) === Math.floor(b[0]) && Math.floor(a[1]) === Math.floor(b[1]), taken = p => same(p, [hx, hz]) || mobs.some(o => o !== e && !o.dead && same(p, endOf(o)));
  const step = n => { const st = [[e.x, e.z]]; for (let i = 0; i < n; i++) { const p = nextTile(e, ...st[st.length - 1]); if (!p) break; if (taken(p)) { e.path = []; break; } st.push(p); } if (st.length > 1) e.steps = st; };
  if (e.state === 'idle') { e.wait -= TICK; if (e.wait <= 0 && !e.path.length) { e.wait = rr(3, 9); const a = rr(0, 6.3), r = rr(1, 4), x = e.hx + Math.sin(a) * r, z = e.hz + Math.cos(a) * r; if (A.free(x, z)) e.path = A.path(e.x, e.z, x, z, 1500, true); } step(1);
    if (!d.passive && !d.waits && !P.dead && !P.roof && !(e.calm > G.time) && dist < (d.boss ? 10 : 6.8) && (d.boss || d.lvl * 2 >= combatLvl() && !usedTo() && mayFight(e)) && A.clear(e.x, e.z, hx, hz)) { e.state = 'fight'; e.path = []; if (d.boss) sfx('roar'); } return; }
  if (e.state === 'back') { e.hp = Math.min(e.max, e.hp + e.max * TICK * .5); if (!e.path.length) { if (Math.hypot(e.x - e.hx, e.z - e.hz) < 1.5) { e.state = 'idle'; return; } e.path = A.path(e.x, e.z, e.hx, e.hz, 60000, true); if (!e.path.length) { e.x = e.hx; e.z = e.hz; } } step(3); return; }
  if (P.dead || P.roof || Math.hypot(e.x - e.hx, e.z - e.hz) > (d.boss ? 42 : 22) || dist > (d.boss ? 27 : 20)) { e.state = 'back'; e.path = []; e.act = -1; return; }
  e.cool = Math.max(0, (e.cool || 0) - 1); if (e.act >= 0) return;
  if (FIGHTS[e.kind]) { if (bossThink(e, dist, hx, hz)) return; } else if (d.slam && e.slamT <= 0 && dist < 9) { const k = e.half ? .75 : 1; e.slamT = d.slam[0] * k + 1.2; slam(hx, hz, d.slam[1], 2.4, d.slam[2], e); NET.slam(e, hx, hz, d.slam[1], 2.4, d.slam[2]); if (e.half) for (let i = 0; i < 2; i++) slam(hx + rr(-5, 5), hz + rr(-5, 5), d.slam[1] * .8, 3, d.slam[2], e); e.act = 0; e.big = true; e.cool = Math.max(e.cool, 3); sfx('roar'); return; }
  const over1 = dist < .8 || mobs.some(o => o !== e && !o.dead && same([e.x, e.z], endOf(o))); if (over1) { const o = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [Math.floor(e.x) + .5 + a, Math.floor(e.z) + .5 + b]).filter(p => A.free(...p) && !taken(p)); if (o.length) { e.steps = [[e.x, e.z], pick(o)]; return; } }
  const side = S.style === 'melee' && !S.range && !d.boss && d.r < 1; if ((side ? beside(e.x, e.z, hx, hz) : dist <= reach) && (S.style === 'melee' ? A.sees(e.x, e.z, hx, hz, 0) : dist < 2.5 || A.clear(e.x, e.z, hx, hz))) { e.path = []; if (e.cool <= 0) { if (!mayFight(e)) { e.state = 'back'; e.calm = G.time + 4; return; } foeSwing(e); e.swung = G.time; e.act = 0; e.big = false; e.hitDone = false; e.cool = d.ticks; } return; }
  const around = ([x, z]) => { const cx = Math.floor(x) + .5, cz = Math.floor(z) + .5, now = Math.hypot(cx - hx, cz - hz); let best = null, bd = now - .05; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { if (!i && !j) continue; const p = [cx + i, cz + j], q = Math.hypot(p[0] - hx, p[1] - hz); if (q < bd && A.free(...p) && (!i || !j || (A.free(cx + i, cz) && A.free(cx, cz + j))) && !taken(p)) { bd = q; best = p; } } return best; }; // step round another monster instead of queueing behind it
  if (e.bound > G.time) { e.path = []; return; } if (e.slow > 0 && G.tickN % 2) return; const dumb = !(d.boss || d.raid || e.minion); if (!dumb) { const at = A.cell(hx, hz); if (!e.path.length || e.at !== at) { e.path = A.path(e.x, e.z, hx, hz, 2500, true); e.at = at; } } else e.path = []; const st = [[e.x, e.z]]; for (let i = 0; i < d.tiles; i++) { const l = st[st.length - 1]; let p = dumb ? plainStep(e, l, hx, hz, A, taken) : nextTile(e, ...l); if (!p && dumb) p = mobs.some(o => o !== e && !o.dead && Math.hypot(o.x - l[0], o.z - l[1]) < 1.6) ? around(l) : null; if (!p) break; if (taken(p)) { e.path = []; p = same(p, [hx, hz]) ? side ? plainStep(e, l, hx, hz, A, taken) : null : around(l); if (!p) break; } st.push(p); if (side ? beside(...p, hx, hz) : Math.hypot(p[0] - hx, p[1] - hz) <= reach - .3) break; } if (st.length > 1) { e.steps = st; e.stuckN = 0; } else if (dumb && G.time - (e.seen || 0) > 10 && (e.stuckN = (e.stuckN || 0) + 1) > 15) { e.stuckN = 0; e.state = 'back'; e.calm = G.time + 4; } // it cannot get to you and gives up
}
function updateNpc(e, dt) { const d = Math.hypot(P.x - e.x, P.z - e.z); if (e.rot0 === undefined) e.rot0 = e.rot; if (d < 5) face(e, P.x, P.z, dt, 4); else e.rot += Math.atan2(Math.sin(e.rot0 - e.rot), Math.cos(e.rot0 - e.rot)) * dt * 2; place3(e); const work = e.id === 'bram' && d > 5; animate(e.m, { move: 0, look: d < 5 ? clamp(Math.atan2(Math.sin(Math.atan2(P.x - e.x, P.z - e.z) - e.rot), Math.cos(Math.atan2(P.x - e.x, P.z - e.z) - e.rot)), -.9, .9) : 0, talk: talkingTo === e, act: work ? (G.time * .9) % 1.6 < 1 ? (G.time * .9) % 1.6 : -1 : -1, verb: 'forge' }, G.time + e.x, dt); }
function travel(area, x, z) { G.area = area; over.root.visible = area === over; barrow.root.visible = area === barrow; hollow.root.visible = area === hollow; vault.root.visible = area === vault; deep.root.visible = area === deep; homeA.root.visible = area === homeA; if (area !== over) rideOff(); P.roof = P.vault = null; Object.assign(P, { x, z, y: area.y(x, z), path: [], goal: null, job: null, steps: null, make: null }); cam.x = x; cam.z = z; cam.y = P.y; lampPool.forEach(l => { l.src = null; l.intensity = 0; }); slams.splice(0).forEach(s => scene.remove(s.a, s.b)); clearZones(); P.held = P.slowT = 0; blendMood(1); actT = 0; G.fresh = 1; drawMap(); changed(); }
function lightLamp() {
  take('ember', 1); G.stage = 10; addSkill('fire', 1500); cam.cine = 6; lampTower.flame.visible = true; sfx('lamp'); banner('The Lamp of Wickmere is lit', 'Morning comes back to the hills');
  for (let i = 0; i < 6; i++) setTimeout(() => burst(0, groundY(0, 18) + 7, 18, pick(['#ffd45a', '#ff9a2e', '#fff3c4']), 40, 8), i * 450); changed(); save();
}

// ---------- loop ----------
const ray = new THREE.Raycaster(), mouse = { x: 0, y: 0, over: false }, _a = new V3(), _b = new V3();
function aim() { ray.setFromCamera(_a.set(mouse.x / innerWidth * 2 - 1, 1 - mouse.y / innerHeight * 2, 0), camera); }
function pickEntity() {
  let best = null, bd = 1e9; const o = ray.ray.origin, g = pickGround(), gd = g ? _b.set(g[0], g[2], g[1]).distanceTo(o) : 1e9;
  for (const e of ents.here) { if (e.dead || e.gone || (e.when && !e.when()) || Math.abs(e.x - P.x) > 58) continue; const r = Math.max(e.r * (e.type === 'mob' ? 1.35 : 1.05), TOUCH ? .75 : 0), d2 = ray.ray.distanceSqToSegment(new V3(e.x, e.y + r * .6, e.z), new V3(e.x, e.y + Math.max(e.h - r * .5, r), e.z)); if (d2 < r * r) { const d = Math.hypot(e.x - o.x, e.y - o.y, e.z - o.z) - (e.type === 'mob' ? 2 : e.type === 'npc' || e.type === 'folk' ? 1.5 : e.type === 'loot' ? 1.2 : 0) + (e.type === 'node' && e.nt === 'tree' ? 2.5 : 0); if (d < bd && d < gd + 6) { bd = d; best = e; } } }
  return best;
}
function pickGround() { const o = ray.ray.origin, d = ray.ray.direction; if (G.area !== over) { if (d.y >= 0) return null; const t = -o.y / d.y; return [o.x + d.x * t, o.z + d.z * t, 0]; } let p = 0; for (let t = 2; t < 320 && (d.y < 0 || t < 40); t += Math.max(.5, t * .006)) { const x = o.x + d.x * t, z = o.z + d.z * t; if (o.y + d.y * t < over.y(x, z)) { let a = p, b = t; for (let i = 0; i < 8; i++) { const m = (a + b) / 2; o.y + d.y * m < groundY(o.x + d.x * m, o.z + d.z * m) ? b = m : a = m; } return [o.x + d.x * b, o.z + d.z * b, o.y + d.y * b]; } p = t; } return null; }
let hovered = null;
function clickWorld() {
  if (G.paused || P.dead || P.vault && !P.roof) return; aim(); const e = pickEntity(); if (P.roof) return roofClick(e); if (e) return aimAt(e); walkTo();
}
function aimAt(e, verb) {
  if (P.roof) return roofClick(e);
  if (e.tap && !verb && e.tap(e) !== false) return; // things in the guild halls that react at once
  { if (P.goal?.e !== e || verb) { P.goal = { e, verb }; P.make = null; P.path = []; if (P.job?.act !== 'attack' && P.job?.act !== 'spin') P.job = null; stepNow(); } clickMark(e); }
}
function walkTo() {
  if (P.roof) return roofClick();
  const g = pickGround(); if (!g) return; if (P.job?.act !== 'spin') P.job = null; P.goal = P.make = null; if (!P.job && !(P.held > G.time) && G.area.free(P.x, P.z)) P.steps = null; P.path = G.area.path(...endOf(P), g[0], g[1]); stepNow();
  const end = P.path[P.path.length - 1]; if (end) clickMark(null, ...end);
}
function updateCamera(dt) {
  if (FILM) return filmCam(dt);
  if (keys.ArrowLeft || keys.KeyQ) { cam.yaw -= dt * 1.9; cam.north = false; } if (keys.ArrowRight || keys.KeyE) { cam.yaw += dt * 1.9; cam.north = false; } if (cam.north) { const a = Math.atan2(Math.sin(-cam.yaw), Math.cos(-cam.yaw)); cam.yaw += a * Math.min(1, dt * 9); if (Math.abs(a) < .004) { cam.yaw = 0; cam.north = false; } } if (keys.ArrowUp) cam.pitch += dt; if (keys.ArrowDown) cam.pitch -= dt;
  cam.pitch = clamp(cam.pitch, cam.near ? .06 : .38, 1.35); cam.dist = clamp(cam.dist, cam.near ? 3.2 : 8, CAMOUT); let k = 1 - Math.exp(-dt * 9);
  let tx_ = P.x, tz_ = P.z, ty = P.y + 1.2, dist = Math.min(cam.dist, camMax()), pitch = cam.pitch;
  if (!G.started) { cam.yaw += calm ? 0 : dt * .05; tx_ = 1; tz_ = 20; ty = 3; dist = 25; pitch = .4; }
  if (cam.cine > 0) { cam.cine -= dt; tx_ = 0; tz_ = 18; ty = 6; dist = 24; pitch = .3; k = 1 - Math.exp(-dt * 2); }
  cam.x = lerp(cam.x, tx_, k); cam.z = lerp(cam.z, tz_, k); cam.y = lerp(cam.y, ty, k); cam.d = lerp(cam.d ?? dist, dist, k); cam.p = lerp(cam.p ?? pitch, pitch, k); cam.shake = Math.max(0, cam.shake - dt * 1.6);
  const s = calm ? 0 : cam.shake * .35, x = cam.x + Math.sin(cam.yaw) * Math.cos(cam.p) * cam.d, z = cam.z + Math.cos(cam.yaw) * Math.cos(cam.p) * cam.d; let y = cam.y + Math.sin(cam.p) * cam.d; if (G.area === over) y = Math.max(y, groundY(clamp(x, -298, EAST - 2), clamp(z, -298, 298)) + 1.5);
  camera.position.set(x + rr(-s, s), y + rr(-s, s), z + rr(-s, s)); camera.lookAt(cam.x, cam.y, cam.z); SKY.position.copy(camera.position); TIMEU.value = calm ? 0 : G.time % 1000;
  sun.target.position.set(Math.round(cam.x), cam.y, Math.round(cam.z)); seeShade();
}
function tick(dt) {
  if (G.hold && G.started) return;
  G.time += dt; if (G.started && !G.paused) G.playtime += dt; const go = !G.paused || !G.started;
  questTick(dt); if (go) { nearFight = null; refresh(dt); if (G.started) { runTicks(dt); if (!G.paused) keyWatch(); } tickMarket(dt); for (const e of [...ents.here]) e.type === 'mob' ? G.started && updateMob(e, dt) : e.type === 'node' ? updateNode(e, dt) : e.type === 'npc' ? updateNpc(e, dt) : e.type === 'folk' ? updateFolk(e, dt) : e.type === 'peer' ? NET.move(e, dt) : e.chest && (e.obj.lid.rotation.x = lerp(e.obj.lid.rotation.x, G.flags[e.id] ? -1.9 : 0, dt * 6)); updateHero(dt); hallTick(dt); huntTick(dt); updateSlams(dt); updateZones(dt); raidTick(dt); updateLoot(dt); updateShots(dt); updateWorld(dt);
    if (G.stage === 6 && count('key')) { advance(7, 60); log('You have the barrow key. The door is far to the north.', '#ffe08a'); }
    if (G.stage === 7 && nearFight?.kind === 'king') { G.stage = 8; changed(); }
    if ((G.stage === 8 || G.stage === 7) && count('ember')) advance(9, 80); }
  if (!go) { refresh(dt); for (const p of NET.players()) if (p.area === G.area) NET.move(p, dt); }
  NET.tick(dt); if (go) socialTick(dt); updateBits(dt); blendMood(Math.min(1, dt * .7)); updateLamps(dt); updateCamera(dt);
  // rings and the quest marker
  const T = P.goal?.e; targetRing.visible = !!T; if (T) { targetRing.material.color.set(T.type === 'mob' ? '#ff5a48' : '#ffd45a'); targetRing.position.set(T.x, T.y + .1, T.z); targetRing.scale.setScalar(T.r + .35); }
  if (mouse.over && G.started && !G.paused) { aim(); hovered = pickEntity(); } else hovered = null;
  hoverRing.visible = !!hovered && hovered !== T; if (hovered) { hoverRing.position.set(hovered.x, hovered.y + .1, hovered.z); hoverRing.scale.setScalar(hovered.r + .3); }
  tileTick(dt);
  beacon.visible = onWay() && G.started; if (beacon.visible) { const w = G.wps[G.track]; beacon.position.set(w.x, groundY(w.x, w.z), w.z); beacon.material.opacity = .26 + Math.sin(G.time * 3) * .07; if (Math.hypot(P.x - w.x, P.z - w.z) < 5) { log(`You reached your waypoint: ${w.n}.`, '#7fe8ff'); sfx('quest'); G.wps.splice(G.track, 1); G.track = null; changed(); } }
  overhead.visible = !!guardIcon(); if (overhead.visible) { overhead.material.map = guardTex(guardIcon()); overhead.position.set(P.x, P.y + 2.75 + Math.sin(G.time * 2.4) * .05, P.z); }
  const q = goalAt(); marker.visible = !!q && G.started; if (q) { const tall = q === AT.lamp ? 10 : q === AT.gate ? 6.4 : 3.1; marker.position.set(q[0], G.area.y(q[0], q[1]) + tall + Math.sin(G.time * 3) * .15, q[1]); marker.rotation.y = G.time * 2; }
  lampTower.flame.scale.set(1 + Math.sin(G.time * 11) * .05, 1 + Math.sin(G.time * 8) * .09, 1);
}
let last = 0, stopped = false;
function frame(now) { if (stopped) return; requestAnimationFrame(frame); if (TOUCH && now - last < 12) return; gfxWatch(now - last); const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; if (G.tk !== undefined) { let d = (Date.now() % 600) / 1000 - G.tk; if (d > .3) d -= .6; if (d < -.3) d += .6; G.tk = Math.max(0, G.tk + clamp(d * dt, -dt * .15, dt * .15)); } tick(dt); drawHud(dt); renderer.render(scene, camera); }
// ---------- how much the computer has to draw ----------
const GFXQ = { high: ['High', 1.75, 2048, 1], mid: ['Medium', 1.15, 1536, .75], low: ['Low', .8, 1024, .45] }, GFX = { set: 'auto', now: 'high', t: 0, n: 0 };
function gfxUse(q) { GFX.now = q; const [, p0, sh] = GFXQ[q], pr = TOUCH ? { high: 1.75, mid: 1.4, low: 1 }[q] : p0; sun.castShadow = q !== 'low'; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75) * Math.min(1, pr / Math.min(devicePixelRatio || 1, 1.75))); if (sun.shadow.mapSize.x !== sh) { sun.shadow.mapSize.set(sh, sh); sun.shadow.map?.dispose(); sun.shadow.map = null; } resize(); actT = 0; }
function gfxPick(v) { GFX.set = GFXQ[v] ? v : 'auto'; pref('gfx', GFX.set); GFX.t = GFX.n = 0; gfxUse(GFX.set === 'auto' ? TOUCH ? 'mid' : 'high' : GFX.set); }
function gfxWatch(ms) { if (GFX.set !== 'auto' || GFX.now === 'low' || !G.started || document.hidden || ms > 400) return; GFX.t += ms; GFX.n++; if (GFX.t < 5000) return; const fps = GFX.n / GFX.t * 1000; GFX.t = GFX.n = 0; if (fps < 38) { GFX.slow = (GFX.slow || 0) + 1; if (GFX.slow > 1) { GFX.slow = 0; gfxUse(GFX.now === 'high' ? 'mid' : 'low'); log(`The game was running slowly, so the graphics are now set to ${GFXQ[GFX.now][0].toLowerCase()}. You can change that in the menu.`, '#cdbcc9'); } } else GFX.slow = 0; }
const gfxHtml = () => `<h3>Graphics</h3><div class="row" id="gfxR">${[['auto', 'Automatic'], ...Object.entries(GFXQ).map(([k, v]) => [k, v[0]])].map(([k, t]) => `<button data-gfx="${k}" aria-pressed="${GFX.set === k}">${t}</button>`).join('')}</div><p class="gap">${GFX.set === 'auto' ? `Picks what runs smoothly on this computer. Right now: ${GFXQ[GFX.now][0].toLowerCase()}.` : 'Lower settings run faster on older computers.'}</p>`;
function gfxOn() { $('gfxR').querySelectorAll('button').forEach(b => { b.onclick = () => { gfxPick(b.dataset.gfx); b.blur(); PANELS.menu.draw(); }; }); }
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 1 ? 54 : 42; camera.updateProjectionMatrix(); }
