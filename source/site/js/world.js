// World: the overworld terrain, the barrow dungeon, walkability and path-finding.
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const HK = { x: new Int32Array(65536).fill(1e9), y: new Int32Array(65536), v: new Float64Array(65536) }, hashI = (i, j) => { const k = (i * 131 + j * 7919) & 65535; if (HK.x[k] === i && HK.y[k] === j) return HK.v[k]; HK.x[k] = i; HK.y[k] = j; return HK.v[k] = hash(i, j); }; // the same corners are asked for again and again while the ground is made
const vnoise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(hashI(i, j), hashI(i + 1, j), u), lerp(hashI(i, j + 1), hashI(i + 1, j + 1), u), v); };
const fbm = (x, y) => vnoise(x, y) * .55 + vnoise(x * 2.1, y * 2.1) * .3 + vnoise(x * 4.3, y * 4.3) * .15;

// An area is a walkable map with its own scene group, creatures and light sources.
class Area {
  constructor(id, x0, z0, w, h) {
    Object.assign(this, { id, x0, z0, w, h, root: new THREE.Group(), blocked: new Uint8Array(w * h), solid: new Uint8Array(w * h), base: null, label: null, dirty: true, ents: [], lamps: [] });
  }
  cell(x, z) { const i = Math.floor(x - this.x0), j = Math.floor(z - this.z0); return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : j * this.w + i; }
  mid(c) { return [this.x0 + c % this.w + .5, this.z0 + ((c / this.w) | 0) + .5]; }
  free(x, z) { const c = this.cell(x, z); return c >= 0 && !this.blocked[c]; }
  // While the world is being built, "blocked" holds roomy circles that keep scenery apart, and "solid" the real shapes. settle() then switches to the real shapes.
  mark(c) { if (c < 0) return; if (this.lift) { this.solid[c] = Math.max(0, this.solid[c] - 1); if (!this.solid[c] && !(this.base && this.base[c])) this.blocked[c] = 0; this.dirty = true; return; } if (this.solid[c] < 250) this.solid[c]++; if (this.settled) { this.blocked[c] = 1; this.dirty = true; } } // solid counts how many things stand on a tile, so one of them can be taken away again
  open(x, z) { const c = this.cell(x, z); if (c < 0) return; this.blocked[c] = this.solid[c] = 0; if (this.base) this.base[c] = 0; this.dirty = true; }
  settle() { const { blocked, base, solid } = this; for (let i = 0; i < blocked.length; i++) blocked[i] = (base && base[i]) || solid[i] ? 1 : 0; this.settled = this.dirty = true; }
  room(x, z, r) { for (let i = Math.floor(x - r); i <= x + r; i++) for (let j = Math.floor(z - r); j <= z + r; j++) if (Math.hypot(i + .5 - x, j + .5 - z) <= r + .2) { const c = this.cell(i + .5, j + .5); if (c >= 0) this.blocked[c] = 1; } }
  block(x, z, r) { if (!this.settled) this.room(x, z, r); this.mark(this.cell(x, z)); for (let i = Math.floor(x - r - 1); i <= x + r + 1; i++) for (let j = Math.floor(z - r - 1); j <= z + r + 1; j++) if (Math.hypot(i + .5 - x, j + .5 - z) <= r + .2) this.mark(this.cell(i + .5, j + .5)); }
  blockBox(x, z, w, d) {
    if (!this.settled) for (let i = x - w / 2 + .01; i <= x + w / 2; i += .5) for (let j = z - d / 2 + .01; j <= z + d / 2; j += .5) { const c = this.cell(i, j); if (c >= 0) this.blocked[c] = 1; }
    for (let i = Math.floor(x - w / 2 - 1); i <= x + w / 2 + 1; i++) for (let j = Math.floor(z - d / 2 - 1); j <= z + d / 2 + 1; j++) if (Math.abs(i + .5 - x) <= w / 2 + .36 && Math.abs(j + .5 - z) <= d / 2 + .36) this.mark(this.cell(i + .5, j + .5));
  }
  shape(obj, x, z) { // block exactly the tiles this model stands on, from its real triangles between ankle and head height
    obj.updateMatrixWorld(true); const v = new THREE.Vector3(), y0 = obj.position.y, hit = new Set(); let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
    obj.traverse(m => { const p = m.geometry?.attributes.position; if (!p) return; const ix = m.geometry.index, n = ix ? ix.count : p.count, T = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
      for (let t = 0; t < n; t += 3) {
        for (let k = 0; k < 3; k++) { v.fromBufferAttribute(p, ix ? ix.getX(t + k) : t + k).applyMatrix4(m.matrixWorld); T[k][0] = v.x; T[k][1] = v.y - y0; T[k][2] = v.z; }
        let q = clipY(clipY(T, .28, 1), 1.9, -1); if (!q.length) continue; let i0 = 1e9, i1 = -1e9, j0 = 1e9, j1 = -1e9; for (const [px, , pz] of q) { i0 = Math.min(i0, px); i1 = Math.max(i1, px); j0 = Math.min(j0, pz); j1 = Math.max(j1, pz); }
        for (let i = Math.floor(i0 - .5); i <= i1 + .5; i++) for (let j = Math.floor(j0 - .5); j <= j1 + .5; j++) { const e = i + ',' + j; if (!hit.has(e) && polyDist(q, i + .5, j + .5) <= .4) { hit.add(e); a = Math.min(a, i); b = Math.min(b, j); c = Math.max(c, i); d = Math.max(d, j); } }
      } });
    if (!hit.size) return this.mark(this.cell(x, z));
    const out = new Set(), go = [[a - 1, b - 1]]; out.add(go[0] + ''); // anything walled in all round is solid too
    while (go.length) { const [i, j] = go.pop(); for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const e = [i + p, j + q], k = e + ''; if (e[0] < a - 1 || e[1] < b - 1 || e[0] > c + 1 || e[1] > d + 1 || out.has(k) || hit.has(k)) continue; out.add(k); go.push(e); } }
    for (let i = a; i <= c; i++) for (let j = b; j <= d; j++) if (!out.has(i + ',' + j)) this.mark(this.cell(i + .5, j + .5));
  }
  clear(ax, az, bx, bz) { // is there a straight open line from a to b?
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / .3), px = -(bz - az) / (d || 1) * .28, pz = (bx - ax) / (d || 1) * .28;
    for (let i = 1; i <= n; i++) { const x = lerp(ax, bx, i / n), z = lerp(az, bz, i / n); if (!this.free(x + px, z + pz) || !this.free(x - px, z - pz)) return false; }
    return true;
  }
  sees(x, z, tx, tz, r) { // nothing solid between you and the thing itself (which may be solid)
    const d = Math.hypot(tx - x, tz - z), far = d - r - .75; for (let s = .25; s < far; s += .25) if (!this.free(x + (tx - x) * s / d, z + (tz - z) * s / d)) return false; return true;
  }
  nearestFree(x, z, fx = x, fz = z, lab = 0) {
    const ok = (a, b) => { const c = this.cell(a, b); return c >= 0 && !this.blocked[c] && (!lab || this.label[c] === lab); };
    if (ok(x, z)) return [x, z];
    let best = null, bd = 1e9;
    for (let r = 1; r < 9 && (!best || r < bd + 1); r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (Math.max(Math.abs(i), Math.abs(j)) === r) {
      const a = Math.floor(x) + i + .5, b = Math.floor(z) + j + .5;
      if (ok(a, b)) { const d = Math.hypot(a - x, b - z) + Math.hypot(a - fx, b - fz) * .15; if (d < bd) { bd = d; best = [a, b]; } }
    }
    return best;
  }
  regions() { // number every connected piece of ground, so we know at once whether a place can be reached
    const { w, h, blocked } = this, lab = this.label ||= new Int32Array(w * h), st = new Int32Array(w * h); lab.fill(0); let n = 0;
    for (let s = 0; s < blocked.length; s++) { if (blocked[s] || lab[s]) continue; let k = 0; st[k++] = s; lab[s] = ++n; while (k) { const c = st[--k], x = c % w; if (x && !blocked[c - 1] && !lab[c - 1]) { lab[c - 1] = n; st[k++] = c - 1; } if (x < w - 1 && !blocked[c + 1] && !lab[c + 1]) { lab[c + 1] = n; st[k++] = c + 1; } if (c >= w && !blocked[c - w] && !lab[c - w]) { lab[c - w] = n; st[k++] = c - w; } if (c + w < blocked.length && !blocked[c + w] && !lab[c + w]) { lab[c + w] = n; st[k++] = c + w; } } }
    this.dirty = false;
  }
  line(a, b) { // the straightest row of tiles from a to b, or null if something is in the way
    const { w, blocked } = this; let x = a % w, z = (a / w) | 0; const tx = b % w, tz = (b / w) | 0, dx = Math.abs(tx - x), dz = Math.abs(tz - z), sx = Math.sign(tx - x), sz = Math.sign(tz - z), n = Math.max(dx, dz), m = Math.min(dx, dz), out = []; let e = n >> 1;
    for (let i = 0; i < n; i++) { e += m; const both = e >= n; if (both) e -= n; const p = both || dx >= dz ? sx : 0, q = both || dx < dz ? sz : 0, c = (z + q) * w + x + p; if (blocked[c] || (p && q && (blocked[z * w + x + p] || blocked[(z + q) * w + x]))) return null; x += p; z += q; out.push(c); }
    return out;
  }
  // The shortest way from a to b. tiles: every tile, one step apart. want {r, ok}: stop at the first tile within r of b where ok(x, z) holds.
  path(ax, az, bx, bz, cap = 60000, tiles = false, want = null) {
    if (this.dirty) this.regions(); this.hit = false; const { w, h, blocked, label } = this;
    if (!this.free(ax, az)) { const s = this.nearestFree(ax, az); if (!s) return []; [ax, az] = s; }
    const S = this.cell(ax, az), lab = label[S], goals = new Set(); let g0 = 1e9, g1 = -1e9, h0 = 1e9, h1 = -1e9, end = null;
    const aim = c => { goals.add(c); const x = c % w, z = (c / w) | 0; g0 = Math.min(g0, x); g1 = Math.max(g1, x); h0 = Math.min(h0, z); h1 = Math.max(h1, z); };
    if (want) { const r = want.r; for (let i = Math.floor(bx - r); i <= bx + r; i++) for (let j = Math.floor(bz - r); j <= bz + r; j++) { const c = this.cell(i + .5, j + .5); if (c >= 0 && !blocked[c] && label[c] === lab && want.ok(i + .5, j + .5)) aim(c); } this.hit = goals.size > 0; }
    if (!goals.size) {
      end = this.nearestFree(bx, bz, ax, az, lab); if (!end && cap >= 60000) { let bd = 1e18, bc = -1; const gx = bx - this.x0 - .5, gz = bz - this.z0 - .5; for (let c = 0; c < label.length; c++) if (label[c] === lab) { const p = c % w - gx, q = ((c / w) | 0) - gz, d = p * p + q * q; if (d < bd) { bd = d; bc = c; } } if (bc >= 0) end = this.mid(bc); }
      if (!end) return []; aim(this.cell(...end)); if (!want) this.hit = true;
    }
    if (goals.has(S)) return tiles || !end ? [] : [end];
    let raw = goals.size === 1 ? this.line(S, goals.values().next().value) : null;
    if (!raw) {
      if (!this.cost) { this.cost = new Int32Array(w * h); this.from = new Int32Array(w * h); this.seen = new Uint32Array(w * h); this.done = new Uint32Array(w * h); this.run = 0; this.fan = Array.from({ length: 32 }, () => []); }
      const run = ++this.run, { cost, from, seen, done, fan } = this; for (const f of fan) f.length = 0;
      const est = (x, z) => { const a = x < g0 ? g0 - x : x > g1 ? x - g1 : 0, b = z < h0 ? h0 - z : z > h1 ? z - h1 : 0; return a > b ? 5 * a + 2 * b : 5 * b + 2 * a; }; // a straight step costs 5, a slanted one 7
      let f = est(S % w, (S / w) | 0), near = S, nd = f, left = cap, live = 1; cost[S] = 0; seen[S] = run; from[S] = -1; fan[f & 31].push(S);
      while (live > 0) {
        const pile = fan[f & 31]; if (!pile.length) { f++; continue; } const c = pile.pop(); live--; if (done[c] === run) continue; done[c] = run; if (goals.has(c)) { near = c; break; } if (left-- <= 0) break;
        const x = c % w, z = (c / w) | 0, e = est(x, z), g = cost[c]; if (e < nd) { nd = e; near = c; }
        for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) {
          if (!i && !j) continue; const a = x + i, b = z + j; if (a < 0 || b < 0 || a >= w || b >= h) continue; const n = b * w + a; if (blocked[n] || done[n] === run || (i && j && (blocked[z * w + a] || blocked[b * w + x]))) continue;
          const v = g + (i && j ? 7 : 5); if (seen[n] !== run || v < cost[n]) { cost[n] = v; seen[n] = run; from[n] = c; fan[(v + est(a, b)) & 31].push(n); live++; }
        }
      }
      const way = []; for (let c = near; c >= 0; c = from[c]) way.push(c); way.reverse(); raw = []; // then pull it straight wherever that is no longer
      for (let i = 0; i < way.length - 1;) { let j = Math.min(way.length - 1, i + 48), l = null; for (; j > i + 1; j -= j - i > 16 ? 4 : 1) if ((l = this.line(way[i], way[j]))) break; if (l) raw.push(...l); else { j = i + 1; raw.push(way[j]); } i = j; }
    }
    const pts = raw.map(c => this.mid(c)); if (tiles || !pts.length) return pts; if (end && goals.has(raw[raw.length - 1])) pts[pts.length - 1] = end;
    const out = []; let cx = ax, cz = az, i = 0;
    while (i < pts.length) { let j = pts.length - 1; while (j > i && !this.clear(cx, cz, ...pts[j])) j -= j - i > 24 ? Math.max(1, Math.min(j - i - 24, j - i >> 2)) : 1; out.push(pts[j]); [cx, cz] = pts[j]; i = j + 1; }
    return out;
  }
}
// keep the part of a polygon above (s = 1) or below (s = -1) a height
function clipY(q, y, s) { const o = []; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], p = (a[1] - y) * s, r = (b[1] - y) * s; if (p >= 0) o.push([a[0], a[1], a[2]]); if (p * r < 0) { const t = p / (p - r); o.push([a[0] + (b[0] - a[0]) * t, y, a[2] + (b[2] - a[2]) * t]); } } return o; }
// how far a spot is from a polygon seen from above (0 inside it)
function polyDist(q, x, z) { let d = 1e9, pos = 0, neg = 0; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], ux = b[0] - a[0], uz = b[2] - a[2], vx = x - a[0], vz = z - a[2], l = ux * ux + uz * uz, t = l ? Math.max(0, Math.min(1, (vx * ux + vz * uz) / l)) : 0, k = ux * vz - uz * vx; if (k > 1e-9) pos++; else if (k < -1e-9) neg++; d = Math.min(d, Math.hypot(vx - ux * t, vz - uz * t)); } return (pos && neg) || !(pos || neg) ? d : 0; }

const HP2 = Math.PI / 2;
// ---------- overworld ----------
const R = 300, EAST = 500, MW = R + EAST, WATER = -.62, N = MW + 1, NZ = 2 * R + 1; // the map runs from x -300 to 500 and z -300 to 300
// the six eastern islands: middle, size, dock and landing camp
const ISL = [
  { k: 'honey', n: 'Honeywind Isle', x: 322, z: -150, q: 42, dock: [283, -150], hub: [301, -150], boss: [342, -164] }, { k: 'glow', n: 'Glowcap Isle', x: 334, z: -20, q: 46, dock: [291, -20], hub: [338, -20], boss: [364, -40], town: 1 },
  { k: 'drown', n: 'The Drowned Court', x: 330, z: 128, q: 42, dock: [291, 128], hub: [308, 128], boss: [350, 138] }, { k: 'fossil', n: 'Fossil Isle', x: 436, z: 86, q: 46, dock: [393, 86], hub: [410, 86], boss: [460, 98] },
  { k: 'scorch', n: 'Mount Scorch', x: 434, z: -160, q: 48, dock: [389, -160], hub: [405, -160], boss: [442, -160] }, { k: 'star', n: 'Starfall Isle', x: 440, z: -32, q: 42, dock: [401, -32], hub: [417, -32], boss: [448, -32] }];
const PLOTS = [[4.5, 46], [7.5, 46], [4.5, 49], [7.5, 49], [-100, 116], [-97, 116], [-94, 116], [-100, 119.4], [-97, 119.4], [-94, 119.4], [-90, 196], [-87, 196], [-84, 196], [-90, 199.4], [-87, 199.4], [-84, 199.4]]; // farm plots: kept flat and free of grass
const TOWNS = [{ n: 'Wickmere', x: 0, z: 20, r: 22 }, { n: 'Saltmarket', x: 122, z: 24, r: 22 }, { n: 'Hoarfell', x: 15, z: -140, r: 16 }, { n: 'Sunscar camp', x: 118, z: 132, r: 13 }, { n: 'Barleyholt', x: -110, z: 112, r: 17 },
  { n: 'Petalbrook', x: -20, z: 232, r: 19, wall: '#f4e6e0', roof: '#c9708a', roof2: '#d9839c' }, { n: 'Thornwick', x: -226, z: 222, r: 19, wall: '#b8ac98', roof: '#4f4668', roof2: '#5c5278' }, { n: 'Silverbough', x: -236, z: 6, r: 19, wall: '#dfe6d2', roof: '#3f7a62', roof2: '#4c8a70' },
  { n: 'Redrock', x: 142, z: 238, r: 19, wall: '#d99a6a', roof: '#8a4630', roof2: '#9a543c' }, { n: 'Glimmerhold', x: 52, z: -236, r: 19, wall: '#a9b4c9', roof: '#4a5f9a', roof2: '#5a70ae' }, { n: 'Port Coral', x: 228, z: 52, r: 19, wall: '#f6ecd2', roof: '#e0884a', roof2: '#eb9a5e' }, { n: 'Sporehollow', x: 338, z: -20, r: 19, wall: '#d8ccd8', roof: '#6a4fae', roof2: '#7d60c4' }];
// eight more towns. plan: how the streets run. Their buildings and people are in towns.js
const T2 = [{ n: 'Merrowfair', x: 64, z: 68, plan: 'ring', wall: '#f3e6cf', roof: '#c9483a', roof2: '#d9a83a', pave: '#d3bd94' }, { n: 'Gullhaven', x: 118, z: -62, plan: 'cross', wall: '#eef0ea', roof: '#3f6f9a', roof2: '#5486b0', pave: '#c3bfb0' }, { n: 'Stonebridge', x: -84, z: -62, plan: 'row', wall: '#b9b4ac', roof: '#5f5a66', roof2: '#716b78', pave: '#a39d94' }, { n: 'Millbrook', x: -70, z: 180, plan: 'cross', wall: '#f1e3c4', roof: '#b0803a', roof2: '#c2934a', pave: '#c9b083' },
  { n: 'Dunehaven', x: 80, z: 174, plan: 'ring', wall: '#e6c793', roof: '#3f8f9a', roof2: '#c9683a', pave: '#d9b780', adobe: 1 }, { n: 'Skarhold', x: 104, z: -176, plan: 'cross', wall: '#8f7a64', roof: '#dfe9ef', roof2: '#c9dae4', pave: '#a8a5a8' }, { n: 'Cinderwatch', x: -226, z: -128, plan: 'ring', wall: '#6b5f66', roof: '#8a2f2a', roof2: '#a03c30', pave: '#7d6a62' }, { n: 'Foxhollow', x: -184, z: 78, plan: 'row', wall: '#a8845c', roof: '#4f7a3c', roof2: '#5f8d48', pave: '#b09468' }];
for (const t of T2) TOWNS.push({ n: t.n, x: t.x, z: t.z, r: 27 });
// the guilds: middle, and which way the gate faces (0 south, 1 east, 2 north, 3 west)
const GLD = { wood: { x: -90, z: -18, f: 0 }, farm: { x: -46, z: 134, f: 1 }, mine: { x: -62, z: -102, f: 3 }, craft: { x: 42, z: 118, f: 2 }, fish: { x: 84, z: -7, f: 0 }, range: { x: -172, z: 204, f: 3 }, gather: { x: 10, z: 162, f: 3 }, war: { x: 34, z: -79, f: 3 } }, GH = 11;
const gAt = (k, u, v) => { const g = GLD[k], a = g.f * Math.PI / 2, s = Math.round(Math.sin(a)), c = Math.round(Math.cos(a)); return [g.x + s * u + c * v, g.z + c * u - s * v]; }, fishAt = (k, u, v) => gAt(k, u - 1.4, v);
PLOTS.push(...[[2, -7], [2, -2.4], [2, 2.4], [2, 7], [-4, -7], [-4, -2.4], [-4, 2.4], [-4, 7]].map(([u, v]) => gAt('farm', u, v)));
const FLATS = [...Object.values(GLD).map(g => [g.x, g.z, 16.5]), [90, -66, 15], [44, 160, 15], [134, -140, 15], [-160, 92, 14], [98, 62, 14], [-196, -112, 13], [78, 136, 13], [-80, -190, 14]]; // level ground for courses, rings and lairs
const NEWT = TOWNS.filter(t => t.wall), PAVES = { Petalbrook: '#e3cfc4', Thornwick: '#8f8690', Silverbough: '#a8c09a', Redrock: '#d99a68', Glimmerhold: '#aab8d8', 'Port Coral': '#ecd9a4', Sporehollow: '#8f80a8' };
const TOWNPLAN = (() => { // where the houses stand in these seven towns: [across, down, which way the door looks]. The first six are built first; the second one is always the bank house
  const spots = [[-7, 5], [7, 5], [5.6, -5.4], [-11, 3], [-12, -5.6], [-13.6, 7.4], [2.4, -9], [-13, 1.4], [-6, 8.6]], at = (a, r) => [Math.sin(a) * r, Math.cos(a) * r, a + Math.PI], T = {}, deg = Math.PI / 180;
  T.Petalbrook = [150, 210, 105, 255, 70].map(a => at(a * deg, 15.5)).concat([165, 195, 138, 222, 112, 248, 86, 274, 60, 300, 38].map(a => at(a * deg, 25.5))); // a horseshoe, open to the south
  T.Thornwick = [[-13, -13, .45], [13, -11, -.5], [15, 5, -1.9], [-9, 15, 2.8], [7, 15.5, 3.5], [-21, -8, 1.2], [-23, 3, 1.75], [-20, 14, 2.2], [-11, -23, .2], [1, -23, -.25], [12, -21, .15], [23, -8, -1.3], [24, 4, -1.8], [19, 15, -2.4], [-2, 24, 3.3], [11, 24.5, 2.9]]; // crooked lanes
  T.Silverbough = Array.from({ length: 16 }, (_, k) => at(.5 + k * 2.4, 14.5 + k * .95)); // scattered between the trees
  T.Redrock = [[-9, -14, 0], [9, -14, 0], [-13, 14.5, Math.PI], [4, 15, Math.PI], [16.5, 3, -HP2]].concat([-22, -13.5, -4.5, 4.5, 13.5, 22].map(x => [x, -23, 0]), [[-22, -13, 0], [22, -13, 0], [-22, 5, HP2], [13, 23, Math.PI], [-5, 24, Math.PI]]); // terraces, one row above the other
  T.Glimmerhold = [60, 120, 240, 300, 0].map(a => at(a * deg, 16.5)).concat(Array.from({ length: 11 }, (_, k) => at((15 + k * 32.7) * deg, 26))); // a star
  T['Port Coral'] = [[16, -9, -HP2], [16, 1, -HP2], [16, 11, -HP2], [-6, 15, Math.PI], [5, 15.5, Math.PI], [25, -13, -HP2], [25, -4, -HP2], [25, 6, -HP2], [25, 15, -HP2], [-21, -10, HP2], [-21, 10, HP2], [-14, -20, 0], [10, -21, 0], [-14, 21, Math.PI], [1, 24, Math.PI], [12, 23, Math.PI]]; // rows that look out over the water
  T.Sporehollow = [[-13, -13], [13, -12], [14, 9]].flatMap(([p, q], c) => [0, 1, 2, 3].map(k => { const a = k * 1.57 + c, x = p * 1.35 + Math.sin(a) * 6.4, z = q * 1.35 + Math.cos(a) * 6.4; return [x, z, Math.atan2(-x, -z)]; })).concat([[-6, 17, Math.PI], [-17, 15, 2.4], [-3, 26, Math.PI], [-24, 2, HP2]]); // little groves
  for (const k in T) { T[k] = T[k].map(([x, z, r]) => { for (let n = 0; n < 16 && spots.some(s => Math.hypot(s[0] - x, s[1] - z) < 6.4); n++) { x *= 1.05; z *= 1.05; } return [x, z, r]; }); T[k].splice(1, 0, [0, -14, 0]); } return T;
})(), ISLES = [[232, 56, 47], [236, -96, 38], ...ISL.map(i => [i.x, i.z, i.q])];
const PONDS = [[...gAt('fish', -4, 0), 5.4], [36, 44, 9], [52, -8, 6], [60, 6, 5], [45, 12, 4.5], [61, -20, 5], [-28, -132, 12], [134, 118, 7], [-78, 132, 9], [-108, 22, 8], [18, 262, 9], [-64, 214, 7], [-262, 60, 10], [-200, -30, 8], [-190, 262, 9], [96, -262, 11], [10, -206, 8], [246, 84, 6], [334, 112, 6], [324, 148, 6], [352, 122, 5], [330, -128, 6]];
const PATHS = [[gAt('wood', 12.6, 0), [-92, 10]], [gAt('farm', 12.6, 0), [-17, 140]], [gAt('mine', 12.6, 0), [-80, -104]], [gAt('craft', 12.6, 0), [40, 88]], [gAt('fish', 12.6, 0), [79, 14], [82, 24]], [gAt('range', 12.6, 0), [-189, 192]], [gAt('gather', 12.6, 0), [-20, 155]], [gAt('war', 12.6, 0), [14, -62], [17, -40]], [[0, 38], [0, 2], [0, -20], [18, -38], [30, -46]], [[0, 2], [-30, 6], [-50, 8], [-85, 12], [-125, 0], [-142, -60], [-148, -118]], [[0, 2], [28, 0], [50, 2]], [[0, -20], [-20, -36], [-36, -44], [-20, -80], [2, -115], [15, -132]], [[0, 34], [14, 38], [25, 41]], [[28, 0], [35, 8], [37, 24], [60, 27], [96, 24], [142, 24]], [[0, 38], [-4, 70], [-40, 95], [-96, 108], [-114, 112]], [[-4, 70], [40, 88], [82, 108], [118, 130]], [[122, 24], [126.4, 33], [126.4, 47], [124, 60], [120, 100], [118, 130]], [[-114, 112], [-120, 60], [-125, 0]], [[-4, 70], [-14, 130], [-26, 180], [-20, 226]], [[-114, 112], [-127, 113], [-155, 121], [-156, 148], [-150, 160], [-200, 200], [-222, 218]], [[-20, 232], [-100, 238], [-170, 232], [-222, 222]], [[-125, 0], [-170, -4], [-232, 6]], [[-236, 6], [-240, 90], [-226, 216]], [[118, 132], [126, 180], [140, 232]], [[-20, 232], [60, 230], [136, 238]], [[15, -140], [22.4, -147], [22.4, -157], [30, -180], [50, -230]], [[212, 52], [246, 52]], [[228, 52], [232, 88]], ...ISL.map(i => [[i.dock[0] - 4, i.dock[1]], i.hub, i.boss]),
  // roads to the newer towns
  [[40, 88], [52, 80], [64, 68]], [[60, 27], [62, 46], [64, 68]], [[64, 68], [82, 66], [98, 62]], [[122, 24], [114.6, 17], [114.6, 2], [118, -30], [118, -62]], [[118, -62], [92, -48], [60, -43], [30, -46]], [[118, -62], [116, -110], [108, -150], [104, -176]], [[104, -176], [78, -204], [52, -230]],
  [[-36, -44], [-60, -54], [-84, -62], [-112, -64], [-142, -60]], [[-84, -62], [-80, -104], [-56, -148], [-14, -153], [-4, -141], [15, -140]], [[-56, -148], [-78, -184]], [[-148, -118], [-180, -116], [-226, -128]], [[-226, -128], [-232, -70], [-216, -28], [-212, 2]],
  [[-120, 60], [-150, 70], [-184, 78], [-212, 84], [-240, 90]], [[-26, 180], [-48, 180], [-70, 180], [-110, 172], [-150, 160]], [[80, 174], [100, 168], [124, 165]], [[80, 174], [66, 204], [60, 230]], [[80, 174], [58, 166], [44, 160]], [[82, 108], [78, 120], [78, 134]],
  ...T2.flatMap(t => t.plan === 'ring' ? [Array.from({ length: 13 }, (_, i) => [t.x + Math.sin(i * .5236) * 11.5, t.z + Math.cos(i * .5236) * 11.5])] : t.plan === 'row' ? [[[t.x - 25, t.z], [t.x + 25, t.z]]] : [[[t.x - (t.n === 'Gullhaven' ? 15 : 24), t.z], [t.x + 24, t.z]], [[t.x, t.z - 24], [t.x, t.z + 24]]])];
const CLEAR = [[0, 21, 27], [32, -50, 13], [-24, -14, 8], [12, -5, 9], [-44, 60, 17], [122, 24, 25], [15, -140, 17], [118, 132, 15], [-110, 112, 20], [-39, -47, 14], [-150, -150, 15], [150, 160, 12], [-125, -6, 7], [8, 47, 8], ...NEWT.map(t => [t.x, t.z, 29]), ...T2.map(t => [t.x, t.z, 29]), ...FLATS.map(([x, z, r]) => [x, z, r + 1]), [236, -96, 13], [-262, 150, 12], [258, 78, 10], ...ISL.flatMap(i => [[...i.hub, 9], [...i.boss, 11]])];
const segDist = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const pathDist = (x, z) => { let m = 99; for (const p of PATHS) for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i]; if (x < Math.min(a[0], b[0]) - 9 || x > Math.max(a[0], b[0]) + 9 || z < Math.min(a[1], b[1]) - 9 || z > Math.max(a[1], b[1]) + 9) continue; m = Math.min(m, segDist(x, z, a, b)); } return m > 9 ? 9 : m + vnoise(x * .5, z * .5) * .5 - .25; };
const roadAt = (x, z) => { let m = 99; for (const p of PATHS) for (let i = 1; i < p.length; i++) m = Math.min(m, segDist(x, z, p[i - 1], p[i])); return m; }; // exact distance to the nearest road
const squareAt = (x, z) => { let m = 99; for (const t of TOWNS) if (t.wall && t.plan !== 'ring' && Math.abs(x - t.x) < 12 && Math.abs(z - t.z) < 12) m = Math.min(m, Math.max(0, Math.hypot(x - t.x, z - t.z) - 4.3)); return m; }; // the paved square round each market tent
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
  ...Object.fromEntries(ISL.map(i => [i.k, (x, z) => x < 270 ? 0 : smooth(i.q + 9, i.q - 2, Math.hypot(x - i.x, z - i.z))])),
  jungle: (x, z) => x < 175 ? 0 : smooth(54, 42, Math.hypot(x - 232, z - 56)), storm: (x, z) => x < 175 ? 0 : smooth(46, 34, Math.hypot(x - 236, z + 96))
};
for (const k in LAND) if (!ISL.some(i => i.k === k)) { const f = LAND[k]; LAND[k] = (x, z) => x > 276 ? 0 : f(x, z); } // the mainland's weather stays on the mainland
// what each land is called, its colour, light, and which trees grow there (tree number, weight) and how thickly
const REG = {
  honey: { n: 'Honeywind Isle', col: '#c9c44a', mood: 'honeyed', trees: [[12, 5], [1, 2]], thick: .1 }, glow: { n: 'Glowcap Isle', col: '#6a5aa8', mood: 'glowy', trees: [[13, 1]], thick: .16 }, drown: { n: 'The Drowned Court', col: '#5f8a80', mood: 'drowned', trees: [[7, 3], [3, 1]], thick: .05 },
  fossil: { n: 'Fossil Isle', col: '#a8a05a', mood: 'primal', trees: [[14, 4], [3, 1]], thick: .13 }, scorch: { n: 'Mount Scorch', col: '#5a3a38', mood: 'scorched', trees: [[5, 1]], thick: .05 }, star: { n: 'Starfall Isle', col: '#4a4580', mood: 'starry', trees: [[11, 1]], thick: .05 },
  jungle: { n: 'Palmreach Isle', col: '#5fa84a', mood: 'isle', trees: [[9, 5], [3, 3]], thick: .3 }, storm: { n: 'Stormwatch Isle', col: '#5d6b78', mood: 'stormy', trees: [[10, 1]], thick: .05 }, crystal: { n: 'Crystal Reach', col: '#b9cdea', mood: 'glitter', trees: [[11, 3], [4, 1]], thick: .1 }, canyon: { n: 'Redrock Canyon', col: '#c9744a', mood: 'canyon', trees: [[10, 1]], thick: .05 },
  elder: { n: 'Elderwood', col: '#3f7a5a', mood: 'elder', trees: [[8, 3], [0, 1]], thick: .26 }, moor: { n: 'Thornmoor', col: '#8d7a94', mood: 'moor', trees: [[10, 2], [2, 1]], thick: .05 }, cherry: { n: 'Cherrydown', col: '#a9c46a', mood: 'cherry', trees: [[6, 4], [1, 1]], thick: .12 },
  ash: { n: 'The Cinderlands', col: '#4f444b', mood: 'ashen', trees: [[5, 1]], thick: .1 }, snow: { n: 'Frostpeak', col: '#eef4f8', mood: 'snowy', trees: [[4, 1]], thick: .2 }, desert: { n: 'Sunscar Desert', col: '#e2bf80', mood: 'sands', trees: [[3, 1]], thick: .055 },
  marsh: { n: 'Mirefen Marsh', col: '#6d7a45', trees: [[7, 4], [1, 1]], thick: .035 }, wood: { n: 'Gloamwood', col: '#4d7f4c', trees: [[0, 6], [1, 4]], thick: .5 }, coast: { n: 'Salt Coast', col: '#8fb657', trees: [[1, 5], [2, 3], [3, 1]], thick: .06 }, field: { n: 'Goldfields', col: '#a9b254', trees: [[1, 7], [2, 2]], thick: .04 }, vale: { n: 'Wickmere Vale', col: '#7aa552', trees: [[1, 14], [2, 3], [0, 3]], thick: .075 }
};
const landAt = (x, z) => { if (x > 270) for (const i of ISL) if (LAND[i.k](x, z) > .5) return i.k; for (const k of ['jungle', 'storm', 'crystal', 'canyon', 'elder', 'moor', 'cherry', 'ash', 'snow', 'desert']) if (LAND[k](x, z) > .5) return k; return x > 86 ? 'coast' : LAND.marsh(x, z) > .5 ? 'marsh' : LAND.wood(x, z) > .5 ? 'wood' : LAND.field(x, z) > .5 ? 'field' : 'vale'; };
const regionAt = (x, z) => REG[landAt(x, z)].n;
const sea = (x, z) => smooth(146, 160, x - 30 * smooth(82, 108, z) - 48 * smooth(172, 214, z) + (fbm(z * .04, x * .04) - .5) * 16) * (x < 170 ? 1 : Math.min(...ISLES.map(([a, b, q]) => { const d = Math.hypot(x - a, z - b) + (fbm(x * .06, z * .06) - .5) * 14; return smooth(q - 7, q + 5, d); })));
const edge = (x, z) => Math.max(smooth(276, 294, Math.max(-x, Math.abs(z)) + (fbm(x * .08, z * .08) - .5) * 14) * (1 - sea(x, z)));
function isleHeight(i, x, z) { // the shape of each eastern island
  const f = (s, o = 0) => fbm(x * s + o, z * s), d = Math.hypot(x - i.boss[0], z - i.boss[1]); let h = 0;
  if (i.k === 'honey') h = f(.04) * 5 - 1; if (i.k === 'glow') h = f(.05, 5) * 6 - 1.4; if (i.k === 'drown') h = f(.06, 2) * 2.4 - .3; if (i.k === 'fossil') { const v = f(.045, 8) * 5, q = Math.floor(v); h = (q + smooth(.55, .95, v - q) - 1) * 1.5; }
  if (i.k === 'scorch') { h = 12 * smooth(33, 13, d) + (Math.abs(f(.07) - .5)) * 7; h = lerp(h, 7.5, smooth(12.5, 9, d)); } if (i.k === 'star') h = f(.05, 3) * 3 + 4.5 * smooth(8, 0, Math.abs(d - 18)) ; if (i.k === 'star') h = lerp(h, .7, smooth(14, 10, d));
  h = Math.max(0, h); return lerp(h, .7, smooth(13, 7, Math.hypot(x - i.hub[0], z - i.hub[1])));
}
const HGT = new Float32Array(N * NZ), PD = new Float32Array(N * NZ);
for (let j = 0; j < NZ; j++) for (let i = 0; i < N; i++) {
  const x = i - R, z = j - R, pd = PD[j * N + i] = Math.min(pathDist(x, z), squareAt(x, z)); let h = Math.max(0, fbm(x * .05 + 9, z * .05) * 5 - 1.6);
  const sn = LAND.snow(x, z), as = LAND.ash(x, z), de = LAND.desert(x, z);
  h += sn * (fbm(x * .035, z * .035 + 7) * 9 - 2.6) + as * (Math.abs(fbm(x * .05, z * .05) - .5) * 18) + de * Math.sin(x * .09 + fbm(x * .03, z * .03) * 9) * .9 + de * .9;
  const el = LAND.elder(x, z), mo = LAND.moor(x, z), ch = LAND.cherry(x, z), ca = LAND.canyon(x, z), cr = LAND.crystal(x, z), ju = LAND.jungle(x, z), sto = LAND.storm(x, z);
  if (el) h += el * fbm(x * .04, z * .04 + 3) * 3; if (mo) h += mo * (fbm(x * .03, z * .03 + 5) * 9 - 2.5); if (ch) h += ch * (fbm(x * .028 + 4, z * .028) * 7 - 2); if (ca) { const v = fbm(x * .035 + 8, z * .035) * 7, q = Math.floor(v); h += ca * (q + smooth(.6, .95, v - q) - 1.5) * 1.5; } if (cr) h += cr * (fbm(x * .04, z * .04 + 9) * 8 - 2.6) ; if (ju) h += ju * (fbm(x * .05, z * .05) * 5 - .6); if (sto) h += sto * fbm(x * .06, z * .06) * 6;
  if (x > 270) for (const i of ISL) { const v = LAND[i.k](x, z); if (v) h = lerp(h, isleHeight(i, x, z), v); }
  h = Math.max(0, h);
  for (const t of TOWNS) h = lerp(h, .15 + (t.z < -90 ? 1.2 : 0), smooth(t.r + 12, t.r, Math.hypot(x - t.x, z - t.z))); for (const [a, b, q] of FLATS) { if (Math.abs(x - a) > q + 10 || Math.abs(z - b) > q + 10) continue; h = lerp(h, .15 + (b < -90 ? 1.2 : 0), smooth(q + 9, q, Math.hypot(x - a, z - b))); }
  h = lerp(h, h * .55, smooth(5, 1, pd)); h = lerp(h, h * .25, smooth(30, 42, x) * smooth(28, 16, z) * smooth(-36, -24, z) * smooth(90, 76, x));
  h = lerp(h, 1, smooth(13, 7, Math.hypot(x - 32, z + 52))); let bump = 1; for (const [a, b] of PLOTS) { const d = Math.max(Math.abs(x - a), Math.abs(z - b)); if (d < 4) { const k = smooth(3.6, 2.1, d); bump = Math.min(bump, 1 - k); } }
  for (const [a, b, r] of PONDS) { if (Math.abs(x - a) > r + 6 || Math.abs(z - b) > r + 6) continue; const d = Math.hypot(x - a, z - b) + (vnoise(x * .4, z * .4) - .5) * 2; h = lerp(h, -1.7, smooth(r + 3, r - 2.5, d)); }
  h = lerp(h, -2.6, sea(x, z));
  HGT[j * N + i] = h + edge(x, z) * (12 + fbm(x * .1, z * .1) * 10) + vnoise(x * .9, z * .9) * .14 * bump;
}
for (const [cx, cz] of [[6, 47.5], [-97, 117.7], [-87, 197.7]]) { const g = HGT[Math.round(cz + R) * N + Math.round(cx + R)]; for (let j = Math.round(cz) - 8; j <= cz + 8; j++) for (let i = Math.round(cx) - 9; i <= cx + 9; i++) { const d = Math.min(...PLOTS.map(([a, b]) => Math.max(Math.abs(i - a), Math.abs(j - b)))); if (d < 5) { const q = (j + R) * N + i + R; HGT[q] = lerp(HGT[q], g, smooth(4.6, 2.4, d)); } } } // level ground under the farm plots
function groundY(x, z) { const a = clamp(x + R, 0, N - 1.001), b = clamp(z + R, 0, NZ - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, q = j * N + i; return u + v < 1 ? HGT[q] + (HGT[q + 1] - HGT[q]) * u + (HGT[q + N] - HGT[q]) * v : HGT[q + N + 1] + (HGT[q + N] - HGT[q + N + 1]) * (1 - u) + (HGT[q + 1] - HGT[q + N + 1]) * (1 - v); }
const _hex = {}, hx = c => _hex[c] || (_hex[c] = new THREE.Color(c)), _gc = new THREE.Color();
function groundColor(x, z, y, pd) {
  const c = _gc.copy(hx('#6b9a4c')).lerp(hx('#8fb657'), clamp(fbm(x * .11, z * .11) * 1.7 - .3, 0, 1)), f = (k, t) => t > .004 && c.lerp(hx(k), t);
  f('#4d7f4c', LAND.wood(x, z) * .75); f('#6d7a45', LAND.marsh(x, z) * .9); f('#a9b254', LAND.field(x, z) * .6);
  const de = LAND.desert(x, z), sn = LAND.snow(x, z) * (1 - LAND.crystal(x, z)), as = LAND.ash(x, z), nz = clamp(fbm(x * .16, z * .16) * 2 - .7, 0, 1);
  f('#3f7a5a', LAND.elder(x, z) * .85); f('#5d9468', LAND.elder(x, z) * nz * .5); f('#8d9a5c', LAND.moor(x, z) * .8); f('#9a78a8', LAND.moor(x, z) * nz * .85); f('#a9c86a', LAND.cherry(x, z) * .8); f('#efb4c4', LAND.cherry(x, z) * nz * .6); f('#5fae4c', LAND.jungle(x, z) * .9); f('#66737c', LAND.storm(x, z)); f('#4f5a52', LAND.storm(x, z) * nz * .7);
  f('#e2bf80', de); f('#d3a868', de * clamp(fbm(x * .2, z * .08) * 1.6 - .5, 0, 1) * .7); f('#eef4f8', sn); f('#c9dbe6', sn * clamp(fbm(x * .15, z * .15) * 2 - .8, 0, 1) * .8); f('#4f444b', as); f('#6b4a45', as * clamp(fbm(x * .2, z * .2) * 2 - .8, 0, 1) * .8);
  f('#c9744a', LAND.canyon(x, z)); f('#a8553a', LAND.canyon(x, z) * clamp(Math.sin(y * 4.2) * .5 + .3, 0, 1) * .8); f('#b9cdea', LAND.crystal(x, z)); f('#8fa8dc', LAND.crystal(x, z) * nz * .8);
  if (x > 270) { const I = (k, a, b, m = .8) => { const v = LAND[k](x, z); f(a, v); f(b, v * nz * m); }; I('honey', '#8db04e', '#bdb552', .55); I('glow', '#4a6f7a', '#6a58a0'); I('drown', '#6f9a80', '#8fa890'); I('fossil', '#a39a58', '#b98f5a'); I('scorch', '#453a40', '#6b3a34'); I('star', '#4c4878', '#7a68b8'); f('#ff8a3a', LAND.scorch(x, z) * smooth(9.5, 7, Math.hypot(x - 442, z + 160)) * nz * .5); }
  for (const t of NEWT) { const d = Math.hypot(x - t.x, z - t.z); if (d < 16) f(PAVES[t.n], smooth(12, 8, d) * .85); }
  f('#98917f', smooth(20, 10, Math.hypot(x + 40, z + 46)) * .8); for (const t of T2) { const d = Math.hypot(x - t.x, z - t.z); if (d < 16) f(t.pave, smooth(t.plan === 'ring' ? 13 : 9, t.plan === 'ring' ? 10 : 6, d) * .9); }
  f(sn > .5 ? '#7f7d86' : as > .5 ? '#5a4a46' : de > .5 ? '#a87c4a' : '#8f6f48', smooth(3.4, 2.7, pd) * .85); f(sn > .5 ? '#c3bfc0' : as > .5 ? '#94807a' : de > .5 ? '#cfa466' : '#d8bb88', smooth(2.6, 2.1, pd)); // roads: a dark edge and a pale middle
  f('#b9a582', smooth(9, 5.5, Math.hypot(x, z - 19)) * .9); f('#c4b192', smooth(13, 9, Math.hypot(x - 122, z - 24)) * .9); // the two old town squares
  f(sn > .5 ? '#b9d3df' : '#dcc794', smooth(-.05, -.4, y)); f('#5a8d82', smooth(-.6, -1.4, y)); f(sn > .4 ? '#dfe8ee' : as > .4 ? '#3f363c' : de > .4 ? '#b98f62' : '#8b8791', smooth(6.5, 11, y + fbm(x * .3, z * .3) * 4));
  return c;
}
const over = new Area('over', -R, -R, MW, 2 * R); over.y = groundY;
for (let j = 0; j < 2 * R; j++) for (let i = 0; i < MW; i++) { const x = i - R + .5, z = j - R + .5; if (groundY(x, z) < -.42 || (Math.max(-x, Math.abs(z)) > 268 && edge(x, z) > .16)) over.blocked[j * MW + i] = 1; }
function instanced(parts, spots, area, glow, mat) { // spots: [x, z, scale, turn]
  const g = parts.isBufferGeometry ? parts : fuse(parts, .07), m = new THREE.InstancedMesh(g, glow ? GLOW : mat || MAT, spots.length), o = new THREE.Object3D();
  m.castShadow = !glow; m.receiveShadow = !glow; m.frustumCulled = false;
  spots.forEach(([x, z, s = 1, r = 0, y], i) => { o.position.set(x, y ?? area.y(x, z), z); o.rotation.set(0, r, 0); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  area.root.add(m); return m;
}
const HOUSES = [], DOORS = [], ROOFS = [], DOCKS = [], ISLEDOCK = [[186, 52], [200, -96], ...ISL.map(i => i.dock)];
const onDock = (x, z, m = 0) => ISLEDOCK.some(d => Math.abs(x - d[0]) < 7.5 + m && Math.abs(z - d[1]) < 1.6 + m) || [16, 34].some(d => x > 148 - m && x < 163.5 + m && Math.abs(z - d) < 1.6 + m), onPlot = (x, z, m = 1.9) => PLOTS.some(([a, b]) => Math.abs(x - a) < m && Math.abs(z - b) < m);
const CH = 50, chunks = []; let mapPix = null;
function scatter(parts, spots, opt = {}) { // same model many times, split into tiles so far ones are skipped
  const g = opt.leaf ? soften(fuse(parts, .07), .3) : fuse(parts, .07), by = {}, out = []; spots.forEach((s, i) => { (by[Math.floor(s[0] / CH) + ',' + Math.floor(s[1] / CH)] ||= []).push(i); });
  for (const k in by) { const m = instanced(g, by[k].map(i => spots[i]), over, false, opt.wind ? BLADE : opt.leaf ? LEAF : null); m.computeBoundingSphere(); if (opt.flat) m.castShadow = false; m.frustumCulled = !opt.nodes; const c = m.boundingSphere.center; chunks.push({ m, x: c.x, z: c.z, r: m.boundingSphere.radius, far: opt.far || 999 }); by[k].forEach((i, n) => { out[i] = [m, n]; }); }
  return out;
}
function cullChunks(x, z, far) { if (G.area !== over) return; for (const c of chunks) c.m.visible = Math.hypot(c.x - x, c.z - z) - c.r < Math.min(far, c.far < 100 ? c.far * GFXQ[GFX.now][3] * Math.sqrt(SEE.k) + SEE.z * .7 : c.far); }
function put(area, obj, x, z, ry = 0, r = 0, s = 1) { obj.position.set(x, area.y(x, z), z); obj.rotation.y = ry; if (s !== 1) obj.scale.setScalar(s); area.root.add(obj); if (r) { if (!area.settled) area.room(x, z, r); area.shape(obj, x, z); } return obj; }
// ---------- finding a good place for a house: off the road, clear of its neighbours, with its door free ----------
const FIELDS = [[-30, 34, -14, 45], [-152, 120, -122, 140]], BIGP = [], PADS = [];
const flatAt = (x, z, r, m = .9) => { let a = 9e9, b = -9e9; for (let i = 0; i < 9; i++) { const y = groundY(x + (i && Math.sin(i * .785) * r), z + (i && Math.cos(i * .785) * r)); a = Math.min(a, y); b = Math.max(b, y); } return b - a < m && a > -.3; }; // is the ground level enough for something wide?
const inBox = (px, pz, h, m = 0) => { const s = Math.sin(h[4]), c = Math.cos(h[4]), dx = px - h[0], dz = pz - h[1]; return Math.abs(c * dx - s * dz) < h[5] / 2 + m && Math.abs(s * dx + c * dz) < h[6] / 2 + m; };
function boxPts(x, z, ry, w, d, st = .8) { const s = Math.sin(ry), c = Math.cos(ry), l = [], n = Math.ceil(w / st), m = Math.ceil(d / st); for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const u = (i / n - .5) * w, v = (j / m - .5) * d; l.push([x + c * u + s * v, z - s * u + c * v]); } return l; }
function houseFits(x, z, w, d, ry, old) {
  if (roadAt(x, z) < 3 + Math.min(w, d) / 2) return false; const me = [x, z, 0, 0, ry, w + 1, d + 1], pts = boxPts(x, z, ry, w + 1, d + 1), s = Math.sin(ry), c = Math.cos(ry);
  for (const h of HOUSES) if (Math.hypot(h[0] - x, h[1] - z) < 15 && (pts.some(p => inBox(...p, h, .6)) || boxPts(h[0], h[1], h[4], h[5] + 1, h[6] + 1).some(p => inBox(...p, me, .1)) || [1.2, 2.4, 3.6].some(k => inBox(x + s * (d / 2 + k), z + c * (d / 2 + k), h, .5) || inBox(h[0] + Math.sin(h[4]) * (h[6] / 2 + k), h[1] + Math.cos(h[4]) * (h[6] / 2 + k), me, .2)))) return false;
  for (const k in GLD) { const g = GLD[k], m = GH + 1.6 + (old ? 0 : 1.2); if (pts.some(p => Math.abs(p[0] - g.x) < m && Math.abs(p[1] - g.z) < m) || Math.abs(x + s * (d / 2 + 2.4) - g.x) < m && Math.abs(z + c * (d / 2 + 2.4) - g.z) < m) return false; }
  for (const [a, b] of pts) { if (roadAt(a, b) < 3 || groundY(a, b) < -.05) return false; const q = over.cell(a, b); if (q < 0 || over.blocked[q] || !old && (FIELDS.some(f => a > f[0] && a < f[2] && b > f[1] && b < f[3]) || PLOTS.some(p => Math.abs(a - p[0]) < 2.6 && Math.abs(b - p[1]) < 2.6))) return false; } return true;
}
function houseAt(x, z, w, d, ry, old, far = 8) { for (let k = 0; k <= far; k += .5) for (let i = 0, n = k ? Math.ceil(k * 6) : 1; i < n; i++) { const a = i / n * 6.283, p = x + Math.sin(a) * k, q = z + Math.cos(a) * k; if (houseFits(p, q, w, d, ry, old)) return [p, q]; } return old ? [x, z] : null; }
function levelHouses() { // even ground under every building, so that no corner floats and no hill comes through a wall
  const T = new Map(); for (const h of HOUSES.concat(PADS)) { const W = h[5] + 1.4, D = h[6] + 2.4, l = boxPts(h[0], h[1], h[4], h[5], h[6], 1).map(p => groundY(...p)), t = Math.max(.08, l.reduce((a, b) => a + b, 0) / l.length), r = Math.hypot(W, D) / 2 + 4, s = Math.sin(h[4]), c = Math.cos(h[4]);
    for (let j = Math.floor(h[1] - r); j <= h[1] + r; j++) for (let i = Math.floor(h[0] - r); i <= h[0] + r; i++) { const dx = i - h[0], dz = j - h[1], u = Math.max(0, Math.abs(c * dx - s * dz) - W / 2), v = Math.max(0, Math.abs(s * dx + c * dz) - D / 2), k = smooth(3.4, .6, Math.hypot(u, v)), q = (j + R) * N + i + R; if (k <= 0 || i <= -R || j <= -R || HGT[q] < -.3) continue; const e = T.get(q) || [0, 0, 0]; e[0] += k * k * t; e[1] += k * k; e[2] = Math.max(e[2], k); T.set(q, e); } }
  for (const [x, z] of [[156, 16], [156, 34], ...ISLEDOCK]) for (let j = z - 11; j <= z + 11; j++) for (let i = x - 17; i <= x + 17; i++) { const k = smooth(8, .5, Math.hypot(Math.max(0, Math.abs(i - x) - 6.5), Math.max(0, Math.abs(j - z) - 2))), q = (j + R) * N + i + R; if (k > 0 && HGT[q] > -.18) T.set(q, [-.18, 1, k]); } // the shore comes down to meet each dock
  const kids = over.root.children.filter(o => o.position.y !== -.1 && o.position.y !== WATER && !chunks.some(c => c.m === o && !o.isInstancedMesh)), m = new THREE.Matrix4(), ys = o => { if (!o.isInstancedMesh) return [groundY(o.position.x, o.position.z)]; const l = []; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); l.push(groundY(m.elements[12], m.elements[14])); } return l; }, was = kids.map(ys);
  for (const [q, e] of T) HGT[q] = lerp(HGT[q], e[0] / e[1], e[2]);
  kids.forEach((o, k) => { const now = ys(o); if (!o.isInstancedMesh) { if (o.position.x || o.position.z) o.position.y += now[0] - was[k][0]; return; } let ch = 0; now.forEach((y, i) => { const g = y - was[k][i]; if (!g) return; o.getMatrixAt(i, m); m.elements[13] += g; o.setMatrixAt(i, m); ch = 1; }); if (ch) o.instanceMatrix.needsUpdate = true; });
  for (const c of chunks) { const g = c.m.geometry, p = g.attributes.position; if (!c.ground) continue; let ch = 0; for (let i = 0; i < p.count; i++) { const q = (p.getZ(i) + R) * N + p.getX(i) + R; if (T.has(q)) { p.setY(i, HGT[q]); ch = 1; } } if (ch) { p.needsUpdate = true; g.computeBoundingSphere(); } landNormals(g); }
}
function putHouse(x, z, w, d, a, b, c, ry, o = {}) { const at0 = [x, z]; [x, z] = houseAt(x, z, w, d, ry, true); const m = put(over, house(w, d, a, b, { roof2: c, ...o }), x, z, ry), W = ry % Math.PI ? d + 1 : w + 1, D = ry % Math.PI ? w + 1 : d + 1; if (Math.abs(ry / HP2 - Math.round(ry / HP2)) > .01) for (const [i, j] of boxPts(x, z, ry, w + 1, d + 1, .4)) { const c = over.cell(i, j); if (c >= 0) over.blocked[c] = 1; } else for (let i = x - W / 2 + .01; i <= x + W / 2; i += .5) for (let j = z - D / 2 + .01; j <= z + D / 2; j += .5) { const c = over.cell(i, j); if (c >= 0) over.blocked[c] = 1; } over.shape(m, x, z); ROOFS.push({ o: m, x, z }); const s = Math.sin(ry), k = Math.cos(ry); over.lamps.push([x + s * (d / 2 + 1), 2, z + k * (d / 2 + 1), '#ffb765', 9]); HOUSES.push([x, z, Math.abs(s) > .7 ? d : w, Math.abs(s) > .7 ? w : d, ry, w, d]); DOORS.push([x + s * (d / 2 + .6), z + k * (d / 2 + .6), s, k]); return [x - at0[0], z - at0[1]]; }
// ---------- keeping roads, doors and docks clear ----------
const nearDoor = (x, z, d) => DOORS.some(q => Math.hypot(x - q[0], z - q[1]) < d || Math.hypot(x - q[0] - q[2] * 1.6, z - q[1] - q[3] * 1.6) < d - .2), inHouse = (x, z, m) => HOUSES.some(h => inBox(x, z, h, m));
const inTown = (x, z) => TOWNS.some(t => Math.hypot(x - t.x, z - t.z) < (t.r > 25 ? 15 : t.r * .72));
const crowded = (x, z, r, not) => over.ents.some(e => e !== not && (e.type === 'node' || e.type === 'thing' || e.type === 'npc') && Math.hypot(e.x - x, e.z - z) < r + (e.type === 'node' && e.nt !== 'tree' ? 1 : 1.5));
const inWay = (x, z, r, road) => roadAt(x, z) < road || nearDoor(x, z, 1.7 + r) || onDock(x, z, r + .4) || inHouse(x, z, r * .5 + .2);
function aside(x, z, r = .5, road = r + 2.3, wild = false) { // the spot itself if nothing is wrong with it, or else the nearest one that blocks nobody
  const odd = (a, b) => inWay(a, b, r, road) || wild && (groundY(a, b) < -.25 || BIGP.some(p => Math.hypot(a - p[0], b - p[1]) < p[2] + r + .3) || inHouse(a, b, r + .5) || inTown(a, b) || crowded(a, b, r)); if (!odd(x, z)) return [x, z];
  const fits = (a, b) => { for (let i = -Math.ceil(r); i <= r; i++) for (let j = -Math.ceil(r); j <= r; j++) if (Math.hypot(i, j) <= r + .3 && !over.free(a + i, b + j)) return false; return groundY(a, b) > -.3; };
  for (let d = 1; d <= 24; d++) for (let k = 0, n = d * 6; k < n; k++) { const a = k / n * 6.283, p = Math.floor(x + Math.sin(a) * d) + .5, q = Math.floor(z + Math.cos(a) * d) + .5; if (!odd(p, q) && !onPlot(p, q, 2.6) && fits(p, q) && !crowded(p, q, r)) return [p, q]; } return [x, z];
}
function clearTrees() { // once everything stands in its place: take away trees that grow on a road, in front of a door, into a house or over something you can use
  const T = over.ents.filter(e => e.type === 'node' && e.inst), O = {}, k = (x, z) => Math.floor(x / 4) + ',' + Math.floor(z / 4); for (const e of over.ents) if (['node', 'thing', 'npc'].includes(e.type) && !(e.type === 'node' && e.m)) (O[k(e.x, e.z)] ||= []).push(e);
  const gone = new Set(), m = new THREE.Matrix4().makeScale(.0001, .0001, .0001); for (const e of T) { const near = []; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) near.push(...O[k(e.x + i * 4, e.z + j * 4)] || []); if (!(inWay(e.x, e.z, .9, 3.05) || near.some(o => o !== e && !gone.has(o) && Math.hypot(o.x - e.x, o.z - e.z) < (o.inst ? 1.7 : 2.3)))) continue; gone.add(e); e.inst.setMatrixAt(e.idx, m); e.inst.instanceMatrix.needsUpdate = true; over.lift = 1; over.block(e.x, e.z, .35); over.lift = 0; }
  over.ents = over.ents.filter(e => !gone.has(e)); return gone.size;
}
function putPost(x, z) { [x, z] = aside(x, z, .3, 2.7); put(over, PROPS.post(), x, z, 0, .2); over.lamps.push([x + .5, 2.3, z, '#ffc070', 11]); }
let lampTower;
function landNormals(g) { const p = g.attributes.position, n = g.attributes.normal, h = (i, j) => HGT[clamp(j, 0, NZ - 1) * N + clamp(i, 0, N - 1)]; for (let q = 0; q < p.count; q++) { const i = p.getX(q) + R, j = p.getZ(q) + R, a = h(i - 1, j) - h(i + 1, j), b = h(i, j - 1) - h(i, j + 1), l = Math.hypot(a, 2, b); n.setXYZ(q, a / l, 2 / l, b / l); } n.needsUpdate = true; }
const WATERU = { uDepth: { value: null } };
function makeWater() { // water that knows how deep it is: clear and foamy at the edge, dark further out, with moving waves
  const m = new THREE.MeshPhongMaterial({ color: '#ffffff', transparent: true, shininess: 140, specular: '#8f8474' });
  m.onBeforeCompile = sh => { sh.uniforms.uT = TIMEU; sh.uniforms.uSky = SKYU; sh.uniforms.uDepth = WATERU.uDepth; sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xyz;');
    sh.fragmentShader = `varying vec3 vW; uniform float uT; uniform vec3 uSky; uniform sampler2D uDepth;
      float wh(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
      float wn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(wh(i), wh(i + vec2(1, 0)), f.x), mix(wh(i + vec2(0, 1)), wh(i + vec2(1, 1)), f.x), f.y); }
      float wave(vec2 p) { return wn(p * .5 + vec2(uT * .16, uT * .1)) * .55 + wn(p * 1.15 - vec2(uT * .2, uT * .13)) * .3 + wn(p * 2.6 + vec2(-uT * .26, uT * .3)) * .15; }\n` + sh.fragmentShader
      .replace('#include <normal_fragment_begin>', `float wx = wave(wp + vec2(.22, 0.)), wz = wave(wp + vec2(0., .22)); vec3 normal = normalize((viewMatrix * vec4(normalize(vec3((w0 - wx) * 1.15, 1., (w0 - wz) * 1.15)), 0.)).xyz); vec3 nonPerturbedNormal = normal;`)
      .replace('#include <color_fragment>', `vec2 wp = vW.xz + 900.; float w0 = wave(wp); float dp = 0.; vec2 uv = (vW.xz + 300.5) / vec2(${N}., ${NZ}.); if (uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.) dp = max(0., ${(-WATER).toFixed(2)} * -1. - (texture2D(uDepth, uv).r * 4. - 3.)); else dp = 2.;
        float far = smoothstep(0., 1.5, dp); vec3 wc = mix(vec3(.16, .56, .55), vec3(.035, .2, .31), far); float edge = dp + (w0 - .5) * .22, fo = smoothstep(.1, .045, edge) + .6 * smoothstep(.035, 0., abs(edge - .24 - .1 * sin(uT * .8 + wn(wp * .3) * 6.))) * smoothstep(.35, .6, wn(wp * 1.7 + uT * .1));
        diffuseColor.rgb = mix(wc, vec3(.95), clamp(fo, 0., 1.) * .85); diffuseColor.a = mix(mix(.42, .9, far), .92, clamp(fo, 0., 1.));`)
      .replace('#include <opaque_fragment>', `{ vec3 V = normalize(vViewPosition); float fr = pow(1. - clamp(dot(normal, V), 0., 1.), 3.); outgoingLight = mix(outgoingLight, uSky * .72, fr * .6); diffuseColor.a = min(1., diffuseColor.a + fr * .4); } #include <opaque_fragment>`.replace('} #include', '}\n#include')); };
  const w = new THREE.Mesh(new THREE.PlaneGeometry(1700, 1300), m); w.rotation.x = -HP2; w.position.set(100, WATER, 0); w.receiveShadow = false; WATERU.mesh = w; return w;
}
function depthMap() { const d = new Uint8Array(N * NZ); for (let i = 0; i < d.length; i++) d[i] = clamp((HGT[i] + 3) / 4, 0, 1) * 255; const t = new THREE.DataTexture(d, N, NZ, THREE.RedFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; WATERU.uDepth.value = t; }
function buildOverworld() {
  over.base = over.blocked.slice(); // water and cliffs
  mapPix = new Uint8ClampedArray(MW * 2 * R * 4);
  { // the ground: colours are worked out for each tile, then blended between tiles
    const W = MW, H = 2 * R, cols = new Float32Array(W * H * 3), c = new THREE.Color();
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const q = j * N + i, a = HGT[q], e = HGT[q + N + 1], x = i - R, z = j - R, y = (a + HGT[q + 1] + HGT[q + N] + e) / 4; c.copy(groundColor(x + .5, z + .5, y, (PD[q] + PD[q + N + 1]) / 2)); const o = (j * W + i) * 3; cols[o] = c.r; cols[o + 1] = c.g; cols[o + 2] = c.b;
      if (y < WATER) c.copy(hx('#5aa7ba')); else c.multiplyScalar(clamp(.9 + (e - a) * -.25, .5, 1.25)); c.convertLinearToSRGB(); const p = (j * W + i) * 4; mapPix[p] = c.r * 255; mapPix[p + 1] = c.g * 255; mapPix[p + 2] = c.b * 255; mapPix[p + 3] = 255;
    }
    const idx = new Uint16Array(15000); let n = 0; for (let j = 0; j < 50; j++) for (let i = 0; i < 50; i++) { const a = j * 51 + i; idx.set([a, a + 51, a + 1, a + 1, a + 51, a + 52], n); n += 6; } const ix = new THREE.BufferAttribute(idx, 1);
    for (let cj = 0; cj < 12; cj++) for (let ci = 0; ci < W / 50; ci++) {
      const pos = new Float32Array(2601 * 3), col = new Float32Array(2601 * 3), nor = new Float32Array(2601 * 3); let o = 0;
      for (let j = cj * 50; j <= cj * 50 + 50; j++) for (let i = ci * 50; i <= ci * 50 + 50; i++) { pos[o] = i - R; pos[o + 1] = HGT[j * N + i]; pos[o + 2] = j - R; for (let k = 0; k < 3; k++) { let v = 0, w = 0; for (const [a, b] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) { const p = i + a, q = j + b; if (p < 0 || q < 0 || p >= W || q >= H) continue; v += cols[(q * W + p) * 3 + k]; w++; } col[o + k] = v / w; } o += 3; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(ix); landNormals(g); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, GROUND); m.receiveShadow = true; over.root.add(m); const s = g.boundingSphere; chunks.push({ m, ground: 1, x: s.center.x, z: s.center.z, r: s.radius, far: 999 });
    }
  }
  over.root.add(makeWater());
  // Wickmere
  for (const h of [[-12, 11, 7, 5.5, '#eadcc0', '#a8503c', '#b65c44', 0], [13, 11, 6.5, 5, '#d8cdb8', '#4d6b78', '#5a7986', 0], [-13, 29, 6, 5, '#e6d2b2', '#6f7d45', '#7c8b4f', HP2], [13.5, 28, 6, 5, '#efe3cc', '#8a4a5a', '#985768', -HP2], [-7.4, 40, 6, 5, '#e2d3b4', '#a8703c', '#b67c46', 0], [27, 20, 8, 6.5, '#d8d4c8', '#3f7f8a', '#4c8d98', -HP2]]) var moved = putHouse(...h);
  const sign = (x, z, ry) => { const s = PROPS.coinSign(); s.position.set(x, groundY(x, z) + 3.4, z); s.rotation.y = ry; over.root.add(s); };
  sign(23.6 + moved[0], 20 + moved[1], -HP2);
  lampTower = put(over, PROPS.lampTower(), 0, 18, 0, 2.7); put(over, PROPS.well(), -6.5, 24, .4, 1.2); put(over, PROPS.forge(), 19, 14.5, -.5, 1.4); over.lamps.push([18.6, 2, 15.6, '#ff8a3d', 18]);
  put(over, PROPS.stall(), -7, 16, .5, 1.5); put(over, PROPS.cart(), ...aside(7, 36, 1.2, 3.8), .8, 1.2);
  for (const [x, z] of [[-16, 14.6], [-15.2, 15], [9, 14.4], [17, 29.5], [-9.6, 41], [22.6, 16], [111, 14], [112, 14.6], [140, 18], [141, 18.6], [10, -146]]) put(over, PROPS.barrel(), ...aside(x, z, .4, 2.9), x, .4);
  for (const [x, z] of [[9.2, 15.4], [-16.6, 15.6], [8.3, 14.6], [110.6, 15], [139.4, 30], [140.6, 30.4], [139.8, 31.2]]) put(over, PROPS.crate(), x, z, x, .5);
  for (const [x, z] of [[3.4, 9], [-3.4, 27], [3.4, 33], [-3, 4], [8, 20], [-8, 20.5], [-21, 6], [21, 3], [2.8, -14], [33, 21], [60, 24], [84, 28], [104, 21], [114, 27.5], [130, 27.5], [143, 21], [-2, 62], [-42, 92], [-86, 110], [-103, 116], [6, -136], [20, -130], [-14, -84], [-70, 7], [44, 92], [84, 112], [126, 62]]) putPost(x, z);
  { const f = []; for (let i = -4; i <= 4; i++) { f.push([-22 + i * 1.6, 35, 1, 0]); f.push([-22 + i * 1.6, 44, 1, 0]); } for (let i = 0; i < 8; i++) f.push([-133 + i * 1.6, 96, 1, 0]); for (let i = 0; i < 4; i++) { f.push([-133 + i * 1.6, 106, 1, 0]); f.push([-96 + i * 1.6, 128, 1, 0]); } scatter([box(1.7, .1, .08, '#8a6a48', 0, .75), box(1.7, .1, .08, '#8a6a48', 0, .4), box(.14, 1, .14, '#6e4f34', .8, .5)], f); f.forEach(([x, z]) => over.blockBox(x, z, 1.6, .4)); const crop = []; for (let i = 0; i < 12; i++) for (let j = 0; j < 7; j++) crop.push([-28.6 + i * 1.15, 36.5 + j * 1.05, rr(.8, 1.15), i + j]); for (let i = 0; i < 22; i++) for (let j = 0; j < 14; j++) crop.push([-150 + i * 1.2, 122 + j * 1.2, rr(.8, 1.2), i + j]); scatter([...[0, 1, 2, 3].map(i => cyl(.02, .03, .9, 3, '#d8b64c', Math.sin(i * 1.6) * .1, .45, Math.cos(i * 1.6) * .1, .1 * i - .15)), ...[0, 1, 2, 3].map(i => cyl(.05, .04, .22, 4, '#efcf66', Math.sin(i * 1.6) * .14, .95, Math.cos(i * 1.6) * .14))], crop, { flat: 1, far: 65 }); }
  // Saltmarket, the port and market town
  for (const h of [[108, 10, 8, 6, '#f0e4cc', '#3f7f8a', '#4c8d98', 0], [121, 8, 7, 6, '#e8d8d0', '#b8603c', '#c66c46', 0], [134, 9, 7, 6, '#dfe4e0', '#5a6f9a', '#677ca8', 0], [106, 39, 7, 6, '#efe3cc', '#8a4a5a', '#985768', Math.PI], [119, 41, 9, 7, '#d8d4c8', '#3f7f8a', '#4c8d98', Math.PI], [133, 40, 7, 6, '#eadcc0', '#a8703c', '#b67c46', Math.PI]]) { const m = putHouse(...h); if (h[0] === 119) sign(119 + m[0], 36.8 + m[1], Math.PI); }
  over.room(122, 24, 5);
  for (const z of [16, 34]) { const d = put(over, PROPS.dock(), 156, z); d.position.y = -.1; for (let i = 146; i < 163; i++) for (let j = z - 1; j < z + 1; j++) { over.open(i + .5, j + .5); } DOCKS.push(z); const b = PROPS.boat(); b.position.set(160, WATER, z + 4); b.rotation.y = .2; over.root.add(b); }
  // Hoarfell
  for (const h of [[4, -148, 7, 6, '#a88a6a', '#e8f0f4', '#d3e0e8', 0], [16, -152, 9, 6, '#9a7c5e', '#e8f0f4', '#d3e0e8', 0], [28, -146, 7, 6, '#a88a6a', '#e8f0f4', '#d3e0e8', 0]]) { const m = putHouse(...h); if (h[0] === 28) sign(28 + m[0], -142 + m[1], 0); }
  put(over, PROPS.snowman(), 9, -134, .5, .5); put(over, PROPS.snowman(), 23, -134.5, -.5, .5);
  // Sunscar camp and ruins
  for (const [x, z, r, c] of [[110, 126, .6, '#e8d2a4'], [111, 137, 1.4, '#d8b98a'], [125, 139, 3, '#e8d2a4'], [126, 125, -.7, '#c98f6b']]) put(over, PROPS.tent(c), ...aside(x, z, 1.8, 3.8), r, 2.1); for (let i = 0; i < 9; i++) { const a = i * .698; put(over, PROPS.ruin(), 150 + Math.sin(a) * 11, 160 + Math.cos(a) * 11, a, .8); }
  // Barleyholt
  for (const h of [[-122, 104, 7, 6, '#efe3cc', '#a8503c', '#b65c44', HP2], [-110, 99, 8, 6, '#e6d2b2', '#6f7d45', '#7c8b4f', 0], [-97, 102, 6, 5, '#e2d3b4', '#a8703c', '#b67c46', -HP2], [-119, 121, 9, 7, '#a8503c', '#5a4a4a', '#665454', Math.PI]]) putHouse(...h); put(over, PROPS.well(), ...aside(-106, 109, 1.2, 3.6), 0, 1.2); put(over, PROPS.cart(), -89, 122.4, 2, 1.2);
  // the six newer towns share one layout, each in its own colours
  for (const t of NEWT) { const { x, z, wall: w, roof: a, roof2: b } = t; for (const [p, q, W, D, ry] of [[7, 6], [8, 6], [6.5, 5.5], [7, 6], [7, 6], [7, 6]].map(([W, D], k) => { const [p, q, r] = TOWNPLAN[t.n][k]; return [p, q, W, D, r]; })) if (roadAt(x + p, z + q) > 4.6) { const m = putHouse(x + p, z + q, W, D, w, a, b, ry); if (!p) sign(x + m[0], z - 10.2 + m[1], 0); } over.room(x, z, 5); for (const [p, q] of [[-7, -7], [8, -6], [-7, 7.5], [8, 7.5], [0, 10]]) putPost(x + p, z + q); put(over, PROPS.barrel(), ...aside(x + 12, z - 7.6, .4, 3.1), 0, .4); put(over, PROPS.crate(), ...aside(x + 13, z + 7, .9, 4), .4, .5); }
  for (const [x, z, b] of ISLEDOCK) { const d = put(over, PROPS.dock(), x, z); d.position.y = -.1; for (let i = x - 8; i < x + 7; i++) for (let j = z - 1; j < z + 1; j++) { over.open(i + .5, j + .5); } const s = PROPS.boat(); s.position.set(x - 7.5, WATER, z + 4); s.rotation.y = 1.4; over.root.add(s); }
  put(over, PROPS.tent('#5a4f5e'), 246, -88, 2, 2.1); for (let i = 0; i < 8; i++) { const a = i * .785; put(over, mesh([box(1.1, 4 + (i % 3), .9, '#4f5c6c', 0, 2), box(.5, .5, .95, '#7fd0ff', 0, 2.6)]), 236 + Math.sin(a) * 12, -96 + Math.cos(a) * 12, a, .8); } for (let i = 0; i < 9; i++) { const a = i * .698; put(over, mesh([cone(.3, 2.6, 5, '#5a4a52', 0, 1.1, 0, .3), cone(.2, 1.8, 5, '#6b5a62', .4, .8, .2, 0, 0, -.5)]), -262 + Math.sin(a) * 11, 150 + Math.cos(a) * 11, a, .5); }
  for (let i = 0; i < 150; i++) { const x = rnd() * 560 - 280, z = rnd() * 560 - 280, k = landAt(x, z); if (!['crystal', 'canyon', 'storm'].includes(k) || pathDist(x, z) < 4 || !over.free(x, z) || !flatAt(x, z, k === 'mesa' ? 2.6 : 2.2) || BIGP.some(p => Math.hypot(x - p[0], z - p[1]) < p[2] + 2.4) || CLEAR.some(c => Math.hypot(x - c[0], z - c[1]) < c[2] + 2)) continue; BIGP.push([x, z, 1.8]); const s = .7 + rnd() * .8; if (k === 'crystal') { put(over, PROPS.crystals(), x, z, rnd() * 6, 1.5, s); if (rnd() < .5) over.lamps.push([x, 1.5, z + 1.5, '#8fb8ff', 10]); } else if (k === 'canyon') put(over, PROPS.mesa(), x, z, rnd() * 6, 2.2, s); else put(over, PROPS.spire(), x, z, rnd() * 6, 1.8, s); }
  // Mirefen huts, barrow gate, Cinderlands
  for (const [x, z, r] of [[56, -1, -1.2], [50, -17, -.4], [66, -10, -1.4]]) { put(over, PROPS.hut(), x, z, r, 2.1); PADS.push([x, z, 0, 0, r, 4, 4]); } over.lamps.push([53, 1.4, -13, '#9dff8a', 14]);
  put(over, PROPS.gate(), 32, -52, 0); over.blockBox(32, -58, 17, 13); over.blockBox(32, -52, 6, 1.6); for (const [x, z] of [[27.4, -50.4], [36.8, -50.6], [26.2, -47.6], [37.9, -47.4]]) over.block(x, z, .6);
  over.lamps.push([30, 3.2, -50.6, '#7fe8ff', 16], [34, 3.2, -50.6, '#7fe8ff', 16]);
  for (let i = 0; i < 190; i++) { const x = -284 + rnd() * 190, z = -284 + rnd() * 200; if (LAND.ash(x, z) < .8 || CLEAR.some(c => Math.hypot(x - c[0], z - c[1]) < c[2] + 1.5) || Math.hypot(x + 150, z + 150) < 13 || pathDist(x, z) < 4 || !over.free(x, z) || !flatAt(x, z, 2.2) || BIGP.some(p => Math.hypot(x - p[0], z - p[1]) < p[2] + 2.8)) continue; BIGP.push([x, z, 2]); put(over, PROPS.spire(), x, z, rnd() * 6, 1.8, .7 + rnd() * .7); over.lamps.push([x + .8, 1.4, z + 1.6, '#ff7a3a', 12]); }
  buildTowns(); // towns.js: the newer towns, more buildings everywhere, and everything along the roads
  // trees, grass, flowers, rocks
  DET = 1;
  const used = {}, key = (x, z) => Math.floor(x / 3) + ',' + Math.floor(z / 3), clearOf = (x, z, d) => pathDist(x, z) > d && over.free(x, z) && !CLEAR.some(c => Math.hypot(x - c[0], z - c[1]) < c[2]) && !(x < -14 && x > -32 && z > 32 && z < 47) && !(x < -116 && x > -153 && z > 119 && z < 141);
  const spots = TREES.map(() => []);
  for (let i = 0; i < 60000; i++) {
    const x = rnd() * 580 - 290, z = rnd() * 580 - 290, k = key(x, z); if (used[k] || !clearOf(x, z, 2.6)) continue;
    const land = REG[landAt(x, z)]; if (rnd() > land.thick) continue;
    const [a, b] = [Math.floor(x / 3), Math.floor(z / 3)]; if ([[1, 0], [0, 1], [-1, 0], [0, -1]].some(([p, q]) => { const o = used[(a + p) + ',' + (b + q)]; return o && Math.hypot(o[0] - x, o[1] - z) < 2.7; })) continue;
let w = rnd() * land.trees.reduce((n, q) => n + q[1], 0), t = land.trees[0][0]; for (const [n, q] of land.trees) { w -= q; if (w < 0) { t = n; break; } } if ((t === 1 || t === 2) && rnd() < .6 && PONDS.some(q => Math.hypot(x - q[0], z - q[1]) < q[2] + 9)) t = 7; const size = .85 + rnd() * .55, turn = rnd() * 6; if (onDock(x, z, 3)) continue; used[k] = [x, z]; spots[t].push([x, z, size, turn]);
  }
  for (const I of ISL) for (let i = 0; i < 2600; i++) { // trees of the eastern islands
    const a = rnd() * 6.3, d = Math.sqrt(rnd()) * (I.q + 4), x = I.x + Math.sin(a) * d, z = I.z + Math.cos(a) * d, k = key(x, z), L = REG[I.k]; if (used[k] || !clearOf(x, z, 2.6) || onDock(x, z, 3) || rnd() > L.thick) continue; const [p, q] = [Math.floor(x / 3), Math.floor(z / 3)]; if ([[1, 0], [0, 1], [-1, 0], [0, -1]].some(([m, n]) => { const o = used[(p + m) + ',' + (q + n)]; return o && Math.hypot(o[0] - x, o[1] - z) < 2.9; })) continue;
    let w = rnd() * L.trees.reduce((n, t) => n + t[1], 0), t = L.trees[0][0]; for (const [n, v] of L.trees) { w -= v; if (w < 0) { t = n; break; } } used[k] = [x, z]; spots[t].push([x, z, .85 + rnd() * .5, rnd() * 6]);
  }
  const all = spots.flat(), st = scatter([cyl(.24, .3, .4, 7, '#6b4630', 0, .2), cyl(.2, .2, .03, 7, '#d9b17c', 0, .41)], all.map(s => [s[0], s[1], .001]), { nodes: 1, far: 70 }); let si = 0;
  spots.forEach((list, k) => { const m = scatter(TREES[k], list, { nodes: 1, leaf: 1 }); list.forEach((s, i) => { over.block(s[0], s[1], .35); addNode('tree' + k, over, s[0], s[1], { inst: m[i][0], idx: m[i][1], spot: s, stumps: st[si][0], sidx: st[si++][1] }); }); });
  const many = (n, d, f = () => true, s0 = .7) => { const a = []; for (let i = 0; i < n * 9 && a.length < n; i++) { const x = rnd() * 580 - 290, z = rnd() * 580 - 290; if (over.free(x, z) && !onPlot(x, z) && !onDock(x, z, 1) && Math.hypot(x, z - 19) > 8 && Math.hypot(x - 122, z - 24) > 12 && f(x, z) && pathDist(x, z) > d) a.push([x, z, s0 + rnd() * .7, rnd() * 6]); } return a; };
  const green = (x, z) => !['snow', 'ash', 'desert', 'canyon', 'crystal', 'storm'].includes(landAt(x, z)), F = { flat: 1, far: 62, wind: 1 };
  scatter([0, 1, 2, 3, 4].map(i => [place(new THREE.ConeGeometry(.05, .5, 3), Math.sin(i * 1.3) * .14, .22, Math.cos(i * 1.3) * .14, .25 * Math.cos(i), 0, .25 * Math.sin(i)), i % 2 ? '#8dbb55' : '#76a54c']), many(27000, 1.9, green), F);
  for (const c of ['#f3e9d2', '#e86f5c', '#8f7fe0']) scatter([cyl(.015, .015, .36, 3, '#5f9148', 0, .18), ball(.075, c, 0, .4), ball(.03, '#f5d35a', 0, .46), cyl(.015, .015, .26, 3, '#5f9148', .16, .13, .05), ball(.06, c, .16, .28, .05)], many(1400, 2, green), F);
  scatter([0, 1, 2, 3].map(i => cyl(.02, .03, 1.3 + i * .15, 3, '#7c8f4a', Math.sin(i * 2) * .16, .65, Math.cos(i * 2) * .16, .08)).concat([cyl(.06, .06, .3, 5, '#7a5236', 0, 1.35, .16)]), many(260, 2, (x, z) => LAND.marsh(x, z) > .6 && groundY(x, z) < .3), F);
  const boulders = l0 => { const l = l0.filter(s => !(nearDoor(s[0], s[1], 2.2) || inHouse(s[0], s[1], .6) || roadAt(s[0], s[1]) < 3) && !Object.keys(GLD).some(k => { const g = GLD[k], [a, b] = gAt(k, GH + 4, 0); return Math.abs(s[0] - g.x) < GH + 2.5 && Math.abs(s[1] - g.z) < GH + 2.5 || Math.hypot(s[0] - a, s[1] - b) < 4; })); l.forEach(s => { if (s[2] > .85) over.mark(over.cell(s[0], s[1])); }); return l; };
  scatter([rock(.5, '#8f8a86', 0, .2, 0, .4, .2, 0, 1.2, .8, 1), rock(.28, '#a19b95', .5, .1, .25, 1)], boulders(many(800, 2.4, green))); scatter([rock(.6, '#dfe8ee', 0, .2, 0, .4, .2, 0, 1.2, .8, 1), rock(.4, '#8b93a0', .4, .1, .3, 1)], boulders(many(300, 2.4, (x, z) => LAND.snow(x, z) > .6)));
  scatter([rock(.6, '#4c4048', 0, .2, 0, .4, .2, 0, 1.2, .8, 1), gem(.12, '#ff7a3a', .3, .4, .4)], boulders(many(200, 2.4, (x, z) => LAND.ash(x, z) > .6))); { const c = many(130, 2.6, (x, z) => LAND.desert(x, z) > .7 && clearOf(x, z, 2)); c.forEach(s => over.block(s[0], s[1], .3)); scatter([cyl(.24, .28, 1.8, 7, '#5f9158', 0, .9), ball(.24, '#5f9158', 0, 1.8), cyl(.13, .13, .5, 6, '#6fa565', .38, .9, 0, 0, 0, 1.57), cyl(.13, .13, .7, 6, '#6fa565', .6, 1.2), ball(.09, '#e86f8c', 0, 2.05)], c); }
  scatter([cyl(.05, .07, .22, 6, '#efe4cf', 0, .11), [place(new THREE.SphereGeometry(.17, 7, 4, 0, 6.3, 0, 1.6), 0, .19), '#cf4f42'], cyl(.03, .04, .14, 6, '#efe4cf', .2, .07), [place(new THREE.SphereGeometry(.1, 6, 3, 0, 6.3, 0, 1.6), .2, .12), '#cf4f42']], many(520, 2, (x, z) => LAND.wood(x, z) > .6 || LAND.elder(x, z) > .6), F);
  scatter([0, 1, 2, 3, 4].map(i => ball(.13, i % 2 ? '#a878b8' : '#8f5fa0', Math.sin(i * 1.3) * .2, .16 + (i % 3) * .08, Math.cos(i * 1.3) * .2)), many(1500, 2, (x, z) => LAND.moor(x, z) > .5), F); scatter([0, 1, 2, 3, 4, 5].map(i => box(.09, .015, .07, i % 2 ? '#f7c4d2' : '#ee9fb6', Math.sin(i * 2.1) * .5, .05, Math.cos(i * 1.7) * .5, 0, i)), many(1500, 1, (x, z) => LAND.cherry(x, z) > .5), F);
  scatter([0, 1, 2, 3, 4].map(i => cone(.12, 1, 3, i % 2 ? '#3f9a4a' : '#58b858', Math.sin(i * 1.26) * .32, .32, Math.cos(i * 1.26) * .32, Math.cos(i * 1.26) * 1, 0, -Math.sin(i * 1.26) * 1)), many(420, 2, (x, z) => LAND.jungle(x, z) > .5), F); scatter([rock(.7, '#a8553a', 0, .25, 0, .4, .2, 0, 1.3, .8, 1), rock(.4, '#c9744a', .5, .1, .3, 1)], boulders(many(220, 2.4, (x, z) => LAND.canyon(x, z) > .6))); scatter([gem(.22, '#8fb8ff', 0, .3, 0, .2, 0, .2, 1, 2, 1), gem(.16, '#c9a2ff', .25, .2, .1, 0, 0, -.5, 1, 2, 1)], many(320, 2, (x, z) => LAND.crystal(x, z) > .6), F);
  buildIsles(clearOf, F); over.settle(); DET = 2; depthMap();
}
{ const y0 = over.y; over.y = (x, z) => x > 148 && onDock(x, z) && x > 148.6 ? Math.max(.05, y0(x, z)) : y0(x, z); }

// ---------- the eastern islands: scenery ----------
function buildIsles(clearOf, F) {
  const boulders = l0 => { const l = l0.filter(s => !(nearDoor(s[0], s[1], 2.2) || inHouse(s[0], s[1], .6) || roadAt(s[0], s[1]) < 3) && !Object.keys(GLD).some(k => { const g = GLD[k], [a, b] = gAt(k, GH + 4, 0); return Math.abs(s[0] - g.x) < GH + 2.5 && Math.abs(s[1] - g.z) < GH + 2.5 || Math.hypot(s[0] - a, s[1] - b) < 4; })); l.forEach(s => { if (s[2] > .85) over.mark(over.cell(s[0], s[1])); }); return l; };
  const on = (k, n, gap = 2, s0 = .7) => { const I = ISL.find(i => i.k === k), a = []; for (let i = 0; i < n * 6 && a.length < n; i++) { const q = rnd() * 6.3, d = Math.sqrt(rnd()) * (I.q + 2), x = I.x + Math.sin(q) * d, z = I.z + Math.cos(q) * d; if (over.free(x, z) && !onDock(x, z, 1) && pathDist(x, z) > gap && groundY(x, z) > -.1 && !NEWT.some(t => Math.hypot(x - t.x, z - t.z) < 14)) a.push([x, z, s0 + rnd() * .7, rnd() * 6]); } return a; };
  const tuft = (a, b) => [0, 1, 2, 3, 4].map(i => [place(new THREE.ConeGeometry(.05, .5, 3), Math.sin(i * 1.3) * .14, .22, Math.cos(i * 1.3) * .14, .25 * Math.cos(i), 0, .25 * Math.sin(i)), i % 2 ? a : b]), bloom = c => [cyl(.015, .015, .36, 3, '#5f9148', 0, .18), ball(.085, c, 0, .4), ball(.035, '#fff3c0', 0, .47), cyl(.015, .015, .26, 3, '#5f9148', .16, .13, .05), ball(.07, c, .16, .28, .05)];
  scatter(tuft('#c8cc55', '#a3b84a'), on('honey', 1100, 1.9), F); for (const c of ['#ffd84a', '#f39ad0', '#ffffff', '#b48af0']) scatter(bloom(c), on('honey', 380), F); scatter(tuft('#5fa8a0', '#4f8f94'), on('glow', 900, 1.9), F); scatter(tuft('#8fb080', '#7a9f78'), on('drown', 600, 1.9), F); scatter(tuft('#b0a85a', '#96944c'), on('fossil', 800, 1.9), F);
  scatter([0, 1, 2, 3, 4].map(i => cone(.13, 1.1, 3, i % 2 ? '#5a944e' : '#74ad55', Math.sin(i * 1.26) * .32, .32, Math.cos(i * 1.26) * .32, Math.cos(i * 1.26), 0, -Math.sin(i * 1.26))), on('fossil', 260), F); scatter([cyl(.05, .07, .22, 6, '#efe4cf', 0, .11), [place(new THREE.SphereGeometry(.2, 7, 4, 0, 6.3, 0, 1.6), 0, .19), '#8a6ae0'], cyl(.03, .04, .14, 6, '#efe4cf', .24, .07), [place(new THREE.SphereGeometry(.12, 6, 3, 0, 6.3, 0, 1.6), .24, .12), '#5fd0c0']], on('glow', 520), F);
  scatter([rock(.5, '#8f8a86', 0, .2, 0, .4, .2, 0, 1.2, .8, 1), rock(.28, '#a19b95', .5, .1, .25, 1)], boulders([...on('honey', 40, 2.6), ...on('fossil', 70, 2.6)])); scatter([rock(.55, '#6f8f8a', 0, .2, 0, .4, .2, 0, 1.2, .8, 1), box(.7, .3, .5, '#8fb0a8', .7, .15, .2, .2, .5)], boulders(on('drown', 90, 2.6))); scatter([rock(.6, '#3a3036', 0, .2, 0, .4, .2, 0, 1.2, .8, 1), gem(.12, '#ff7a3a', .3, .4, .4)], boulders(on('scorch', 170, 2.4))); scatter([gem(.24, '#b9a2ff', 0, .32, 0, .2, 0, .2, 1, 2, 1), gem(.16, '#8fe8ff', .25, .2, .1, 0, 0, -.5, 1, 2, 1)], on('star', 210), F); scatter([rock(.5, '#4a4568', 0, .2, 0, .4, .2, 0, 1.2, .8, 1)], boulders(on('star', 90, 2.4)));
  const big = (k, n, prop, r, lamp, gap = 5) => { let left = n; for (const [x, z, s, a] of on(k, n * 30, gap)) { if (!left) break; const w = (prop === 'ribs' ? 4.4 : prop === 'lavapool' ? 2.4 : prop === 'drownedcol' || prop === 'hive' || prop === 'glowshroom' ? 1 : 2) * (.8 + s * .3); if (!flatAt(x, z, w, prop === 'lavapool' ? .45 : .9) || BIGP.some(p => Math.hypot(x - p[0], z - p[1]) < p[2] + w + .5) || Math.hypot(x - 318, z - 108) < 8 || Math.hypot(x - 344, z - 156) < 8) continue; if (!clearOf(x, z, gap) || !over.free(x + r, z) || !over.free(x - r, z)) continue; left--; BIGP.push([x, z, w]); put(over, PROPS[prop](), x, z, a, r, .8 + s * .3); if (lamp) over.lamps.push([x, 1.2, z + 1, lamp, 9]); } };
  big('honey', 12, 'hive', .8); big('glow', 34, 'glowshroom', .4, '#6ff0d8', 3); big('drown', 16, 'drownedcol', .9); big('fossil', 4, 'ribs', 2.4, null, 7); big('fossil', 5, 'bigskull', 1.5); big('scorch', 14, 'lavapool', 2, '#ff7a2a'); big('scorch', 9, 'spire', 1.8, '#ff7a3a'); big('star', 9, 'meteor', 1.8, '#b9a2ff'); big('star', 14, 'crystals', 1.4, '#a8b8ff');
  put(over, PROPS.wreck(), 318, 108, .7, 3); put(over, PROPS.wreck(), 344, 156, 2.2, 3);
  for (let i = 0; i < 8; i++) { const a = i * .785 + .39; { const x = 350 + Math.sin(a) * 9.6, z = 138 + Math.cos(a) * 9.6; if (roadAt(x, z) > 2.4) put(over, PROPS.drownedcol(), x, z, a, .8); } put(over, PROPS.statue(), 448 + Math.sin(a) * 10.4, -32 + Math.cos(a) * 10.4, a + Math.PI, .9); over.lamps.push([448 + Math.sin(a) * 9.4, 3, -32 + Math.cos(a) * 9.4, '#c9b2ff', 9]); }
  for (let i = 0; i < 6; i++) { const a = i * 1.047; { const x = 342 + Math.sin(a) * 9, z = -164 + Math.cos(a) * 9; if (roadAt(x, z) > 2.2) put(over, PROPS.hive(), x, z, a, .7); } over.lamps.push([442 + Math.sin(a) * 9, 1.4, -160 + Math.cos(a) * 9, '#ff7a2a', 13]); }
  for (const I of ISL) if (!I.town) { const [x, z] = I.hub; put(over, PROPS.tent({ honey: '#ffd97a', drown: '#8fc0b8', fossil: '#d8c08a', scorch: '#8a4a42', star: '#8a80d0' }[I.k]), x + 1, z - 6.5, .2, 2.1); putPost(x - 5, z - 2.4); putPost(x + 5.5, z + 3); put(over, PROPS.barrel(), x - 2.6, z - 6.6, 0, .4); put(over, PROPS.crate(), x - 4.2, z - 7, .4, .5); }
  for (const I of ISL) for (const d of [-5, 5]) over.lamps.push([I.dock[0] + d, 2.2, I.dock[1] + 1.4, '#ffc070', 8]);
}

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
  a.settle();
}
