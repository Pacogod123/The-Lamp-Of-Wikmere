// Auto walk: long walks follow the roads. Roads are quick, open grass is slower, yards, trees and steep slopes are avoided.
const WAY = { w: null, big: 256 };
function wayCosts() { // what one step costs on every tile outdoors. Worked out once, the first time it is needed
  if (WAY.w) return WAY.w; const A = over, W = new Uint8Array(A.w * A.h).fill(11), D = new Float32Array(A.w * A.h).fill(99);
  for (const p of PATHS) for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i]; for (let z = Math.floor(Math.min(a[1], b[1]) - 5); z <= Math.max(a[1], b[1]) + 5; z++) for (let x = Math.floor(Math.min(a[0], b[0]) - 5); x <= Math.max(a[0], b[0]) + 5; x++) { const c = A.cell(x + .5, z + .5); if (c >= 0) D[c] = Math.min(D[c], segDist(x + .5, z + .5, a, b)); } }
  for (let j = 0; j < A.h - 1; j++) for (let i = 0; i < A.w - 1; i++) { const c = j * A.w + i, q = j * N + i, s = Math.max(Math.abs(HGT[q] - HGT[q + 1]), Math.abs(HGT[q] - HGT[q + N])); if (s > .22) W[c] = Math.min(34, 11 + (s - .22) * 55); }
  for (let j = 1; j < A.h - 1; j++) for (let i = 1; i < A.w - 1; i++) { const c = j * A.w + i; if (!A.blocked[c] || A.base?.[c]) continue; for (const n of [c - 1, c + 1, c - A.w, c + A.w, c]) W[n] = Math.max(W[n], 16); } // brushing past trees and fences
  for (const h of HOUSES) { const r = Math.hypot(h[5], h[6]) / 2 + 3; for (let z = Math.floor(h[1] - r); z <= h[1] + r; z++) for (let x = Math.floor(h[0] - r); x <= h[0] + r; x++) if (inBox(x + .5, z + .5, h, 2.6)) { const c = A.cell(x + .5, z + .5); if (c >= 0) W[c] = Math.max(W[c], 26); } } // gardens and yards
  for (const [a, b, c, d] of FIELDS) for (let z = Math.floor(b); z < d; z++) for (let x = Math.floor(a); x < c; x++) W[A.cell(x + .5, z + .5)] = 26;
  for (let c = 0; c < W.length; c++) { const d = D[c]; if (d < 1.3) W[c] = 4; else if (d < 2.6) W[c] = 5; else if (d < 3.4) W[c] = Math.min(W[c], 8); }
  for (const t of TOWNS) for (let z = -8; z <= 8; z++) for (let x = -8; x <= 8; x++) if (Math.hypot(x, z) < 8) { const c = A.cell(t.x + x + .5, t.z + z + .5); if (W[c] < 20) W[c] = Math.min(W[c], 7); } // the square in the middle of a town
  return WAY.w = W;
}
function wayPath(ax, az, bx, bz) { // like Area.path, but by road. Gives back corner points
  const A = over; if (A.dirty) A.regions(); if (!A.free(ax, az)) { const s = A.nearestFree(ax, az); if (!s) return []; [ax, az] = s; }
  const S = A.cell(ax, az), lab = A.label[S], end = A.nearestFree(bx, bz, ax, az, lab); if (!end) return A.path(ax, az, bx, bz, 220000);
  const { w, h, blocked } = A, cost = wayCosts(), T = A.cell(...end), tx = T % w, tz = (T / w) | 0, M = WAY.big; if (T === S) return [end];
  if (!WAY.g) Object.assign(WAY, { g: new Int32Array(w * h), from: new Int32Array(w * h), seen: new Uint32Array(w * h), done: new Uint32Array(w * h), run: 0, fan: Array.from({ length: M }, () => []) });
  const { g, from, seen, done, fan } = WAY, run = ++WAY.run, est = (x, z) => { const a = Math.abs(x - tx), b = Math.abs(z - tz); return a > b ? 20 * a + 8 * b >> 1 : 20 * b + 8 * a >> 1; }; for (const f of fan) f.length = 0; // half a road's price a step: never too high, so the best way is always found
  let f = est(S % w, (S / w) | 0), live = 1, ok = false; g[S] = 0; seen[S] = run; from[S] = -1; fan[f % M].push(S);
  while (live > 0) {
    const pile = fan[f % M]; if (!pile.length) { f++; continue; } const c = pile.pop(); live--; if (done[c] === run) continue; done[c] = run; if (c === T) { ok = true; break; }
    const x = c % w, z = (c / w) | 0; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) {
      if (!i && !j) continue; const a = x + i, b = z + j; if (a < 0 || b < 0 || a >= w || b >= h) continue; const n = b * w + a; if (blocked[n] || done[n] === run || (i && j && (blocked[z * w + a] || blocked[b * w + x]))) continue;
      const v = g[c] + cost[n] * (i && j ? 7 : 5); if (seen[n] !== run || v < g[n]) { g[n] = v; seen[n] = run; from[n] = c; fan[(v + est(a, b)) % M].push(n); live++; }
    }
  }
  if (!ok) return A.path(ax, az, bx, bz, 220000);
  const way = []; for (let c = T; c >= 0; c = from[c]) way.push(c); way.reverse(); const price = [0]; for (let i = 1; i < way.length; i++) price.push(price[i - 1] + cost[way[i]] * Math.hypot(way[i] % w - way[i - 1] % w, ((way[i] / w) | 0) - ((way[i - 1] / w) | 0)));
  const direct = (p, q) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.ceil(d)); let s = 0; for (let k = 0; k < n; k++) { const c = A.cell(lerp(p[0], q[0], (k + .5) / n), lerp(p[1], q[1], (k + .5) / n)); s += cost[c]; } return s / n * d; };
  const at = i => i === way.length - 1 ? end : A.mid(way[i]), out = []; let i = 0, p = [ax, az]; // straighten it, but only where that does not leave the road
  while (i < way.length - 1) { let j = Math.min(way.length - 1, i + 40); for (; j > i + 1; j--) { const q = at(j); if (direct(p, q) <= (price[j] - price[i]) * 1.03 + 3 && A.clear(...p, ...q)) break; } out.push(p = at(j)); i = j; }
  return out;
}
const farWalk = (x, z) => G.area === over && Math.hypot(x - P.x, z - P.z) > 13 ? wayPath(P.x, P.z, x, z) : G.area.path(P.x, P.z, x, z, 220000);
