// Food, last in line so that every meal and bottle is known. No meal gives back more than a hero can have, better meals carry an effect, and some fill you past your full health.
const OVERTOP = 130; // nobody can be fuller than this
const overCap = (t, m = stats().max) => t?.over ? Math.max(m, Math.min(OVERTOP, m + t.over, Math.round(m * 1.3))) : m; // small heroes can only hold a third more than their own health
{
  const soft = h => h <= 20 ? h : Math.round(20 + (h - 20) * .4), VAULT = { vmeala: 30, vmealb: 55, vtonic: 45 };
  // meal: [how far past full health, an effect, its seconds]
  const EXTRA = { barnpie: [3], pie: [4], fishpie: [6], harvestpie: [7], cghostfish: [0, 'fox', 60], roasthaunch: [8], cfrostfin: [0, 'stone', 60], platter: [10], winterstew: [0, 'regen', 40], ccrystalcarp: [0, 'sage', 90], melonsoup: [0, 'speed', 60], starcake: [11], clavaeel: [0, 'might', 90], lampfeast: [14], pepperstew: [0, 'fury', 60], cstarray: [16], banquet: [18, 'regen', 45], cometcake: [18, 'speed', 90], cdawnfish: [20, 'might', 90], sevenfeast: [22, 'titan', 60] };
  const DOES = { fox: 'you land your highest hit more often', stone: 'you take less damage', regen: 'your health comes back by itself', sage: 'your spells hit harder', speed: 'you run faster', might: 'you hit harder', fury: 'you hit a lot harder', titan: 'you hit far harder and take less damage' };
  for (const [k, t] of Object.entries(ITEMS)) { if (!t.heal) continue; const v = VAULT[t.of || k]; t.heal = v || soft(t.heal); t.desc = t.desc.replace(/(eals) \d+ hitpoints/, `$1 ${t.heal} hitpoints`); const x = EXTRA[k]; if (!x) continue; const [over, fx, sec] = x; if (over) { t.over = over; t.desc = `${t.desc.replace(/\.$/, '')}. Can fill you up to ${over} past your full health.`; } if (fx) { t.fx = [fx, sec]; t.desc = `${t.desc.replace(/\.$/, '')}. For ${sec} seconds ${DOES[fx]}.`; } }
  HEALS.sort((a, b) => ITEMS[a].heal - ITEMS[b].heal || (ITEMS[a].over || 0) - (ITEMS[b].over || 0) || (ITEMS[a].doses || 0) - (ITEMS[b].doses || 0));
}
let overT = 0; function overTick(dt) { const m = stats().max; if (G.hp <= m || P.dead) { overT = 0; return; } if ((overT += dt) >= 6) { overT = 0; G.hp = Math.max(m, G.hp - 1); } } // what is above full slowly wears off
