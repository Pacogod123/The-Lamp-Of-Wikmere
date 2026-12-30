// Art trial: draws the starting village with models made by an artist (CC0, by Quaternius) in place of the ones built from code.
// It only changes looks. The world is built exactly as before, and afterwards the models near Wickmere are swapped.
const ART = { geo: {}, mat: {}, tex: {}, r: 105, at: [0, 18], tris: 0 };
const artBytes = s => typeof s !== 'string' ? s : Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
const ARTREADY = Promise.all(Object.entries(ARTDATA.tex).map(([k, url]) => new Promise(ok => {
  const im = new Image(), t = ART.tex[k] = new THREE.Texture(im); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (!k.endsWith('_n')) t.colorSpace = THREE.SRGBColorSpace;
  im.onload = im.onerror = () => { t.needsUpdate = true; ok(); }; im.src = litePic(k, url);
})));
function artGeo(p) { // small whole numbers back into a shape
  if (p.g) return p.g; liteCut(p); const g = new THREE.BufferGeometry(), a = new Uint16Array(artBytes(p.p)), u = new Uint16Array(artBytes(p.u)), pos = new Float32Array(p.n * 3), uv = new Float32Array(p.n * 2);
  for (let i = 0; i < a.length; i++) pos[i] = p.po[i % 3] + a[i] * p.ps[i % 3]; for (let i = 0; i < u.length; i++) uv[i] = p.uo[i % 2] + u[i] * p.us[i % 2];
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(artBytes(p.r)), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (p.j) { g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(artBytes(p.j)), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(artBytes(p.w)), 4, true)); }
  const ix = artBytes(p.i); g.setIndex(new THREE.BufferAttribute(p.n < 65536 ? new Uint16Array(ix) : new Uint32Array(ix), 1)); liteDrop(p); return p.g = g;
}
const artOne = new THREE.Vector2(1, 1);
function artMat(name, tint) { // one material for each kind of surface, and one more for each colour it is dyed in
  const key = name + (tint || ''); if (ART.mat[key]) return ART.mat[key]; const T = ART.tex, base = name.replace(/^MI_/, '').replace(/_Wear$/, '');
  if (base === 'WindowGlass') return ART.mat[key] = new THREE.MeshBasicMaterial({ color: '#ffcf7a' });
  const leafy = /^(Leaves|Flowers|Grass|Vine)/.test(base), map = T[{ Bark_NormalTree: 'Bark', Bark_TwistedTree: 'Bark', Bark_DeadTree: 'Bark', Superhero_Male: 'Skin_Male', Superhero_Female: 'Skin_Female' }[base] || base], o = { map };
  if (T[base + '_n']) { o.normalMap = T[base + '_n']; o.normalScale = artOne; } if (leafy) { o.alphaTest = .45; o.side = THREE.DoubleSide; } if (tint) o.color = tint; if (/Peasant|Ranger|Hair|Superhero/.test(base)) o.side = THREE.DoubleSide;
  const dye = /Peasant|Ranger|RoundTiles/.test(base) && tint; if (dye) delete o.color; if (base === 'Vine') o.color = '#7fae4a';
  const m = ART.mat[key] = polish(new THREE.MeshLambertMaterial(o), leafy && base !== 'Vine' ? { wind: base === 'Grass' || base === 'Flowers' ? '.16' : '.004' } : {}); if (base === 'Grass') m.color.setRGB(2.1, 1.9, 1.5); if (base.startsWith('Leaves_')) m.color.setScalar(1.25); if (/Rocks$/.test(base)) m.color.setScalar(1.7);
  if (dye) { // only the cloth takes the colour. Leather, metal and skin stay as painted
    const f = m.onBeforeCompile, U = { value: new THREE.Color(tint) }, R = base === 'Ranger'; m.onBeforeCompile = sh => { f(sh); sh.uniforms.uDye = U; sh.fragmentShader = 'uniform vec3 uDye;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 c = diffuseColor.rgb; float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)), lum = dot(c, vec3(.3, .59, .11)); float k = ${base === 'RoundTiles' ? 'smoothstep(.0, .25, (c.r - c.g) / max(hi, .004))' : R ? 'smoothstep(.02, .2, (c.g - max(c.r, c.b)) / max(hi, .004))' : 'smoothstep(.72, .52, (hi - lo) / max(hi, .004)) * smoothstep(.06, .16, hi)'}; diffuseColor.rgb = mix(c, uDye * min(2.2, .25 + lum * ${base === 'RoundTiles' ? '4.6' : R ? '9.' : '2.2'}), k); }`); }; m.customProgramCacheKey = () => 'dye' + base;
  } return m;
}
// ---------- putting pieces together: everything with the same surface becomes one mesh ----------
function artBuild(list, tint = {}) { // list: [piece, matrix] or [geometry, matrix, surface]
  const by = {}; for (const [n, m, s] of list) if (typeof n === 'string') for (const p of ARTDATA.mesh[n]) (by[p.m] ||= []).push([artGeo(p), m]); else (by[s] ||= []).push([n, m]);
  const out = new THREE.Group(); for (const k in by) { const g = artFuse(by[k]), me = new THREE.Mesh(g, artMat(k, tint[k])); me.castShadow = me.receiveShadow = !/Glass/.test(k); out.add(me); } return out;
}
function artFuse(l) {
  let nv = 0, ni = 0; for (const [g] of l) { nv += g.attributes.position.count; ni += g.index.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), col = new Uint8Array(nv * 4).fill(255), idx = new Uint32Array(ni), v = new THREE.Vector3(), N = new THREE.Matrix3(); let o = 0, q = 0;
  for (const [g, m] of l) { const P0 = g.attributes.position, N0 = g.attributes.normal, U0 = g.attributes.uv, I = g.index.array, flip = m.determinant() < 0; N.getNormalMatrix(m);
    for (let i = 0; i < P0.count; i++) { v.fromBufferAttribute(P0, i).applyMatrix4(m).toArray(pos, (o + i) * 3); v.fromBufferAttribute(N0, i).applyMatrix3(N).normalize().toArray(nor, (o + i) * 3); uv[(o + i) * 2] = U0.getX(i); uv[(o + i) * 2 + 1] = U0.getY(i); }
    for (let i = 0; i < I.length; i += 3) { idx[q++] = o + I[i]; idx[q++] = o + I[i + (flip ? 2 : 1)]; idx[q++] = o + I[i + (flip ? 1 : 2)]; } o += P0.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); g.setIndex(new THREE.BufferAttribute(LITE.on && nv < 65536 ? new Uint16Array(idx) : idx, 1)); return g;
}
const artM = (x = 0, y = 0, z = 0, ry = 0, sx = 1, sy = sx, sz = sx, rx = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz));
const artBox = (w, h, d, k = .5) => { const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const X = Math.abs(n.getX(i)) > .5, Y = Math.abs(n.getY(i)) > .5; u.setXY(i, (X ? p.getZ(i) : p.getX(i)) * k, (Y ? p.getZ(i) : p.getY(i)) * k); } return g; };
const artTube = (r1, r2, h, n = 20, k = .4) => { const g = new THREE.CylinderGeometry(r1, r2, h, n), u = g.attributes.uv, s = n * 2 + 2; for (let i = 0; i < u.count; i++) if (i < s) u.setXY(i, u.getX(i) * Math.max(1, Math.round((r1 + r2) * 3.14 * k)), u.getY(i) * h * k); else u.setXY(i, u.getX(i) * r1 * 2 * k, u.getY(i) * r1 * 2 * k); return g; };

// ---------- houses ----------
function artHouse(w, d, i, roof) { // same footprint, same door, in 2 metre wall pieces stretched to fit
  const y0 = .38, sy = .93, top = y0 + 3 * sy, l = [], F = Math.max(3, Math.round(w / 2) | 1), stone = i % 3 === 1;
  const wall = (k, n, len, off, ry) => { const s = len / n / 2; for (let j = 0; j < n; j++) { const a = -len / 2 + (j + .5) * len / n, door = k === 0 && j === (n - 1) / 2, win = !door && (k === 0 ? n === 3 || j === 1 || j === 3 : k === 1 ? j === 1 : j % 2 === 1);
    const m = artM(Math.cos(ry) * a + Math.sin(ry) * off, y0, -Math.sin(ry) * a + Math.cos(ry) * off, ry, s, sy, 1), kit = stone ? 'Wall_UnevenBrick_' : 'Wall_Plaster_'; l.push([kit + (door ? 'Door_Flat' : win ? 'Window_Wide_Flat' : 'Straight'), m]);
    if (!stone && !door && !win) l[l.length - 1][0] = j % 2 ? 'Wall_Plaster_Straight' : 'Wall_Plaster_WoodGrid'; if (win) { l.push(['Window_Wide_Flat1', m]); if (k > 1 || n < 4 && w > 6.4) l.push(['WindowShutters_Wide_Flat_Open', m.clone().multiply(artM(0, 0, 0, 0, .86, 1, 1))]); } if (door) l.push(['DoorFrame_Flat_WoodDark', m]); } return s; };
  const s = wall(0, F, w, d / 2, 0); wall(1, 3, w, d / 2, Math.PI); wall(2, 3, d, w / 2, HP2); wall(3, 3, d, w / 2, -HP2);
  for (const x of [-1, 1]) for (const z of [-1, 1]) l.push(['Corner_ExteriorWide_Wood', artM(x * w / 2, y0, z * d / 2, 0, 1, sy, 1)]);
  const rs = .7; l.push(['Roof_RoundTiles_6x6', artM(0, top, 0, 0, w / 6, rs, d / 6)], ['Roof_Front_Brick6', artM(0, top, d / 2, 0, w / 6, rs, 1)], ['Roof_Front_Brick6', artM(0, top, -d / 2, Math.PI, w / 6, rs, 1)]);
  l.push(['Prop_Chimney2', artM(w / 2 - 1.35, top + .5, -d / 4, 0, .72, .82, .72)], [artBox(w + .34, 1, d + .34), artM(0, y0 - .48, 0), 'MI_UnevenBrick'], [artBox(1.7, .2, .9), artM(0, .1, d / 2 + .5), 'MI_UnevenBrick']);
  if (i % 2) l.push(['Prop_Vine1', artM(-w / 2 + .5, y0 + 2.2, d / 2 + .1)]); l.push(['Prop_Vine5', artM(w / 2 + .1, y0 + 2.1, -.4, HP2)]);
  const g = artBuild(l, { MI_RoundTiles: roof }), leaf = artBuild([['Door_1_Flat', artM(0, 0, 0, 0, s * .98, sy, 1)]]); leaf.position.set(-.51 * s, y0, d / 2 - .1); g.add(leaf); g.door = leaf; return g;
}
// ---------- other things in the village ----------
const ARTPROP = {
  crate: () => artBuild([['Prop_Crate', artM(0, 0, 0, 0, .78)]]), cart: () => artBuild([['Prop_Wagon', artM(0, 0, -.3, Math.PI, .82)]]),
  barrel: () => artBuild([[artTube(.3, .38, .45, 16, .6), artM(0, .68, 0), 'MI_WoodTrim'], [artTube(.38, .3, .45, 16, .6), artM(0, .23, 0), 'MI_WoodTrim'], ...[.2, .7].map(y => [artTube(.39, .39, .07, 16), artM(0, y, 0), 'MI_MetalOrnaments'])]),
  well: () => artBuild([[artTube(1.08, 1.15, .85, 24, .6), artM(0, .42, 0), 'MI_UnevenBrick'], [artTube(1.16, 1.16, .12, 24, .6), artM(0, .87, 0), 'MI_RockTrim'], ...[-.92, .92].map(x => [artBox(.16, 1.7, .16, .8), artM(x, 1.6, 0), 'MI_WoodTrim']), [artTube(.08, .08, 1.9, 8), artM(0, 1.95, 0, 0, 1, 1, 1, 0, HP2), 'MI_WoodTrim'], [artTube(.17, .13, .28, 12), artM(0, 1.35, 0), 'MI_WoodTrim'], ['Roof_RoundTiles_6x6', artM(0, 2.35, 0, HP2, .26, .2, .36)]]),
  lampTower: () => artBuild([[artTube(2.6, 2.9, .45, 28), artM(0, .2, 0), 'MI_UnevenBrick'], [artTube(1.9, 2.2, .45, 28), artM(0, .62, 0), 'MI_UnevenBrick'], [artTube(.78, 1.2, 5, 24), artM(0, 3.2, 0), 'MI_UnevenBrick'], ...[1.6, 3, 4.4].map(y => [artTube(1.16 - y * .076, 1.18 - y * .076, .16, 24), artM(0, y, 0), 'MI_RockTrim']), [artTube(1.2, .85, .5, 24), artM(0, 5.8, 0), 'MI_RockTrim'],
    ...[0, 1, 2, 3, 4, 5].map(i => [artBox(.12, 1.8, .12, .8), artM(Math.sin(i * 1.047) * .88, 6.9, Math.cos(i * 1.047) * .88, i * 1.047), 'MI_WoodTrim']), [artTube(.02, 1.5, 1.5, 24, .6), artM(0, 8.45, 0), 'MI_RoundTiles']])
};
for (const k of ['crate', 'cart', 'barrel', 'well', 'lampTower']) { const f = PROPS[k]; PROPS[k] = (...a) => { const o = f(...a); o.userData.art = k; return o; }; } // the old one is still made, so the world's random numbers don't change
const ARTSCAT = []; { const f = scatter; scatter = (parts, spots, opt) => { const c = parts[0]?.[1], out = f(parts, spots, opt); ARTSCAT.push([c, parts[1]?.[1], [...new Set(out.map(e => e[0]))]]); return out; }; }
const artNear = (x, z, r = ART.r) => Math.hypot(x - ART.at[0], z - ART.at[1]) < r;
function artGroupGeo(name, s, sy = s) { // a piece with several surfaces as one shape, so thousands can be drawn together
  const key = name + s + sy; if (ART.geo[key]) return ART.geo[key]; const P = ARTDATA.mesh[name], g = artFuse(P.map(p => [artGeo(p), artM(0, 0, 0, 0, s, sy, s)])); let o = 0; P.forEach((p, i) => { const n = artGeo(p).index.count; g.addGroup(o, n, i); o += n; }); return ART.geo[key] = [g, P.map(p => artMat(p.m))];
}
function artSwap(m, name, s, sy) { const [g, mats] = artGroupGeo(name, s, sy); m.geometry = g; m.material = mats; m.computeBoundingSphere(); }
function artPass() {
  HOUSES.forEach((h, i) => { const o = ROOFS[i]?.o, K = o?.userData.house; if (!K || !artNear(h[0], h[1], 60)) return; o.children.slice().forEach(c => o.remove(c)); const a = artHouse(K.w, K.d, i, K.roof); o.add(a); o.userData.artDoor = a.door; });
  over.root.traverse(o => { const k = o.userData.art; if (!k || o.userData.done || !artNear(o.position.x, o.position.z, 70)) return; o.userData.done = 1; const a = ARTPROP[k](); if (o.isMesh) o.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); else for (const c of o.children) if (c !== o.flame) { c.visible = false; break; } o.add(a); });
  const seen = new Set(); for (const e of over.ents) if (e.type === 'node' && e.inst && !seen.has(e.inst)) { seen.add(e.inst); const c = chunks.find(q => q.m === e.inst); if (!c || !artNear(c.x, c.z, ART.r + 25)) continue; const t = +e.kind.slice(4), odd = seen.size % 2; if (t === 0) artSwap(e.inst, odd ? 'Pine_5' : 'Pine_4', odd ? .68 : .6); else if (t === 1 || t === 2) artSwap(e.inst, odd ? 'CommonTree_5' : 'CommonTree_3', odd ? .74 : .58); }
  for (const [c, c2, ms] of ARTSCAT) for (const m of ms) { const q = chunks.find(k => k.m === m); if (!q || !artNear(q.x, q.z, ART.r + 25)) continue; if (c === '#76a54c' || c === '#8dbb55') artSwap(m, 'Grass_Common_Short', .42); else if (c2 === '#e86f5c' || c2 === '#f3e9d2') artSwap(m, 'Flower_3_Single', .3); else if (c2 === '#8f7fe0') artSwap(m, 'Flower_4_Single', .27); else if (c === '#8f8a86') artSwap(m, 'Rock_Medium_2', .4, .42); else if (c === '#a39d94') artSwap(m, 'Pebble_Square_3', 1.5); else if (c === '#b3a994') artSwap(m, 'Pebble_Round_2', 3, .55); else if (c === '#8a6a48') artSwap(m, 'Prop_WoodenFence_Single', .82, 1.15); }
  actT = 0;
}
{ const f = buildInside; buildInside = () => { f(); artPass(); }; }
{ // at the door you now see the new house until you step inside. The rooms are still the old ones
  const f = insideTick; insideTick = dt => { f(dt); for (const H of HOMEVIEW) { const D = H.o.userData.artDoor; if (!D) continue; const me = inHome === H.id; H.o.visible = !me; H.view.g.visible = me; D.rotation.y = -H.swing * 1.5; } };
}

// ---------- people: the old body still does the moving, and the new one copies every joint ----------
const ARTQ = { t: new THREE.Quaternion(), u: new THREE.Quaternion(), v: new THREE.Vector3() }, DOWN = new THREE.Vector3(0, -1, 0), BN = Object.fromEntries(ARTDATA.bones.map((b, i) => [b, i]));
const ARTRIG = {}; function artRig(k) { // resting pose of one body, worked out once
  if (ARTRIG[k]) return ARTRIG[k]; const R = ARTDATA.rest[k], pos = ARTDATA.bones.map(b => new THREE.Vector3(...R[b][0])), rot = ARTDATA.bones.map(b => new THREE.Quaternion(...R[b][1])), par = ARTDATA.parent, inv = pos.map((p, i) => new THREE.Matrix4().compose(p, rot[i], new THREE.Vector3(1, 1, 1)).invert());
  const loc = pos.map((p, i) => par[i] < 0 ? p.clone() : p.clone().sub(pos[par[i]]).applyQuaternion(rot[par[i]].clone().invert())), al = (a, b) => new THREE.Quaternion().setFromUnitVectors(pos[BN[b]].clone().sub(pos[BN[a]]).normalize(), DOWN), W = rot.map(q => q.clone());
  for (const s of ['_l', '_r']) { const up = al('upperarm' + s, 'lowerarm' + s), lo = al('lowerarm' + s, 'hand' + s), th = al('thigh' + s, 'calf' + s), ca = al('calf' + s, 'foot' + s); W[BN['upperarm' + s]].premultiply(up); W[BN['lowerarm' + s]].premultiply(lo); W[BN['hand' + s]].premultiply(lo); W[BN['thigh' + s]].premultiply(th); W[BN['calf' + s]].premultiply(ca); }
  return ARTRIG[k] = { pos, par, inv, loc, W, rot };
}
const artTint = (want, avg, k) => { const c = new THREE.Color(want), a = new THREE.Color(...avg.map(v => v / 255)).convertSRGBToLinear(), f = q => Math.min(1.6, lerp(1, c[q] / Math.max(.02, a[q]), k)); return '#' + new THREE.Color(f('r'), f('g'), f('b')).getHexString(); };
function artBody(m, o) {
  const fem = o.shape === 3 || !!(o.bun || o.long && !o.beard), sex = fem ? 'Female' : 'Male', rang = !!(o.cape || o.hat || o.style >= 2), kind = `${sex}_${rang ? 'Ranger' : 'Peasant'}`, rig = artRig(kind), hood = !!(o.hat && o.cape);
  const bones = ARTDATA.bones.map(() => new THREE.Bone()), body = new THREE.Group(), sk = new THREE.Skeleton(bones, rig.inv); bones.forEach((b, i) => { b.position.copy(rig.loc[i]); (rig.par[i] < 0 ? body : bones[rig.par[i]]).add(b); });
  bones[BN.Head].scale.setScalar(1.14); const S = 1.12, w = lerp(1, o.build || 1, .5); body.scale.set(S * w, S, S * w); const A = ARTDATA.avg, skin = artTint(o.skin, A['Skin_' + sex], .85), hc = o.hair || '#4b2e1e', skinT = skin, cloth = o.robe || (o.cape && !o.sleeve ? o.cape : o.top) || '#8a6a4a';
  let skull = null; const shift = new THREE.Matrix4().makeTranslation(...['0', '1', '2'].map(i => ARTDATA.rest[kind].Head[0][i] - ARTDATA.rest[sex].Head[0][i])), put1 = (name, tint, skip = [], move) => ARTDATA.mesh[name].forEach((p, i) => { if (skip.includes(i)) return; const t = /Superhero/.test(p.m) ? skin : /Hair/.test(p.m) ? hc : /Eyes/.test(p.m) ? null : tint; let g = artGeo(p); if (move) { const key = name + i + kind; g = ART.geo[key] ||= g.clone().applyMatrix4(shift); } const me = new THREE.SkinnedMesh(g, artMat(p.m, t)); me.castShadow = me.receiveShadow = true; me.frustumCulled = false; me.bind(sk, new THREE.Matrix4()); body.add(me); if (/Superhero/.test(p.m)) skull = me; });
  put1(sex + '_Head', null, [], true); put1(fem ? 'Eyebrows_Female' : 'Eyebrows_Regular', null, [], true); const n0 = body.children.length;
  const hs = o.hs, hair = hs === 0 ? null : fem ? o.bun || hs === 6 || hs === 7 ? 'Hair_Buns' : 'Hair_Long' : hs === 11 || hs === 8 ? 'Hair_Buzzed' : o.long || hs === 4 || hs === 5 ? 'Hair_Long' : 'Hair_SimpleParted'; if (hair && !hood && (o.hair || hs)) put1(hair, null, [], true); const hairs = body.children.slice(n0); if (o.beard) put1('Hair_Beard', null, [], true);
  const fist = new THREE.Group(), left = new THREE.Group(); body.add(fist, left); fist.scale.set(1 / (S * w), 1 / S, 1 / (S * w)); left.scale.copy(fist.scale); fist.add(m.grip); m.grip.position.set(0, -.07, .02); left.add(m.off); m.off.position.set(.1, .06, .02);
  m.root.remove(m.hips); m.root.add(body); m.art = { body, bones, rig, fist, left, S, Q: bones.map(() => new THREE.Quaternion()) }; m.h0 ??= m.hips.position.y;
  const H = ARTDATA.rest[kind].Head[0], hd = rig.W[BN.Head].clone().invert(), onHead = (g, y, z = 0) => { g.quaternion.copy(hd); g.position.set(0, y, z).applyQuaternion(hd); bones[BN.Head].add(g); return g; }; rig.rotInv = hd; Object.assign(m.art, { o, skull, face: skull.geometry, sk, skinT, kind, sex, rang, cloth, hood, hair: hairs, on: [], wear: {}, helmAt: new THREE.Vector3(0, .02, .0).applyQuaternion(hd) });
  if (o.crown) m.art.hat = onHead(artCrown(), .175, -.01); else if (o.hat && !hood) m.art.hat = onHead(artHat(o.hat), .15, -.012);
  if (o.cape) { const c = m.art.cape = new THREE.Mesh(artCape(), artCloth(o.cape)); c.castShadow = c.receiveShadow = true; body.add(c); }
  artDress(m); artSync(m); return m;
}
{ const f = humanoid; humanoid = o => { const m = f(o); return o.thin || o.frog || o.bare || o.noart ? m : artBody(m, o); }; }
