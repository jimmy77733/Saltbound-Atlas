// Procedural juice for Saltbound Atlas: sparks, slash arcs, shockwave
// rings, shield bubbles, confetti and flying cards, all drawn on the same
// canvas with plain 2D paths. The look is inspired by sprite-effect packs
// (bright cores, additive glow, fast decay) but every shape here is code —
// no images, no network, nothing to license.
//
// main.js spawns effects when rules resolve; render.js calls drawFx once
// per frame on top of the scene. Nothing here touches game state.

export function makeFx() {
  return {
    parts: [],      // particles of every flavour
    rings: [],      // expanding shockwave circles
    slashes: [],    // crescent slash arcs
    flyers: [],     // cards flying from hand to target
    shake: 0,       // screen shake energy, decays fast
    flash: 0,       // red hurt vignette strength
    bossIntro: 0,   // seconds left of the boss entrance
    bossName: '',
    victoryT: 0,    // time spent on the victory screen (confetti clock)
  };
}

const rand = (lo, hi) => lo + Math.random() * (hi - lo);

function add(fx, p) {
  if (fx.parts.length < 900) fx.parts.push(p);
}

// A spray of bright sparks with gravity — the workhorse hit effect.
export function sparks(fx, x, y, color, count, speed) {
  for (let i = 0; i < (count || 16); i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = rand(0.3, 1) * (speed || 260);
    add(fx, {
      kind: 'spark', x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 70,
      r: rand(1.6, 3.6), color, life: rand(0.35, 0.75), maxLife: 0.75, grav: 520,
    });
  }
}

// Soft round glow motes that drift up — healing, magic, ambience.
export function motes(fx, x, y, color, count, spread) {
  for (let i = 0; i < (count || 14); i++) {
    add(fx, {
      kind: 'mote',
      x: x + rand(-1, 1) * (spread || 46), y: y + rand(-8, 26),
      vx: rand(-16, 16), vy: rand(-95, -45),
      r: rand(3, 8), color, life: rand(0.7, 1.4), maxLife: 1.4, grav: -30,
    });
  }
}

// Bubbles that wobble upward — brine (poison) and shield shimmer.
export function bubbles(fx, x, y, color, count, spread) {
  for (let i = 0; i < (count || 10); i++) {
    add(fx, {
      kind: 'bubble',
      x: x + rand(-1, 1) * (spread || 52), y: y + rand(-6, 34),
      vx: rand(-10, 10), vy: rand(-80, -40),
      r: rand(2.5, 6.5), color, life: rand(0.6, 1.2), maxLife: 1.2, grav: -60,
      wob: rand(0, Math.PI * 2),
    });
  }
}

// Tumbling shards — death bursts, shattered block, treasure.
export function shards(fx, x, y, color, count) {
  for (let i = 0; i < (count || 18); i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = rand(90, 340);
    add(fx, {
      kind: 'shard', x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 150,
      r: rand(3, 7), color, life: rand(0.5, 1.0), maxLife: 1.0, grav: 640,
      rot: rand(0, Math.PI * 2), vr: rand(-9, 9),
    });
  }
}

// Falling confetti ribbons and gold dust for the victory screen.
export function confetti(fx, w) {
  const colors = ['#ffd166', '#ef476f', '#06d6a0', '#4cc9f0', '#f4ead5', '#ffb703'];
  for (let i = 0; i < 7; i++) {
    add(fx, {
      kind: 'confetti',
      x: rand(0, w), y: rand(-40, -6),
      vx: rand(-26, 26), vy: rand(70, 150),
      r: rand(4, 7), color: colors[(Math.random() * colors.length) | 0],
      life: rand(2.4, 3.6), maxLife: 3.6, grav: 26,
      rot: rand(0, Math.PI * 2), vr: rand(-6, 6), wob: rand(0, Math.PI * 2),
    });
  }
}

export function goldDust(fx, x, y, count) {
  for (let i = 0; i < (count || 22); i++) {
    add(fx, {
      kind: 'mote',
      x: x + rand(-130, 130), y: y + rand(-30, 60),
      vx: rand(-22, 22), vy: rand(-70, -25),
      r: rand(1.8, 4.2), color: '#ffd166', life: rand(0.8, 1.8), maxLife: 1.8, grav: -16,
    });
  }
}

// Expanding ring with a bright rim — impacts, pulses, power activations.
export function ring(fx, x, y, color, maxR, width) {
  fx.rings.push({ x, y, color, r: 8, maxR: maxR || 120, width: width || 6, life: 0.45, maxLife: 0.45 });
}

// A crescent slash across a target, angled at random like a claw swipe.
export function slash(fx, x, y, color, size) {
  fx.slashes.push({
    x, y, color: color || '#ffffff', size: size || 96,
    angle: rand(-0.9, -0.35) + (Math.random() < 0.5 ? 0 : Math.PI * 0.82),
    life: 0.28, maxLife: 0.28,
  });
}

// Full explosion: flash core, sparks, shards and a ring together.
export function explosion(fx, x, y, color, big) {
  add(fx, { kind: 'flash', x, y, vx: 0, vy: 0, r: big ? 92 : 58, color: '#fff3d6', life: 0.22, maxLife: 0.22, grav: 0 });
  sparks(fx, x, y, color, big ? 42 : 24, big ? 420 : 300);
  sparks(fx, x, y, '#ffd166', big ? 22 : 12, big ? 320 : 230);
  shards(fx, x, y, color, big ? 22 : 12);
  ring(fx, x, y, color, big ? 170 : 110, big ? 9 : 6);
  fx.shake = Math.min(1, fx.shake + (big ? 0.85 : 0.45));
}

// A card image flying from the hand to its target along a little arc,
// shedding a trail. drawCard is passed in so fx.js stays render-agnostic.
export function flyCard(fx, inst, x0, y0, x1, y1, color) {
  fx.flyers.push({
    inst, x0, y0, x1, y1, color: color || '#ffd166',
    t: 0, dur: 0.42, spin: rand(-0.5, 0.5),
  });
}

export function updateFx(fx, dt) {
  for (const p of fx.parts) {
    p.life -= dt;
    p.vy += (p.grav || 0) * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'bubble' || p.kind === 'confetti') {
      p.wob += dt * 7;
      p.x += Math.sin(p.wob) * 34 * dt;
    }
    if (p.vr) p.rot += p.vr * dt;
    if (p.kind === 'spark') { p.vx *= 1 - 2.4 * dt; }
  }
  fx.parts = fx.parts.filter((p) => p.life > 0);
  for (const r of fx.rings) {
    r.life -= dt;
    const t = 1 - Math.max(0, r.life) / r.maxLife;
    r.r = 8 + (r.maxR - 8) * (1 - (1 - t) * (1 - t));
  }
  fx.rings = fx.rings.filter((r) => r.life > 0);
  for (const s of fx.slashes) s.life -= dt;
  fx.slashes = fx.slashes.filter((s) => s.life > 0);
  for (const f of fx.flyers) {
    f.t += dt / f.dur;
    const t = Math.min(1, f.t);
    const e = 1 - (1 - t) * (1 - t);
    const x = f.x0 + (f.x1 - f.x0) * e;
    const y = f.y0 + (f.y1 - f.y0) * e - Math.sin(t * Math.PI) * 90;
    add(fx, {
      kind: 'mote', x, y, vx: rand(-24, 24), vy: rand(-10, 40),
      r: rand(2.5, 5.5), color: f.color, life: rand(0.3, 0.55), maxLife: 0.55, grav: 0,
    });
  }
  fx.flyers = fx.flyers.filter((f) => f.t < 1);
  fx.shake = Math.max(0, fx.shake - dt * 2.6);
  fx.flash = Math.max(0, fx.flash - dt * 2.2);
  if (fx.bossIntro > 0) fx.bossIntro -= dt;
}

export function shakeOffset(fx, time) {
  if (fx.shake <= 0.01) return { x: 0, y: 0 };
  const m = fx.shake * fx.shake * 15;
  return {
    x: Math.sin(time * 91) * m + Math.sin(time * 57) * m * 0.6,
    y: Math.cos(time * 83) * m * 0.8,
  };
}

export function drawFx(ctx, fx, drawCardFn, time) {
  // additive pass for glows, sparks and flashes
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of fx.parts) {
    const a = Math.max(0, Math.min(1, p.life / p.maxLife));
    if (p.kind === 'spark') {
      ctx.globalAlpha = a;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.r * 0.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
      ctx.stroke();
    } else if (p.kind === 'mote') {
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 2.6);
      g.addColorStop(0, p.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = a * 0.85;
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 2.6, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'flash') {
      const grow = 1 + (1 - a) * 1.6;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * grow);
      g.addColorStop(0, 'rgba(255,250,230,0.95)');
      g.addColorStop(0.4, p.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = a;
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * grow, 0, Math.PI * 2); ctx.fill();
    }
  }
  // rings
  for (const r of fx.rings) {
    const a = Math.max(0, r.life / r.maxLife);
    ctx.globalAlpha = a * 0.9;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = Math.max(1, r.width * a);
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.82, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = a * 0.35;
    ctx.lineWidth = Math.max(1, r.width * 2.4 * a);
    ctx.stroke();
  }
  // slash crescents: a bright tapered arc that sweeps and fades
  for (const s of fx.slashes) {
    const t = 1 - Math.max(0, s.life) / s.maxLife;
    const sweep = 0.4 + t * 1.9;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.globalAlpha = Math.sin(Math.min(1, t) * Math.PI) * 0.95;
    for (const [scale, alpha, width] of [[1, 1, 13], [0.82, 0.55, 8], [1.16, 0.35, 6]]) {
      ctx.globalAlpha = Math.sin(Math.min(1, t) * Math.PI) * alpha;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = width * (1 - t * 0.5);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, s.size * scale, -sweep / 2, sweep / 2);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();

  // solid pass: shards, bubbles, confetti
  ctx.save();
  for (const p of fx.parts) {
    const a = Math.max(0, Math.min(1, p.life / p.maxLife));
    if (p.kind === 'shard') {
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.beginPath();
      ctx.moveTo(0, -p.r); ctx.lineTo(p.r * 0.7, p.r * 0.8); ctx.lineTo(-p.r * 0.7, p.r * 0.8);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    } else if (p.kind === 'bubble') {
      ctx.globalAlpha = a * 0.75;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath(); ctx.arc(p.x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.28, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'confetti') {
      ctx.globalAlpha = Math.min(1, a * 1.6);
      ctx.fillStyle = p.color;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillRect(-p.r / 2, -p.r * 0.28, p.r, p.r * 0.56 * Math.abs(Math.sin(p.wob)));
      ctx.restore();
    }
  }
  ctx.restore();
  ctx.globalAlpha = 1;

  // flying cards on top of everything
  if (drawCardFn) {
    for (const f of fx.flyers) {
      const t = Math.min(1, f.t);
      const e = 1 - (1 - t) * (1 - t);
      const x = f.x0 + (f.x1 - f.x0) * e;
      const y = f.y0 + (f.y1 - f.y0) * e - Math.sin(t * Math.PI) * 90;
      const scale = 1 - t * 0.45;
      ctx.save();
      ctx.globalAlpha = t > 0.85 ? (1 - t) / 0.15 : 1;
      drawCardFn(ctx, f.inst, x, y, 132 * scale, f.spin * t, { shadow: false, time });
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
}

// A translucent dome over an actor who has block: rim light, hex-ish
// facets and a slow shimmer, so "shielded" reads at a glance.
export function drawShieldBubble(ctx, x, y, r, time, color) {
  const c = color || '#7fd4ff';
  ctx.save();
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.1, x, y, r);
  g.addColorStop(0, 'rgba(255,255,255,0.20)');
  g.addColorStop(0.7, 'rgba(127,212,255,0.07)');
  g.addColorStop(1, 'rgba(127,212,255,0.30)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = c;
  ctx.globalAlpha = 0.75 + Math.sin(time * 3.2) * 0.2;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  // facet arcs
  ctx.globalAlpha = 0.15;
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) {
    const a0 = time * 0.35 + i * (Math.PI * 2 / 3);
    ctx.beginPath();
    ctx.ellipse(x, y, r * 0.98, r * 0.30, a0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // specular highlight
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.42, y - r * 0.52, r * 0.16, r * 0.07, -0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
}

// Vertical pillar of light — boss entrance, power activation.
export function drawLightPillar(ctx, x, yBase, height, width, color, alpha) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(x - width, 0, x + width, 0);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.5, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.fillRect(x - width, yBase - height, width * 2, height);
  const pool = ctx.createRadialGradient(x, yBase, 4, x, yBase, width * 2.2);
  pool.addColorStop(0, color);
  pool.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.ellipse(x, yBase, width * 2.2, width * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
}
