// Models: every object in the game is built here from simple shapes.
const V3 = THREE.Vector3;
const MAT = new THREE.MeshLambertMaterial({ vertexColors: true });
const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rr = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// A part is [geometry, colour, jitter]. fuse() joins parts into one flat-shaded mesh geometry.
function place(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  g.applyMatrix4(new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(sx, sy, sz)));
  return g;
}
const box = (w, h, d, c, ...p) => [place(new THREE.BoxGeometry(w, h, d), ...p), c];
const cyl = (a, b, h, n, c, ...p) => [place(new THREE.CylinderGeometry(a, b, h, n), ...p), c];
const ball = (r, c, ...p) => [place(new THREE.IcosahedronGeometry(r, 1), ...p), c];
const gem = (r, c, ...p) => [place(new THREE.OctahedronGeometry(r, 0), ...p), c];
const rock = (r, c, ...p) => [place(new THREE.DodecahedronGeometry(r, 0), ...p), c];
const ring = (r, t, c, ...p) => [place(new THREE.TorusGeometry(r, t, 5, 14), ...p), c];
function prism(w, h, d, c, ...p) {
  const g = new THREE.BufferGeometry(), a = w / 2, b = d / 2;
  const L = [-a, 0, b], R = [a, 0, b], P = [0, h, b], l = [-a, 0, -b], r = [a, 0, -b], q = [0, h, -b];
  g.setAttribute('position', new THREE.Float32BufferAttribute([L, R, P, r, l, q, R, r, q, R, q, P, l, L, P, l, P, q].flat(), 3));
  return [place(g, ...p), c];
}
function fuse(parts, jitter = 0.05) {
  const pos = [], col = [], c = new THREE.Color(), k = new THREE.Color();
  for (const [g, color] of parts) {
    const n = g.index ? g.toNonIndexed() : g, a = n.attributes.position.array;
    c.set(color);
    for (let i = 0; i < a.length; i += 9) {
      const j = 1 + (rnd() - 0.5) * 2 * jitter;
      k.copy(c).multiplyScalar(j);
      for (let v = 0; v < 9; v += 3) { pos.push(a[i + v], a[i + v + 1], a[i + v + 2]); col.push(k.r, k.g, k.b); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
function mesh(parts, glow = false, jitter) {
  const m = new THREE.Mesh(fuse(parts, jitter), glow ? GLOW : MAT);
  if (!glow) { m.castShadow = true; m.receiveShadow = true; }
  return m;
}
const group = (...kids) => { const g = new THREE.Group(); kids.forEach(k => k && g.add(k)); return g; };

// ---------- gear, held in the hand (grip at the origin, blade along +y) ----------
const METAL = { rusty: '#9a7358', iron: '#aab4bd', steel: '#d3e1ec', barrow: '#7fd0c4', star: '#b9a2ff', crystal: '#a8d8ff' };
const bladeTip = (r, h, flat) => new THREE.ConeGeometry(r, h, 4).rotateY(Math.PI / 4).scale(1, 1, flat);
const GEAR = {
  sword: t => mesh([box(.05, .24, .05, '#5b3a28', 0, 0, 0), ball(.055, '#c9a24a', 0, -.15), box(.3, .06, .08, '#c9a24a', 0, .14), box(.11, .78, .035, METAL[t], 0, .55), [place(bladeTip(.0778, .2, .318), 0, 1.04), METAL[t]]]),
  axe: t => mesh([cyl(.03, .035, 1, 6, '#6b4630', 0, .3), box(.3, .3, .05, METAL[t], .17, .66), box(.07, .42, .03, '#e8eef2', .33, .66), box(.1, .14, .1, METAL[t], 0, .66)]),
  hammer: t => mesh([cyl(.032, .038, 1, 6, '#5a3d2c', 0, .3), box(.46, .26, .26, METAL[t], 0, .8), box(.06, .3, .3, '#c9a24a', -.14, .8), box(.06, .3, .3, '#c9a24a', .14, .8)]),
  shield: t => mesh([cyl(.36, .36, .06, 10, t === 'rusty' ? '#8a5a36' : '#7d4a33', 0, 0, 0, Math.PI / 2), ring(.36, .035, METAL[t], 0, 0, .01), ball(.1, METAL[t], 0, 0, .05), box(.62, .05, .03, METAL[t], 0, 0, .035)]),
  pick: (t = 'iron') => mesh([cyl(.03, .035, 1, 6, '#6b4630', 0, .3), box(.4, .08, .08, METAL[t], .16, .78, 0, 0, 0, -.25), box(.4, .08, .08, METAL[t], -.16, .78, 0, 0, 0, .25)]),
  rod: (t = 'iron') => mesh([cyl(.012, .03, 1.9, 5, t === 'iron' ? '#a8763f' : '#e4ddd0', 0, .7), cyl(.006, .006, 1.4, 3, '#f3efe2', .0, 1.1, .45, .9)]),
  spear: () => mesh([cyl(.028, .028, 1.7, 5, '#7a5a3a', 0, .2), [place(bladeTip(.09, .3, .45), 0, 1.18), '#b9c0b4']]),
  snuffer: () => mesh([cyl(.05, .06, 2.1, 6, '#3c3550', 0, .2), cyl(.06, .34, .5, 8, '#c9a24a', 0, 1.35), ring(.34, .04, '#8c6c28', 0, 1.1, 0, Math.PI / 2), ball(.08, '#c9a24a', 0, 1.65)])
};

// ---------- people and two-legged monsters ----------
function humanoid(o) {
  const w = o.build || 1, sk = o.skin, thin = o.thin ? .55 : 1;
  const root = new THREE.Group(), hips = new THREE.Group(); root.add(hips); hips.position.y = .86;
  const torso = new THREE.Group(); hips.add(torso);
  const top = o.top, pants = o.pants || '#4a4038', boots = o.boots || '#3a2a22';
  const t = o.thin
    ? [cyl(.045, .045, .62, 5, sk, 0, .3), ...[.2, .32, .44].map(y => cyl(.2 - Math.abs(y - .4) * .2, .18, .06, 7, sk, 0, y, 0, 0, 0, 0, 1, 1, .7)), box(.34, .1, .2, sk, 0, 0)]
    : [cyl(.27 * w, .22 * w, .56, 8, top, 0, .32, 0, 0, 0, 0, 1, 1, .72), cyl(.24 * w, .29 * w, .22, 8, top, 0, -.02, 0, 0, 0, 0, 1, 1, .8), cyl(.255 * w, .255 * w, .09, 8, o.belt || '#5b3a28', 0, .08, 0, 0, 0, 0, 1, 1, .8), box(.09, .09, .05, '#d9b45a', 0, .08, .2 * w)];
  if (o.apron) t.push(box(.36 * w, .62, .04, o.apron, 0, .08, .21 * w));
  if (o.robe) t.push(cyl(.24 * w, .42 * w, .82, 9, o.robe, 0, -.38, 0, 0, 0, 0, 1, 1, .85));
  if (o.scarf) t.push(ring(.15, .06, o.scarf, 0, .62, 0, Math.PI / 2), box(.12, .34, .05, o.scarf, .1, .45, .2, 0, 0, -.12));
  torso.add(mesh(t));
  let cape = null;
  if (o.cape) { cape = mesh([box(.5 * w, .95, .04, o.cape, 0, -.46, 0), box(.54 * w, .1, .07, '#d9b45a', 0, 0, 0)]); cape.position.set(0, .56, -.19); cape.rotation.x = .12; torso.add(cape); }
  const armour = new THREE.Group(); torso.add(armour);

  const head = new THREE.Group(); head.position.y = .72; torso.add(head);
  const h = [];
  if (o.frog) {
    h.push(ball(.3, sk, 0, .08, .03, 0, 0, 0, 1.15, .72, 1), ball(.1, sk, -.17, .28, .08), ball(.1, sk, .17, .28, .08), box(.42, .025, .05, '#2d3a20', 0, .02, .29), ball(.24, '#c5cf86', 0, -.03, .06, 0, 0, 0, 1.1, .55, 1));
    const e = mesh([ball(.055, '#ffd84a', -.18, .3, .15), ball(.055, '#ffd84a', .18, .3, .15), box(.02, .07, .03, '#1a1a10', -.18, .3, .2), box(.02, .07, .03, '#1a1a10', .18, .3, .2)], true); head.add(e);
  } else if (o.thin) {
    h.push(ball(.22, sk, 0, .16, 0, 0, 0, 0, .95, 1, 1), box(.2, .12, .2, sk, 0, 0, .05), box(.03, .06, .03, '#221d24', 0, .1, .22));
    head.add(mesh([ball(.055, o.eyes || '#7fe8ff', -.08, .17, .185), ball(.055, o.eyes || '#7fe8ff', .08, .17, .185)], true));
    h.push(ball(.075, '#221d24', -.08, .17, .155), ball(.075, '#221d24', .08, .17, .155));
  } else {
    h.push(cyl(.08, .09, .14, 6, sk, 0, -.06), ball(.225, sk, 0, .15, 0, 0, 0, 0, .95, 1.05, .95), box(.05, .06, .06, sk, 0, .12, .22), box(.04, .055, .02, '#2a1d1a', -.085, .17, .2), box(.04, .055, .02, '#2a1d1a', .085, .17, .2), box(.08, .02, .02, o.hair || '#4b2e1e', -.085, .235, .2), box(.08, .02, .02, o.hair || '#4b2e1e', .085, .235, .2));
    if (o.hair) h.push(ball(.245, o.hair, 0, .22, -.045, 0, 0, 0, 1, .92, .98), box(.36, .08, .1, o.hair, .02, .33, .15, .3, 0, .12));
    if (o.bun) h.push(ball(.12, o.hair, 0, .36, -.18));
    if (o.long) h.push(box(.36, .42, .12, o.hair, 0, .0, -.18));
    if (o.beard) h.push(box(.26, .2, .1, o.beard, 0, -.02, .17), [place(new THREE.ConeGeometry(.12, .2, 5), 0, -.16, .16, Math.PI), o.beard]);
    if (o.hat) h.push(cyl(.4, .42, .04, 10, o.hat, 0, .3), [place(new THREE.ConeGeometry(.22, .42, 8), .03, .5, -.03, -.15), o.hat], ring(.215, .03, '#d9b45a', 0, .34, 0, Math.PI / 2));
  }
  if (o.crown) { h.push(cyl(.24, .21, .1, 8, '#d9b45a', 0, .34)); for (let i = 0; i < 6; i++) h.push([place(new THREE.ConeGeometry(.05, .2, 4), Math.sin(i * 1.047) * .22, .47, Math.cos(i * 1.047) * .22), '#d9b45a']); }
  head.add(mesh(h, false, .03));

  const limb = (x, y, len, r, c1, c2, end, parent) => {
    const a = new THREE.Group(), b = new THREE.Group(); a.position.set(x, y, 0); b.position.y = -len; a.add(b); parent.add(a);
    a.add(mesh([cyl(r * thin, r * .85 * thin, len, 6, c1, 0, -len / 2), ball(r * 1.02 * thin, c1)]));
    b.add(mesh([cyl(r * .85 * thin, r * .72 * thin, len, 6, c2, 0, -len / 2), ...end(len)]));
    a.low = b; return a;
  };
  const hand = l => [ball(.075 * (thin < 1 ? .8 : 1), sk, 0, -l - .03)];
  const foot = l => o.frog ? [box(.2, .05, .3, sk, 0, -l + .01, .08)] : [box(.15 * (thin < 1 ? .7 : 1), .11, .27, thin < 1 ? sk : boots, 0, -l + .04, .05), ...(thin < 1 ? [] : [cyl(.1, .095, .2, 6, boots, 0, -l + .16)])];
  const sleeve = o.sleeve || top || sk, sh = .32 * w * (thin < 1 ? .85 : 1);
  const armL = limb(sh, .53, .28, .085, sleeve, o.bare ? sk : sleeve, hand, torso), armR = limb(-sh, .53, .28, .085, sleeve, o.bare ? sk : sleeve, hand, torso);
  const legL = limb(.12 * w, 0, .42, .105, thin < 1 || o.frog ? sk : pants, thin < 1 || o.frog ? sk : pants, foot, hips), legR = limb(-.12 * w, 0, .42, .105, thin < 1 || o.frog ? sk : pants, thin < 1 || o.frog ? sk : pants, foot, hips);
  const grip = new THREE.Group(); grip.position.set(0, -.31, .02); grip.rotation.x = Math.PI / 2 - .25; armR.low.add(grip);
  const off = new THREE.Group(); off.position.set(.1, -.2, .02); off.rotation.y = Math.PI / 2; armL.low.add(off);
  root.scale.setScalar(o.scale || 1);
  return { root, hips, torso, head, armL, armR, legL, legR, grip, off, armour, cape, kind: 'biped', phase: Math.random() * 9 };
}
let hold = function (m, slot, item) { m[slot].clear(); if (item) m[slot].add(item); };
function wearArmour(m, t) {
  m.armour.clear(); if (!t) return;
  const c = t === 'rusty' ? '#7a5638' : METAL[t], d = t === 'rusty' ? '#5b3a28' : '#5f6d78';
  m.armour.add(mesh([cyl(.3, .255, .46, 8, c, 0, .36, 0, 0, 0, 0, 1, 1, .78), box(.05, .4, .05, d, 0, .37, .225), ball(.145, c, .33, .55, 0, 0, 0, 0, 1, .8, 1), ball(.145, c, -.33, .55, 0, 0, 0, 0, 1, .8, 1), ...[-.16, 0, .16].map(x => box(.13, .2, .05, d, x, -.02, .22, -.12))]));
}
function wraith() {
  const root = new THREE.Group(), hips = new THREE.Group(); root.add(hips); hips.position.y = 1;
  const c = '#4c5a86', d = '#323d63', torso = new THREE.Group(), head = new THREE.Group(); hips.add(torso); torso.add(head); head.position.y = .7;
  torso.add(mesh([cyl(.26, .4, .8, 8, c, 0, .2), [place(new THREE.ConeGeometry(.4, .8, 8), 0, -.55, 0, Math.PI), d], ball(.17, c, .28, .5), ball(.17, c, -.28, .5)]));
  head.add(mesh([[place(new THREE.ConeGeometry(.3, .6, 8), 0, .2, -.05, -.25), c], ball(.2, '#0e1120', 0, .08, .08)]), mesh([ball(.045, '#9ff5ff', -.07, .1, .26), ball(.045, '#9ff5ff', .07, .1, .26)], true));
  const arm = s => { const a = new THREE.Group(), b = new THREE.Group(); a.position.set(s * .32, .45, 0); b.position.y = -.35; a.add(b, mesh([cyl(.08, .13, .4, 6, c, 0, -.18)])); b.add(mesh([cyl(.12, .06, .3, 6, d, 0, -.12), ...[-.05, 0, .05].map(x => [place(new THREE.ConeGeometry(.022, .22, 4), x, -.36, 0, Math.PI), '#bfe9f2'])])); a.low = b; torso.add(a); return a; };
  return { root, hips, torso, head, armL: arm(1), armR: arm(-1), kind: 'wraith', phase: Math.random() * 9 };
}
function beast(o) {
  const root = new THREE.Group(), hips = new THREE.Group(); root.add(hips); hips.position.y = o.boar ? .52 : .66;
  const c = o.color, d = o.dark, body = new THREE.Group(); hips.add(body);
  body.add(mesh(o.body || (o.boar
    ? [ball(.36, c, 0, .08, .12, 0, 0, 0, .9, .95, 1.25), ball(.31, c, 0, .02, -.35, 0, 0, 0, .9, .95, 1.1), ...[0, 1, 2, 3, 4].map(i => [place(new THREE.ConeGeometry(.07, .2, 4), 0, .42 - i * .035, .32 - i * .19, -.5), d])]
    : [ball(.3, c, 0, .04, .3, 0, 0, 0, .9, 1, 1.1), cyl(.24, .2, .7, 7, c, 0, 0, -.1, Math.PI / 2), ball(.23, c, 0, .02, -.45), ball(.27, d, 0, .16, .32, 0, 0, 0, .95, .85, 1.05)])));
  const head = new THREE.Group(); head.position.set(0, o.boar ? .08 : .24, o.boar ? .55 : .6); body.add(head);
  head.add(mesh(o.headParts || (o.boar
    ? [ball(.24, c, 0, 0, .05), cyl(.1, .16, .28, 7, d, 0, -.06, .28, Math.PI / 2), [place(new THREE.ConeGeometry(.035, .2, 5), .12, -.02, .34, -.4), '#f3ead0'], [place(new THREE.ConeGeometry(.035, .2, 5), -.12, -.02, .34, -.4), '#f3ead0'], [place(new THREE.ConeGeometry(.08, .16, 4), .15, .2, 0), d], [place(new THREE.ConeGeometry(.08, .16, 4), -.15, .2, 0), d]]
    : [ball(.2, c, 0, .02, .02), box(.16, .13, .3, c, 0, -.03, .22), box(.1, .06, .06, '#1d1a1f', 0, .02, .38), box(.12, .04, .26, '#e9e2d2', 0, -.11, .22), [place(new THREE.ConeGeometry(.08, .22, 4), .11, .24, -.03), d], [place(new THREE.ConeGeometry(.08, .22, 4), -.11, .24, -.03), d]])),
    mesh([ball(.03, o.eye, .09, .08, .17), ball(.03, o.eye, -.09, .08, .17)], true));
  const L = o.boar ? .24 : .33, legs = [[.17, .3], [-.17, .3], [.16, -.42], [-.16, -.42]].map(([x, z]) => {
    const a = new THREE.Group(), b = new THREE.Group(); a.position.set(x, -.05, z); b.position.y = -L; a.add(b);
    a.add(mesh([cyl(.09, .06, L, 5, c, 0, -L / 2)])); b.add(mesh([cyl(.055, .045, L, 5, d, 0, -L / 2 + .03), box(.1, .06, .15, d, 0, -L + .03, .03)])); a.low = b; hips.add(a); return a;
  });
  const tail = new THREE.Group(); tail.position.set(0, .1, -.62); body.add(tail);
  tail.add(mesh(o.boar ? [cyl(.02, .03, .25, 4, d, 0, -.1, -.03)] : [[place(new THREE.ConeGeometry(.13, .6, 6), 0, -.05, -.26, -1.9), c], ball(.07, '#e9e2d2', 0, -.13, -.5)]));
  root.scale.setScalar(o.scale || 1);
  return { root, hips, torso: body, head, legs, tail, kind: 'beast', phase: Math.random() * 9 };
}

// ---------- one animation routine for all of them ----------
// a: {move: 0..1 speed, act: 0..1 progress or -1, verb: 'attack'|'chop'|'mine'|'fish'|'cast'|'spin', dead: 0..1}
function animate(m, a, t, dt) {
  const k = 1 - Math.exp(-dt * 16), mv = a.move || 0;
  m.phase += dt * (mv > .05 ? 9.5 * (a.rate || 1) : 0);
  const s = Math.sin(m.phase), br = Math.sin(t * 2 + m.phase);
  const set = (o, ax, v) => { o.rotation[ax] += (v - o.rotation[ax]) * k; };
  if (a.dead > 0) { const d = clamp(a.dead * 2.2, 0, 1); m.root.rotation.z = d * d * 1.5; m.root.position.y = m.baseY + d * .15 - Math.max(0, a.dead - .75) * 5; return; }
  m.root.rotation.z = 0;
  const acting = a.act >= 0;
  let up = 0; // weapon arm: wind up, then swing through
  if (acting) up = a.act < .4 ? smooth(0, .4, a.act) : 1 - smooth(.4, .58, a.act) * 1.55 + smooth(.7, 1, a.act) * .55;
  if (m.kind === 'biped' || m.kind === 'wraith') {
    const H = m.kind === 'wraith';
    if (!m.h0) m.h0 = m.hips.position.y;
    m.hips.position.y = m.h0 + (H ? Math.sin(t * 2.2 + m.phase) * .12 : Math.abs(s) * .05 * mv + br * .008);
    set(m.torso, 'x', mv * .14 + (acting ? .1 - up * .12 : 0)); set(m.torso, 'y', acting && a.verb !== 'fish' ? (up - .3) * -.55 : s * .1 * mv);
    set(m.head, 'x', -mv * .1); set(m.head, 'y', a.look || 0);
    set(m.armL, 'x', H ? -1.1 + br * .1 : -s * .75 * mv + br * .03 - (acting ? .3 : 0)); set(m.armL.low, 'x', -.25 - mv * .55); set(m.armL, 'z', .12);
    if (acting && a.verb === 'fish') { set(m.armR, 'x', -.95 + Math.sin(t * 3) * .06); set(m.armR.low, 'x', -.2); }
    else if (acting) { m.armR.rotation.x = -.5 - up * 1.9; m.armR.low.rotation.x = -.25 - clamp(up, 0, 1) * .7; set(m.armR, 'z', a.verb === 'spin' ? -1.2 : -.1); }
    else { set(m.armR, 'x', H ? -1.1 - br * .1 : s * .75 * mv - br * .03 + (a.guard ? -.35 : 0)); set(m.armR.low, 'x', -.25 - mv * .55 - (a.guard ? .5 : 0)); set(m.armR, 'z', -.12); }
    if (m.legL) for (const [l, q] of [[m.legL, s], [m.legR, -s]]) { set(l, 'x', q * .8 * mv - (acting && !mv ? (l === m.legL ? .3 : -.25) : 0)); set(l.low, 'x', mv * (.35 + Math.max(0, -Math.cos(m.phase) * (l === m.legL ? 1 : -1)) * .9)); }
    if (m.cape) set(m.cape, 'x', .12 + mv * .55 + Math.sin(t * 5) * .05 * (mv + .3));
  } else if (m.kind === 'crawler') {
    m.legs.forEach((l, i) => { l.rotation.y = l.y0 + Math.sin(m.phase * 1.4 + i * 2.1) * .35 * mv; l.rotation.z = Math.max(0, Math.cos(m.phase * 1.4 + i * 2.1)) * .3 * mv * l.side; });
    m.torso.position.z = acting ? up * .35 : 0; m.torso.rotation.x = acting ? -up * .3 : br * .02; if (m.tail) m.tail.rotation.x = acting ? up * .7 : br * .06;
    if (m.claws) m.claws.forEach((c, i) => { c.rotation.y = (i ? -1 : 1) * (acting ? up * .5 : .1 + br * .08); });
  } else {
    if (m.wings) m.wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * (.35 + Math.sin(t * (acting ? 9 : 2.4)) * (acting ? .5 : .14)); });
    m.legs.forEach((l, i) => { const q = Math.sin(m.phase + (i % 2 ^ (i > 1) ? Math.PI : 0)); set(l, 'x', q * .7 * mv); set(l.low, 'x', mv * .3 + (i > 1 ? .15 : 0)); });
    if (!m.h0) m.h0 = m.hips.position.y;
    m.hips.position.y = m.h0 + Math.abs(s) * .07 * mv;
    set(m.torso, 'x', acting ? -up * .35 : s * .06 * mv); m.torso.position.z = acting ? -up * .35 : 0;
    set(m.head, 'x', acting ? -up * .5 : br * .06 + (mv ? .1 : 0)); set(m.tail, 'y', Math.sin(t * 4 + m.phase) * .4);
  }
}

// ---------- buildings and props ----------
function house(w, d, wall, roof, o = {}) {
  const h = o.h || 2.6, p = [box(w + .3, .5, d + .3, '#7b7670', 0, .2), box(w, h, d, wall, 0, .4 + h / 2), prism(w + .02, 2, d - .02, wall, 0, h + .4)];
  const beam = '#5a3d2c', s = Math.atan2(2.1, w / 2 + .1), L = Math.hypot(2.2, w / 2 + .5);
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) p.push(box(.24, h, .24, beam, x, .4 + h / 2, z));
  for (const z of [-d / 2, d / 2]) p.push(box(w, .2, .22, beam, 0, h + .4, z), box(w, .14, .18, beam, 0, 1.35, z), box(.16, 1.7, .18, beam, 0, h + 1.2, z));
  for (const q of [1, -1]) for (let i = 0; i < 5; i++) { const f = (i + .5) / 5; p.push(box(L / 5 + .12, .16, d + 1 - (i % 2) * .08, i % 2 ? roof : o.roof2 || roof, q * (w / 2 + .5) * f, h + 2.62 - f * 2.45, 0, 0, 0, -q * s)); }
  p.push(box(.3, .2, d + 1.05, beam, 0, h + 2.65), box(1.1, 1.9, .12, '#6e4527', o.door || 0, 1.3, d / 2 + .06), box(1.35, .16, .3, beam, o.door || 0, 2.32, d / 2 + .08), ball(.06, '#d9b45a', (o.door || 0) + .35, 1.3, d / 2 + .15), box(1.5, .2, .8, '#8d8780', o.door || 0, .1, d / 2 + .45));
  p.push(box(.7, 3, .7, '#8d8780', w / 2 - 1, h + 1.7, -d / 4), box(.86, .2, .86, '#6b665f', w / 2 - 1, h + 3.2, -d / 4));
  const g = [], win = (x, z, y = 1.75) => { p.push(box(.95, .95, .1, beam, x, y, z)); g.push(box(.72, .72, .14, '#ffd27a', x, y, z)); p.push(box(.06, .72, .2, beam, x, y, z), box(.72, .06, .2, beam, x, y, z)); };
  const dx = o.door || 0;
  if (dx - 1.6 > -w / 2 + .3) win(dx - 1.7, d / 2 + .02); if (dx + 1.6 < w / 2 - .3) win(dx + 1.7, d / 2 + .02);
  if (h > 4) { p.push(box(w + .1, .2, d + .1, beam, 0, 2.85)); for (const x of [-w * .28, w * .28]) win(x, d / 2 + .02, 3.9); }
  win(0, d / 2 - .03, h + 1.15); win(-1, -d / 2);
  return group(mesh(p), mesh(g, true, 0));
}
const PROPS = {
  lampTower() {
    const p = [cyl(2.6, 2.9, .4, 10, '#8d8780', 0, .2), cyl(1.9, 2.2, .4, 10, '#9a948c', 0, .6), cyl(.75, 1.15, 5, 8, '#a39d94', 0, 3.2), cyl(1.15, .85, .5, 8, '#8d8780', 0, 5.8), ...[1.6, 3, 4.4].map(y => cyl(1.12 - y * .075, 1.14 - y * .075, .16, 8, '#c9a24a', 0, y))];
    for (let i = 0; i < 6; i++) p.push(cyl(.06, .06, 1.7, 4, '#3b3540', Math.sin(i * 1.047) * .85, 6.9, Math.cos(i * 1.047) * .85));
    p.push([place(new THREE.ConeGeometry(1.35, 1.1, 8), 0, 8.3), '#3f5f6b'], ball(.18, '#c9a24a', 0, 8.95), cyl(.45, .3, .3, 8, '#3b3540', 0, 6.2));
    const g = group(mesh(p)); g.flame = mesh([[place(new THREE.ConeGeometry(.42, 1.2, 7), 0, 6.95), '#ffb43d'], [place(new THREE.ConeGeometry(.24, .8, 6), 0, 6.8, 0), '#fff3c4'], ball(.4, '#ff9a2e', 0, 6.5)], true); g.flame.visible = false; g.add(g.flame); return g;
  },
  well: () => mesh([cyl(1, 1.1, .8, 10, '#8d8780', 0, .4), cyl(.78, .78, .82, 10, '#274a5c', 0, .42), box(.14, 1.9, .14, '#5a3d2c', -.95, 1.3), box(.14, 1.9, .14, '#5a3d2c', .95, 1.3), prism(2.5, .8, 1.6, '#8a4a3a', 0, 2.2), cyl(.09, .09, 1.9, 6, '#6e4527', 0, 1.8, 0, 0, 0, Math.PI / 2), cyl(.18, .14, .28, 7, '#6e4527', 0, 1.2)]),
  anvil: () => mesh([cyl(.38, .44, .6, 8, '#6b4630', 0, .3), box(.3, .2, .34, '#596069', 0, .7), box(.95, .24, .38, '#6d757e', 0, .9), [place(new THREE.ConeGeometry(.17, .5, 6), .68, .9, 0, 0, 0, -Math.PI / 2), '#6d757e']]),
  forge() { return group(mesh([box(2, 1.1, 1.4, '#77706a', 0, .55), box(1.4, .2, .9, '#3a3238', 0, 1.1), box(1.7, 1.5, .5, '#77706a', 0, 1.9, -.45), box(.8, 2.4, .5, '#8d8780', 0, 3.4, -.45)]), mesh([box(1.2, .12, .7, '#ff7a2e', 0, 1.16), rock(.16, '#ffc04a', .2, 1.22, .1), rock(.14, '#ffb23a', -.25, 1.22, -.05)], true)); },
  cauldron() { return group(mesh([ball(.55, '#3b3f48', 0, .6, 0, 0, 0, 0, 1, .85, 1), ring(.45, .07, '#50565f', 0, .95, 0, Math.PI / 2), ...[0, 1, 2].map(i => cyl(.05, .05, .4, 4, '#3b3f48', Math.sin(i * 2.1) * .38, .15, Math.cos(i * 2.1) * .38)), ...[0, 1, 2, 3].map(i => cyl(.06, .06, .8, 5, '#5a3d2c', 0, .08, 0, 0, i * .8, Math.PI / 2))]), mesh([cyl(.42, .42, .05, 10, '#7be08a', 0, .95)], true)); },
  campfire() { const f = mesh([[place(new THREE.ConeGeometry(.28, .8, 6), 0, .5), '#ff9a2e'], [place(new THREE.ConeGeometry(.15, .5, 5), .03, .42, .05), '#ffe89a']], true); const g = group(mesh([...[0, 1, 2, 3, 4, 5, 6, 7].map(i => rock(.17, '#8d8780', Math.sin(i * .785) * .6, .08, Math.cos(i * .785) * .6)), ...[0, 1, 2].map(i => cyl(.08, .08, .9, 5, '#5a3d2c', 0, .14, 0, 0, i * 1.05, Math.PI / 2 - .2))]), f); g.fire = f; return g; },
  barrel: () => mesh([cyl(.34, .34, .9, 9, '#8a5a36', 0, .45), cyl(.4, .4, .4, 9, '#8a5a36', 0, .45), cyl(.41, .41, .07, 9, '#596069', 0, .65), cyl(.41, .41, .07, 9, '#596069', 0, .25)]),
  crate: () => mesh([box(.8, .8, .8, '#a8763f', 0, .4), ...[-.36, .36].flatMap(x => [box(.1, .84, .86, '#7a5230', x, .4), box(.86, .1, .86, '#7a5230', 0, .4 + x)])]),
  post() { return group(mesh([cyl(.07, .1, 2.6, 6, '#5a3d2c', 0, 1.3), box(.7, .09, .09, '#5a3d2c', .25, 2.5), cyl(.17, .2, .08, 6, '#3b3540', .52, 2.4), cyl(.2, .14, .08, 6, '#3b3540', .52, 1.98)]), mesh([cyl(.13, .13, .34, 6, '#ffd27a', .52, 2.19)], true)); },
  stall: () => mesh([box(2.6, .9, 1, '#8a5a36', 0, .45), ...[-1.2, 1.2].flatMap(x => [-.45, .45].map(z => box(.1, 2.3, .1, '#5a3d2c', x, 1.15, z))), ...[0, 1, 2, 3, 4, 5].map(i => box(.46, .08, 1.7, i % 2 ? '#f1e6cd' : '#c94f3d', -1.15 + i * .46, 2.4, .1, .25)), ball(.14, '#d8553e', -.8, 1, .1), ball(.14, '#d8553e', -.55, 1, .2), ball(.15, '#e3a63c', -.1, 1, .1), ball(.15, '#e3a63c', .15, 1, .22), cyl(.12, .12, .5, 6, '#d9a45e', .75, .98, .1, 0, 0, 1.57)]),
  cart: () => mesh([box(1.4, .12, 2.2, '#8a5a36', 0, .7), box(.1, .5, 2.2, '#7a5230', .7, .95), box(.1, .5, 2.2, '#7a5230', -.7, .95), ring(.48, .07, '#5a3d2c', .85, .5, .2, 0, 1.57), ring(.48, .07, '#5a3d2c', -.85, .5, .2, 0, 1.57), ...[1, -1].flatMap(q => [0, 1.05, 2.1].map(a => box(.05, .9, .06, '#5a3d2c', q * .85, .5, .2, a))), box(.08, .08, 1.5, '#5a3d2c', .4, .65, 1.7), box(.08, .08, 1.5, '#5a3d2c', -.4, .65, 1.7), ball(.5, '#d9bb5a', 0, 1, -.2, 0, 0, 0, 1.15, .8, 1.7)]),
  hut: () => mesh([...[0, 1, 2, 3, 4].map(i => cyl(1.75 - i * .36, 2.1 - i * .36, .75, 8, i % 2 ? '#8b8a4c' : '#767b42', 0, .4 + i * .68)), box(.9, 1.5, .5, '#2a2a1c', 0, .7, 1.75), cyl(.05, .05, 1.3, 4, '#5a3d2c', .1, 3.9, 0, 0, 0, .3), cyl(.05, .05, 1.3, 4, '#5a3d2c', -.1, 3.9, 0, 0, 0, -.3)]),
  gate() {
    const s = '#7d8590', p = [ball(7, '#5d7a45', 0, -.6, -6.4, 0, 0, 0, 1.25, .8, 1), box(1.2, 4, 1.4, s, -2, 2, 0), box(1.2, 4, 1.4, s, 2, 2, 0), box(5.8, 1.1, 1.7, s, 0, 4.4, 0), prism(5.4, 1.2, 1.5, s, 0, 4.9, 0), box(2.9, 3.9, .4, '#3a4048', 0, 1.9, -.3), ring(.5, .1, '#c9a24a', 0, 2.2, 0), box(.1, 3.6, .1, '#23272e', 0, 1.9, -.06)];
    for (const [x, z, h] of [[-4.6, 1.6, 2.7], [4.8, 1.4, 2.2], [-5.8, 4.4, 1.9], [5.9, 4.6, 2.6]]) p.push(box(.9, h, .6, s, x, h / 2, z, .05, x, .06));
    return group(mesh(p), mesh([[place(new THREE.ConeGeometry(.16, .5, 5), -2, 3.1, .8), '#7fe8ff'], [place(new THREE.ConeGeometry(.16, .5, 5), 2, 3.1, .8), '#7fe8ff']], true));
  },
  tomb: () => mesh([box(1.5, .8, 2.8, '#6c7482', 0, .4), box(1.7, .25, 3, '#838c9b', 0, .92), box(.5, .16, 1.6, '#9aa3b2', 0, 1.1, .2), ball(.24, '#9aa3b2', 0, 1.12, -.9, 0, 0, 0, 1, .7, 1)]),
  pillar: () => mesh([box(1.3, .4, 1.3, '#6c7482', 0, .2), cyl(.45, .52, 3, 8, '#838c9b', 0, 1.8), box(1.2, .35, 1.2, '#6c7482', 0, 3.3)]),
  torch() { return group(mesh([cyl(.05, .03, .6, 5, '#5a3d2c', 0, 1.5), cyl(.11, .07, .14, 6, '#3b3540', 0, 1.82), cyl(.2, .3, .15, 7, '#50565f', 0, .07), cyl(.045, .045, 1.2, 5, '#50565f', 0, .7)]), mesh([[place(new THREE.ConeGeometry(.13, .46, 6), 0, 2.08), '#8fefff'], ball(.09, '#eaffff', 0, 1.96)], true)); },
  bones: () => mesh([ball(.16, '#ddd6c2', 0, .13), ...[0, 1, 2, 3].map(i => cyl(.03, .03, .55, 4, '#cfc7b0', .25 * Math.sin(i * 2), .04, .3 * Math.cos(i * 2), 1.57, i * 1.3, 0))]),
  throne: () => mesh([box(2.2, .5, 2, '#5b6374', 0, .25), box(1.5, .7, 1.2, '#6c7482', 0, .8, -.2), box(1.6, 3.2, .4, '#6c7482', 0, 2, -.8), prism(1.7, .8, .4, '#c9a24a', 0, 3.6, -.8), box(.3, .5, 1.1, '#838c9b', .75, 1.35, -.2), box(.3, .5, 1.1, '#838c9b', -.75, 1.35, -.2)]),
  chest() { const lid = group(mesh([cyl(.38, .38, 1.1, 8, '#8a5a36', 0, 0, .35, 0, 0, Math.PI / 2, .8, 1, 1), ...[-.4, .4].map(x => cyl(.4, .4, .1, 8, '#c9a24a', x, 0, .35, 0, 0, Math.PI / 2, .82, 1, 1))])); lid.position.set(0, .55, -.35); const g = group(mesh([box(1.1, .55, .74, '#7a4c2c', 0, .28), box(1.14, .1, .78, '#c9a24a', 0, .5), box(.2, .24, .08, '#d9b45a', 0, .45, .4)]), lid); g.lid = lid; return g; },
  stairs: () => mesh([0, 1, 2, 3, 4].map(i => box(3, .4 * (i + 1), .6, '#838c9b', 0, .2 * (i + 1), i * .6))),
  ore: (c = '#e08a4f') => mesh([rock(.75, '#77716c', 0, .4, 0, .4, .3, 0, 1.2, 1, 1), rock(.5, '#86807a', .65, .25, .3, 1), rock(.42, '#6b6661', -.6, .2, .35, .3, 1), gem(.2, c, .25, .85, .45), gem(.17, c, -.35, .7, .55), gem(.14, c, .75, .55, .6), gem(.15, c, -.05, 1.1, -.1)]),
  petal(c = '#cfe0ff') { return group(mesh([cyl(.02, .03, .5, 4, '#4f8a5a', 0, .25), cyl(.02, .03, .36, 4, '#4f8a5a', .16, .18, .08, 0, 0, -.3), box(.2, .02, .1, '#4f8a5a', .12, .12)]), mesh([...[0, 1, 2, 3, 4].map(i => ball(.09, c, Math.sin(i * 1.257) * .12, .53, Math.cos(i * 1.257) * .12, 0, 0, 0, 1, .5, 1)), ball(.06, '#fff2a8', 0, .56), ball(.09, c, .24, .37, .1)], true)); },
  fishspot() { const g = new THREE.Group(); for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(.5, .025, 4, 20), new THREE.MeshBasicMaterial({ color: '#e8fbff', transparent: true })); r.rotation.x = Math.PI / 2; g.add(r); } return g; }
};
const TREES = [
  [cyl(.14, .24, 1.4, 6, '#6b4630', 0, .7), ...[0, 1, 2, 3].map(i => [place(new THREE.ConeGeometry(1.45 - i * .32, 1.5, 7), 0, 1.7 + i * .85, 0, .03 * i, i, 0), ['#2f6b52', '#36785a', '#3f8662', '#4c966c'][i]])],
  [cyl(.17, .28, 1.9, 6, '#74503a', 0, .95), cyl(.08, .1, .9, 5, '#74503a', .35, 1.8, 0, 0, 0, -.8), rock(1.15, '#5e9a4a', 0, 2.9, 0, .3, .5), rock(.85, '#6fae52', .75, 2.6, .3, .7), rock(.8, '#528c44', -.75, 2.55, -.2, 1), rock(.7, '#80bd5b', .1, 3.7, .1, .2)],
  [cyl(.12, .17, 2.3, 6, '#e4ddd0', 0, 1.15), cyl(.125, .14, .1, 6, '#51453e', 0, .8), cyl(.12, .13, .08, 6, '#51453e', 0, 1.4), rock(.85, '#d9a441', 0, 2.8, 0, .3, .5, 0, 1, 1.25, 1), rock(.6, '#e7bb57', .42, 2.35, .25, .7), rock(.55, '#c98d34', -.4, 2.4, -.15, 1)]
];

