// The proving rings, turning windmill sails, and buildings that turn see-through when they hide your hero.
// a building that stands between the camera and your hero turns see-through
const FADE = MAT.clone(), FADEG = GLOW.clone(); for (const m of [FADE, FADEG]) Object.assign(m, { transparent: true, opacity: .2, depthWrite: false }); let roofT = 0; const _ray = new THREE.Ray(), _hit = new V3();
const _rc = new THREE.Raycaster(), _ro = new V3(), _rd = new V3();
function hides(o, far) { for (const y of [.35, 1.1, 1.75]) { _ro.set(P.x, P.y + y, P.z); _rd.copy(camera.position).sub(_ro); _rc.far = Math.min(far, _rd.length()); _rc.set(_ro, _rd.normalize()); if (_rc.intersectObject(o, true).length) return true; } return false; } // is it really in the way, and not only its corner?
function seeThrough(dt) {
  roofT -= dt; if (roofT > 0) return; roofT = .08; _ray.origin.set(P.x, P.y + 1.1, P.z); _ray.direction.copy(camera.position).sub(_ray.origin); const far = _ray.direction.length(); _ray.direction.normalize();
  for (const h of ROOFS) { let on = false; if (G.area === over && Math.abs(h.x - P.x) < Math.max(34, far) && Math.abs(h.z - P.z) < Math.max(34, far)) { h.box ||= new THREE.Box3().setFromObject(h.o).expandByScalar(-.2); on = !(inHome >= 0 && HOMES[inHome].R === h) && !!_ray.intersectBox(h.box, _hit) && _hit.distanceTo(_ray.origin) < far; if (on) { if (hides(h.o, far)) h.hid = G.time; on = G.time - (h.hid ?? -9) < .5 && G.time >= h.hid; } } if (on !== !!h.on) { h.on = on; h.o.traverse(m => { if (!m.isMesh) return; if (on) { m.userData.was = m.material; m.material = m.material === GLOW ? FADEG : FADE; } else if (m.userData.was) m.material = m.userData.was; }); } }
}
function playTick(dt) { seeThrough(dt); insideTick(dt); ringTick(dt); for (const s of SPINS) s.rotation.z += dt * .5; }

// ---------- the proving rings: five waves of monsters near your own level ----------
const WAVE = { on: false, n: 0, list: [], t: 0, at: null };
function ringTalk(k) { if (WAVE.on) return log('Finish this fight first.'); const cl = combatLvl(); runTalk({ name: 'The proving ring' }, say(`Five waves, each a little harder, all close to combat level ${cl}. Stay inside the posts. If you leave or fall, it is over. The furthest you have got is wave ${G.best.ring || 0} of 5.`, ['Start the first wave', () => { ringStart(k); return null; }], bye('Not today'))); }
function ringStart(k) { const [x, z] = RINGS[k]; Object.assign(WAVE, { on: true, n: 0, list: [], t: 2, at: [x, z], k }); rideOff(); P.goal = null; P.path = over.path(P.x, P.z, x, z); banner('The proving ring', 'Get ready'); }
function ringEnd(won) { WAVE.on = false; for (const e of WAVE.list) if (!e.dead) { e.dead = 2.01; if (e.bar) { e.bar.remove(); e.bar = null; } } if (P.goal?.e?.minion) P.goal = null; if (!won) log(`The ring falls quiet. You finished ${Math.max(0, WAVE.n - 1)} of 5 waves.`, '#ffb08f'); WAVE.list = []; }
function ringTick(dt) {
  if (!WAVE.on || G.paused) return; if (P.dead || G.area !== over || (WAVE.n && Math.hypot(P.x - WAVE.at[0], P.z - WAVE.at[1]) > 17)) return ringEnd(false); if (WAVE.t > 0) { WAVE.t -= dt; if (WAVE.t <= 0) wave(); return; } if (WAVE.list.some(e => !e.dead)) return;
  const cl = combatLvl(), n = WAVE.n; addSkill('hp', Math.round((20 + cl * 9) * n)); G.best.ring = Math.max(G.best.ring || 0, n); if (n < 5) { WAVE.t = 3.5; log(`Wave ${n} done. The next one comes in a moment.`, '#ffe08a'); return; }
  const c = MONEY * (40 + cl * 14); G.coins += c; logRoll('ring'); logRoll('ring' + WAVE.k); addSkill('bounty', 60 + cl * 40); banner('You held the ring!', 'All five waves'); log(`You held the ring! +${c} coins.`, '#ffe08a'); sfx('quest'); ringEnd(true); changed(); save();
}
function wave() { const cl = combatLvl(), n = ++WAVE.n, top = Math.max(3, cl * (.55 + n * .085)), l = Object.entries(MOBS).filter(([k, m]) => !m.boss && !m.raid && k !== 'husk' && k !== 'whisper' && m.lvl <= top).sort((a, b) => b[1].lvl - a[1].lvl).slice(0, 5), many = [2, 3, 3, 4, 4][n - 1]; banner(`Wave ${n}`, n === 5 ? 'The last one' : ''); sfx('roar'); WAVE.list = Array.from({ length: many }, (_, i) => { const a = i / many * 6.283 + n, e = addMob(pick(l)[0], over, WAVE.at[0] + Math.sin(a) * 8, WAVE.at[1] + Math.cos(a) * 8, { minion: true, state: 'fight' }); burst(e.x, e.y + 1, e.z, '#ffd45a', 14, 3); return e; }); actT = 0; }
