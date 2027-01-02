// Faster drawing: the whole world is one tree of about 24,000 parts, and three.js goes through all of them for every picture.
// While a picture is made, hidden parts are skipped, and so is everything that lies behind the fog. Nothing else in the game notices.
const FAST = { on: false, list: new Map(), out: [], n: 0 };
{
  const up = THREE.Object3D.prototype.updateMatrixWorld; THREE.Object3D.prototype.updateMatrixWorld = function (force) { if (FAST.on && (!this.visible || this.fskip === FAST.n)) return; up.call(this, force); };
  // Most things never move. One that has not moved for a while is only looked at every eighth picture, and is followed again as soon as anything on it moves.
  const sum = o => { let v = 0, i = 1; const go = c => { const p = c.position, q = c.quaternion, k = c.scale; v += (p.x + p.y * 1.7 + p.z * 2.3 + q.x * 3.1 + q.y * 4.3 + q.z * 5.9 + q.w * 7.7 + k.x * 1.3 + k.y * 2.9 + k.z * 3.7 + (c.visible ? 11 : 0)) * (1 + i++ * .013); if (c.visible) for (const d of c.children) go(d); }; go(o); return v; };
  const rest = o => { // may this one be left alone in this picture?
    const r = o.fr ||= { v: 0, n: 0, id: FAST.ids = (FAST.ids || 0) + 1 }; if (r.big === undefined) { let n = 0; o.traverse(() => { n++; }); r.big = n; } if (r.big < 3) return;
    if (r.n >= 6) { if ((FAST.n + r.id) % 8) { o.fskip = FAST.n; return; } const v = sum(o); if (v !== r.v) { r.v = v; r.n = 0; } return; } if ((FAST.n + r.id) % 8) return; const v = sum(o); if (v === r.v) r.n++; else { r.v = v; r.n = 0; } };
  const fru = new THREE.Frustum(), pm = new THREE.Matrix4(), ball = new THREE.Sphere();
  const box = new THREE.Box3(), sp = new THREE.Sphere();
  const small = o => o.traverse(c => { if (!c.isMesh || !c.castShadow || c.isSkinnedMesh || c.isInstancedMesh) return; const g = c.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); if (g.boundingSphere.radius * c.matrixWorld.getMaxScaleOnAxis() < .17) c.castShadow = false; }); // a cup or a buckle throws no shadow anybody would miss
  const chunkOf = new Map(); let chunkN = -1;
  const size = o => { // how far each thing reaches, measured once
    let r = 1e9, x = 0, z = 0, y = 0; if (!o.isInstancedMesh && !o.isLight && !o.isSprite) { o.updateMatrixWorld(true); box.setFromObject(o); if (!box.isEmpty()) { box.getBoundingSphere(sp); r = sp.radius; x = sp.center.x - o.position.x; z = sp.center.z - o.position.z; y = sp.center.y - o.position.y; } small(o); } const v = [x, z, r, y]; FAST.list.set(o, v); return v;
  };
  const draw = FAST.raw = renderer.render.bind(renderer); renderer.render = (s, c) => {
    renderer.info.render.frame++; // three.js looks at each shape once per frame number, and the shadows count as the next frame. Without this a shape that was thrown away right after a picture with shadows was not sent to the graphics card again, and stayed unseen
    FAST.n++; if (s !== scene || G.area !== over || !G.started) { FAST.on = s === scene; try { draw(s, c); } finally { FAST.on = false; } return; }
    c.updateMatrixWorld(); fru.setFromProjectionMatrix(pm.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); const tx = sun.target.position.x, tz = sun.target.position.z, SHR = sun.castShadow ? sun.shadow.camera.right * 1.5 + 6 : 0; const X = c.position.x, Z = c.position.z, out = FAST.out; out.length = 0; const W = scene.fog.far + 4, D1 = Math.min(W, 125 * SEE.k + SEE.z), D2 = Math.min(W, 100 * SEE.k + SEE.z), D3 = Math.min(W, 82 * SEE.k + SEE.z), D4 = Math.min(W, 62 * SEE.k); if (chunkN !== chunks.length) { chunkN = chunks.length; chunkOf.clear(); for (const k of chunks) chunkOf.set(k.m, k); } let left = 60; // new things are measured a few at a time
    for (const o of over.root.children) { if (!o.visible) continue; if (o.tiled && TILE.on) { o.visible = false; out.push(o); continue; } let v = FAST.list.get(o); if (!v) { if (left-- <= 0) continue; v = size(o); } if (v[2] > 1e8) { const k = chunkOf.get(o); if (!k || k.ground) continue; /* instanced */ const q = k.r + 6; if (k.tiny === undefined) { o.geometry.computeBoundingSphere(); k.tiny = o.geometry.boundingSphere.radius < .75; } if (Math.hypot(k.x - X, k.z - Z) - q > (k.tiny ? Math.min(W, 50 * SEE.k) : W)) { o.visible = false; out.push(o); continue; } if (Math.hypot(k.x - tx, k.z - tz) - q > SHR) { ball.center.set(k.x, P.y, k.z); ball.radius = q + 6; if (!fru.intersectsSphere(ball)) { o.visible = false; out.push(o); } } continue; } const ox = o.position.x + v[0], oz = o.position.z + v[1], d = Math.hypot(ox - X, oz - Z) - v[2]; if (d > (v[2] > 5 ? D1 : v[2] > 2.5 ? D2 : v[2] > .8 ? D3 : D4)) { o.visible = false; out.push(o); continue; }
      { ball.center.set(ox, o.position.y + v[3], oz); ball.radius = Math.hypot(ox - tx, oz - tz) - v[2] > SHR ? v[2] + 3 : v[2] * 3.2 + 3; if (!fru.intersectsSphere(ball)) { o.visible = false; out.push(o); continue; } } // out of the picture, and so is its shadow
      rest(o); }
    renderer.shadowMap.autoUpdate = false; if (FAST.n % (SEE.sh > 30 ? 3 : 2) === 0) renderer.shadowMap.needsUpdate = true; // the shadows are drawn anew for every other picture, and for every third when the camera is far back
    FAST.on = true; try { draw(s, c); } finally { FAST.on = false; renderer.shadowMap.autoUpdate = true; for (const o of out) { o.visible = true; o.fout = FAST.n; } } if (FAST.n % 2000 === 0) for (const o of FAST.list.keys()) if (!o.parent) FAST.list.delete(o); // forget what has been removed
  };
}
{ // people and animals nobody can see move in bigger steps, and those further off throw no shadow
  const a = animate; animate = (m, o, t, dt) => {
    const r = m.root; if (G.started && G.area === over && m !== P.m && r && r.parent === over.root) {
      const d = Math.hypot(r.position.x - P.x, r.position.z - P.z), sh = d < 15; if (m.shOn !== sh && d < 90) { m.shOn = sh; r.traverse(c => { if (c.isMesh && (c.castShadow || c.shWas)) { c.shWas = true; c.castShadow = sh; } }); }
      if (r.fout === FAST.n && !(o.dead > 0)) { m.fdt = (m.fdt || 0) + dt; if (m.fdt < .25) return; dt = Math.min(m.fdt, .3); } } m.fdt = 0; a(m, o, t, dt); };
}
function fastWarm() { // everything the graphics card needs is made ready on the title screen, so nothing stutters the first time you see it
  try { for (const k in ART.tex) if (ART.tex[k].image?.width) renderer.initTexture(ART.tex[k]); renderer.compile(scene, camera); } catch (e) { console.warn(e); }
}
