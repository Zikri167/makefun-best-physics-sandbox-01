// Crumbleworks Yard — the physics core. Verlet particles plus distance
// constraints, no library. A point is a mass with a previous position;
// a constraint is a rule between two points. Bodies are built from points
// and constraints in parts.js; this file only moves them.
//
// Determinism: fixed dt, seeded wind only, no wall clock inside step().
// The same inputs + the same seed always give the same world.
import { CFG } from './config.js';

// A point: position, previous position, radius (for collision), inverse
// mass (0 = pinned), and a tag naming what body it belongs to.
export function makePoint(x, y, r, inv, tag) {
  return { x, y, px: x, py: y, r, inv, tag: tag || '', dead: false };
}

export function makeWorld(seed) {
  return {
    points: [],
    cons: [],
    // Ground is a list of segments {x1,y1,x2,y2}. Free play has one long
    // flat segment; challenge modes replace it (see challenges.js).
    ground: [{ x1: -200, y1: CFG.GROUND_Y, x2: CFG.W + 200, y2: CFG.GROUND_Y }],
    // Static circles the world collides with (barrels, the target ring).
    circles: [],
    wind: 0,          // current wind acceleration, px/s^2
    windT: 0,         // wind clock
    seed,
    stepCount: 0,
    // Events the renderer / audio consume: {kind, x, y, power}
    events: [],
    shake: 0,
    gravityFlip: 1,   // 1 normal, -1 flipped (G key chaos)
  };
}

export function addPoint(w, p) {
  if (w.points.length >= CFG.MAX_POINTS) return null;
  w.points.push(p);
  return p;
}

export function addConstraint(w, a, b, type, opts) {
  if (!a || !b) return null;
  if (w.cons.length >= CFG.MAX_CONSTRAINTS) return null;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const rest = Math.hypot(dx, dy) || 1;
  const c = {
    a, b, rest,
    type: type || 'beam',
    stiff: (opts && opts.stiff) ?? 1,
    breakAt: (opts && opts.breakAt) ?? CFG.BREAK_BEAM,
    strain: 0,
    dead: false,
  };
  w.cons.push(c);
  return c;
}

// ---- integration -------------------------------------------------------

function integrate(w, dt) {
  const g = CFG.GRAV * w.gravityFlip;
  const damp = CFG.DAMP;
  for (const p of w.points) {
    if (p.inv === 0 || p.dead) continue;
    const vx = (p.x - p.px) * damp;
    const vy = (p.y - p.py) * damp;
    p.px = p.x;
    p.py = p.y;
    p.x += vx + w.wind * dt * dt;
    p.y += vy + g * dt * dt;
  }
}

function satisfy(w) {
  for (let it = 0; it < CFG.ITER; it++) {
    for (const c of w.cons) {
      if (c.dead) continue;
      const { a, b } = c;
      if (a.dead || b.dead) continue;
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 0.0001;
      const diff = (d - c.rest) / d;
      const wSum = a.inv + b.inv;
      if (wSum === 0) continue;
      // Rope only resists stretching, never compression.
      if (c.type === 'rope' && diff < 0) continue;
      // Springs are soft: only part of the correction each pass.
      const k = c.type === 'spring' ? 0.25 * c.stiff : c.stiff;
      const off = diff * k;
      const wa = a.inv / wSum;
      const wb = b.inv / wSum;
      a.x += dx * off * wa;
      a.y += dy * off * wa;
      b.x -= dx * off * wb;
      b.y -= dy * off * wb;
    }
  }
}

// ---- collisions --------------------------------------------------------

function collideSegment(p, s) {
  const dx = s.x2 - s.x1;
  const dy = s.y2 - s.y1;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = s.x1 + dx * t;
  const cy = s.y1 + dy * t;
  const ox = p.x - cx;
  const oy = p.y - cy;
  const d = Math.hypot(ox, oy);
  // A point squeezed exactly onto the surface (d == r) or pushed a hair
  // past it must never tunnel through: treat anything below the surface
  // within r + slack as a collision and lift it back out. Note the push
  // direction: a point BELOW the surface (oy > 0) is lifted straight up —
  // a radial push would shove it deeper, which is what toppled boxes.
  if (d < p.r || (oy > 0 && d < p.r + 6)) {
    if (oy > 0) {
      p.y = cy - p.r;
    } else {
      if (d < 0.0001) { p.y = cy - p.r; return true; }
      const push = (p.r - d) / d;
      p.x += ox * push;
      p.y += oy * push;
    }
    return true;
  }
  return false;
}

function collideCircle(p, c) {
  let dx = p.x - c.x;
  let dy = p.y - c.y;
  let d = Math.hypot(dx, dy);
  const min = p.r + c.r;
  if (d >= min) return false;
  if (d < 0.0001) { dx = 0; dy = -1; d = 1; }
  const push = (min - d) / d;
  p.x += dx * push;
  p.y += dy * push;
  return true;
}

function collide(w) {
  for (const p of w.points) {
    if (p.inv === 0 || p.dead) continue;
    // A positional correction that leaves the previous position behind
    // invents velocity out of nothing (a 6 px lift becomes a 360 px/s
    // bounce and topples boxes). So a point that hit something keeps its
    // horizontal velocity and only a fifth of its vertical one.
    const vx = p.x - p.px;
    const vy = p.y - p.py;
    let hit = false;
    for (const s of w.ground) if (collideSegment(p, s)) hit = true;
    for (const c of w.circles) if (collideCircle(p, c)) hit = true;
    if (p.x < p.r) { p.x = p.r; hit = true; }
    if (p.x > CFG.W - p.r) { p.x = CFG.W - p.r; hit = true; }
    if (p.y < p.r) { p.y = p.r; hit = true; }
    if (hit) {
      p.px = p.x - vx * 0.99;
      p.py = p.y - vy * 0.2;
    }
  }
  // Point vs point: balls and wheels push each other apart. The push
  // moves the previous positions along, so no velocity is invented.
  const pts = w.points;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    if (a.inv === 0 || a.dead) continue;
    for (let j = i + 1; j < pts.length; j++) {
      const b = pts[j];
      if (b.inv === 0 || b.dead) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const min = a.r + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 < 0.000001) continue;
      const d = Math.sqrt(d2);
      const push = (min - d) / d / 2;
      const ax = dx * push;
      const ay = dy * push;
      a.x -= ax; a.y -= ay; a.px -= ax; a.py -= ay;
      b.x += ax; b.y += ay; b.px += ax; b.py += ay;
    }
  }
}

// ---- strain + breakage --------------------------------------------------

function measureStrain(w) {
  for (const c of w.cons) {
    if (c.dead) { c.strain = 0; continue; }
    const dx = c.b.x - c.a.x;
    const dy = c.b.y - c.a.y;
    const d = Math.hypot(dx, dy);
    c.strain = Math.abs(d - c.rest) / c.rest;
  }
}

export function breakOverstressed(w, sfx) {
  let broke = 0;
  for (const c of w.cons) {
    if (c.dead || c.strain < c.breakAt) continue;
    c.dead = true;
    broke++;
    const mx = (c.a.x + c.b.x) / 2;
    const my = (c.a.y + c.b.y) / 2;
    w.events.push({ kind: 'snap', x: mx, y: my, power: 1 });
    w.shake = Math.min(14, w.shake + 5);
    if (sfx) sfx('snap');
  }
  return broke;
}

// ---- wind + explosion ----------------------------------------------------

export function gust(w, power) {
  w.wind = power;
  w.windT = 0.9;
}

export function explode(w, x, y, radius, power, sfx) {
  w.events.push({ kind: 'boom', x, y, power });
  w.shake = Math.min(18, w.shake + 10);
  if (sfx) sfx('boom');
  for (const p of w.points) {
    if (p.inv === 0 || p.dead) continue;
    const dx = p.x - x;
    const dy = p.y - y;
    const d = Math.hypot(dx, dy) || 1;
    if (d > radius) continue;
    const f = (1 - d / radius) * power;
    p.x += (dx / d) * f * 0.9;
    p.y += (dy / d) * f * 0.9 - f * 0.25;
  }
  for (const c of w.cons) {
    if (c.dead) continue;
    const mx = (c.a.x + c.b.x) / 2;
    const my = (c.a.y + c.b.y) / 2;
    if (Math.hypot(mx - x, my - y) < radius * 0.7 && c.strain > c.breakAt * 0.4) {
      c.dead = true;
      w.events.push({ kind: 'snap', x: mx, y: my, power: 0.7 });
    }
  }
}

// ---- main step ------------------------------------------------------------

export function stepWorld(w, dt, sfx) {
  const sub = CFG.SUB;
  const h = dt / sub;
  for (let s = 0; s < sub; s++) {
    integrate(w, h);
    satisfy(w);
    collide(w);
  }
  measureStrain(w);
  breakOverstressed(w, sfx);
  // Wind decays back to a breeze.
  if (w.windT > 0) {
    w.windT -= dt;
    if (w.windT <= 0) w.wind = 0;
  }
  w.shake = Math.max(0, w.shake - dt * 30);
  w.stepCount++;
}

// Remove dead constraints/points so the arrays stay small.
export function sweep(w) {
  w.cons = w.cons.filter((c) => !c.dead);
  w.points = w.points.filter((p) => !p.dead);
}

// How loaded is the structure right now (0..1), for the HUD stress meter.
export function maxStrain(w) {
  let m = 0;
  for (const c of w.cons) {
    if (!c.dead && c.type === 'beam') m = Math.max(m, c.strain / c.breakAt);
  }
  return Math.min(1, m);
}
