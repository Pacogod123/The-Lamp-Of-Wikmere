// Art trial: monsters and animals made by an artist (mobdata.js), in place of the ones built from code.
// The old model is still made and still moves, unseen, because fights, pets and riding use its parts. The new body follows what it does.
const MOBREADY = Promise.all(Object.entries(MOBDATA.tex).map(([k, url]) => new Promise(ok => {
  const im = new Image(), t = ART.tex[k] = new THREE.Texture(im); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (!/_[ng]$/.test(k)) t.colorSpace = THREE.SRGBColorSpace; im.onload = im.onerror = () => { t.needsUpdate = true; ok(); }; im.src = litePic(k, url);
}))); liteTag(MOBDATA.mesh); Object.assign(ARTDATA.rest, MOBDATA.rest);
const MOBM = { q: new THREE.Quaternion(), m: new THREE.Matrix4(), v: new THREE.Vector3(), one: new THREE.Vector3(1, 1, 1) };

const mobQuiet = f => { const s = seed; try { return f(); } finally { seed = s; } }; // new models must not use up the world's random numbers

// ---------- monsters with two legs: they share the people's 22 bones, so they share the movements too ----------
const mobTall = { Hellwarden: 2.26, Imp: 1.68, Lycan: 1.98, Puglin: .93, Skeleton: 1.78, Tidebreaker: 2.6, Ape: 1.8 };
const mobWide = { Tidebreaker: .3, Hellwarden: .16, Puglin: .12, Lycan: .1, Ape: .1 }; // broad bodies hold their arms further out
function mobGeo(base, parts) { // body, armour and weapon as one shape
  const key = 'mob' + base + parts; if (ART.geo[key]) return ART.geo[key]; const l = parts.map(p => artGeo(MOBDATA.mesh[base + '_' + p][0])), g = new THREE.BufferGeometry(), n = l.reduce((a, q) => a + q.attributes.position.count, 0), idx = [];
  for (const [k, w, T] of [['position', 3, Float32Array], ['normal', 3, Int8Array], ['uv', 2, Float32Array], ['skinIndex', 4, Uint8Array], ['skinWeight', 4, Uint8Array]]) { const a = new T(n * w); let o = 0; for (const q of l) { a.set(q.attributes[k].array, o); o += q.attributes[k].array.length; } g.setAttribute(k, new THREE.BufferAttribute(a, w, k === 'normal' || k === 'skinWeight')); }
  let o = 0; for (const q of l) { for (const i of q.index.array) idx.push(i + o); o += q.attributes.position.count; } g.setIndex(idx); return ART.geo[key] = g;
}
function mobMat(base, v, o = {}) { // one of the artist's three colourings, if wanted dyed on top
  const key = `mob${base}${v}${o.tint || ''}${o.glow || ''}${o.ghost || ''}`; if (ART.mat[key]) return ART.mat[key]; const T = ART.tex, e = T[base + v + '_e'] || T[base + '_e'], m = polish(new THREE.MeshLambertMaterial({ map: T[base + v], normalMap: T[base + '_n'], side: THREE.DoubleSide }));
  if (e) { m.emissiveMap = e; m.emissive = new THREE.Color(o.glow || '#ffffff'); m.emissiveIntensity = 1.5; } m.color.setScalar(1.35); if (o.tint) m.color.multiply(new THREE.Color(o.tint)); if (o.ghost) { m.transparent = true; m.opacity = o.ghost; } return ART.mat[key] = m;
}
const MOBRIG = {}; function mobRig(base) {
  if (MOBRIG[base]) return MOBRIG[base]; const rig = artRig(base), R = MOBDATA.rest[base], X = MOBDATA.extra[base], one = b => new THREE.Matrix4().compose(new THREE.Vector3(...R[b][0]), new THREE.Quaternion(...R[b][1]), MOBM.one);
  return MOBRIG[base] = { rig, inv: [...rig.inv, ...X.map(([b]) => one(b).invert())], tail: X.map(([b, p]) => { const l = one(p).invert().multiply(one(b)), t = new THREE.Vector3(), q = new THREE.Quaternion(); l.decompose(t, q, new THREE.Vector3()); return [p, t, q]; }) };
}
function mobBody(m, o) { // o: b which monster, v colouring, p parts, h how tall, keep what is held from the old model, crown, wings
  const M = mobRig(o.b), { rig } = M, S = o.h / mobTall[o.b] / m.root.scale.x, body = new THREE.Group(), bones = M.inv.map(() => new THREE.Bone()), id = {};
  if (m.art) { m.root.remove(m.art.body); m.art = null; } bones.forEach((b, i) => { if (i < 22) { b.position.copy(rig.loc[i]); (rig.par[i] < 0 ? body : bones[rig.par[i]]).add(b); id[ARTDATA.bones[i]] = b; } else { const [p, t, q] = M.tail[i - 22]; b.position.copy(t); b.quaternion.copy(q); b.rest = q; id[p].add(b); id[MOBDATA.extra[o.b][i - 22][0]] = b; } });
  const sk = new THREE.Skeleton(bones, M.inv), me = new THREE.SkinnedMesh(mobGeo(o.b, o.p), mobMat(o.b, o.v, o)); me.castShadow = me.receiveShadow = true; me.bind(sk, new THREE.Matrix4()); me.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, mobTall[o.b] * .5, 0), mobTall[o.b] * 1.15); body.add(me); body.scale.setScalar(S);
  const fist = new THREE.Group(), left = new THREE.Group(); body.add(fist, left); fist.scale.setScalar(1 / S); left.scale.setScalar(1 / S); fist.add(m.grip); m.grip.position.set(0, -.07, .02); left.add(m.off); m.off.position.set(.1, .06, .02); m.grip.visible = m.off.visible = !!o.keep; if (o.keep) m.grip.scale.setScalar(o.keep);
  m.h0 ??= m.hips.position.y; m.root.remove(m.hips); m.root.add(body); m.art = { body, bones, rig, fist, left, S, Q: rig.pos.map(() => new THREE.Quaternion()), mob: o.b, hits: o.hits, wide: mobWide[o.b] || 0, tails: bones.slice(22), id, mesh: me };
  if (o.wings && m.flaps) { const w = mobOn(m, 'spine_03', new THREE.Group(), 0, 0, -.05, 1 / S * (o.wings === 1 ? 1 : o.wings)); w.add(...m.flaps); m.flaps.forEach(f => { f.position.y = .05; }); }
  if (o.crown) { const c = artCrown(), y = MOBDATA.rest[o.b].Head[0][1]; mobOn(m, 'Head', c, ...o.crown); } artSync(m); return m;
}
function mobOn(m, bone, obj, x, y, z, s = 1) { // hangs something on a joint. x, y, z: from the joint, as seen when standing with the arms out
  const i = ARTDATA.bones.indexOf(bone), g = new THREE.Group(), q = m.art.rig.rot[i].clone().invert(); g.quaternion.copy(q); g.position.set(x, y, z).applyQuaternion(q); g.scale.setScalar(s); g.add(obj); m.art.bones[i].add(g); return g;
}
const SKSWORD = ['Body', 'Greaves', 'Helm', 'Sword'], SKAXE = ['Body', 'Greaves', 'HelmHorns', 'Pauldron', 'Axe'], HELLALL = ['Body', 'Cuisses', 'Gorget', 'Hips', 'Pauldrons', 'Skull', 'Sword', 'Torso'], CLAWS = ['slash', 'cross'], CAST = ['cast'], SWING = ['slash'], BLOWS = ['smash', 'cross'];
const MOBART = { // which of the artist's monsters stands in for which of the game's. Anything not named here keeps its old look for now
  hob: { b: 'Puglin', v: 1, p: ['Body', 'Tusks', 'Stick'], h: 1.3, hits: SWING }, rotmaw: { b: 'Puglin', v: 2, p: ['Body', 'Tusks'], h: 2.3, hits: BLOWS },
  imp: { b: 'Imp', v: 1, p: ['Body', 'Chains', 'Mace', 'Shorts', 'SpikedCollar'], h: 1.5, hits: SWING, wings: 1 }, stormling: { b: 'Imp', v: 3, p: ['Body', 'Chains', 'Shorts'], h: 1.5, hits: CAST, wings: 1 }, gargoyle: { b: 'Imp', v: 1, p: ['Body', 'Shorts'], h: 2.2, hits: CAST, wings: 1.1, stone: '#b4aec0' }, stoneskin: { b: 'Imp', v: 1, p: ['Body', 'Shorts', 'SpikedCollar'], h: 2.5, hits: BLOWS, wings: 1.1, stone: '#9db09a' },
  skeleton: { b: 'Skeleton', v: 1, p: SKSWORD, h: 1.9, hits: SWING }, king: { b: 'Skeleton', v: 1, p: ['Body', 'Greaves', 'Pauldron'], h: 3.3, hits: ['smash'], keep: .7, crown: [0, .125, .03, .92] }, husk: { b: 'Skeleton', v: 2, p: ['Body', 'Greaves', 'Pauldron', 'Axe'], h: 1.95, hits: SWING }, drowned: { b: 'Skeleton', v: 3, p: SKSWORD, h: 1.95, hits: SWING }, vblade: { b: 'Skeleton', v: 3, p: SKAXE, h: 2.1, hits: SWING },
  ape: { b: 'Ape', v: 1, p: ['Body', 'Hair', 'Eyes'], h: 2.1, hits: CLAWS },
  mummy: { b: 'Skeleton', v: 1, p: ['Body'], h: 1.95, hits: CLAWS, stone: '#e6d4a4' }, pharaoh: { b: 'Skeleton', v: 1, p: ['Body', 'Pauldron', 'Greaves'], h: 3.3, hits: CAST, stone: '#e8c878', crown: [0, .125, .03, .92] },
  troll: { b: 'Tidebreaker', v: 2, p: ['Body'], h: 3.1, hits: BLOWS, tint: '#dff4ff' }, ogre: { b: 'Tidebreaker', v: 1, p: ['Body'], h: 2.8, hits: BLOWS }, golem: { b: 'Tidebreaker', v: 1, p: ['Body'], h: 2.7, hits: BLOWS, stone: '#d9b06a' }, crystalgolem: { b: 'Tidebreaker', v: 2, p: ['Body'], h: 2.9, hits: BLOWS, stone: '#a9b4ff', gems: '#c9b2ff' }, colossus: { b: 'Tidebreaker', v: 3, p: ['Body'], h: 5.4, hits: BLOWS, stone: '#b9a4ff', gems: '#e0c8ff' }, ironhide: { b: 'Tidebreaker', v: 2, p: ['Body'], h: 4, hits: BLOWS, stone: '#aab2c4' },
  admiral: { b: 'Tidebreaker', v: 1, p: ['Body', 'Anchor'], h: 3, hits: ['smash'] }, warden: { b: 'Tidebreaker', v: 2, p: ['Body', 'Anchor'], h: 3.8, hits: ['smash'] }, forgeguard: { b: 'Tidebreaker', v: 3, p: ['Body'], h: 2.9, hits: BLOWS }, ignarok: { b: 'Tidebreaker', v: 3, p: ['Body', 'Anchor'], h: 5.2, hits: ['smash'], tint: '#ffc0a0' },
  yeti: { b: 'Lycan', v: 3, p: ['Body'], h: 3, hits: CLAWS, tint: '#f4faff' }, frostmaw: { b: 'Lycan', v: 3, p: ['Body'], h: 4.6, hits: CLAWS }, frozengiant: { b: 'Lycan', v: 3, p: ['Body'], h: 4.2, hits: CLAWS, tint: '#a8d8ff' }, duskhorror: { b: 'Lycan', v: 1, p: ['Body'], h: 2.5, hits: CLAWS },
  cinderknight: { b: 'Hellwarden', v: 1, p: HELLALL, h: 2.3, hits: SWING }, ashrevenant: { b: 'Hellwarden', v: 1, p: HELLALL, h: 2.7, hits: SWING, tint: '#b48ae8', glow: '#c88aff' }, rimefang: { b: 'Lycan', v: 3, p: ['Body'], h: 2.4, hits: CLAWS, tint: '#8fc8ff' }, sandhusk: { b: 'Skeleton', v: 2, p: ['Body', 'Pauldron'], h: 2.1, hits: CLAWS, stone: '#d8b878' }
};
function mobStone(base, v, c) { // the same shape carved from one kind of stone
  const key = 'stone' + base + v + c; if (ART.mat[key]) return ART.mat[key]; const m = polish(new THREE.MeshLambertMaterial({ map: ART.tex[base + v], normalMap: ART.tex[base + '_n'], side: THREE.DoubleSide })), f = m.onBeforeCompile, U = { value: new THREE.Color(c) }, a = MOBDATA.avg[base + v], A = new THREE.Color(a[0] / 255, a[1] / 255, a[2] / 255).convertSRGBToLinear(), L = .62 / Math.max(.03, A.r * .3 + A.g * .59 + A.b * .11);
  m.onBeforeCompile = sh => { f(sh); sh.uniforms.uDye = U; sh.uniforms.uK = { value: +L.toFixed(2) }; sh.fragmentShader = 'uniform vec3 uDye;\nuniform float uK;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n diffuseColor.rgb = uDye * clamp(.28 + dot(diffuseColor.rgb, vec3(.3, .59, .11)) * uK, 0., 1.35);`); }; m.customProgramCacheKey = () => 'stone'; return ART.mat[key] = m;
}
for (const k in MOBART) if (MOBS[k]) { const f = MOBS[k].make, o = MOBART[k]; MOBS[k].make = () => {
  const old1 = f(); return mobQuiet(() => { const m = mobBody(old1, o); if (o.stone) m.art.mesh.material = mobStone(o.b, o.v, o.stone); if (o.gems) { const S = 1 / m.art.S; mobOn(m, 'spine_03', mesh([[-.42, .5, 0, .5], [.42, .5, 0, -.5], [-.2, .62, -.2, .2], [.2, .62, -.2, -.2], [0, .5, -.34, 0]].map(([x, y, z, r], i) => gem(.17 + (i % 2) * .05, i % 2 ? '#ffffff' : o.gems, x, y - .25, z, -.3, 0, r, .7, 2, .7)), true), 0, .1, -.1, 1.25); } return m; }); }; }

// ---------- ghosts: a hooded robe with nobody in it ----------
const GHOSTS = { gloamwisp: ['#8fc86a', '#f4ffa0'], wight: ['#5a6fb0', '#9ff5ff'], shrieker: ['#b8a4f0', '#ffffff'], icewraith: ['#a8d8ff', '#e8faff'], stormcaller: ['#8a7aff', '#ffe45a'], voidmote: ['#6a4ad0', '#e0b8ff'], whisper: ['#8f74f0', '#ffffff'], choir: ['#e8dcff', '#ffd45a'], hush: ['#7a48c0', '#ff8ae8'], facesshade: ['#c08af0', '#ffffff'], echoling: ['#7ae8c8', '#ffffff'], nightstalker: ['#4a3a80', '#ff5a8a'], unlit: ['#3a2464', '#ff9a3a'] };
function ghostMat(c) { // cloth you can see through, which fades away towards the ground
  const key = 'ghost' + c; if (ART.mat[key]) return ART.mat[key]; const m = polish(new THREE.MeshLambertMaterial({ map: ART.tex.Plaster, color: c, emissive: c, emissiveIntensity: .32, transparent: true, side: THREE.DoubleSide })), f = m.onBeforeCompile; m.customProgramCacheKey = () => 'ghost';
  m.onBeforeCompile = sh => { f(sh); sh.vertexShader = 'varying float vGh;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGh = position.y;'); sh.fragmentShader = 'varying float vGh;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.a = .9 * smoothstep(.3, 1., vGh);'); }; return ART.mat[key] = m;
}
const GHOSTIN = new THREE.MeshBasicMaterial({ color: '#0a0c16' });
function ghostBody(old1, [c, eye]) {
  const g = humanoid({ skin: '#10141f', hs: 0, top: c, robe: c, cape: c, hat: c, build: 1 }); wearBody(g, { kind: 'robe', tier: 'iron' }); g.root.scale.copy(old1.root.scale); const A = g.art; A.idle = 'channel'; A.ghost = 1; A.mob = 'ghost'; A.tails = []; A.hits = ['cast', 'cast'];
  A.body.traverse(o => { if (!o.isMesh || o.parent !== A.body) return; const n = o.material; const face = o === A.skull || o.geometry === A.face || (n.map && /Skin|Eye|Hair/.test(Object.keys(ART.tex).find(k => ART.tex[k] === n.map) || '')); o.material = face ? GHOSTIN : ghostMat(c); if (o === A.cape) o.visible = false; });
  { const h = new THREE.SkinnedMesh(artGeo(ARTDATA.mesh[A.kind][7]), ghostMat(c)); h.castShadow = true; h.frustumCulled = false; h.bind(A.sk, new THREE.Matrix4()); A.body.add(h); }
  mobOn(g, 'Head', mesh([ball(.021, eye, -.034, .1, .105, 0, 0, .3, 1.4, .75, .6), ball(.021, eye, .034, .1, .105, 0, 0, -.3, 1.4, .75, .6)], true), 0, 0, 0); const glow = old1.torso.children.filter(o => o.isMesh && o.material === GLOW); if (glow.length) { const q = new THREE.Group(); q.position.y = 1 / A.S; q.scale.setScalar(1 / A.S); q.add(...glow); A.body.add(q); }
  return g;
}
for (const k in GHOSTS) if (MOBS[k]) { const f = MOBS[k].make; MOBS[k].make = () => { const o = f(); return mobQuiet(() => ghostBody(o, GHOSTS[k])); }; }

// ---------- animals ----------
const FURCOL = { 3: '#2a2220', 4: '#1c1716', 5: '#0b0908', 6: '#e8e8e8', 7: '#d8c69c' }, FURGEO = {};
function furGeo(name, pal, glow) { // the shape once, the colours once for every coat
  if (MOBDATA.animal[name].tex) return artGeo(MOBDATA.animal[name].mesh);
  const key = name + JSON.stringify(pal) + glow; if (FURGEO[key]) return FURGEO[key]; const D = MOBDATA.animal[name], p = D.mesh; let b = FURGEO[name];
  if (!b) { b = FURGEO[name] = new THREE.BufferGeometry(); const a = new Uint16Array(artBytes(p.p)), pos = new Float32Array(p.n * 3); for (let i = 0; i < a.length; i++) pos[i] = p.po[i % 3] + a[i] * p.ps[i % 3]; b.setAttribute('position', new THREE.BufferAttribute(pos, 3)); b.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(artBytes(p.r)), 3, true)); b.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(artBytes(p.j)), 4)); b.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(artBytes(p.w)), 4, true)); b.setIndex(new THREE.BufferAttribute(new Uint16Array(artBytes(p.i)), 1)); b.c = new Uint8Array(artBytes(p.c)); }
  const g = new THREE.BufferGeometry(); for (const k in b.attributes) g.setAttribute(k, b.attributes[k]); g.setIndex(b.index); const C = {}, col = new Float32Array(p.n * 4), c = b.c; for (let k = 0; k < 8; k++) C[k] = pal[k] ? new THREE.Color(pal[k]) : D.pal[k] ? new THREE.Color(...D.pal[k]) : new THREE.Color(FURCOL[k] || '#888');
  for (let i = 0; i < p.n; i++) { const o = i * 6, h = c[o + 3], s = c[o + 4] / 200, q = i * 4; if (h) { const k = h === 5 || h === 6 ? 1 : s; col[q] = C[h].r * k; col[q + 1] = C[h].g * k; col[q + 2] = C[h].b * k; col[q + 3] = h === 5 && glow ? 2 : 0; } else { const t = c[o] + c[o + 1] + c[o + 2] || 1, P = b.attributes.position; if (pal.patch) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), w = Math.sin(x * 1.3 + z * 1.9 + 2) + Math.sin(y * 1.7 - z * .9) + Math.sin(z * 1.1 + x * 2.1 + 4) * .8, u = smooth(.1, .5, w); for (let j = 0; j < 3; j++) col[q + j] = lerp(C[0]['rgb'[j]], C[1]['rgb'[j]], Math.max(u, c[o + 1] / t)) * s; col[q + 3] = 1; continue; } for (let j = 0; j < 3; j++) col[q + j] = (C[0]['rgb'[j]] * c[o] + C[1]['rgb'[j]] * c[o + 1] + C[2]['rgb'[j]] * c[o + 2]) / t * s; col[q + 3] = 1; } }
  g.setAttribute('color', new THREE.BufferAttribute(col, 4)); return FURGEO[key] = g;
}
const furMat = () => ART.mat.fur ||= (() => { // brushed fur, laid on from three sides so it has no seams
  const m = polish(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })), f = m.onBeforeCompile, U = { value: ART.tex.Fur_g }; m.customProgramCacheKey = () => 'fur';
  m.onBeforeCompile = sh => { f(sh); sh.uniforms.uFur = U; sh.vertexShader = 'varying vec3 vRp, vRn;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRp = position; vRn = normal;'); sh.fragmentShader = 'varying vec3 vRp, vRn;\nuniform sampler2D uFur;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * step(1.5, vColor.a);').replace('#include <color_fragment>', `#include <color_fragment>
    { vec3 n = abs(vRn); n /= n.x + n.y + n.z; float leg = smoothstep(1.7, 1.2, vRp.y); vec2 side = mix(vec2(vRp.y + vRp.z * .35, vRp.z - vRp.y * .35), vec2(vRp.z, vRp.y), leg); float h = texture2D(uFur, side * .62).r * n.x + texture2D(uFur, vRp.xz * .62).r * n.y + texture2D(uFur, vRp.xy * .62).r * n.z, k = clamp(vColor.a, 0., 1.) * step(vColor.a, 1.5); diffuseColor.rgb *= mix(1., clamp((h - .5) * 2.4 + 1., .45, 1.6), k); }`); }; return m;
})();
function furBody(m, o) { // o: a which animal, s how big, pal colours, glow eyes that shine
  const D = MOBDATA.animal[o.a], body = new THREE.Group(), bones = D.bones.map(b => { const q = new THREE.Bone(); q.name = b.n; q.position.set(...b.t); q.quaternion.set(...b.q); q.scale.set(...b.s); return q; }); D.bones.forEach((b, i) => (b.p < 0 ? body : bones[b.p]).add(bones[i])); D.im ||= D.bones.map((_, i) => new THREE.Matrix4().fromArray(D.inv, i * 16));
  if (m.fur) m.root.remove(m.fur.body); const sk = new THREE.Skeleton(bones, D.im), me = new THREE.SkinnedMesh(furGeo(o.a, o.pal || {}, !!o.glow), D.kin ? kinMat(D, o) : D.tex ? mobMat(D.tex, 1, o) : furMat()); me.castShadow = me.receiveShadow = true; me.bind(sk, new THREE.Matrix4()); me.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, D.h * .5, .4), Math.max(D.mesh.ps[2] * 65535 * .72, D.h * .75)); body.add(me); body.scale.setScalar(o.s); body.position.z = -(o.z ?? .5) * o.s;
  m.h0 ??= m.hips.position.y; m.root.remove(m.hips); m.root.add(body); const N = bones.length, qs = () => Array.from({ length: N }, () => new THREE.Quaternion()); m.fur = { o, D, body, bones, s: o.s, Q: qs(), B: qs(), F: qs(), T: D.bones.map(b => [...b.t]), TB: D.bones.map(b => [...b.t]), TF: D.bones.map(b => [...b.t]), key: '', kt: Math.random() * 3, bl: 0, cyc: Math.random(), mesh: me };
  for (const c of [...m.torso.children]) c.visible = false; const i = D.back?.toFixed ? D.back : D.bones.findIndex(b => b.n === (D.tex ? 'spine.004' : 'Torso2')), g = new THREE.Group(), w = new THREE.Matrix4().copy(D.im[i]).multiply(new THREE.Matrix4().compose(new THREE.Vector3(0, (o.up ?? .62) / o.s, (o.z ?? .5)), new THREE.Quaternion(), new THREE.Vector3().setScalar(1 / o.s))); w.decompose(g.position, g.quaternion, g.scale); bones[i].add(g); g.add(m.torso); m.fur.back = bones[i]; // what the game hangs on the back later (saddles, crystals, spikes) still shows
  furSync(m, { move: 0, act: -1 }, 0, 0); return m;
}
function furAt(D, k, t, Q, T) { // the pose at one moment of a movement
  const c = D.clip[k]; if (!c.q) c.q = new Int16Array(artBytes(c.r)); const N = D.bones.length, f = clamp(t / c.d, 0, 1) * (c.n - 1), i = Math.min(c.n - 2, Math.floor(f)), k1 = f - i, k0 = 1 - k1, q = c.q; let a = i * N * 4, b = a + N * 4;
  for (let j = 0; j < N; j++, a += 4, b += 4) { const s = q[a] * q[b] + q[a + 1] * q[b + 1] + q[a + 2] * q[b + 2] + q[a + 3] * q[b + 3] < 0 ? -k1 : k1; Q[j].set(q[a] * k0 + q[b] * s, q[a + 1] * k0 + q[b + 1] * s, q[a + 2] * k0 + q[b + 2] * s, q[a + 3] * k0 + q[b + 3] * s).normalize(); const v = c.m[j], r = v || D.bones[j].t; for (let e = 0; e < 3; e++) T[j][e] = v ? v[i * 3 + e] * k0 + v[i * 3 + 3 + e] * k1 : r[e]; }
}
const furMix = (Q, T, B, U, k) => { for (let j = 0; j < Q.length; j++) { Q[j].slerp(B[j], k); for (let e = 0; e < 3; e++) T[j][e] = lerp(T[j][e], U[j][e], k); } };
function furSync(m, a, t, dt) {
  const A = m.fur, { D, Q, T, B, TB, F, TF, bones } = A, C = D.clip, r = m.root.position, L = A.last ||= r.clone(), mv = a.move || 0, size = A.s * m.root.scale.x, moved = Math.hypot(r.x - L.x, r.z - L.z) / Math.max(dt, .001); L.copy(r);
  const guess = mv * ((a.rate || 1) > 1 ? 5 : 1.8); A.sp = lerp(A.sp ?? guess, moved > .15 && moved < 16 ? moved : guess, 1 - Math.exp(-dt * 9)); const sp = A.sp / size, V = C.walk.v, R = C.run.v, run = smooth(V * 1.35, V * 2.3, sp);
  let key = a.dead > 0 ? 'death' : a.act >= 0 ? 'bite' : mv > .05 ? 'go' : m.ouch > .05 && (!D.tex || D.kin) ? 'hit' : 'rest'; const act = a.act >= 0 ? a.act : 0, jump = key !== A.key && A.key || key === 'bite' && act < A.act - .2; A.act = act;
  if (jump) { for (let j = 0; j < Q.length; j++) { F[j].copy(Q[j]); for (let e = 0; e < 3; e++) TF[j][e] = T[j][e]; } A.bl = 1; A.blT = key === 'bite' ? .1 : key === 'hit' ? .08 : key === 'death' ? .12 : .26; } if (key !== A.key) { A.kt = 0; A.key = key; A.rest = null; } A.kt += dt;
  if (key === 'death') furAt(D, 'death', A.kt * 1.2, Q, T); else if (key === 'bite') { const h = clamp(C.bite.hit, .3, .7) * C.bite.d; furAt(D, 'bite', act < .5 ? act * 2 * h : lerp(h, C.bite.d, act * 2 - 1), Q, T); } else if (key === 'hit') furAt(D, 'hit', (1 - m.ouch) * C.hit.d, Q, T);
  else if (key === 'go') { A.cyc = (A.cyc + dt * lerp(clamp(sp / V, .5, 2.4) / C.walk.d, clamp(sp / R, .6, 1.5) / C.run.d, run)) % 1; if (run < .99) furAt(D, 'walk', A.cyc * C.walk.d, Q, T); if (run > .01) { furAt(D, 'run', A.cyc * C.run.d, run < .99 ? B : Q, run < .99 ? TB : T); if (run < .99) furMix(Q, T, B, TB, run); } }
  else { // standing: looks about, sniffs the ground, and grazes if it is that sort of animal
    if (!A.rest || A.rt > C[A.rest].d) { if (A.rest) { for (let j = 0; j < Q.length; j++) { F[j].copy(Q[j]); for (let e = 0; e < 3; e++) TF[j][e] = T[j][e]; } A.bl = 1; A.blT = .5; } const q = Math.random(); A.rt = A.rest ? 0 : Math.random() * 2; A.rest = A.rest && C.eat && q < (/Wolf|Fox/.test(A.o.a) ? .08 : .4) ? 'eat' : q < (D.tex ? .9 : .7) ? 'idle' : 'idle2'; } A.rt += dt; furAt(D, A.rest, A.rt, Q, T); }
  if (A.bl > 0) { A.bl = Math.max(0, A.bl - dt / A.blT); furMix(Q, T, F, TF, smooth(0, 1, A.bl)); }
  for (let j = 0; j < Q.length; j++) { bones[j].quaternion.copy(Q[j]); bones[j].position.set(...T[j]); } A.body.rotation.z = key === 'death' ? 0 : -(m.lean || 0) * .5;
}
{ const a = animate; animate = (m, o, t, dt) => { // after the old movement: tails, and all animals
  if (m.art?.ghost) { // floats, leans into its flight, and is gone in a swirl
    const A = m.art, d = o.dead > 0 ? clamp(o.dead * 1.4, 0, 1) : 0, n = m.br || 1, mv = A.gm = lerp(A.gm || 0, o.move || 0, 1 - Math.exp(-dt * 5)); a(m, { ...o, move: 0, dead: 0 }, t, dt); A.body.position.y = .16 + Math.sin(t * 1.8 + n) * .08 + d * .8; A.body.rotation.x = mv * .28 + Math.sin(t * 1.3 + n) * .03; A.body.rotation.y = d ? A.body.rotation.y + dt * 8 : 0; A.body.scale.set(A.S * (1 - d * .95), A.S * (1 + d * .4), A.S * (1 - d * .95)); return;
  }
  a(m, o, t, dt); if (m.fur) return furSync(m, o, t, dt); const A = m.art; if (!A?.mob) return; const n = m.br || 0, mv = o.move || 0;
  A.tails.forEach((b, i) => { b.quaternion.copy(b.rest).multiply(MOBM.q.setFromAxisAngle(MOBM.v.set(0, 0, 1), Math.sin(t * (2 + mv * 4) + n - i * .7) * (.06 + mv * .05))); }); }; }
for (const [k, o] of [['treant', { a: 'Treant1', s: .5, z: 0, tint: '#c4a27c' }], ['guardian', { a: 'Treant2', s: .45, z: 0, tint: '#a8ffd0' }]]) { const f = MOBS[k].make; MOBS[k].make = () => furBody(f(), o); }
// which animal a beast from the code turns into, by the colour of its coat. Plain ones become a wolf in the same colours
const furTone = (c, k, w = '#ffffff') => '#' + new THREE.Color(c).lerp(new THREE.Color(k < 0 ? '#000000' : w), Math.abs(k)).getHexString();
const FURKIND = { '#d8a860': 'Fox', '#eef4f8': 'Lynx', '#f6fafc': 'Fox', '#e8682e': 'Fox', '#e0c088': 'Fox', '#4a4450': 'Fox', '#8a7460': 'Donkey', '#d98a3a': 'Lynx', '#fbfbff': 'Lynx', '#c8683a': 'Fox', '#a89078': 'Fox', '#8f86d8': 'Fox', '#2f2a38': 'Fox', '#d8582a': 'Fox', '#8a6a4a': 0, '#c9a24a': 0, '#9fb04a': 0, '#5f9a5a': 0, '#e8a03a': 0, '#e0402a': 0, '#7a9a4a': 0, '#dfe8f0': 'Ram', '#5a4ab0': 'Ram', '#3f8f8a': 0, '#efe6d8': 'Cow', '#a8774a': 'Stag' };
function furFor(o) {
  const c = o.color, d = o.dark, eye = o.eye || '#1a1210', glow = !/^#(1a1210|2a1d1a)$/.test(eye); let k = FURKIND[c]; if (k === 0) return null; if (!k) { if (o.boar || o.body && !o.steed || o.headParts && !o.steed) return null; k = o.steed ? 'Horse' : 'Wolf'; }
  if (k === 'Cow') return o.headParts ? { a: 'Cow', s: .28, z: 1, up: .7, pal: { 0: '#7a4a30', 1: '#f0e4d0', 4: '#d89a8c', patch: 1 } } : null; if (k === 'Stag') return { a: 'Stag', s: .36, z: 0, up: .5, pal: { 0: '#a8703c', 1: '#e8d6b4', 2: '#5e3a20', 7: '#6a5238' } };
  if (k === 'Horse') return { a: 'Horse', s: .3, z: 0, up: .72, pal: { 0: c, 1: furTone(c, .25), 2: o.steed, 4: furTone(d, -.2), 3: '#3a3230' } }; if (k === 'Donkey') return { a: 'Donkey', s: .3, z: .2, up: .6, pal: { 0: c, 1: '#d8cdbc', 2: d } }; if (k === 'Ram') return { a: 'Bull', s: .25, z: .8, up: .72, pal: { 0: c, 1: furTone(c, .3), 7: '#e8dcc0', 5: eye } };
  if (k === 'Lynx') return { a: 'Fox', s: .37, z: -.1, up: .6, glow, tail: .35, pal: { 0: c, 1: furTone(c, .55), 2: d, 5: eye } }; if (k === 'Fox') return { a: 'Fox', s: .37, z: -.1, up: .6, glow, pal: { 0: c, 1: furTone(c, .72, '#fff6ea'), 2: d, 5: eye } };
  return { a: 'Wolf', s: .4, z: -.1, up: .6, glow, pal: { 0: c, 1: furTone(c, .42), 5: eye } };
}
function furTry(m, o) { const f = furFor(o); if (!f) return m; furBody(m, f); if (f.tail) { const b = m.fur.bones.find(q => q.name === 'Tail2'); if (b) b.scale.setScalar(f.tail); } return m; }
{ const f = beast; beast = o => furTry(f(o), o); }
{ const f = buildInside; buildInside = () => { f(); for (const e of over.ents) if (e.m && !e.m.fur && e.type === 'node') { const o = e.kind === 'snowfox' ? { color: '#f6fafc', dark: '#c9d8e2' } : e.kind === 'emberfox' ? { color: '#e8682e', dark: '#5a2a20', eye: '#ffe08a' } : null; if (o) furTry(e.m, o); } }; }
const FURTOP = {}; function furTop(a) { // how high the middle of the back is, and half its width
  if (FURTOP[a]) return FURTOP[a]; const D = MOBDATA.animal[a], g = furGeo(a, {}, false), p = (D.tex ? g : FURGEO[a]).attributes.position; let y = 0, w = 0;
  if (D.kin) { const q = D.mesh.ps[2] * 65535 * .09; for (let i = 0; i < p.count; i++) if (Math.abs(p.getZ(i)) < q && Math.abs(p.getX(i)) < q * .6) y = Math.max(y, p.getY(i)); for (let i = 0; i < p.count; i++) if (Math.abs(p.getZ(i)) < q && p.getY(i) > y * .8) w = Math.max(w, Math.abs(p.getX(i))); return FURTOP[a] = [y, w]; } // these come in their own size
  for (let i = 0; i < p.count; i++) if (Math.abs(p.getZ(i)) < .45) { if (Math.abs(p.getX(i)) < .22) y = Math.max(y, p.getY(i)); } for (let i = 0; i < p.count; i++) if (Math.abs(p.getZ(i)) < .45 && p.getY(i) > y * .8) w = Math.max(w, Math.abs(p.getX(i))); return FURTOP[a] = [y, w];
}
{ // horses, and a rider who sits where the back really is
  const coats = { horse: ['#8a5530', '#3f2a20', '#2f2320'], dapple: ['#d4d6da', '#7f8794', '#f4f2ec'], pony: ['#f2e2c4', '#a87a50', '#e0b445'], steed: ['#4a42a0', '#231f4a', '#8fe8ff'] }, saddle = m => { // fitted to the back of this animal
    const [y, w] = furTop(m.fur.o.a), s = m.fur.s, Y = y * s - (m.fur.o.up ?? .62), W = w * s; for (const c of m.torso.children) c.visible = false;
    m.torso.add(mesh([ball(1, '#b8473a', 0, Y - .115, 0, 0, 0, 0, W * 1.06, .135, .2), ball(1, '#d9b45a', 0, Y - .122, 0, 0, 0, 0, W * 1.045, .13, .215), ball(1, '#7a3a2a', 0, Y - .01, 0, 0, 0, 0, W * .62, .045, .15), ball(1, '#5a2a1e', 0, Y + .02, .125, 0, 0, 0, W * .4, .042, .03), ball(1, '#5a2a1e', 0, Y + .02, -.14, 0, 0, 0, W * .55, .045, .035)])); return m; };
  for (const k in coats) if (MOUNTS[k]) { const f = MOUNTS[k].make; MOUNTS[k].make = () => { const m = f(), [c, d, mane] = coats[k]; furBody(m, furFor({ color: c, dark: d, steed: mane, eye: k === 'steed' ? '#8fe8ff' : undefined })); return mobQuiet(() => saddle(m)); }; }
  for (const k of ['stag', 'wolf', 'raptor', 'bear']) { const f = MOUNTS[k].make; MOUNTS[k].make = () => { const m = f(); return mobQuiet(() => saddle(m)); }; }
  const s = sit, at = new THREE.Vector3(), rest = D => D.rest ??= Array.isArray(D.back) ? D.back[1] : new THREE.Matrix4().copy(D.im[D.back?.toFixed ? D.back : D.bones.findIndex(b => b.n === 'spine.004')]).invert().elements[13]; sit = (m, mo, id, x, y, z, rot, move, dt) => { s(m, mo, id, x, y, z, rot, move, dt); if (!mo.fur) return; mo.root.updateMatrixWorld(true); mo.fur.back.getWorldPosition(at); const k = mo.fur.s * mo.root.scale.x; m.root.position.y = at.y + (furTop(mo.fur.o.a)[0] - rest(mo.fur.D)) * k - .94; };
}
