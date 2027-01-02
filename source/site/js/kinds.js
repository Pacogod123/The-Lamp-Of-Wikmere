// More kinds of weapon. Loaded straight after data.js, because the market, the shops and the drops all read this list.
// two: where the left hand goes, below the right one or above it. It also means the weapon needs both hands, so no shield. In return it does about a tenth to a sixth more damage than a sword over time.
Object.assign(KIND, {
  greatsword: { n: 'greatsword', slot: 'weapon', ticks: 6, style: 'melee', dmg: 1.98, spd: 1.42, w: 1.5, two: .24 },
  greataxe: { n: 'great axe', slot: 'weapon', ticks: 7, style: 'melee', dmg: 2.44, spd: 1.66, w: 1.55, two: -.3 },
  halberd: { n: 'halberd', slot: 'weapon', ticks: 6, style: 'melee', dmg: 1.8, spd: 1.42, w: 1.45, long: 1, two: -.34 },
  scythe: { n: 'scythe', slot: 'weapon', ticks: 5, style: 'melee', dmg: 1.58, spd: 1.18, w: 1.45, two: -.32 },
  katana: { n: 'katana', slot: 'weapon', ticks: 3, style: 'melee', dmg: .95, spd: .71, w: 1.35, crit: 6, two: .17 },
  mace: { n: 'mace', slot: 'weapon', ticks: 4, style: 'melee', dmg: .96, spd: .95, w: 1 },
  rapier: { n: 'rapier', slot: 'weapon', ticks: 4, style: 'melee', dmg: .95, spd: .95, w: 1, crit: 4 }
});
