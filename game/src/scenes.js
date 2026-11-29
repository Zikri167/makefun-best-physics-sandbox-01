// Crumbleworks Yard — deterministic demo scenes for the screenshots. Each
// scene builds a preset construction in the world, then main.js steps it a
// fixed number of times and freezes it, so the same seed always renders
// the same frame. No wall clock, no Math.random: the scene rng is seeded.
import { CFG } from './config.js';
import { makePoint, addPoint, addConstraint } from './physics.js';
import { makeBeam, makeBox, makeBall, makeWheel, makeRope, makeSpring, makePin, nearestPoint } from './parts.js';

// Give every point of the cart a rightward velocity (px per step).
function nudgeCart(cart, pxPerStep) {
  for (const p of cart.body.pts) p.px -= pxPerStep;
  for (const w of cart.wheels) {
    w.hub.px -= pxPerStep;
    for (const r of w.rim) r.px -= pxPerStep;
  }
}

// A joint point at (x, y), reused if one is already nearby.
function joint(w, x, y) {
  return nearestPoint(w, x, y, CFG.SNAP_R)
    || addPoint(w, makePoint(x, y, CFG.POINT_R, 1, 'joint'));
}

// A deck beam run across the gap, segmented every 40 px.
function deckRun(w, y, x1, x2) {
  let prev = joint(w, x1, y);
  for (let x = x1 + 40; x <= x2; x += 40) {
    const p = joint(w, x, y);
    makeBeam(w, prev, p);
    prev = p;
  }
  return prev;
}

// Scene builders. Each returns { frames, after } — frames to step, then an
// after() hook that runs once the world is frozen.
export function buildScene(name, api) {
  const { world, state, tools, renderer, rng } = api;

  // Pin a joint in place and mark it as an anchor so it renders as one.
function anchorJoint(w, x, y) {
  const p = joint(w, x, y);
  p.inv = 0;
  p.tag = 'pin';
  return p;
}

if (name === 'bridge') {
    // A brave single-deck bridge with a light truss: strong enough to
    // carry the cart halfway, weak enough to give way under it.
    const [gx1, gx2] = CFG.BRIDGE_GAP;
    deckRun(world, 634, gx1 - 10, gx2 + 10);
    // Top chord on the SAME x grid as the deck, so verticals and
    // diagonals land on real deck joints instead of dangling points.
    deckRun(world, 578, gx1 - 10, gx2 + 10);
    for (let x = gx1 - 10; x <= gx2 - 10; x += 40) {
      const top = joint(world, x, 578);
      const bot = joint(world, x, 634);
      makeBeam(world, top, bot);
      if (x + 40 <= gx2 + 10) {
        const nextBot = joint(world, x + 40, 634);
        makeBeam(world, top, nextBot);
      }
    }
    // Anchor both ends of the deck to the dock lips.
    anchorJoint(world, gx1 - 10, 634);
    anchorJoint(world, gx2 + 10, 634);
    // The cart starts rolling from the left dock.
    state.cart.body.pts.forEach((p) => { p.x -= 120; p.px -= 120; });
    state.cart.wheels.forEach((w) => {
      w.hub.x -= 120; w.hub.px -= 120;
      w.rim.forEach((r) => { r.x -= 120; r.px -= 120; });
    });
    nudgeCart(state.cart, 2.4);
    return {
      // Freeze just as the deck gives way under the cart, mid-gap.
      frames: 102,
      after() {
        renderer.spawnDust(640, 630, 30, rng);
        renderer.floatText(640, 420, 'CRACK!', '#ff6b5e');
      },
    };
  }

  if (name === 'catapult') {
    // A lever launcher caught just after firing: the arm is posed
    // mid-swing, and the payload is already airborne on a clean ballistic
    // arc toward the ring — placed with a real velocity, not faked.
    const pivot = makePin(world, 330, 560);
    const armA = joint(world, 190, 640);
    const armB = joint(world, 560, 470);
    makeBeam(world, pivot, armA);
    makeBeam(world, pivot, armB);
    makeBeam(world, armA, armB);
    // Counterweight crate parked on the ground, not on the arm.
    makeBox(world, 180, CFG.GROUND_Y - 22, 44, 'box');
    const anchor = makePin(world, 520, 640);
    makeSpring(world, anchor, armB);
    // Payload mid-flight: 36 frozen frames carry it right onto the
    // ring's edge, still descending. Velocity set via previous position; the step
    // runs two substeps, so each substep carries half the step's velocity.
    // Launch tuned so the arc clips the ring (closest approach ~45 px
    // from its centre, inside the 46 px radius) instead of falling short.
    const p = state.payload.p;
    p.x = 820; p.y = 340;
    p.px = 820 - (315 * CFG.DT) / 2;
    p.py = 340 - (-225 * CFG.DT) / 2;
    // Two crates as yard scenery, flat on the ground where they stay.
    makeBox(world, 850, CFG.GROUND_Y - 22, 44, 'box');
    makeBox(world, 950, CFG.GROUND_Y - 22, 44, 'box');
    return {
      frames: 36,
      after() {
        renderer.spawnDust(560, 470, 12, rng);
        renderer.floatText(880, 300, 'FLY!', '#ffe9b0');
      },
    };
  }

  if (name === 'build') {
    // A half-built truss tower: anchored base joints so it stands, cross
    // braces, one crate on top, a ghost beam preview mid-drag, and two
    // balls rolling in from the sides.
    const L = 580;
    const R = 660;
    for (let y = CFG.GROUND_Y - 6; y >= CFG.GROUND_Y - 186; y -= 45) {
      const a = joint(world, L, y);
      const b = joint(world, R, y);
      if (y === CFG.GROUND_Y - 6) { a.inv = 0; a.tag = 'pin'; b.inv = 0; b.tag = 'pin'; }
      makeBeam(world, a, b);
      if (y > CFG.GROUND_Y - 186) {
        makeBeam(world, a, joint(world, R, y - 45));
        makeBeam(world, b, joint(world, L, y - 45));
      }
    }
    // A spare crate parked beside the tower (a crate on the tower's top
    // chord would slip between the joints — beams are not surfaces).
    makeBox(world, 730, CFG.GROUND_Y - 22, 40, 'box');
    makeBall(world, 300, CFG.GROUND_Y - 90, 18, 'ball');
    makeBall(world, 980, CFG.GROUND_Y - 70, 18, 'ball');
    makeWheel(world, 820, CFG.GROUND_Y - 30, 26, 'wheel');
    const ball = world.points.find((p) => p.tag === 'ball' && p.x < 400);
    if (ball) ball.px -= 3.2;
    const ball2 = world.points.find((p) => p.tag === 'ball' && p.x > 900);
    if (ball2) ball2.px += 2.6;
    return {
      frames: 55,
      after() {
        // Ghost beam preview, as if the player is dragging one now.
        tools.state.ghost = { kind: 'beam', x1: 580, y1: CFG.GROUND_Y - 186, x2: 620, y2: CFG.GROUND_Y - 246 };
        tools.state.tool = 'beam';
      },
    };
  }

  if (name === 'result') {
    // The same gap, but a proper truss bridge that holds: the cart made
    // it across, confetti in the air, score banner up.
    const [gx1, gx2] = CFG.BRIDGE_GAP;
    deckRun(world, 634, gx1 - 10, gx2 + 10);
    deckRun(world, 578, gx1 - 10, gx2 + 10);
    deckRun(world, 634, gx1 - 10, gx2 + 10); // double deck = twice the strength
    for (let x = gx1 - 10; x <= gx2 - 10; x += 40) {
      const top = joint(world, x, 578);
      const bot = joint(world, x, 634);
      makeBeam(world, top, bot);
      if (x + 40 <= gx2 + 10) {
        makeBeam(world, top, joint(world, x + 40, 634));
        makeBeam(world, joint(world, x, 578), joint(world, x + 40, 634));
      }
    }
    anchorJoint(world, gx1 - 10, 634);
    anchorJoint(world, gx2 + 10, 634);
    // Cart already on the right dock, parked clear of the containers.
    const dx = 830 - 300;
    state.cart.body.pts.forEach((p) => { p.x += dx; p.px += dx; });
    state.cart.wheels.forEach((w) => {
      w.hub.x += dx; w.hub.px += dx;
      w.rim.forEach((r) => { r.x += dx; r.px += dx; });
    });
    return {
      frames: 40,
      after() {
        state.status = 'won';
        state.score = 1240;
        renderer.spawnConfetti(830, 480, 70, rng);
        renderer.spawnConfetti(640, 300, 40, rng);
        renderer.floatText(830, 460, 'DELIVERED! +1240', '#ffe9b0');
      },
    };
  }

  // Unknown scene: plain free play, a few frames in.
  return { frames: 30, after() {} };
}
