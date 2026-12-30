// The lighter game, second half: runs after everything that builds the world. See lite.js.
if (LITE.on) {
  const after = (f, end) => function (...a) { const r = f.apply(this, a); liteTidy(end); return r; };
  buildOverworld = after(buildOverworld); populate = after(populate); buildHollow = after(buildHollow); buildVault = after(buildVault); buildDeep = after(buildDeep); buildHalls = after(buildHalls); buildHunt = after(buildHunt); fitOut = after(fitOut); artPass = after(artPass); buildInside = after(buildInside);
  const go = travel; let first = true; travel = function (...a) { if (first) { first = false; liteTidy(); setTimeout(() => { liteTidy(true); }, 0); } return go.apply(this, a); };
}
