// The outline of the tile under your mouse, the marks where you click, and tiles you mark yourself.
G.marks = [];
function tileFrame(color, w, op) { // a square outline that follows the ground
  const g = new THREE.BufferGeometry(), S = 4, V = S * 4, ix = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(V * 6), 3)); for (let i = 0; i < V; i++) { const a = i * 2, b = (i + 1) % V * 2; ix.push(a, b, a + 1, b, b + 1, a + 1); } g.setIndex(ix);
  const o = new THREE.Group(), mat = (k, d) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: k, depthWrite: false, depthTest: d, side: THREE.DoubleSide, fog: false }); for (const m of [mat(op, true), mat(op * .35, false)]) { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = 5; o.add(q); }
  o.visible = false; scene.add(o); let key = '';
  return Object.assign(o, { fade(k) { o.children[0].material.opacity = op * k; o.children[1].material.opacity = op * .35 * k; }, tint(c) { o.children.forEach(m => m.material.color.set(c)); }, at(x, z, h = .5) { const k = [G.area.id, x, z, h.toFixed(3)] + ''; if (k === key) return; key = k; const p = g.attributes.position, A = G.area; for (let i = 0; i < V; i++) { const s = (i / S) | 0, t = (i % S) / S * 2 - 1, [u, v] = [[t, -1], [1, t], [-t, 1], [-1, -t]][s]; [h, h - w].forEach((r, j) => { const a = x + u * r, b = z + v * r; p.setXYZ(i * 2 + j, a, A.y(a, b) + .07, b); }); } p.needsUpdate = true; } });
}
const hoverTile = tileFrame('#ffffff', .055, .85), goTile = tileFrame('#ffd45a', .1, 1), popTile = tileFrame('#ffd45a', .14, 1), markPool = []; let popT = 1, ringT = 1, ringE = null;
const marked = (x, z) => G.marks.findIndex(m => m[0] === G.area.id && m[1] === Math.floor(x) && m[2] === Math.floor(z));
function markTile(x, z) { const i = marked(x, z); if (i >= 0) G.marks.splice(i, 1); else if (G.marks.length >= 80) return log('You can mark 80 tiles. Remove a mark first.', '#ffb08f'); else G.marks.push([G.area.id, Math.floor(x), Math.floor(z)]); sfx('step'); save(); }
function clickMark(e, x, z, far) { // yellow for walking, red for a fight, gold for anything else you click
  const foe = e?.type === 'mob', c = $('clk'); if (e) { ringE = e; ringT = 0; clickRing.material.color.set(foe ? '#ff5a48' : '#ffd45a'); popT = 1; } else { popTile.at(Math.floor(x) + .5, Math.floor(z) + .5); goTile.at(Math.floor(x) + .5, Math.floor(z) + .5); popT = 0; ringE = null; goTile.to = [x, z]; goTile.area = G.area; }
  if (far) return; c.hidden = false; c.className = e ? foe ? 'foe' : 'use' : ''; c.style.left = mouse.x + 'px'; c.style.top = mouse.y + 'px'; c.style.animation = 'none'; void c.offsetWidth; c.style.animation = ''; clearTimeout(c.t); c.t = setTimeout(() => { c.hidden = true; }, 480);
}
function tileTick(dt) {
  const g = mouse.over && G.started && !G.paused && !hovered && !P.dead ? pickGround() : null; hoverTile.visible = !!g; if (g) { const x = Math.floor(g[0]) + .5, z = Math.floor(g[1]) + .5; hoverTile.at(x, z); hoverTile.tint(G.area.free(x, z) ? '#ffffff' : '#ff9a8a'); }
  const t = P.path[P.path.length - 1], on = !!(goTile.to && t && !P.goal && goTile.area === G.area && Math.hypot(t[0] - goTile.to[0], t[1] - goTile.to[1]) < .05); goTile.visible = on; if (on) goTile.fade(.65 + Math.sin(G.time * 5) * .25); else if (popT >= 1) goTile.to = null;
  popTile.visible = popT < 1; if (popT < 1) { popT += dt * 2.2; const q = Math.min(1, popT); if (goTile.to) popTile.at(Math.floor(goTile.to[0]) + .5, Math.floor(goTile.to[1]) + .5, lerp(1.25, .5, 1 - (1 - q) ** 2)); popTile.fade(1 - q * .5); }
  clickRing.visible = ringT < 1 && !!ringE && !ringE.dead; if (clickRing.visible) { ringT += dt * 2.4; clickRing.position.set(ringE.x, ringE.y + .12, ringE.z); clickRing.scale.setScalar((ringE.r + .35) * lerp(2.1, 1, 1 - (1 - Math.min(1, ringT)) ** 2)); clickRing.material.opacity = 1 - ringT * .4; }
  const near = G.started ? G.marks.filter(m => m[0] === G.area.id && Math.abs(m[1] - P.x) < 45 && Math.abs(m[2] - P.z) < 45) : []; while (markPool.length < near.length) markPool.push(tileFrame('#7fe8ff', .07, .95)); markPool.forEach((o, i) => { const m = near[i]; o.visible = !!m; if (m) o.at(m[1] + .5, m[2] + .5); });
}
