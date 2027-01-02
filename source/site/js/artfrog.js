// Frogfolk: the mirelings of the marsh, the toads of Glowcap Isle and Gulp, their chief. They stand on two legs, wear clothes and carry weapons.
// They go through mobBody in artmob.js, so they share the movements of the people and the other monsters with two legs.
const FROGS = { // tall: how high the shape is, h: how high it stands in the game, hits: how it strikes, two and hold: which of the two-handed ways the pole moves. Only one hand holds it (one: 1 below): the other arm would go through the belly
  mireling: { d: 'mire', h: 1.55, hits: ['smash'], two: -.34, hold: 'frogstab', wide: .1 },
  glowtoad: { d: 'toad', h: 1.75, hits: ['smash', 'slash'], two: -.34, hold: 'frogstaff', wide: .16 },
  gulp: { d: 'gulp', h: 2.75, hits: ['smash'], wide: .2, tilt: .5, crown: [0, .285, .005, 1.25] }
};
const FROGTALL = 1.64, frogPic = {};
const FROGREADY = Promise.all(Object.entries(FROGDATA).flatMap(([k, D]) => [[k, D.tex, 1], [k + '_g', D.glow], [k + '_held', D.held.tex, 1], [k + '_held_g', D.held.glow]]).filter(q => q[1]).map(([k, url, c]) => new Promise(ok => {
  const im = new Image(), t = frogPic[k] = new THREE.Texture(im); t.flipY = false; t.anisotropy = 4; if (c) t.colorSpace = THREE.SRGBColorSpace; im.onload = im.onerror = () => { t.needsUpdate = true; ok(); }; im.src = url;
})));
function frogMat(k) { const key = 'frog' + k; if (ART.mat[key]) return ART.mat[key]; const g = frogPic[k + '_g'], m = polish(new THREE.MeshLambertMaterial({ map: frogPic[k], side: THREE.DoubleSide })); m.color.setScalar(1.45); if (g) { m.emissiveMap = g; m.emissive = new THREE.Color('#5affdc'); m.emissiveIntensity = 1.1; } return ART.mat[key] = m; }
for (const [k, D] of Object.entries(FROGDATA)) { // their joints: turned like the puglin's, but where a frog has them
  const b = 'Frog' + k, R = {}; for (const j of ARTDATA.bones) R[j] = [D.joints[j], MOBDATA.rest.Puglin[j][1]]; MOBDATA.rest[b] = ARTDATA.rest[b] = R; MOBDATA.extra[b] = [['Throat', 'Head']]; R.Throat = [[0, 1.255, .1], [0, 0, 0, 1]]; mobTall[b] = FROGTALL;
}
if (typeof MV2 === 'object') { // the two-handed ways of holding, moved forward a little to make room for a belly
  const on = (w, x, z) => ({ rest: [[w.rest[0][0] + x, w.rest[0][1], w.rest[0][2] + z], ...w.rest.slice(1)], ready: [[w.ready[0][0] + x, w.ready[0][1], w.ready[0][2] + z], ...w.ready.slice(1)], hits: w.hits.map(h => h.map(([t, p, ...l]) => [t, [p[0] + x, p[1], p[2] + z], ...l])) });
  MV2.frogstab = { one: 1, ...on(MV2.stab, -.04, .07), rest: [[-.27, -.24, .24], [.05, .99, .15], [.2, -.2, 1]] }; MV2.frogstaff = { one: 1, ...on(MV2.pole, -.04, .09), rest: [[-.285, -.24, .26], [.05, .99, .10], [1, 0, .2]] };
}
function frogHeld(k, o, S) { const D = FROGDATA[k].held, g = new THREE.Group(), me = new THREE.Mesh(artGeo(D.mesh), frogMat(k + '_held')); me.castShadow = true; me.scale.setScalar(S); me.rotation.z = o.tilt || 0; g.add(me); if (o.hold && typeof MV2 === 'object') { MV2OF[o.hold] = o.hold; g.userData.k = o.hold; g.userData.two = o.two * S; } return g; }
for (const k in FROGS) if (MOBS[k]) { const f = MOBS[k].make, o = FROGS[k], b = 'Frog' + o.d; mobWide[b] = o.wide; MOBS[k].make = () => { const old = f(); return mobQuiet(() => {
  ART.geo['mob' + b + 'Body'] ||= artGeo(FROGDATA[o.d].mesh); const m = mobBody(old, { b, v: 1, p: ['Body'], h: o.h, hits: o.hits, keep: 1, crown: o.crown }); m.art.mesh.material = frogMat(o.d); m.grip.clear(); m.off.clear(); m.grip.add(frogHeld(o.d, o, m.art.S)); m.art.tails = []; m.art.frog = Math.random() * 9; return m; }); }; }
{ const a = animate; animate = (m, o, t, dt) => { a(m, o, t, dt); const A = m.art; if (A?.frog === undefined) return; // the throat swells now and then, as if it croaks
  const c = (t * .55 + A.frog) % 3.2, k = o.dead > 0 ? 0 : c < 1 ? Math.sin(c * Math.PI) * (.75 + .25 * Math.sin(c * 26)) : Math.sin(t * 3 + A.frog) * .06; A.id.Throat.scale.set(1 + k * .22, 1 + k * .22, 1 + k * .42); }; }
