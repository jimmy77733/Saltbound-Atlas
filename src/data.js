// The content of Saltbound Atlas: every card, creature, relic and strange
// shore the tide-cartographer can meet. Cards are plain data; combat.js reads
// their effect fields, so a new card is one line here and no new code.
//
// Effect fields a card may carry:
//   dmg, hits      damage per hit and how many hits (targeted unless all:true)
//   block          block gained        draw     cards drawn
//   energy         energy gained       heal     HP restored
//   brine          brine (poison)      exposed  exposed (takes +50% damage)
//   shaken         shaken (deals 25% less)   might  strength, this combat
//   guard          dexterity, this combat    thorns damage back when hit
//   gold           gold found          exhaust  leaves the deck this combat
//   retain         stays in hand at end of turn
//   power          a lasting rule, named by `rule`
// Upgrading a card adds its `up` fields on top of the base numbers.

export const CARD_TYPES = {
  attack: { label: 'Attack', hue: '#e4572e', deep: '#7c2410' },
  skill: { label: 'Skill', hue: '#2a9d8f', deep: '#0f4c46' },
  power: { label: 'Power', hue: '#9b5de5', deep: '#43236e' },
};

export const RARITIES = {
  starter: { label: 'Chart', frame: '#8d99ae' },
  common: { label: 'Common', frame: '#cfd8dc' },
  uncommon: { label: 'Uncommon', frame: '#4cc9f0' },
  rare: { label: 'Rare', frame: '#ffd166' },
};

function card(id, name, cost, type, rarity, glyph, text, fx, up) {
  return { id, name, cost, type, rarity, glyph, text, fx, up: up || {} };
}

export const CARDS = [
  // --- the starting chart-deck ---
  card('harpoon', 'Harpoon Cast', 1, 'attack', 'starter', '⚓', 'Deal 7 damage.', { dmg: 7 }, { dmg: 3 }),
  card('brace', 'Brace the Hull', 1, 'skill', 'starter', '🛡', 'Gain 6 Block.', { block: 6 }, { block: 3 }),
  card('sounding', 'Take Soundings', 0, 'skill', 'starter', '🧭', 'Draw 1 card.', { draw: 1 }, { draw: 1 }),
  card('lantern', 'Trim the Lantern', 1, 'skill', 'starter', '🏮', 'Gain 1 Energy. Exhaust.', { energy: 1, exhaust: true }, { draw: 1 }),

  // --- common attacks ---
  card('grapple', 'Grappling Hook', 1, 'attack', 'common', '🪝', 'Deal 5 damage. Apply 1 Exposed.', { dmg: 5, exposed: 1 }, { dmg: 3, exposed: 1 }),
  card('saltshot', 'Salt Shot', 1, 'attack', 'common', '🧂', 'Deal 4 damage twice.', { dmg: 4, hits: 2 }, { dmg: 2 }),
  card('broadside', 'Broadside', 2, 'attack', 'common', '💥', 'Deal 13 damage.', { dmg: 13 }, { dmg: 5 }),
  card('reefcut', 'Reef Cutter', 1, 'attack', 'common', '🪸', 'Deal 6 damage. Gain 4 Block.', { dmg: 6, block: 4 }, { dmg: 3, block: 2 }),
  card('undertow', 'Undertow', 1, 'attack', 'common', '🌊', 'Deal 5 damage to ALL enemies.', { dmg: 5, all: true }, { dmg: 3 }),
  card('brineblade', 'Brine Blade', 1, 'attack', 'common', '🗡', 'Deal 5 damage. Apply 3 Brine.', { dmg: 5, brine: 3 }, { brine: 3 }),
  card('oarswing', 'Oar Swing', 0, 'attack', 'common', '🚣', 'Deal 4 damage.', { dmg: 4 }, { dmg: 3 }),
  card('keelhaul', 'Keelhauling', 2, 'attack', 'common', '⛓', 'Deal 9 damage. Apply 2 Shaken.', { dmg: 9, shaken: 2 }, { dmg: 4 }),

  // --- common skills ---
  card('canvas', 'Canvas Screen', 1, 'skill', 'common', '⛵', 'Gain 8 Block.', { block: 8 }, { block: 4 }),
  card('tailwind', 'Tailwind', 1, 'skill', 'common', '🍃', 'Draw 2 cards.', { draw: 2 }, { draw: 1 }),
  card('rations', 'Salt Rations', 1, 'skill', 'common', '🍞', 'Heal 5 HP. Exhaust.', { heal: 5, exhaust: true }, { heal: 4 }),
  card('foghorn', 'Foghorn Blast', 1, 'skill', 'common', '📯', 'Apply 2 Shaken to ALL enemies.', { shaken: 2, all: true }, { shaken: 1 }),
  card('chartcourse', 'Chart a Course', 1, 'skill', 'common', '🗺', 'Draw 1 card. Gain 5 Block.', { draw: 1, block: 5 }, { block: 3 }),
  card('bailout', 'Bail Out', 0, 'skill', 'common', '🪣', 'Gain 4 Block.', { block: 4 }, { block: 3 }),
  card('gullfeint', 'Gull Feint', 1, 'skill', 'common', '🕊', 'Gain 6 Block. Apply 1 Exposed.', { block: 6, exposed: 1 }, { block: 3, exposed: 1 }),

  // --- uncommon ---
  card('stormsail', 'Storm Sail', 2, 'attack', 'uncommon', '⛈', 'Deal 8 damage to ALL. Draw 1.', { dmg: 8, all: true, draw: 1 }, { dmg: 4 }),
  card('triplecast', 'Triple Cast', 2, 'attack', 'uncommon', '🎣', 'Deal 5 damage 3 times.', { dmg: 5, hits: 3 }, { dmg: 2 }),
  card('depthcharge', 'Depth Charge', 2, 'attack', 'uncommon', '🧨', 'Deal 16 damage. Apply 2 Exposed.', { dmg: 16, exposed: 2 }, { dmg: 6 }),
  card('riptide', 'Riptide', 1, 'attack', 'uncommon', '🌀', 'Deal 7 damage. Draw 1 card.', { dmg: 7, draw: 1 }, { dmg: 4 }),
  card('coralplate', 'Coral Plate', 2, 'skill', 'uncommon', '🐚', 'Gain 14 Block.', { block: 14 }, { block: 6 }),
  card('secondwind', 'Second Wind', 1, 'skill', 'uncommon', '💨', 'Gain 2 Energy. Exhaust.', { energy: 2, exhaust: true }, { draw: 1 }),
  card('tidepool', 'Tide Pool', 1, 'skill', 'uncommon', '🦀', 'Apply 6 Brine. Draw 1.', { brine: 6, draw: 1 }, { brine: 4 }),
  card('rigging', 'Sure Rigging', 1, 'power', 'uncommon', '🧗', 'Gain 1 Guard (Block cards +1).', { guard: 1, power: true }, { guard: 1 }),
  card('powderkeg', 'Powder Stores', 1, 'power', 'uncommon', '🛢', 'Gain 2 Might (attacks +2).', { might: 2, power: true }, { might: 1 }),
  card('barnacles', 'Barnacle Coat', 1, 'power', 'uncommon', '🦪', 'Gain 3 Thorns.', { thorns: 3, power: true }, { thorns: 2 }),
  card('watchrotation', 'Watch Rotation', 1, 'skill', 'uncommon', '🔭', 'Draw 2. Gain 1 Energy. Exhaust.', { draw: 2, energy: 1, exhaust: true }, { draw: 1 }),
  card('anchorhold', 'Anchor Hold', 1, 'skill', 'uncommon', '⚖', 'Gain 9 Block. Retain.', { block: 9, retain: true }, { block: 5 }),
  card('sirenverse', 'Siren Verse', 2, 'skill', 'uncommon', '🎵', 'Apply 3 Exposed and 2 Shaken to ALL.', { exposed: 3, shaken: 2, all: true }, { exposed: 1, shaken: 1 }),

  // --- rare ---
  card('maelstrom', 'Maelstrom', 3, 'attack', 'rare', '🌪', 'Deal 12 damage to ALL twice.', { dmg: 12, hits: 2, all: true }, { dmg: 5 }),
  card('leviathan', 'Leviathan Call', 3, 'attack', 'rare', '🐋', 'Deal 28 damage.', { dmg: 28 }, { dmg: 10 }),
  card('goldencompass', 'Golden Compass', 0, 'skill', 'rare', '✨', 'Draw 3 cards. Exhaust.', { draw: 3, exhaust: true }, { draw: 1 }),
  card('unsinkable', 'Unsinkable', 2, 'power', 'rare', '🚢', 'At turn start, gain 6 Block.', { power: true, rule: 'unsinkable' }, { ruleAmount: 3 }),
  card('stormheart', 'Stormheart', 2, 'power', 'rare', '⚡', 'At turn start, gain 1 Energy.', { power: true, rule: 'stormheart' }, { cost: -1 }),
  card('brinebloom', 'Brine Bloom', 1, 'power', 'rare', '🌺', 'Brine on enemies ticks twice.', { power: true, rule: 'brinebloom' }, { cost: -1 }),
  card('lastlight', 'Last Light', 2, 'skill', 'rare', '🌅', 'Heal 12 HP. Draw 2. Exhaust.', { heal: 12, draw: 2, exhaust: true }, { heal: 6 }),
  card('treasurechart', 'Treasure Chart', 1, 'skill', 'rare', '💎', 'Gain 35 gold. Draw 1. Exhaust.', { gold: 35, draw: 1, exhaust: true }, { gold: 25 }),
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

export function startingDeck() {
  return [
    'harpoon', 'harpoon', 'harpoon', 'harpoon',
    'brace', 'brace', 'brace', 'brace',
    'sounding', 'lantern',
  ].map((id) => ({ id, upgraded: false }));
}

export function rewardPool(rarity) {
  return CARDS.filter((c) => c.rarity === rarity);
}

// Creatures of the flooded atlas. `moves` is the intent cycle the player
// reads before it lands: atk = damage, blk = block, buf = might, deb =
// shaken on the player, brine = brine on the player, heal = mend itself.
export const ENEMIES = {
  reefcrab: {
    name: 'Reef Crab', glyph: '🦀', hp: [24, 30], scale: 1.0, tint: '#e76f51',
    moves: [{ atk: 6 }, { blk: 8 }, { atk: 9 }],
  },
  fogwraith: {
    name: 'Fog Wraith', glyph: '👻', hp: [20, 26], scale: 1.05, tint: '#a8dadc',
    moves: [{ deb: 1 }, { atk: 7 }, { atk: 5, hits: 2 }],
  },
  bilgerat: {
    name: 'Bilge Rat', glyph: '🐀', hp: [16, 21], scale: 0.85, tint: '#bc6c25',
    moves: [{ atk: 5 }, { atk: 4, hits: 2 }, { buf: 2 }],
  },
  lanternfish: {
    name: 'Lanternfish', glyph: '🐠', hp: [28, 36], scale: 1.0, tint: '#ffb703',
    moves: [{ atk: 8 }, { brine: 3 }, { atk: 11 }],
  },
  kelphound: {
    name: 'Kelp Hound', glyph: '🐺', hp: [30, 38], scale: 1.1, tint: '#588157',
    moves: [{ atk: 7, hits: 2 }, { blk: 10 }, { atk: 13 }],
  },
  tidecaller: {
    name: 'Tidecaller', glyph: '🧜', hp: [34, 42], scale: 1.1, tint: '#4361ee',
    moves: [{ buf: 2 }, { atk: 10 }, { heal: 8 }, { atk: 7, hits: 2 }],
  },
  barnacleknight: {
    name: 'Barnacle Knight', glyph: '🦪', hp: [44, 54], scale: 1.2, tint: '#8d99ae',
    moves: [{ blk: 14 }, { atk: 12 }, { atk: 8, hits: 2 }],
  },
  stormgull: {
    name: 'Storm Gull', glyph: '🦅', hp: [22, 28], scale: 0.95, tint: '#e0fbfc',
    moves: [{ atk: 6, hits: 2 }, { deb: 1, atk: 5 }, { atk: 12 }],
  },
  // elites
  drownedcaptain: {
    name: 'Drowned Captain', glyph: '☠', hp: [78, 88], scale: 1.45, tint: '#9d4edd', elite: true,
    moves: [{ atk: 12 }, { buf: 3 }, { atk: 8, hits: 3 }, { blk: 16 }],
  },
  glassleviathan: {
    name: 'Glass Leviathan', glyph: '🐳', hp: [92, 104], scale: 1.55, tint: '#48cae4', elite: true,
    moves: [{ atk: 16 }, { brine: 4 }, { atk: 10, hits: 2 }, { heal: 12 }],
  },
  // the end of the chart
  atlaswarden: {
    name: 'The Atlas Warden', glyph: '🗿', hp: [168, 168], scale: 1.5, tint: '#ffd166', boss: true,
    moves: [{ atk: 14, hits: 2 }, { buf: 3 }, { atk: 24 }, { blk: 22 }, { deb: 2, atk: 10 }],
  },
};

export const RELICS = [
  { id: 'brasskey', name: 'Brass Key', glyph: '🗝', text: 'Start each combat with 8 Block.' },
  { id: 'stormglass', name: 'Storm Glass', glyph: '🔮', text: 'Draw 1 extra card on turn 1.' },
  { id: 'gildedanchor', name: 'Gilded Anchor', glyph: '⚓', text: 'Gain 25% more gold.' },
  { id: 'coralheart', name: 'Coral Heart', glyph: '🪸', text: 'Heal 4 HP after each combat.' },
  { id: 'powderhorn', name: 'Powder Horn', glyph: '🧨', text: 'Your first attack each combat deals +6.' },
  { id: 'tideledger', name: 'Tide Ledger', glyph: '📒', text: 'Start each combat with 1 extra Energy.' },
  { id: 'saltward', name: 'Salt Ward', glyph: '🧂', text: 'Brine and Shaken on you fade twice as fast.' },
  { id: 'gullfeather', name: 'Gull Feather', glyph: '🪶', text: 'Card rewards offer 4 choices.' },
  { id: 'deeppearl', name: 'Deep Pearl', glyph: '🦪', text: 'Max HP +12. Heal 12 now.' },
  { id: 'ironcompass', name: 'Iron Compass', glyph: '🧭', text: 'Elites drop a second relic.' },
  { id: 'lanternoil', name: 'Endless Lantern Oil', glyph: '🏮', text: 'Every 3rd card each turn costs 0.' },
  { id: 'krakenink', name: 'Kraken Ink', glyph: '🦑', text: 'Attacks apply 1 Brine.' },
];

export const TONICS = [
  { id: 'ember', name: 'Ember Tonic', glyph: '🔥', text: 'Deal 12 damage to an enemy.' },
  { id: 'tide', name: 'Tide Tonic', glyph: '💧', text: 'Gain 12 Block.' },
  { id: 'gale', name: 'Gale Tonic', glyph: '🌬', text: 'Draw 3 cards.' },
  { id: 'heart', name: 'Heart Tonic', glyph: '❤', text: 'Heal 10 HP.' },
];

export const EVENTS = [
  {
    id: 'wreck', title: 'A Wreck on the Shoals',
    body: 'A merchant brig lies broken on the reef, its strongbox half-buried in sand. Gulls watch you decide.',
    choices: [
      { label: 'Pry the strongbox open', detail: 'Gain 60 gold. Lose 6 HP to splinters.', fx: { gold: 60, hp: -6 } },
      { label: 'Salvage the charts instead', detail: 'Add a random uncommon card to your deck.', fx: { card: 'uncommon' } },
      { label: 'Sail on', detail: 'Nothing happens.', fx: {} },
    ],
  },
  {
    id: 'shrine', title: 'Shrine of the Ninth Tide',
    body: 'Nine candles burn under water and do not go out. A stone bowl waits for an offering.',
    choices: [
      { label: 'Offer 40 gold', detail: 'Heal 18 HP.', fx: { gold: -40, heal: 18 }, needsGold: 40 },
      { label: 'Offer a memory', detail: 'Remove a card from your deck.', fx: { remove: true } },
      { label: 'Bow and leave', detail: 'Gain 5 max HP.', fx: { maxHp: 5 } },
    ],
  },
  {
    id: 'cartographer', title: 'The Other Cartographer',
    body: 'An old chart-maker rows alongside, ink on her sleeves. "Your atlas has a page I have never seen," she says.',
    choices: [
      { label: 'Trade pages', detail: 'Upgrade 2 random cards.', fx: { upgrade: 2 } },
      { label: 'Buy her spare compass', detail: 'Pay 70 gold. Gain a relic.', fx: { gold: -70, relic: true }, needsGold: 70 },
      { label: 'Race her to the buoy', detail: 'Gain a tonic and 25 gold.', fx: { tonic: true, gold: 25 } },
    ],
  },
  {
    id: 'whale', title: 'The Singing Whale',
    body: 'A whale surfaces beside the boat and sings one long note that makes the rigging hum.',
    choices: [
      { label: 'Sing back', detail: 'Heal 10 HP. Gain a rare card.', fx: { heal: 10, card: 'rare' } },
      { label: 'Follow its wake', detail: 'Gain 45 gold.', fx: { gold: 45 } },
    ],
  },
];
