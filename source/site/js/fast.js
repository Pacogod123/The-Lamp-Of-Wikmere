// Faster drawing: the whole world is one tree of about 24,000 parts, and three.js goes through all of them for every picture.
// While a picture is made, hidden parts are skipped, and so is everything that lies behind the fog. Nothing else in the game notices.
const FAST = { on: false, list: new Map(), out: [], n: 0 };
{
  const up = THREE.Object3D.prototype.updateMatrixWorld; THREE.Object3D.prototype.updateMatrixWorld = function (force) { if (FAST.on && !this.visible) return; up.call(this, force); };
  const box = new THREE.Box3(), sp = new THREE.Sphere();
  const size = o => { // how far each thing reaches, measured once
    let r = 1e9, x = 0, z = 0; if (!o.isInstancedMesh && !o.isLight && !o.isSprite) { o.updateMatrixWorld(true); box.setFromObject(o); if (!box.isEmpty()) { box.getBoundingSphere(sp); r = sp.radius; x = sp.center.x - o.position.x; z = sp.center.z - o.position.z; } } const v = [x, z, r]; FAST.list.set(o, v); return v;
  };
  const draw = renderer.render.bind(renderer); renderer.render = (s, c) => {
    if (s !== scene || G.area !== over || !G.started) { FAST.on = s === scene; try { draw(s, c); } finally { FAST.on = false; } return; }
    const X = c.position.x, Z = c.position.z, out = FAST.out; out.length = 0; let left = 60; // new things are measured a few at a time
    for (const o of over.root.children) { if (!o.visible) continue; let v = FAST.list.get(o); if (!v) { if (left-- <= 0) continue; v = size(o); } if (v[2] > 1e8) continue; const d = Math.hypot(o.position.x + v[0] - X, o.position.z + v[1] - Z) - v[2]; if (d > (v[2] > 5 ? 125 : v[2] > 2.5 ? 100 : 82)) { o.visible = false; out.push(o); } }
    FAST.on = true; try { draw(s, c); } finally { FAST.on = false; for (const o of out) o.visible = true; } if (++FAST.n % 2000 === 0) for (const o of FAST.list.keys()) if (!o.parent) FAST.list.delete(o); // forget what has been removed
  };
}
