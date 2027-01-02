// Art trial: how the new bodies move. Standing, walking, running, fighting, falling and more are real movements by the artist's animator (animdata.js).
// Jobs the pack has nothing for (mining, fishing, bows, crafting) still use the poses made in code, and every change from one to the other is blended.
const MVT = { t: new THREE.Quaternion(), u: new THREE.Quaternion(), v: new THREE.Vector3(), w: new THREE.Vector3(), Y: new THREE.Vector3(0, 1, 0), QP: ARTDATA.bones.map(() => new THREE.Quaternion()), QA: ARTDATA.bones.map(() => new THREE.Quaternion()), QB: ARTDATA.bones.map(() => new THREE.Quaternion()), pA: [0, 0, 0], pB: [0, 0, 0], pP: [0, 0, 0] };
const mvBasis = (x, y, z) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...x), new THREE.Vector3(...y), new THREE.Vector3(...z)));
const MVEDGE = mvBasis([0, -1, 0], [0, 0, 1], [-1, 0, 0]), MVFLAT = mvBasis([-1, 0, 0], [0, 0, 1], [0, 1, 0]); // how a weapon lies in a fist, for blades along z and along x
const MVLEG = ARTDATA.bones.map(b => /thigh|calf|foot|ball/.test(b) ? 1 : 0), MVUP = ARTDATA.bones.map(b => ({ pelvis: 0, spine_01: .4, spine_02: .75 })[b] ?? (/thigh|calf|foot|ball/.test(b) ? 0 : 1)); // which joints a blow uses while the legs keep running
// an action: [movement, the moment it starts, the moment it lands, the moment it ends]. The blow lands halfway through the game's own timing
const MVHIT = { slash: ['sword', .08, .4, .86], back: ['sword', .08, .4, .86], smash: ['sword', .04, .4, .9], jab: ['jab', .02, .19, .55], cross: ['cross', .04, .28, .7], cast: ['cast', 0, .2, .5] };
const MVJOB = { snare: 'kneel', light: 'kneel', bury: 'kneel', sow: 'kneel', steal: 'use', grab: 'use' };
function mvData(k) { const c = ANIMDATA[k]; if (!c.q) c.q = new Int16Array(artBytes(c.r)); return c; }
function mvAt(k, t, rest, out, pos) { // the pose at one moment, as turns in the world, for this body
  const c = mvData(k), f = clamp(t / c.d, 0, 1) * (c.n - 1), i = Math.min(c.n - 2, Math.floor(f)), k1 = f - i, k0 = 1 - k1, q = c.q; let a = i * 88, b = a + 88;
  for (let j = 0; j < 22; j++, a += 4, b += 4) { const s = q[a] * q[b] + q[a + 1] * q[b + 1] + q[a + 2] * q[b + 2] + q[a + 3] * q[b + 3] < 0 ? -k1 : k1; out[j].set(q[a] * k0 + q[b] * s, q[a + 1] * k0 + q[b + 1] * s, q[a + 2] * k0 + q[b + 2] * s, q[a + 3] * k0 + q[b + 3] * s).normalize().multiply(rest[j]); }
  for (let j = 0; j < 3; j++) pos[j] = c.p[i * 3 + j] * k0 + c.p[i * 3 + 3 + j] * k1; return out;
}
const mvMix = (A, B, k, mask, pa, pb) => { for (let i = 0; i < 22; i++) A[i].slerp(B[i], mask ? k * mask[i] : k); if (pa) for (let j = 0; j < 3; j++) pa[j] = lerp(pa[j], pb[j], mask ? 0 : k); };
const mvLoop = (t, d) => ((t % d) + d) % d;
function mvLow(A, Q) { // how far below the hips the lower foot is
  const L = A.rig.loc, { v, w } = MVT; let low = 9; for (const s of ['_l', '_r']) { v.copy(L[BN['thigh' + s]]).applyQuaternion(Q[BN.pelvis]); v.add(w.copy(L[BN['calf' + s]]).applyQuaternion(Q[BN['thigh' + s]])).add(w.copy(L[BN['foot' + s]]).applyQuaternion(Q[BN['calf' + s]])); low = Math.min(low, v.y); } return low;
}
function mvStride(A, Q, pos, k) { // a quick walk takes longer steps and swings the arms more, instead of only moving the feet faster. The feet stay on the ground
  const W = A.rig.W, was = mvLow(A, Q); for (const s of ['_l', '_r']) for (const [b, f] of [['thigh', .5], ['calf', .5], ['upperarm', .45], ['lowerarm', .4]]) { const i = BN[b + s], e = 1 + (k - 1) * f; MVT.t.copy(W[i]); if (MVT.t.dot(Q[i]) < 0) MVT.t.set(-MVT.t.x, -MVT.t.y, -MVT.t.z, -MVT.t.w); Q[i].copy(MVT.t.slerp(Q[i], e)); }
  for (const [b, x] of [['spine_01', .05], ['spine_02', .09], ['spine_03', .11]]) Q[BN[b]].premultiply(MVT.t.setFromAxisAngle(MVT.w.set(1, 0, 0), x * (k - 1) / .55)); pos[1] += (was - mvLow(A, Q)) / A.rig.loc[0].y;
}
function mvWalk(m, A, a, t, dt) { // standing, walking and running, at the speed the ground really goes by
  const R = A.rig.rot, r = m.root.position, L = A.last ||= r.clone(), size = m.root.scale.x, moved = Math.hypot(r.x - L.x, r.z - L.z) / Math.max(dt, .001); L.copy(r); const mv = a.move || 0;
  const guess = mv * ((a.rate || 1) > 1 ? 5.4 : 1.7); A.sp = lerp(A.sp ?? guess, moved > .2 && moved < 14 ? moved : guess, 1 - Math.exp(-dt * 9)); const sp = A.sp / size, leg = A.rig.loc[0].y * A.S, run = smooth(4.1, 4.9, A.sp / Math.max(1, size));
  const cw = 1.34 * leg / .95, wide = 1 + .55 * smooth(1.6, 3.2, sp), cj = 4.4 * leg / .95; A.cyc = ((A.cyc ?? Math.random()) + dt * (mv > .04 ? lerp(clamp(sp / cw / wide, .55, 1.75) / ANIMDATA.walk.d, clamp(sp / cj, .72, 1.5) / ANIMDATA.jog.d, run) : 0)) % 1;
  const g = smooth(.02, .55, mv), T = t + (m.br || 0) * 3, arm = A.arm = lerp(A.arm || 0, a.guard ? 1 : 0, 1 - Math.exp(-dt * 7)), talk = A.talk = lerp(A.talk || 0, a.talk ? 1 : 0, 1 - Math.exp(-dt * 5)), { QA, QB, pA, pB } = MVT;
  { const I = A.idle || 'idle'; mvAt(I, mvLoop(T, ANIMDATA[I].d), R, QA, pA); } if (g < .98) { if (talk > .02) { mvAt('talk', mvLoop(T, ANIMDATA.talk.d), R, QB, pB); mvMix(QA, QB, talk, null, pA, pB); } if (arm > .02) { mvAt('guard', mvLoop(T, ANIMDATA.guard.d), R, QB, pB); mvMix(QA, QB, arm, null, pA, pB); } }
  if (g > .01) { if (run < .99) { mvAt('walk', A.cyc * ANIMDATA.walk.d, R, QB, pB); if (wide > 1.01) mvStride(A, QB, pB, wide); mvMix(QA, QB, run > .01 ? 1 : g, null, pA, pB); } if (run > .01) { mvAt('jog', A.cyc * ANIMDATA.jog.d, R, QB, pB); mvMix(QA, QB, run * (run < .99 ? 1 : g), null, pA, pB); } }
  if (a.look && !mv) { const s = A.see = lerp(A.see || 0, clamp(a.look, -1.1, 1.1), 1 - Math.exp(-dt * 6)); QA[BN.neck_01].premultiply(MVT.t.setFromAxisAngle(MVT.Y, s * .4)); QA[BN.Head].premultiply(MVT.t.setFromAxisAngle(MVT.Y, s * .8)); } else A.see = lerp(A.see || 0, 0, 1 - Math.exp(-dt * 6));
  return g;
}
function mvOld(m, Q) { // the pose made in code, read from the old body
  const W = Q ? m.art.rig.W : null, t = MVT.t, hip = m.hips.quaternion, to = new THREE.Quaternion().copy(hip).multiply(m.torso.quaternion), hd = new THREE.Quaternion().copy(to).multiply(m.head.quaternion), set = (b, q) => Q[BN[b]].copy(q).multiply(W[BN[b]]);
  set('pelvis', hip); set('spine_01', t.copy(hip).slerp(to, .35)); set('spine_02', t.copy(hip).slerp(to, .7)); set('spine_03', to); set('neck_01', t.copy(to).slerp(hd, .5)); set('Head', hd);
  for (const [s, arm, leg] of [['_l', m.armL, m.legL], ['_r', m.armR, m.legR]]) { set('clavicle' + s, to); set('upperarm' + s, t.copy(to).multiply(arm.quaternion)); set('lowerarm' + s, t.multiply(arm.low.quaternion)); set('hand' + s, t); set('thigh' + s, t.copy(hip).multiply(leg.quaternion)); set('calf' + s, t.multiply(leg.low.quaternion)); set('foot' + s, t); set('ball' + s, t); }
}
const MVSH = { d: new THREE.Vector3(), n: new THREE.Vector3(), x: new THREE.Vector3(), y: new THREE.Vector3(), M: new THREE.Matrix4(), q: new THREE.Quaternion(), strap: new THREE.TorusGeometry(1, .13, 6, 20).rotateX(HP2).scale(1, 2.6, 1), leather: new THREE.MeshLambertMaterial({ color: '#5a3a26' }) };
function mvShield(m, A) { // the handle on the back of the shield lies in the fist, and a strap goes round the forearm
  const { d, n, x, y, M, q } = MVSH, el = A.P1[BN.lowerarm_l], hd = A.P1[BN.hand_l], h = BN.hand_l, S = A.S; d.copy(hd).sub(el); const len = d.length(); d.divideScalar(len);
  q.copy(A.rig.rot[h]).invert().premultiply(A.Q[h]); n.set(0, 1, 0).applyQuaternion(q); // the back of the hand
  x.set(.8, 0, .55); n.addScaledVector(d, -n.dot(d)).normalize(); x.addScaledVector(d, -x.dot(d)); if (A.key !== 'death') n.addScaledVector(x, lerp(.6, 2.6, smooth(.55, .95, n.y))); n.normalize(); y.copy(d).negate(); x.crossVectors(y, n); // never edge on to the arm, and turned a little away from the body
  A.left.quaternion.setFromRotationMatrix(M.makeBasis(x, y, n)); A.left.position.set(.085, -.036, .012).applyQuaternion(q).add(hd).addScaledVector(n, .036 / S); m.off.position.set(0, 0, 0); m.off.rotation.set(0, 0, 0);
  const it = m.off.children[0]; let st = it.userData.strap; if (!st) { st = it.userData.strap = new THREE.Mesh(MVSH.strap, MVSH.leather); st.castShadow = true; it.add(st); } // the strap follows the arm
  const r = A.wear?.body?.kind === 'armour' ? .075 : .06; y.copy(d).multiplyScalar(len * .42).add(el).sub(A.left.position); q.copy(A.left.quaternion).invert(); y.applyQuaternion(q).multiplyScalar(S); const far = Math.max(r, .03 - y.z); st.position.set(y.x, y.y, y.z + (far - r) / 2); st.scale.set(r, r, (far + r) / 2);
}
// Weapons for two hands move by themselves, and both arms follow. Each moment: [where the right hand is, which way the weapon points, which way its edge looks], seen from the chest: x to the left, y up, z ahead
const MV2 = {
  blade: { rest: [[-.14, .0, .27], [-.5, .8, -.33], [-.3, .1, 1]], ready: [[-.03, -.03, .37], [-.2, .84, .5], [0, -.5, 1]],
    hits: [[[.27, [-.18, .26, .1], [-.4, .72, -.57], [-.2, .6, .8]], [.5, [0, .02, .46], [.12, .1, .98], [.7, -.7, .1]], [.7, [.13, -.14, .36], [.8, -.38, .46], [.3, -.8, -.5]]], [[.27, [.08, .2, .24], [.66, .66, -.36], [.5, .5, .7]], [.5, [0, .02, .46], [-.1, .1, .98], [-.8, -.55, .1]], [.7, [-.24, -.08, .32], [-.88, -.2, .42], [-.3, -.6, -.7]]]] },
  pole: { rest: [[-.2, -.3, .2], [.5, .84, .2], [.2, -.2, 1]], ready: [[-.17, -.2, .2], [.3, .72, .62], [.1, -.7, .7]],
    hits: [[[.28, [-.2, .1, .06], [-.3, .84, -.45], [-.2, .5, .85]], [.5, [-.08, -.02, .2], [.12, .12, .98], [.6, -.8, .1]], [.7, [.0, -.16, .2], [.74, -.42, .5], [.3, -.8, -.5]]], [[.28, [-.04, .16, .08], [0, .78, -.62], [0, .62, .78]], [.5, [-.06, -.04, .22], [.04, .02, 1], [0, -1, .05]], [.7, [-.05, -.2, .22], [.04, -.45, .9], [0, -.9, -.45]]]] },
  reap: { hits: [[[.3, [-.24, -.02, .06], [-.62, .62, .2], [.2, .1, 1]], [.5, [-.1, -.06, .24], [-.1, .16, .98], [1, -.1, .1]], [.7, [.02, -.1, .22], [.86, .06, .46], [.3, -.1, -1]]]] },
  stab: { ready: [[-.2, -.14, .06], [.3, .2, .93], [.1, -1, .2]], hits: [[[.28, [-.24, -.12, -.1], [.32, .12, .94], [.1, -1, .2]], [.5, [-.1, .0, .3], [.12, .06, .99], [.1, -1, .1]], [.68, [-.14, -.05, .2], [.16, .08, .98], [.1, -1, .1]]]] }
}; MV2.reap.rest = MV2.stab.rest = MV2.pole.rest; MV2.reap.ready = MV2.pole.ready; const MV2OF = { greatsword: 'blade', katana: 'blade', greataxe: 'pole', scythe: 'reap', halberd: 'stab' };
const MVB = { p: new THREE.Vector3(), g: new THREE.Vector3(), h: new THREE.Vector3(), d: new THREE.Vector3(), n: new THREE.Vector3(), x: new THREE.Vector3(), y: new THREE.Vector3(), e: new THREE.Vector3(), s: new THREE.Vector3(), t: new THREE.Vector3(), q: new THREE.Quaternion(), r: new THREE.Quaternion(), R: new THREE.Quaternion(), D: new THREE.Quaternion(), C: new THREE.Quaternion(), M: new THREE.Matrix4(), W: [0, 1, 2].map(() => new THREE.Quaternion()) };
function mvArm(A, L, g, h, k, slide) { // one arm reaches for the handle at g. h: along the handle. slide: how far the hand may move along it when that is out of reach
  const { rig, Q, P1, bones } = A, { d, n, x, y, e, s, t, r, D, M, W } = MVB, S = L ? '_l' : '_r', f = L ? 1 : -1, U = BN['upperarm' + S], O = BN['lowerarm' + S], H = BN['hand' + S], a = P1[U].distanceTo(P1[O]), b = P1[O].distanceTo(P1[H]), reach = (a + b) * .985; s.copy(P1[U]);
  for (let z = 0; z < 7; z++) { t.copy(P1[O]); n.copy(g).addScaledVector(h, slide * z / 6); for (let i = 0; i < 3; i++) { x.copy(i ? t : n).sub(i ? e : s); if (!i) e.copy(s).lerp(n, .5).y -= .12; x.addScaledVector(h, -x.dot(h)).normalize().multiplyScalar(f); y.crossVectors(h, x); D.setFromRotationMatrix(M.makeBasis(x, y, h)); t.set(.085 * f, -.035, 0).applyQuaternion(D).negate().add(n); } if (t.distanceTo(s) < reach || !slide) break; }
  d.copy(t).sub(s); const far = d.length(), c = Math.min(far, reach); d.divideScalar(far); const al = (a * a - b * b + c * c) / (2 * c), ht = Math.sqrt(Math.max(0, a * a - al * al)); n.set(.42 * f, -1, -.25); n.addScaledVector(d, -n.dot(d)).normalize(); e.copy(s).addScaledVector(d, al).addScaledVector(n, ht); // the elbow points down and a little out
  W[0].copy(Q[U]); W[1].copy(Q[O]); x.copy(P1[O]).sub(s).normalize(); y.copy(e).sub(s).normalize(); W[0].premultiply(r.setFromUnitVectors(x, y)); x.copy(P1[H]).sub(P1[O]).normalize(); y.copy(s).addScaledVector(d, c).sub(e).normalize(); W[1].premultiply(r.setFromUnitVectors(x, y)); W[2].copy(D).multiply(rig.rot[H]);
  [U, O, H].forEach((i, q) => Q[i].slerp(W[q], k)); for (const i of [U, O, H]) bones[i].quaternion.copy(r.copy(Q[rig.par[i]]).invert()).multiply(Q[i]); for (const i of [O, H]) { const o = rig.par[i]; P1[i].copy(rig.loc[i]).applyQuaternion(Q[o]).add(P1[o]); }
}
function mvBoth(m, A, it, a, key, dt) {
  const two = it?.userData.two, K = two && MV2[MV2OF[it.userData.k] || 'pole'], on = two && !/death|ride|pickup|kneel|use/.test(key) && !(key.startsWith('code:') && key !== 'code:stab') ? 1 : 0; A.two = lerp(A.two || 0, on, dt ? 1 - Math.exp(-dt * 13) : 1); if (A.two < .01 || !two) return;
  const { p, g, h, e, x, y, q, R, C, M } = MVB, w = A.w2 ||= [...K.rest.flat()], hit = a.act >= 0 && /slash|back|smash|stab/.test(key), home = a.guard || hit || A.key === 'sword' ? K.ready : K.rest; let to = home.flat();
  if (hit) { const H = K.hits[m.flip && K.hits.length > 1 ? 1 : 0], l = [[0, ...K.ready], ...H, [1, ...K.ready]], u = a.act; let i = 0; while (i < l.length - 2 && u > l[i + 1][0]) i++; const A0 = l[i], B0 = l[i + 1]; let k = clamp((u - A0[0]) / (B0[0] - A0[0]), 0, 1); k = i === 1 ? k * k : smooth(0, 1, k); const f = A0.slice(1).flat(), o = B0.slice(1).flat(); to = f.map((v, j) => lerp(v, o[j], k)); }
  const sp = dt ? 1 - Math.exp(-dt * (hit ? 42 : 10)) : 1; for (let i = 0; i < 9; i++) w[i] = lerp(w[i], to[i], sp);
  const B = BN.spine_03; C.copy(A.Q[B]).multiply(q.copy(A.rig.rot[B]).invert()); x.set(0, 0, 1).applyQuaternion(C); C.slerp(q.setFromAxisAngle(MVT.Y, Math.atan2(x.x, x.z)), A.lean2 = lerp(A.lean2 ?? .8, hit ? .3 : .85, sp)); g.set(w[0], w[1], w[2]).applyQuaternion(C).add(A.P1[B]); h.set(w[3], w[4], w[5]).normalize().applyQuaternion(C); e.set(w[6], w[7], w[8]).applyQuaternion(C); e.addScaledVector(h, -e.dot(h)).normalize();
  if (it.userData.turn) R.setFromRotationMatrix(M.makeBasis(x.crossVectors(h, e), h, e)); else R.setFromRotationMatrix(M.makeBasis(e, h, y.crossVectors(e, h)));
  const F = A.fist; q.copy(R).multiply(C.copy(m.grip.quaternion).invert()); F.quaternion.slerp(q, A.two); p.copy(m.grip.position).multiply(F.scale).applyQuaternion(q).negate().add(g); F.position.lerp(p, A.two);
  const H0 = h.clone(), G0 = g.clone(); mvArm(A, false, G0, H0, A.two, 0); if (!K.one) mvArm(A, true, p.copy(G0).addScaledVector(H0, -two / A.S).clone(), H0, A.two, (two > 0 ? Math.max(0, two - .09) : two + .12) / A.S);
}
function artSync(m, a = {}, t = 0, dt = 0) {
  const A = m.art, { bones, rig, Q, fist, left, S } = A, { u, v, w, QP, QA, QB, pA, pB, pP } = MVT, h = rig.loc[0].y, old = p => { mvOld(m, QP); p[0] = m.hips.position.x / S / h; p[1] = 1 + (m.hips.position.y - m.h0) / m.h0; p[2] = m.hips.position.z / S / h; };
  const g = mvWalk(m, A, a, t, dt), verb = a.act >= 0 || m.verb && !(a.act >= 0) ? m.verb : null; let key = '', code = 0, jump = false; // what is going on now
  if (a.dead > 0) key = 'death'; else if (A.ride) key = 'ride'; else if (verb) { const pu = A.hits ? A.hits[m.flip && A.hits.length > 1 ? 1 : 0] : verb === 'punch' ? m.flip ? 'jab' : 'cross' : verb; key = MVHIT[pu] ? pu : MVJOB[verb] || 'code:' + verb; code = key.startsWith('code') ? 1 : 0; } else if (m.grabT > 0 && !(a.move > .2)) key = 'pickup';
  const act = a.act >= 0 ? a.act : m.heldU || 0; if (key !== A.key || (MVHIT[key] && act < A.act - .2)) { jump = A.key !== undefined; A.key = key; A.kt = 0; } A.act = act; A.kt += dt;
  if (jump) { A.from ||= bones.map(() => new THREE.Quaternion()); for (let i = 0; i < 22; i++) A.from[i].copy(Q[i]); A.fromP = [...(A.pos || [0, 1, 0])]; A.bl = 1; A.blT = MVHIT[key] ? .09 : key === 'death' ? .12 : A.hard ? .2 : .24; } A.hard = !!MVHIT[key];
  if (key) {
    const c = MVHIT[key]; if (code) old(pP); else if (c) mvAt(c[0], act < .5 ? lerp(c[1], c[2], act * 2) : lerp(c[2], c[3], act * 2 - 1), rig.rot, QB, pB);
    else { const d = ANIMDATA[key].d; mvAt(key, key === 'death' ? Math.min(d, A.kt * 1.45) : key === 'pickup' ? (1 - m.grabT / .5) * d : key === 'use' ? act * d : mvLoop(A.kt, d), rig.rot, QB, pB); }
    const src = code ? QP : QB, ps = code ? pP : pB, legs = key === 'death' || key === 'ride' || code && ['leap', 'spin'].includes(verb) ? 0 : g; if (legs > .02) { mvMix(QA, src, 1 - legs, MVLEG); mvMix(QA, src, 1, MVUP); for (let i = 0; i < 3; i++) pA[i] = lerp(ps[i], pA[i], legs); } else mvMix(QA, src, 1, null, pA, ps);
    if (key === 'ride') pA[1] = A.ride === 2 ? A.seatH || .62 : 1; if (key === 'ride' && A.ride !== 2) for (const [s, k] of [['_l', 1], ['_r', -1]]) for (const b of ['thigh', 'calf', 'foot', 'ball']) QA[BN[b + s]].premultiply(u.setFromAxisAngle(w.set(0, 0, 1), k * .34)).premultiply(u.setFromAxisAngle(w.set(1, 0, 0), .3));
  }
  if (m.ouch > 0 && !(a.dead > 0) && !A.hard) { mvAt('hit', (1 - m.ouch) * ANIMDATA.hit.d, rig.rot, QB, pB); mvMix(QA, QB, Math.sin(Math.min(1, m.ouch * 1.2) * Math.PI) * .7, MVUP); }
  if (A.gown && key !== 'ride' && key !== 'death') for (const s of ['_l', '_r']) for (const b of ['thigh', 'calf']) QA[BN[b + s]].slerp(rig.W[BN[b + s]], b === 'thigh' ? .3 + g * .18 : .45 + g * .25); // a long skirt keeps the steps short
  if (A.bl > 0) { A.bl = Math.max(0, A.bl - dt / A.blT); const k = smooth(0, 1, A.bl); for (let i = 0; i < 22; i++) QA[i].slerp(A.from[i], k); for (let i = 0; i < 3; i++) pA[i] = lerp(pA[i], A.fromP[i], k); }
  if (A.wide && key !== 'death') for (const [s, k] of [['_l', 1], ['_r', -1]]) for (const b of ['upperarm', 'lowerarm', 'hand']) QA[BN[b + s]].premultiply(u.setFromAxisAngle(w.set(0, 0, 1), k * A.wide)); // broad monsters hold their arms away from the body
  for (let i = 0; i < 22; i++) Q[i].copy(QA[i]); A.pos = [pA[0], pA[1], pA[2]]; A.body.rotation.z = -(m.lean || 0) * .55;
  for (let i = 0; i < 22; i++) { const p = rig.par[i]; if (p < 0) bones[i].quaternion.copy(Q[i]); else bones[i].quaternion.copy(u.copy(Q[p]).invert()).multiply(Q[i]); }
  const c1 = code ? 0 : .0547; bones[0].position.set(pA[0] * h, pA[1] * h, rig.loc[0].z + (pA[2] + c1) * h);
  const P1 = A.P1 ||= bones.map(() => new THREE.Vector3()); for (let i = 0; i < 22; i++) { const p = rig.par[i]; if (p < 0) P1[i].copy(bones[i].position); else P1[i].copy(rig.loc[i]).applyQuaternion(Q[p]).add(P1[p]); }
  // what is held: in the old poses the arm decides where a weapon points, in the new ones the fist does
  const gw = A.gw = lerp(A.gw ?? 1, code ? 0 : 1, dt ? 1 - Math.exp(-dt * 16) : 1), it = m.grip.children[0], hr = BN.hand_r; fist.quaternion.copy(Q[hr]).multiply(u.copy(rig.W[hr]).invert()); fist.position.copy(P1[hr]);
  if (gw > .01) { const D = MVT.t.copy(Q[hr]).multiply(u.copy(rig.rot[hr]).invert()); w.set(-.085, -.035, .0).applyQuaternion(D).add(P1[hr]); D.multiply(it?.userData.turn ? MVEDGE : MVFLAT).multiply(u.copy(m.grip.quaternion).invert()); w.sub(v.copy(m.grip.position).multiply(fist.scale).applyQuaternion(D)); fist.quaternion.slerp(D, gw); fist.position.lerp(w, gw); }
  if (m.off.children.length) mvShield(m, A); else if (it?.userData.two || A.two > .01) mvBoth(m, A, it, a, key, dt);
}
{ const a = animate; animate = (m, o, t, dt) => { a(m, o, t, dt); if (m.art) artSync(m, o, t, dt); }; }
{ const s = sit, n = unseat; sit = (m, ...r) => { s(m, ...r); if (m.art) m.art.ride = 1; }; unseat = m => { n(m); if (m.art) m.art.ride = 0; }; }
