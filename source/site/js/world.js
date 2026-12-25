// World: the overworld terrain, the barrow dungeon, walkability and path-finding.
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vnoise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
const fbm = (x, y) => vnoise(x, y) * .55 + vnoise(x * 2.1, y * 2.1) * .3 + vnoise(x * 4.3, y * 4.3) * .15;

// An area is a walkable map with its own scene group, creatures and light sources.
class Area {
  constructor(id, x0, z0, w, h) {
    Object.assign(this, { id, x0, z0, w, h, root: new THREE.Group(), blocked: new Uint8Array(w * h), ents: [], lamps: [] });
  }
  cell(x, z) { const i = Math.floor(x - this.x0), j = Math.floor(z - this.z0); return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : j * this.w + i; }
  free(x, z) { const c = this.cell(x, z); return c >= 0 && !this.blocked[c]; }
  block(x, z, r) { for (let i = Math.floor(x - r); i <= x + r; i++) for (let j = Math.floor(z - r); j <= z + r; j++) if (Math.hypot(i + .5 - x, j + .5 - z) <= r + .2) { const c = this.cell(i + .5, j + .5); if (c >= 0) this.blocked[c] = 1; } }
  blockBox(x, z, w, d) { for (let i = x - w / 2 + .01; i <= x + w / 2; i += .5) for (let j = z - d / 2 + .01; j <= z + d / 2; j += .5) { const c = this.cell(i, j); if (c >= 0) this.blocked[c] = 1; } }
  clear(ax, az, bx, bz) { // can you walk straight from a to b?
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / .3), px = -(bz - az) / (d || 1) * .28, pz = (bx - ax) / (d || 1) * .28;
    for (let i = 1; i <= n; i++) { const x = lerp(ax, bx, i / n), z = lerp(az, bz, i / n); if (!this.free(x + px, z + pz) || !this.free(x - px, z - pz)) return false; }
    return true;
  }
  nearestFree(x, z, fx = x, fz = z) {
    if (this.free(x, z)) return [x, z];
    let best = null, bd = 1e9;
    for (let r = 1; r < 9 && !best; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (Math.max(Math.abs(i), Math.abs(j)) === r) {
      const a = Math.floor(x) + i + .5, b = Math.floor(z) + j + .5;
      if (this.free(a, b)) { const d = Math.hypot(a - x, b - z) + Math.hypot(a - fx, b - fz) * .15; if (d < bd) { bd = d; best = [a, b]; } }
    }
    return best;
  }
  path(ax, az, bx, bz, cap = 60000) {
    const goal = this.nearestFree(bx, bz, ax, az); if (!goal) return [];
    if (!this.free(ax, az)) { const s = this.nearestFree(ax, az); if (s) [ax, az] = s; }
    if (this.clear(ax, az, ...goal)) return [goal];
    const { w, h, blocked } = this, S = this.cell(ax, az), G = this.cell(...goal); if (S < 0 || G < 0) return [];
    if (!this.cost) { this.cost = new Float32Array(w * h); this.from = new Int32Array(w * h); this.seen = new Uint32Array(w * h); this.done = new Uint32Array(w * h); this.run = 0; }
    const run = ++this.run, { cost, from, seen, done } = this, gx = G % w, gz = (G / w) | 0, heap = [[0, S]]; let left = cap;
    const est = c => { const a = Math.abs(c % w - gx), b = Math.abs(((c / w) | 0) - gz); return Math.max(a, b) + .414 * Math.min(a, b); };
    const push = n => { let i = heap.push(n) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= n[0]) break; heap[i] = heap[p]; i = p; } heap[i] = n; };
    const pop = () => { const t = heap[0], n = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= n[0]) break; heap[i] = heap[c]; i = c; } heap[i] = n; } return t; };
    cost[S] = 0; seen[S] = run; from[S] = -1; let near = S, nd = est(S);
    while (heap.length && left-- > 0) {
      const c = pop()[1]; if (done[c] === run) continue; done[c] = run; if (c === G) { near = G; break; }
      const e = est(c); if (e < nd) { nd = e; near = c; }
      const x = c % w, z = (c / w) | 0;
      for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) {
        if (!i && !j) continue; const a = x + i, b = z + j; if (a < 0 || b < 0 || a >= w || b >= h) continue;
        const n = b * w + a; if (blocked[n] || done[n] === run || (i && j && (blocked[z * w + a] || blocked[b * w + x]))) continue;
        const v = cost[c] + (i && j ? 1.414 : 1); if (seen[n] !== run || v < cost[n]) { cost[n] = v; seen[n] = run; from[n] = c; push([v + est(n) * 1.05, n]); }
      }
    }
    const raw = []; for (let c = near; c !== S && c >= 0; c = from[c]) raw.push([this.x0 + c % w + .5, this.z0 + ((c / w) | 0) + .5]);
    raw.reverse(); if (near === G && raw.length) raw[raw.length - 1] = goal;
    const out = []; let cx = ax, cz = az, i = 0;
    while (i < raw.length) { let j = Math.min(raw.length - 1, i + 24); while (j > i && !this.clear(cx, cz, ...raw[j])) j--; out.push(raw[j]); [cx, cz] = raw[j]; i = j + 1; }
    return out;
  }
}

// ---------- overworld ----------
const R = 300, WATER = -.62, N = 2 * R + 1;
const TOWNS = [{ n: 'Wickmere', x: 0, z: 20, r: 22 }, { n: 'Saltmarket', x: 122, z: 24, r: 22 }, { n: 'Hoarfell', x: 15, z: -140, r: 16 }, { n: 'Sunscar camp', x: 118, z: 132, r: 13 }, { n: 'Barleyholt', x: -110, z: 112, r: 17 },
  { n: 'Petalbrook', x: -20, z: 232, r: 19, wall: '#f4e6e0', roof: '#c9708a', roof2: '#d9839c' }, { n: 'Thornwick', x: -226, z: 222, r: 19, wall: '#b8ac98', roof: '#4f4668', roof2: '#5c5278' }, { n: 'Silverbough', x: -236, z: 6, r: 19, wall: '#dfe6d2', roof: '#3f7a62', roof2: '#4c8a70' },
  { n: 'Redrock', x: 142, z: 238, r: 19, wall: '#d99a6a', roof: '#8a4630', roof2: '#9a543c' }, { n: 'Glimmerhold', x: 52, z: -236, r: 19, wall: '#a9b4c9', roof: '#4a5f9a', roof2: '#5a70ae' }, { n: 'Port Coral', x: 228, z: 52, r: 19, wall: '#f6ecd2', roof: '#e0884a', roof2: '#eb9a5e' }];
const NEWT = TOWNS.filter(t => t.wall), ISLES = [[232, 56, 47], [236, -96, 38]];
const PONDS = [[36, 44, 9], [52, -8, 6], [60, 6, 5], [45, 12, 4.5], [61, -20, 5], [-28, -132, 12], [134, 118, 7], [-78, 132, 9], [-108, 22, 8], [18, 262, 9], [-64, 214, 7], [-262, 60, 10], [-200, -30, 8], [-190, 262, 9], [96, -262, 11], [10, -206, 8], [246, 84, 6]];
const PATHS = [[[0, 38], [0, 2], [0, -20], [18, -38], [30, -46]], [[0, 2], [-30, 6], [-50, 8], [-85, 12], [-125, 0], [-142, -60], [-148, -118]], [[0, 2], [28, 0], [50, 2]], [[0, -20], [-20, -36], [-36, -44], [-20, -80], [2, -115], [15, -132]], [[0, 34], [14, 38], [25, 41]], [[28, 0], [33, 24], [60, 27], [96, 24], [142, 24]], [[0, 38], [-4, 70], [-40, 95], [-96, 108], [-114, 112]], [[-4, 70], [40, 88], [82, 108], [118, 130]], [[122, 24], [124, 60], [120, 100], [118, 130]], [[-114, 112], [-120, 60], [-125, 0]], [[-4, 70], [-14, 130], [-26, 180], [-20, 226]], [[-114, 112], [-150, 160], [-200, 200], [-222, 218]], [[-20, 232], [-100, 238], [-170, 232], [-222, 222]], [[-125, 0], [-170, -4], [-232, 6]], [[-236, 6], [-240, 90], [-226, 216]], [[118, 132], [126, 180], [140, 232]], [[-20, 232], [60, 230], [136, 238]], [[15, -140], [30, -180], [50, -230]], [[212, 52], [246, 52]], [[228, 52], [232, 88]]];
const CLEAR = [[0, 21, 27], [32, -50, 13], [-24, -14, 8], [12, -5, 9], [-44, 60, 17], [122, 24, 25], [15, -140, 17], [118, 132, 15], [-110, 112, 20], [-39, -47, 14], [-150, -150, 15], [150, 160, 12], [-125, -6, 7], [8, 47, 8], ...NEWT.map(t => [t.x, t.z, 21]), [236, -96, 13], [-262, 150, 12], [258, 78, 10]];
const segDist = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const pathDist = (x, z) => { let m = 99; for (const p of PATHS) for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i]; if (x < Math.min(a[0], b[0]) - 9 || x > Math.max(a[0], b[0]) + 9 || z < Math.min(a[1], b[1]) - 9 || z > Math.max(a[1], b[1]) + 9) continue; m = Math.min(m, segDist(x, z, a, b)); } return m > 9 ? 9 : m + vnoise(x * .5, z * .5) * 1.2 - .6; };
const wob = (x, z) => (fbm(x * .05 + 40, z * .05) - .5) * 34;
const LAND = { // how strongly each region owns a spot, 0 to 1
  ash: (x, z) => { const w = wob(x, z); return smooth(-98, -120, x + w) * smooth(-72, -94, z + w); },
  snow: (x, z) => { const w = wob(z, x); return smooth(-88, -112, z + w) * (1 - LAND.ash(x, z)); },
  desert: (x, z) => { const w = wob(x, z); return smooth(56, 76, x + w) * smooth(76, 98, z + w); },
  wood: (x, z) => smooth(-20, -38, x) * smooth(-32, -18, z) * smooth(92, 72, z) * smooth(-112, -92, z),
  marsh: (x, z) => smooth(32, 44, x) * smooth(26, 14, z) * smooth(-38, -26, z) * smooth(86, 74, x),
  field: (x, z) => smooth(66, 84, z) * smooth(54, 40, x) * smooth(188, 170, z) * smooth(-196, -178, x),
  elder: (x, z) => x > -160 ? 0 : smooth(-172, -194, x + wob(x, z) * .5) * smooth(-112, -92, z) * smooth(128, 106, z),
  moor: (x, z) => x > -110 || z < 100 ? 0 : smooth(-122, -146, x + wob(z, x) * .4) * smooth(160, 186, z + wob(x, z) * .4 + smooth(-170, -200, x) * 55),
  cherry: (x, z) => z < 150 ? 0 : smooth(166, 190, z + wob(x, z) * .5) * smooth(-146, -122, x + wob(z, x) * .4) * smooth(76, 54, x),
  canyon: (x, z) => z < 160 || x < 40 ? 0 : smooth(178, 200, z + wob(x, z) * .5) * smooth(54, 76, x),
  crystal: (x, z) => z > -160 ? 0 : smooth(-174, -198, z + wob(x, z) * .5) * smooth(-84, -58, x + wob(z, x) * .4),
  jungle: (x, z) => x < 175 ? 0 : smooth(54, 42, Math.hypot(x - 232, z - 56)), storm: (x, z) => x < 175 ? 0 : smooth(46, 34, Math.hypot(x - 236, z + 96))
};
// what each land is called, its colour, light, and which trees grow there (tree number, weight) and how thickly
const REG = {
  jungle: { n: 'Palmreach Isle', col: '#5fa84a', mood: 'isle', trees: [[9, 5], [3, 3]], thick: .3 }, storm: { n: 'Stormwatch Isle', col: '#5d6b78', mood: 'stormy', trees: [[10, 1]], thick: .05 }, crystal: { n: 'Crystal Reach', col: '#b9cdea', mood: 'glitter', trees: [[11, 3], [4, 1]], thick: .1 }, canyon: { n: 'Redrock Canyon', col: '#c9744a', mood: 'canyon', trees: [[10, 1]], thick: .05 },
  elder: { n: 'Elderwood', col: '#3f7a5a', mood: 'elder', trees: [[8, 3], [0, 1]], thick: .26 }, moor: { n: 'Thornmoor', col: '#8d7a94', mood: 'moor', trees: [[10, 2], [2, 1]], thick: .05 }, cherry: { n: 'Cherrydown', col: '#a9c46a', mood: 'cherry', trees: [[6, 4], [1, 1]], thick: .12 },
  ash: { n: 'The Cinderlands', col: '#4f444b', mood: 'ashen', trees: [[5, 1]], thick: .1 }, snow: { n: 'Frostpeak', col: '#eef4f8', mood: 'snowy', trees: [[4, 1]], thick: .2 }, desert: { n: 'Sunscar Desert', col: '#e2bf80', mood: 'sands', trees: [[3, 1]], thick: .055 },
  marsh: { n: 'Mirefen Marsh', col: '#6d7a45', trees: [[7, 4], [1, 1]], thick: .035 }, wood: { n: 'Gloamwood', col: '#4d7f4c', trees: [[0, 6], [1, 4]], thick: .5 }, coast: { n: 'Salt Coast', col: '#8fb657', trees: [[1, 5], [2, 3], [3, 1]], thick: .06 }, field: { n: 'Goldfields', col: '#a9b254', trees: [[1, 7], [2, 2]], thick: .04 }, vale: { n: 'Wickmere Vale', col: '#7aa552', trees: [[1, 14], [2, 3], [0, 3]], thick: .075 }
};
const landAt = (x, z) => { for (const k of ['jungle', 'storm', 'crystal', 'canyon', 'elder', 'moor', 'cherry', 'ash', 'snow', 'desert']) if (LAND[k](x, z) > .5) return k; return x > 86 ? 'coast' : LAND.marsh(x, z) > .5 ? 'marsh' : LAND.wood(x, z) > .5 ? 'wood' : LAND.field(x, z) > .5 ? 'field' : 'vale'; };
const regionAt = (x, z) => REG[landAt(x, z)].n;
const sea = (x, z) => smooth(146, 160, x - 30 * smooth(82, 108, z) - 48 * smooth(172, 214, z) + (fbm(z * .04, x * .04) - .5) * 16) * (x < 170 ? 1 : Math.min(...ISLES.map(([a, b, q]) => { const d = Math.hypot(x - a, z - b) + (fbm(x * .06, z * .06) - .5) * 14; return smooth(q - 7, q + 5, d); })));
const edge = (x, z) => Math.max(smooth(276, 294, Math.max(-x, Math.abs(z)) + (fbm(x * .08, z * .08) - .5) * 14) * (1 - sea(x, z)));
const HGT = new Float32Array(N * N), PD = new Float32Array(N * N);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const x = i - R, z = j - R, pd = PD[j * N + i] = pathDist(x, z); let h = Math.max(0, fbm(x * .05 + 9, z * .05) * 5 - 1.6);
  const sn = LAND.snow(x, z), as = LAND.ash(x, z), de = LAND.desert(x, z);
  h += sn * (fbm(x * .035, z * .035 + 7) * 9 - 2.6) + as * (Math.abs(fbm(x * .05, z * .05) - .5) * 18) + de * Math.sin(x * .09 + fbm(x * .03, z * .03) * 9) * .9 + de * .9;
  const el = LAND.elder(x, z), mo = LAND.moor(x, z), ch = LAND.cherry(x, z), ca = LAND.canyon(x, z), cr = LAND.crystal(x, z), ju = LAND.jungle(x, z), sto = LAND.storm(x, z);
  if (el) h += el * fbm(x * .04, z * .04 + 3) * 3; if (mo) h += mo * (fbm(x * .03, z * .03 + 5) * 9 - 2.5); if (ch) h += ch * (fbm(x * .028 + 4, z * .028) * 7 - 2); if (ca) { const v = fbm(x * .035 + 8, z * .035) * 7, q = Math.floor(v); h += ca * (q + smooth(.6, .95, v - q) - 1.5) * 1.5; } if (cr) h += cr * (fbm(x * .04, z * .04 + 9) * 8 - 2.6) ; if (ju) h += ju * (fbm(x * .05, z * .05) * 5 - .6); if (sto) h += sto * fbm(x * .06, z * .06) * 6;
  h = Math.max(0, h);
  for (const t of TOWNS) h = lerp(h, .15 + (t.z < -90 ? 1.2 : 0), smooth(t.r + 12, t.r, Math.hypot(x - t.x, z - t.z)));
  h = lerp(h, h * .55, smooth(5, 1, pd)); h = lerp(h, h * .25, smooth(30, 42, x) * smooth(28, 16, z) * smooth(-36, -24, z) * smooth(90, 76, x));
  h = lerp(h, 1, smooth(13, 7, Math.hypot(x - 32, z + 52)));
  for (const [a, b, r] of PONDS) { if (Math.abs(x - a) > r + 6 || Math.abs(z - b) > r + 6) continue; const d = Math.hypot(x - a, z - b) + (vnoise(x * .4, z * .4) - .5) * 2; h = lerp(h, -1.7, smooth(r + 3, r - 2.5, d)); }
  h = lerp(h, -2.6, sea(x, z));
  HGT[j * N + i] = h + edge(x, z) * (12 + fbm(x * .1, z * .1) * 10) + vnoise(x * .9, z * .9) * .14;
}
function groundY(x, z) { const a = clamp(x + R, 0, N - 1.001), b = clamp(z + R, 0, N - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, q = j * N + i; return u + v < 1 ? HGT[q] + (HGT[q + 1] - HGT[q]) * u + (HGT[q + N] - HGT[q]) * v : HGT[q + N + 1] + (HGT[q + N] - HGT[q + N + 1]) * (1 - u) + (HGT[q + 1] - HGT[q + N + 1]) * (1 - v); }
const _hex = {}, hx = c => _hex[c] || (_hex[c] = new THREE.Color(c)), _gc = new THREE.Color();
function groundColor(x, z, y, pd) {
  const c = _gc.copy(hx('#6b9a4c')).lerp(hx('#8fb657'), clamp(fbm(x * .11, z * .11) * 1.7 - .3, 0, 1)), f = (k, t) => t > .004 && c.lerp(hx(k), t);
  f('#4d7f4c', LAND.wood(x, z) * .75); f('#6d7a45', LAND.marsh(x, z) * .9); f('#a9b254', LAND.field(x, z) * .6);
  const de = LAND.desert(x, z), sn = LAND.snow(x, z) * (1 - LAND.crystal(x, z)), as = LAND.ash(x, z), nz = clamp(fbm(x * .16, z * .16) * 2 - .7, 0, 1);
  f('#3f7a5a', LAND.elder(x, z) * .85); f('#5d9468', LAND.elder(x, z) * nz * .5); f('#8d9a5c', LAND.moor(x, z) * .8); f('#9a78a8', LAND.moor(x, z) * nz * .85); f('#a9c86a', LAND.cherry(x, z) * .8); f('#efb4c4', LAND.cherry(x, z) * nz * .6); f('#5fae4c', LAND.jungle(x, z) * .9); f('#66737c', LAND.storm(x, z)); f('#4f5a52', LAND.storm(x, z) * nz * .7);
  f('#e2bf80', de); f('#d3a868', de * clamp(fbm(x * .2, z * .08) * 1.6 - .5, 0, 1) * .7); f('#eef4f8', sn); f('#c9dbe6', sn * clamp(fbm(x * .15, z * .15) * 2 - .8, 0, 1) * .8); f('#4f444b', as); f('#6b4a45', as * clamp(fbm(x * .2, z * .2) * 2 - .8, 0, 1) * .8);
  f('#c9744a', LAND.canyon(x, z)); f('#a8553a', LAND.canyon(x, z) * clamp(Math.sin(y * 4.2) * .5 + .3, 0, 1) * .8); f('#b9cdea', LAND.crystal(x, z)); f('#8fa8dc', LAND.crystal(x, z) * nz * .8);
  for (const t of NEWT) { const d = Math.hypot(x - t.x, z - t.z); if (d < 16) f('#c4b192', smooth(12, 8, d) * .85); }
  f('#98917f', smooth(20, 10, Math.hypot(x + 40, z + 46)) * .8); f(sn > .5 ? '#a8a5a8' : as > .5 ? '#7d6a62' : '#c2a273', smooth(2.3, 1.2, pd)); f('#b9a582', smooth(9, 5.5, Math.hypot(x, z - 19))); f('#c4b192', smooth(13, 9, Math.hypot(x - 122, z - 24)) * .9);
  f(sn > .5 ? '#b9d3df' : '#dcc794', smooth(-.05, -.4, y)); f('#5a8d82', smooth(-.6, -1.4, y)); f(sn > .4 ? '#dfe8ee' : as > .4 ? '#3f363c' : de > .4 ? '#b98f62' : '#8b8791', smooth(6.5, 11, y + fbm(x * .3, z * .3) * 4));
  return c;
}
const over = new Area('over', -R, -R, 2 * R, 2 * R); over.y = groundY;
for (let j = 0; j < 2 * R; j++) for (let i = 0; i < 2 * R; i++) { const x = i - R + .5, z = j - R + .5; if (groundY(x, z) < -.42 || (Math.max(-x, Math.abs(z)) > 268 && edge(x, z) > .16)) over.blocked[j * 2 * R + i] = 1; }
function instanced(parts, spots, area, glow) { // spots: [x, z, scale, turn]
  const g = parts.isBufferGeometry ? parts : fuse(parts, .07), m = new THREE.InstancedMesh(g, glow ? GLOW : MAT, spots.length), o = new THREE.Object3D();
  m.castShadow = !glow; m.receiveShadow = !glow; m.frustumCulled = false;
  spots.forEach(([x, z, s = 1, r = 0, y], i) => { o.position.set(x, y ?? area.y(x, z), z); o.rotation.set(0, r, 0); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  area.root.add(m); return m;
}
const HOUSES = [], DOCKS = [], ISLEDOCK = [[186, 52], [200, -96]];
const CH = 50, chunks = []; let mapPix = null;
function scatter(parts, spots, opt = {}) { // same model many times, split into tiles so far ones are skipped
  const g = fuse(parts, .07), by = {}, out = []; spots.forEach((s, i) => { (by[Math.floor(s[0] / CH) + ',' + Math.floor(s[1] / CH)] ||= []).push(i); });
  for (const k in by) { const m = instanced(g, by[k].map(i => spots[i]), over); m.computeBoundingSphere(); if (opt.flat) m.castShadow = false; m.frustumCulled = !opt.nodes; const c = m.boundingSphere.center; chunks.push({ m, x: c.x, z: c.z, r: m.boundingSphere.radius, far: opt.far || 999 }); by[k].forEach((i, n) => { out[i] = [m, n]; }); }
  return out;
}
function cullChunks(x, z, far) { if (G.area !== over) return; for (const c of chunks) c.m.visible = Math.hypot(c.x - x, c.z - z) - c.r < Math.min(far, c.far); }
function put(area, obj, x, z, ry = 0, r = 0, s = 1) { obj.position.set(x, area.y(x, z), z); obj.rotation.y = ry; if (s !== 1) obj.scale.setScalar(s); area.root.add(obj); if (r) area.block(x, z, r); return obj; }
function putHouse(x, z, w, d, a, b, c, ry, o = {}) { const m = put(over, house(w, d, a, b, { roof2: c, ...o }), x, z, ry); ry % Math.PI ? over.blockBox(x, z, d + 1, w + 1) : over.blockBox(x, z, w + 1, d + 1); const s = Math.sin(ry), k = Math.cos(ry); over.lamps.push([x + s * (d / 2 + 1), 2, z + k * (d / 2 + 1), '#ffb765', 9]); HOUSES.push([x, z, ry % Math.PI ? d : w, ry % Math.PI ? w : d]); return m; }
function putPost(x, z) { put(over, PROPS.post(), x, z, 0, .2); over.lamps.push([x + .5, 2.3, z, '#ffc070', 11]); }
const HP2 = Math.PI / 2; let lampTower;
function buildOverworld() {
  mapPix = new Uint8ClampedArray(4 * R * R * 4);
  for (let cj = 0; cj < 12; cj++) for (let ci = 0; ci < 12; ci++) {
    const pos = new Float32Array(2500 * 18), col = new Float32Array(2500 * 18); let o = 0;
    for (let j = cj * 50; j < cj * 50 + 50; j++) for (let i = ci * 50; i < ci * 50 + 50; i++) {
      const q = j * N + i, a = HGT[q], b = HGT[q + 1], d = HGT[q + N], e = HGT[q + N + 1], x = i - R, z = j - R, y = (a + b + d + e) / 4, c = groundColor(x + .5, z + .5, y, (PD[q] + PD[q + N + 1]) / 2);
      const h1 = .96 + hash(x, z) * .08, h2 = .96 + hash(z, x) * .08, set = (px, py, pz, h) => { pos[o] = px; pos[o + 1] = py; pos[o + 2] = pz; col[o] = c.r * h; col[o + 1] = c.g * h; col[o + 2] = c.b * h; o += 3; };
      set(x, a, z, h1); set(x, d, z + 1, h1); set(x + 1, b, z, h1); set(x + 1, b, z, h2); set(x, d, z + 1, h2); set(x + 1, e, z + 1, h2);
      if (y < WATER) c.copy(hx('#5aa7ba')); else c.multiplyScalar(clamp(.9 + (e - a) * -.25, .5, 1.25)); c.convertLinearToSRGB(); const p = (j * 2 * R + i) * 4; mapPix[p] = c.r * 255; mapPix[p + 1] = c.g * 255; mapPix[p + 2] = c.b * 255; mapPix[p + 3] = 255;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, MAT); m.receiveShadow = true; over.root.add(m); const c = g.boundingSphere; chunks.push({ m, x: c.center.x, z: c.center.z, r: c.radius, far: 999 });
  }
  { const w = new THREE.Mesh(new THREE.PlaneGeometry(1300, 1300), new THREE.MeshPhongMaterial({ color: '#4f9db0', transparent: true, opacity: .78, shininess: 90, specular: '#ffe2b8' })); w.rotation.x = -HP2; w.position.y = WATER; over.root.add(w); }
  // Wickmere
  for (const h of [[-12, 11, 7, 5.5, '#eadcc0', '#a8503c', '#b65c44', 0], [13, 11, 6.5, 5, '#d8cdb8', '#4d6b78', '#5a7986', 0], [-13, 29, 6, 5, '#e6d2b2', '#6f7d45', '#7c8b4f', HP2], [13.5, 28, 6, 5, '#efe3cc', '#8a4a5a', '#985768', -HP2], [-6, 40, 6, 5, '#e2d3b4', '#a8703c', '#b67c46', 0], [27, 20, 8, 6.5, '#d8d4c8', '#3f7f8a', '#4c8d98', -HP2]]) putHouse(...h);
  const sign = (x, z, ry) => { const s = PROPS.coinSign(); s.position.set(x, groundY(x, z) + 3.4, z); s.rotation.y = ry; over.root.add(s); };
  sign(23.6, 20, -HP2);
  lampTower = put(over, PROPS.lampTower(), 0, 18, 0, 2.7); put(over, PROPS.well(), -6.5, 24, .4, 1.2); put(over, PROPS.forge(), 19, 14.5, -.5, 1.4); over.lamps.push([18.6, 2, 15.6, '#ff8a3d', 18]);
  put(over, PROPS.stall(), -7, 16, .5, 1.5); put(over, PROPS.cart(), 7, 36, .8, 1.2); put(over, PROPS.market(), 12, -7, 0, 2.4);
  for (const [x, z] of [[-16, 14.6], [-15.2, 15], [9, 14.4], [17, 29.5], [-9.6, 41], [22.6, 16], [111, 14], [112, 14.6], [140, 18], [141, 18.6], [10, -146]]) put(over, PROPS.barrel(), x, z, x, .4);
  for (const [x, z] of [[9.2, 15.4], [-16.6, 15.6], [8.3, 14.6], [110.6, 15], [139.4, 30], [140.6, 30.4], [139.8, 31.2]]) put(over, PROPS.crate(), x, z, x, .5);
  for (const [x, z] of [[3.4, 9], [-3.4, 27], [3.4, 33], [-3, 4], [8, 20], [-8, 20.5], [-21, 6], [21, 3], [2.8, -14], [33, 21], [60, 24], [84, 28], [104, 21], [114, 27.5], [130, 27.5], [143, 21], [-2, 62], [-42, 92], [-86, 110], [-103, 116], [6, -136], [20, -130], [-14, -84], [-70, 7], [44, 92], [84, 112], [126, 62]]) putPost(x, z);
  { const f = []; for (let i = -4; i <= 4; i++) { f.push([-22 + i * 1.6, 35, 1, 0]); f.push([-22 + i * 1.6, 44, 1, 0]); } for (let i = 0; i < 9; i++) { f.push([-132 + i * 1.6, 96, 1, 0]); f.push([-132 + i * 1.6, 106, 1, 0]); f.push([-96 + i * 1.6, 128, 1, 0]); } scatter([box(1.7, .1, .08, '#8a6a48', 0, .75), box(1.7, .1, .08, '#8a6a48', 0, .4), box(.14, 1, .14, '#6e4f34', .8, .5)], f); f.forEach(([x, z]) => over.blockBox(x, z, 1.6, .4)); const crop = []; for (let i = 0; i < 12; i++) for (let j = 0; j < 7; j++) crop.push([-28.6 + i * 1.15, 36.5 + j * 1.05, rr(.8, 1.15), i + j]); for (let i = 0; i < 26; i++) for (let j = 0; j < 14; j++) crop.push([-150 + i * 1.2, 122 + j * 1.2, rr(.8, 1.2), i + j]); scatter([...[0, 1, 2, 3].map(i => cyl(.02, .03, .9, 3, '#d8b64c', Math.sin(i * 1.6) * .1, .45, Math.cos(i * 1.6) * .1, .1 * i - .15)), ...[0, 1, 2, 3].map(i => cyl(.05, .04, .22, 4, '#efcf66', Math.sin(i * 1.6) * .14, .95, Math.cos(i * 1.6) * .14))], crop, { flat: 1, far: 65 }); }
  // Saltmarket, the port and market town
  for (const h of [[108, 10, 8, 6, '#f0e4cc', '#3f7f8a', '#4c8d98', 0], [121, 8, 7, 6, '#e8d8d0', '#b8603c', '#c66c46', 0], [134, 9, 7, 6, '#dfe4e0', '#5a6f9a', '#677ca8', 0], [106, 39, 7, 6, '#efe3cc', '#8a4a5a', '#985768', Math.PI], [119, 41, 9, 7, '#d8d4c8', '#3f7f8a', '#4c8d98', Math.PI], [133, 40, 7, 6, '#eadcc0', '#a8703c', '#b67c46', Math.PI]]) putHouse(...h);
  sign(119, 36.8, Math.PI); put(over, PROPS.market(), 122, 24, 0, 2.4);
  [[112, 30, 2.6], [130, 31, 3.6], [112, 18, .4], [132, 17.4, -.4]].forEach(([x, z, r]) => put(over, PROPS.stall(), x, z, r, 1.4));
  for (const z of [16, 34]) { const d = put(over, PROPS.dock(), 156, z); d.position.y = -.1; for (let i = 148; i < 163; i++) for (let j = z - 1; j < z + 1; j++) { const c = over.cell(i + .5, j + .5); over.blocked[c] = 0; } DOCKS.push(z); const b = PROPS.boat(); b.position.set(160, WATER, z + 4); b.rotation.y = .2; over.root.add(b); }
  // Hoarfell
  for (const h of [[4, -148, 7, 6, '#a88a6a', '#e8f0f4', '#d3e0e8', 0], [16, -152, 9, 6, '#9a7c5e', '#e8f0f4', '#d3e0e8', 0], [28, -146, 7, 6, '#a88a6a', '#e8f0f4', '#d3e0e8', 0]]) putHouse(...h);
  sign(28, -142, 0); put(over, PROPS.snowman(), 9, -134, .5, .5); put(over, PROPS.snowman(), 23, -134.5, -.5, .5);
  // Sunscar camp and ruins
  for (const [x, z, r, c] of [[110, 126, .6, '#e8d2a4'], [111, 137, 1.4, '#d8b98a'], [125, 139, 3, '#e8d2a4'], [126, 125, -.7, '#c98f6b']]) put(over, PROPS.tent(c), x, z, r, 2.1); for (let i = 0; i < 9; i++) { const a = i * .698; put(over, PROPS.ruin(), 150 + Math.sin(a) * 11, 160 + Math.cos(a) * 11, a, .8); }
  // Barleyholt
  for (const h of [[-122, 104, 7, 6, '#efe3cc', '#a8503c', '#b65c44', HP2], [-110, 99, 8, 6, '#e6d2b2', '#6f7d45', '#7c8b4f', 0], [-97, 102, 6, 5, '#e2d3b4', '#a8703c', '#b67c46', -HP2], [-119, 121, 9, 7, '#a8503c', '#5a4a4a', '#665454', Math.PI]]) putHouse(...h); put(over, PROPS.well(), -106, 109, 0, 1.2); put(over, PROPS.cart(), -101, 120, 2, 1.2);
  // the six newer towns share one layout, each in its own colours
  for (const t of NEWT) { const { x, z, wall: w, roof: a, roof2: b } = t; for (const [p, q, W, D, ry] of [[-10, -12, 7, 6, 0], [0, -14, 8, 6, 0], [10, -12, 6.5, 5.5, 0], [-8, 14, 7, 6, Math.PI], [8, 14, 7, 6, Math.PI], [16, 1, 7, 6, -HP2]]) putHouse(x + p, z + q, W, D, w, a, b, ry); sign(x, z - 10.2, 0); put(over, PROPS.market(), x, z, 0, 2.4); for (const [p, q] of [[-7, -7], [8, -6], [-7, 7.5], [8, 7.5], [0, 10]]) putPost(x + p, z + q); put(over, PROPS.barrel(), x + 12, z - 7.6, 0, .4); put(over, PROPS.crate(), x + 13, z + 7, .4, .5); }
  for (const [x, z, b] of ISLEDOCK) { const d = put(over, PROPS.dock(), x, z); d.position.y = -.1; for (let i = x - 8; i < x + 7; i++) for (let j = z - 1; j < z + 1; j++) { const c = over.cell(i + .5, j + .5); if (c >= 0) over.blocked[c] = 0; } const s = PROPS.boat(); s.position.set(x - 3, WATER, z + 4); s.rotation.y = 1.4; over.root.add(s); }
  put(over, PROPS.tent('#5a4f5e'), 246, -88, 2, 2.1); for (let i = 0; i < 8; i++) { const a = i * .785; put(over, mesh([box(1.1, 4 + (i % 3), .9, '#4f5c6c', 0, 2), box(.5, .5, .95, '#7fd0ff', 0, 2.6)]), 236 + Math.sin(a) * 12, -96 + Math.cos(a) * 12, a, .8); } for (let i = 0; i < 9; i++) { const a = i * .698; put(over, mesh([cone(.3, 2.6, 5, '#5a4a52', 0, 1.1, 0, .3), cone(.2, 1.8, 5, '#6b5a62', .4, .8, .2, 0, 0, -.5)]), -262 + Math.sin(a) * 11, 150 + Math.cos(a) * 11, a, .5); }
  for (let i = 0; i < 150; i++) { const x = rnd() * 560 - 280, z = rnd() * 560 - 280, k = landAt(x, z); if (!['crystal', 'canyon', 'storm'].includes(k) || pathDist(x, z) < 4 || !over.free(x, z) || CLEAR.some(c => Math.hypot(x - c[0], z - c[1]) < c[2] + 2)) continue; const s = .7 + rnd() * .8; if (k === 'crystal') { put(over, PROPS.crystals(), x, z, rnd() * 6, 1.5, s); if (rnd() < .5) over.lamps.push([x, 1.5, z + 1.5, '#8fb8ff', 10]); } else if (k === 'canyon') put(over, PROPS.mesa(), x, z, rnd() * 6, 2.2, s); else put(over, PROPS.spire(), x, z, rnd() * 6, 1.8, s); }
  // Mirefen huts, barrow gate, Cinderlands
  for (const [x, z, r] of [[56, -1, -1.2], [50, -17, -.4], [66, -10, -1.4]]) put(over, PROPS.hut(), x, z, r, 2.1); over.lamps.push([53, 1.4, -13, '#9dff8a', 14]);
  put(over, PROPS.gate(), 32, -52, 0); over.blockBox(32, -58, 17, 13); over.blockBox(32, -52, 6, 1.6); for (const [x, z] of [[27.4, -50.4], [36.8, -50.6], [26.2, -47.6], [37.9, -47.4]]) over.block(x, z, .6);
  over.lamps.push([30, 3.2, -50.6, '#7fe8ff', 16], [34, 3.2, -50.6, '#7fe8ff', 16]);
  for (let i = 0; i < 110; i++) { const x = -284 + rnd() * 190, z = -284 + rnd() * 200; if (LAND.ash(x, z) < .8 || Math.hypot(x + 150, z + 150) < 13 || pathDist(x, z) < 4 || !over.free(x, z)) continue; put(over, PROPS.spire(), x, z, rnd() * 6, 1.8, .7 + rnd() * .7); over.lamps.push([x + .8, 1.4, z + 1.6, '#ff7a3a', 12]); }
  // trees, grass, flowers, rocks
  const used = {}, key = (x, z) => Math.floor(x / 3) + ',' + Math.floor(z / 3), clearOf = (x, z, d) => pathDist(x, z) > d && over.free(x, z) && !CLEAR.some(c => Math.hypot(x - c[0], z - c[1]) < c[2]) && !(x < -14 && x > -32 && z > 32 && z < 47) && !(x < -116 && x > -153 && z > 119 && z < 141);
  const spots = TREES.map(() => []);
  for (let i = 0; i < 60000; i++) {
    const x = rnd() * 580 - 290, z = rnd() * 580 - 290, k = key(x, z); if (used[k] || !clearOf(x, z, 2.6)) continue;
    const land = REG[landAt(x, z)]; if (rnd() > land.thick) continue;
    const [a, b] = [Math.floor(x / 3), Math.floor(z / 3)]; if ([[1, 0], [0, 1], [-1, 0], [0, -1]].some(([p, q]) => { const o = used[(a + p) + ',' + (b + q)]; return o && Math.hypot(o[0] - x, o[1] - z) < 2.7; })) continue;
let w = rnd() * land.trees.reduce((n, q) => n + q[1], 0), t = land.trees[0][0]; for (const [n, q] of land.trees) { w -= q; if (w < 0) { t = n; break; } } if ((t === 1 || t === 2) && rnd() < .6 && PONDS.some(q => Math.hypot(x - q[0], z - q[1]) < q[2] + 9)) t = 7; used[k] = [x, z]; spots[t].push([x, z, .85 + rnd() * .55, rnd() * 6]);
  }
  const all = spots.flat(), st = scatter([cyl(.24, .3, .4, 7, '#6b4630', 0, .2), cyl(.2, .2, .03, 7, '#d9b17c', 0, .41)], all.map(s => [s[0], s[1], .001]), { nodes: 1, far: 70 }); let si = 0;
  spots.forEach((list, k) => { const m = scatter(TREES[k], list, { nodes: 1 }); list.forEach((s, i) => { over.block(s[0], s[1], .35); addNode('tree' + k, over, s[0], s[1], { inst: m[i][0], idx: m[i][1], spot: s, stumps: st[si][0], sidx: st[si++][1] }); }); });
  const many = (n, d, f = () => true, s0 = .7) => { const a = []; for (let i = 0; i < n * 9 && a.length < n; i++) { const x = rnd() * 580 - 290, z = rnd() * 580 - 290; if (over.free(x, z) && Math.hypot(x, z - 19) > 8 && Math.hypot(x - 122, z - 24) > 12 && f(x, z) && pathDist(x, z) > d) a.push([x, z, s0 + rnd() * .7, rnd() * 6]); } return a; };
  const green = (x, z) => !['snow', 'ash', 'desert', 'canyon', 'crystal', 'storm'].includes(landAt(x, z)), F = { flat: 1, far: 62 };
  scatter([0, 1, 2, 3, 4].map(i => [place(new THREE.ConeGeometry(.05, .5, 3), Math.sin(i * 1.3) * .14, .22, Math.cos(i * 1.3) * .14, .25 * Math.cos(i), 0, .25 * Math.sin(i)), i % 2 ? '#8dbb55' : '#76a54c']), many(27000, 1.9, green), F);
  for (const c of ['#f3e9d2', '#e86f5c', '#8f7fe0']) scatter([cyl(.015, .015, .36, 3, '#5f9148', 0, .18), ball(.075, c, 0, .4), ball(.03, '#f5d35a', 0, .46), cyl(.015, .015, .26, 3, '#5f9148', .16, .13, .05), ball(.06, c, .16, .28, .05)], many(1400, 2, green), F);
  scatter([0, 1, 2, 3].map(i => cyl(.02, .03, 1.3 + i * .15, 3, '#7c8f4a', Math.sin(i * 2) * .16, .65, Math.cos(i * 2) * .16, .08)).concat([cyl(.06, .06, .3, 5, '#7a5236', 0, 1.35, .16)]), many(260, 2, (x, z) => LAND.marsh(x, z) > .6 && groundY(x, z) < .3), F);
  scatter([rock(.5, '#8f8a86', 0, .2, 0, .4, .2, 0, 1.2, .8, 1), rock(.28, '#a19b95', .5, .1, .25, 1)], many(800, 2.4, green)); scatter([rock(.6, '#dfe8ee', 0, .2, 0, .4, .2, 0, 1.2, .8, 1), rock(.4, '#8b93a0', .4, .1, .3, 1)], many(300, 2.4, (x, z) => LAND.snow(x, z) > .6));
  scatter([rock(.6, '#4c4048', 0, .2, 0, .4, .2, 0, 1.2, .8, 1), gem(.12, '#ff7a3a', .3, .4, .4)], many(200, 2.4, (x, z) => LAND.ash(x, z) > .6)); { const c = many(130, 2.6, (x, z) => LAND.desert(x, z) > .7 && clearOf(x, z, 2)); c.forEach(s => over.block(s[0], s[1], .3)); scatter([cyl(.24, .28, 1.8, 7, '#5f9158', 0, .9), ball(.24, '#5f9158', 0, 1.8), cyl(.13, .13, .5, 6, '#6fa565', .38, .9, 0, 0, 0, 1.57), cyl(.13, .13, .7, 6, '#6fa565', .6, 1.2), ball(.09, '#e86f8c', 0, 2.05)], c); }
  scatter([cyl(.05, .07, .22, 6, '#efe4cf', 0, .11), [place(new THREE.SphereGeometry(.17, 7, 4, 0, 6.3, 0, 1.6), 0, .19), '#cf4f42'], cyl(.03, .04, .14, 6, '#efe4cf', .2, .07), [place(new THREE.SphereGeometry(.1, 6, 3, 0, 6.3, 0, 1.6), .2, .12), '#cf4f42']], many(520, 2, (x, z) => LAND.wood(x, z) > .6 || LAND.elder(x, z) > .6), F);
  scatter([0, 1, 2, 3, 4].map(i => ball(.13, i % 2 ? '#a878b8' : '#8f5fa0', Math.sin(i * 1.3) * .2, .16 + (i % 3) * .08, Math.cos(i * 1.3) * .2)), many(1500, 2, (x, z) => LAND.moor(x, z) > .5), F); scatter([0, 1, 2, 3, 4, 5].map(i => box(.09, .015, .07, i % 2 ? '#f7c4d2' : '#ee9fb6', Math.sin(i * 2.1) * .5, .05, Math.cos(i * 1.7) * .5, 0, i)), many(1500, 1, (x, z) => LAND.cherry(x, z) > .5), F);
  scatter([0, 1, 2, 3, 4].map(i => cone(.12, 1, 3, i % 2 ? '#3f9a4a' : '#58b858', Math.sin(i * 1.26) * .32, .32, Math.cos(i * 1.26) * .32, Math.cos(i * 1.26) * 1, 0, -Math.sin(i * 1.26) * 1)), many(420, 2, (x, z) => LAND.jungle(x, z) > .5), F); scatter([rock(.7, '#a8553a', 0, .25, 0, .4, .2, 0, 1.3, .8, 1), rock(.4, '#c9744a', .5, .1, .3, 1)], many(220, 2.4, (x, z) => LAND.canyon(x, z) > .6)); scatter([gem(.22, '#8fb8ff', 0, .3, 0, .2, 0, .2, 1, 2, 1), gem(.16, '#c9a2ff', .25, .2, .1, 0, 0, -.5, 1, 2, 1)], many(320, 2, (x, z) => LAND.crystal(x, z) > .6), F);
}
{ const y0 = over.y; over.y = (x, z) => x > 178 && x < 208 && ISLEDOCK.some(d => Math.abs(z - d[1]) < 1.6 && Math.abs(x - d[0]) < 7.4) ? Math.max(.05, y0(x, z)) : x > 148.6 && x < 163 && DOCKS.some(d => Math.abs(z - d) < 1.6) ? Math.max(.05, y0(x, z)) : y0(x, z); }

// ---------- the barrow ----------
const DX = 700, TW = 41, TH = 48; // dungeon sits far from the overworld; tiles are 2 units
const ROOMS = [[17, 40, 7, 6], [14, 28, 13, 9], [2, 27, 9, 9], [30, 27, 9, 9], [12, 14, 17, 9], [32, 15, 7, 7], [11, 1, 19, 10], [19, 36, 3, 5], [10, 31, 5, 2], [26, 31, 5, 2], [19, 22, 3, 7], [28, 17, 5, 3], [19, 10, 3, 5]];
const tiles = new Uint8Array(TW * TH);
for (const [x, y, w, h] of ROOMS) for (let i = x; i < x + w; i++) for (let j = y; j < y + h; j++) tiles[j * TW + i] = 1;
const isFloor = (i, j) => i >= 0 && j >= 0 && i < TW && j < TH && tiles[j * TW + i];
const tx = i => DX + i * 2 + 1, tz = j => j * 2 + 1;
const barrow = new Area('barrow', DX, 0, TW * 2, TH * 2);
barrow.y = () => 0;
function buildBarrow() {
  const floor = [[], []], wall = [], a = barrow;
  for (let j = -1; j <= TH; j++) for (let i = -1; i <= TW; i++) {
    if (isFloor(i, j)) { floor[hash(i, j) > .75 ? 1 : 0].push([tx(i), tz(j), 1, Math.floor(hash(j, i) * 4) * Math.PI / 2]); continue; }
    a.blockBox(tx(i), tz(j), 1.98, 1.98);
    let near = false; for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) near = near || isFloor(i + p, j + q);
    if (near) wall.push([tx(i), tz(j), 1, Math.floor(hash(i, j) * 4) * Math.PI / 2]);
  }
  instanced([box(2, .2, 2, '#3f4757', 0, -.12), box(.93, .1, .93, '#5b6476', -.49, -.02, -.49), box(.93, .1, .93, '#545d6f', .49, -.02, -.49), box(1.92, .1, .93, '#5f687a', 0, -.02, .49)], floor[0], a);
  instanced([box(2, .2, 2, '#3f4757', 0, -.12), box(1.9, .1, 1.9, '#566072', 0, -.02), box(.9, .05, .1, '#3a4150', .2, .02, .3, 0, .6)], floor[1], a);
  instanced([box(2, 2.4, 2, '#4a5264', 0, 1.1), ...[0, 1, 2].flatMap(r => [0, 1].map(k => box(.95, .7, 2.06, ['#5d667a', '#667085', '#566073'][(r + k) % 3], -.5 + k, .42 + r * .78, 0))), ...[0, 1, 2].map(r => box(2.06, .7, .95, '#5f687c', 0, .42 + r * .78, .5)), box(2.1, .18, 2.1, '#717b90', 0, 2.42)], wall, a);
  const P = (n, i, j, ry = 0, r = 0) => put(a, PROPS[n](), DX + i * 2, j * 2, ry, r);
  for (const [i, j] of [[16.5, 30.5], [24.5, 30.5], [16.5, 34.5], [24.5, 34.5], [15, 16.6], [26, 16.6], [15, 20.6], [26, 20.6], [14, 4], [27, 4], [14, 8.4], [27, 8.4]]) P('pillar', i, j, 0, .7);
  for (const [i, j] of [[4.2, 29.4], [8.4, 29.4], [4.2, 33.4], [32.6, 29.4], [36.4, 29.4], [36.4, 33.4]]) { P('tomb', i, j, 0); a.blockBox(DX + i * 2, j * 2, 1.8, 3); }
  P('throne', 20.5, 2, 0, 1.6);
  for (const [i, j] of [[18, 43], [23, 34], [6.3, 31], [34, 34.8], [13.4, 21.6], [27.6, 15.2], [24, 6], [16, 9.6], [20, 25]]) P('bones', i, j, i);
  for (const [i, j] of [[17.7, 40.7], [23.3, 40.7], [18.4, 35.9], [22.6, 35.9], [18.4, 28.7], [22.6, 28.7], [2.7, 27.7], [10.3, 35.3], [30.7, 27.7], [38.3, 35.3], [18.4, 22.3], [22.6, 22.3], [12.7, 14.7], [28.3, 14.7], [32.7, 21.3], [38.3, 15.7], [18.4, 10.3], [22.6, 10.3], [11.7, 1.7], [29.3, 1.7]]) { P('torch', i, j, 0, .35); a.lamps.push([DX + i * 2, 2.3, j * 2, '#7fdcff', 26]); }
  put(a, PROPS.stairs(), DX + 41, 90.6, 0); a.blockBox(DX + 41, 91.4, 3, 1.2);
  a.lamps.push([DX + 41, 3, 88, '#ffd9a0', 22]);
}
