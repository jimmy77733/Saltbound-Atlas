// Rendering Saltbound Atlas on one canvas: a moonlit flooded atlas, a
// cartographer in a boat, creatures with readable intent bubbles, and a fan
// of chart-cards along the bottom. Every clickable thing registers a hit
// region in ui.regions as it is drawn, so input stays in main.js.

import { CARD_BY_ID, CARD_TYPES, RARITIES, RELICS, TONICS } from './data.js';
import { NODE_KINDS, nodePosition } from './map.js';

export const W = 1280;
export const H = 720;

const INK = '#f4ead5';
const DIM = '#b8c4ce';

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align, weight, font) {
  ctx.font = `${weight || 600} ${size}px ${font || '"Segoe UI", "Noto Sans", sans-serif'}`;
  ctx.fillStyle = color || INK;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrapText(ctx, str, x, y, maxWidth, lineHeight, size, color, align) {
  ctx.font = `600 ${size}px "Segoe UI", "Noto Sans", sans-serif`;
  const words = String(str).split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => text(ctx, l, x, y + i * lineHeight, size, color, align || 'center'));
  return lines.length;
}

export function cardDef(inst) {
  return CARD_BY_ID[inst.id];
}

export function cardFx(inst) {
  const def = cardDef(inst);
  const fx = { ...def.fx };
  if (inst.upgraded) {
    for (const [k, v] of Object.entries(def.up)) {
      if (typeof v === 'number' && typeof fx[k] === 'number') fx[k] += v;
      else fx[k] = v;
    }
  }
  return fx;
}

export function cardCost(inst, game) {
  const def = cardDef(inst);
  let cost = def.cost;
  if (inst.upgraded && typeof def.up.cost === 'number') cost += def.up.cost;
  if (game && game.combat && game.run.relics.includes('lanternoil')) {
    if ((game.combat.cardsPlayedThisTurn + 1) % 3 === 0) cost = 0;
  }
  return Math.max(0, cost);
}

export function cardText(inst) {
  const def = cardDef(inst);
  if (!inst.upgraded) return def.text;
  const fx = cardFx(inst);
  const bits = [];
  if (fx.dmg) bits.push(`Deal ${fx.dmg} damage${fx.hits > 1 ? ` ${fx.hits} times` : ''}${fx.all ? ' to ALL' : ''}.`);
  if (fx.block) bits.push(`Gain ${fx.block} Block.`);
  if (fx.draw) bits.push(`Draw ${fx.draw}.`);
  if (fx.energy) bits.push(`Gain ${fx.energy} Energy.`);
  if (fx.heal) bits.push(`Heal ${fx.heal} HP.`);
  if (fx.brine) bits.push(`Apply ${fx.brine} Brine.`);
  if (fx.exposed) bits.push(`Apply ${fx.exposed} Exposed.`);
  if (fx.shaken) bits.push(`Apply ${fx.shaken} Shaken.`);
  if (fx.might) bits.push(`Gain ${fx.might} Might.`);
  if (fx.guard) bits.push(`Gain ${fx.guard} Guard.`);
  if (fx.thorns) bits.push(`Gain ${fx.thorns} Thorns.`);
  if (fx.gold) bits.push(`Gain ${fx.gold} gold.`);
  if (fx.rule === 'unsinkable') bits.push(`At turn start, gain ${6 + (fx.ruleAmount || 0)} Block.`);
  if (fx.rule === 'stormheart') bits.push('At turn start, gain 1 Energy.');
  if (fx.rule === 'brinebloom') bits.push('Brine ticks twice.');
  if (fx.retain) bits.push('Retain.');
  if (fx.exhaust) bits.push('Exhaust.');
  return bits.join(' ') || def.text;
}

// ---------- backdrop ----------

function drawBackdrop(ctx, time, mood) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  if (mood === 'boss') {
    sky.addColorStop(0, '#1b0f2e'); sky.addColorStop(0.55, '#3d1d4e'); sky.addColorStop(1, '#12081f');
  } else if (mood === 'map') {
    sky.addColorStop(0, '#0a2436'); sky.addColorStop(0.6, '#0d3550'); sky.addColorStop(1, '#071a28');
  } else {
    sky.addColorStop(0, '#0b2239'); sky.addColorStop(0.55, '#11405e'); sky.addColorStop(1, '#081826');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // stars, fixed by position so they never swim
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 90; i++) {
    const x = (i * 173) % W;
    const y = (i * 97) % 300;
    const tw = 0.5 + 0.5 * Math.sin(time * 1.4 + i);
    ctx.globalAlpha = 0.25 + 0.55 * tw;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;

  // moon and its halo
  const moonX = 1090, moonY = 104;
  const halo = ctx.createRadialGradient(moonX, moonY, 10, moonX, moonY, 150);
  halo.addColorStop(0, 'rgba(255,240,200,0.5)');
  halo.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(moonX - 160, moonY - 160, 320, 320);
  ctx.fillStyle = '#f7e8c3';
  ctx.beginPath(); ctx.arc(moonX, moonY, 42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(210,190,150,0.55)';
  ctx.beginPath(); ctx.arc(moonX - 14, moonY - 8, 9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(moonX + 16, moonY + 14, 6, 0, Math.PI * 2); ctx.fill();

  // far islands
  ctx.fillStyle = 'rgba(6,24,38,0.9)';
  island(ctx, -40, 452, 360, 92);
  island(ctx, 330, 470, 300, 64);
  island(ctx, 760, 458, 420, 84);
  island(ctx, 1120, 474, 300, 58);

  // sea
  const sea = ctx.createLinearGradient(0, 452, 0, H);
  sea.addColorStop(0, mood === 'boss' ? '#2a1740' : '#0e3a55');
  sea.addColorStop(1, '#061420');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 452, W, H - 452);
  ctx.strokeStyle = 'rgba(168,218,220,0.35)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 7; row++) {
    const y = 478 + row * 34;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 32) {
      const yy = y + Math.sin(x / 90 + time * 1.6 + row * 1.7) * 3.5;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.globalAlpha = 0.5 - row * 0.05;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // moonlight path on the water
  ctx.fillStyle = 'rgba(247,232,195,0.10)';
  ctx.beginPath();
  ctx.moveTo(moonX - 26, 452); ctx.lineTo(moonX + 26, 452);
  ctx.lineTo(moonX + 90, H); ctx.lineTo(moonX - 90, H);
  ctx.closePath(); ctx.fill();
}

function island(ctx, x, baseY, w, h) {
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.quadraticCurveTo(x + w * 0.3, baseY - h, x + w * 0.55, baseY - h * 0.72);
  ctx.quadraticCurveTo(x + w * 0.8, baseY - h * 0.45, x + w, baseY);
  ctx.closePath();
  ctx.fill();
}

// ---------- shared widgets ----------

function pill(ctx, x, y, label, color) {
  ctx.font = '700 17px "Segoe UI", "Noto Sans", sans-serif';
  const w = ctx.measureText(label).width + 26;
  ctx.fillStyle = 'rgba(4,18,28,0.72)';
  roundRect(ctx, x, y, w, 34, 17); ctx.fill();
  ctx.strokeStyle = color || 'rgba(168,218,220,0.5)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, 34, 17); ctx.stroke();
  text(ctx, label, x + w / 2, y + 18, 17, INK, 'center', 700);
  return w;
}

function hpBar(ctx, x, y, w, hp, maxHp, block) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x, y, w, 22, 11); ctx.fill();
  const frac = Math.max(0, Math.min(1, hp / maxHp));
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, frac > 0.35 ? '#2a9d8f' : '#e4572e');
  grad.addColorStop(1, frac > 0.35 ? '#57cc99' : '#f4a261');
  ctx.fillStyle = grad;
  if (frac > 0) { roundRect(ctx, x + 2, y + 2, Math.max(14, (w - 4) * frac), 18, 9); ctx.fill(); }
  text(ctx, `${Math.max(0, hp)} / ${maxHp}`, x + w / 2, y + 12, 15, '#ffffff', 'center', 800);
  if (block > 0) {
    ctx.fillStyle = '#4361ee';
    ctx.beginPath(); ctx.arc(x - 4, y + 11, 17, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#a8dadc'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, String(block), x - 4, y + 12, 16, '#fff', 'center', 800);
  }
}

function statusBadges(ctx, x, y, statuses) {
  let cx = x;
  for (const [glyph, label, color] of statuses) {
    if (!label) continue;
    ctx.font = '700 14px "Segoe UI", "Noto Sans", sans-serif';
    const w = ctx.measureText(label).width + 34;
    ctx.fillStyle = 'rgba(4,18,28,0.78)';
    roundRect(ctx, cx, y, w, 26, 13); ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 1.5;
    roundRect(ctx, cx, y, w, 26, 13); ctx.stroke();
    text(ctx, glyph, cx + 15, y + 14, 14, INK, 'center');
    text(ctx, label, cx + 28, y + 14, 14, INK, 'left', 700);
    cx += w + 6;
  }
  return cx;
}

function button(ctx, ui, x, y, w, h, label, action, data, opts) {
  const o = opts || {};
  const hover = ui.mouse.x >= x && ui.mouse.x <= x + w && ui.mouse.y >= y && ui.mouse.y <= y + h;
  ctx.fillStyle = o.disabled ? 'rgba(40,52,62,0.85)' : hover ? (o.hover || '#1d6f77') : (o.fill || '#14555e');
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = o.disabled ? '#5a6b76' : (o.stroke || '#ffd166');
  ctx.lineWidth = hover && !o.disabled ? 3 : 2;
  roundRect(ctx, x, y, w, h, 14); ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, o.size || 21, o.disabled ? '#8fa3b0' : '#ffffff', 'center', 800);
  if (!o.disabled) ui.regions.push({ x, y, w, h, action, data });
  return hover;
}

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(5,20,32,0.88)';
  roundRect(ctx, x, y, w, h, 22); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.65)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 22); ctx.stroke();
  if (title) text(ctx, title, x + w / 2, y + 38, 34, '#ffd166', 'center', 800, 'Georgia, serif');
}

// ---------- cards ----------

export function drawCard(ctx, inst, x, y, w, rot, opts) {
  const o = opts || {};
  const def = cardDef(inst);
  const type = CARD_TYPES[def.type];
  const rarity = RARITIES[def.rarity];
  const h = w * 1.42;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot || 0);
  if (o.shadow !== false) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(ctx, -w / 2 + 5, -h / 2 + 9, w, h, 14); ctx.fill();
  }
  const body = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  body.addColorStop(0, '#fdf6e3');
  body.addColorStop(0.55, '#f3e5c3');
  body.addColorStop(1, '#e6d3a7');
  ctx.fillStyle = o.dim ? '#9aa5ad' : body;
  roundRect(ctx, -w / 2, -h / 2, w, h, 14); ctx.fill();
  ctx.strokeStyle = o.selected ? '#ffd166' : rarity.frame;
  ctx.lineWidth = o.selected ? 5 : 3.5;
  roundRect(ctx, -w / 2, -h / 2, w, h, 14); ctx.stroke();
  ctx.strokeStyle = type.deep;
  ctx.lineWidth = 1.5;
  roundRect(ctx, -w / 2 + 6, -h / 2 + 6, w - 12, h - 12, 10); ctx.stroke();

  // name banner
  ctx.fillStyle = type.deep;
  roundRect(ctx, -w / 2 + 6, -h / 2 + 6, w - 12, w * 0.24, 9); ctx.fill();
  const name = def.name + (inst.upgraded ? '+' : '');
  let nameSize = w * 0.105;
  ctx.font = `800 ${nameSize}px Georgia, serif`;
  while (ctx.measureText(name).width > w - 82 && nameSize > 10) {
    nameSize -= 1;
    ctx.font = `800 ${nameSize}px Georgia, serif`;
  }
  text(ctx, name, 6, -h / 2 + 6 + w * 0.125, nameSize, '#fff7e0', 'center', 800, 'Georgia, serif');

  // cost orb
  const cost = o.cost !== undefined ? o.cost : def.cost;
  ctx.fillStyle = o.affordable === false ? '#6b7a85' : '#ffb703';
  ctx.beginPath(); ctx.arc(-w / 2 + 20, -h / 2 + 20, w * 0.115, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7c4a03'; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, String(cost), -w / 2 + 20, -h / 2 + 21, w * 0.14, '#3a2403', 'center', 900);

  // art window: a little painted sea with the card's emblem
  const artY = -h / 2 + w * 0.30;
  const artH = w * 0.52;
  const art = ctx.createLinearGradient(0, artY, 0, artY + artH);
  art.addColorStop(0, type.hue);
  art.addColorStop(1, type.deep);
  ctx.fillStyle = art;
  roundRect(ctx, -w / 2 + 12, artY, w - 24, artH, 9); ctx.fill();
  ctx.save();
  roundRect(ctx, -w / 2 + 12, artY, w - 24, artH, 9); ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    for (let px = -w / 2; px <= w / 2; px += 10) {
      const py = artY + artH - 12 - i * 13 + Math.sin(px / 22 + i * 2) * 3;
      if (px === -w / 2) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,247,224,0.9)';
  ctx.beginPath(); ctx.arc(w / 2 - 30, artY + 20, 11, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  text(ctx, def.glyph, 0, artY + artH / 2 - 4, w * 0.34, '#fff', 'center');

  // type ribbon
  ctx.fillStyle = type.hue;
  const ribbonW = w * 0.74;
  roundRect(ctx, -ribbonW / 2 - 6, artY + artH - 11, ribbonW, 22, 11); ctx.fill();
  text(ctx, `${type.label} · ${rarity.label}`, -6, artY + artH, 12.5, '#ffffff', 'center', 800);

  // rules text
  wrapText(ctx, cardText(inst), -6, artY + artH + 26, w - 48, w * 0.115, Math.max(13, w * 0.096), '#2b2118', 'center');
  ctx.restore();
  return { w, h };
}

// ---------- actors ----------

function drawHero(ctx, x, y, time, game) {
  const bob = Math.sin(time * 1.8) * 4;
  ctx.save();
  ctx.translate(x, y + bob);
  // boat hull
  ctx.fillStyle = '#6d3b1f';
  ctx.beginPath();
  ctx.moveTo(-118, 58); ctx.lineTo(118, 58); ctx.lineTo(82, 104); ctx.lineTo(-78, 104);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a5427';
  ctx.fillRect(-118, 48, 236, 14);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 44, 62); ctx.lineTo(i * 34, 100); ctx.stroke(); }
  // mast and sail
  ctx.strokeStyle = '#4a2c14'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(-34, 52); ctx.lineTo(-34, -168); ctx.stroke();
  const sail = ctx.createLinearGradient(-34, -168, 78, -20);
  sail.addColorStop(0, '#fdf6e3'); sail.addColorStop(1, '#e8d5ae');
  ctx.fillStyle = sail;
  ctx.beginPath();
  ctx.moveTo(-28, -164);
  ctx.quadraticCurveTo(86, -108, 66, -18);
  ctx.lineTo(-28, -18);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(124,74,3,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  // compass rose painted on the sail
  ctx.save();
  ctx.translate(18, -92);
  ctx.fillStyle = '#c0392b';
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(7, 0); ctx.lineTo(-7, 0); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#14555e';
  ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // flag
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.moveTo(-34, -168); ctx.lineTo(16, -158 + Math.sin(time * 6) * 3); ctx.lineTo(-34, -146);
  ctx.closePath(); ctx.fill();
  // the cartographer
  ctx.fillStyle = '#14555e';
  ctx.beginPath();
  ctx.moveTo(38, 52); ctx.quadraticCurveTo(30, -28, 52, -44);
  ctx.quadraticCurveTo(76, -28, 72, 52); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(55, -58, 19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b2118';
  ctx.beginPath(); ctx.arc(61, -60, 3, 0, Math.PI * 2); ctx.fill();
  // wide chart-maker hat
  ctx.fillStyle = '#b08945';
  ctx.beginPath(); ctx.ellipse(55, -72, 34, 9, -0.08, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(55, -80, 19, 13, 0, Math.PI, Math.PI * 2); ctx.fill();
  // scarf in the wind
  ctx.strokeStyle = '#e4572e'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(44, -42);
  ctx.quadraticCurveTo(8, -36 + Math.sin(time * 5) * 5, -22, -26 + Math.sin(time * 5 + 1) * 7);
  ctx.stroke();
  // lantern in hand, with glow
  const lx = 92, ly = -6 + Math.sin(time * 2.4) * 3;
  const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 66);
  glow.addColorStop(0, 'rgba(255,183,3,0.55)');
  glow.addColorStop(1, 'rgba(255,183,3,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(lx - 70, ly - 70, 140, 140);
  ctx.strokeStyle = '#f2c79b'; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(68, -24); ctx.lineTo(lx - 4, ly - 14); ctx.stroke();
  ctx.fillStyle = '#3a2c18';
  roundRect(ctx, lx - 11, ly - 16, 22, 30, 5); ctx.fill();
  ctx.fillStyle = '#ffd166';
  roundRect(ctx, lx - 7, ly - 11, 14, 20, 4); ctx.fill();
  ctx.restore();

  // name, hp and statuses under the boat
  const c = game.combat;
  text(ctx, 'The Tide-Cartographer', x, y + 128, 19, INK, 'center', 800, 'Georgia, serif');
  hpBar(ctx, x - 105, y + 142, 210, game.run.hp, game.run.maxHp, c ? c.playerBlock : 0);
  if (c) {
    const st = [];
    if (c.might) st.push(['💪', `Might ${c.might}`, '#e4572e']);
    if (c.guard) st.push(['🛡', `Guard ${c.guard}`, '#4cc9f0']);
    if (c.thorns) st.push(['🌵', `Thorns ${c.thorns}`, '#57cc99']);
    if (c.playerBrine) st.push(['🧂', `Brine ${c.playerBrine}`, '#06d6a0']);
    if (c.playerShaken) st.push(['💫', `Shaken ${c.playerShaken}`, '#ffd166']);
    statusBadges(ctx, x - 105, y + 172, st);
  }
}

function drawEnemy(ctx, ui, enemy, x, y, time, index) {
  const s = enemy.scale;
  const bob = Math.sin(time * 2 + index * 1.7) * 5;
  const shakeX = enemy.shake > 0 ? Math.sin(time * 70) * 7 * enemy.shake : 0;
  ctx.save();
  ctx.translate(x + shakeX, y + bob);
  ctx.scale(s, s);
  // shadow on the water
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 96, 86, 16, 0, 0, Math.PI * 2); ctx.fill();
  // body: a rounded sea-beast silhouette in its own tint
  const body = ctx.createRadialGradient(-24, -40, 12, 0, 0, 118);
  body.addColorStop(0, enemy.tint);
  body.addColorStop(1, 'rgba(6,20,32,0.92)');
  ctx.fillStyle = enemy.flash > 0 ? '#ffffff' : body;
  ctx.beginPath();
  ctx.moveTo(-78, 78);
  ctx.quadraticCurveTo(-96, -18, -52, -66);
  ctx.quadraticCurveTo(-20, -104, 26, -96);
  ctx.quadraticCurveTo(82, -84, 88, -6);
  ctx.quadraticCurveTo(92, 52, 66, 80);
  ctx.quadraticCurveTo(0, 100, -78, 78);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2.5; ctx.stroke();
  // fins / horns
  ctx.fillStyle = enemy.tint;
  ctx.globalAlpha = 0.9;
  ctx.beginPath(); ctx.moveTo(-58, -62); ctx.lineTo(-92, -104); ctx.lineTo(-30, -84); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(52, -80); ctx.lineTo(84, -118); ctx.lineTo(80, -58); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 1;
  // the creature itself, looming out of its shadowed body
  text(ctx, enemy.glyph, 0, -2, 112, '#fff', 'center');
  ctx.restore();

  // intent bubble: what it will do next, readable before it lands
  const intent = enemy.intentLabel;
  ctx.font = '800 19px "Segoe UI", "Noto Sans", sans-serif';
  const iw = ctx.measureText(intent).width + 44;
  const ix = x - iw / 2, iy = y - 104 * s - 54 + bob;
  ctx.fillStyle = enemy.intentKind === 'attack' ? 'rgba(124,36,16,0.92)' : 'rgba(10,36,54,0.92)';
  roundRect(ctx, ix, iy, iw, 40, 20); ctx.fill();
  ctx.strokeStyle = enemy.intentKind === 'attack' ? '#ffb703' : '#a8dadc';
  ctx.lineWidth = 2.5;
  roundRect(ctx, ix, iy, iw, 40, 20); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 9, iy + 40); ctx.lineTo(x + 9, iy + 40); ctx.lineTo(x, iy + 54);
  ctx.closePath();
  ctx.fillStyle = enemy.intentKind === 'attack' ? 'rgba(124,36,16,0.92)' : 'rgba(10,36,54,0.92)';
  ctx.fill();
  text(ctx, enemy.intentIcon, ix + 22, iy + 21, 20, '#fff', 'center');
  text(ctx, intent, ix + 40, iy + 21, 19, '#ffffff', 'left', 800);

  text(ctx, enemy.name, x, y + 112 * s + 8, 20, INK, 'center', 800, 'Georgia, serif');
  hpBar(ctx, x - 88, y + 112 * s + 20, 176, enemy.hp, enemy.maxHp, enemy.block);
  const st = [];
  if (enemy.brine) st.push(['🧂', `Brine ${enemy.brine}`, '#06d6a0']);
  if (enemy.exposed) st.push(['🎯', `Exposed ${enemy.exposed}`, '#ef476f']);
  if (enemy.shaken) st.push(['💫', `Shaken ${enemy.shaken}`, '#ffd166']);
  if (enemy.might) st.push(['💪', `Might ${enemy.might}`, '#e4572e']);
  statusBadges(ctx, enemy.boss ? x + 98 : x - 88, enemy.boss ? y + 112 * s + 18 : y + 112 * s + 48, st);

  ui.regions.push({ x: x - 92 * s, y: y - 112 * s, w: 184 * s, h: 224 * s, action: 'enemy', data: index });
}

// ---------- top bar ----------

function drawTopBar(ctx, ui, game) {
  const run = game.run;
  ctx.fillStyle = 'rgba(4,16,26,0.78)';
  ctx.fillRect(0, 0, W, 54);
  ctx.strokeStyle = 'rgba(168,218,220,0.35)';
  ctx.beginPath(); ctx.moveTo(0, 54); ctx.lineTo(W, 54); ctx.stroke();
  let x = 18;
  x += pill(ctx, x, 10, `❤ ${run.hp} / ${run.maxHp}`, '#ef476f') + 10;
  x += pill(ctx, x, 10, `🪙 ${run.gold} gold`, '#ffd166') + 10;
  x += pill(ctx, x, 10, `🗺 Floor ${run.floor} / 10`, '#a8dadc') + 10;
  x += pill(ctx, x, 10, `🃏 Deck ${run.deck.length}`, '#a8dadc') + 10;
  // relics
  for (const id of run.relics) {
    const relic = RELICS.find((r) => r.id === id);
    if (!relic) continue;
    ctx.fillStyle = 'rgba(4,18,28,0.72)';
    ctx.beginPath(); ctx.arc(x + 17, 27, 17, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.5; ctx.stroke();
    text(ctx, relic.glyph, x + 17, 28, 18, INK, 'center');
    ui.regions.push({ x, y: 8, w: 34, h: 38, action: 'relicInfo', data: relic });
    x += 40;
  }
  // tonics, clickable in combat
  let tx = W - 18;
  for (let i = run.tonics.length - 1; i >= 0; i--) {
    const tonic = TONICS.find((t) => t.id === run.tonics[i]);
    tx -= 46;
    ctx.fillStyle = 'rgba(4,18,28,0.72)';
    roundRect(ctx, tx, 8, 40, 38, 10); ctx.fill();
    ctx.strokeStyle = '#06d6a0'; ctx.lineWidth = 1.5;
    roundRect(ctx, tx, 8, 40, 38, 10); ctx.stroke();
    text(ctx, tonic.glyph, tx + 20, 28, 21, INK, 'center');
    ui.regions.push({ x: tx, y: 8, w: 40, h: 38, action: 'tonic', data: i });
  }
  text(ctx, `seed ${run.seed}`, W - 18 - run.tonics.length * 46 - 14, 28, 15, DIM, 'right', 600);
  if (game.infoLine) {
    ctx.fillStyle = 'rgba(4,16,26,0.92)';
    roundRect(ctx, 18, 62, Math.min(760, 24 + game.infoLine.length * 8.4), 36, 12); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.5;
    roundRect(ctx, 18, 62, Math.min(760, 24 + game.infoLine.length * 8.4), 36, 12); ctx.stroke();
    text(ctx, game.infoLine, 32, 81, 16, INK, 'left', 600);
  }
}

// ---------- combat ----------

function drawPile(ctx, ui, x, y, count, label, action, color) {
  for (let i = 2; i >= 0; i--) {
    ctx.fillStyle = i === 0 ? color : 'rgba(10,36,54,0.9)';
    roundRect(ctx, x + i * 4, y - i * 4, 74, 104, 10); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2;
    roundRect(ctx, x + i * 4, y - i * 4, 74, 104, 10); ctx.stroke();
  }
  text(ctx, '🧭', x + 41, y + 40, 34, '#fff', 'center');
  text(ctx, String(count), x + 41, y + 78, 24, '#ffffff', 'center', 900);
  text(ctx, label, x + 41, y + 122, 16, INK, 'center', 800);
  ui.regions.push({ x, y: y - 8, w: 86, h: 128, action, data: null });
}

function drawCombat(ctx, ui, game, time) {
  const c = game.combat;
  const boss = c.enemies.some((e) => e.boss);
  drawBackdrop(ctx, time, boss ? 'boss' : 'sea');
  drawHero(ctx, 238, 330, time, game);

  const alive = c.enemies;
  const slots = alive.length === 1 ? [880] : alive.length === 2 ? [760, 1030] : [660, 880, 1100];
  alive.forEach((enemy, i) => {
    if (enemy.hp > 0) drawEnemy(ctx, ui, enemy, slots[i] || 880, enemy.boss ? 284 : 300, time, i);
  });

  // turn banner / message
  if (c.banner && c.bannerT > 0) {
    ctx.globalAlpha = Math.min(1, c.bannerT);
    ctx.fillStyle = 'rgba(4,16,26,0.72)';
    roundRect(ctx, W / 2 - 260, 128, 520, 62, 16); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2;
    roundRect(ctx, W / 2 - 260, 128, 520, 62, 16); ctx.stroke();
    text(ctx, c.banner, W / 2, 160, 32, '#ffd166', 'center', 800, 'Georgia, serif');
    ctx.globalAlpha = 1;
  } else if (c.message) {
    text(ctx, c.message, W / 2, 96, 20, INK, 'center', 700);
  }
  text(ctx, `Turn ${c.turn}`, W / 2, 74, 17, DIM, 'center', 700);

  // energy orb
  const ex = 118, ey = 612;
  const orb = ctx.createRadialGradient(ex - 12, ey - 14, 6, ex, ey, 52);
  orb.addColorStop(0, '#ffe29a'); orb.addColorStop(0.6, '#ffb703'); orb.addColorStop(1, '#b96a00');
  ctx.fillStyle = orb;
  ctx.beginPath(); ctx.arc(ex, ey, 48, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, `${c.energy}/${c.maxEnergy}`, ex, ey + 2, 30, '#3a2403', 'center', 900);
  text(ctx, 'ENERGY', ex, ey + 62, 15, '#ffd166', 'center', 800);

  drawPile(ctx, ui, 188, 548, c.drawPile.length, 'Draw pile', 'viewDraw', '#14555e');
  drawPile(ctx, ui, 1006, 548, c.discardPile.length, 'Discard', 'viewDiscard', '#5e2a4e');

  // hand of cards, fanned clear of the piles and the bottom edge
  const hand = c.hand;
  const n = hand.length;
  const cardW = n > 7 ? 126 : 142;
  const spread = Math.min(600, Math.max(0, n - 1) * 118);
  hand.forEach((inst, i) => {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const cx = W / 2 - spread / 2 + t * spread;
    const rot = (t - 0.5) * 0.14;
    const hovered = ui.hoverCard === i;
    const selected = c.selected === i;
    const lift = selected ? 58 : hovered ? 34 : 0;
    const cy = 606 - lift + Math.abs(t - 0.5) * 22;
    const cost = cardCost(inst, game);
    const affordable = cost <= c.energy && !c.busy;
    drawCard(ctx, inst, cx, cy, hovered || selected ? cardW * 1.14 : cardW, selected ? 0 : rot, {
      cost, affordable, selected, dim: !affordable,
    });
    text(ctx, String(i + 1), cx - cardW / 2 + 12, cy + cardW * 0.71 - 14, 14, 'rgba(43,33,24,0.75)', 'center', 800);
    ui.regions.push({ x: cx - cardW / 2, y: cy - cardW * 0.71, w: cardW, h: cardW * 1.42, action: 'card', data: i });
  });

  if (c.selected !== null && c.hand[c.selected]) {
    const def = cardDef(c.hand[c.selected]);
    const needsTarget = def.fx.dmg && !def.fx.all;
    text(ctx, needsTarget ? `Choose a target for ${def.name} — click an enemy (Esc cancels)`
      : `Click ${def.name} again to play it (Esc cancels)`,
    W / 2, 452, 20, '#ffd166', 'center', 800);
  }

  button(ctx, ui, 1112, 560, 148, 64, 'End Turn ⏎', 'endTurn', null, {
    fill: c.busy ? '#33424e' : '#7c2410', hover: '#a03418', stroke: '#ffb703', size: 22,
    disabled: c.busy,
  });
  text(ctx, 'Space / E', 1186, 642, 14, DIM, 'center', 600);

  drawTopBar(ctx, ui, game);
}

// ---------- map ----------

function drawMap(ctx, ui, game, time) {
  drawBackdrop(ctx, time, 'map');
  const run = game.run;
  // parchment chart
  ctx.fillStyle = 'rgba(243,229,195,0.10)';
  roundRect(ctx, 190, 66, 900, 628, 26); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.45)';
  ctx.lineWidth = 2;
  roundRect(ctx, 190, 66, 900, 628, 26); ctx.stroke();
  text(ctx, 'Chart your course', W / 2, 92, 30, '#ffd166', 'center', 800, 'Georgia, serif');
  text(ctx, 'Every route ends at the Atlas Warden. Pick a glowing room.', W / 2, 122, 17, DIM, 'center', 600);

  const reachable = new Set(game.reachable || []);
  // routes first, under the rooms
  for (const node of run.map.nodes) {
    const a = nodePosition(node, W, H);
    for (const nextId of node.next) {
      const b = nodePosition(run.map.byId[nextId], W, H);
      const live = (run.currentNodeId === node.id && reachable.has(nextId))
        || (run.currentNodeId === null && node.row === 0);
      ctx.strokeStyle = live ? 'rgba(255,209,102,0.95)' : node.visited ? 'rgba(168,218,220,0.55)' : 'rgba(168,218,220,0.22)';
      ctx.lineWidth = live ? 4 : 2.5;
      ctx.setLineDash(live ? [] : [7, 7]);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  for (const node of run.map.nodes) {
    const p = nodePosition(node, W, H);
    const kind = NODE_KINDS[node.kind];
    const isReachable = reachable.has(node.id);
    const isCurrent = run.currentNodeId === node.id;
    const r = node.kind === 'boss' ? 33 : 23;
    if (isReachable) {
      const pulse = 6 + Math.sin(time * 4) * 3;
      ctx.strokeStyle = 'rgba(255,209,102,0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, r + pulse, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = node.visited ? '#14555e' : isReachable ? '#7c4a03' : 'rgba(8,32,48,0.92)';
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = isCurrent ? '#ffffff' : kind.color;
    ctx.lineWidth = isCurrent ? 4 : 2.5;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
    text(ctx, kind.glyph, p.x, p.y + 1, node.kind === 'boss' ? 30 : 21, '#fff', 'center');
    if (node.kind === 'boss' || isReachable || isCurrent) {
      // labels sit beside the room, never on the row below
      const labelX = p.x > W / 2 ? p.x - r - 12 : p.x + r + 12;
      text(ctx, kind.label, labelX, p.y + 1, 16, isReachable ? '#ffd166' : INK,
        p.x > W / 2 ? 'right' : 'left', 800);
    }
    if (isReachable) ui.regions.push({ x: p.x - r - 6, y: p.y - r - 6, w: (r + 6) * 2, h: (r + 6) * 2, action: 'node', data: node.id });
  }
  // legend
  let lx = 226;
  for (const kind of ['battle', 'elite', 'event', 'rest', 'shop', 'treasure', 'boss']) {
    const k = NODE_KINDS[kind];
    text(ctx, `${k.glyph} ${k.label}`, lx, 678, 15, DIM, 'left', 700);
    lx += 24 + k.label.length * 8.6;
  }
  drawTopBar(ctx, ui, game);
}

// ---------- title / end ----------

function drawTitle(ctx, ui, game, time) {
  drawBackdrop(ctx, time, 'sea');
  drawHero(ctx, 250, 356, time, game);
  // a preview fan of cards and a lurking creature sell the game at a glance
  const preview = ['maelstrom', 'goldencompass', 'leviathan', 'stormheart'];
  preview.forEach((id, i) => {
    drawCard(ctx, { id, upgraded: i === 2 }, 850 + i * 118, 560 + Math.abs(i - 1.5) * 16, 138, (i - 1.5) * 0.09, {});
  });
  text(ctx, 'SALTBOUND ATLAS', W / 2, 138, 76, '#ffd166', 'center', 900, 'Georgia, serif');
  text(ctx, 'A roguelike deckbuilder on a flooded map', W / 2, 192, 27, INK, 'center', 700, 'Georgia, serif');
  wrapText(ctx,
    'You are the tide-cartographer. Build a deck of charts, read each creature\'s intent before it strikes, ' +
    'and sail a branching map of battles, markets and strange shores — every route ends at the Atlas Warden.',
    W / 2, 238, 820, 30, 20, DIM, 'center');
  button(ctx, ui, W / 2 - 170, 330, 340, 72, '⚓  Set Sail — New Run', 'newRun', null, { size: 27, fill: '#7c2410', hover: '#a03418' });
  text(ctx, 'Click cards to play them · 1–9 select · Space ends turn · M mutes', W / 2, 436, 18, DIM, 'center', 600);
  text(ctx, 'Energy, intents, relics, tonics, shops, events and a boss at the end of the chart.', W / 2, 466, 18, DIM, 'center', 600);
}

function drawEnd(ctx, ui, game, time, won) {
  drawBackdrop(ctx, time, won ? 'sea' : 'boss');
  panel(ctx, W / 2 - 380, 120, 760, 430, won ? '🌅 The Atlas Is Whole Again' : '🌊 The Sea Keeps Your Chart');
  const run = game.run;
  const lines = won
    ? ['The Warden bows, the waters settle, and every drowned road', 'rises shining from the flood. Your atlas is complete.']
    : ['Your boat drifts home without you, lantern still lit.', 'The map remembers where you fell. Chart it again.'];
  lines.forEach((l, i) => text(ctx, l, W / 2, 196 + i * 30, 20, INK, 'center', 600));
  const stats = [
    ['Floors charted', `${run.floor} / 10`],
    ['Creatures beaten', String(run.kills)],
    ['Cards in deck', String(run.deck.length)],
    ['Relics found', String(run.relics.length)],
    ['Gold aboard', String(run.gold)],
    ['Score', String(game.score)],
  ];
  stats.forEach(([label, value], i) => {
    const y = 286 + i * 34;
    text(ctx, label, W / 2 - 180, y, 20, DIM, 'left', 600);
    text(ctx, value, W / 2 + 180, y, 20, '#ffd166', 'right', 800);
  });
  button(ctx, ui, W / 2 - 160, 572, 320, 64, '⚓  Chart a New Run', 'newRun', null, { size: 24, fill: '#7c2410', hover: '#a03418' });
}

// ---------- room overlays ----------

function dimScene(ctx) {
  ctx.fillStyle = 'rgba(3,12,20,0.62)';
  ctx.fillRect(0, 0, W, H);
}

function drawReward(ctx, ui, game, time) {
  drawBackdrop(ctx, time, 'sea');
  drawHero(ctx, 220, 340, time, game);
  dimScene(ctx);
  const r = game.reward;
  panel(ctx, 300, 84, 760, 540, r.title || 'Spoils of the Tide');
  const spoils = [];
  if (r.gold) spoils.push(`🪙 +${r.gold} gold`);
  if (r.tonic) spoils.push(`${r.tonic.glyph} ${r.tonic.name}`);
  if (r.relic) spoils.push(`${r.relic.glyph} Relic: ${r.relic.name}`);
  if (spoils.length) text(ctx, spoils.join('    '), 680, 150, 21, '#ffd166', 'center', 800);
  text(ctx, 'Choose a card for your deck', 680, 190, 22, INK, 'center', 700);
  const n = r.cards.length;
  r.cards.forEach((inst, i) => {
    const cx = 680 + (i - (n - 1) / 2) * 196;
    const hover = ui.mouse.x > cx - 88 && ui.mouse.x < cx + 88 && ui.mouse.y > 250 && ui.mouse.y < 510;
    drawCard(ctx, inst, cx, hover ? 372 : 384, hover ? 182 : 172, 0, { selected: hover });
    ui.regions.push({ x: cx - 92, y: 240, w: 184, h: 280, action: 'rewardCard', data: i });
  });
  button(ctx, ui, 680 - 130, 548, 260, 54, 'Skip — take none', 'rewardSkip', null, { size: 20 });
  drawTopBar(ctx, ui, game);
}

function drawEvent(ctx, ui, game, time) {
  drawBackdrop(ctx, time, 'sea');
  drawHero(ctx, 220, 350, time, game);
  dimScene(ctx);
  const ev = game.event;
  panel(ctx, 360, 96, 720, 500, ev.title);
  wrapText(ctx, ev.body, 720, 176, 620, 30, 21, INK, 'center');
  if (ev.result) {
    wrapText(ctx, ev.result, 720, 300, 620, 32, 23, '#ffd166', 'center');
    button(ctx, ui, 720 - 130, 470, 260, 58, 'Sail on →', 'eventDone', null, { size: 22 });
  } else {
    ev.choices.forEach((choice, i) => {
      const y = 262 + i * 104;
      const afford = !choice.needsGold || game.run.gold >= choice.needsGold;
      button(ctx, ui, 450, y, 540, 88, '', 'eventChoice', i, { disabled: !afford, fill: '#0f3a4a', hover: '#17617a' });
      text(ctx, choice.label, 720, y + 28, 23, afford ? '#ffffff' : '#8fa3b0', 'center', 800);
      text(ctx, choice.detail, 720, y + 60, 18, afford ? DIM : '#6b7a85', 'center', 600);
    });
  }
  drawTopBar(ctx, ui, game);
}

function drawRest(ctx, ui, game, time) {
  drawBackdrop(ctx, time, 'sea');
  drawHero(ctx, 230, 350, time, game);
  dimScene(ctx);
  panel(ctx, 360, 110, 720, 470, '🔥 Safe Harbour');
  text(ctx, 'A quiet cove, a fire on the sand, time to mend.', 720, 178, 21, INK, 'center', 600);
  if (game.restDone) {
    text(ctx, game.restDone, 720, 300, 24, '#ffd166', 'center', 800);
    button(ctx, ui, 720 - 130, 440, 260, 58, 'Sail on →', 'roomDone', null, { size: 22 });
  } else if (game.upgrading) {
    text(ctx, 'Choose a card to upgrade', 720, 216, 22, '#ffd166', 'center', 800);
    drawDeckGrid(ctx, ui, game, 'upgradeCard', (inst) => !inst.upgraded);
  } else {
    const heal = Math.floor(game.run.maxHp * 0.3);
    button(ctx, ui, 470, 250, 500, 92, '', 'restHeal', null, { fill: '#0f3a4a', hover: '#17617a' });
    text(ctx, '🛌 Rest', 720, 282, 26, '#fff', 'center', 800);
    text(ctx, `Heal ${heal} HP (30% of max)`, 720, 316, 19, DIM, 'center', 600);
    button(ctx, ui, 470, 368, 500, 92, '', 'restUpgrade', null, { fill: '#0f3a4a', hover: '#17617a' });
    text(ctx, '🔨 Re-ink a Chart', 720, 400, 26, '#fff', 'center', 800);
    text(ctx, 'Upgrade one card in your deck', 720, 434, 19, DIM, 'center', 600);
  }
  drawTopBar(ctx, ui, game);
}

function drawDeckGrid(ctx, ui, game, action, filter) {
  // Cards the player can actually pick come first, keeping their deck index,
  // so a big deck never hides its upgradeable charts off the grid.
  const entries = game.run.deck
    .map((inst, index) => ({ inst, index, ok: !filter || filter(inst) }))
    .sort((a, b) => Number(b.ok) - Number(a.ok));
  const cols = 6;
  const w = 104;
  entries.slice(0, 18).forEach((entry, i) => {
    const cx = 720 + ((i % cols) - (cols - 1) / 2) * 116;
    const cy = 330 + Math.floor(i / cols) * 158;
    drawCard(ctx, entry.inst, cx, cy, w, 0, { dim: !entry.ok });
    if (entry.ok) {
      ui.regions.push({ x: cx - w / 2, y: cy - w * 0.71, w, h: w * 1.42, action, data: entry.index });
    }
  });
  if (entries.length > 18) text(ctx, `…and ${entries.length - 18} more`, 720, 330 + 3 * 158, 16, DIM, 'center', 600);
}

function drawShop(ctx, ui, game, time) {
  drawBackdrop(ctx, time, 'sea');
  dimScene(ctx);
  const shop = game.shop;
  panel(ctx, 170, 70, 940, 580, '🪙 Tide Market');
  text(ctx, `"Charts, relics, tonics — the tide provides, friend."   You have 🪙 ${game.run.gold}`, W / 2, 140, 20, INK, 'center', 600);
  shop.cards.forEach((item, i) => {
    const cx = 360 + i * 200;
    if (item.sold) {
      text(ctx, 'SOLD', cx, 330, 26, DIM, 'center', 800);
    } else {
      drawCard(ctx, item.inst, cx, 320, 158, 0, { dim: game.run.gold < item.price });
      ui.regions.push({ x: cx - 82, y: 200, w: 164, h: 240, action: 'shopCard', data: i });
      text(ctx, `🪙 ${item.price}`, cx, 452, 22, game.run.gold >= item.price ? '#ffd166' : '#e4572e', 'center', 800);
    }
  });
  // relic and tonic and removal service along the bottom
  const offers = [
    { item: shop.relic, action: 'shopRelic', glyph: shop.relic && shop.relic.relic.glyph, name: shop.relic && shop.relic.relic.name, sub: shop.relic && shop.relic.relic.text },
    { item: shop.tonic, action: 'shopTonic', glyph: shop.tonic && shop.tonic.tonic.glyph, name: shop.tonic && shop.tonic.tonic.name, sub: shop.tonic && shop.tonic.tonic.text },
    { item: shop.removal, action: 'shopRemove', glyph: '✂', name: 'Burn a Chart', sub: 'Remove a card from your deck' },
  ];
  offers.forEach((offer, i) => {
    const x = 250 + i * 300;
    const sold = !offer.item || offer.item.sold;
    button(ctx, ui, x, 492, 280, 96, '', offer.action, null, {
      disabled: sold || game.run.gold < offer.item.price, fill: '#0f3a4a', hover: '#17617a',
    });
    if (sold) {
      text(ctx, 'SOLD OUT', x + 140, 542, 20, DIM, 'center', 800);
    } else {
      text(ctx, `${offer.glyph} ${offer.name}`, x + 140, 522, 20, '#fff', 'center', 800);
      wrapText(ctx, offer.sub, x + 140, 548, 262, 20, 15, DIM, 'center');
      text(ctx, `🪙 ${offer.item.price}`, x + 140, 578, 18, '#ffd166', 'center', 800);
    }
  });
  if (game.removing) {
    dimScene(ctx);
    panel(ctx, 300, 120, 680, 480, '✂ Choose a card to remove');
    drawDeckGrid(ctx, ui, game, 'removeCard', null);
    button(ctx, ui, W / 2 - 110, 628, 220, 50, 'Cancel', 'cancelRemove', null, { size: 19 });
  } else {
    button(ctx, ui, W / 2 - 130, 664, 260, 48, 'Leave the market →', 'roomDone', null, { size: 19 });
  }
  drawTopBar(ctx, ui, game);
}

function drawTreasure(ctx, ui, game, time) {
  drawBackdrop(ctx, time, 'sea');
  drawHero(ctx, 240, 350, time, game);
  dimScene(ctx);
  panel(ctx, 400, 150, 640, 400, '💎 Sunken Cache');
  text(ctx, '💎', 720, 300, 96, '#fff', 'center');
  text(ctx, game.treasureText, 720, 392, 23, '#ffd166', 'center', 800);
  button(ctx, ui, 720 - 130, 460, 260, 58, 'Sail on →', 'roomDone', null, { size: 22 });
  drawTopBar(ctx, ui, game);
}

function drawDeckView(ctx, ui, game) {
  dimScene(ctx);
  panel(ctx, 190, 60, 900, 600, game.deckViewTitle || 'Your Deck');
  const list = game.deckViewList || game.run.deck;
  const cols = 7;
  const w = 104;
  list.slice(0, 21).forEach((inst, i) => {
    const cx = W / 2 + ((i % cols) - (cols - 1) / 2) * 118;
    const cy = 226 + Math.floor(i / cols) * 162;
    drawCard(ctx, inst, cx, cy, w, 0, {});
  });
  if (list.length > 21) text(ctx, `…and ${list.length - 21} more`, W / 2, 226 + 3 * 162, 17, DIM, 'center', 600);
  if (list.length === 0) text(ctx, 'Empty.', W / 2, 340, 24, DIM, 'center', 700);
  button(ctx, ui, W / 2 - 110, 664, 220, 48, 'Close (Esc)', 'closeDeck', null, { size: 19 });
}

// ---------- effects & dispatch ----------

function drawEffects(ctx, game) {
  for (const p of game.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of game.floaters) {
    ctx.globalAlpha = Math.min(1, f.life / 0.4);
    ctx.font = `900 ${f.size}px "Segoe UI", "Noto Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(3,12,20,0.85)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

export function drawGame(ctx, ui, game, time) {
  ui.regions = [];
  switch (game.screen) {
    case 'title': drawTitle(ctx, ui, game, time); break;
    case 'map': drawMap(ctx, ui, game, time); break;
    case 'combat': drawCombat(ctx, ui, game, time); break;
    case 'reward': drawReward(ctx, ui, game, time); break;
    case 'event': drawEvent(ctx, ui, game, time); break;
    case 'rest': drawRest(ctx, ui, game, time); break;
    case 'shop': drawShop(ctx, ui, game, time); break;
    case 'treasure': drawTreasure(ctx, ui, game, time); break;
    case 'victory': drawEnd(ctx, ui, game, time, true); break;
    case 'defeat': drawEnd(ctx, ui, game, time, false); break;
    default: drawTitle(ctx, ui, game, time);
  }
  if (game.deckView) drawDeckView(ctx, ui, game);
  drawEffects(ctx, game);
  if (game.muted) text(ctx, '🔇 muted (M)', W - 18, H - 20, 15, DIM, 'right', 600);
}
