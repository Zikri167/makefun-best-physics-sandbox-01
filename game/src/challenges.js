// Crumbleworks Yard — the three challenges plus free play. Each mode sets
// up the ground and the starting pieces, then reports progress every step
// so main.js can show the result banner and the score.
import { CFG } from './config.js';
import { makeWorld } from './physics.js';
import { makeBox, makeBall, makeWheel, makeCart, makePayload, makePin } from './parts.js';

// Build a fresh world for a mode. Returns {world, state} where state is
// the challenge bookkeeping main.js reads each frame.
export function setupMode(mode, seed) {
  const world = makeWorld(seed);
  const state = {
    mode,
    score: 0,
    best: 0,
    status: 'build',   // build | running | won | failed
    message: '',
    progress: 0,       // 0..1 toward the goal
    timer: 0,
    cart: null,
    payload: null,
    towerTop: null,
  };

  if (mode === 'bridge') {
    // A chasm in the middle: two ground segments with a gap between them.
    const [gx1, gx2] = CFG.BRIDGE_GAP;
    world.ground = [
      { x1: -200, y1: CFG.GROUND_Y, x2: gx1, y2: CFG.GROUND_Y },
      { x1: gx2, y1: CFG.GROUND_Y, x2: CFG.W + 200, y2: CFG.GROUND_Y },
    ];
    // Dock platforms with hazard stripes at both lips of the gap.
    // Wheels ride on their rim points, whose collision radius lifts the
    // hub by r on top of the wheel radius: park the hub at surface - r - 4.
    state.cart = makeCart(world, 300, CFG.GROUND_Y - 15);
    state.message = 'Build a bridge across the gap, then press Play — roll the cart home!';
  } else if (mode === 'tower') {
    state.message = 'Build the tallest tower you can and touch the star — hold it 5 seconds!';
    // A couple of starter crates so the yard is not empty.
    makeBox(world, 300, CFG.GROUND_Y - 22, 44, 'box');
    makeBox(world, 950, CFG.GROUND_Y - 22, 44, 'box');
  } else if (mode === 'catapult') {
    state.message = 'Build a launcher and throw the payload ball into the ring!';
    state.payload = makePayload(world, 210, CFG.GROUND_Y - 16);
    // A fixed anchor pin to build the launcher from.
    makePin(world, 180, CFG.GROUND_Y - 120);
    // The target ring: a static circle the ball must land inside.
    world.circles.push({ x: CFG.RING.x, y: CFG.RING.y, r: 10, ring: true });
  } else {
    // Free play: open yard, a few toys to kick around.
    state.message = 'Free Play — build anything, then break it. Space = play/pause.';
    makeBox(world, 240, CFG.GROUND_Y - 22, 44, 'box');
    makeBall(world, 420, CFG.GROUND_Y - 20, 18, 'ball');
    makeWheel(world, 900, CFG.GROUND_Y - 30, 26, 'wheel');
    makeBox(world, 1020, CFG.GROUND_Y - 22, 44, 'box');
  }
  return { world, state };
}

// Called every step while a challenge runs. Returns an event string when
// something notable happens ('won', 'failed', '' otherwise).
export function updateChallenge(world, state, dt) {
  if (state.mode === 'bridge' && state.cart) {
    const body = state.cart.body.pts;
    let cx = 0;
    let cy = 0;
    for (const p of body) { cx += p.x; cy += p.y; }
    cx /= body.length;
    cy /= body.length;
    const [gx1, gx2] = CFG.BRIDGE_GAP;
    state.progress = Math.max(0, Math.min(1, (cx - 200) / (gx2 + 60 - 200)));
    if (cx > gx2 + 30 && cy < CFG.GROUND_Y + 40) {
      if (state.status !== 'won') {
        state.status = 'won';
        state.score = CFG.SCORE_BRIDGE + Math.max(0, 400 - world.cons.length * 4);
        return 'won';
      }
    }
    // The cart fell into the chasm.
    if (cy > CFG.GROUND_Y + 120 && state.status === 'running') {
      state.status = 'failed';
      state.message = 'The cart fell in the gap! Reinforce the bridge and try again.';
      return 'failed';
    }
  }

  if (state.mode === 'tower') {
    // Highest live point of anything the player built (skip the starter crates).
    let top = CFG.GROUND_Y;
    for (const p of world.points) {
      if (p.dead || p.tag === 'box') continue;
      if (p.y < top) top = p.y;
    }
    state.towerTop = top;
    const height = Math.max(0, CFG.GROUND_Y - top);
    const target = CFG.GROUND_Y - CFG.STAR.y;
    state.progress = Math.min(1, height / target);
    const nearStar = world.points.some(
      (p) => !p.dead && Math.hypot(p.x - CFG.STAR.x, p.y - CFG.STAR.y) < 42,
    );
    if (nearStar && state.status === 'running') {
      state.timer += dt;
      if (state.timer >= 5) {
        state.status = 'won';
        state.score = CFG.SCORE_TOWER + Math.round(height);
        return 'won';
      }
    } else {
      state.timer = 0;
    }
  }

  if (state.mode === 'catapult' && state.payload) {
    const p = state.payload.p;
    const d = Math.hypot(p.x - CFG.RING.x, p.y - CFG.RING.y);
    state.progress = Math.max(0, Math.min(1, 1 - d / 900));
    if (d < CFG.RING.r && state.status === 'running') {
      state.status = 'won';
      state.score = CFG.SCORE_CATAPULT + Math.max(0, 300 - Math.round(d * 4));
      return 'won';
    }
    if (p.y > CFG.GROUND_Y + 60 && state.status === 'running') {
      state.status = 'failed';
      state.message = 'The payload missed and rolled away. Rebuild the launcher!';
      return 'failed';
    }
  }
  return '';
}

// Reset a mode to its starting pieces (R key / Reset button).
export function resetMode(mode, seed) {
  return setupMode(mode, seed);
}
