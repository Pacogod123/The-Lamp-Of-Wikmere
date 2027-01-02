// What the newer kinds of weapon do: how they hurt, how well they aim, their special attacks, who makes and sells them, and what the wiki says.
Object.assign(KINDHURT, { greatsword: 'slash', greataxe: 'slash', scythe: 'slash', katana: 'slash', halberd: 'stab', rapier: 'stab', mace: 'crush' });
HURT.slash[2] = 'swords, axes, scythes and katanas'; HURT.stab[2] = 'daggers, spears, rapiers and halberds'; HURT.crush[2] = 'hammers, maces, fists and stone spells';
Object.assign(RATE, { greatsword: -2, greataxe: -6, halberd: 2, scythe: 0, katana: 8, mace: 3, rapier: 11 });
Object.assign(SPECS, {
  greatsword: { n: 'Mountain cleave', c: 50, d: 'One huge blow that hits 50% harder', m: 1.5, a: 1.3 },
  greataxe: { n: 'Skullsplitter', c: 50, d: 'Hits 35% harder and breaks its defence for 18 seconds', m: 1.35, a: 1.25, sunder: 1 },
  halberd: { n: 'Whirling sweep', c: 50, d: 'Hits the target. Where several monsters may attack you, it hits everything around you', m: 1.15, a: 1.25, reap: 1 },
  scythe: { n: 'Soul harvest', c: 50, d: 'Hits 20% harder and heals you for as much', m: 1.2, a: 1.25, drain: 1 },
  katana: { n: 'Falling petals', c: 25, d: 'Two quick cuts at once', m: .9, a: 1.2, twin: 1 },
  mace: { n: 'Ringing blow', c: 25, d: 'Holds the monster in place for 3 seconds. Bosses are too strong to hold', m: 1.15, a: 1.2, pin: 1 },
  rapier: { n: 'Perfect lunge', c: 25, d: 'Finds the gap in any armour, so it never misses', m: 1.1, a: 99 }
});
Object.assign(HITS, { greataxe: 'slash', scythe: 'slash', halberd: 'stab', rapier: 'stab', mace: 'smash' });
Object.assign(LGEAR, {
  greatsword: ['a sword for both hands. It swings slowly and every hit is big, but you cannot carry a shield with it', 'Fighters who would rather hit first than block'],
  greataxe: ['the slowest weapon of all, and the hardest single hits. It needs both hands', 'Big hits, and breaking the armour of tough bosses'],
  halberd: ['a spear and an axe on one long pole. It needs both hands and reaches one step further', 'Keeping a little distance, and fighting several monsters at once'],
  scythe: ['a farm tool that found other work. It needs both hands, and its special attack heals you', 'Long fights, where healing matters'],
  katana: ['a light, very sharp sword held in both hands. It is as fast as a dagger and often lands critical hits', 'Fast fighting, and builds with a lot of critical chance'],
  mace: ['a short crushing weapon that is much quicker than a hammer, and leaves a hand free for a shield', 'Skeletons, golems and crabs, when you want to keep your shield'],
  rapier: ['a thin stabbing sword that almost always finds its mark', 'Monsters that are hard to hit, and anything weak to stab']
});
{ // the anvil: [bars, wood, levels above the first thing in that metal]
  const WANT = { mace: [5, 2, 1], rapier: [4, 1, 1], katana: [6, 2, 3], greatsword: [8, 2, 3], scythe: [7, 3, 3], halberd: [7, 4, 4], greataxe: [9, 3, 5] }, A = RECIPES.anvil.list;
  for (const [t, m, w, l, xp] of [['iron', 'ore', 'log', 1, 28], ['steel', 'steelbar', 'pinelog', 13, 62], ['barrow', 'barrowiron', 'birchlog', 27, 92], ['cobalt', 'cobalt', 'thornlog', 38, 125], ['star', 'starore', 'frostlog', 47, 225], ['crystal', 'crystalshard', 'crystallog', 65, 440], ['comet', 'cometite', 'crystallog', 80, 760], ['void', 'voidstone', 'voidlog', 86, 1050], ['dawn', 'dawnstone', 'dawnlog', 94, 1575]])
    for (const [k, [a, b, d]] of Object.entries(WANT)) A.push(rg(k, t, { [m]: a + (/crystal|comet|void|dawn/.test(t) ? 2 : 0), ...(t === 'cobalt' ? { steelbar: Math.ceil(a * .6) } : {}), [w]: b }, Math.min(99, l + d), Math.round(xp * (a + b * .25)), 'smith'));
  A.sort((a, b) => a.lvl - b.lvl);
}
for (const S of Object.values(SHOPS)) if (S.kinds?.includes('sword')) S.kinds.push('mace', 'rapier', 'greatsword', 'greataxe', 'halberd', 'katana', 'scythe'); else if (S.kinds?.includes('spear')) S.kinds.push('halberd', 'rapier'); else if (S.kinds?.includes('hammer')) S.kinds.push('mace');
function bothHands(g) { // a weapon for two hands and a shield cannot be worn together. The one that is in the way goes into the bag. false: there was no room for it
  const was = g.slot === 'weapon' && KIND[g.kind].two ? 'shield' : g.slot === 'shield' && KIND[G.gear.weapon?.kind]?.two ? 'weapon' : ''; if (!was || !G.gear[was]) return true;
  if (G.gear[g.slot] && G.bag.length >= BAG) { log(`You need both hands for that, and there is no room in your bag for your ${was}.`, '#ffb08f'); return false; }
  G.bag.push({ gear: G.gear[was] }); delete G.gear[was]; log(was === 'shield' ? 'That needs both hands, so your shield is in your bag.' : 'Your weapon needed both hands, so it is in your bag.'); return true;
}
