// Saltbound Atlas — main loop and rules.
//
// A run: chart a branching map of rooms, fight creatures whose intents you
// can read before they land, build a deck of chart-cards from rewards,
// markets and strange shores, and face the Atlas Warden at the end of the
// chart. Rendering lives in render.js, content in data.js, the map in
// map.js, sound in audio.js; this file owns state and every rule.

import { CARDS, CARD_BY_ID, ENEMIES, RELICS, TONICS, EVENTS, startingDeck, rewardPool } from './data.js';
import { generateMap, reachableFrom } from './map.js';
import { Rng, seedFromUrl, shotFromUrl } from './rng.js';
import { drawGame, cardCost, cardFx, cardDef, handCardPos, W, H } from './render.js';
import { ensureAudio, toggleMute, isMuted, sfx } from './audio.js';
import {
  makeFx, updateFx, sparks, motes, bubbles, shards, confetti, goldDust,
  ring, slash, explosion, flyCard,
} from './fx.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const ui = { mouse: { x: -100, y: -100 }, regions: [], hoverCard: null };
let game = null;
let view = { scale: 1, ox: 0, oy: 0 };

function announce(msg) {
  if (statusEl) statusEl.textContent = msg;
}

function freshGame(seed) {
  const rng = new Rng(seed);
  return {
    screen: 'title',
    rng,
    muted: isMuted(),
    frozen: false,
    infoLine: null,
    infoT: 0,
    score: 0,
    reachable: [],
    combat: null,
    reward: null,
    event: null,
    shop: null,
    restDone: null,
    upgrading: false,
    removing: false,
    treasureText: '',
    deckView: false,
    deckViewTitle: '',
    deckViewList: null,
    floaters: [],
    particles: [],
    fx: makeFx(),
    run: {
      seed,
      hp: 72,
      maxHp: 72,
      gold: 60,
      deck: startingDeck(),
      relics: [],
      tonics: ['ember'],
      map: generateMap(rng),
      currentNodeId: null,
      floor: 0,
      kills: 0,
      combatsWon: 0,
    },
  };
}

function hasRelic(id) {
  return game.run.relics.includes(id);
}

function gainGold(amount) {
  const bonus = hasRelic('gildedanchor') ? Math.round(amount * 0.25) : 0;
  game.run.gold += amount + bonus;
  return amount + bonus;
}

function heal(amount) {
  game.run.hp = Math.min(game.run.maxHp, game.run.hp + amount);
}

function floater(x, y, text, color, size) {
  game.floaters.push({ x, y, text, color: color || '#ffffff', size: size || 30, life: 1.15 });
}

function burst(x, y, color, count) {
  sparks(game.fx, x, y, color, count || 14, 240);
  shards(game.fx, x, y, color, Math.ceil((count || 14) / 2));
}

function enemySlotX(index, count) {
  if (count === 1) return 880;
  if (count === 2) return [760, 1030][index];
  return [660, 880, 1100][index] || 880;
}

// ---------- run flow ----------

function newRun() {
  const seed = game && game.frozen ? game.run.seed : Math.floor(Math.random() * 900000) + 100000;
  game = freshGame(seed);
  game.screen = 'map';
  game.reachable = reachableFrom(game.run.map, null);
  announce('A new run begins. Choose a room on the chart.');
  sfx.map();
}

function enterNode(nodeId) {
  const node = game.run.map.byId[nodeId];
  node.visited = true;
  game.run.currentNodeId = nodeId;
  game.run.floor = node.row + 1;
  game.infoLine = null;
  sfx.map();
  if (node.kind === 'battle' || node.kind === 'elite' || node.kind === 'boss') {
    startCombat(node.kind);
  } else if (node.kind === 'event') {
    const ev = game.rng.pick(EVENTS);
    game.event = { ...ev, result: null };
    game.screen = 'event';
  } else if (node.kind === 'rest') {
    game.restDone = null;
    game.upgrading = false;
    game.screen = 'rest';
  } else if (node.kind === 'shop') {
    game.shop = makeShop();
    game.removing = false;
    game.screen = 'shop';
  } else if (node.kind === 'treasure') {
    const gold = gainGold(game.rng.range(45, 80));
    const relic = grantRelic();
    game.treasureText = relic
      ? `+${gold} gold and the ${relic.glyph} ${relic.name} — ${relic.text}`
      : `+${gold} gold in barnacled coins.`;
    game.screen = 'treasure';
    sfx.coin();
  }
}

function roomDone() {
  game.screen = 'map';
  game.reachable = reachableFrom(game.run.map, game.run.currentNodeId);
  game.upgrading = false;
  game.removing = false;
  sfx.map();
}

function grantRelic() {
  const owned = new Set(game.run.relics);
  const pool = RELICS.filter((r) => !owned.has(r.id));
  if (!pool.length) return null;
  const relic = game.rng.pick(pool);
  game.run.relics.push(relic.id);
  if (relic.id === 'deeppearl') {
    game.run.maxHp += 12;
    heal(12);
  }
  return relic;
}

function randomCardInst(rarityBias) {
  const roll = game.rng.next() + (rarityBias || 0);
  const rarity = roll > 0.92 ? 'rare' : roll > 0.62 ? 'uncommon' : 'common';
  const def = game.rng.pick(rewardPool(rarity));
  return { id: def.id, upgraded: game.rng.chance(0.12) };
}

function makeShop() {
  const price = (base) => Math.round(base * (0.9 + game.rng.next() * 0.25));
  const cards = [0, 1, 2].map(() => {
    const inst = randomCardInst(0.08);
    const def = CARD_BY_ID[inst.id];
    const base = def.rarity === 'rare' ? 150 : def.rarity === 'uncommon' ? 90 : 55;
    return { inst, price: price(base), sold: false };
  });
  const owned = new Set(game.run.relics);
  const relicPool = RELICS.filter((r) => !owned.has(r.id));
  const relic = relicPool.length ? { relic: game.rng.pick(relicPool), price: price(160), sold: false } : null;
  const tonic = { tonic: game.rng.pick(TONICS), price: price(45), sold: false };
  return { cards, relic, tonic, removal: { price: 75, sold: false } };
}

// ---------- combat setup ----------

function encounterFor(kind) {
  const floor = game.run.floor;
  if (kind === 'boss') return ['atlaswarden'];
  if (kind === 'elite') return [game.rng.pick(['drownedcaptain', 'glassleviathan'])];
  const early = [['reefcrab'], ['bilgerat', 'bilgerat'], ['fogwraith'], ['reefcrab', 'bilgerat']];
  const mid = [['kelphound'], ['lanternfish', 'stormgull'], ['tidecaller'], ['fogwraith', 'reefcrab'], ['kelphound', 'bilgerat']];
  const late = [['barnacleknight'], ['tidecaller', 'kelphound'], ['lanternfish', 'lanternfish'], ['barnacleknight', 'stormgull'], ['kelphound', 'kelphound']];
  const table = floor <= 3 ? early : floor <= 6 ? mid : late;
  return game.rng.pick(table);
}

function makeEnemy(kind) {
  const def = ENEMIES[kind];
  const hp = game.rng.range(def.hp[0], def.hp[1]);
  const enemy = {
    kind, name: def.name, glyph: def.glyph, tint: def.tint, scale: def.scale,
    elite: !!def.elite, boss: !!def.boss, moves: def.moves,
    hp, maxHp: hp, block: 0, brine: 0, exposed: 0, shaken: 0, might: 0,
    moveIndex: game.rng.range(0, def.moves.length - 1),
    intentLabel: '', intentIcon: '⚔', intentKind: 'attack',
    flash: 0, shake: 0,
  };
  rollIntent(enemy);
  return enemy;
}

function intentText(move, enemy) {
  const parts = [];
  if (move.atk) {
    let dmg = move.atk + enemy.might;
    if (enemy.shaken) dmg = Math.floor(dmg * 0.75);
    parts.push(`Attack ${dmg}${move.hits > 1 ? `×${move.hits}` : ''}`);
  }
  if (move.blk) parts.push(`Block ${move.blk}`);
  if (move.buf) parts.push(`Might +${move.buf}`);
  if (move.deb) parts.push(`Weaken ${move.deb}`);
  if (move.brine) parts.push(`Brine ${move.brine}`);
  if (move.heal) parts.push(`Heal ${move.heal}`);
  return parts.join(' · ');
}

function rollIntent(enemy) {
  const move = enemy.moves[enemy.moveIndex % enemy.moves.length];
  enemy.intent = move;
  enemy.intentLabel = intentText(move, enemy);
  enemy.intentKind = move.atk ? 'attack' : 'other';
  enemy.intentIcon = move.atk ? '⚔' : move.blk ? '🛡' : move.buf ? '💪' : move.heal ? '💚' : move.brine ? '🧂' : '💫';
}

function startCombat(kind) {
  const enemies = encounterFor(kind).map(makeEnemy);
  const deck = game.rng.shuffle(game.run.deck.map((c) => ({ ...c })));
  game.combat = {
    kind,
    enemies,
    hand: [],
    drawPile: deck,
    discardPile: [],
    exhaustPile: [],
    energy: 3,
    maxEnergy: 3,
    turn: 0,
    playerBlock: hasRelic('brasskey') ? 8 : 0,
    might: 0, guard: 0, thorns: 0,
    playerBrine: 0, playerShaken: 0,
    powers: [],
    selected: null,
    busy: false,
    cardsPlayedThisTurn: 0,
    firstAttackUsed: false,
    message: kind === 'boss' ? 'The Atlas Warden rises from the deep chart.'
      : kind === 'elite' ? 'An elite creature blocks the channel!'
      : 'Read their intents, then play your charts.',
    banner: kind === 'boss' ? '🗿 The Atlas Warden' : kind === 'elite' ? '☠ Elite!' : null,
    bannerT: kind === 'battle' ? 0 : 1.6,
  };
  game.screen = 'combat';
  if (kind === 'boss') {
    game.fx.bossIntro = 1.9;
    game.fx.bossName = '🗿 The Atlas Warden';
    game.fx.shake = 0.7;
    ring(game.fx, 880, 420, '#ffb703', 300, 10);
    sparks(game.fx, 880, 360, '#ffd166', 40, 380);
  } else if (kind === 'elite') {
    ring(game.fx, 880, 360, '#c9a0ff', 200, 8);
    motes(game.fx, 880, 380, '#c9a0ff', 22, 90);
  }
  if (hasRelic('tideledger')) game.combat.energy += 1;
  startPlayerTurn(true);
  announce(`Combat: ${enemies.map((e) => e.name).join(', ')}.`);
}

function drawCards(count) {
  const c = game.combat;
  for (let i = 0; i < count; i++) {
    if (c.hand.length >= 10) return;
    if (!c.drawPile.length) {
      if (!c.discardPile.length) return;
      c.drawPile = game.rng.shuffle(c.discardPile);
      c.discardPile = [];
      c.message = 'The discard pile is shuffled back into the deck.';
    }
    c.hand.push(c.drawPile.pop());
  }
  sfx.draw();
}

function startPlayerTurn(first) {
  const c = game.combat;
  c.turn += 1;
  c.cardsPlayedThisTurn = 0;
  c.selected = null;
  if (!first) {
    c.playerBlock = 0;
    c.energy = c.maxEnergy;
    // brine on the player ticks, then fades
    if (c.playerBrine > 0) {
      hurtPlayer(c.playerBrine, true);
      c.playerBrine = Math.max(0, c.playerBrine - (hasRelic('saltward') ? 2 : 1));
      if (game.screen !== 'combat') return;
    }
    for (const power of c.powers) {
      if (power.rule === 'unsinkable') c.playerBlock += 6 + (power.amount || 0);
      if (power.rule === 'stormheart') c.energy += 1;
    }
  }
  drawCards(5 + (first && hasRelic('stormglass') ? 1 : 0));
  c.busy = false;
  sfx.turn();
}

// ---------- combat resolution ----------

function hurtPlayer(amount, ignoresBlock) {
  const c = game.combat;
  let dmg = amount;
  if (!ignoresBlock && c && c.playerBlock > 0) {
    const absorbed = Math.min(c.playerBlock, dmg);
    c.playerBlock -= absorbed;
    dmg -= absorbed;
    if (absorbed > 0) {
      floater(238, 300, `🛡 ${absorbed}`, '#a8dadc', 24);
      sparks(game.fx, 330, 320, '#7fd4ff', 12, 200);
      ring(game.fx, 244, 296, '#7fd4ff', 120, 5);
    }
  }
  if (dmg > 0) {
    game.run.hp -= dmg;
    floater(238, 262, `-${dmg}`, '#ff6b6b', 34);
    burst(238, 320, '#ff6b6b', 12);
    slash(game.fx, 250, 320, '#ffb3ab', 88);
    game.fx.flash = Math.min(1, game.fx.flash + 0.55 + dmg * 0.02);
    game.fx.shake = Math.min(1, game.fx.shake + 0.35 + dmg * 0.02);
    sfx.hurt();
  }
  if (game.run.hp <= 0) {
    game.run.hp = 0;
    game.score = computeScore(false);
    game.screen = 'defeat';
    sfx.defeat();
    announce('Defeat. The sea keeps your chart.');
  }
}

function hurtEnemy(enemy, index, amount, opts) {
  const o = opts || {};
  let dmg = amount;
  if (!o.raw) {
    if (enemy.exposed > 0) dmg = Math.floor(dmg * 1.5);
  }
  if (enemy.block > 0 && !o.raw) {
    const absorbed = Math.min(enemy.block, dmg);
    enemy.block -= absorbed;
    dmg -= absorbed;
    if (absorbed > 0) {
      floater(enemySlotX(index, game.combat.enemies.length), 250, `🛡 ${absorbed}`, '#a8dadc', 22);
      sparks(game.fx, enemySlotX(index, game.combat.enemies.length), 300, '#7fd4ff', 12, 200);
      ring(game.fx, enemySlotX(index, game.combat.enemies.length), 294, '#7fd4ff', 105, 5);
    }
  }
  enemy.hp -= dmg;
  enemy.flash = 0.18;
  enemy.shake = 1;
  const x = enemySlotX(index, game.combat.enemies.length);
  floater(x + (Math.random() * 40 - 20), 236, dmg > 0 ? `-${dmg}` : '0', o.color || '#ffd166', 34);
  if (dmg > 0) {
    slash(game.fx, x, 300, o.color || '#ffffff', 92 + Math.min(50, dmg * 2));
    sparks(game.fx, x, 310, enemy.tint, 14, 280);
    if (dmg >= 14) explosion(game.fx, x, 300, '#ffb703', dmg >= 24);
    else game.fx.shake = Math.min(1, game.fx.shake + 0.16 + dmg * 0.012);
  }
  if (enemy.hp <= 0 && !enemy.counted) {
    enemy.counted = true;
    game.run.kills += 1;
    floater(x, 190, '💀 Sunk!', '#ffffff', 30);
    explosion(game.fx, x, 300, enemy.tint, true);
    bubbles(game.fx, x, 340, '#a8dadc', 18, 70);
    sfx.death();
  }
  return dmg;
}

function livingEnemies() {
  return game.combat.enemies.filter((e) => e.hp > 0);
}

function checkCombatEnd() {
  const c = game.combat;
  if (!c || game.screen !== 'combat') return true;
  if (livingEnemies().length > 0) return false;
  game.run.combatsWon += 1;
  if (hasRelic('coralheart')) heal(4);
  if (c.kind === 'boss') {
    game.score = computeScore(true);
    game.screen = 'victory';
    game.fx.victoryT = 0;
    for (let i = 0; i < 5; i++) confetti(game.fx, W);
    goldDust(game.fx, W / 2, 240, 60);
    ring(game.fx, W / 2, 320, '#ffd166', 420, 10);
    sfx.victory();
    announce('Victory! The atlas is whole again.');
    return true;
  }
  const baseGold = c.kind === 'elite' ? game.rng.range(35, 55) : game.rng.range(14, 28);
  const gold = gainGold(baseGold);
  let relic = null;
  if (c.kind === 'elite') {
    relic = grantRelic();
    if (hasRelic('ironcompass')) grantRelic();
  }
  const tonic = game.run.tonics.length < 3 && game.rng.chance(0.35)
    ? game.rng.pick(TONICS) : null;
  if (tonic) game.run.tonics.push(tonic.id);
  const choices = hasRelic('gullfeather') ? 4 : 3;
  const bias = c.kind === 'elite' ? 0.18 : game.run.floor * 0.012;
  const seen = new Set();
  const cards = [];
  while (cards.length < choices) {
    const inst = randomCardInst(bias);
    if (seen.has(inst.id) && cards.length < choices - 1) continue;
    seen.add(inst.id);
    cards.push(inst);
  }
  game.reward = {
    title: c.kind === 'elite' ? '☠ Elite Spoils' : 'Spoils of the Tide',
    gold, relic, tonic, cards,
  };
  game.screen = 'reward';
  sfx.reward();
  if (gold) sfx.coin();
  announce('Combat won. Choose a card reward.');
  return true;
}

function computeScore(won) {
  const run = game.run;
  return run.floor * 100 + run.kills * 35 + run.deck.length * 12
    + run.relics.length * 60 + run.gold + (won ? 1000 + run.hp * 5 : 0);
}

function playCard(index, targetIndex) {
  const c = game.combat;
  if (!c || c.busy || game.screen !== 'combat') return;
  const inst = c.hand[index];
  if (!inst) return;
  const def = cardDef(inst);
  const fx = cardFx(inst);
  const cost = cardCost(inst, game);
  if (cost > c.energy) {
    c.message = `Not enough energy for ${def.name} (needs ${cost}).`;
    sfx.error();
    return;
  }
  const needsTarget = fx.dmg && !fx.all;
  if (needsTarget && (targetIndex === undefined || !c.enemies[targetIndex] || c.enemies[targetIndex].hp <= 0)) {
    c.selected = index;
    sfx.click();
    return;
  }
  const handPos = handCardPos(c.hand.length, index);
  c.energy -= cost;
  c.cardsPlayedThisTurn += 1;
  c.hand.splice(index, 1);
  c.selected = null;
  sfx.card();
  floater(640, 430, def.glyph, '#ffffff', 44);
  // the card itself flies to its target, trailing light in its type colour
  const typeColor = def.type === 'attack' ? '#ff9e6b' : def.type === 'power' ? '#c9a0ff' : '#7fe8d8';
  const flyTargetX = fx.all ? 880
    : (needsTarget || fx.brine || fx.exposed || fx.shaken) && targetIndex !== undefined
      ? enemySlotX(targetIndex, c.enemies.length)
      : 250;
  const flyTargetY = flyTargetX === 250 ? 310 : 300;
  flyCard(game.fx, inst, handPos.x, handPos.y - 40, flyTargetX, flyTargetY, typeColor);
  motes(game.fx, handPos.x, handPos.y - 60, typeColor, 8, 40);

  const targets = fx.all
    ? c.enemies.map((e, i) => [e, i]).filter(([e]) => e.hp > 0)
    : needsTarget || fx.brine || fx.exposed || fx.shaken
      ? [[c.enemies[targetIndex !== undefined ? targetIndex : firstLivingIndex()], targetIndex !== undefined ? targetIndex : firstLivingIndex()]]
      : [];

  if (fx.dmg) {
    let bonus = c.might;
    if (hasRelic('powderhorn') && !c.firstAttackUsed) bonus += 6;
    c.firstAttackUsed = true;
    let base = fx.dmg + bonus;
    if (c.playerShaken > 0) base = Math.floor(base * 0.75);
    for (const [enemy, i] of targets) {
      for (let hit = 0; hit < (fx.hits || 1); hit++) {
        if (enemy.hp > 0) hurtEnemy(enemy, i, base);
      }
      if (hasRelic('krakenink') && enemy.hp > 0) enemy.brine += 1;
    }
    if (fx.all) {
      // a wave of force rolling across the whole enemy line
      ring(game.fx, 880, 330, '#ffb703', 330, 10);
      sparks(game.fx, 880, 330, '#ffd166', 30, 420);
      game.fx.shake = Math.min(1, game.fx.shake + 0.5);
    }
    sfx.attack();
  }
  for (const [enemy, i] of targets) {
    if (enemy.hp <= 0) continue;
    const tx = enemySlotX(i, c.enemies.length);
    if (fx.brine) {
      enemy.brine += fx.brine;
      bubbles(game.fx, tx, 320, '#06d6a0', 16, 56);
      motes(game.fx, tx, 300, '#06d6a0', 8, 44);
      sfx.poison();
    }
    if (fx.exposed) {
      enemy.exposed += fx.exposed;
      ring(game.fx, tx, 292, '#ef476f', 108, 5);
      sparks(game.fx, tx, 292, '#ef476f', 10, 190);
    }
    if (fx.shaken) {
      enemy.shaken += fx.shaken;
      motes(game.fx, tx, 250, '#ffd166', 10, 40);
    }
  }
  if (fx.block) {
    c.playerBlock += fx.block + c.guard;
    floater(238, 300, `🛡 +${fx.block + c.guard}`, '#a8dadc', 26);
    ring(game.fx, 244, 296, '#7fd4ff', 165, 7);
    bubbles(game.fx, 244, 330, '#7fd4ff', 14, 90);
    sfx.block();
  }
  if (fx.draw) {
    drawCards(fx.draw);
    motes(game.fx, 230, 560, '#a8dadc', 10, 34);
  }
  if (fx.energy) {
    c.energy += fx.energy;
    motes(game.fx, 118, 612, '#ffd166', 18, 30);
    ring(game.fx, 118, 612, '#ffb703', 74, 6);
    sfx.energy();
  }
  if (fx.heal) {
    heal(fx.heal);
    floater(238, 262, `+${fx.heal} ❤`, '#57cc99', 28);
    motes(game.fx, 250, 350, '#57cc99', 26, 70);
    ring(game.fx, 250, 330, '#57cc99', 130, 6);
    sfx.heal();
  }
  if (fx.gold) {
    gainGold(fx.gold);
    goldDust(game.fx, 300, 60, 26);
    sfx.coin();
  }
  if (fx.might) { c.might += fx.might; sparks(game.fx, 250, 300, '#e4572e', 16, 220); }
  if (fx.guard) { c.guard += fx.guard; bubbles(game.fx, 250, 320, '#4cc9f0', 12, 60); }
  if (fx.thorns) { c.thorns += fx.thorns; shards(game.fx, 250, 330, '#57cc99', 14); }
  if (fx.power) {
    c.powers.push({ rule: fx.rule || def.id, amount: fx.ruleAmount || 0 });
    c.banner = `${def.glyph} ${def.name}`;
    c.bannerT = 1.1;
    ring(game.fx, 250, 320, '#c9a0ff', 190, 8);
    ring(game.fx, 250, 320, '#ffd166', 130, 6);
    motes(game.fx, 250, 380, '#c9a0ff', 30, 80);
    goldDust(game.fx, 250, 300, 16);
  }
  if (fx.exhaust || fx.power) c.exhaustPile.push(inst);
  else c.discardPile.push(inst);

  refreshIntents();
  checkCombatEnd();
}

function firstLivingIndex() {
  return game.combat.enemies.findIndex((e) => e.hp > 0);
}

function refreshIntents() {
  for (const enemy of game.combat.enemies) {
    if (enemy.hp > 0) enemy.intentLabel = intentText(enemy.intent, enemy);
  }
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function endTurn() {
  const c = game.combat;
  if (!c || c.busy || game.screen !== 'combat') return;
  c.busy = true;
  c.selected = null;
  // hand goes to discard, except retained charts
  const kept = [];
  for (const inst of c.hand) {
    if (cardFx(inst).retain) kept.push(inst);
    else c.discardPile.push(inst);
  }
  c.hand = kept;
  c.banner = '🌊 Enemy turn';
  c.bannerT = 0.9;
  await wait(420);

  for (let i = 0; i < c.enemies.length; i++) {
    const enemy = c.enemies[i];
    if (enemy.hp <= 0 || game.screen !== 'combat') continue;
    // brine ticks at the start of the creature's turn
    if (enemy.brine > 0) {
      const ticks = c.powers.some((p) => p.rule === 'brinebloom') ? 2 : 1;
      for (let t = 0; t < ticks; t++) hurtEnemy(enemy, i, enemy.brine, { raw: true, color: '#06d6a0' });
      enemy.brine = Math.max(0, enemy.brine - 1);
      sfx.poison();
      await wait(380);
      if (checkCombatEnd()) return;
      if (enemy.hp <= 0) continue;
    }
    enemy.block = 0;
    const move = enemy.intent;
    const x = enemySlotX(i, c.enemies.length);
    floater(x, 196, `${enemy.intentIcon} ${enemy.intentLabel}`, '#ffffff', 24);
    await wait(360);
    if (move.blk) {
      enemy.block += move.blk;
      ring(game.fx, x, 294, '#7fd4ff', 120, 6);
      bubbles(game.fx, x, 330, '#7fd4ff', 12, 70);
      sfx.block();
    }
    if (move.buf) {
      enemy.might += move.buf;
      floater(x, 250, `💪 +${move.buf}`, '#e4572e', 26);
      sparks(game.fx, x, 310, '#e4572e', 18, 240);
      ring(game.fx, x, 320, '#e4572e', 130, 6);
    }
    if (move.heal) {
      enemy.hp = Math.min(enemy.maxHp, enemy.hp + move.heal);
      floater(x, 250, `+${move.heal} 💚`, '#57cc99', 26);
      motes(game.fx, x, 360, '#57cc99', 22, 60);
      sfx.heal();
    }
    if (move.deb) { c.playerShaken += move.deb; motes(game.fx, 250, 240, '#ffd166', 12, 50); }
    if (move.brine) {
      c.playerBrine += move.brine;
      bubbles(game.fx, 250, 330, '#06d6a0', 16, 70);
      sfx.poison();
    }
    if (move.atk) {
      let dmg = move.atk + enemy.might;
      if (enemy.shaken > 0) dmg = Math.floor(dmg * 0.75);
      for (let hit = 0; hit < (move.hits || 1); hit++) {
        enemy.lunge = 1;
        await wait(150);
        hurtPlayer(dmg);
        sfx.hit();
        if (c.thorns > 0 && enemy.hp > 0) hurtEnemy(enemy, i, c.thorns, { raw: true, color: '#57cc99' });
        await wait(300);
        if (game.screen !== 'combat') return;
        if (checkCombatEnd()) return;
      }
    }
    enemy.moveIndex += 1;
    if (enemy.exposed > 0) enemy.exposed -= 1;
    if (enemy.shaken > 0) enemy.shaken -= 1;
    rollIntent(enemy);
    await wait(260);
  }
  if (c.playerShaken > 0) c.playerShaken = Math.max(0, c.playerShaken - (hasRelic('saltward') ? 2 : 1));
  if (game.screen !== 'combat') return;
  c.banner = '⚓ Your turn';
  c.bannerT = 0.8;
  startPlayerTurn(false);
}

function useTonic(index) {
  const c = game.combat;
  const id = game.run.tonics[index];
  if (!id) return;
  const tonic = TONICS.find((t) => t.id === id);
  game.infoLine = `${tonic.glyph} ${tonic.name}: ${tonic.text}${game.screen === 'combat' ? ' (click again to drink)' : ''}`;
  game.infoT = 3;
  if (game.screen !== 'combat' || !c || c.busy) return;
  if (game.pendingTonic !== index) {
    game.pendingTonic = index;
    return;
  }
  game.pendingTonic = null;
  game.run.tonics.splice(index, 1);
  if (id === 'ember') {
    const i = firstLivingIndex();
    if (i >= 0) hurtEnemy(c.enemies[i], i, 12);
    sfx.attack();
  } else if (id === 'tide') {
    c.playerBlock += 12;
    sfx.block();
  } else if (id === 'gale') {
    drawCards(3);
  } else if (id === 'heart') {
    heal(10);
    sfx.heal();
  }
  checkCombatEnd();
}

// ---------- rooms: events, rest, shop ----------

function applyEventChoice(choice) {
  const fx = choice.fx;
  const notes = [];
  if (fx.gold) {
    if (fx.gold > 0) notes.push(`+${gainGold(fx.gold)} gold`);
    else { game.run.gold += fx.gold; notes.push(`${fx.gold} gold`); }
    sfx.coin();
  }
  if (fx.hp) { game.run.hp = Math.max(1, game.run.hp + fx.hp); notes.push(`${fx.hp} HP`); }
  if (fx.heal) { heal(fx.heal); notes.push(`healed ${fx.heal} HP`); sfx.heal(); }
  if (fx.maxHp) { game.run.maxHp += fx.maxHp; heal(fx.maxHp); notes.push(`+${fx.maxHp} max HP`); }
  if (fx.card) {
    const def = game.rng.pick(rewardPool(fx.card));
    game.run.deck.push({ id: def.id, upgraded: false });
    notes.push(`added ${def.glyph} ${def.name} to your deck`);
  }
  if (fx.remove && game.run.deck.length > 5) {
    const idx = game.rng.range(0, game.run.deck.length - 1);
    const [gone] = game.run.deck.splice(idx, 1);
    notes.push(`forgot ${CARD_BY_ID[gone.id].name}`);
  }
  if (fx.upgrade) {
    let done = 0;
    const pool = game.rng.shuffle(game.run.deck.filter((c) => !c.upgraded));
    for (const inst of pool.slice(0, fx.upgrade)) { inst.upgraded = true; done++; }
    notes.push(done ? `upgraded ${done} card${done > 1 ? 's' : ''}` : 'no card left to upgrade');
  }
  if (fx.relic) {
    const relic = grantRelic();
    notes.push(relic ? `gained ${relic.glyph} ${relic.name}` : 'no relic left to gain');
  }
  if (fx.tonic && game.run.tonics.length < 3) {
    const tonic = game.rng.pick(TONICS);
    game.run.tonics.push(tonic.id);
    notes.push(`gained ${tonic.glyph} ${tonic.name}`);
  }
  game.event.result = notes.length ? `The tide gives: ${notes.join(', ')}.` : 'You sail on, charts dry.';
  sfx.reward();
}

function handleAction(action, data) {
  ensureAudio();
  switch (action) {
    case 'newRun': newRun(); break;
    case 'node': enterNode(data); break;
    case 'roomDone': roomDone(); break;
    case 'card': {
      const c = game.combat;
      if (!c) break;
      if (c.selected === data) {
        const fx = cardFx(c.hand[data]);
        playCard(data, fx.dmg && !fx.all ? undefined : firstLivingIndex());
      } else {
        const fx = cardFx(c.hand[data]);
        if (fx.dmg && !fx.all) { c.selected = data; sfx.click(); }
        else playCard(data, firstLivingIndex());
      }
      break;
    }
    case 'enemy': {
      const c = game.combat;
      if (c && c.selected !== null) playCard(c.selected, data);
      break;
    }
    case 'endTurn': endTurn(); break;
    case 'tonic': useTonic(data); break;
    case 'relicInfo':
      game.infoLine = `${data.glyph} ${data.name}: ${data.text}`;
      game.infoT = 3.5;
      break;
    case 'rewardCard':
      game.run.deck.push(game.reward.cards[data]);
      sfx.card();
      roomDone();
      break;
    case 'rewardSkip': roomDone(); break;
    case 'eventChoice': applyEventChoice(game.event.choices[data]); break;
    case 'eventDone': roomDone(); break;
    case 'restHeal': {
      const amount = Math.floor(game.run.maxHp * 0.3);
      heal(amount);
      game.restDone = `You rest by the fire and heal ${amount} HP.`;
      sfx.heal();
      break;
    }
    case 'restUpgrade': game.upgrading = true; break;
    case 'upgradeCard':
      game.run.deck[data].upgraded = true;
      game.upgrading = false;
      game.restDone = `${CARD_BY_ID[game.run.deck[data].id].name}+ is re-inked and stronger.`;
      sfx.reward();
      break;
    case 'shopCard': {
      const item = game.shop.cards[data];
      if (!item.sold && game.run.gold >= item.price) {
        game.run.gold -= item.price;
        item.sold = true;
        game.run.deck.push(item.inst);
        sfx.coin();
      } else sfx.error();
      break;
    }
    case 'shopRelic': {
      const item = game.shop.relic;
      if (item && !item.sold && game.run.gold >= item.price) {
        game.run.gold -= item.price;
        item.sold = true;
        game.run.relics.push(item.relic.id);
        if (item.relic.id === 'deeppearl') { game.run.maxHp += 12; heal(12); }
        sfx.reward();
      } else sfx.error();
      break;
    }
    case 'shopTonic': {
      const item = game.shop.tonic;
      if (item && !item.sold && game.run.gold >= item.price && game.run.tonics.length < 3) {
        game.run.gold -= item.price;
        item.sold = true;
        game.run.tonics.push(item.tonic.id);
        sfx.coin();
      } else sfx.error();
      break;
    }
    case 'shopRemove':
      if (!game.shop.removal.sold && game.run.gold >= game.shop.removal.price) game.removing = true;
      else sfx.error();
      break;
    case 'removeCard':
      game.run.gold -= game.shop.removal.price;
      game.shop.removal.sold = true;
      game.run.deck.splice(data, 1);
      game.removing = false;
      sfx.card();
      break;
    case 'cancelRemove': game.removing = false; break;
    case 'viewDraw':
      game.deckView = true;
      game.deckViewTitle = 'Draw Pile (shuffled order hidden)';
      game.deckViewList = game.combat ? game.rng.shuffle(game.combat.drawPile) : [];
      break;
    case 'viewDiscard':
      game.deckView = true;
      game.deckViewTitle = 'Discard Pile';
      game.deckViewList = game.combat ? game.combat.discardPile : [];
      break;
    case 'closeDeck': game.deckView = false; break;
    default: break;
  }
}

// ---------- input ----------

function toLogical(event) {
  const rect = canvas.getBoundingClientRect();
  // view.scale/ox/oy are in device pixels; pointer events are CSS pixels.
  const px = (event.clientX - rect.left) * (canvas.width / rect.width);
  const py = (event.clientY - rect.top) * (canvas.height / rect.height);
  return {
    x: (px - view.ox) / view.scale,
    y: (py - view.oy) / view.scale,
  };
}

canvas.addEventListener('pointermove', (event) => {
  ui.mouse = toLogical(event);
  ui.hoverCard = null;
  for (let i = ui.regions.length - 1; i >= 0; i--) {
    const r = ui.regions[i];
    if (ui.mouse.x >= r.x && ui.mouse.x <= r.x + r.w && ui.mouse.y >= r.y && ui.mouse.y <= r.y + r.h) {
      if (r.action === 'card') ui.hoverCard = r.data;
      break;
    }
  }
});

canvas.addEventListener('pointerdown', (event) => {
  ensureAudio();
  const p = toLogical(event);
  ui.mouse = p;
  for (let i = ui.regions.length - 1; i >= 0; i--) {
    const r = ui.regions[i];
    if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) {
      handleAction(r.action, r.data);
      return;
    }
  }
  if (game.combat) game.combat.selected = null;
});

window.addEventListener('keydown', (event) => {
  ensureAudio();
  const key = event.key.toLowerCase();
  if (key === 'm') {
    game.muted = toggleMute();
    return;
  }
  if (key === 'escape') {
    if (game.deckView) game.deckView = false;
    else if (game.removing) game.removing = false;
    else if (game.combat) game.combat.selected = null;
    return;
  }
  if (game.screen === 'title' || game.screen === 'victory' || game.screen === 'defeat') {
    if (key === 'enter' || key === ' ') newRun();
    return;
  }
  if (game.screen === 'combat' && game.combat && !game.deckView) {
    if (key === ' ' || key === 'e' || key === 'enter') {
      event.preventDefault();
      endTurn();
    } else if (/^[1-9]$/.test(key)) {
      const index = Number(key) - 1;
      if (game.combat.hand[index]) handleAction('card', index);
    } else if (key === 'tab') {
      event.preventDefault();
      const c = game.combat;
      const living = c.enemies.map((e, i) => [e, i]).filter(([e]) => e.hp > 0);
      if (c.selected !== null && living.length) playCard(c.selected, living[0][1]);
    }
  }
});

// ---------- screenshot scenes ----------

function setupShot(shot) {
  game = freshGame(20261213);
  game.frozen = true;
  const run = game.run;
  run.hp = 58;
  run.gold = 143;
  run.floor = 6;
  run.kills = 11;
  run.relics = ['brasskey', 'stormglass', 'coralheart', 'powderhorn'];
  run.tonics = ['ember', 'tide', 'gale'];
  run.deck = [
    ...startingDeck(),
    { id: 'broadside', upgraded: true }, { id: 'undertow', upgraded: false },
    { id: 'tailwind', upgraded: false }, { id: 'coralplate', upgraded: false },
    { id: 'brineblade', upgraded: true }, { id: 'powderkeg', upgraded: false },
    { id: 'goldencompass', upgraded: false }, { id: 'triplecast', upgraded: false },
  ];

  if (shot === 'map') {
    // walk a plausible route so visited rooms and the road ahead both show
    let node = run.map.rows[0][1];
    for (let r = 0; r < 5; r++) {
      node.visited = true;
      run.currentNodeId = node.id;
      const nextId = node.next[0];
      node = run.map.byId[nextId];
    }
    run.floor = 5;
    game.screen = 'map';
    game.reachable = reachableFrom(run.map, run.currentNodeId);
    return;
  }
  if (shot === 'reward') {
    game.reward = {
      title: '☠ Elite Spoils',
      gold: 48,
      relic: RELICS.find((r) => r.id === 'tideledger'),
      tonic: TONICS[2],
      cards: [
        { id: 'maelstrom', upgraded: false },
        { id: 'stormheart', upgraded: true },
        { id: 'leviathan', upgraded: false },
      ],
    };
    game.screen = 'reward';
    goldDust(game.fx, 680, 360, 42);
    motes(game.fx, 680, 460, '#ffd166', 16, 220);
    return;
  }
  // combat and boss shots share a dressed-up fight
  const boss = shot === 'boss';
  if (boss) run.floor = 10;
  game.combat = {
    kind: boss ? 'boss' : 'battle',
    enemies: boss ? [makeEnemy('atlaswarden')] : [makeEnemy('kelphound'), makeEnemy('tidecaller')],
    hand: [
      { id: 'harpoon', upgraded: true },
      { id: 'broadside', upgraded: false },
      { id: 'canvas', upgraded: false },
      { id: 'goldencompass', upgraded: false },
      { id: 'undertow', upgraded: true },
      { id: 'tailwind', upgraded: false },
    ],
    drawPile: run.deck.slice(0, 9),
    discardPile: run.deck.slice(9, 13),
    exhaustPile: [],
    energy: 2, maxEnergy: 3, turn: boss ? 7 : 3,
    playerBlock: 11, might: 2, guard: 1, thorns: 3,
    playerBrine: 0, playerShaken: 0,
    powers: [{ rule: 'unsinkable', amount: 0 }],
    selected: null, busy: false, cardsPlayedThisTurn: 1, firstAttackUsed: true,
    message: boss ? 'The Warden raises a fist of drowned stone.'
      : 'The Kelp Hound lunges next: 7×2. Block, weaken it, or finish it first.',
    banner: null, bannerT: 0,
  };
  const [first, second] = game.combat.enemies;
  first.hp = Math.floor(first.maxHp * 0.62);
  first.brine = 4;
  first.exposed = 2;
  first.block = boss ? 18 : 0;
  if (second) {
    second.hp = Math.floor(second.maxHp * 0.85);
    second.might = 2;
    second.shaken = 1;
  }
  if (boss) first.moveIndex = 0; // telegraph the double slam
  for (const enemy of game.combat.enemies) rollIntent(enemy);
  game.screen = 'combat';
  floater(boss ? 880 : 760, 232, '-14', '#ffd166', 38);
  floater(150, 252, '🛡 +11', '#a8dadc', 26);
  burst(boss ? 880 : 760, 310, '#ffd166', 18);
  // freeze a mid-action moment: slash landing, ring rolling out, a card
  // still in flight toward its target
  const hitX = boss ? 880 : 760;
  slash(game.fx, hitX, 300, '#ffffff', 118);
  slash(game.fx, hitX + 26, 330, '#ffd166', 92);
  for (const s of game.fx.slashes) s.life = 0.17;
  ring(game.fx, hitX, 310, '#ffb703', 150, 8);
  for (const r of game.fx.rings) { r.r = 96; r.life = 0.3; }
  sparks(game.fx, hitX, 300, '#ffd166', 26, 320);
  motes(game.fx, 250, 360, '#7fe8d8', 12, 80);
  flyCard(game.fx, { id: 'broadside', upgraded: false }, 560, 520, hitX, 300, '#ff9e6b');
  for (const f of game.fx.flyers) f.t = 0.38;
}

// ---------- loop ----------

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  view.scale = Math.min(canvas.width / W, canvas.height / H);
  view.ox = (canvas.width - W * view.scale) / 2;
  view.oy = (canvas.height - H * view.scale) / 2;
}
window.addEventListener('resize', resize);
resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!game.frozen) {
    for (const f of game.floaters) { f.y -= 42 * dt; f.life -= dt; }
    game.floaters = game.floaters.filter((f) => f.life > 0);
    updateFx(game.fx, dt);
    // ambient life: sea motes drifting up, brine fizzing, victory confetti
    if (Math.random() < dt * 7) {
      motes(game.fx, Math.random() * W, 470 + Math.random() * 200, '#9fd8e8', 1, 6);
    }
    if (game.screen === 'combat' && game.combat) {
      game.combat.enemies.forEach((e, i) => {
        if (e.hp > 0 && e.brine > 0 && Math.random() < dt * 9) {
          bubbles(game.fx, enemySlotX(i, game.combat.enemies.length), 360, '#06d6a0', 1, 46);
        }
      });
      if (game.combat.playerBrine > 0 && Math.random() < dt * 7) {
        bubbles(game.fx, 250, 380, '#06d6a0', 1, 70);
      }
    }
    if (game.screen === 'victory') {
      game.fx.victoryT += dt;
      if (game.fx.victoryT < 6 && Math.random() < dt * 9) confetti(game.fx, W);
      if (Math.random() < dt * 5) goldDust(game.fx, W / 2, 300, 3);
    }
    if (game.screen === 'reward' && Math.random() < dt * 4) {
      goldDust(game.fx, 680, 420, 2);
    }
    if (game.combat) {
      if (game.combat.bannerT > 0) game.combat.bannerT -= dt;
      for (const e of game.combat.enemies) {
        if (e.flash > 0) e.flash -= dt;
        if (e.shake > 0) e.shake = Math.max(0, e.shake - dt * 3);
        if (e.lunge > 0) e.lunge = Math.max(0, e.lunge - dt * 2.6);
      }
    }
    if (game.infoT > 0) {
      game.infoT -= dt;
      if (game.infoT <= 0) game.infoLine = null;
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#07131c';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
  drawGame(ctx, ui, game, now / 1000);
  requestAnimationFrame(frame);
}

const shot = shotFromUrl();
if (shot) setupShot(shot);
else game = freshGame(seedFromUrl());
announce('Saltbound Atlas. Press Enter or click Set Sail to begin a run.');
// Paint one frame synchronously so the game is visible the moment the page
// loads (and so a screenshot taken at load shows the game, not a blank sea).
frame(performance.now());
