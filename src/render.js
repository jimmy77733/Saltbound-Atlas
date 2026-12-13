// Rendering Saltbound Atlas on one canvas: a moonlit flooded atlas, a
// cartographer in a boat, creatures with readable intent bubbles, and a fan
// of chart-cards along the bottom. Every clickable thing registers a hit
// region in ui.regions as it is drawn, so input stays in main.js.

import { CARD_BY_ID, CARD_TYPES, RARITIES, RELICS, TONICS } from './data.js';
import { NODE_KINDS, nodePosition } from './map.js';
import { drawFx, drawShieldBubble, drawLightPillar, shakeOffset } from './fx.js';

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

  // moon and its halo, breathing slowly
  const moonX = 1090, moonY = 104;
  const haloR = 150 + Math.sin(time * 0.8) * 14;
  const halo = ctx.createRadialGradient(moonX, moonY, 10, moonX, moonY, haloR);
  halo.addColorStop(0, mood === 'boss' ? 'rgba(255,170,220,0.45)' : 'rgba(255,240,200,0.5)');
  halo.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(moonX - 180, moonY - 180, 360, 360);
  ctx.fillStyle = mood === 'boss' ? '#f3d9ec' : '#f7e8c3';
  ctx.beginPath(); ctx.arc(moonX, moonY, 42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(210,190,150,0.55)';
  ctx.beginPath(); ctx.arc(moonX - 14, moonY - 8, 9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(moonX + 16, moonY + 14, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(moonX + 4, moonY - 22, 5, 0, Math.PI * 2); ctx.fill();

  // boss mood: slow aurora ribbons over the drowned chart
  if (mood === 'boss') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let band = 0; band < 3; band++) {
      const grad = ctx.createLinearGradient(0, 40 + band * 46, 0, 150 + band * 46);
      grad.addColorStop(0, 'rgba(155,93,229,0)');
      grad.addColorStop(0.5, band === 1 ? 'rgba(239,71,111,0.16)' : 'rgba(76,201,240,0.14)');
      grad.addColorStop(1, 'rgba(155,93,229,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 40) {
        const y = 66 + band * 48 + Math.sin(x / 210 + time * 0.5 + band * 1.9) * 22;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      for (let x = W; x >= 0; x -= 40) {
        const y = 128 + band * 48 + Math.sin(x / 210 + time * 0.5 + band * 1.9) * 22;
        ctx.lineTo(x, y);
      }
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  // far mountain silhouettes, two parallax depths drifting at different rates
  ctx.fillStyle = 'rgba(10,38,58,0.55)';
  ridge(ctx, 448, 66, ((time * 3) % 480) - 480);
  ctx.fillStyle = 'rgba(7,28,44,0.8)';
  ridge(ctx, 458, 44, ((time * 6) % 560) - 560);

  // far islands
  ctx.fillStyle = 'rgba(6,24,38,0.9)';
  island(ctx, -40, 452, 360, 92);
  island(ctx, 330, 470, 300, 64);
  island(ctx, 760, 458, 420, 84);
  island(ctx, 1120, 474, 300, 58);
  // a tiny lighthouse blinking on the left island
  const blink = Math.pow(Math.max(0, Math.sin(time * 1.6)), 6);
  ctx.fillStyle = '#0a2a3e';
  ctx.fillRect(118, 372, 12, 34);
  ctx.fillStyle = `rgba(255,209,102,${0.25 + blink * 0.75})`;
  ctx.beginPath(); ctx.arc(124, 368, 5 + blink * 4, 0, Math.PI * 2); ctx.fill();
  if (blink > 0.15) {
    const beam = ctx.createLinearGradient(124, 368, 124 + 260, 368);
    beam.addColorStop(0, `rgba(255,209,102,${blink * 0.20})`);
    beam.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(124, 368);
    ctx.lineTo(384, 340 + Math.sin(time * 1.6) * 26);
    ctx.lineTo(384, 398 + Math.sin(time * 1.6) * 26);
    ctx.closePath(); ctx.fill();
  }

  // drifting fog bands between sky and sea
  for (let band = 0; band < 3; band++) {
    const fy = 396 + band * 30;
    const off = ((time * (9 + band * 5)) % 720) - 720;
    ctx.fillStyle = `rgba(184,216,228,${0.055 - band * 0.012})`;
    for (let x = off; x < W; x += 720) {
      ctx.beginPath();
      ctx.ellipse(x + 360, fy + Math.sin(time * 0.4 + band) * 4, 380, 17 - band * 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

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
  // moonlight path on the water, shimmering
  ctx.fillStyle = 'rgba(247,232,195,0.10)';
  ctx.beginPath();
  ctx.moveTo(moonX - 26, 452); ctx.lineTo(moonX + 26, 452);
  ctx.lineTo(moonX + 90, H); ctx.lineTo(moonX - 90, H);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,240,200,0.5)';
  for (let i = 0; i < 46; i++) {
    const gy = 458 + ((i * 53) % 240);
    const spread = 24 + (gy - 452) * 0.34;
    const gx = moonX + Math.sin(i * 12.9898) * spread;
    const tw = Math.max(0, Math.sin(time * 2.6 + i * 1.7));
    ctx.globalAlpha = tw * tw * 0.75;
    ctx.fillRect(gx - 5 - tw * 7, gy, 10 + tw * 14, 2);
  }
  ctx.globalAlpha = 1;
  // soft vignette to seat the scene
  const vig = ctx.createRadialGradient(W / 2, H / 2 - 40, 340, W / 2, H / 2, 860);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(2,8,14,0.5)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}

function ridge(ctx, baseY, peakH, offset) {
  ctx.beginPath();
  ctx.moveTo(offset, baseY);
  for (let x = offset; x < W + 480; x += 120) {
    const h = peakH * (0.45 + 0.55 * Math.abs(Math.sin((x - offset) / 173 + baseY)));
    ctx.lineTo(x + 60, baseY - h);
    ctx.lineTo(x + 120, baseY - h * 0.3);
  }
  ctx.lineTo(W + 480, baseY);
  ctx.closePath();
  ctx.fill();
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

// Damage ghost: the pale trail that lingers where HP just was, draining
// after the real bar. Keyed by bar position, which is stable per slot.
const hpGhosts = new Map();

function hpBar(ctx, x, y, w, hp, maxHp, block, time) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x, y, w, 22, 11); ctx.fill();
  const frac = Math.max(0, Math.min(1, hp / maxHp));
  const key = `${Math.round(x)},${Math.round(y)}`;
  let ghost = hpGhosts.get(key);
  if (!ghost || time === undefined) ghost = { frac, t: time || 0 };
  if (frac >= ghost.frac) ghost.frac = frac;
  else if (time !== undefined) {
    const dt = Math.max(0, Math.min(0.1, time - ghost.t));
    ghost.frac = Math.max(frac, ghost.frac - dt * 0.45);
  }
  ghost.t = time || 0;
  hpGhosts.set(key, ghost);
  if (ghost.frac > frac + 0.004) {
    ctx.fillStyle = 'rgba(255,214,165,0.85)';
    roundRect(ctx, x + 2, y + 2, Math.max(14, (w - 4) * ghost.frac), 18, 9); ctx.fill();
  }
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, frac > 0.35 ? '#2a9d8f' : '#e4572e');
  grad.addColorStop(1, frac > 0.35 ? '#57cc99' : '#f4a261');
  ctx.fillStyle = grad;
  if (frac > 0) { roundRect(ctx, x + 2, y + 2, Math.max(14, (w - 4) * frac), 18, 9); ctx.fill(); }
  // glossy top edge
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  if (frac > 0) { roundRect(ctx, x + 4, y + 3.5, Math.max(10, (w - 8) * frac), 6, 3); ctx.fill(); }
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

// Frame metals by rarity: starter slate, common bronze, uncommon silver,
// rare gold with a travelling sheen and corner gems.
const FRAME_METALS = {
  starter: { light: '#aebdd2', mid: '#7d8ca3', deep: '#46536b', gem: '#4cc9f0' },
  common: { light: '#e8b57e', mid: '#b0793f', deep: '#6e451c', gem: '#e4572e' },
  uncommon: { light: '#f2f7fa', mid: '#b9c9d6', deep: '#5f768c', gem: '#4361ee' },
  rare: { light: '#ffe9a8', mid: '#e9b949', deep: '#8a5d10', gem: '#ef476f' },
};

let frameTime = 0;

// Layered card art: painted sky and sea behind, a type-specific emblem
// treatment in the middle (burst rays for attacks, shield arcs for skills,
// a rotating rune ring for powers), sparkle in front.
function drawCardArt(ctx, def, type, x, y, w, h, time) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  ctx.save();
  roundRect(ctx, x, y, w, h, 9);
  ctx.clip();
  const sky = ctx.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, type.hue);
  sky.addColorStop(0.62, type.deep);
  sky.addColorStop(1, '#071826');
  ctx.fillStyle = sky;
  ctx.fillRect(x, y, w, h);
  // stars / embers in the painted sky
  for (let i = 0; i < 22; i++) {
    const sx = x + ((i * 47) % Math.max(10, w - 8)) + 4;
    const sy = y + ((i * 29) % Math.max(10, h * 0.55)) + 4;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 1.8 + i * 1.3));
    ctx.globalAlpha = tw * 0.8;
    ctx.fillStyle = def.type === 'attack' ? '#ffd9a0' : '#ffffff';
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  // moon with halo, top right
  const mx = x + w - 26, my = y + 22;
  const halo = ctx.createRadialGradient(mx, my, 2, mx, my, 34);
  halo.addColorStop(0, 'rgba(255,240,200,0.65)');
  halo.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(mx - 36, my - 36, 72, 72);
  ctx.fillStyle = '#fdf3d8';
  ctx.beginPath(); ctx.arc(mx, my, 10, 0, Math.PI * 2); ctx.fill();
  // distant island silhouettes
  ctx.fillStyle = 'rgba(4,18,28,0.55)';
  ctx.beginPath();
  ctx.moveTo(x, y + h * 0.72);
  ctx.quadraticCurveTo(x + w * 0.22, y + h * 0.52, x + w * 0.44, y + h * 0.72);
  ctx.lineTo(x, y + h * 0.72);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + w * 0.62, y + h * 0.74);
  ctx.quadraticCurveTo(x + w * 0.84, y + h * 0.56, x + w, y + h * 0.74);
  ctx.lineTo(x + w, y + h * 0.74);
  ctx.closePath(); ctx.fill();

  // type emblem treatment behind the glyph
  if (def.type === 'attack') {
    // sunburst rays, slowly turning
    ctx.save();
    ctx.translate(cx, cy - 4);
    ctx.rotate(time * 0.22);
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6);
      const ray = ctx.createLinearGradient(0, 0, 0, -h * 0.62);
      ray.addColorStop(0, 'rgba(255,214,120,0.5)');
      ray.addColorStop(1, 'rgba(255,214,120,0)');
      ctx.fillStyle = ray;
      ctx.beginPath();
      ctx.moveTo(-5, -h * 0.16); ctx.lineTo(0, -h * 0.62); ctx.lineTo(5, -h * 0.16);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // diagonal speed lines
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const ly = y + 14 + i * (h / 4.4);
      const lx = x + ((i * 53 + Math.floor(time * 60)) % Math.max(20, w));
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + 26, ly - 9); ctx.stroke();
    }
  } else if (def.type === 'skill') {
    // concentric shield arcs breathing outward
    for (let i = 0; i < 3; i++) {
      const r = h * (0.30 + i * 0.13) + Math.sin(time * 2 + i) * 2.5;
      ctx.strokeStyle = `rgba(168,230,220,${0.55 - i * 0.15})`;
      ctx.lineWidth = 3 - i * 0.6;
      ctx.beginPath();
      ctx.arc(cx, cy - 2, r, Math.PI * 0.95, Math.PI * 2.05);
      ctx.stroke();
    }
    const glow = ctx.createRadialGradient(cx, cy - 4, 4, cx, cy - 4, h * 0.55);
    glow.addColorStop(0, 'rgba(190,255,240,0.4)');
    glow.addColorStop(1, 'rgba(190,255,240,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x, y, w, h);
  } else {
    // power: rotating rune ring with orbiting motes
    ctx.save();
    ctx.translate(cx, cy - 4);
    ctx.strokeStyle = 'rgba(216,180,255,0.75)';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 6]);
    ctx.lineDashOffset = -time * 26;
    ctx.beginPath(); ctx.arc(0, 0, h * 0.42, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([3, 9]);
    ctx.lineDashOffset = time * 18;
    ctx.beginPath(); ctx.arc(0, 0, h * 0.52, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 0; i < 6; i++) {
      const a = time * 1.5 + i * (Math.PI / 3);
      const ox = Math.cos(a) * h * 0.47;
      const oy = Math.sin(a) * h * 0.47;
      const g = ctx.createRadialGradient(ox, oy, 0, ox, oy, 9);
      g.addColorStop(0, 'rgba(240,220,255,0.95)');
      g.addColorStop(1, 'rgba(155,93,229,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(ox, oy, 9, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    const glow = ctx.createRadialGradient(cx, cy - 4, 4, cx, cy - 4, h * 0.6);
    glow.addColorStop(0, 'rgba(200,160,255,0.38)');
    glow.addColorStop(1, 'rgba(200,160,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x, y, w, h);
  }

  // the emblem itself, floating with a soft shadow and glow
  const bob = Math.sin(time * 2.2 + (def.id.length % 5)) * 2.5;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 5;
  text(ctx, def.glyph, cx, cy - 4 + bob, h * 0.66, '#fff', 'center');
  ctx.restore();

  // foreground sea: layered wave crests over the art's foot
  for (let row = 0; row < 3; row++) {
    const baseY = y + h - 6 - row * 11;
    ctx.fillStyle = `rgba(6,32,48,${0.35 + row * 0.2})`;
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    for (let px = x; px <= x + w; px += 8) {
      ctx.lineTo(px, baseY + Math.sin(px / 20 + time * 2.4 + row * 1.8) * 3);
    }
    ctx.lineTo(x + w, y + h);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = `rgba(190,235,240,${0.5 - row * 0.12})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let px = x; px <= x + w; px += 8) {
      const py = baseY + Math.sin(px / 20 + time * 2.4 + row * 1.8) * 3;
      if (px === x) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  // sparkle glints
  for (let i = 0; i < 5; i++) {
    const sx = x + ((i * 61 + 18) % Math.max(16, w - 20));
    const sy = y + ((i * 37 + 12) % Math.max(16, h - 24));
    const tw = Math.max(0, Math.sin(time * 3 + i * 2.1));
    if (tw < 0.55) continue;
    ctx.globalAlpha = (tw - 0.55) * 1.8;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    const r = 4 + tw * 4;
    ctx.beginPath();
    ctx.moveTo(sx - r, sy); ctx.lineTo(sx + r, sy);
    ctx.moveTo(sx, sy - r); ctx.lineTo(sx, sy + r);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  // art window frame
  ctx.strokeStyle = 'rgba(43,33,24,0.65)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 9); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,247,224,0.35)';
  ctx.lineWidth = 1;
  roundRect(ctx, x + 2, y + 2, w - 4, h - 4, 7); ctx.stroke();
}

export function drawCard(ctx, inst, x, y, w, rot, opts) {
  const o = opts || {};
  const def = cardDef(inst);
  const type = CARD_TYPES[def.type];
  const rarity = RARITIES[def.rarity];
  const metal = FRAME_METALS[def.rarity] || FRAME_METALS.common;
  const time = o.time !== undefined ? o.time : frameTime;
  const h = w * 1.42;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot || 0);
  if (o.tilt) {
    // hover tilt: a cheap 3D lean toward the cursor
    ctx.transform(1, o.tilt.y * 0.06, o.tilt.x * 0.10, 1 - Math.abs(o.tilt.y) * 0.05, 0, 0);
  }
  if (o.shadow !== false) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    roundRect(ctx, -w / 2 + 6, -h / 2 + 11, w, h, 15); ctx.fill();
    if (o.selected || def.rarity === 'rare') {
      const glow = ctx.createRadialGradient(0, 0, w * 0.2, 0, 0, w * 0.95);
      glow.addColorStop(0, o.selected ? 'rgba(255,209,102,0.4)' : 'rgba(255,209,102,0.22)');
      glow.addColorStop(1, 'rgba(255,209,102,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(-w, -h * 0.75, w * 2, h * 1.5);
    }
  }
  // parchment body with speckle
  const body = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  body.addColorStop(0, '#fdf6e3');
  body.addColorStop(0.55, '#f3e5c3');
  body.addColorStop(1, '#e2cb9c');
  ctx.fillStyle = o.dim ? '#98a2ab' : body;
  roundRect(ctx, -w / 2, -h / 2, w, h, 15); ctx.fill();
  ctx.save();
  roundRect(ctx, -w / 2, -h / 2, w, h, 15); ctx.clip();
  ctx.fillStyle = 'rgba(150,116,64,0.16)';
  for (let i = 0; i < 26; i++) {
    const sx = -w / 2 + ((i * 53) % Math.max(12, w - 10)) + 5;
    const sy = -h / 2 + ((i * 89) % Math.max(12, h - 10)) + 5;
    ctx.fillRect(sx, sy, 2.2, 2.2);
  }
  ctx.restore();
  // rarity metal frame: dark seat, metal band, bright top edge
  ctx.strokeStyle = metal.deep;
  ctx.lineWidth = 6;
  roundRect(ctx, -w / 2 + 2, -h / 2 + 2, w - 4, h - 4, 13); ctx.stroke();
  const frameGrad = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  frameGrad.addColorStop(0, metal.light);
  frameGrad.addColorStop(0.45, metal.mid);
  frameGrad.addColorStop(0.75, metal.deep);
  frameGrad.addColorStop(1, metal.light);
  ctx.strokeStyle = o.selected ? '#ffd166' : frameGrad;
  ctx.lineWidth = o.selected ? 5 : 3.6;
  roundRect(ctx, -w / 2 + 2, -h / 2 + 2, w - 4, h - 4, 13); ctx.stroke();
  ctx.strokeStyle = type.deep;
  ctx.lineWidth = 1.4;
  roundRect(ctx, -w / 2 + 8, -h / 2 + 8, w - 16, h - 16, 10); ctx.stroke();
  // corner gems on uncommon and rare
  if (def.rarity === 'uncommon' || def.rarity === 'rare') {
    for (const [gx, gy] of [[-w / 2 + 9, -h / 2 + 9], [w / 2 - 9, -h / 2 + 9], [-w / 2 + 9, h / 2 - 9], [w / 2 - 9, h / 2 - 9]]) {
      const g = ctx.createRadialGradient(gx - 2, gy - 2, 0, gx, gy, 7);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.45, metal.gem);
      g.addColorStop(1, metal.deep);
      ctx.fillStyle = g;
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-4.4, -4.4, 8.8, 8.8);
      ctx.restore();
    }
  }

  // name banner with a gold rule under it
  const banner = ctx.createLinearGradient(0, -h / 2 + 8, 0, -h / 2 + 8 + w * 0.24);
  banner.addColorStop(0, type.hue);
  banner.addColorStop(1, type.deep);
  ctx.fillStyle = banner;
  roundRect(ctx, -w / 2 + 8, -h / 2 + 8, w - 16, w * 0.24, 9); ctx.fill();
  ctx.fillStyle = metal.mid;
  ctx.fillRect(-w / 2 + 14, -h / 2 + 8 + w * 0.24 - 3, w - 28, 2.4);
  const name = def.name + (inst.upgraded ? '+' : '');
  let nameSize = w * 0.105;
  ctx.font = `800 ${nameSize}px Georgia, serif`;
  while (ctx.measureText(name).width > w - 76 && nameSize > 10) {
    nameSize -= 1;
    ctx.font = `800 ${nameSize}px Georgia, serif`;
  }
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 3;
  ctx.shadowOffsetY = 1.5;
  text(ctx, name, 13, -h / 2 + 8 + w * 0.125, nameSize,
    inst.upgraded ? '#ffe9a8' : '#fff7e0', 'center', 800, 'Georgia, serif');
  ctx.restore();

  // cost gem: faceted octagon with a hot core
  const cost = o.cost !== undefined ? o.cost : def.cost;
  const gx = -w / 2 + 21, gy = -h / 2 + 21, gr = w * 0.125;
  ctx.save();
  ctx.translate(gx, gy);
  ctx.shadowColor = o.affordable === false ? 'transparent' : 'rgba(255,183,3,0.8)';
  ctx.shadowBlur = 12;
  const gem = ctx.createRadialGradient(-gr * 0.35, -gr * 0.4, 1, 0, 0, gr);
  if (o.affordable === false) {
    gem.addColorStop(0, '#aeb9c2'); gem.addColorStop(1, '#5d6b76');
  } else {
    gem.addColorStop(0, '#fff3c4'); gem.addColorStop(0.45, '#ffb703'); gem.addColorStop(1, '#c26a00');
  }
  ctx.fillStyle = gem;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const px = Math.cos(a) * gr, py = Math.sin(a) * gr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#7c4a03'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const px = Math.cos(a) * gr * 0.68, py = Math.sin(a) * gr * 0.68;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.arc(-gr * 0.36, -gr * 0.42, gr * 0.16, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  text(ctx, String(cost), gx, gy + 1, w * 0.145, '#3a2403', 'center', 900);

  // layered art window
  const artY = -h / 2 + w * 0.34;
  const artH = w * 0.52;
  drawCardArt(ctx, def, type, -w / 2 + 12, artY, w - 24, artH, time);

  // type ribbon with notched tails
  const ribbonW = w * 0.78;
  const ry = artY + artH - 11;
  ctx.fillStyle = type.deep;
  ctx.beginPath();
  ctx.moveTo(-ribbonW / 2 - 14, ry + 3); ctx.lineTo(-ribbonW / 2, ry + 3);
  ctx.lineTo(-ribbonW / 2, ry + 19); ctx.lineTo(-ribbonW / 2 - 14, ry + 19);
  ctx.lineTo(-ribbonW / 2 - 7, ry + 11);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(ribbonW / 2 + 2, ry + 3); ctx.lineTo(ribbonW / 2 + 16, ry + 3);
  ctx.lineTo(ribbonW / 2 + 9, ry + 11); ctx.lineTo(ribbonW / 2 + 16, ry + 19);
  ctx.lineTo(ribbonW / 2 + 2, ry + 19);
  ctx.closePath(); ctx.fill();
  const ribbon = ctx.createLinearGradient(0, ry, 0, ry + 22);
  ribbon.addColorStop(0, type.hue);
  ribbon.addColorStop(1, type.deep);
  ctx.fillStyle = ribbon;
  roundRect(ctx, -ribbonW / 2 - 6, ry, ribbonW, 22, 10); ctx.fill();
  ctx.strokeStyle = metal.mid;
  ctx.lineWidth = 1.4;
  roundRect(ctx, -ribbonW / 2 - 6, ry, ribbonW, 22, 10); ctx.stroke();
  text(ctx, `${type.label} · ${rarity.label}`, -6, ry + 12, 12.5, '#ffffff', 'center', 800);

  // rules text on the parchment
  wrapText(ctx, cardText(inst), -6, artY + artH + 28, w - 48, w * 0.115, Math.max(13, w * 0.096), '#2b2118', 'center');

  // rare sheen: a band of light sweeping the whole card every few seconds
  if (def.rarity === 'rare' && !o.dim) {
    const sweep = ((time * 0.28 + (def.id.length % 7) * 0.17) % 1.6) - 0.3;
    if (sweep > -0.25 && sweep < 1.25) {
      ctx.save();
      roundRect(ctx, -w / 2, -h / 2, w, h, 15);
      ctx.clip();
      ctx.translate(-w / 2 + sweep * w * 1.7, 0);
      ctx.rotate(0.5);
      const sheen = ctx.createLinearGradient(-w * 0.22, 0, w * 0.22, 0);
      sheen.addColorStop(0, 'rgba(255,255,255,0)');
      sheen.addColorStop(0.5, 'rgba(255,246,214,0.4)');
      sheen.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(-w * 0.22, -h, w * 0.44, h * 2);
      ctx.restore();
    }
  }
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

  // block reads as a shield dome over boat and cartographer alike
  if (game.screen === 'combat' && game.combat && game.combat.playerBlock > 0) {
    drawShieldBubble(ctx, x + 6, y - 34 + bob, 158, time, '#7fd4ff');
  }
  // brine dripping off the hull when the cartographer is poisoned
  if (game.screen === 'combat' && game.combat && game.combat.playerBrine > 0) {
    for (let i = 0; i < 7; i++) {
      const phase = (time * 0.6 + i / 7) % 1;
      const bx = x + Math.sin(i * 5.1) * 84;
      const by = y + 92 - phase * 130;
      ctx.globalAlpha = (1 - phase) * 0.85;
      ctx.strokeStyle = '#06d6a0';
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(bx, by, 3 + phase * 4.5, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // name, hp and statuses under the boat
  const c = game.combat;
  text(ctx, 'The Tide-Cartographer', x, y + 128, 19, INK, 'center', 800, 'Georgia, serif');
  hpBar(ctx, x - 105, y + 142, 210, game.run.hp, game.run.maxHp, c ? c.playerBlock : 0, time);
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
  // attack lunge: the creature surges toward the boat and falls back
  const lunge = enemy.lunge > 0 ? Math.sin(Math.min(1, enemy.lunge) * Math.PI) * -64 : 0;
  // elite and boss auras, so danger reads before the name does
  if (enemy.elite || enemy.boss) {
    const auraR = 150 * s + Math.sin(time * 2.6) * 9;
    const aura = ctx.createRadialGradient(x, y, 20, x, y, auraR);
    aura.addColorStop(0, enemy.boss ? 'rgba(255,170,60,0.34)' : 'rgba(180,110,255,0.30)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = aura;
    ctx.fillRect(x - auraR, y - auraR, auraR * 2, auraR * 2);
    ctx.restore();
  }
  ctx.save();
  ctx.translate(x + shakeX + lunge, y + bob);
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
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 6;
  text(ctx, enemy.glyph, 0, -2, 112, '#fff', 'center');
  ctx.restore();
  // brine bubbles fizzing off a poisoned creature
  if (enemy.brine > 0) {
    for (let i = 0; i < 9; i++) {
      const phase = (time * 0.55 + i / 9) % 1;
      const bx = Math.sin(i * 7.3) * 58 + Math.sin(time * 5 + i) * 5;
      const by = 66 - phase * 150;
      ctx.globalAlpha = (1 - phase) * 0.85;
      ctx.strokeStyle = '#06d6a0';
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(bx, by, 3 + phase * 5, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(190,255,230,0.9)';
      ctx.beginPath(); ctx.arc(bx - 2, by - 2, 1.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // block reads as a shield dome over the whole creature
  if (enemy.block > 0) {
    drawShieldBubble(ctx, x + lunge, y + bob - 6, 112 * s, time, '#7fd4ff');
  }
  // exposed: a rotating target reticle marks the weak point
  if (enemy.exposed > 0) {
    ctx.save();
    ctx.translate(x + lunge, y + bob - 8);
    ctx.rotate(time * 1.4);
    ctx.strokeStyle = 'rgba(239,71,111,0.9)';
    ctx.lineWidth = 3;
    ctx.setLineDash([16, 12]);
    ctx.beginPath(); ctx.arc(0, 0, 96 * s, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, -108 * s); ctx.lineTo(0, -88 * s);
      ctx.stroke();
    }
    ctx.restore();
  }

  // intent bubble: what it will do next, readable before it lands.
  // Attack intents throb so the threat pulls the eye.
  const intent = enemy.intentLabel;
  ctx.font = '800 19px "Segoe UI", "Noto Sans", sans-serif';
  const iw = ctx.measureText(intent).width + 44;
  const pulse = enemy.intentKind === 'attack' ? 1 + Math.sin(time * 5.2 + index) * 0.045 : 1;
  ctx.save();
  ctx.translate(x, y - 104 * s - 34 + bob);
  ctx.scale(pulse, pulse);
  ctx.translate(-x, -(y - 104 * s - 34 + bob));
  const ix = x - iw / 2, iy = y - 104 * s - 54 + bob;
  if (enemy.intentKind === 'attack') {
    const glow = ctx.createRadialGradient(x, iy + 20, 6, x, iy + 20, iw * 0.72);
    glow.addColorStop(0, 'rgba(255,110,60,0.4)');
    glow.addColorStop(1, 'rgba(255,110,60,0)');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = glow;
    ctx.fillRect(x - iw * 0.75, iy - 26, iw * 1.5, 96);
    ctx.restore();
  }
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
  ctx.restore();

  text(ctx, enemy.name, x, y + 112 * s + 8, 20, INK, 'center', 800, 'Georgia, serif');
  hpBar(ctx, x - 88, y + 112 * s + 20, 176, enemy.hp, enemy.maxHp, enemy.block, time);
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

// Where a hand card sits, shared with main.js so a played card can fly
// from exactly the spot it was clicked.
export function handCardPos(count, i) {
  const cardW = count > 7 ? 126 : 142;
  const spread = Math.min(600, Math.max(0, count - 1) * 118);
  const t = count === 1 ? 0.5 : i / (count - 1);
  return {
    x: W / 2 - spread / 2 + t * spread,
    y: 606 + Math.abs(t - 0.5) * 22,
    w: cardW,
    rot: (t - 0.5) * 0.14,
    t,
  };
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
    text(ctx, c.message, W / 2 - 110, 96, 20, INK, 'center', 700);
  }
  text(ctx, `Turn ${c.turn}`, W / 2, 74, 17, DIM, 'center', 700);

  // energy orb: a glass sphere of liquid light, level = energy left,
  // surface wobbling, bubbles rising, rim glowing when full
  const ex = 118, ey = 612;
  const frac = c.maxEnergy > 0 ? c.energy / c.maxEnergy : 0;
  if (frac >= 0.99) {
    const glow = ctx.createRadialGradient(ex, ey, 20, ex, ey, 84);
    glow.addColorStop(0, 'rgba(255,183,3,0.45)');
    glow.addColorStop(1, 'rgba(255,183,3,0)');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = glow;
    ctx.fillRect(ex - 86, ey - 86, 172, 172);
    ctx.restore();
  }
  ctx.save();
  ctx.beginPath(); ctx.arc(ex, ey, 48, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = 'rgba(58,36,3,0.88)';
  ctx.fillRect(ex - 48, ey - 48, 96, 96);
  const levelY = ey + 48 - frac * 96;
  const liquid = ctx.createLinearGradient(0, levelY, 0, ey + 48);
  liquid.addColorStop(0, '#ffd166');
  liquid.addColorStop(0.35, '#ffb703');
  liquid.addColorStop(1, '#c26a00');
  ctx.fillStyle = liquid;
  ctx.beginPath();
  ctx.moveTo(ex - 48, ey + 48);
  for (let px = ex - 48; px <= ex + 48; px += 6) {
    ctx.lineTo(px, levelY + Math.sin(px / 17 + time * 4.2) * 3.4);
  }
  ctx.lineTo(ex + 48, ey + 48);
  ctx.closePath(); ctx.fill();
  // bright surface line
  ctx.strokeStyle = 'rgba(255,243,196,0.9)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let px = ex - 48; px <= ex + 48; px += 6) {
    const py = levelY + Math.sin(px / 17 + time * 4.2) * 3.4;
    if (px === ex - 48) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  // rising bubbles in the liquid
  for (let i = 0; i < 8; i++) {
    const phase = (time * 0.5 + i / 8) % 1;
    const bx = ex + Math.sin(i * 9.7) * 32;
    const by = ey + 42 - phase * Math.max(8, frac * 88);
    if (by < levelY + 4) continue;
    ctx.globalAlpha = (1 - phase) * 0.8;
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(bx, by, 2 + phase * 3.4, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(ex, ey, 48, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(124,74,3,0.85)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(ex, ey, 52, 0, Math.PI * 2); ctx.stroke();
  // glass highlight
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.ellipse(ex - 19, ey - 27, 15, 7, -0.7, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 4;
  text(ctx, `${c.energy}/${c.maxEnergy}`, ex, ey + 2, 30, '#ffffff', 'center', 900);
  ctx.restore();
  text(ctx, 'ENERGY', ex, ey + 62, 15, '#ffd166', 'center', 800);

  drawPile(ctx, ui, 188, 548, c.drawPile.length, 'Draw pile', 'viewDraw', '#14555e');
  drawPile(ctx, ui, 1006, 548, c.discardPile.length, 'Discard', 'viewDiscard', '#5e2a4e');

  // hand of cards, fanned clear of the piles and the bottom edge
  const hand = c.hand;
  const n = hand.length;
  hand.forEach((inst, i) => {
    const pos = handCardPos(n, i);
    const cardW = pos.w;
    const cx = pos.x;
    const rot = pos.rot;
    const hovered = ui.hoverCard === i;
    const selected = c.selected === i;
    const lift = selected ? 58 : hovered ? 34 : 0;
    const cy = pos.y - lift;
    const cost = cardCost(inst, game);
    const affordable = cost <= c.energy && !c.busy;
    const tilt = hovered || selected
      ? {
        x: Math.max(-1, Math.min(1, (ui.mouse.x - cx) / (cardW / 2))),
        y: Math.max(-1, Math.min(1, (ui.mouse.y - cy) / (cardW * 0.71))),
      }
      : null;
    drawCard(ctx, inst, cx, cy, hovered || selected ? cardW * 1.14 : cardW, selected ? 0 : rot, {
      cost, affordable, selected, dim: !affordable, tilt, time,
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
  // parchment chart: warm paper, speckle, torn-edge shading, compass rose
  const paper = ctx.createLinearGradient(0, 66, 0, 694);
  paper.addColorStop(0, 'rgba(243,229,195,0.16)');
  paper.addColorStop(0.5, 'rgba(230,205,160,0.10)');
  paper.addColorStop(1, 'rgba(200,168,116,0.14)');
  ctx.fillStyle = paper;
  roundRect(ctx, 190, 66, 900, 628, 26); ctx.fill();
  ctx.save();
  roundRect(ctx, 190, 66, 900, 628, 26); ctx.clip();
  ctx.fillStyle = 'rgba(255,240,200,0.10)';
  for (let i = 0; i < 130; i++) {
    const sx = 200 + ((i * 167) % 880);
    const sy = 76 + ((i * 113) % 608);
    ctx.fillRect(sx, sy, 2.4, 2.4);
  }
  // faint coastline blobs, like landmasses under the routes
  ctx.fillStyle = 'rgba(120,160,140,0.13)';
  for (const [bx, by, br] of [[330, 250, 110], [930, 330, 130], [560, 560, 120], [820, 160, 84]]) {
    ctx.beginPath();
    for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.5) {
      const rr = br * (0.78 + 0.22 * Math.sin(a * 3 + bx));
      const px = bx + Math.cos(a) * rr;
      const py = by + Math.sin(a) * rr * 0.62;
      if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
  }
  // compass rose watermark, turning very slowly
  ctx.save();
  ctx.translate(952, 196);
  ctx.rotate(time * 0.03);
  ctx.globalAlpha = 0.30;
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = i % 2 ? '#a8dadc' : '#ffd166';
    const len = i % 2 ? 34 : 56;
    ctx.beginPath();
    ctx.moveTo(0, -len); ctx.lineTo(7, 0); ctx.lineTo(-7, 0);
    ctx.closePath(); ctx.fill();
  }
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd166'; ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,209,102,0.55)';
  ctx.lineWidth = 2;
  roundRect(ctx, 190, 66, 900, 628, 26); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,209,102,0.25)';
  roundRect(ctx, 198, 74, 884, 612, 22); ctx.stroke();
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
      // live routes flow toward the room you can sail to
      ctx.setLineDash(live ? [10, 8] : [7, 7]);
      ctx.lineDashOffset = live ? -time * 42 : 0;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;
    }
  }
  for (const node of run.map.nodes) {
    const p = nodePosition(node, W, H);
    const kind = NODE_KINDS[node.kind];
    const isReachable = reachable.has(node.id);
    const isCurrent = run.currentNodeId === node.id;
    const r = node.kind === 'boss' ? 33 : 23;
    if (isReachable) {
      // twin sonar rings rolling outward from a room you can reach
      for (let ringI = 0; ringI < 2; ringI++) {
        const phase = (time * 0.9 + ringI * 0.5) % 1;
        ctx.strokeStyle = `rgba(255,209,102,${(1 - phase) * 0.85})`;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(p.x, p.y, r + 4 + phase * 17, 0, Math.PI * 2); ctx.stroke();
      }
      const halo = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, r + 26);
      halo.addColorStop(0, 'rgba(255,209,102,0.4)');
      halo.addColorStop(1, 'rgba(255,209,102,0)');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = halo;
      ctx.fillRect(p.x - r - 28, p.y - r - 28, (r + 28) * 2, (r + 28) * 2);
      ctx.restore();
    }
    if (node.kind === 'boss') {
      const aura = ctx.createRadialGradient(p.x, p.y, 6, p.x, p.y, 74 + Math.sin(time * 2.4) * 8);
      aura.addColorStop(0, 'rgba(239,71,111,0.42)');
      aura.addColorStop(1, 'rgba(239,71,111,0)');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = aura;
      ctx.fillRect(p.x - 84, p.y - 84, 168, 168);
      ctx.restore();
    }
    // medallion: shaded disc, metal rim, kind-coloured inner ring
    const disc = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, 3, p.x, p.y, r);
    if (node.visited) { disc.addColorStop(0, '#2a7d8c'); disc.addColorStop(1, '#0f3a4a'); }
    else if (isReachable) { disc.addColorStop(0, '#e8a33d'); disc.addColorStop(1, '#7c4a03'); }
    else { disc.addColorStop(0, '#16405c'); disc.addColorStop(1, 'rgba(8,32,48,0.95)'); }
    ctx.fillStyle = disc;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = isCurrent ? '#ffffff' : kind.color;
    ctx.lineWidth = isCurrent ? 4 : 2.5;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,247,224,0.4)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(p.x, p.y, r - 4.5, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(p.x - r * 0.36, p.y - r * 0.48, r * 0.3, r * 0.13, -0.7, 0, Math.PI * 2); ctx.fill();
    if (isCurrent) {
      // your boat, bobbing on the room you occupy
      const bobY = Math.sin(time * 3) * 2.5;
      text(ctx, '⛵', p.x, p.y - r - 13 + bobY, 21, '#fff', 'center');
    }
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
  ctx.save();
  ctx.shadowColor = 'rgba(255,183,3,0.55)';
  ctx.shadowBlur = 26 + Math.sin(time * 1.7) * 7;
  text(ctx, 'SALTBOUND ATLAS', W / 2, 138, 76, '#ffd166', 'center', 900, 'Georgia, serif');
  ctx.restore();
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

function drawEffects(ctx, game, time) {
  if (game.fx) drawFx(ctx, game.fx, drawCard, time);
  for (const f of game.floaters) {
    // pop in oversized, settle, then fade — damage numbers with a punch
    const age = 1.15 - f.life;
    const pop = age < 0.16 ? 1 + (0.16 - age) * 2.6 : 1;
    ctx.globalAlpha = Math.min(1, f.life / 0.4);
    ctx.font = `900 ${Math.round(f.size * pop)}px "Segoe UI", "Noto Sans", sans-serif`;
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
  frameTime = time;
  ui.regions = [];
  // screen shake wraps the whole scene; hit regions ride along closely
  // enough that clicks still land during the brief tremor
  const shake = game.fx ? shakeOffset(game.fx, time) : { x: 0, y: 0 };
  ctx.save();
  ctx.translate(shake.x, shake.y);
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
  ctx.restore();
  drawEffects(ctx, game, time);
  // hurt vignette: red edges closing in when the cartographer is hit
  if (game.fx && game.fx.flash > 0.02) {
    const hurt = ctx.createRadialGradient(W / 2, H / 2, 260, W / 2, H / 2, 780);
    hurt.addColorStop(0, 'rgba(180,20,30,0)');
    hurt.addColorStop(1, `rgba(180,20,30,${game.fx.flash * 0.55})`);
    ctx.fillStyle = hurt;
    ctx.fillRect(0, 0, W, H);
  }
  // boss entrance: the sea dims and a pillar of light crowns the Warden
  if (game.fx && game.fx.bossIntro > 0 && game.screen === 'combat') {
    const t = game.fx.bossIntro;
    const fade = Math.min(1, t / 0.5, (1.9 - t) / 0.4 + 0.2);
    ctx.fillStyle = `rgba(8,2,16,${0.55 * fade})`;
    ctx.fillRect(0, 0, W, H);
    drawLightPillar(ctx, 880, 470, 520, 90, 'rgba(255,190,90,0.85)', 0.5 * fade);
    ctx.globalAlpha = fade;
    text(ctx, game.fx.bossName, W / 2, 196, 58, '#ffd166', 'center', 900, 'Georgia, serif');
    text(ctx, 'the last page of the atlas', W / 2, 244, 22, '#f4ead5', 'center', 700, 'Georgia, serif');
    ctx.globalAlpha = 1;
  }
  if (game.muted) text(ctx, '🔇 muted (M)', W - 18, H - 20, 15, DIM, 'right', 600);
}
