// How far you can see, and how far the camera goes back. Fog, hidden things, far monsters and the shadows all follow from SEE.
// SEE.k: how many times further than the shortest setting. SEE.z: how far the camera is back beyond the usual distance; what you see moves along with it.
const SEEQ = { near: ['Short', 1], far: ['Far', 1.5], max: ['Very far', 2] }, SEE = { set: 'auto', k: 1, z: 0, sh: 30 };
const CAMOUT = 52, CAMIN = 32; // the furthest the camera goes back outdoors, and below ground or in your home
const camMax = () => G.area === over ? CAMOUT : CAMIN;
const seeWant = () => G.area !== over || !G.started ? 1 : SEEQ[SEE.set] ? SEEQ[SEE.set][1] : TOUCH ? 1 : { high: 1.5, mid: 1.2, low: 1 }[GFX.now];
const seeThings = () => G.area === over ? Math.min(120, 58 * SEE.k + SEE.z * .6) : 58; // people, rocks and fires are there from here on
const seeMobs = () => G.area === over ? Math.min(105, 48 * SEE.k + SEE.z * .6) : 48;
function seeTick(t) { // the fog, every picture
  SEE.k = lerp(SEE.k, seeWant(), t); if (Math.abs(SEE.k - seeWant()) < .004) SEE.k = seeWant(); SEE.z = Math.max(0, (cam.d || 18) - 20);
  scene.fog.near = mood.near * SEE.k + SEE.z; scene.fog.far = mood.far * SEE.k + SEE.z;
}
function seeShade() { // the shadows reach further when the camera is further back. In steps, so that their edges do not crawl
  const s = 30 + Math.ceil(clamp((cam.d || 18) - 28, 0, 24) / 6) * 5, c = sun.shadow.camera; if (s !== SEE.sh) { SEE.sh = s; Object.assign(c, { left: -s, right: s, top: s, bottom: -s, far: 110 * s / 30 }); c.updateProjectionMatrix(); }
  sun.position.copy(sun.target.position).addScaledVector(mood.dir, s / 30);
}
function seeStill(e, dist, dt) { // a monster too far off to do anything: it only stands there, moving a little now and then
  const on = dist < seeMobs(); e.m.root.visible = on; if (!on) return; e.far = (e.far ?? Math.random() * .2) + dt; if (e.far < .2) return; const d = Math.min(.3, e.far); e.far = 0; if (!(e.pup > 0)) { e.y = e.area.y(e.x, e.z); e.move = 0; } place3(e); if (!e.m.still) animate(e.m, { move: 0, act: -1, verb: 'attack', dead: 0, rate: .62 }, G.time, d);
}
function seePick(v) { SEE.set = SEEQ[v] ? v : 'auto'; pref('see', SEE.set); actT = 0; }
const seeHtml = () => `<h3>View distance</h3><div class="row" id="seeR">${[['auto', 'Automatic'], ...Object.entries(SEEQ).map(([k, v]) => [k, v[0]])].map(([k, t]) => `<button data-see="${k}" aria-pressed="${SEE.set === k}">${t}</button>`).join('')}</div><p class="gap">How far you can see outdoors. ${SEE.set === 'auto' ? 'Automatic follows the graphics setting.' : 'If the game runs slowly, pick a shorter one.'}</p>`;
function seeOn() { $('seeR').querySelectorAll('button').forEach(b => { b.onclick = () => { seePick(b.dataset.see); b.blur(); PANELS.menu.draw(); }; }); }
function wheelZoom(n) { cam.dist = clamp(Math.min(cam.dist, camMax()) * (1 + n * .1), cam.near ? 3.2 : 8, camMax()); }
