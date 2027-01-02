// Thieving: the people, stalls, pouches, tools and clothes. Loaded early, so that prices, xp and pictures are worked out with everything else. What happens is in thief.js.
{ const F = (n, lvl, xp, coins, loot, hit) => ({ n, lvl, xp, coins, loot, hit }); Object.assign(FOLK, {
  sailor: F('Sailor', 12, 66, [10, 24], ['trout', .15, 1], 8), pirate: F('Retired pirate', 25, 114, [26, 52], ['mead', .1, 1], 16), prospector: F('Prospector', 39, 178, [50, 110], ['silver', .2, 1], 25),
  rogue: F('Shady dealer', 54, 290, [110, 230], ['lockpick', .2, 2], 36), pilgrim: F('Rich pilgrim', 69, 470, [200, 400], ['prayerpotion', .06, 1], 52), stargazer: F('Stargazer', 83, 720, [360, 700], ['voidrune', .25, 8], 70), spy: F('Royal spy', 96, 1060, [600, 1150], ['diamondkey', 0, 1], 88) });
  const l = Object.entries(FOLK).sort((a, b) => a[1].lvl - b[1].lvl); for (const [k] of l) delete FOLK[k]; Object.assign(FOLK, Object.fromEntries(l)); }
FOLK.spy.loot = ['map', .03, 1]; if (!ITEMS.mead) FOLK.pirate.loot = ['bread', .2, 1];
// wait: how many seconds until there is something on the stall again. The better the goods, the longer. xp is worked out below, so that no stall is a waste of time
const STEALNEW = { fruit: [4, 3], bake: ['Baker\'s stall', 10, ['bread', 'pie', 'honeybread'], 4], cloth: [20, 5], fish: ['Fish stall', 27, ['trout', 'pike', 'salmon'], 7], spice: ['Spice stall', 34, ['redcap', 'sunroot', 'frostbell'], 9], gems: [42, 12], silver: ['Silver stall', 51, ['silver', 'silver', 'silverbar'], 14], fur: ['Fur stall', 60, ['hide', 'hide', 'whitefur'], 16], runes: ['Rune stall', 70, ['stormrune', 'sunrune', 'moonrune'], 18, 12], forge: ['Smith\'s stall', 80, ['steelbar', 'cobalt', 'starore'], 21], jewel: ['Jewel stall', 91, ['pearl', 'garnet', 'goldbar', 'sunstone'], 25] };
for (const [k, d] of Object.entries(STEALNEW)) { if (d.length === 2) STEALS[k].wait = d[1]; else STEALS[k] = { n: d[0], lvl: d[1], loot: d[2], wait: d[3], many: d[4] || 1 }; }
{ const P1 = Object.values(FOLK).map(f => [f.lvl, f.xp]), at = l => { let i = P1.findIndex(p => p[0] > l); if (i < 0) return P1[P1.length - 1][1]; if (!i) return P1[0][1]; const [a, b] = [P1[i - 1], P1[i]]; return lerp(a[1], b[1], (l - a[0]) / (b[0] - a[0])); }; for (const s of Object.values(STEALS)) s.xp = Math.round(at(s.lvl) * .2 * (s.wait + 1.8)); const l = Object.entries(STEALS).sort((a, b) => a[1].lvl - b[1].lvl); for (const [k] of l) delete STEALS[k]; Object.assign(STEALS, Object.fromEntries(l)); }

Object.assign(ITEMS, {
  lockpick: I('Lockpick', 'Opens locked doors and chests. It breaks now and then.', 10, 'tool', ['key', '#c3cdd6'], { stack: 1000 }),
  softgloves: I('Silent gloves', 'You are caught less often, for stalls, pockets and locks. Work from your bag.', 900, 'tool', ['hide', '#4a4458', '#2f2a3a'], { stack: 1 }),
  luckycharm: I('Lucky necklace', 'When you are caught, 1 time in 3 it breaks and you slip away. Works from your bag.', 60, 'tool', ['amulet', '#8fd672'], { stack: 20 })
});
const PURSEC = ['#a8763f', '#6f7fae', '#3f7f9a', '#8a4a7a', '#8a2f2a', '#596069', '#c9a24a', '#b8473a', '#4a4458', '#8a93a5', '#d8c49a', '#5a48b0', '#2f2448', '#efe6d2', '#c8324a']; Object.keys(FOLK).forEach((k, i) => { ITEMS['purse_' + k] = I(`${FOLK[k].n}'s pouch`, 'There are coins in it. Click to open them all.', 0, 'tool', ['sack', PURSEC[i % PURSEC.length]], { stack: 28, purse: k }); });
for (const k of ['lockpick', 'softgloves', 'luckycharm']) if (!TRADE.includes(k)) TRADE.push(k);
SHOPS.quill.items.unshift('lockpick', 'softgloves', 'luckycharm');

FX.rogue = 'Each piece of the shadow outfit gives 1 chance in 10 of stealing double. All four together: 6 in 10';
const ROGUESET = ['shadowhood', 'shadowvest', 'shadowlegs', 'shadowboots'];
for (const [id, kind, n, b] of [['shadowhood', 'helm', 'Shadow Hood', { crit: 3 }], ['shadowvest', 'leather', 'Shadow Vest', { crit: 4 }], ['shadowlegs', 'chaps', 'Shadow Chaps', { crit: 3 }], ['shadowboots', 'treads', 'Shadow Treads', { crit: 2 }]]) { UNIQ[id] = { boss: '', in: 1, kind, tier: 'steel', n, c: '#4a4060', fx: 'rogue', b, price: 0, bind: 1, how: 'In locked and trapped chests, for thieves' }; METAL['q_' + id] = HIDE['q_' + id] = CLOTH['q_' + id] = '#4a4060'; }
