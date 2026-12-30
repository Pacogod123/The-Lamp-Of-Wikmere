// The lighter game for phones and tablets: smaller pictures, simpler shapes, and nothing kept in memory twice. A computer with a mouse skips all of it.
const LITE = { on: TOUCH, same: new Map(), done: new WeakSet(), new: [], saved: 0 };
const litePic = (k, url) => LITE.on && LITEDATA.tex[k] || url; // half as wide and half as high, a quarter of the memory
function liteTag(M) { if (LITE.on) for (const n in M) M[n].forEach((p, i) => { const l = LITEDATA.mesh[n]?.[i]; if (l) p.lite = l; }); }
liteTag(ARTDATA.mesh);
function liteCut(p) { // keeps only the points the lighter shape uses
  const l = LITE.on && p.lite; if (!l) return; p.lite = null; const V = new Uint16Array(artBytes(l.v)), n = V.length;
  const pick = (s, T, w) => { const a = new T(artBytes(s)), o = new T(n * w); for (let i = 0; i < n; i++) for (let k = 0; k < w; k++) o[i * w + k] = a[V[i] * w + k]; return o.buffer; };
  if (l.p) { p.p = l.p; p.po = l.po; p.ps = l.ps; } else p.p = pick(p.p, Uint16Array, 3); p.u = pick(p.u, Uint16Array, 2); p.r = pick(p.r, Int8Array, artBytes(p.r).byteLength / p.n); if (p.j) { p.j = pick(p.j, Uint8Array, 4); p.w = pick(p.w, Uint8Array, 4); } if (p.c) p.c = pick(p.c, Uint8Array, artBytes(p.c).byteLength / p.n); p.i = l.i; p.n = n;
}
function liteDrop(p) { if (LITE.on) p.p = p.u = p.r = p.i = p.j = p.w = null; } // the packed form is not needed once the shape is made
// Many shapes hold exactly the same numbers (the same roof on forty houses). They are found by what is in them, and then share one copy, also on the graphics chip.
if (LITE.on) { const f = THREE.Object3D.prototype.add; THREE.Object3D.prototype.add = function (...l) { for (const o of l) { const g = o?.geometry; if (g && !g.liteIn && !g.liteOk) { g.liteIn = true; LITE.new.push(g); } } return f.apply(this, l); }; } // only shapes that are really used. No WeakRef here: it would keep every scrap in memory until the whole start is over
function liteOne(a) { // the first list with these numbers, or this one if there is none yet
  const A = a?.array; if (!A || !a.isBufferAttribute || a.isInstancedBufferAttribute || a.isInterleavedBufferAttribute || LITE.done.has(a) || A.length < 24 || A.byteLength !== A.buffer.byteLength) return a;
  const n = A.byteLength >> 2, v = new Uint32Array(A.buffer, 0, n), tail = A.byteLength & 3 ? new Uint8Array(A.buffer, n * 4) : []; let h = 17; for (let i = 0; i < n; i++) h = Math.imul(h ^ v[i], 16777619) ^ h >>> 15; for (const b of tail) h = Math.imul(h ^ b, 16777619);
  const key = `${A.constructor.name}${A.length}/${a.itemSize}${a.normalized}/${h}`, l = LITE.same.get(key) || []; 
  for (const o of l) { const B = o.array, w = new Uint32Array(B.buffer, 0, n); let same = true; for (let i = 0; i < n; i++) if (w[i] !== v[i]) { same = false; break; } if (same && tail.length) { const t = new Uint8Array(B.buffer, n * 4); for (let i = 0; i < tail.length; i++) if (t[i] !== tail[i]) same = false; } if (same) { LITE.saved += A.byteLength; o.shared = true; return o; } }
  l.push(a); LITE.same.set(key, l); LITE.done.add(a); return a;
}
function liteTidy(end) { if (!LITE.on) return; if (end) for (const r of [scene, over.root, barrow.root, hollow.root, vault.root, deep.root, homeA.root]) r.traverse(o => { const g = o.geometry; if (g && !g.liteIn && !g.liteOk) { g.liteIn = true; LITE.new.push(g); } }); if (end) for (const H of HOMES) for (const q of [...H.parts || [], ...H.glow || []]) { const g = q?.[0]; if (g?.isBufferGeometry) { for (const k in g.attributes) if (k !== 'uv') g.attributes[k] = liteOne(g.attributes[k]); if (g.index) g.index = liteOne(g.index); } } // rooms nobody has opened yet. Their uv is rewritten when the door opens, so it stays their own
  const l = LITE.new; LITE.new = []; for (const g of l) { g.liteIn = false; g.liteOk = true; for (const k in g.attributes) g.attributes[k] = liteOne(g.attributes[k]); if (g.index) g.index = liteOne(g.index); } if (end) LITE.same.clear(); }
if (LITE.on) { const f = THREE.BufferGeometry.prototype.dispose; THREE.BufferGeometry.prototype.dispose = function () { // throwing one shape away must not take the shared numbers from the others
  const A = this.attributes, I = this.index; this.attributes = {}; for (const k in A) if (!A[k].shared) this.attributes[k] = A[k]; if (I?.shared) this.index = null; try { f.call(this); } finally { this.attributes = A; this.index = I; } }; }
