// Fighting rules: hit chance, how hard things hit, fighting styles, special attacks, who may join a fight, and the numbers you see.
Object.assign(G, { cs: { r: 'rapid', m: 'std', ar: 1, sp: 100 } }); // saved: archery style, magic style, fight back by itself, special energy
const MODES = { // what each way of fighting trains, and how much of the xp goes where; fx: what it does for you while you fight
  atk: { t: { atk: 1 }, fx: { acc: 3 }, d: 'You hit more often' }, str: { t: { str: 1 }, fx: { str: 3 }, d: 'You hit harder' }, def: { t: { def: 1 }, fx: { def: 3 }, d: 'You are hit less often' }, all: { t: { atk: 1 / 3, str: 1 / 3, def: 1 / 3 }, fx: { acc: 1, str: 1, def: 1 }, d: 'A little of each' },
  acc: { t: { arch: 1 }, fx: { acc: 3 }, d: 'You hit more often' }, rapid: { t: { arch: 1 }, fx: { fast: 1 }, d: 'You shoot one tick faster' }, long: { t: { arch: .5, def: .5 }, fx: { far: 2, def: 3 }, d: 'You reach 2 steps further, up to 10, and are hit less often' },
  std: { t: { magic: 1 }, fx: { acc: 2 }, d: 'You hit more often' }, dfn: { t: { magic: .5, def: .5 }, fx: { def: 3 }, d: 'You are hit less often' }
};
const SHOOT = [['Accurate', 'arrow', 'acc'], ['Rapid', 'arrow', 'rapid'], ['Long shot', 'arrow', 'long']], CASTING = [['Focused', '', 'std'], ['Guarded', '', 'dfn']];
const MOVES = { // every kind of weapon has its own: [name, how it hurts, mode]. The first one of a mode is its usual one
  none: [['Punch', 'crush', 'atk'], ['Kick', 'crush', 'str'], ['Brawl', 'crush', 'all'], ['Block', 'crush', 'def']],
  sword: [['Chop', 'slash', 'atk'], ['Slash', 'slash', 'str'], ['Lunge', 'stab', 'all'], ['Block', 'slash', 'def']],
  dagger: [['Stab', 'stab', 'atk'], ['Lunge', 'stab', 'str'], ['Slash', 'slash', 'str'], ['Feint', 'stab', 'all'], ['Block', 'stab', 'def']],
  rapier: [['Stab', 'stab', 'atk'], ['Lunge', 'stab', 'str'], ['Flourish', 'slash', 'all'], ['Parry', 'stab', 'def']],
  katana: [['Cut', 'slash', 'atk'], ['Slice', 'slash', 'str'], ['Thrust', 'stab', 'all'], ['Parry', 'slash', 'def']],
  axe: [['Chop', 'slash', 'atk'], ['Hack', 'slash', 'str'], ['Smash', 'crush', 'str'], ['Swing', 'slash', 'all'], ['Block', 'slash', 'def']],
  mace: [['Pound', 'crush', 'atk'], ['Pummel', 'crush', 'str'], ['Spike', 'stab', 'all'], ['Block', 'crush', 'def']],
  hammer: [['Pound', 'crush', 'atk'], ['Pummel', 'crush', 'str'], ['Swing', 'crush', 'all'], ['Block', 'crush', 'def']],
  spear: [['Lunge', 'stab', 'atk'], ['Thrust', 'stab', 'str'], ['Swipe', 'slash', 'all'], ['Block', 'stab', 'def']],
  halberd: [['Jab', 'stab', 'atk'], ['Drive', 'stab', 'str'], ['Swipe', 'slash', 'str'], ['Sweep', 'slash', 'all'], ['Fend', 'stab', 'def']],
  greatsword: [['Chop', 'slash', 'atk'], ['Slash', 'slash', 'str'], ['Smash', 'crush', 'str'], ['Sweep', 'slash', 'all'], ['Block', 'slash', 'def']],
  greataxe: [['Chop', 'slash', 'atk'], ['Hack', 'slash', 'str'], ['Smash', 'crush', 'str'], ['Swing', 'slash', 'all'], ['Block', 'slash', 'def']],
  scythe: [['Reap', 'slash', 'atk'], ['Chop', 'slash', 'str'], ['Jab', 'crush', 'str'], ['Sweep', 'slash', 'all'], ['Block', 'slash', 'def']],
  bow: SHOOT, crossbow: SHOOT, staff: CASTING, wand: CASTING
};
const moveKind = () => (SHOT ? SHOT.w : G.gear.weapon)?.kind || 'none', movesOf = k => MOVES[k] || (KIND[k]?.style === 'arch' ? SHOOT : KIND[k]?.style === 'magic' ? CASTING : MOVES.sword), fightWay = k => KIND[k]?.style || 'melee';
const modeNow = k => { const w = fightWay(k); return w === 'melee' ? G.style : w === 'arch' ? G.cs.r : G.cs.m; }, setMode = (k, m) => { const w = fightWay(k); if (w === 'melee') G.style = m; else if (w === 'arch') G.cs.r = m; else G.cs.m = m; };
function moveNow(k = moveKind()) { const l = movesOf(k), m = modeNow(k), i = G.cs.w?.[k]; return l[i]?.[2] === m ? l[i] : l.find(r => r[2] === m) || l[0]; } // the mode you chose, and of two with the same mode the one you used last
const styleNow = () => moveNow()[2], styleFx = () => MODES[moveNow()[2]].fx, trainOf = m => MODES[m].t;
const trainSay = m => { const l = Object.keys(trainOf(m)).map(k => SKILLS[k].n); return 'Trains ' + (l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1] : l[0]); };
function setMove(i) { const k = G.gear.weapon?.kind || 'none', r = movesOf(k)[i]; if (!r) return; (G.cs.w ||= {})[k] = i; setMode(k, r[2]); log(`${r[0]}: ${trainSay(r[2])}. ${MODES[r[2]].d}.`); sfx('step'); changed(); }
function nextMove() { const k = G.gear.weapon?.kind || 'none', l = movesOf(k); setMove((l.indexOf(moveNow(k)) + 1) % l.length); }
const offSide = h => { const w = (SHOT ? SHOT.w : G.gear.weapon)?.kind; return w && fightWay(w) === 'melee' && KINDHURT[w] !== h && moveNow(w)[1] === h ? .95 : 1; }; // the side of a weapon it was not made for hits a little softer
let moveWas; // each kind of weapon remembers how you last used it, but taking up another one never makes you train Defence unless you did already
function moveSwitch() { const k = G.gear.weapon?.kind || 'none', was = moveWas; moveWas = k; if (was === undefined || was === k || !G.started) return; const l = movesOf(k), i = G.cs.w?.[k], old = modeNow(k); if (l[i] && !(l[i][2] === 'def' && old !== 'def')) setMode(k, l[i][2]); const r = moveNow(k); if (fightWay(was) !== fightWay(k) || r[2] !== old) log(`${k === 'none' ? 'Bare hands' : SLOTS.weapon + ': ' + KIND[k].n}. ${r[0]}: ${trainSay(r[2])}.`); }

// ---------- special attacks: every kind of weapon has its own. Energy comes back by itself ----------
const SPECS = {
  sword: { n: 'True cut', c: 25, d: 'A sure hit: much more accurate and a bit harder', m: 1.15, a: 1.6 }, dagger: { n: 'Twin fangs', c: 25, d: 'Two quick stabs at once', m: .9, a: 1.15, twin: 1 }, axe: { n: 'Reaping arc', c: 50, d: 'Hits the target. Where several monsters may attack you, it hits everything around you', m: 1.15, a: 1.2, reap: 1 },
  spear: { n: 'Pinning thrust', c: 25, d: 'Holds the monster in place for 3 seconds. Bosses are too strong to hold', m: 1.15, a: 1.2, pin: 1 }, hammer: { n: 'Armour breaker', c: 50, d: 'Hits 40% harder and breaks its defence for 18 seconds', m: 1.4, a: 1.2, sunder: 1 },
  bow: { n: 'Double draw', c: 50, d: 'Two arrows at once', m: .95, a: 1.15, twin: 1 }, crossbow: { n: 'Piercing bolt', c: 50, d: 'Goes straight through armour, so it never misses', m: 1.25, a: 99 },
  staff: { n: 'Life spark', c: 50, d: 'Hits 25% harder and heals you for as much', m: 1.25, a: 1.25, drain: 1 }, wand: { n: 'Quick cast', c: 25, d: 'Your next spell comes right after this one', m: 1.05, a: 1.15, quick: 1 }, none: { n: 'Headbutt', c: 25, d: 'Not elegant. Hits 40% harder', m: 1.4, a: 1.2 }
};
const specNow = () => SPECS[G.gear.weapon?.kind] || SPECS.none;
function armSpec() {
  if (P.spec) { P.spec = false; return changed(); } const s = specNow(); if (G.cs.sp < s.c) return log(`${s.n} needs ${s.c}% special energy. You have ${Math.floor(G.cs.sp)}%.`, '#ffb08f');
  P.spec = true; sfx('pray'); if (P.goal?.e?.type !== 'mob') { const t = nearestMob(8); if (t && t.state === 'fight') P.goal = { e: t }; } changed();
}
function specHit(e, sp) { // one attack landing, special or not
  if (!sp) return hitMob(e, 1); const m = sp.m * (perk('str', 40) ? 1.1 : 1); burst(e.x, e.y + 1, e.z, '#ffd45a', 18, 5); const real = hitMob(e, m, false, sp.a) || 0;
  if (sp.twin && !e.dead && stats().style === 'melee') hitMob(e, m, true, sp.a);
  if (sp.reap && inMulti(P.x, P.z)) ents.here.filter(o => o !== e && o.type === 'mob' && !o.dead && !o.d.passive && Math.hypot(o.x - P.x, o.z - P.z) < 3.4 + o.r).slice(0, 8).forEach(o => hitMob(o, m * .9, true, sp.a));
  if (sp.pin && !e.dead && !e.d.boss) e.bound = G.time + 3; if (sp.sunder && real) { e.sunder = G.time + 18; floater(e, 'armour broken', 'heal'); } if (sp.drain && real) heal(Math.ceil(real * sp.drain));
}

// ---------- will it hit? Both sides make a roll: your accuracy against its defence, or its attack against yours ----------
const RATE = { sword: 6, dagger: 9, spear: 4, axe: 0, hammer: -5, bow: 4, crossbow: 8, staff: 6, wand: 2 };
const gearAcc = w => w ? Math.max(0, TIER[w.tier].lvl * RARITY[w.rarity || 0].m + RATE[w.kind] + (w.up || 0) * 2) : 0; // how accurate a weapon is
const odds = (a, d) => a > d ? 1 - (d + 2) / (2 * (a + 1)) : a / (2 * (d + 1));
function hitOdds(e, s = stats(), more = 1) { const l = e.d.lvl, q = foeMult(e.kind, myHurt()); return hasFx('pierce') ? 1 : clamp(odds((s.acc + 8 + (onTask(e) && slayFx() > 1 ? 8 : 0)) * (64 + s.accB) * more, (l * .9 + 4) * (64 + l * .35 * (q > 1 ? .4 : q < 1 ? 1.5 : 1)) * (e.sunder > G.time ? .65 : 1)), .03, .98); }
// the fighting triangle: metal stops blades and arrows but not spells, leather is best against spells, robes against magic too but against little else
const MATCH = { plate: { melee: 1.1, arch: 1.2, magic: .65 }, soft: { melee: .85, arch: 1, magic: 1.35 }, cloth: { melee: .8, arch: .7, magic: 1.5 } }, clothOf = g => KIND[g.kind].boost === 'arch' ? 'soft' : KIND[g.kind].boost === 'magic' ? 'cloth' : 'plate';
const hurtOdds = (how, s = stats()) => clamp(64 / (48 + s.defs[how]) * (perk('def', 80) ? .95 : 1), .06, .95), hurtMax = (v, k = 1) => Math.max(1, Math.round(v / HPU * 1.5 * k)); // v: how hard a monster hits, before armour

// ---------- reach and timing ----------
const PJ = 8 * TICK; // so long after the last blow a fight still counts as going on
const beside = (x, z, tx, tz) => Math.abs(Math.floor(x) - Math.floor(tx)) + Math.abs(Math.floor(z) - Math.floor(tz)) === 1; // up close you stand straight next to each other, never corner to corner
const flight = (a, b, style) => { const n = Math.max(1, Math.round(Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z)))); return (style === 'melee' ? 0 : 1 + Math.floor(style === 'magic' ? (1 + n) / 3 : (3 + n) / 6)) * TICK - TICK / 2; }; // arrows land after 1 to 3 ticks, spells after 1 to 4, by distance
const dozing = () => G.time - (P.touchT ??= G.time) > 1200; for (const k of ['pointerdown', 'keydown']) addEventListener(k, () => { P.touchT = G.time; }, true); // after 20 minutes without a click or a key you stop fighting back

// ---------- who may join a fight ----------
const inMulti = (x, z, A = G.area) => A !== over || A.lairs?.some(l => Math.hypot(x - l[0], z - l[1]) < 26) || LAND.ash(x, z) > .6; // underground, round the bosses and in the Cinderlands everything may attack you together
const lairsOf = () => { over.lairs ||= over.ents.filter(e => e.type === 'mob' && e.d.boss && !e.minion).map(e => [e.hx, e.hz]); };
function mayFight(e) { // in single combat only one monster at a time. Anything you hit yourself may always hit back
  if (e.minion || e.d.boss || G.time - (e.seen ?? -99) < PJ || inMulti(P.x, P.z)) return true; const f = P.foe; return !f || f === e || f.dead || f.state !== 'fight' || f.area !== e.area || G.time - P.foeT > PJ;
}
const foeSwing = e => { if (!P.foe || P.foe === e || P.foe.dead || G.time - P.foeT > PJ) { P.foe = e; P.foeT = G.time; } };
const usedTo = () => G.time - (P.stayT ?? G.time) > 600; // after ten minutes in one spot, the monsters there stop bothering to attack first
function fightTick() { // once every tick
  lairsOf(); G.cs.sp = Math.min(100, G.cs.sp + .2 * (perk('str', 80) ? 1.25 : 1)); if (P.stay?.[0][2] !== G.area) P.stay = null; if (!P.stay?.some(s => Math.max(Math.abs(P.x - s[0]), Math.abs(P.z - s[1])) <= 10.5)) { P.stay = [...(P.stay || []).slice(-1), [P.x, P.z, G.area]]; P.stayT = G.time; } // the last two places you settled in, each 10 steps to every side
  const m = inMulti(P.x, P.z); if (m !== P.multi) { P.multi = m; const b = $('multi'); if (b) { b.hidden = !m; } }
}
function plainStep(e, l, hx, hz, A, taken) { // ordinary monsters walk straight at you and do not think: a rock or a fence between you stops them
  const cx = Math.floor(l[0]) + .5, cz = Math.floor(l[1]) + .5, dx = Math.sign(Math.floor(hx) + .5 - cx), dz = Math.sign(Math.floor(hz) + .5 - cz), ok = (a, b) => (a || b) && A.free(cx + a, cz + b) && (!a || !b || A.free(cx + a, cz) && A.free(cx, cz + b)) && !taken([cx + a, cz + b]);
  for (const [a, b] of dx && dz ? [[dx, dz], [dx, 0], [0, dz]] : [[dx, dz]]) if (ok(a, b)) return [cx + a, cz + b]; return null;
}

// ---------- the numbers on the fighters, and the health bar over your own head ----------
const SPLATS = []; let splatN = 0;
function splat(o, n, cls) {
  let s = SPLATS.find(q => q.t <= 0); if (!s) { if (SPLATS.length > 30) s = SPLATS[splatN++ % SPLATS.length]; else { const e = document.createElement('i'); e.className = 'spl'; $('over').append(e); s = { e }; SPLATS.push(s); } }
  const used = SPLATS.filter(q => q !== s && q.t > 0 && q.o === o).map(q => q.k); let k = 0; while (used.includes(k)) k++; const v = +n || 0; s.e.textContent = v; s.e.className = 'spl ' + (v <= 0 ? 'zero' : cls) + (calm ? '' : ' pop'); void s.e.offsetWidth; Object.assign(s, { o, t: 1.15, k: k % 6 });
}
function splatTick(dt) {
  for (const s of SPLATS) { if (!(s.t > 0)) continue; s.t -= dt; const o = s.o, [a, b] = [[0, 0], [30, -10], [-30, -10], [16, -32], [-16, -32], [0, 28]][s.k], p = s.t > 0 && toScreen(o.x, (o.y || 0) + (o.lift || 0) + Math.min(o.h || 1.8, 5) * .55, o.z); s.e.style.display = p ? '' : 'none'; if (p) { s.e.style.transform = `translate(${p[0] + a}px,${p[1] + b}px) translate(-50%,-50%)`; s.e.style.opacity = clamp(s.t * 4, 0, 1); } }
  const b = $('mybar'); if (b) { const on = G.started && !P.dead && (nearFight || P.hurtT < 6) && P.hurtT < 12, p = on && toScreen(P.x, P.y + P.h + .55, P.z); b.hidden = !p; if (p) { b.style.transform = `translate(${p[0]}px,${p[1]}px) translate(-50%,-100%)`; b.firstChild.style.width = G.hp / stats().max * 100 + '%'; } }
  const sb = $('spB'); if (sb) { const s = specNow(), v = Math.floor(G.cs.sp), t = P.spec ? `${s.n} ready!` : `Special ${v}%`; if (sb.sig !== t + v) { sb.sig = t + v; $('spT').textContent = t; $('spe').style.width = v + '%'; sb.classList.toggle('lit', !!P.spec); sb.classList.toggle('low2', v < s.c); sb.title = `${s.n}${kbFirst('Digit1') ? ` (${kbName('Digit1')})` : ''}: ${s.d}. Uses ${s.c}%`; } }
}

// ---------- the Combat window ----------
function drawCombat() {
  const s = stats(), sp = specNow(), K = G.gear.weapon, pc = v => Math.round(v * 100) + '%', t = P.goal?.e?.type === 'mob' && !P.goal.e.dead ? P.goal.e : null, STN = { melee: 'Up close', arch: 'Arrows', magic: 'Magic' };
  body(`<div class="cbt"><section><h3>${K ? esc(K.name) : 'Bare hands'}</h3><dl class="sum"><dt>Combat level</dt><dd>${combatLvl()}</dd><dt>Highest hit</dt><dd>${s.maxHit}</dd><dt>Attacks every</dt><dd>${s.ticks} ticks (${(s.ticks * TICK).toFixed(1)} s)</dd><dt>Accuracy</dt><dd>${Math.round(s.acc + s.accB)}</dd></dl>${t ? `<p class="gap">Against ${esc(t.name)} you hit ${pc(hitOdds(t, s))} of the time.</p>` : ''}</section>
  <section><h3>How often normal hits land on you</h3><dl class="sum">${['melee', 'arch', 'magic'].map(k => `<dt>${STN[k]}</dt><dd>${pc(hurtOdds(k, s))}</dd>`).join('')}</dl><p class="gap"><small>Metal is best against blades and arrows. Leather and robes are better against magic.</small></p></section></div>
  <h3>How you fight <small>(2 switches)</small></h3><div class="opts sty">${movesOf(K?.kind || 'none').map((r, i) => { const on = r === moveNow(), m = MODES[r[2]], tr = Object.entries(m.t), f = t && r[1] ? foeMult(t.kind, r[1]) : 1; return `<button data-fs="${i}" aria-pressed="${on}"><span class="stn"><b>${r[0]}</b>${r[1] ? `<i class="${f > 1 ? 'up' : f < 1 ? 'down' : ''}">${HURT[r[1]][0]}</i>` : ''}</span><span class="stt">${tr.map(([q]) => `<img src="${ICON[SICON[q]]}" alt="">`).join('')}<em>${trainSay(r[2])}</em></span><small>${m.d}. ${tr.length > 1 ? (tr.length > 2 ? 'The xp is split in three' : 'Half the xp each') : 'All the xp goes here'}.</small></button>`; }).join('')}</div><p class="gap"><small>Health grows with every one of them. ${s.style === 'melee' ? 'Slash, stab or crush counts against what a monster is weak to. A weapon hits a little softer with a side it was not made for.' : s.style === 'arch' ? 'Each kind of bow remembers what you chose.' : 'The spell decides the kind of damage.'}</small></p>
  <h3>Special attack <small>(1)</small></h3><div class="opts one"><button id="cbSp" aria-pressed="${!!P.spec}"><b>${sp.n}: ${sp.c}% energy</b><small>${sp.d}. You have ${Math.floor(G.cs.sp)}%. It fills by 10% every 30 seconds.</small></button></div>
  <h3>Fighting back <small>(3)</small></h3><div class="opts one"><button id="cbAr" aria-pressed="${!!G.cs.ar}"><b>${G.cs.ar ? 'On' : 'Off'}</b><small>${G.cs.ar ? 'You hit back by yourself when something attacks you.' : 'You only fight what you click.'}</small></button></div>
  ${s.style === 'arch' ? `<p class="gap">${ammo() ? `You are using ${ITEMS[ammo()].name.toLowerCase()}s (${count(ammo()).toLocaleString()} left).` : 'You have no arrows.'}</p>` : ''}<h3>Your spell</h3><div class="opts one"><button data-openp="magic"><b>${SPELLS[G.spell]?.n || 'Spark'}</b><small>${s.style === 'magic' ? spell() === SPELLS[G.spell] ? 'This is what your staff casts.' : `You are casting ${spell().n} instead, because you are out of runes.` : 'Hold a staff or a wand to use it.'} Click to open the spell book (Z)</small></button></div>
  <h3>Mega rares</h3><p>Each big boss can drop one special item. The chance is the same on every kill.</p><ul class="mega">${Object.entries(UNIQ).filter(([, u]) => !u.bind).map(([id, u]) => { const n = G.rares[id] || 0; return `<li class="${n ? 'got' : ''}"><img src="${ICON[u.kind + 'q_' + id]}" alt=""><div><b>${u.n}</b><p>${FX[u.fx]}</p><small>${MOBS[u.boss].name}, level ${MOBS[u.boss].lvl}. ${G.kills[u.boss] || 0} defeated${n ? `, found ${n}` : u.raid ? '. From the chest at the end of the Vault of Echoes' : `. Chance now: 1 in ${Math.round(1 / rareChance(u.boss))}`}</small></div></li>`; }).join('')}</ul>`);
  $('pb').querySelectorAll('[data-fs]').forEach(b => { b.onclick = () => act(() => setMove(+b.dataset.fs)); }); $('cbSp').onclick = () => act(armSpec); $('cbAr').onclick = () => act(() => skill(3));
}
