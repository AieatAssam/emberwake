import { HEX, PAL } from './palette.js';
// All Emberwake game data. Tuning lives here (global knobs in tuning.js).
import { TUNE } from './tuning.js';

export const MAX_WEAPON_LEVEL = 8;
export const MAX_WEAPONS = 6;
export const MAX_PASSIVES = 6;

export const BASE_STATS = {
  maxHp: 100, regen: 0, armor: 0, moveSpeed: 150,
  might: 1, area: 1, projSpeed: 1, duration: 1, amount: 0, cooldown: 1,
  magnet: 95, luck: 1, growth: 1, greed: 1, crit: 0.05, critMul: 2,
  flareGain: 1, thorns: 0, revivals: 0, curse: 1, enemyHp: 1, enemySpeed: 1, noHeal: false, overcharge: 0,
  rerolls: 0, banishes: 0, skips: 0, enemyDmg: 1,
};

// Level deltas: dmg/amount/pierce/chains are additive, area/speed/duration additive fractions,
// cdMul multiplicative. freeze is additive chance.
const L = (...ls) => ls;

export const WEAPONS = {
  emberBolt: {
    name: 'Ember Bolt', element: 'fire', behavior: 'bolt',
    desc: 'Hurls seeking fireballs at the nearest foe.',
    base: { dmg: 11, cd: 0.8, amount: 1, speed: 460, pierce: 1, area: 1, duration: 1.6, knock: 6 },
    levels: L({ amount: 1 }, { dmg: 5 }, { amount: 1, cdMul: 0.9 }, { pierce: 1 }, { amount: 1 }, { dmg: 8 }, { amount: 1, pierce: 1 }),
  },
  haloBlades: {
    name: 'Halo Sickles', element: 'steel', behavior: 'orbit',
    desc: 'Silver sickles circle you, carving through the swarm.',
    base: { dmg: 9, cd: 3.2, amount: 2, speed: 1, area: 1, duration: 2.6, knock: 8 },
    levels: L({ amount: 1 }, { dmg: 5, area: 0.15 }, { amount: 1 }, { duration: 0.6, speed: 0.25 }, { amount: 1 }, { dmg: 7, area: 0.15 }, { amount: 1, duration: 1 }),
  },
  stormCoil: {
    name: 'Storm Coil', element: 'storm', behavior: 'chain',
    desc: 'Calls lightning that leaps between enemies.',
    base: { dmg: 13, cd: 1.5, amount: 1, chains: 2, area: 1, knock: 2 },
    levels: L({ chains: 1 }, { dmg: 6 }, { amount: 1 }, { chains: 1, cdMul: 0.9 }, { amount: 1 }, { dmg: 10 }, { chains: 2, amount: 1 }),
  },
  frostPulse: {
    name: 'Rime Pulse', element: 'frost', behavior: 'pulse',
    desc: 'A freezing shockwave bursts outward, chilling everything.',
    base: { dmg: 13, cd: 2.2, area: 1, duration: 1.6, freeze: 0, knock: 14 },
    levels: L({ area: 0.15 }, { dmg: 7 }, { cdMul: 0.85 }, { area: 0.2, freeze: 0.1 }, { dmg: 7 }, { cdMul: 0.85 }, { area: 0.25, dmg: 8, freeze: 0.15 }),
  },
  wispSwarm: {
    name: 'Wisp Swarm', element: 'spirit', behavior: 'wisp',
    desc: 'Releases hungry wisps that hunt on their own.',
    base: { dmg: 7, cd: 1.35, amount: 2, speed: 270, duration: 3, pierce: 1, area: 1, knock: 3 },
    levels: L({ amount: 1 }, { dmg: 4 }, { amount: 1 }, { pierce: 1, speed: 0.2 }, { amount: 2 }, { dmg: 6 }, { amount: 2, cdMul: 0.85 }),
  },
  crescentArc: {
    name: 'Crescent Arc', element: 'steel', behavior: 'arc',
    desc: 'A brutal sweeping cleave in the direction you face.',
    base: { dmg: 17, cd: 1.2, amount: 1, area: 1, knock: 16 },
    levels: L({ amount: 1 }, { dmg: 6 }, { area: 0.15 }, { cdMul: 0.9, dmg: 6 }, { area: 0.15 }, { amount: 1 }, { dmg: 12, area: 0.2 }),
  },
  starfall: {
    name: 'Starfall', element: 'fire', behavior: 'meteor',
    desc: 'Drags burning stars from the dead sky onto your foes.',
    base: { dmg: 32, cd: 2.5, amount: 1, area: 1, knock: 20 },
    levels: L({ amount: 1 }, { dmg: 12 }, { area: 0.2 }, { amount: 1, cdMul: 0.9 }, { dmg: 15 }, { amount: 1 }, { amount: 1, dmg: 8, area: 0.25 }),
  },
  moonglaive: {
    name: 'Moonglaive', element: 'spirit', behavior: 'glaive',
    desc: 'A spinning glaive that sails out and returns to your hand.',
    base: { dmg: 14, cd: 2.1, amount: 1, speed: 400, area: 1, duration: 1, knock: 10 },
    levels: L({ amount: 1 }, { dmg: 6 }, { area: 0.2, speed: 0.15 }, { amount: 1 }, { dmg: 8 }, { cdMul: 0.85, area: 0.2 }, { amount: 2 }),
  },
  prismBeam: {
    name: 'Prism Beam', element: 'spirit', behavior: 'beam',
    desc: 'Sweeping beams of split light rotate around you.',
    base: { dmg: 7, cd: 4, amount: 1, area: 1, duration: 2.2, speed: 1, knock: 1 },
    levels: L({ amount: 1 }, { dmg: 3 }, { duration: 0.6 }, { amount: 1, area: 0.15 }, { dmg: 4 }, { duration: 1 }, { amount: 2, area: 0.2 }),
  },
  bloomMines: {
    name: 'Bloom Mines', element: 'nature', behavior: 'mine',
    desc: 'Plants volatile blossoms that erupt when stepped on.',
    base: { dmg: 30, cd: 1.9, amount: 1, area: 1, duration: 8, knock: 18 },
    levels: L({ amount: 1 }, { dmg: 10 }, { area: 0.2 }, { amount: 1, cdMul: 0.9 }, { dmg: 12 }, { amount: 1 }, { amount: 1, area: 0.25 }),
  },
  sparkDrones: {
    name: 'Spark Drones', element: 'storm', behavior: 'drone',
    desc: 'Brass drones hover nearby and pepper enemies with sparks.',
    base: { dmg: 8, cd: 0.55, amount: 1, speed: 560, pierce: 1, area: 1, knock: 2 },
    levels: L({ amount: 1 }, { dmg: 3 }, { cdMul: 0.85 }, { amount: 1 }, { pierce: 1, dmg: 3 }, { cdMul: 0.85 }, { amount: 2 }),
  },
  sunRing: {
    name: 'Sunring', element: 'fire', behavior: 'aura',
    desc: 'A ring of living flame scorches anything that comes close.',
    base: { dmg: 6, cd: 0.6, area: 1, knock: 3 },
    levels: L({ area: 0.15 }, { dmg: 3 }, { cdMul: 0.9 }, { area: 0.15 }, { dmg: 4 }, { cdMul: 0.85, area: 0.15 }, { dmg: 4, area: 0.2 }),
  },
  iceLance: {
    name: 'Rime Lance', element: 'frost', behavior: 'lance',
    desc: 'Fires piercing icicles the way you move, snapping to foes ahead of you. Chills on hit.',
    base: { dmg: 15, cd: 0.8, amount: 1, speed: 620, pierce: 3, area: 1, duration: 1.2, knock: 4 },
    levels: L({ amount: 1 }, { dmg: 5 }, { pierce: 2 }, { amount: 1, cdMul: 0.9 }, { dmg: 7 }, { amount: 1 }, { amount: 2, pierce: 3 }),
  },
  gravewell: {
    name: 'Gravewell', element: 'void', behavior: 'vortex',
    desc: 'Opens a vortex in the horde that drags foes inward, grinds them, then implodes.',
    base: { dmg: 6, cd: 4.2, amount: 1, area: 1, duration: 2.2, knock: 0 },
    levels: L({ dmg: 2 }, { area: 0.15 }, { duration: 0.5 }, { amount: 1 }, { dmg: 2, cdMul: 0.92 }, { area: 0.2 }, { amount: 1, dmg: 2 }),
  },
  sanctum: {
    name: 'Sanctum Quills', element: 'holy', behavior: 'radial',
    desc: 'Bursts of radiant quills fan out in every direction.',
    base: { dmg: 9, cd: 1.6, amount: 6, speed: 380, pierce: 1, area: 1, duration: 1.1, knock: 5 },
    levels: L({ amount: 2 }, { dmg: 4 }, { pierce: 1 }, { amount: 2, cdMul: 0.9 }, { dmg: 6 }, { amount: 2 }, { amount: 4, pierce: 1 }),
  },
};

// Fusions: two maxed weapons merge at the next chest into an Ascended weapon (freeing a slot!).
// Each part keeps its parent's behavior at max level, then gets boosted.
export const FUSIONS = {
  cataclysm: {
    name: 'Cataclysm Comet', parents: ['emberBolt', 'starfall'],
    desc: 'Fireballs detonate on impact and the sky never stops falling.',
    boost: { emberBolt: { dmgMul: 1.8, amount: 2, explode: 70 }, starfall: { dmgMul: 1.7, amount: 3, areaMul: 1.3, cdMul: 0.75 } },
  },
  thousandEdges: {
    name: 'Thousand Edges', parents: ['haloBlades', 'crescentArc'],
    desc: 'An eternal storm of blades and a cleave that hits all around.',
    boost: { haloBlades: { dmgMul: 1.8, amount: 4, areaMul: 1.3, permanent: true }, crescentArc: { dmgMul: 1.7, amount: 2, areaMul: 1.3 } },
  },
  tempestHeart: {
    name: 'Tempest Heart', parents: ['stormCoil', 'frostPulse'],
    desc: 'Every frozen pulse crackles with chain lightning.',
    boost: { stormCoil: { dmgMul: 2, amount: 3, chains: 3, cdMul: 0.7 }, frostPulse: { dmgMul: 2, areaMul: 1.35, freeze: 0.3, cdMul: 0.8, zap: true } },
  },
  seraphChoir: {
    name: 'Seraph Choir', parents: ['wispSwarm', 'prismBeam'],
    desc: 'Endless prismatic beams and wisps that burst into light.',
    boost: { wispSwarm: { dmgMul: 2, amount: 4, explode: 45 }, prismBeam: { dmgMul: 1.8, amount: 2, areaMul: 1.25, permanent: true } },
  },
  eclipseDisc: {
    name: 'Eclipse Disc', parents: ['moonglaive', 'sunRing'],
    desc: 'Black-sun glaives orbit inside a blazing corona.',
    boost: { moonglaive: { dmgMul: 2, amount: 2, areaMul: 1.5, pierceAll: true }, sunRing: { dmgMul: 2.2, areaMul: 1.5 } },
  },
  hiveFoundry: {
    name: 'Hive Foundry', parents: ['bloomMines', 'sparkDrones'],
    desc: 'A drone wing that seeds the ground with blossoms.',
    boost: { sparkDrones: { dmgMul: 1.8, amount: 2, cdMul: 0.7 }, bloomMines: { dmgMul: 1.8, amount: 3, areaMul: 1.2 } },
  },
  glacierSpire: {
    name: 'Glacier Spire', parents: ['iceLance', 'sanctum'],
    desc: 'Radiant ice erupts in every direction, freezing solid.',
    boost: { iceLance: { dmgMul: 1.9, amount: 3, freeze: 0.25 }, sanctum: { dmgMul: 1.8, amount: 8, pierce: 3, freeze: 0.2 } },
  },
  eventHorizon: {
    name: 'Event Horizon', parents: ['gravewell', 'starfall'],
    desc: 'Vortices drag the horde into a single knot while the sky falls on it.',
    boost: { gravewell: { dmgMul: 1.8, amount: 2, areaMul: 1.3 }, starfall: { dmgMul: 1.7, amount: 3, areaMul: 1.25, cdMul: 0.8 } },
  },
};

export const PASSIVES = {
  might: { name: 'Ember Heart', desc: '+10% damage', max: 5, apply: (s, l) => (s.might += 0.1 * l) },
  haste: { name: 'Quicksilver', desc: '-7% weapon cooldowns', max: 5, apply: (s, l) => (s.cooldown *= Math.pow(0.93, l)) },
  reach: { name: 'Wide Lens', desc: '+10% area', max: 5, apply: (s, l) => (s.area += 0.1 * l) },
  velocity: { name: 'Gale Feather', desc: '+12% projectile speed', max: 5, apply: (s, l) => (s.projSpeed += 0.12 * l) },
  multicast: { name: 'Echo Shard', desc: '+1 projectile on every weapon (weapons without projectiles gain +15% damage, +10% area)', max: 2, apply: (s, l) => (s.amount += l) },
  vitality: { name: 'Iron Root', desc: '+20 max health', max: 5, apply: (s, l) => (s.maxHp += 20 * l) },
  regen: { name: 'Living Moss', desc: '+0.4 health/sec', max: 5, apply: (s, l) => (s.regen += 0.4 * l) },
  swift: { name: 'Wind Boots', desc: '+10% move speed', max: 5, apply: (s, l) => (s.moveSpeed *= 1 + 0.1 * l) },
  magnet: { name: 'Lodestone', desc: '+30% pickup radius', max: 5, apply: (s, l) => (s.magnet *= 1 + 0.3 * l) },
  luck: { name: 'Lucky Bone', desc: '+10% luck (drops, chests, +1% crit)', max: 5, apply: (s, l) => (s.luck += 0.1 * l) },
  crit: { name: 'Hawk Eye', desc: '+5% crit chance, +15% crit damage', max: 5, apply: (s, l) => { s.crit += 0.05 * l; s.critMul += 0.15 * l; } },
  duration: { name: 'Hourglass', desc: '+12% effect duration', max: 5, apply: (s, l) => (s.duration += 0.12 * l) },
  armor: { name: 'Bark Plate', desc: '+1 armor, +3% damage taken reduction', max: 5, apply: (s, l) => (s.armor += l) },
  growth: { name: 'Sage Tome', desc: '+8% experience', max: 5, apply: (s, l) => (s.growth += 0.08 * l) },
  greed: { name: 'Gilded Tooth', desc: '+15% cinders, +5% luck', max: 5, apply: (s, l) => { s.greed += 0.15 * l; s.luck += 0.05 * l; } },
  reservoir: { name: 'Ember Reservoir', desc: '+20% Flare charge rate', max: 5, apply: (s, l) => (s.flareGain += 0.2 * l) },
  thorns: { name: 'Thorn Mail', desc: 'When struck in melee, thorns burst out for 200% of the blow (+100% per level)', max: 5, apply: (s, l) => (s.thorns += 1 + l) },
};

// Dark Pacts: rare, risky draft cards. Max 3 per run.
export const PACTS = {
  hunger: { name: 'Pact of Hunger', desc: '+40% enemy spawns · +25% damage · +20% XP', apply: (s) => { s.curse += 0.4; s.might += 0.25; s.growth += 0.2; } },
  glass: { name: 'Pact of Glass', desc: '-35% max health · +45% damage · +10% crit', apply: (s) => { s.maxHp *= 0.65; s.might += 0.45; s.crit += 0.1; } },
  frenzy: { name: 'Pact of Frenzy', desc: 'Enemies +20% speed · -18% cooldowns · +10% move', apply: (s) => { s.enemySpeed *= 1.2; s.cooldown *= 0.82; s.moveSpeed *= 1.1; } },
  avarice: { name: 'Pact of Avarice', desc: '+50% enemy health · +100% cinders · +30% luck', apply: (s) => { s.enemyHp += 0.5; s.greed += 1; s.luck += 0.3; } },
  wick: { name: 'Pact of the Wick', desc: 'Enemies hit +35% harder · +1 revival · +10% move', apply: (s) => { s.enemyDmg *= 1.35; s.revivals += 1; s.moveSpeed *= 1.1; } },
  ashes: { name: 'Pact of Ashes', desc: 'Healing pickups vanish · +1 projectile · +20% area', apply: (s) => { s.noHeal = true; s.amount += 1; s.area += 0.2; } },
};

export const CHARACTERS = {
  warden: {
    name: 'Kael', title: 'The Ashen Warden', sprite: 'warden', weapon: 'emberBolt', cost: 0,
    bonus: '+10% damage', apply: (s) => { s.might += 0.1; s.maxHp += 10; },
    flare: 'supernova', flareName: 'Supernova', flareDesc: 'Detonate the Ember: a colossal ring of fire.',
    color: HEX.EMBER,
    perk: 'emberwalk', perkName: 'Slow Burn', perkDesc: 'Kindle lasts 35% longer between kills.',
  },
  oracle: {
    name: 'Ysolde', title: 'The Rime Oracle', sprite: 'oracle', weapon: 'frostPulse', startLevel: 3, cost: 250,
    bonus: '+15% area, +10% duration, +15% damage', apply: (s) => { s.area += 0.15; s.duration += 0.1; s.might += 0.15; s.maxHp -= 5; },
    flare: 'absoluteZero', flareName: 'Absolute Zero', flareDesc: 'Freeze every enemy solid for 5s; frozen foes shatter for double damage.',
    color: HEX.FROST,
    perk: 'rimeheart', perkName: 'Rime Heart', perkDesc: 'Foes that die frozen charge your Flare 2.5x faster.',
  },
  tinker: {
    name: 'Pip', title: 'The Clockwork Tinker', sprite: 'tinker', weapon: 'sparkDrones', cost: 500,
    bonus: '-10% cooldowns, +15% projectile speed', apply: (s) => { s.cooldown *= 0.9; s.projSpeed += 0.15; s.maxHp -= 10; },
    flare: 'overclock', flareName: 'Overclock', flareDesc: 'All weapons fire 3x faster for 7s.',
    color: HEX.R_GREEN,
    perk: 'salvage', perkName: 'Salvage', perkDesc: 'Every 40s a gadget falls from the clockwork: a magnet, bomb, stillwater or flare orb.',
  },
  reaver: {
    name: 'Grahm', title: 'The Blood Reaver', sprite: 'reaver', weapon: 'crescentArc', cost: 900,
    bonus: '+40 health, +1 armor, +0.5 regen', apply: (s) => { s.maxHp += 40; s.armor += 1; s.regen += 0.5; s.moveSpeed *= 0.95; },
    flare: 'bloodrage', flareName: 'Bloodrage', flareDesc: 'Double damage, +30% speed and lifesteal for 8s.',
    color: HEX.CRIMSON,
    perk: 'bloodthirst', perkName: 'Bloodthirst', perkDesc: 'Every kill heals a little. Standing in the thick of it keeps you alive.',
  },
  dancer: {
    name: 'Lune', title: 'The Moon Dancer', sprite: 'dancer', weapon: 'moonglaive', cost: 1500,
    bonus: '+20% move speed, +20% luck', apply: (s) => { s.moveSpeed *= 1.2; s.luck += 0.2; s.maxHp -= 15; },
    flare: 'moonfall', flareName: 'Moonfall', flareDesc: 'Twelve glaives spiral out, then you blink untouchable for 3s.',
    color: HEX.MOON,
    perk: 'moonstep', perkName: 'Moonstep', perkDesc: '14% chance to slip any hit, and longer invulnerability after being struck.',
  },
  bellwright: {
    name: 'Brannoc', title: 'The Bellwright', sprite: 'bellwright', weapon: 'gravewell', cost: 2200,
    bonus: '+25% max health, +15% area, -10% move speed', apply: (s) => { s.maxHp *= 1.25; s.area += 0.15; s.moveSpeed *= 0.9; },
    flare: 'toll', flareName: 'Great Toll', flareDesc: 'Ring the bell: every foe on screen is stunned for 2s and struck by three rings of sound.',
    color: HEX.EMBER,
    perk: 'tollbearer', perkName: 'Tollbearer', perkDesc: 'Every 15s the bell tolls, hurling nearby foes away and stunning them.',
  },
  hunter: {
    name: 'Sable', title: 'The Gloam Hunter', sprite: 'hunter', weapon: 'iceLance', startLevel: 4, cost: 3000,
    bonus: '+15% crit chance, +35% crit damage, +20% damage', apply: (s) => { s.crit += 0.15; s.critMul += 0.35; s.might += 0.2; s.maxHp -= 5; },
    flare: 'deadeye', flareName: 'Deadeye', flareDesc: 'Every strike is a critical hit for 6s and projectiles fly 50% faster.',
    color: HEX.R_GREEN,
    perk: 'markedprey', perkName: 'Marked Prey', perkDesc: 'Deal 35% more damage to elites and bosses.',
  },
  hearthkeeper: {
    name: 'Orin', title: 'The Hearthkeeper', sprite: 'hearthkeeper', weapon: 'sunRing', startLevel: 4, cost: 4000,
    bonus: '+30% health, +1.2 regen, +30% area, +15% damage, -5% move speed', apply: (s) => { s.maxHp *= 1.3; s.regen += 1.2; s.area += 0.3; s.might += 0.15; s.moveSpeed *= 0.95; },
    flare: 'hearthfire', flareName: 'Hearthfire', flareDesc: 'Plant a roaring hearth for 8s: foes inside burn and you mend.',
    color: HEX.EMBER_L,
    perk: 'hearthheart', perkName: 'Hearthheart', perkDesc: 'Every level-up restores 20% of your health.',
  },
  wayfarer: {
    name: 'Wren', title: 'The Wayfarer', sprite: 'wren', weapon: 'prismBeam', startLevel: 2, cost: 5000,
    bonus: '+10% move speed, +25% pickup radius, +10% damage', apply: (s) => { s.moveSpeed *= 1.1; s.magnet *= 1.25; s.might += 0.1; },
    flare: 'lanternroad', flareName: 'Lantern Road', flareDesc: 'Sprint 40% faster for 8s, trailing burning lanterns that scorch whatever follows.',
    color: HEX.EMBER_L,
    perk: 'stride', perkName: 'Stride', perkDesc: 'Deal 12% more damage while on the move.',
  },
  pactbound: {
    name: 'Mordrel', title: 'The Pactbound', sprite: 'mordrel', weapon: 'stormCoil', startLevel: 4, cost: 5500,
    bonus: '+20% damage, +20 health', apply: (s) => { s.might += 0.2; s.maxHp += 20; },
    flare: 'debtcalled', flareName: 'Debt Called', flareDesc: 'Call in every Dark Pact: a ring of ruin that grows with each, and mends you for each.',
    color: HEX.R_VIOLET,
    perk: 'debtor', perkName: 'Debtor', perkDesc: 'Swear up to four Dark Pacts, and gain 8% damage for each one sworn.',
  },
};

// tex: base frame name (frames 0/1 animate). r = collision radius.
export const ENEMIES = {
  gloomling: { tex: 'gloomling', gait: 'hop', hp: 9, speed: 52, dmg: 5, xp: 1, r: 13, anim: 7 },
  moth: { tex: 'moth', gait: 'flap', hp: 6, speed: 92, dmg: 5, xp: 1, r: 12, wobble: true, anim: 18 },
  husk: { tex: 'husk', gait: 'lumber', hp: 48, speed: 38, dmg: 13, xp: 4, r: 21, knockRes: 0.6, anim: 5.4 },
  wraith: { tex: 'wraith', gait: 'float', hp: 20, speed: 68, dmg: 9, xp: 2, r: 15, alpha: 0.94, anim: 7 },
  splitter: { tex: 'splitter', gait: 'hop', hp: 28, speed: 46, dmg: 8, xp: 2, r: 17, split: 'broodling', splitCount: 3 },
  broodling: { tex: 'broodling', gait: 'skitter', hp: 7, speed: 84, dmg: 4, xp: 1, r: 9, anim: 12 },
  beetle: { tex: 'beetle', gait: 'skitter', hp: 34, speed: 50, dmg: 14, xp: 3, r: 18, charge: true, knockRes: 0.4 },
  spitter: { tex: 'spitter', gait: 'toad', hp: 24, speed: 40, dmg: 8, xp: 3, r: 16, ranged: true },
  sentinel: { tex: 'sentinel', gait: 'float', hp: 140, speed: 44, dmg: 18, xp: 10, r: 23, knockRes: 0.8 },
  matron: { tex: 'matron', hp: 4200, speed: 58, dmg: 20, xp: 250, r: 58, boss: true, knockRes: 1, summon: 'broodling', anim: 6, atkFrames: 4 },
  colossus: { tex: 'colossus', hp: 16000, speed: 46, dmg: 40, xp: 600, r: 75, boss: true, knockRes: 1, slam: true, anim: 5, atkFrames: 3 },
  herald: { tex: 'herald', hp: 22000, speed: 22, dmg: 30, xp: 450, r: 30, boss: true, knockRes: 1, blink: true, shroud: true, anim: 4, atkFrames: 4 },
  tyrant: { tex: 'tyrant', hp: 90000, speed: 62, dmg: 60, xp: 2500, r: 85, boss: true, knockRes: 1, nova: true, final: true, anim: 8, atkFrames: 4 },
  imp: { tex: 'imp', gait: 'hop', hp: 16, speed: 78, dmg: 8, xp: 2, r: 13, anim: 8, deathBurst: true },
  frostwisp: { tex: 'frostwisp', gait: 'float', hp: 22, speed: 60, dmg: 6, xp: 2, r: 14, wobble: true, chill: true, alpha: 0.92 },
  lurker: { tex: 'lurker', hp: 38, speed: 58, dmg: 8, xp: 3, r: 17, submerge: true, anim: 0 },
  scarab: { tex: 'scarab', gait: 'skitter', hp: 18, speed: 98, dmg: 7, xp: 2, r: 12, anim: 10 },
  acolyte: { tex: 'acolyte', gait: 'sway', hp: 26, speed: 42, dmg: 7, xp: 3, r: 15, ranged: true, anim: 6 },
  stormkite: { tex: 'stormkite', gait: 'flap', hp: 20, speed: 88, dmg: 9, xp: 3, r: 14, wobble: true, anim: 10 },
  forge: { tex: 'forge', hp: 80, speed: 0, dmg: 0, xp: 6, r: 32, nest: true, knockRes: 1, anim: 8 },
  sunbearer: { tex: 'sunbearer', gait: 'skitter', hp: 36, speed: 104, dmg: 0, xp: 6, r: 13, flee: true, sunbearer: true, anim: 8 },
  thief: { tex: 'imp', gait: 'hop', hp: 60, speed: 112, dmg: 0, xp: 8, r: 13, anim: 8, flee: true, loot: true, tint: PAL.R_GOLD },
  hollow: { tex: 'hollow', hp: 1e9, speed: 95, dmg: 9999, xp: 0, r: 30, hollow: true, knockRes: 1 },
  totem: { tex: 'totem', hp: 20, speed: 0, dmg: 0, xp: 0, r: 16, inert: true },
};

// The Director: timeline (seconds). rate = spawns/sec, min = floor of alive enemies.
export const WAVES = [
  { at: 0, rate: 1.2, min: 10, pool: { gloomling: 1 } },
  { at: 30, rate: 2.4, min: 25, pool: { gloomling: 3, moth: 1 } },
  { at: 60, rate: 2.4, min: 30, pool: { gloomling: 2, moth: 2 } },
  { at: 105, rate: 3, min: 42, pool: { gloomling: 2, moth: 2, husk: 1 } },
  { at: 150, rate: 3.8, min: 55, pool: { moth: 2, wraith: 2, husk: 1 } },
  { at: 210, rate: 6, min: 90, pool: { gloomling: 2, splitter: 1.5, wraith: 2 } },
  { at: 270, rate: 8, min: 120, pool: { wraith: 2, splitter: 1, spitter: 0.5, husk: 1 } },
  { at: 330, rate: 12, min: 195, pool: { gloomling: 3, beetle: 1.5, spitter: 1 } },
  { at: 400, rate: 14.2, min: 225, pool: { moth: 3, husk: 2, beetle: 1 } },
  { at: 460, rate: 16.5, min: 262, pool: { wraith: 3, splitter: 2, spitter: 1.5 } },
  { at: 530, rate: 18.8, min: 300, pool: { husk: 2, beetle: 2, moth: 3, sentinel: 0.3 } },
  { at: 600, rate: 21, min: 345, pool: { gloomling: 3, wraith: 2, sentinel: 0.6, spitter: 1 } },
  { at: 680, rate: 24, min: 390, pool: { splitter: 2, beetle: 2, husk: 2, sentinel: 0.8 } },
  { at: 760, rate: 27, min: 450, pool: { moth: 4, wraith: 3, sentinel: 1, spitter: 1 } },
  { at: 830, rate: 31.5, min: 510, pool: { husk: 3, beetle: 2, sentinel: 1.5, splitter: 2 } },
  { at: 900, rate: 36, min: 570, pool: { gloomling: 2, moth: 2, husk: 2, wraith: 2, splitter: 2, beetle: 2, spitter: 1, sentinel: 2 } },
];

export const EVENTS = [
  { at: 20, type: 'ring', enemy: 'gloomling', count: 14 },
  { at: 45, type: 'stampede', enemy: 'moth', count: 18 },
  { at: 60, type: 'elite', enemy: 'gloomling' },
  { at: 75, type: 'ring', enemy: 'moth', count: 36 },
  { at: 90, type: 'elite', enemy: 'husk' },
  { at: 120, type: 'thief' },
  { at: 140, type: 'stampede', enemy: 'beetle', count: 0, alt: 'gloomling', altCount: 30 },
  { at: 165, type: 'spring' },
  { at: 180, type: 'elite', enemy: 'wraith' },
  { at: 200, type: 'omen' },
  { at: 240, type: 'ring', enemy: 'wraith', count: 48 },
  { at: 270, type: 'elite', enemy: 'splitter' },
  { at: 300, type: 'boss', enemy: 'matron' },
  { at: 330, type: 'meteors' },
  { at: 360, type: 'stampede', enemy: 'beetle', count: 26 },
  { at: 390, type: 'elite', enemy: 'beetle' },
  { at: 420, type: 'thief' },
  { at: 450, type: 'ring', enemy: 'husk', count: 40 },
  { at: 480, type: 'omen' },
  { at: 480, type: 'elite', enemy: 'spitter' },
  { at: 510, type: 'spring' },
  { at: 540, type: 'stampede', enemy: 'moth', count: 60 },
  { at: 570, type: 'elite', enemy: 'sentinel' },
  { at: 600, type: 'boss', enemy: 'colossus' },
  { at: 645, type: 'meteors' },
  { at: 660, type: 'ring', enemy: 'beetle', count: 56 },
  { at: 690, type: 'elite', enemy: 'husk' },
  { at: 720, type: 'stampede', enemy: 'wraith', count: 70 },
  { at: 735, type: 'elite', enemy: 'sentinel' },
  { at: 750, type: 'boss', enemy: 'herald' },
  { at: 780, type: 'ring', enemy: 'sentinel', count: 30 },
  { at: 790, type: 'spring' },
  { at: 810, type: 'elite', enemy: 'beetle' },
  { at: 840, type: 'stampede', enemy: 'husk', count: 60 },
  { at: 870, type: 'elite', enemy: 'sentinel' },
  { at: 900, type: 'boss', enemy: 'tyrant' },
];

// The Gloam grows tired of waiting: the Hollow arrives at this time if the run is still going.
export const HOLLOW_AT = 1080;
export const WIN_AT = 900;

// Hearth: permanent upgrades bought with cinders
export const META = {
  might: { name: 'Kindled Strength', desc: '+5% damage', max: 5, cost: 60, apply: (s, l) => (s.might += 0.05 * l) },
  vitality: { name: 'Hearthblood', desc: '+10 max health', max: 5, cost: 50, apply: (s, l) => (s.maxHp += 10 * l) },
  armor: { name: 'Ashen Skin', desc: '+1 armor', max: 3, cost: 120, apply: (s, l) => (s.armor += l) },
  regen: { name: 'Warm Hearth', desc: '+0.2 health/sec', max: 5, cost: 70, apply: (s, l) => (s.regen += 0.2 * l) },
  haste: { name: 'Clockwork Pulse', desc: '-3% cooldowns', max: 5, cost: 90, apply: (s, l) => (s.cooldown *= Math.pow(0.97, l)) },
  area: { name: 'Widening Glow', desc: '+5% area', max: 4, cost: 80, apply: (s, l) => (s.area += 0.05 * l) },
  swift: { name: 'Fleet Foot', desc: '+5% move speed', max: 3, cost: 70, apply: (s, l) => (s.moveSpeed *= 1 + 0.05 * l) },
  magnet: { name: 'Pull of the Flame', desc: '+20% pickup radius', max: 3, cost: 50, apply: (s, l) => (s.magnet *= 1 + 0.2 * l) },
  growth: { name: 'Old Lore', desc: '+5% experience', max: 5, cost: 80, apply: (s, l) => (s.growth += 0.05 * l) },
  greed: { name: 'Ember Hoard', desc: '+10% cinders', max: 5, cost: 60, apply: (s, l) => (s.greed += 0.1 * l) },
  luck: { name: 'Fortune', desc: '+5% luck', max: 4, cost: 90, apply: (s, l) => (s.luck += 0.05 * l) },
  flare: { name: 'Flarecraft', desc: '+12% flare charge rate', max: 4, cost: 100, apply: (s, l) => (s.flareGain += 0.12 * l) },
  amount: { name: 'Twin Flame', desc: '+1 projectile on every weapon', max: 1, cost: 4500, apply: (s, l) => (s.amount += l) },
  revival: { name: 'Second Wick', desc: 'Revive once at 50% health', max: 1, cost: 2000, apply: (s, l) => (s.revivals += l) },
  reroll: { name: 'Shuffle', desc: '+2 rerolls per run', max: 3, cost: 120, apply: (s, l) => (s.rerolls += 2 * l) },
  banish: { name: 'Exile', desc: '+1 banish per run', max: 3, cost: 150, apply: (s, l) => (s.banishes += l) },
  spark: { name: 'Second Spark', desc: 'Start each run with a random relic (per rank)', max: 2, cost: 700, apply: () => {} },
};

// Difficulty: harder runs are tougher but pay better; easier runs are gentler and pay less.
// hp/dmg/speed scale enemies, spawn scales the horde; xp and cinders scale what you earn.
export const DIFFICULTY = {
  easy: { name: 'Easy', hp: 0.8, dmg: 0.7, spawn: 0.85, speed: 0.95, xp: 0.8, cinders: 0.6, desc: 'Gentler foes and fewer of them. -20% XP, -40% cinders.' },
  normal: { name: 'Normal', hp: 1, dmg: 1, spawn: 1, speed: 1, xp: 1, cinders: 1, desc: 'The intended night.' },
  hard: { name: 'Hard', hp: 1.45, dmg: 1.4, spawn: 1.2, speed: 1.06, xp: 1.1, cinders: 1.6, desc: 'Tougher, denser, faster. +10% XP, +60% cinders.' },
  brutal: { name: 'Brutal', hp: 1.9, dmg: 1.75, spawn: 1.4, speed: 1.12, xp: 1.2, cinders: 2.4, desc: 'For the unburnable. +20% XP, +140% cinders.' },
};

// Seals: lasting marks of mastery earned per stage. Each pays cinders once; a stage's Dawn Seal also
// unlocks that stage's Keepsake (a small capped perk you can carry into any run).
export const SEALS = {
  dawn: { name: 'Dawn Seal', desc: 'Win the stage', cinders: 60, icon: 'seal_dawn' },
  swift: { name: 'Swift Seal', desc: 'Complete the objective by 12:00 in a won run', cinders: 80, icon: 'seal_swift' },
  ember: { name: 'Ember Seal', desc: 'Win at Heat 3 or higher', cinders: 120, icon: 'seal_ember' },
  iron: { name: 'Iron Seal', desc: 'Win on Hard or Brutal', cinders: 120, icon: 'seal_iron' },
  fellow: { name: 'Fellowship Seal', desc: 'Win with three different Bearers', cinders: 100, icon: 'seal_fellow' },
};
export const sealCount = (s) => Object.values(s.seals || {}).reduce((a, x) => a + Object.keys(x).length, 0);
export const hasSeal = (s, stage, id) => !!(s.seals && s.seals[stage] && s.seals[stage][id]);
export const dawnSeals = (s) => Object.keys(s.seals || {}).filter((k) => hasSeal(s, k, 'dawn')).length;
export const KEEPSAKES = {
  gloam: { name: 'Moss Charm', desc: '+0.3 health/sec', apply: (s) => { s.regen += 0.3; } },
  ashfields: { name: 'Forge Coal', desc: '+4% damage', apply: (s) => { s.might += 0.04; } },
  rimewood: { name: 'Rime Bead', desc: '+5% area', apply: (s) => { s.area += 0.05; } },
  marsh: { name: 'Bog Lantern', desc: '+15% pickup radius', apply: (s) => { s.magnet *= 1.15; } },
  reliquary: { name: 'Candle Stub', desc: '+1 reroll per run', apply: (s) => { s.rerolls += 1; } },
  wayfarers: { name: 'Pilgrim Coin', desc: '+4% move speed', apply: (s) => { s.moveSpeed *= 1.04; } },
  stormcoast: { name: 'Storm Glass', desc: '+4% projectile speed, +3% crit', apply: (s) => { s.projSpeed += 0.04; s.crit += 0.03; } },
  glassdunes: { name: 'Sun Shard', desc: '+4% luck', apply: (s) => { s.luck += 0.04; } },
};

// Highest Heat level a stage can reach (one level unlocked per win).
export const HEAT_MAX = 10;

// Unlocks cost cinders AND an accomplishment, so spending alone never skips the game itself.
const stageWins = (s) => Object.entries(s.records || {}).filter(([k, v]) => k.startsWith('stage:') && v.wins > 0).length;
export const objProg = (s, stage) => (s.objBest && s.objBest[stage]) || 0;
const stageWon = (s, stage) => !!(s.records && s.records['stage:' + stage] && s.records['stage:' + stage].wins > 0);
export const objDone = (s, stage) => !!(s.objDone && s.objDone[stage]) || stageWon(s, stage);
export const UNLOCK_REQS = {
  chars: {
    oracle: { text: 'Survive 3:00 in a run', check: (s) => s.best.time >= 180 },
    tinker: { text: 'Slay 2,000 foes in total', check: (s) => s.totals.kills >= 2000 },
    reaver: { text: 'Reach level 20 in a run', check: (s) => s.best.level >= 20 },
    dancer: { text: 'Survive 8:00 in a run', check: (s) => s.best.time >= 480 },
    bellwright: { text: 'Slay the Brood Matron', check: (s) => !!s.feats.matron },
    hunter: { text: 'Slay 15,000 foes in total', check: (s) => s.totals.kills >= 15000 },
    hearthkeeper: { text: 'Win a run', check: (s) => s.totals.wins >= 1 },
    wayfarer: { text: 'Earn 3 Dawn Seals', check: (s) => dawnSeals(s) >= 3 },
    pactbound: { text: 'Swear three Dark Pacts in one run', check: (s) => !!s.feats.pacts3 },
  },
  // Stages are never bought: they open as you complete objectives. Early ones need only a taste, late ones need a win.
  stages: {
    ashfields: { text: 'Kindle a waystone on the Gloam', check: (s) => objProg(s, 'gloam') >= 1 || objDone(s, 'gloam') },
    rimewood: { text: 'Complete the Gloam objective', check: (s) => objDone(s, 'gloam') },
    marsh: { text: 'Complete the Ashfields objective', check: (s) => objDone(s, 'ashfields') },
    reliquary: { text: 'Win the Gloam and complete the Rimewood objective', check: (s) => hasSeal(s, 'gloam', 'dawn') && objDone(s, 'rimewood') },
    glassdunes: { text: 'Complete the Marsh and Reliquary objectives and win two stages', check: (s) => objDone(s, 'marsh') && objDone(s, 'reliquary') && stageWins(s) >= 2 },
    wayfarers: { text: 'Earn Dawn Seals on 3 stages', check: (s) => dawnSeals(s) >= 3 },
    stormcoast: { text: 'Earn the Glass Dunes Dawn Seal', check: (s) => hasSeal(s, 'glassdunes', 'dawn') },
  },
  // Weapons and relics held back from the level-up draft until earned (Bearer starting weapons are unaffected).
  items: {
    wispSwarm: { text: 'Slay 1,000 foes in total', check: (s) => s.totals.kills >= 1000 },
    bloomMines: { text: 'Survive 6:00 in a run', check: (s) => s.best.time >= 360 },
    starfall: { text: 'Slay the Brood Matron', check: (s) => !!s.feats.matron },
    sanctum: { text: 'Complete the Reliquary objective', check: (s) => objDone(s, 'reliquary') },
    thorns: { text: 'Slay 3,000 foes in total', check: (s) => s.totals.kills >= 3000 },
    reservoir: { text: 'Reach level 25 in a run', check: (s) => s.best.level >= 25 },
    multicast: { text: 'Complete the Gloam objective', check: (s) => objDone(s, 'gloam') },
  },
};
export const itemOpen = (s, id) => !!(s.cheatAll || !UNLOCK_REQS.items[id] || (s.items && s.items[id]));
export const reqOf = (kind, id) => UNLOCK_REQS[kind][id] || null;
export const reqMet = (kind, id, s) => { const r = reqOf(kind, id); return !r || r.check(s); };

// First time you outlast each mark on a stage you earn a one-off bonus (scaled by the stage's cinder multiplier).
export const MILESTONES = [{ t: 180, reward: 40 }, { t: 360, reward: 90 }, { t: 600, reward: 180 }, { t: 900, reward: 350 }];

// Eternal Embers: the endless sink. Cheap to start, ever more costly, small capped bonuses.
export const ETERNAL = {
  flame: { name: 'Eternal Flame', desc: '+0.8% damage per rank', max: 40, base: 500, grow: 1.15, apply: (s, l) => (s.might += 0.008 * l) },
  vigor: { name: 'Eternal Vigor', desc: '+1% max health per rank', max: 40, base: 450, grow: 1.15, apply: (s, l) => (s.maxHp *= 1 + 0.01 * l) },
  hoard: { name: 'Eternal Hoard', desc: '+1% cinders per rank', max: 40, base: 600, grow: 1.16, apply: (s, l) => (s.greed += 0.01 * l) },
  lore: { name: 'Eternal Lore', desc: '+0.8% experience per rank', max: 40, base: 550, grow: 1.15, apply: (s, l) => (s.growth += 0.008 * l) },
};
export const eternalCost = (id, l) => Math.round(ETERNAL[id].base * ETERNAL[id].grow ** l);

export function xpForLevel(level) {
  // XP to go from `level` to `level+1`
  // quick early levels (first upgrades come fast), then a quadratic climb so builds keep forming choices
  const base = 4 + level * 4;
  if (level < 12) return base;
  const k = level - 12;
  return Math.floor(base * (1 + 0.012 * k * k * TUNE.xpCurve));
}

// 0 until minute 4, then eases up to 1 at minute 15: the shape of the mid/late-game squeeze
export const midRamp = (t) => Math.pow(Math.max(0, Math.min(1.6, (t - 240) / 660)), 1.5);

export function enemyHpScale(t) {
  const m = t / 60;
  let s = 1 + 0.2 * m + 0.032 * TUNE.hpQuad * m * m;
  if (m > 15) s *= Math.pow(1 + 0.17 * TUNE.hpLate, m - 15);
  s *= 1 + TUNE.hpMid * midRamp(t);
  return s;
}

export function describeLevel(delta) {
  const parts = [];
  for (const k in delta) {
    const v = delta[k];
    switch (k) {
      case 'amount': parts.push(`+${v} projectile${v > 1 ? 's' : ''}`); break;
      case 'dmg': parts.push(`+${v} damage`); break;
      case 'pierce': parts.push(`+${v} pierce`); break;
      case 'chains': parts.push(`+${v} chain jump${v > 1 ? 's' : ''}`); break;
      case 'area': parts.push(`+${Math.round(v * 100)}% area`); break;
      case 'speed': parts.push(`+${Math.round(v * 100)}% speed`); break;
      case 'duration': parts.push(`+${v}s duration`); break;
      case 'cdMul': parts.push(`-${Math.round((1 - v) * 100)}% cooldown`); break;
      case 'freeze': parts.push(`+${Math.round(v * 100)}% freeze chance`); break;
    }
  }
  return parts.join(', ');
}

export function weaponStatsAt(id, level) {
  const w = WEAPONS[id];
  const s = { ...w.base };
  for (let i = 0; i < level - 1 && i < w.levels.length; i++) {
    const d = w.levels[i];
    for (const k in d) {
      if (k === 'cdMul') s.cd *= d[k];
      else if (k === 'duration') s.duration = (s.duration || 0) + d[k];
      else s[k] = (s[k] || 0) + d[k];
    }
  }
  return s;
}

export function fusionFor(a, b) {
  for (const id in FUSIONS) {
    const p = FUSIONS[id].parents;
    if ((p[0] === a && p[1] === b) || (p[0] === b && p[1] === a)) return id;
  }
  return null;
}
// every fusion a weapon can join (a weapon may have more than one recipe)
export function fusionPartnersOf(id) {
  const out = [];
  for (const fid in FUSIONS) {
    const p = FUSIONS[fid].parents;
    if (p[0] === id) out.push({ fusion: fid, partner: p[1] });
    else if (p[1] === id) out.push({ fusion: fid, partner: p[0] });
  }
  return out;
}
export function fusionPartnerOf(id) {
  for (const fid in FUSIONS) {
    const p = FUSIONS[fid].parents;
    if (p[0] === id) return { fusion: fid, partner: p[1] };
    if (p[1] === id) return { fusion: fid, partner: p[0] };
  }
  return null;
}

// Feats: one-time achievements that pay cinders. check(g) runs live during a run.
export const FEATS = {
  firstBlood: { name: 'First Embers', desc: 'Slay 500 foes in one run', reward: 40, check: (g) => g.kills >= 500 },
  massacre: { name: 'Gloamcleaver', desc: 'Slay 5,000 foes in one run', reward: 150, check: (g) => g.kills >= 5000 },
  annihilation: { name: 'Unmaker', desc: 'Slay 25,000 foes in one run', reward: 400, check: (g) => g.kills >= 25000 },
  survive5: { name: 'Still Burning', desc: 'Survive 5 minutes', reward: 50, check: (g) => g.time >= 300 },
  survive10: { name: 'Long Night', desc: 'Survive 10 minutes', reward: 150, check: (g) => g.time >= 600 },
  kindle2: { name: 'Wildfire', desc: 'Reach Kindle x2', reward: 80, check: (g) => g.kindleTier >= 5 },
  level50: { name: 'Ascendant', desc: 'Reach level 50', reward: 120, check: (g) => g.level >= 50 },
  fusion: { name: 'Alchemist', desc: 'Forge an Ascended weapon', reward: 150, check: (g) => g.weapons.some((w) => w.fused) },
  twoFusions: { name: 'Twin Suns', desc: 'Hold two Ascended weapons at once', reward: 300, check: (g) => g.weapons.filter((w) => w.fused).length >= 2 },
  pacts3: { name: 'Blood Debtor', desc: 'Swear three Dark Pacts in one run', reward: 200, check: (g) => g.pacts.length >= 3 },
  matron: { name: 'Broodbreaker', desc: 'Slay the Brood Matron', reward: 120, check: (g) => g.bossKills.matron },
  herald: { name: 'Silence the Herald', desc: 'Slay the Gloam Herald', reward: 300, check: (g) => g.bossKills.herald },
  colossus: { name: 'Quench the Forge', desc: 'Slay the Cinder Colossus', reward: 250, check: (g) => g.bossKills.colossus },
  tyrant: { name: 'Dawnbringer', desc: 'Slay the Eclipse Tyrant', reward: 600, check: (g) => g.bossKills.tyrant },
  overcharge25: { name: 'Beyond the Limit', desc: 'Stack 25 Overcharges', reward: 300, check: (g) => (g.overcharge || 0) >= 25 },
  untouched: { name: 'Ghost of the Gloam', desc: 'Reach 3:00 without taking damage', reward: 150, check: (g) => g.time >= 180 && !g.dmgLog },
};

// Stages: same Director timeline, different ground, enemy mix and risk/reward.
export const STAGES = {
  gloam: {
    name: 'The Gloam', desc: 'Moss-choked ruins at the edge of the dark. Kindle three waystones, then break the Eclipse. Where every Bearer begins.',
    objective: { type: 'kindle', n: 3, at: [150, 390, 630], chan: 5, title: 'KINDLE THE WAYSTONES' },
    hpMul: 1, greedMul: 1, speedMul: 1, bias: {},
    ground: { base: HEX.G_NIGHT, blobs: ['rgba(30,44,52,0.5)', 'rgba(26,30,46,0.6)', 'rgba(36,38,40,0.35)', 'rgba(20,40,38,0.45)'], stone: 'rgba(60,62,80,0.35)' },
    tint: 0xb8b8d0, decorTint: 0xffffff, color: HEX.R_BLUE,
    decor: { grass: 25, rock1: 17, rock0: 13, flower: 13, shroom: 12, bones: 12, pillar: 8 }, solids: { rock1: 15, pillar: 14 },
  },
  ashfields: {
    name: 'The Ashfields', desc: 'Scorched plains where husks and ram beetles stampede. Quench four Cinder Forges that keep breeding imps. Pays x1.5 cinders.',
    objective: { type: 'nests', n: 4, at: [180, 300, 420, 540], title: 'QUENCH THE CINDER FORGES' },
    hpMul: 0.95, greedMul: 1.5, speedMul: 1, lateHp: 0, bias: { husk: 0.8, beetle: 0.8, spitter: 0.3, imp: 0.3 },
    ground: { base: HEX.G_ASH, blobs: ['rgba(70,36,20,0.45)', 'rgba(40,24,20,0.6)', 'rgba(90,50,20,0.25)', 'rgba(30,20,18,0.5)'], stone: 'rgba(90,64,50,0.35)' },
    tint: 0xd8b8a0, decorTint: 0xffb890, color: HEX.EMBER,
    decor: { stump: 20, vent: 14, basalt: 22, rock1: 16, bones: 16, pillar: 6 }, own: ['stump', 'vent', 'basalt'], solids: { basalt: 14, rock1: 15, pillar: 14, stump: 9 }, hazards: { vent: { r: 32, dmg: 9 } },
  },
  rimewood: {
    name: 'The Rimewood', desc: 'A frozen forest where wraiths drift between the trees. Carry the Heartflame from the Hearthstone to four frozen braziers. Pays x2 cinders.',
    objective: { type: 'carry', n: 4, at: [120, 330, 540, 750], chan: 2, gutter: 75, title: 'CARRY THE HEARTFLAME' },
    hpMul: 1.12, greedMul: 2, speedMul: 1.03, lateHp: 0.015, bias: { wraith: 1.2, moth: 0.8, sentinel: 0.5, frostwisp: 1.2 },
    ground: { base: HEX.G_NIGHT, blobs: ['rgba(60,90,120,0.4)', 'rgba(30,50,70,0.55)', 'rgba(120,150,180,0.18)', 'rgba(20,40,60,0.5)'], stone: 'rgba(110,130,160,0.35)' },
    tint: 0xc0d8ee, decorTint: 0xa8d8ff, color: HEX.FROST_L,
    decor: { pine: 18, icecluster: 18, snowrock: 22, rock1: 14, grass: 14, pillar: 6 }, own: ['pine', 'icecluster', 'snowrock'], solids: { pine: 9, icecluster: 12, snowrock: 13, rock1: 15, pillar: 14 },
  },
  marsh: {
    name: 'The Drowned Marsh', desc: 'A black bog where lurkers sink and surface at your heels. Drain six rot pools that grow while you ignore them. Pays x2.5 cinders.',
    objective: { type: 'purge', n: 6, at: 120, chan: 8, title: 'DRAIN THE MIRE' },
    hpMul: 1.2, greedMul: 2.5, speedMul: 1.03, lateHp: 0.02, bias: { lurker: 1.3, splitter: 0.8, spitter: 0.5, moth: 0.6 },
    ground: { base: HEX.G_MARSH, blobs: ['rgba(30,60,44,0.55)', 'rgba(20,34,30,0.6)', 'rgba(60,90,60,0.22)', 'rgba(10,30,30,0.55)'], stone: 'rgba(60,80,64,0.3)' },
    tint: 0xa8c8b0, decorTint: 0xb0e0c0, color: HEX.SPIRIT,
    decor: { reeds: 24, lilypad: 18, sunklantern: 8, rock1: 14, bones: 14, grass: 14, pillar: 4 }, own: ['reeds', 'lilypad', 'sunklantern'], solids: { rock1: 15, pillar: 14 }, slows: { lilypad: [32, 0.65], reeds: [22, 0.8] },
  },
  reliquary: {
    name: 'The Shattered Reliquary', desc: 'A drowned cathedral of tombs and guttering candles. Walk the Last Acolyte through three chapels; it only moves with you. Pays x3 cinders.',
    objective: { type: 'escort', n: 3, at: [90, 360, 630], title: 'THE CANDLE PROCESSION' },
    hpMul: 1.05, greedMul: 3, speedMul: 1.02, lateHp: 0.015, bias: { acolyte: 0.8, wraith: 0.8, spitter: 0.4, sentinel: 0.5, moth: 0.5 },
    ground: { base: HEX.G_RELIQ, blobs: ['rgba(70,50,90,0.4)', 'rgba(30,22,44,0.6)', 'rgba(110,80,60,0.18)', 'rgba(20,14,32,0.55)'], stone: 'rgba(120,100,150,0.32)' },
    tint: 0xc8b8d8, decorTint: 0xb8a8c8, color: HEX.VOID,
    decor: { tomb: 16, candelabra: 10, banner: 8, cobble: 22, pillar: 10, bones: 12, rock0: 6 }, own: ['tomb', 'candelabra', 'banner', 'cobble'],
    solids: { tomb: 20, candelabra: 7, pillar: 14, banner: 6 },
  },
  glassdunes: {
    name: 'The Glass Dunes', desc: 'Sun-fused wastes where scarabs scatter like sparks. Slay golden Sun-Bearers and gather seven sun-shards. Pays x3.5 cinders.',
    objective: { type: 'marked', n: 7, first: 90, every: 60, title: 'SHARDS OF THE SUN' },
    hpMul: 1.15, greedMul: 3.5, speedMul: 1.03, lateHp: 0.025, bias: { scarab: 1, beetle: 0.8, imp: 0.7, spitter: 0.4, husk: 0.6 },
    ground: { base: HEX.G_DUNES, blobs: ['rgba(120,86,50,0.4)', 'rgba(60,40,28,0.55)', 'rgba(170,130,70,0.2)', 'rgba(40,28,22,0.5)'], stone: 'rgba(150,120,80,0.3)' },
    tint: 0xe0c8a8, decorTint: 0xd8c0a0, color: HEX.EMBER_L,
    decor: { glasscluster: 14, bonespire: 10, drift: 22, rock1: 10, bones: 12, basalt: 4 }, own: ['glasscluster', 'bonespire', 'drift'],
    solids: { glasscluster: 15, bonespire: 9, rock1: 15, basalt: 14 }, slows: { drift: [36, 0.7] },
  },
  wayfarers: {
    name: "The Wayfarer's March", desc: 'A road with no end where the land itself changes: walk toward frost, ash, dune or marsh. Light four far waymarks, then break the Eclipse. Pays x3 cinders.',
    objective: { type: 'march', n: 4, dirs: [-Math.PI / 2, 0, Math.PI / 2, Math.PI], dist: 2300, at: [110, 320, 530, 740], chan: 6, title: 'LIGHT THE WAYMARKS' },
    hpMul: 1.1, greedMul: 3, speedMul: 1.02, lateHp: 0.02, bias: { moth: 0.4 },
    ground: { base: HEX.G_ROAD, blobs: ['rgba(60,70,60,0.4)', 'rgba(34,38,44,0.6)', 'rgba(90,90,70,0.18)', 'rgba(24,30,32,0.5)'], stone: 'rgba(100,100,100,0.3)' },
    tint: 0xb8c8b0, decorTint: 0xd0d8c8, color: HEX.EMBER_H, homeName: 'THE OLD ROAD',
    decor: { grass: 26, flower: 14, rock0: 12, shroom: 8, pillar: 5, signpost: 4, milestone: 4 }, own: ['signpost', 'milestone'], solids: { pillar: 14, rock1: 15 },
    biomes: [
      { id: 'frost', name: 'THE RIMEBOUND REACH', ang: -Math.PI / 2, tint: 0xa8d0f0, decorTint: 0xa8d8ff, decor: { pine: 18, icecluster: 18, snowrock: 22, grass: 6 }, own: ['pine', 'icecluster', 'snowrock'], solids: { pine: 9, icecluster: 12, snowrock: 13 }, bias: { wraith: 1.1, frostwisp: 1.2 } },
      { id: 'ash', name: 'THE ASHEN REACH', ang: 0, tint: 0xf09a78, decorTint: 0xffb890, decor: { stump: 14, vent: 12, basalt: 20, bones: 8 }, own: ['stump', 'vent', 'basalt'], solids: { basalt: 14, stump: 9 }, hazards: { vent: { r: 32, dmg: 9 } }, bias: { husk: 1, beetle: 1, imp: 1 } },
      { id: 'dunes', name: 'THE GLASS REACH', ang: Math.PI / 2, tint: 0xf0d098, decorTint: 0xd8c0a0, decor: { glasscluster: 14, bonespire: 10, drift: 22, bones: 6 }, own: ['glasscluster', 'bonespire', 'drift'], solids: { glasscluster: 15, bonespire: 9 }, slows: { drift: [36, 0.7] }, bias: { scarab: 1, beetle: 0.6 } },
      { id: 'marsh', name: 'THE DROWNED REACH', ang: Math.PI, tint: 0x88c8a0, decorTint: 0xb0e0c0, decor: { reeds: 24, lilypad: 18, sunklantern: 8, grass: 6 }, own: ['reeds', 'lilypad', 'sunklantern'], solids: {}, slows: { lilypad: [32, 0.65], reeds: [26, 0.8] }, bias: { lurker: 1.2, splitter: 0.7 } },
    ],
  },
  stormcoast: {
    name: 'The Stormbreak Coast', desc: 'A wrecked shore under a restless sky. Hold the lighthouse through three sieges while gales shove everything about and lightrods strike. Pays x4 cinders.',
    objective: { type: 'defend', n: 3, at: [100, 330, 560], dur: 45, hp: 100, title: 'HOLD THE LIGHTHOUSE' },
    hpMul: 1.2, greedMul: 4, speedMul: 1.03, lateHp: 0.025, bias: { stormkite: 1.2, moth: 0.6, spitter: 0.5, wraith: 0.5, sentinel: 0.5 },
    ground: { base: HEX.G_NIGHT, blobs: ['rgba(30,70,90,0.45)', 'rgba(16,34,46,0.6)', 'rgba(80,110,130,0.2)', 'rgba(12,30,40,0.55)'], stone: 'rgba(90,120,140,0.3)' },
    tint: 0xa8c8e0, decorTint: 0xb0c8d8, color: HEX.FROST,
    decor: { wreck: 10, tidepool: 14, kelp: 16, lightrod: 8, rock1: 12, bones: 10, grass: 8, milestone: 3 }, own: ['wreck', 'tidepool', 'kelp', 'lightrod'],
    solids: { wreck: 24, rock1: 15 }, slows: { tidepool: [30, 0.7], kelp: [24, 0.78] }, hazards: { lightrod: { r: 34, dmg: 11, color: PAL.FROST, fx: [PAL.FROST, PAL.WHITE] } },
    wind: { every: 26, dur: 6, push: 85 },
  },
};

// Bestiary lore (original). Keys match ENEMIES.
export const BESTIARY = {
  gloomling: { name: 'Gloomling', lore: 'Oily scraps of the dark given hunger. Alone they are nothing; the Gloam never sends them alone.' },
  moth: { name: 'Dusk Moth', lore: 'Drawn to any light, the Ember most of all. Fast, frail, and always fluttering just out of reach.' },
  husk: { name: 'Husk', lore: 'Stone shells around a smouldering cinder heart. Slow to fall and slower to stop.' },
  wraith: { name: 'Wraith', lore: 'The last breath of those the dark swallowed, drifting back toward warmth.' },
  splitter: { name: 'Bloater', lore: 'A swollen brood-sac. Burst it and the brood spills out hungry.' },
  broodling: { name: 'Broodling', lore: 'Newborn and already starving.' },
  beetle: { name: 'Ram Beetle', lore: 'Lowers its horn, scrapes the ground, then charges in a straight line. Step aside.' },
  spitter: { name: 'Spitter', lore: 'Keeps its distance and lobs venom. Only bothers when it can see you.' },
  sentinel: { name: 'Sentinel', lore: 'A spined eye that watches the late hours of the night. Tough enough to outlast lesser builds.' },
  imp: { name: 'Cinder Imp', lore: 'Ashfields pests that burst into embers when slain. Kill them at range.' },
  frostwisp: { name: 'Frost Wisp', lore: 'Rimewood spirits whose touch steals the warmth from your legs.' },
  lurker: { name: 'Mire Lurker', lore: 'Sinks beneath the black water and rises at your heels. Strike when it surfaces.' },
  matron: { name: 'The Brood Matron', lore: 'Mother of the swarm. Every few heartbeats she births another wave.' },
  colossus: { name: 'The Cinder Colossus', lore: 'A furnace that learned to walk. Watch for the red ring before it slams.' },
  herald: { name: 'The Gloam Herald', lore: 'It does not walk; it arrives. Shrouded, it shrugs off blows; strike in the moments after it erupts.' },
  scarab: { name: 'Glass Scarab', lore: 'Dune beetles whose shells caught the last sunlight and kept it. Fast, brittle, and everywhere.' },
  acolyte: { name: 'Candle Acolyte', lore: 'It still keeps vigil in the reliquary. Its candle never burns down; it throws the light at anything warm.' },
  stormkite: { name: 'Stormkite', lore: 'A gull-sized lightning that learned to hunt. It rides the gale in sudden swoops and sings before it strikes.' },
  forge: { name: 'Cinder Forge', lore: 'A furnace the Gloam keeps stoked. It breeds imps for as long as anything warm walks near. Quench it.' },
  sunbearer: { name: 'Sun-Bearer', lore: 'A golden scarab that carries a sliver of the dead sun on its back and runs from the light it once belonged to.' },
  thief: { name: 'Ember Thief', lore: 'A glittering scavenger that steals warmth and runs. Catch it before the dark takes it back: it carries a chest.' },
  hollow: { name: 'The Hollow', lore: 'The Gloam\'s patience, given a shape. It cannot be harmed and it never tires. When it comes, the night is over: run, or be unmade.' },
  tyrant: { name: 'The Eclipse Tyrant', lore: 'The black sun that ate the day. Break its crown and dawn bleeds through.' },
};

// Daily Ember: a deterministic setup derived from the calendar date (same for everyone that day)
export function dailyKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function dailyConfig(key = dailyKey()) {
  let h = 2166136261;
  for (const ch of key) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  const r = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; };
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  const charId = pick(Object.keys(CHARACTERS));
  const stageId = pick(Object.keys(STAGES));
  const weapon = pick(Object.keys(WEAPONS).filter((w) => w !== CHARACTERS[charId].weapon));
  const pactIds = Object.keys(PACTS);
  const pacts = [pick(pactIds)];
  if (r() < 0.5) { const p2 = pick(pactIds.filter((p) => p !== pacts[0])); pacts.push(p2); }
  return { key, charId, stageId, weapon, pacts };
}

// Opens everything whose requirement is now met; returns what newly opened (for banners).
export function applyUnlocks(s) {
  const out = [];
  s.items = s.items || {};
  for (const id in UNLOCK_REQS.stages) {
    if (!s.stages[id] && UNLOCK_REQS.stages[id].check(s)) { s.stages[id] = true; out.push({ kind: 'Stage', name: STAGES[id].name }); }
  }
  for (const id in UNLOCK_REQS.items) {
    if (!s.items[id] && UNLOCK_REQS.items[id].check(s)) {
      s.items[id] = true;
      out.push({ kind: WEAPONS[id] ? 'Weapon' : 'Relic', name: (WEAPONS[id] || PASSIVES[id]).name });
    }
  }
  return out;
}
