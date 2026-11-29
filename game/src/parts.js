// Crumbleworks Yard — part factories. Every buildable thing is made of
// points + constraints from physics.js; a factory just arranges them and
// tags the points so the renderer knows what material to draw.
import { CFG } from './config.js';
import { makePoint, addPoint, addConstraint } from './physics.js';

// A beam between two points (existing points are reused by the caller).
// Beams are the structure's bones: stiff, breakable, stress-coloured.
export function makeBeam(w, a, b) {
  const c = addConstraint(w, a, b, 'beam', { stiff: 1, breakAt: CFG.BREAK_BEAM });
  return c;
}

// A wooden box: four corner points, four edges, two diagonals. Rigid-ish.
export function makeBox(w, cx, cy, size, tag) {
  const h = size / 2;
  const pts = [
    makePoint(cx - h, cy - h, 6, 1, tag || 'box'),
    makePoint(cx + h, cy - h, 6, 1, tag || 'box'),
    makePoint(cx + h, cy + h, 6, 1, tag || 'box'),
    makePoint(cx - h, cy + h, 6, 1, tag || 'box'),
  ];
  for (const p of pts) addPoint(w, p);
  const [a, b, c, d] = pts;
  // Crates are sturdy: their welds only give way under a real smash.
  const weldBreak = 0.30;
  addConstraint(w, a, b, 'weld', { stiff: 1, breakAt: weldBreak });
  addConstraint(w, b, c, 'weld', { stiff: 1, breakAt: weldBreak });
  addConstraint(w, c, d, 'weld', { stiff: 1, breakAt: weldBreak });
  addConstraint(w, d, a, 'weld', { stiff: 1, breakAt: weldBreak });
  addConstraint(w, a, c, 'weld', { stiff: 1, breakAt: weldBreak });
  addConstraint(w, b, d, 'weld', { stiff: 1, breakAt: weldBreak });
  return { kind: 'box', pts, cx, cy, size };
}

// A ball: one heavy point with a big collision radius.
export function makeBall(w, x, y, r, tag) {
  const p = makePoint(x, y, r, 1, tag || 'ball');
  addPoint(w, p);
  return { kind: 'ball', p, r };
}

// A wheel: hub + 8 rim points, spokes and a rim ring. Rolls and bounces.
export function makeWheel(w, x, y, r, tag) {
  const hub = makePoint(x, y, 5, 1, tag || 'wheel');
  addPoint(w, hub);
  const rim = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const p = makePoint(x + Math.cos(a) * r, y + Math.sin(a) * r, 4, 1, tag || 'wheel');
    addPoint(w, p);
    rim.push(p);
    // Wheel spokes and rim are load-bearing: they bend, they don't snap.
    addConstraint(w, hub, p, 'weld', { stiff: 1, breakAt: 0.5 });
  }
  for (let i = 0; i < 8; i++) {
    addConstraint(w, rim[i], rim[(i + 1) % 8], 'weld', { stiff: 1, breakAt: 0.5 });
  }
  return { kind: 'wheel', hub, rim, r };
}

// A rope: slack line that only resists stretching.
export function makeRope(w, a, b) {
  return addConstraint(w, a, b, 'rope', { stiff: 1, breakAt: CFG.BREAK_ROPE });
}

// A spring: soft elastic link.
export function makeSpring(w, a, b) {
  return addConstraint(w, a, b, 'spring', { stiff: 0.8, breakAt: CFG.BREAK_SPRING });
}

// A pin: freeze a point in place (anchor). Returns the pinned point.
export function makePin(w, x, y) {
  const p = makePoint(x, y, 5, 0, 'pin');
  addPoint(w, p);
  return p;
}

// Find an existing free point near (x, y) to snap a new beam onto.
export function nearestPoint(w, x, y, maxR) {
  let best = null;
  let bestD = maxR;
  for (const p of w.points) {
    if (p.dead) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { best = p; bestD = d; }
  }
  return best;
}

// A cargo cart for the bridge challenge: a box body on two wheels. The
// wheels sit outboard of the body (x +/- 40) so the suspension beams are
// long enough that a few pixels of bounce is a small strain, not a snap.
export function makeCart(w, x, y) {
  const body = makeBox(w, x, y - 26, 54, 'cart');
  const w1 = makeWheel(w, x - 40, y - 2, 13, 'cart');
  const w2 = makeWheel(w, x + 40, y - 2, 13, 'cart');
  const [a, b, c, d] = body.pts;
  addConstraint(w, a, w1.hub, 'beam', { stiff: 1, breakAt: 0.35 });
  addConstraint(w, b, w2.hub, 'beam', { stiff: 1, breakAt: 0.35 });
  addConstraint(w, c, w2.hub, 'beam', { stiff: 1, breakAt: 0.35 });
  addConstraint(w, d, w1.hub, 'beam', { stiff: 1, breakAt: 0.35 });
  return { kind: 'cart', body, wheels: [w1, w2] };
}

// A payload ball for the catapult challenge, tagged so the challenge can
// find it again.
export function makePayload(w, x, y) {
  const ball = makeBall(w, x, y, 15, 'payload');
  return ball;
}
