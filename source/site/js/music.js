// Music: old folk instruments and the songs they play. There are no audio files: strings, pipes, voices and drums are all worked out here.

// ---------- plucked strings. One note of a real string is worked out in full (a shape that runs round and loses its edge), kept, and played higher or lower ----------
const STRING = { lute: { ring: 2.4, edge: 1.15, at: .17, soft: .5, v: 1 }, harp: { ring: 3.6, edge: 1.7, at: .42, soft: .32, v: 1.05 }, dulcimer: { ring: 2, edge: 1.05, at: .11, soft: .3, v: .8 }, gut: { ring: 2.2, edge: 1.9, at: .3, soft: .5, v: 1.25 } }, STRUNG = new Map();
function strung(kind, m) {
  const key = kind + m; let b = STRUNG.get(key); if (b) return b; const q = STRING[kind], sr = 24000, f = 440 * 2 ** ((m - 69) / 12), N = Math.round(sr / f - q.soft), real = sr / (N + q.soft), n = Math.floor(sr * Math.min(3.2, q.ring)), d = new Float32Array(n), keep = 10 ** (-3 / (real * q.ring)), top = Math.min(40, Math.floor(N / 2.4));
  for (let h = 1; h <= top; h++) { const a = Math.sin(Math.PI * h * q.at) / h ** q.edge, p = h * h * 1.7; for (let i = 0; i < N; i++) d[i] += a * Math.sin(2 * Math.PI * h * i / N + p); }
  for (let i = N; i < n; i++) d[i] = keep * ((1 - q.soft) * d[i - N] + q.soft * (i > N ? d[i - N - 1] : d[0]));
  let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(d[i])); const end = n * .7; for (let i = 0; i < n; i++) d[i] *= .9 / pk * Math.min(1, i / 50) * (i > end ? 1 - (i - end) / (n - end) : 1);
  const buf = ac.createBuffer(1, n, sr); buf.copyToChannel(d, 0); b = { buf, real }; STRUNG.set(key, b); return b;
}
function pluck(kind, f, n, v, o) { const m = Math.round((69 + 12 * Math.log2(f / 440)) / 3) * 3, b = strung(kind, m), s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b.buf; s.playbackRate.value = f / b.real; g.gain.value = v * STRING[kind].v; s.connect(g).connect(o); s.start(n); }

// ---------- blown, bowed and sung notes: how strong each overtone is ----------
const TIMBRE = { flute: [1, .07, .1, .02, .015], viol: [1, .5, .34, .24, .15, .11, .07, .05, .03], horn: [1, .6, .34, .18, .09, .05, .02], reed: [.8, .7, .5, .3, .2, .12, .07, .04], voice: [1, .42, .2, .07, .04] }, WAVES = { ac: null };
function overtones(k) { if (WAVES.ac !== ac) { for (const q in WAVES) delete WAVES[q]; WAVES.ac = ac; } return WAVES[k] ||= ac.createPeriodicWave(new Float32Array(TIMBRE[k].length + 1), new Float32Array([0, ...TIMBRE[k]])); }
function blow(k, f, n, len, at, rel, v, o, { vib = 0, low = 0, det = 0 } = {}) {
  const s = ac.createOscillator(), g = ac.createGain(), end = n + Math.max(len, at); s.setPeriodicWave(overtones(k)); s.frequency.value = f; s.detune.value = det; g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + at); g.gain.setTargetAtTime(v * .8, n + at, len * .6 + .1); g.gain.setTargetAtTime(0, end, rel / 3);
  if (low) { const b = ac.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = low; b.Q.value = .5; s.connect(b).connect(g); } else s.connect(g); g.connect(o); s.start(n); s.stop(end + rel * 1.8);
  if (vib && len > .35) { const l = ac.createOscillator(), a = ac.createGain(); l.frequency.value = 4.7; a.gain.setValueAtTime(0, n + .18); a.gain.linearRampToValueAtTime(vib, n + .6); l.connect(a).connect(s.detune); l.start(n); l.stop(end + rel * 1.8); }
}
function puff(f, q, n, dec, v, o, type = 'bandpass') { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + .006); g.gain.exponentialRampToValueAtTime(.0005, n + dec); s.connect(b).connect(g).connect(o); s.start(n, Math.random()); s.stop(n + dec + .02); }
function thud(f, to, n, dec, v, o) { const s = ac.createOscillator(), g = ac.createGain(); s.frequency.setValueAtTime(f, n); s.frequency.exponentialRampToValueAtTime(to, n + dec * .5); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + .005); g.gain.exponentialRampToValueAtTime(.0005, n + dec); s.connect(g).connect(o); s.start(n); s.stop(n + dec + .03); }
// every player: (pitch, when, how long, how loud, where to)
const BAND = {
  lute: (f, n, l, v, o) => pluck('lute', f, n, v, o), harp: (f, n, l, v, o) => pluck('harp', f, n, v, o), gut: (f, n, l, v, o) => pluck('gut', f, n, v, o),
  dulcimer(f, n, l, v, o) { pluck('dulcimer', f * 1.0012, n, v * .6, o); pluck('dulcimer', f * .9988, n + .006, v * .6, o); },
  flute(f, n, l, v, o) { blow('flute', f, n, l, .07, .18, v * .62, o, { vib: 9 }); puff(f * 2, 2, n, .12, v * .07, o); },
  fiddle(f, n, l, v, o) { blow('viol', f, n, l, .06, .16, v * .42, o, { vib: 9, low: 1900 }); },
  viol(f, n, l, v, o) { for (const det of [-5, 5]) blow('viol', f, n, l, Math.min(.22, l * .3 + .03), .4, v * .3, o, { vib: 6, low: 1100, det }); },
  reed(f, n, l, v, o) { blow('reed', f, n, l, .05, .14, v * .4, o, { vib: 11, low: 1500 }); },
  horn(f, n, l, v, o) { for (const det of [-4, 4]) blow('horn', f, n, l, .09, .28, v * .36, o, { low: 1000, det }); },
  choir(f, n, l, v, o) { for (const det of [-11, 0, 10]) blow('voice', f, n, l, Math.min(.5, l * .4 + .05), .8, v * .27, o, { vib: 12, low: 1000, det }); },
  drone(f, n, l, v, o) { blow('viol', f, n, l, .6, .9, v * .6, o, { low: 480, det: 3 }); }
};
const SKIN = { O: (n, v, o) => { thud(92, 62, n, .5, v, o); puff(260, .7, n, .07, v * .3, o); }, o: (n, v, o) => thud(150, 112, n, .26, v * .5, o), t: (n, v, o) => puff(950, 1.1, n, .05, v * .22, o), j: (n, v, o) => { puff(5200, 1.6, n, .09, v * .05, o); }, W: (n, v, o) => { thud(70, 41, n, .95, v * 1.35, o); puff(170, .7, n, .16, v * .55, o); }, m: (n, v, o) => { for (const [q, a, d] of [[1, .1, .7], [2.74, .05, .4]]) thud(620 * q, 618 * q, n, d, v * a, o); } };
// hand drums. One letter for each half beat: eight for four beats, six for a jig
const KIT = { soft: ['O..t.t', 'O.....t.'], jig: ['O.to.t'], frame: ['O..t.o', 'O..to.t.'], heart: ['W.....', 'W.......'], war: ['W..o.o', 'W..oW.oo'], ride: ['W.oW.o'], march: ['W..o..', 'W...o.o.'], forge: ['W..m..', 'W.m.W.mo'] };

// ---------- the songs ----------
// Each tune is four bars that end on a question, the same four with an answer (the closing bars), four bars of something else, and the answer again, as old dances do.
// One sign for each half beat, counted up the scale from the home note: 7 is an octave up, z is one below home. - holds the note, . is silence
const SCALE = { maj: [0, 2, 4, 5, 7, 9, 11], min: [0, 2, 3, 5, 7, 8, 10], dor: [0, 2, 3, 5, 7, 9, 10], phr: [0, 1, 3, 5, 7, 8, 10], mix: [0, 2, 4, 5, 7, 9, 10], har: [0, 2, 3, 5, 7, 8, 11], sun: [0, 1, 4, 5, 7, 8, 10] };
const CHORDS = { maj: [0, 3, 4, 5], min: [0, 2, 3, 5, 6], dor: [0, 2, 3, 6], phr: [0, 1, 6], mix: [0, 3, 6, 4], har: [0, 3, 4, 5], sun: [0, 1, 6] }; // only the ones with a clean fifth
const dig = c => c === '.' || c === '-' ? null : c >= 'x' ? c.charCodeAt(0) - 123 : +c, held = (m, i) => { let l = 1; while (m[i + l] === '-') l++; return l; };
function chordsFor(bars, s, six) { // the chord that fits each bar best
  return bars.map((m, b) => { if (b % 16 === 0 || b % 8 === 7) return 0; let best = 0, bs = -99; for (const c of CHORDS[s]) { let q = c ? 0 : .8; for (let i = 0; i < m.length; i++) { const d = dig(m[i]); if (d === null) continue; const w = held(m, i) * (i === 0 ? 1.8 : i % (six ? 3 : 4) ? .8 : 1.2), t = ((d - c) % 7 + 7) % 7; q += w * ({ 0: 1, 4: 1, 2: .7 }[t] ?? (t === 1 || t === 6 ? -.6 : -.3)); } if (q > bs) { bs = q; best = c; } } return best; });
}
const TR = (n, b, k, s, A, C, B, who) => { const [a, c, d] = [A, C, B].map(q => q.split(' ')), ans = [...a.slice(0, 4 - c.length), ...c], tune = [...a, ...ans, ...d, ...ans], six = a[0].length === 6, [lead, alt, pick, pad, kit] = who.split(' '); return { n, b, k, s, tune, six, ch: chordsFor(tune, s, six), lead, alt, pick, pad, kit }; };
const TRACKS = {
  // towns
  wickmere: TR('Lamplight over Wickmere', 88, 62, 'mix', '4---32 1-2-0- z-0-1- 2---1-', '0-----', '7---6- 5-4-3- 4-5-6- 4-----', 'lute flute harp viol soft'),
  village: TR('Bread and Bells', 92, 62, 'mix', '0-23-4 5-43-2 0-23-4 3-12--', '1-z0--', '4-56-7 6-54-3 4-56-5 4-21--', 'lute flute harp viol jig'),
  harbour: TR('The Saltmarket Shanty', 94, 57, 'dor', '0-01-2 3-21-z 0-01-2 3-4---', '1-z0--', '7-76-5 4-54-2 3-34-3 2-1-z-', 'fiddle lute lute drone jig'),
  market: TR('Merrowfair Fairground', 96, 60, 'maj', '4-43-2 1-23-- 4-43-2 1---z-', '1-z0--', '4-56-7 5-64-- 3-45-3 2-1---', 'flute dulcimer lute viol jig'),
  coldtown: TR('Smoke from Snowy Chimneys', 72, 57, 'min', '0---2-3- 4-----3- 2---1-z- 1-----..', '0-----..', '4---5-6- 7---4--- 5-4-3-2- 4-----..', 'harp flute harp choir -'),
  bazaar: TR('Spice and Shade', 84, 57, 'sun', '0---1-2- 3-2-1--- 2-3-4-3- 2---1---', '1-z-0---', '4---5-4- 3-4-2--- 3-2-1-2- 1-----..', 'lute reed lute drone frame'),
  // regions
  vale: TR('Green Hills Going Home', 78, 62, 'dor', '0-1-2-4- 3---2-1- 2---4-5- 4-----..', '2---1-z- 0-----..', '7---6-4- 5---4-2- 4-3-2-1- 2-----..', 'flute harp harp viol -'),
  wood: TR('What the Pines Know', 64, 57, 'min', '4-----3- 2---1--- 0---1-2- 1-----..', '1---z--- 0-----..', '4---6--- 7-----6- 5---3--- 4-----..', 'flute viol harp choir -'),
  marsh: TR('Mirefen Mist', 58, 57, 'phr', '0-----1- 0-....z- 0---2--- 1---....', '1---z--- 0---....', '4---3--- 2---1-.. 3---2--- 1---....', 'viol harp harp drone -'),
  field: TR('Barley in the Wind', 92, 62, 'maj', '0-2-4- 5---4- 3-2-1- 2-----', '1---z- 0-----', '7-6-5- 4---2- 3-4-5- 4-----', 'lute flute harp viol soft'),
  coast: TR('Long Walk by the Water', 76, 60, 'mix', '0---2- 4---3- 2---1- z-----', '1---z- 0-----', '4---6- 7---6- 5---4- 3---4-', 'flute harp lute viol -'),
  desert: TR('Sun on the Sunscar', 66, 55, 'sun', '4-----3- 2---1--- 0---1-2- 1-----..', '2-1-z--- 0-----..', '4---5--- 7---5-4- 3---2--- 1-----..', 'reed lute lute drone frame'),
  snow: TR('White Silence', 56, 60, 'min', '0-----2- 4------- 3-----1- 2-----..', '1---z--- 0-----..', '7-----6- 4------- 5---4-3- 4-----..', 'harp choir harp choir -'),
  ash: TR('Cinders', 60, 52, 'phr', '0------- 1---0--- 3---2--- 1---....', '1---z--- 0---....', '4-----3- 5---4--- 3---2--- 1---....', 'viol horn harp drone heart'),
  jungle: TR('Coral Drums', 90, 60, 'dor', '0.2-3-4. 3.2-0--. 0.2-4-5. 4-----..', '3.1-z-1. 0---....', '7-6-4-5. 4-2-3--. 4-3-1-2. 1---....', 'flute dulcimer lute viol frame'),
  storm: TR('Edge of the Thunder', 80, 52, 'min', '0---4--- 3-2-1--- 2---5--- 4-----..', '1---z--- 0-----..', '7---6--- 5-4-3--- 4---2--- 1-----..', 'viol horn harp choir heart'),
  crystal: TR('Singing Stones', 66, 62, 'maj', '0---4--- 5---4-2- 3-----1- 2-----..', '1---z--- 0-----..', '7---5--- 6---4--- 5---3-2- 4-----..', 'harp choir harp choir -'),
  canyon: TR('Red Rock Trail', 80, 55, 'dor', '0-0-2-3- 4---2--- 3-2-1-z- 1-----..', '1---z--- 0-----..', '4-4-5-6- 7---4--- 5-4-3-1- 2-----..', 'lute horn lute viol frame'),
  elder: TR('Older than Names', 56, 55, 'dor', '0---4--- 5-----4- 3---1--- 2-----..', '1---z--- 0-----..', '7---6--- 4-----5- 6---4--- 3-----..', 'choir harp harp viol -'),
  moor: TR('Heather and Rain', 66, 57, 'min', '4---3- 2---1- 0---1- 2-----', '1---z- 0-----', '4---5- 7---5- 4---2- 1-----', 'viol flute harp drone -'),
  cherry: TR('Petals', 74, 62, 'maj', '4-5-7--- 5-4-2--- 1-2-4--- 2-----..', '1---2-1- 0-----..', '7-8-9--- 7-5-4--- 5-4-2-1- 2-----..', 'harp flute harp viol -'),
  honey: TR('Honeywind', 94, 62, 'mix', '0-12-4 3-21-- 2-34-5 4-----', '3-21-z 0-----', '7-65-4 5-43-- 4-32-1 2-----', 'dulcimer flute lute viol soft'),
  glow: TR('Under the Glowcaps', 70, 57, 'dor', '0---3-4- 2-----.. 4---6-5- 4-----..', '3-1-z--- 0-----..', '7---4--- 5---3--- 4-2-1-3- 1-----..', 'harp flute harp choir -'),
  drown: TR('The Court Below the Waves', 52, 52, 'min', '0-----1- 2------- 3---2--- 1-------', '1---z--- 0-------', '4------- 5---4--- 3---2--- 1-------', 'choir viol harp drone -'),
  fossil: TR('Bones as Big as Boats', 76, 52, 'dor', '0---3--- 4-3-2--- 0---5--- 4-----..', '3-2-1-z- 0-----..', '7---4--- 6-5-4--- 3---2--- 1-----..', 'horn lute lute drone frame'),
  scorch: TR('The Mountain Breathes', 72, 50, 'phr', '0-0-1--- 0-----.. 2-2-3--- 1-----..', '2-1-z--- 0-----..', '4---5--- 4---2--- 3---1--- 2-1-z---', 'horn viol lute drone heart'),
  star: TR('Where the Stars Came Down', 58, 60, 'maj', '4-----2- 5------- 4---1--- 2-------', '1---z--- 0-------', '7---6--- 4------- 5---3--- 1-------', 'harp choir harp viol -'),
  // under the ground, and special places
  barrow: TR("The King's Long Sleep", 50, 50, 'min', '0-----2- 1---0--- z-----1- 1-------', '0-------', '4---3--- 2---1--- 3---2--- 1-------', 'choir viol harp drone -'),
  hollow: TR('Down into the Hollow', 54, 50, 'phr', '0-----.. 1---z-.. 0---2--- 1-----..', '1---z--- 0-----..', '4-----.. 3---2-.. 1---3--- 2-----..', 'viol harp harp drone heart'),
  tomb: TR('Dust of Kings', 58, 52, 'sun', '0---1-0- z---0--- 1---2-3- 1-------', '1---z--- 0-------', '4---3-2- 3---1--- 2---3-2- 1-------', 'reed lute lute drone -'),
  grove: TR('Roots Without End', 62, 57, 'dor', '0---2--- 4-----3- 4-2-1--- 2-----..', '1---z--- 0-----..', '4---6-7- 6---4--- 5-4-3-1- 2-----..', 'flute harp harp choir -'),
  rift: TR('The Rift Has No Floor', 60, 52, 'min', '0---4--- 6------- 5---3--- 4-------', '1---z--- 0-------', '7---8--- 6------- 5---4--- 1-------', 'choir harp harp viol -'),
  vault: TR('The Vault of Echoes', 62, 52, 'har', '0---2--- 4-----3- 2---1--- z-------', '1---z--- 0-------', '7---5--- 4-----2- 3---4--- 1-------', 'harp choir harp drone heart'),
  den: TR('Down Among the Teeth', 64, 52, 'phr', '0---1-0- z---.... 0---2-3- 1---....', '2-1-z--- 0---....', '4---3-2- 1---.... 2---3-2- 1---....', 'viol lute lute drone heart'),
  home: TR('Your Own Front Door', 72, 60, 'maj', '2-3-4- 5---4- 3-2-1- 2-----', '1-2-z- 0-----', '7---5- 4---2- 3-4-5- 4-----', 'lute harp harp viol -'),
  guild: TR('Good Tools, Good Hands', 90, 57, 'mix', '0-0-2-4- 3-2-1--- 2-2-4-5- 4-----..', '3-2-1-z- 0-----..', '7---6-5- 4-5-6--- 4-3-2-3- 1-----..', 'fiddle lute lute viol frame'),
  // bosses
  b_gulp: TR('Belly of the Marsh', 100, 50, 'dor', '0-0-2-0- 3-2-0--- 0-0-4-3- 2-1-z---', '1-z-0---', '4---3-2- 5---4--- 3-3-2-1- z---1---', 'reed viol lute drone war'),
  b_queenbee: TR('Royal Fury', 128, 57, 'phr', '0-1012 3-21-- 0-1012 1---z-', '1-z0--', '4-5432 3-43-1 2-3210 1-----', 'fiddle flute lute viol ride'),
  b_king: TR('Old King Dowse', 88, 50, 'har', '0---2-3- 4---3-2- 3---5--- 4-------', '1---z--- 0-------', '7---6--- 5-4-3--- 4---2--- 1---z---', 'horn choir harp choir march'),
  b_mouldking: TR('Spores in the Throne Room', 100, 50, 'phr', '0-1-0-z- 0---.... 2-3-2-1- 1---....', '2-1-z--- 0---....', '4-5-4-3- 2---.... 3-2-1-3- 1---....', 'viol lute lute choir war'),
  b_thornmother: TR('Eight Legs in the Dark', 118, 57, 'har', '0-2-1-0- z-0-1--- 0-2-3-4- 3-2-1---', '1-z-0---', '4-5-4-3- 2-3-2-1- 3-4-3-2- 1-2-z---', 'fiddle lute lute viol war'),
  b_pharaoh: TR('The Sun Never Forgets', 96, 52, 'sun', '0-1-2-3- 4---3-2- 1-2-3-2- 1-----..', '1-z-0---', '4-5-4-3- 4---2--- 3-2-1-2- 1---z---', 'reed choir lute drone war'),
  b_blacktide: TR('Blacktide Gives No Quarter', 124, 52, 'dor', '0-01-2 4-32-1 0-01-2 3-4---', '1-z0--', '7-76-5 6-54-2 3-34-2 1---z-', 'fiddle horn lute drone ride'),
  b_sandjaw: TR('Something Under the Sand', 112, 50, 'sun', '0.0.1-0. z...0... 2.2.3-2. 1...z...', '1-z-0---', '4-3-2-1- 2...1... 3-2-1-z- 1...0...', 'viol reed lute drone war'),
  b_admiral: TR('All Hands Lost', 88, 52, 'dor', '0---0-1- 2---0--- 3---3-2- 1-----..', '1---z--- 0-----..', '4---5--- 4-3-2--- 3---1--- 2-1-z---', 'horn choir harp drone march'),
  b_gnasher: TR('Tyrant', 106, 50, 'min', '0--00-1- 2---0--- 3--33-2- 1---z---', '1-z-0---', '4---4-3- 5---4--- 3---2--- 1---z---', 'horn viol lute drone war'),
  b_stormcaller: TR('Eye Wall', 128, 57, 'min', '0-2-4-2- 5---4--- 3-4-3-1- 2-----..', '1---z--- 0-----..', '7-6-4-6- 5---4--- 3-5-4-2- 1-----..', 'fiddle choir dulcimer choir war'),
  b_cindermaw: TR('Wings of Cinder', 118, 52, 'phr', '0-0-2--- 1-0-z--- 0-2-3--- 1-----..', '1---z--- 0-----..', '4---5--- 4-3-2--- 3---2-1- 2---1---', 'horn viol lute choir war'),
  b_frostmaw: TR('The Mountain Wakes Hungry', 92, 50, 'min', '0---4--- 3---2--- 0---5--- 4-------', '1---z--- 0-------', '7---4--- 6---5--- 3---2--- 1-------', 'choir horn harp viol march'),
  b_warden: TR('Keys Under Water', 84, 50, 'phr', '0-----1- 2---1--- 0---z--- 1---....', '0---....', '4---3--- 2---3-1- 2---1--- z---....', 'choir viol harp drone march'),
  b_ignarok: TR('Heart of the Forge', 106, 50, 'phr', '0-0-0-1- 2---1--- 0-0-0-3- 2---1---', '1-z-0---', '4-4-5-4- 3---2--- 2-2-3-1- z---1---', 'horn choir lute drone forge'),
  b_skarn: TR('It Hunts by Footsteps', 134, 50, 'phr', '0-00..1- 0---.... 2-22..1- 1---....', '1-z-0---', '4-3-2-3- 2-1-0-1- 3-2-1-z- 1---....', 'viol fiddle lute drone war'),
  b_choir: TR('The Pale Choir', 80, 57, 'har', '4---2- 0---2- 3---2- 1-----', '1---z- 0-----', '7---5- 4---3- 5---4- 1-----', 'choir viol harp choir ride'),
  b_astraxis: TR('Fallen Star', 114, 57, 'min', '0-4-5-4- 6---4--- 3-2-1-2- 4-----..', '1---z--- 0-----..', '7---6--- 8-7-6-4- 5-4-3-2- 1-----..', 'fiddle horn harp choir war'),
  b_colossus: TR('A Thousand Broken Mirrors', 84, 50, 'har', '0------- 3---2--- 4------- 1---z---', '1---z--- 0-------', '7---5--- 4------- 3---2--- 1-------', 'horn choir dulcimer choir march'),
  b_hush: TR('Say Nothing', 94, 50, 'phr', '0---..1- 0---.... 2---..1- 1---....', '1---z--- 0---....', '4---..3- 2---.... 3-2-1-.. 1---....', 'viol harp harp choir march'),
  b_unlit: TR('Before the First Flame', 122, 50, 'har', '0-2-4--- 3---2--- 3-4-5--- 4-----..', '1---z--- 0-----..', '7---8--- 7-5-4--- 5-4-3-2- 1---z---', 'horn choir lute choir war'),
  b_vault: TR('Trial of the Echo Hall', 110, 55, 'dor', '0-3-2-3- 4---2--- 3-1-z-1- 2-----..', '1-z-0---', '7---6-4- 5---3--- 4-3-2-1- 2-----..', 'horn fiddle lute viol war'),
  b_vaelith: TR('Vaelith Remembers You', 110, 55, 'har', '4---5--- 4-3-2--- 3---4-5- 4-----..', '1---z--- 0-----..', '7---9--- 8-7-5--- 7-5-4-3- 1-----..', 'choir fiddle harp choir war')
};
const midi = m => 440 * 2 ** ((m - 69) / 12), deg = (T, d) => { const s = SCALE[T.s]; return T.k + Math.floor(d / 7) * 12 + s[((d % 7) + 7) % 7]; };

// ---------- playing ----------
// In the world: two quiet bars, the tune twice (the second time by someone else), a last chord, then half a minute of only wind and birds. A boss song goes on and on
const REST = 32, songLen = (T, boss) => boss ? 32 : 35 + Math.ceil(REST * T.b / 30 / (T.six ? 6 : 8));
function startSong(k) {
  const n = ac.currentTime, fast = k.startsWith('b_') || MUS.on?.k.startsWith('b_'), old = MUS.on; if (old) { MUS.left[old.k] = old.step; old.g.gain.cancelScheduledValues(n); old.g.gain.setTargetAtTime(0, n, fast ? .22 : .9); const o = old; setTimeout(() => { o.g.disconnect(); o.w.disconnect(); }, fast ? 2500 : 7000); }
  if (!k) { MUS.on = null; return; } const g = ac.createGain(), w = ac.createGain(), T = TRACKS[k], boss = k.startsWith('b_'), per = T.six ? 6 : 8; g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(boss ? 1 : 1.6, n + (fast ? .3 : 2)); w.gain.value = boss ? .4 : .7; g.connect(musG); g.connect(w).connect(roomG);
  const was = boss ? 0 : Math.floor((MUS.left[k] || 0) / per), lap = songLen(T, boss), at = was % lap; // back in a place: go on with the next line of the tune, not from the top
  MUS.on = { k, g, w, step: (at < 2 || at > 29 ? Math.floor(was / lap + (at > 29 ? 1 : 0)) * lap : was - at + 2 + Math.ceil((at - 2) / 4) * 4) * per, at: n + (old ? fast ? .35 : 2.2 : .3) }; if ($('nowPl')) $('nowPl').textContent = nowPlaying();
}
function playStep(S) { // one half beat of the song that is on
  const T = TRACKS[S.k], per = T.six ? 6 : 8, sl = 30 / T.b, all = Math.floor(S.step / per), i = S.step % per, o = S.g, boss = S.k.startsWith('b_'), lap = songLen(T, boss), bar = all % lap, turn = Math.floor(all / lap), n = S.at + Math.random() * .008, base = boss ? 0 : 2;
  if (!boss && bar > 34) return; const t = bar - base, intro = t < 0, last = t >= 32, x = intro || last ? 0 : t % 16, second = t >= 16 && !last, c = intro || last ? 0 : T.ch[x], root = c > 3 ? c - 7 : c, mad = boss && MUS.mad, play = (who, d, up, l, v, at = n) => BAND[who](midi(deg(T, d) + up), at, l * sl, v, o);
  if (last) { if (t === 32 && i === 0) { [[0, -12], [4, -12], [7, -12], [7, 0]].forEach(([d, u], q) => play(T.pick, d, u, per, .17, n + q * .07)); play(T.pad, 0, -12, per * 1.4, .09); } return; }
  // the tune
  const who = second !== (turn % 2 === 1) ? T.alt : T.lead, m = T.tune[x], d = intro ? null : dig(m[i]);
  if (d !== null) { const l = held(m, i), plucked = who in STRING, v = (boss ? .25 : .2) * (i === 0 ? 1.08 : i % 2 ? .85 : .96) * (.94 + Math.random() * .1); if (l > 2 && !boss && Math.random() < .22) { play(who, d + 1, 0, .35, v * .5); play(who, d, 0, l, v, n + .09); } else play(who, d, 0, l, v); if (boss && second) play(T.lead, d, T.k > 54 ? -12 : 0, l, v * .6); else if (plucked && l > 3) play(who, root + (root + 4 > d ? 0 : 4), -12, l, v * .45); }
  // under it: a long note, a few soft strings, and a low string
  if (i === 0) { play(T.pad, root, -12, per, boss ? .1 : .07); if (second || boss) play(T.pad, root + 4, -12, per, boss ? .08 : .055); }
  const up = second || boss ? T.six ? [0, , 4, , 7, ,] : [0, , 4, , 7, , 4, ,] : T.six ? [0, , , 4, , ,] : [0, , , , 4, , 7, ,]; if (up[i] !== undefined) play(T.pick, root + up[i], -12, 1, (boss ? .11 : .085) * (i ? .85 : 1), n + Math.random() * .012);
  if (boss) { if (i % 2 === 0 || T.six && i % 3 === 2) play('gut', i >= per - 2 ? root + 4 : root, T.k > 52 ? -24 : -12, 1, i ? .17 : .24); } else if (i === 0) play('gut', root, T.k > 57 ? -24 : -12, 1, .17);
  const K = KIT[T.kit]; if (K && (boss || second || bar % 16 > 9)) { const p = K.find(q => q.length === per) || K[0], h = p[i % p.length]; if (SKIN[h]) SKIN[h](n, (boss ? .34 : .17) * (i === 0 ? 1.1 : .9), o); if (boss && x % 8 === 7 && i >= per - 3) SKIN.o(n, .36, o); if (mad && i % 2) SKIN.o(n, .26, o); }
}
