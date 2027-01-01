// Roofs on or off. With the roofs off, every house near you is drawn without its roof and you look straight into the rooms.
// Loaded after fast.js. LID.off is the setting. While you run over the roofs they are always there.
const LID = { off: false, t: 0, on: new Set(), far: 46 };
const lidsOff = () => LID.off && G.started && G.area === over && !P.roof && !P.vault;
function lidPick(off) { LID.off = !!off; pref('roofs', LID.off ? 'off' : 'on'); LID.t = 0; if (!LID.off) lidsBack(); }
function lidFlip() { lidPick(!LID.off); log(LID.off ? 'Roofs are hidden. You can look into every building.' : 'Roofs are back on.', '#cdbcc9'); if (openPanel === 'menu') PANELS.menu.draw(); }
const lidHtml = () => `<h3>Roofs</h3><div class="row" id="lidR"><button data-lid="on" aria-pressed="${!LID.off}">Show roofs</button><button data-lid="off" aria-pressed="${LID.off}">Hide roofs</button></div><p class="gap">Hide them to look into every building near you.${TOUCH ? '' : ` Key: ${kbBoth('KeyX') || 'none'}.`}</p>`;
function lidOn() { $('lidR').querySelectorAll('button').forEach(b => { b.onclick = () => { lidPick(b.dataset.lid === 'off'); b.blur(); PANELS.menu.draw(); }; }); }
function lidsBack(all = true) { for (const H of LID.on) { if (!all && lidNear(H)) continue; LID.on.delete(H); H.o.visible = !(H.shown && inHome === H.id); if (H.view) { H.view.g.visible = inHome === H.id; if (H.folk) for (const e of H.folk) e.m.root.visible = true; } } }
const lidNear = H => Math.hypot(H.x - P.x, H.z - P.z) < LID.far + Math.max(0, (cam.d || 18) - 20) * .5;
function lidTick(dt) {
  if (!lidsOff()) { if (LID.on.size) lidsBack(); return; }
  if ((LID.t -= dt) <= 0) { LID.t = .1; lidsBack(false); let best = null, bd = 1e9; for (const H of HOMES) { if (LID.on.has(H) || !lidNear(H)) continue; if (H.view) { LID.on.add(H); continue; } const d = Math.hypot(H.x - P.x, H.z - P.z); if (d < bd) { bd = d; best = H; } } if (best) { openHouse(best); LID.on.add(best); } } // one new room at a time, the nearest first
  const dx = Math.sin(cam.yaw), dz = Math.cos(cam.yaw), n = [[0, 1], [0, -1], [-1, 0], [1, 0]];
  for (const H of LID.on) { const V = H.view; if (!V) { LID.on.delete(H); continue; } H.o.visible = false; V.g.visible = true; V.lid.visible = false; const cu = H.c * dx - H.s * dz, cv = H.s * dx + H.c * dz; V.walls.forEach((w, q) => { w.visible = n[q][0] * cu + n[q][1] * cv < .12; }); if (!H.shown) { const D = toWorld(H, 0, H.d / 2), who = [P, ...ents.here].some(e => (e === P || e.type === 'folk' || e.type === 'peer') && Math.hypot(e.x - D[0], e.z - D[1]) < 1.9); H.swing = lerp(H.swing, who ? 1 : 0, 1 - Math.exp(-dt * 6)); V.door.rotation.y = H.swing * 1.75; } V.door.visible = V.walls[0].visible || H.swing > .1; }
}
{ const f = insideTick; insideTick = dt => { f(dt); lidTick(dt); }; const g = dropView; dropView = H => { if (LID.on.has(H) && lidsOff() && lidNear(H)) return; LID.on.delete(H); g(H); }; }
