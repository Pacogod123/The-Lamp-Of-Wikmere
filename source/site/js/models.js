// Models: every object in the game is built here from simple shapes.
const V3 = THREE.Vector3;
// ---------- how surfaces look ----------
const TIMEU = { value: 0 }, SKYU = { value: new THREE.Color('#cfe0ff') };
function polish(mat, o = {}) { // soft light round the edges, a sheen on metal, and leaves that move in the wind
  mat.onBeforeCompile = sh => {
    sh.uniforms.uWind = { value: +(o.wind || 0) }; sh.uniforms.uT = TIMEU; sh.uniforms.uSky = SKYU;
    sh.vertexShader = 'attribute float shine;\nvarying float vShine;\nuniform float uT;\nuniform float uWind;\n' + (o.ground ? 'varying vec3 vW;\n' : '') + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vShine = shine;${o.ground ? ' vW = position;' : ''}${o.wind ? `
      #ifdef USE_INSTANCING
        vec3 ip = vec3(instanceMatrix[3]); float hh = max(0., position.y), g = uT * 1.5 + ip.x * .35 + ip.z * .27, bend = uWind * hh * hh; transformed.x += (sin(g) + .5 * sin(g * 2.3 + position.z * 1.7)) * bend; transformed.z += (cos(g * .8) + .4 * sin(g * 2.7 + position.x * 1.9)) * bend * .8;
      #endif` : ''}`);
    sh.fragmentShader = 'varying float vShine;\nuniform vec3 uSky;\n' + (o.ground ? 'varying vec3 vW;\nfloat h2(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }\nfloat n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }\n' : '') + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>' + (o.ground ? `
        { vec2 q = vW.xz + 700.; float a = n2(q * .55), b = n2(q * 2.3), c = n2(q * vec2(9., 13.)); float d = clamp(1.25 - vViewPosition.z / 46., 0., 1.); diffuseColor.rgb *= 1. + (a - .5) * .17 + (b - .5) * .13 + (c - .5) * .2 * d; }` : ''))
      .replace('#include <opaque_fragment>', `{
        vec3 V = normalize(vViewPosition), up = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz); float nv = clamp(dot(normal, V), 0., 1.), rim = pow(1. - nv, 3.2);
        ${o.ground ? '' : 'outgoingLight += uSky * (diffuseColor.rgb * .75 + .05) * rim * max(0., .45 + .55 * dot(normal, up));'}
        #if NUM_DIR_LIGHTS > 0
        if (vShine > .02) { vec3 L = directionalLights[0].direction, H = normalize(L + V), R = reflect(-V, normal); float sp = pow(max(dot(normal, H), 0.), 46.), sky = smoothstep(-.25, .75, dot(R, up)), band = smoothstep(.0, .12, dot(R, up)) - .55 * smoothstep(.12, .5, dot(R, up));
          outgoingLight = mix(outgoingLight, outgoingLight * .72 + diffuseColor.rgb * uSky * (sky * .75 + band * .55), vShine) + directionalLights[0].color * sp * vShine * .3; }
        #endif
      }
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'polish' + (o.wind ? 'wind' : '') + (o.ground || ''); mat.userData.opt = o; return mat;
}
const MAT = polish(new THREE.MeshLambertMaterial({ vertexColors: true })), LEAF = polish(new THREE.MeshLambertMaterial({ vertexColors: true }), { wind: '.02' }), BLADE = polish(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { wind: '.26' }), GROUND = polish(new THREE.MeshLambertMaterial({ vertexColors: true }), { ground: 1 });
const tinted = c => polish(new THREE.MeshLambertMaterial({ vertexColors: true, color: c }));
const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rr = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------- shapes ----------
// A part is [geometry, colour, jitter]. fuse() joins parts into one smooth mesh.
// Round things are made with many sides and soft shading, boxes get a small bevel that catches the light.
// The world is laid out with a fixed row of random numbers, and older versions used one for every triangle.
// So each shape still remembers how many triangles it used to have (t0), and nothing in the world moves.
const HALF = Math.PI / 2; let DET = 2; // how finely round shapes are cut: 2 up close, 1 for things that stand around by the thousand
const old = (g, t) => { g.userData.t0 = t; return g; };
const triOf = {}, triCount = (k, make) => triOf[k] ??= (() => { const g = make(); return (g.index ? g.index.count : g.attributes.position.count) / 3; })();
{ // cones and spheres made anywhere in the code become smoother too
  const C = THREE.ConeGeometry, S = THREE.SphereGeometry, Y = THREE.CylinderGeometry; THREE.OldCylinder = Y;
  THREE.ConeGeometry = class extends C { constructor(r = 1, h = 1, n = 8, m = 1, ...o) { super(r, h, n < 5 || o.length ? n : Math.min(28, r < .12 ? n + 3 : n * 2), m, ...o); this.userData.t0 = triCount('k' + n + ',' + m + ',' + o, () => new C(r, h, n, m, ...o)); if (n < 5) this.userData.flat = 1; } };
  THREE.SphereGeometry = class extends S { constructor(r = 1, a = 8, b = 6, ...o) { super(r, r < .12 ? a : Math.min(28, a * 2), r < .12 ? b : Math.min(20, b * 2), ...o); this.userData.t0 = triCount('s' + a + ',' + b + ',' + o.map(v => +v.toFixed(2)), () => new S(r, a, b, ...o)); } };
}
function place(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  g.applyMatrix4(new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(sx, sy, sz)));
  return g;
}
const BEV = {}; // a box with rounded edges: 24 corners, shaded so that light rolls over the edge
function bevelBox(w, h, d) {
  const m = Math.min(w, h, d); if (m < .025) return old(new THREE.BoxGeometry(w, h, d), 12); const e = Math.min(.045, m * .16), g = new THREE.BufferGeometry(), P = [], N = [], X = [w / 2, h / 2, d / 2], id = {}; let n = 0;
  for (let a = 0; a < 3; a++) for (const s of [1, -1]) for (const u of [1, -1]) for (const v of [1, -1]) { const b = (a + 1) % 3, c = (a + 2) % 3, p = [0, 0, 0], q = [0, 0, 0]; p[a] = s * X[a]; p[b] = u * (X[b] - e); p[c] = v * (X[c] - e); q[a] = s; q[b] = u * .16; q[c] = v * .16; const l = Math.hypot(...q); P.push(...p); N.push(...q.map(k => k / l)); const sg = [0, 0, 0]; sg[a] = s; sg[b] = u; sg[c] = v; id[a + ':' + sg] = n++; }
  if (!BEV.i) { const I = [], at = (a, s) => id[a + ':' + s], tri = (i, j, k) => { const p = q => [P[q * 3] / w, P[q * 3 + 1] / h, P[q * 3 + 2] / d], [A, B, C] = [p(i), p(j), p(k)], u = B.map((v, t) => v - A[t]), v = C.map((v, t) => v - A[t]), c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], o = A.map((x, t) => x + B[t] + C[t]); c[0] * o[0] + c[1] * o[1] + c[2] * o[2] > 0 ? I.push(i, j, k) : I.push(i, k, j); }, quad = (i, j, k, l) => { tri(i, j, k); tri(i, k, l); };
    for (let a = 0; a < 3; a++) for (const s of [1, -1]) { const b = (a + 1) % 3, c = (a + 2) % 3, S = (u, v) => { const q = [0, 0, 0]; q[a] = s; q[b] = u; q[c] = v; return at(a, q); }; quad(S(1, 1), S(-1, 1), S(-1, -1), S(1, -1)); }
    for (let a = 0; a < 3; a++) for (const u of [1, -1]) for (const v of [1, -1]) { const b = (a + 1) % 3, c = (a + 2) % 3, S = (f, t) => { const q = [0, 0, 0]; q[a] = t; q[b] = u; q[c] = v; return at(f, q); }; quad(S(b, 1), S(b, -1), S(c, -1), S(c, 1)); }
    for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) tri(at(0, [x, y, z]), at(1, [x, y, z]), at(2, [x, y, z])); BEV.i = I; }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(BEV.i); return old(g, 12);
}
const sidesOf = (r, n, h) => n < 4 || (n === 6 && h < .1 && r > .3) ? n : r < .035 ? 5 : r < .08 ? 8 : r < .3 ? 12 : r < 1.2 ? 18 : 26;
const box = (w, h, d, c, ...p) => [place(bevelBox(w, h, d), ...p), c];
const cyl = (a, b, h, n, c, ...p) => [place(old(new THREE.OldCylinder(a, b, h, sidesOf(Math.max(a, b), n, h)), triCount('c' + n + (a > 0) + (b > 0), () => new THREE.OldCylinder(a, b, h, n))), ...p), c];
const ICO = {}; function ico(d) { // a round ball whose triangles share their corners
  if (!ICO[d]) { const p = new THREE.IcosahedronGeometry(1, d).attributes.position, M = new Map(), P = [], I = []; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 1e4)) + ''; let n = M.get(k); if (n === undefined) { M.set(k, n = P.length / 3); P.push(p.getX(i), p.getY(i), p.getZ(i)); } I.push(n); } ICO[d] = [P, I]; }
  const [P, I] = ICO[d], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g;
}
const sphr = (r, d) => { const g = ico(d); g.setAttribute('normal', g.attributes.position.clone()); return g.scale(r, r, r); };
const ball = (r, c, ...p) => [place(old(sphr(r, r < .035 ? 1 : r < .06 ? Math.min(2, DET) : r > .8 && DET > 1 ? 3 : DET), 80), ...p), c];
const gem = (r, c, ...p) => [place(old(new THREE.OctahedronGeometry(r, 0), 8), ...p), c];
const cone = (r, h, n, c, ...p) => [place(new THREE.ConeGeometry(r, h, n), ...p), c];
function lump(r, k) { // a round, uneven boulder or a clump of leaves
  const g = ico(r > .75 && DET > 1 ? 2 : 1), p = g.attributes.position, v = new V3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const s = r * (1 + .1 * Math.sin(v.x * 4.1 + k) * Math.cos(v.y * 3.7 + k * 2) + .09 * Math.sin(v.z * 5.3 + v.x * 2 + k * 3)); p.setXYZ(i, v.x * s, v.y * s, v.z * s); } g.computeVertexNormals(); return g;
}
const rock = (r, c, ...p) => [place(old(lump(r, (p[0] || 0) * 3 + (p[1] || 0) * 5 + r * 7), 36), ...p), c];
const ring = (r, t, c, ...p) => [place(old(new THREE.TorusGeometry(r, t, t < .03 ? 6 : 8, r < .3 ? 20 : 28), 140), ...p), c];
function softNormals(g) { // one normal for each place, whatever triangle it belongs to
  g.deleteAttribute('normal'); g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, M = new Map(), K = i => Math.round(p.getX(i) * 500) + ',' + Math.round(p.getY(i) * 500) + ',' + Math.round(p.getZ(i) * 500);
  for (let i = 0; i < p.count; i++) { const k = K(i), a = M.get(k); if (a) { a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); } else M.set(k, [n.getX(i), n.getY(i), n.getZ(i)]); } for (let i = 0; i < p.count; i++) { const a = M.get(K(i)), l = Math.hypot(...a) || 1; n.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); } return g;
}
function prism(w, h, d, c, ...p) {
  const g = new THREE.BufferGeometry(), a = w / 2, b = d / 2;
  const L = [-a, 0, b], R = [a, 0, b], P = [0, h, b], l = [-a, 0, -b], r = [a, 0, -b], q = [0, h, -b];
  g.setAttribute('position', new THREE.Float32BufferAttribute([L, R, P, r, l, q, R, r, q, R, q, P, l, L, P, l, P, q].flat(), 3));
  return [place(g, ...p), c];
}
function skipRnd(n) { let r = 1n, b = 16807n, m = 2147483647n; while (n > 0) { if (n & 1) r = r * b % m; b = b * b % m; n >>= 1; } seed = Number(BigInt(seed) * r % m); }
const METALS = new Map(), shiny = c => METALS.get(c) || 0; // colours that gleam, and how much
for (const [c, v] of [['#d9b45a', .8], ['#c9a24a', .8], ['#ffd97a', .8], ['#ffd45a', .7], ['#e0b445', .8], ['#596069', .6], ['#6d757e', .7], ['#50565f', .5], ['#3b3f48', .4], ['#aab4bd', .9], ['#d3e1ec', 1], ['#e8eef2', .9], ['#5f6d78', .7], ['#6f7d88', .7], ['#dfe8f4', .9]]) METALS.set(c, v);
function fuse(parts, jitter = 0.05) {
  let nv = 0, ni = 0, t0 = 0; for (const [g] of parts) { const v = g.attributes.position.count, i = g.index ? g.index.count : v; nv += v; ni += i; t0 += g.userData.t0 || i / 3; if (!g.attributes.normal || g.userData.flat) { if (g.index) { const f = g.toNonIndexed(); f.computeVertexNormals(); g.setIndex(null); g.setAttribute('position', f.attributes.position); g.setAttribute('normal', f.attributes.normal); nv += f.attributes.position.count - v; } else g.computeVertexNormals(); } }
  const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), col = new Uint16Array(nv * 4), sh = new Uint8Array(nv * 4), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), c = new THREE.Color(); let o = 0, q = 0, any = false;
  for (const [g, color, ao = .07] of parts) {
    const p = g.attributes.position.array, n = g.attributes.normal.array, k = g.attributes.position.count, s = shiny(color); c.set(color); if (s) any = true;
    for (let i = 0; i < k; i++) {
      const a = i * 3, b = (o + i) * 3, d = (o + i) * 4, x = p[a], y = p[a + 1], z = p[a + 2], j = 1 + jitter * (Math.sin(x * 9.1 + o) + Math.sin(y * 7.3 + z * 8.7 + o * 3)) * .55, f = Math.min(1, j * (1 - ao + ao * n[a + 1])); // a touch darker on the undersides
      pos[b] = x; pos[b + 1] = y; pos[b + 2] = z; nor[d] = n[a] * 127; nor[d + 1] = n[a + 1] * 127; nor[d + 2] = n[a + 2] * 127; col[d] = Math.min(1, c.r * f) * 65535; col[d + 1] = Math.min(1, c.g * f) * 65535; col[d + 2] = Math.min(1, c.b * f) * 65535; col[d + 3] = 65535; sh[d] = s * 255;
    }
    if (g.index) { const e = g.index.array; for (let i = 0; i < e.length; i++) idx[q++] = e[i] + o; } else for (let i = 0; i < k; i++) idx[q++] = o + i; o += k;
  }
  skipRnd(Math.round(parts.t0 ?? t0)); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); if (any) g.setAttribute('shine', new THREE.BufferAttribute(sh, 4, true)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
}
// flesh and fur: where two shapes of one body meet, their shading and colours flow into each other
function soften(g, d) {
  const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, N = p.count, cell = new Map(), key = (x, y, z) => (x * 73856093) ^ (y * 19349663) ^ (z * 83492791), q = new Int32Array(N * 3), nn = new Float32Array(N * 3), cc = new Float32Array(N * 3), P = p.array, A = n.array, C = c.array;
  for (let i = 0; i < N; i++) { for (let k = 0; k < 3; k++) q[i * 3 + k] = Math.floor(P[i * 3 + k] / d); const h = key(q[i * 3], q[i * 3 + 1], q[i * 3 + 2]); (cell.get(h) || cell.set(h, []).get(h)).push(i); }
  for (let i = 0; i < N; i++) { let a = 0, b = 0, e = 0, r = 0, s = 0, t = 0, W = 0; for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) for (const j of cell.get(key(q[i * 3] + x, q[i * 3 + 1] + y, q[i * 3 + 2] + z)) || []) { const u = P[i * 3] - P[j * 3], v = P[i * 3 + 1] - P[j * 3 + 1], w = P[i * 3 + 2] - P[j * 3 + 2], l = u * u + v * v + w * w; if (l > d * d) continue; const f = (1 - l / (d * d)) ** 2, k = f * Math.max(0, .35 + (A[i * 4] * A[j * 4] + A[i * 4 + 1] * A[j * 4 + 1] + A[i * 4 + 2] * A[j * 4 + 2]) / 16129); a += A[j * 4] * k; b += A[j * 4 + 1] * k; e += A[j * 4 + 2] * k; r += C[j * 4] * f; s += C[j * 4 + 1] * f; t += C[j * 4 + 2] * f; W += f; }
    const l = Math.hypot(a, b, e) || 1; nn[i * 3] = a / l * 127; nn[i * 3 + 1] = b / l * 127; nn[i * 3 + 2] = e / l * 127; cc[i * 3] = r / W; cc[i * 3 + 1] = s / W; cc[i * 3 + 2] = t / W; }
  for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) { A[i * 4 + k] = nn[i * 3 + k]; C[i * 4 + k] = cc[i * 3 + k]; } return g;
}
const flesh = (parts, d = .09, jitter = .03) => { const m = new THREE.Mesh(soften(fuse(parts, jitter), d), MAT); m.castShadow = m.receiveShadow = true; return m; };
const eyeball = (x, y, z, r, iris, turn = 0, white = '#fdf8f0') => [[place(sphr(r, 2), x, y, z, 0, turn, 0, 1.12, .92, .5), white], [place(sphr(r * .62, 2), x + turn * r * .32, y, z + r * .28, 0, turn, 0, .9, 1, .42), iris], [place(sphr(r * .33, 1), x + turn * r * .42, y, z + r * .47, 0, turn, 0, .9, 1, .4), '#120c0c'], [place(sphr(r * .15, 1), x + turn * r * .4 + r * .16, y + r * .24, z + r * .52), '#ffffff']];
// a limb with a calf, a forearm or a thigh to it: [radius, how far down] from the joint
const limbOf = (pts, c, sx = 1, sz = 1, n = 14) => [old(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)).reverse(), n).scale(sx, 1, sz), 48), c];
function mesh(parts, glow = false, jitter) {
  const m = new THREE.Mesh(fuse(parts, jitter), glow ? GLOW : MAT);
  if (!glow) { m.castShadow = true; m.receiveShadow = true; }
  return m;
}
const group = (...kids) => { const g = new THREE.Group(); kids.forEach(k => k && g.add(k)); return g; };

// ---------- gear, held in the hand (grip at the origin, blade along +y) ----------
const METAL = { rusty: '#9a7358', iron: '#aab4bd', steel: '#d3e1ec', barrow: '#7fd0c4', star: '#b9a2ff', crystal: '#a8d8ff' }; for (const k in METAL) METALS.set(METAL[k], k === 'rusty' ? .3 : .9);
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
  const w = o.build || 1, sk = o.skin, bony = !!o.thin, thin = bony ? .55 : 1, dk = '#' + new THREE.Color(sk).multiplyScalar(.8).getHexString(), lt = '#' + new THREE.Color(sk).lerp(new THREE.Color('#ffffff'), .16).getHexString();
  const root = new THREE.Group(), hips = new THREE.Group(); root.add(hips); hips.position.y = .86;
  const torso = new THREE.Group(); hips.add(torso);
  const top = o.top, pants = o.pants || '#4a4038', boots = o.boots || '#3a2a22', prof = (l, c, sz = .78, n = 18) => limbOf(l.map(([r, y]) => [r * w, y]), c, 1, sz, n);
  if (bony) torso.add(mesh([...[-.02, .06, .14, .22, .3, .38, .46, .54].map(y => ball(.043, sk, 0, y, -.03, 0, 0, 0, 1, .72, 1)), ...[.24, .32, .4, .48].flatMap((y, i) => [ring([.15, .175, .185, .165][i], .019, sk, 0, y, 0, HALF - .12, 0, 0, 1, .72, 1)]), box(.05, .26, .03, sk, 0, .36, .125), limbOf([[.02, -.1], [.12, -.07], [.17, .01], [.15, .045], [.05, .03]].reverse(), sk, 1, .62), cyl(.024, .024, .5, 7, sk, 0, .535, 0, 0, 0, HALF)]));
  else {
    const t = [prof([[.09, .63], [.17, .57], [.27, .5], [.292, .4], [.272, .29], [.226, .14], [.225, .06]], top), prof([[.225, .08], [.252, -.02], [.262, -.1], [.2, -.19], [.05, -.22]], pants, .8), ball(.13, top, .1 * w, .4, .13 * w, 0, 0, 0, 1.05, .72, .62), ball(.13, top, -.1 * w, .4, .13 * w, 0, 0, 0, 1.05, .72, .62), ball(.12, top, .2 * w, .54, -.02, 0, 0, .5, 1.3, .7, .95), ball(.12, top, -.2 * w, .54, -.02, 0, 0, -.5, 1.3, .7, .95)];
    if (w > 1.2) t.push(ball(.2, top, 0, .17, .07 * w, 0, 0, 0, 1.15 * w, .9, .9)); torso.add(flesh(t, .08));
    torso.add(mesh([prof([[.236, .035], [.25, .05], [.25, .115], [.232, .13]].reverse(), o.belt || '#5b3a28', .82), box(.11, .1, .04, '#d9b45a', 0, .082, .205 * w), ...(o.apron ? [box(.36 * w, .62, .04, o.apron, 0, .08, .21 * w)] : []), ...(o.robe ? [prof([[.24, .08], [.3, -.2], [.42, -.79]], o.robe, .85)] : []), ...(o.scarf ? [ring(.15, .06, o.scarf, 0, .62, 0, HALF), box(.12, .34, .05, o.scarf, .1, .45, .2, 0, 0, -.12)] : [])]));
  }
  let cape = null;
  if (o.cape) { cape = mesh([box(.5 * w, .95, .04, o.cape, 0, -.46, 0), box(.54 * w, .1, .07, '#d9b45a', 0, 0, 0)]); cape.position.set(0, .56, -.19); cape.rotation.x = .12; torso.add(cape); }
  const armour = new THREE.Group(); torso.add(armour);

  const head = new THREE.Group(); head.position.y = .72; torso.add(head);
  const h = [], f = []; let lid = null;
  if (o.frog) {
    f.push(ball(.3, sk, 0, .08, .03, 0, 0, 0, 1.15, .72, 1), ball(.115, sk, -.17, .26, .08), ball(.115, sk, .17, .26, .08), ball(.24, '#c5cf86', 0, -.03, .06, 0, 0, 0, 1.12, .58, 1.04), ball(.06, dk, .2, .05, -.1), ball(.05, dk, .1, .21, -.12), ball(.05, dk, -.16, .16, -.13));
    h.push(...eyeball(.18, .3, .15, .07, '#2a2410', .35, '#ffd84a'), ...eyeball(-.18, .3, .15, .07, '#2a2410', -.35, '#ffd84a'), ball(.27, '#2d3a20', 0, .035, .075, 0, 0, 0, 1.08, .06, .98), ball(.014, '#2d3a20', .05, .12, .315), ball(.014, '#2d3a20', -.05, .12, .315));
  } else if (bony) {
    h.push(ball(.21, sk, 0, .18, -.01, 0, 0, 0, .95, 1, 1.02), ball(.11, sk, 0, .07, .09, 0, 0, 0, 1.15, .85, 1), box(.17, .05, .15, sk, 0, -.035, .09, .1), ...[-.055, -.018, .018, .055].flatMap(x => [box(.026, .045, .02, '#fffaf0', x, .018, .185 - Math.abs(x) * .4), box(.026, .035, .02, '#efe6d2', x, -.018, .178 - Math.abs(x) * .4)]), cone(.026, .05, 5, '#221d24', 0, .09, .185, -.2), ball(.07, '#1a161c', -.08, .17, .145, 0, 0, 0, 1, 1, .7), ball(.07, '#1a161c', .08, .17, .145, 0, 0, 0, 1, 1, .7), cyl(.035, .04, .14, 7, sk, 0, -.06, -.03));
    head.add(mesh([ball(.03, o.eyes || '#7fe8ff', -.08, .17, .185), ball(.03, o.eyes || '#7fe8ff', .08, .17, .185)], true));
  } else {
    f.push(cyl(.09, .13 * Math.min(1.25, w), .18, 8, sk, 0, -.08, -.01), ball(.225, sk, 0, .16, 0, 0, 0, 0, .95, 1.03, .95), ball(.15, sk, 0, .03, .07, 0, 0, 0, 1.12, .8, .95), ball(.07, sk, .09, .222, .17, 0, .4, 0, 1.3, .55, .8), ball(.07, sk, -.09, .222, .17, 0, -.4, 0, 1.3, .55, .8), ball(.045, sk, 0, .12, .225, 0, 0, 0, 1.15, .95, 1), ball(.05, sk, .22, .14, -.01, 0, 0, 0, .5, 1.1, .8), ball(.05, sk, -.22, .14, -.01, 0, 0, 0, .5, 1.1, .8), ball(.06, lt, .1, .08, .16), ball(.06, lt, -.1, .08, .16));
    h.push(...eyeball(.08, .17, .195, .036, o.iris || '#6a4a20', .25), ...eyeball(-.08, .17, .195, .036, o.iris || '#6a4a20', -.25), box(.1, .022, .03, o.hair || dk, -.085, .225, .215, 0, -.3, -.14), box(.1, .022, .03, o.hair || dk, .085, .225, .215, 0, .3, .14), box(.12, .018, .02, '#4a2420', 0, .03, .212));
    lid = mesh([ball(.042, dk, .08, .172, .197, 0, .25, 0, 1.12, .95, .58), ball(.042, dk, -.08, .172, .197, 0, -.25, 0, 1.12, .95, .58)]);
    if (o.hair) h.push(ball(.245, o.hair, 0, .22, -.045, 0, 0, 0, 1, .92, .98), ball(.13, o.hair, .07, .37, .06, .3, 0, .2, 1.2, .55, 1), ball(.13, o.hair, -.08, .37, .04, .3, 0, -.2, 1.2, .55, 1));
    if (o.bun) h.push(ball(.12, o.hair, 0, .36, -.18));
    if (o.long) h.push(ball(.2, o.hair, 0, .0, -.16, 0, 0, 0, 1, 1.25, .5));
    if (o.beard) h.push(ball(.14, o.beard, 0, -.03, .13, 0, 0, 0, 1.15, .9, .8), cone(.12, .26, 7, o.beard, 0, -.17, .15, Math.PI));
    if (o.hat) h.push(cyl(.4, .42, .04, 10, o.hat, 0, .3), cone(.22, .42, 8, o.hat, .03, .5, -.03, -.15), ring(.215, .03, '#d9b45a', 0, .34, 0, HALF));
  }
  if (o.crown) { h.push(cyl(.24, .21, .1, 8, '#d9b45a', 0, .34)); for (let i = 0; i < 6; i++) h.push(cone(.05, .2, 5, '#d9b45a', Math.sin(i * 1.047) * .22, .47, Math.cos(i * 1.047) * .22)); }
  if (f.length) head.add(flesh(f, .06)); head.add(mesh(h, false, .03)); if (lid) { lid.visible = false; head.add(lid); }

  const limb = (x, y, len, r, c1, c2, end, parent, leg) => {
    const a = new THREE.Group(), b = new THREE.Group(); a.position.set(x, y, 0); b.position.y = -len; a.add(b); parent.add(a);
    if (bony) { a.add(mesh([limbOf([[.02, .035], [.05, .01], [.03, -.05], [.024, -len / 2], [.032, -len + .05], [.045, -len + .01], [.02, -len - .02]], c1)])); b.add(mesh([limbOf([[.02, .02], [.042, 0], [.026, -.05], [.02, -len / 2], [.03, -len + .02], [.015, -len]], c2), ...end(len)])); }
    else { const k = leg ? 1 : 1 + (w - 1) * .6; a.add(flesh([limbOf([[.02, r * 1.05], [r * 1.02 * k, r * .45], [r * 1.12 * k, -len * .22], [r * 1.02 * k, -len * .5], [r * .84 * k, -len * .88], [r * .8 * k, -len], [.02, -len - r * .5]], c1)], .05)); b.add(flesh([limbOf([[.02, r * .75], [r * .84 * k, r * .3], [r * .98 * k, -len * .24], [r * .86 * k, -len * .5], [r * .66 * k, -len * .86], [r * .62 * k, -len]], c2), ...end(len, k)], .05)); }
    a.low = b; return a;
  };
  const hand = s => (l, k = 1) => bony ? [ball(.04, sk, 0, -l - .02, 0, 0, 0, 0, .7, 1, 1), ...[-.025, 0, .025].map(z => cyl(.011, .009, .09, 5, sk, 0, -l - .085, z, z * -6)), cyl(.01, .009, .06, 5, sk, -s * .02, -l - .05, .035, -.7)] : [ball(.072 * k, sk, 0, -l - .045, .005, 0, 0, 0, .75, 1.05, 1), ...[-.038, 0, .038].map(z => ball(.028 * k, sk, -s * .008, -l - .105 * k, z * k, 0, 0, 0, .9, 1.5, .95)), ball(.028 * k, sk, -s * .025, -l - .05, .062 * k, .6, 0, 0, .95, 1.5, .95)];
  const foot = l => o.frog ? [ball(.1, sk, 0, -l + .02, .06, 0, 0, 0, 1, .4, 1.5), ...[-.08, 0, .08].map(x => ball(.04, sk, x, -l + .01, .2, 0, 0, 0, .8, .5, 1.6))] : bony ? [box(.075, .04, .2, sk, 0, -l + .015, .05), ball(.035, sk, 0, -l + .025, -.03)] : [ball(.085, boots, 0, -l + .04, -.01, 0, 0, 0, .95, .85, 1.05), ball(.08, boots, 0, -l + .03, .1, 0, 0, 0, 1, .62, 1.35), ...(boots === sk ? [-.045, 0, .045].map(x => ball(.032, boots, x, -l + .015, .2, 0, 0, 0, .9, .8, 1.2)) : [])];
  const sleeve = o.sleeve || top || sk, sh = .32 * w * (bony ? .75 : 1), cL = bony || o.frog ? sk : pants, arm = .085 * (w > 1.2 ? 1.12 : 1);
  const armL = limb(sh, .53, .28, arm, sleeve, o.bare ? sk : sleeve, hand(1), torso), armR = limb(-sh, .53, .28, arm, sleeve, o.bare ? sk : sleeve, hand(-1), torso);
  const legL = limb(.12 * w, 0, .42, .108, cL, boots === sk && !o.frog ? sk : cL, foot, hips, 1), legR = limb(-.12 * w, 0, .42, .108, cL, boots === sk && !o.frog ? sk : cL, foot, hips, 1);
  const grip = new THREE.Group(); grip.position.set(0, -.31, .02); grip.rotation.x = Math.PI / 2 - .25; armR.low.add(grip);
  const off = new THREE.Group(); off.position.set(.1, -.2, .02); off.rotation.y = Math.PI / 2; armL.low.add(off);
  root.scale.setScalar(o.scale || 1);
  return { root, hips, torso, head, armL, armR, legL, legR, grip, off, armour, cape, lid, bony, kind: 'biped', phase: Math.random() * 9 };
}
let hold = function (m, slot, item) { m[slot].clear(); if (item) m[slot].add(item); };
function wearArmour(m, t) {
  m.armour.clear(); if (!t) return;
  const c = t === 'rusty' ? '#7a5638' : METAL[t], d = t === 'rusty' ? '#5b3a28' : '#5f6d78';
  m.armour.add(mesh([cyl(.3, .255, .46, 8, c, 0, .36, 0, 0, 0, 0, 1, 1, .78), box(.05, .4, .05, d, 0, .37, .225), ball(.145, c, .33, .55, 0, 0, 0, 0, 1, .8, 1), ball(.145, c, -.33, .55, 0, 0, 0, 0, 1, .8, 1), ...[-.16, 0, .16].map(x => box(.13, .2, .05, d, x, -.02, .22, -.12))]));
}
function wraith() {
  const root = new THREE.Group(), hips = new THREE.Group(); root.add(hips); hips.position.y = 1;
  const c = '#4c5a86', d = '#323d63', torso = new THREE.Group(), head = new THREE.Group(), veil = new THREE.Group(); hips.add(torso, veil); torso.add(head); head.position.y = .7;
  const rag = (pts, col, k, sz = .8) => { const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 24), q = g.attributes.position, lo = pts[0][1]; for (let i = 0; i < q.count; i++) { const e = clamp(1 - (q.getY(i) - lo) / .5, 0, 1), a = Math.atan2(q.getX(i), q.getZ(i)); q.setXYZ(i, q.getX(i) * (1 + Math.sin(a * k) * .12 * e), q.getY(i) + Math.sin(a * k + 1) * .14 * e, q.getZ(i) * sz * (1 + Math.sin(a * k) * .12 * e)); } g.deleteAttribute('normal'); return [softNormals(g), col]; };
  torso.add(flesh([rag([[.33, -.22], [.27, .1], [.3, .34], [.29, .48], [.16, .62], [.07, .68]], c, 7), ball(.17, c, .26, .5, 0, 0, 0, -.3, 1.2, .8, 1), ball(.17, c, -.26, .5, 0, 0, 0, .3, 1.2, .8, 1)], .1)); veil.add(mesh([rag([[.22, -.95], [.34, -.55], [.36, -.2], [.3, .1]], d, 6), rag([[.12, -1.02], [.24, -.6], [.28, -.1]], '#262e4e', 5)]));
  head.add(flesh([[place(old(new THREE.SphereGeometry(.27, 12, 8, 0, 6.29, 0, 1.75), 100), 0, .1, -.04, -.62, 0, 0, 1, 1.12, 1.12), c], cone(.15, .34, 10, c, 0, .3, -.24, -1.15), ring(.215, .035, c, 0, .08, .06, .28, 0, 0, 1, 1.1, 1), ball(.2, '#0e1120', 0, .08, .03)], .05), mesh([ball(.036, '#9ff5ff', -.075, .1, .2, 0, 0, .3, 1.35, .75, 1), ball(.036, '#9ff5ff', .075, .1, .2, 0, 0, -.3, 1.35, .75, 1)], true));
  const arm = s => { const a = new THREE.Group(), b = new THREE.Group(); a.position.set(s * .32, .45, 0); b.position.y = -.35; a.add(b, mesh([limbOf([[.05, .08], [.1, .02], [.095, -.2], [.12, -.38]], c)])); b.add(mesh([rag([[.16, -.3], [.13, -.12], [.1, .03]], d, 4, 1), cyl(.028, .032, .3, 7, '#bfe9f2', 0, -.18), ball(.045, '#bfe9f2', 0, -.35, 0, 0, 0, 0, 1, 1, .7), ...[-.04, -.013, .013, .04].map(x => cone(.014, .2, 5, '#bfe9f2', x, -.47, .01, Math.PI, 0, x * 4))])); a.low = b; torso.add(a); return a; };
  return { root, hips, torso, head, veil, armL: arm(1), armR: arm(-1), kind: 'wraith', phase: Math.random() * 9 };
}
function beast(o) {
  const root = new THREE.Group(), hips = new THREE.Group(); root.add(hips); hips.position.y = o.boar ? .52 : .66;
  const c = o.color, d = o.dark, body = new THREE.Group(), lt = '#' + new THREE.Color(c).lerp(new THREE.Color('#ffffff'), .28).getHexString(); hips.add(body);
  body.add(flesh(o.body || (o.boar
    ? [ball(.36, c, 0, .08, .12, 0, 0, 0, .88, .98, 1.25), ball(.33, c, 0, .03, -.32, 0, 0, 0, .9, .95, 1.15), ball(.24, d, 0, .27, .12, .15, 0, 0, .7, .8, 1.7), ball(.24, lt, 0, -.13, -.05, 0, 0, 0, .85, .6, 1.7), ...[0, 1, 2, 3, 4, 5, 6].map(i => cone(.055, .19, 5, d, 0, .47 - Math.abs(i - 1) * .032, .4 - i * .13, -.7))]
    : [ball(.27, c, 0, .02, .27, 0, 0, 0, .86, 1.04, 1.12), ball(.225, c, 0, .02, -.08, 0, 0, 0, .86, 1, 1.5), ball(.22, c, 0, .03, -.42, 0, 0, 0, .9, 1, 1.1), ball(.18, c, 0, .16, .46, -.6, 0, 0, .9, 1, 1.35), ball(.17, d, 0, .17, .3, 0, 0, 0, 1.05, .8, 1.7), ball(.15, d, 0, .15, -.2, 0, 0, 0, .95, .7, 2), ball(.17, lt, 0, -.12, .34, 0, 0, 0, .85, .9, 1), ball(.14, lt, 0, -.12, -.05, 0, 0, 0, .85, .6, 2)]), .11));
  const head = new THREE.Group(); head.position.set(0, o.boar ? .08 : .24, o.boar ? .55 : .6); body.add(head);
  const [nx, ny, nz, big, turn = .45] = o.eyeAt || [o.boar ? .1 : .085, .075, .17, o.boar ? .03 : .032];
  head.add(flesh(o.headParts || (o.boar
    ? [ball(.235, c, 0, 0, .05, 0, 0, 0, .92, .95, 1.1), ball(.14, d, 0, -.055, .25, 0, 0, 0, .85, .85, 1.3), cyl(.095, .1, .05, 10, '#c98f7a', 0, -.055, .42, HALF), ball(.02, '#3a2420', .035, -.05, .447), ball(.02, '#3a2420', -.035, -.05, .447), ...[1, -1].flatMap(q => [cone(.03, .19, 7, '#f3ead0', q * .115, .0, .32, -.5, 0, q * -.35), cone(.085, .2, 7, d, q * .15, .21, -.03, -.2, 0, q * -.4), cone(.05, .13, 6, '#c98f7a', q * .148, .2, .0, -.2, 0, q * -.4)])]
    : [ball(.185, c, 0, .04, .02, 0, 0, 0, .98, .92, 1.05), ball(.1, c, 0, 0, .2, 0, 0, 0, .8, .74, 1.7), ball(.075, lt, 0, -.05, .22, 0, 0, 0, .85, .6, 1.8), ball(.11, lt, .1, -.03, .06, 0, 0, 0, .8, 1, 1), ball(.11, lt, -.1, -.03, .06, 0, 0, 0, .8, 1, 1), ball(.034, '#1d1a1f', 0, .035, .37, 0, 0, 0, 1.25, .8, .8), ...[1, -1].flatMap(q => [cone(.078, .23, 8, d, q * .105, .245, -.04, -.12, 0, q * -.16), cone(.045, .16, 6, '#d8a79a', q * .103, .232, -.008, -.12, 0, q * -.16)])]), .05),
    mesh([...eyeball(nx, ny, nz, big, '#161016', turn, o.eye), ...eyeball(-nx, ny, nz, big, '#161016', -turn, o.eye)], o.eye !== '#1a1210'));
  const lid = mesh([ball(big * 1.15, d, nx, ny, nz, 0, turn, 0, 1.12, .95, .7), ball(big * 1.15, d, -nx, ny, nz, 0, -turn, 0, 1.12, .95, .7)]); lid.visible = false; head.children[1].add(lid);
  const L = o.boar ? .24 : .33, hoof = o.hoof || (o.boar && !o.headParts), legs = [[.17, .3], [-.17, .3], [.16, -.42], [-.16, -.42]].map(([x, z], i) => {
    const a = new THREE.Group(), b = new THREE.Group(), hind = i > 1; a.position.set(x, -.05, z); b.position.y = -L; a.add(b); const s = Math.sign(x);
    a.add(flesh([limbOf([[.02, .13], [hind ? .12 : .1, .06], [hind ? .125 : .098, -L * .18], [.075, -L * .6], [.056, -L], [.02, -L - .04]], c, .85, hind ? 1.3 : 1.05)], .06)); b.add(flesh([limbOf([[.02, .045], [.056, .015], [.05, -L * .35], [.041, -L * .75], [.045, -L + .04]], d), ...(hoof ? [cyl(.045, .06, .07, 9, '#2a2020', 0, -L + .035, .01)] : [ball(.058, d, 0, -L + .035, .025, 0, 0, 0, 1, .68, 1.3), ...[-.03, 0, .03].map(q => ball(.022, d, q, -L + .02, .092, 0, 0, 0, 1, .8, 1.1))])], .04)); a.low = b; hips.add(a); return a;
  });
  const tail = new THREE.Group(), tip = new THREE.Group(); tail.position.set(0, .1, -.62); body.add(tail); tail.add(tip);
  if (o.boar) { tail.add(mesh([limbOf([[.015, .02], [.026, 0], [.018, -.16]], d)])); tip.position.y = -.16; tip.add(mesh([ball(.032, d, 0, -.03, 0, 0, 0, 0, .8, 1.5, .8)])); }
  else { tail.add(flesh([[place(old(new THREE.CapsuleGeometry(.075, .2, 5, 12), 24), 0, -.03, -.12, -1.75, 0, 0), c]], .05)); tip.position.set(0, -.06, -.26); tip.add(flesh([ball(.098, c, 0, -.02, -.06, .2, 0, 0, .95, .95, 1.6), ball(.07, d, 0, .02, -.1, .2, 0, 0, .9, .8, 1.6), ball(.06, '#e9e2d2', 0, -.045, -.2, .2, 0, 0, .85, .85, 1.6)], .06)); }
  root.scale.setScalar(o.scale || 1);
  return { root, hips, torso: body, head, legs, tail, tip, lid, kind: 'beast', phase: Math.random() * 9 };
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
  const out = group(mesh(p), mesh(g, true, 0)); out.userData.house = { w, d, wall, roof, o }; return out;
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
// leaves: soft clumps that are bright on top and dark underneath
const leaf = (r, c, ...p) => [rock(r, c, ...p)[0], c, .2];
const bough = (r, h, c, y, turn = 0, k = 9) => { const g = new THREE.LatheGeometry([[r * .72, -h * .02], [r * .98, -h * .12], [r, -h * .06], [r * .74, h * .16], [r * .42, h * .48], [r * .16, h * .84], [.001, h]].map(([a, b]) => new THREE.Vector2(a, b)), 15), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i), d = Math.hypot(x, z), a = Math.atan2(x, z), e = d / r; q.setXYZ(i, x * (1 + Math.sin(a * k) * .09 * e), q.getY(i) + Math.cos(a * k) * .07 * r * e * e, z * (1 + Math.sin(a * k) * .09 * e)); } g.deleteAttribute('normal'); return [place(old(softNormals(g), 28), 0, y, 0, 0, turn), c, .16]; };
const trunk = (r, h, c, bend = 0) => [old(limbOf([[r * .5, h], [r * .62, h * .8], [r * .78, h * .4], [r * .95, h * .14], [r * 1.5, .03], [r * 1.7, -.12]], c)[0], 24), c];
const treeOf = (t0, parts) => Object.assign(parts, { t0 });
const TREES = [
  treeOf(24 + 21 * 4, [trunk(.2, 1.7, '#6b4630'), ...[0, 1, 2, 3, 4].map(i => bough(1.5 - i * .29, 1.45 - i * .08, ['#2b644c', '#31705a', '#3a7e5c', '#458c66', '#56a076'][i], .95 + i * .72, i * 1.3, 9 - (i > 2)))]),
  treeOf(24 + 20 + 36 * 4, [trunk(.24, 2.4, '#74503a'), cyl(.06, .1, 1.1, 5, '#74503a', .38, 2, .05, 0, 0, -.8), cyl(.05, .09, 1, 5, '#74503a', -.35, 2, -.1, .2, 0, .8), leaf(1.05, '#5a9546', 0, 2.95, 0, .3, .5), leaf(.82, '#6bab50', .8, 2.6, .32, .7), leaf(.78, '#4f8a42', -.8, 2.55, -.22, 1), leaf(.66, '#64a34c', -.25, 2.65, .75), leaf(.62, '#558f45', .2, 2.6, -.78), leaf(.72, '#7dba58', .1, 3.65, .1, .2)]),
  treeOf(24 * 3 + 36 * 3, [trunk(.15, 2.8, '#e4ddd0'), ...[.55, .95, 1.4, 1.85].map((y, i) => box(.09, .035, .05, '#51453e', Math.sin(i * 2) * .1, y, Math.cos(i * 2) * .1 + .02, 0, i * 2)), cyl(.03, .06, .7, 5, '#d8d0c2', .25, 2.1, .1, 0, 0, -.8), leaf(.82, '#d9a441', 0, 2.95, 0, .3, .5, 0, 1, 1.2, 1), leaf(.6, '#e7bb57', .48, 2.4, .28, .7), leaf(.56, '#c98d34', -.45, 2.45, -.18, 1), leaf(.48, '#e3b04c', -.1, 2.25, .5), leaf(.45, '#f0c96a', .1, 3.75, 0)])
];
