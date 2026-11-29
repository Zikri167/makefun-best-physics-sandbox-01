// Crumbleworks Yard — boot, game loop, HUD and mode switching. Fixed
// timestep (1/60, accumulator), seeded rng, deterministic scenes via URL:
//   ?scene=bridge|catapult|build|result&seed=7
// A scene builds its preset, steps a fixed frame count synchronously,
// draws once and freezes — the same seed always renders the same frame.
import { CFG, TOOLS, MODES } from './config.js';
import { makeRng } from './random.js';
import { stepWorld, sweep, maxStrain, gust, explode } from './physics.js';
import { setupMode, updateChallenge, resetMode } from './challenges.js';
import { makeTools } from './tools.js';
import { makeRenderer } from './render.js';
import { makeAudio } from './audio.js';
import { buildScene } from './scenes.js';

const params = new URLSearchParams(location.search);
const sceneName = params.get('scene');
const seed = Number(params.get('seed') || '7') >>> 0 || 7;
const rng = makeRng(seed);

// Scene -> mode mapping for the screenshots.
const SCENE_MODE = { bridge: 'bridge', catapult: 'catapult', build: 'free', result: 'bridge' };
let mode = sceneName ? (SCENE_MODE[sceneName] || 'free') : 'free';

const canvas = document.getElementById('game');
canvas.width = CFG.W;
canvas.height = CFG.H;
const renderer = makeRenderer(canvas);
const audio = makeAudio();

let { world, state } = setupMode(mode, seed);
const tools = makeTools(world, {
  sfx: (n) => audio.play(n),
  onPlay: (playing) => {
    if (playing && state.status === 'build') state.status = 'running';
    document.getElementById('play-btn').textContent = playing ? '⏸ Pause' : '▶ Play';
  },
  bomb: (x, y) => { explode(world, x, y, 170, 26, (n) => audio.play(n)); renderer.spawnDust(x, y, 20, rng); },
  reset: () => doReset(),
  clear: () => doClear(),
  flipGravity: () => { world.gravityFlip *= -1; showToast(world.gravityFlip < 0 ? 'Gravity flipped!' : 'Gravity normal'); },
  gust: () => { gust(world, 500); showToast('Wind gust!'); },
  mute: () => { audio.setMuted(!audio.isMuted()); document.getElementById('mute-btn').textContent = audio.isMuted() ? '🔇 Muted' : '🔊 Sound'; },
  help: () => { document.getElementById('help').classList.toggle('hidden'); },
});
tools.bind(canvas);
audio.unlock();
// One tools object for the whole session; resets swap the world's
// contents in place (see setMode/doReset) so the bindings never go stale.
const toolsApi = tools;

// --- HUD ----------------------------------------------------------------------
const $ = (id) => document.getElementById(id);
const scoreEl = $('score');
const partsEl = $('parts');
const stressEl = $('stress-fill');
const statusEl = $('status');
const bannerEl = $('banner');
const toastEl = $('toast');
let toastTimer = 0;

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  toastTimer = 2.2;
}

function loadBest() {
  try { return Number(localStorage.getItem('crumbleworks-best') || '0') || 0; } catch { return 0; }
}
function saveBest(v) {
  try { localStorage.setItem('crumbleworks-best', String(v)); } catch { /* storage may be blocked */ }
}
let best = loadBest();

function updateHud() {
  scoreEl.textContent = `Score ${state.score} · Best ${Math.max(best, state.score)}`;
  partsEl.textContent = `Parts ${world.points.length} · Beams ${world.cons.length}`;
  stressEl.style.width = `${Math.round(maxStrain(world) * 100)}%`;
  statusEl.textContent = state.message;
  if (state.status === 'won') {
    bannerEl.textContent = `★ ${state.score} points — ${state.mode === 'bridge' ? 'Cargo delivered!' : state.mode === 'tower' ? 'Star touched!' : 'Bullseye!'}`;
    bannerEl.classList.remove('hidden');
  } else if (state.status === 'failed') {
    bannerEl.textContent = '✕ Failed — press R to rebuild';
    bannerEl.classList.remove('hidden');
  } else {
    bannerEl.classList.add('hidden');
  }
}

// --- mode + reset ---------------------------------------------------------------
function setMode(m) {
  mode = m;
  const fresh = setupMode(mode, seed);
  // Keep the same world/state objects (tools closes over them) and swap
  // their contents in place.
  Object.assign(world, fresh.world);
  Object.assign(state, fresh.state);
  document.querySelectorAll('[data-mode]').forEach((el) => {
    el.classList.toggle('active', el.dataset.mode === m);
  });
  $('play-btn').textContent = '▶ Play';
  updateHud();
}

function doReset() {
  const fresh = resetMode(mode, seed);
  Object.assign(world, fresh.world);
  Object.assign(state, fresh.state);
  $('play-btn').textContent = '▶ Play';
  updateHud();
}

function doClear() {
  world.points.length = 0;
  world.cons.length = 0;
  world.events.length = 0;
  state.status = 'build';
  state.message = 'Cleared — build something new!';
  updateHud();
}

// Toolbar buttons.
document.querySelectorAll('[data-tool]').forEach((el) => {
  el.addEventListener('click', () => { audio.unlock(); toolsApi.setTool(el.dataset.tool); audio.play('click'); });
});
document.querySelectorAll('[data-mode]').forEach((el) => {
  el.addEventListener('click', () => { audio.unlock(); setMode(el.dataset.mode); audio.play('click'); });
});
$('play-btn').addEventListener('click', () => { audio.unlock(); toolsApi.togglePlay(); });
$('reset-btn').addEventListener('click', () => { audio.unlock(); doReset(); });
$('clear-btn').addEventListener('click', () => { audio.unlock(); doClear(); });
$('mute-btn').addEventListener('click', () => { audio.unlock(); audio.setMuted(!audio.isMuted()); $('mute-btn').textContent = audio.isMuted() ? '🔇 Muted' : '🔊 Sound'; });
$('help-btn').addEventListener('click', () => { $('help').classList.toggle('hidden'); });
$('close-help').addEventListener('click', () => { $('help').classList.add('hidden'); });
toolsApi.setTool('beam');
document.querySelector(`[data-mode="${mode}"]`)?.classList.add('active');

// --- main loop --------------------------------------------------------------------
let last = performance.now();
let acc = 0;
let elapsed = 0;
let sweepTimer = 0;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  while (acc >= CFG.DT) {
    acc -= CFG.DT;
    if (toolsApi.state.playing) {
      stepWorld(world, CFG.DT, (n) => audio.play(n));
      const ev = updateChallenge(world, state, CFG.DT);
      if (ev === 'won') {
        audio.play('win');
        renderer.spawnConfetti(640, 300, 60, rng);
        if (state.score > best) { best = state.score; saveBest(best); }
      } else if (ev === 'failed') {
        audio.play('fail');
      }
    }
    elapsed += CFG.DT;
  }
  sweepTimer += dt;
  if (sweepTimer > 2) { sweep(world); sweepTimer = 0; }
  if (toastTimer > 0) { toastTimer -= dt; if (toastTimer <= 0) toastEl.classList.add('hidden'); }
  renderer.draw(world, state, toolsApi, dt, elapsed, rng);
  updateHud();
  requestAnimationFrame(frame);
}

// --- scene mode: deterministic, frozen frame ---------------------------------------
if (sceneName) {
  document.body.classList.add('shot');
  const scene = buildScene(sceneName, { world, state, tools: toolsApi, renderer, rng });
  toolsApi.state.playing = true;
  state.status = 'running';
  for (let i = 0; i < scene.frames; i++) {
    stepWorld(world, CFG.DT, null);
    updateChallenge(world, state, CFG.DT);
  }
  scene.after();
  renderer.draw(world, state, toolsApi, CFG.DT, scene.frames * CFG.DT, rng);
  updateHud();
  document.title = `Crumbleworks Yard — ${sceneName}`;
  window.__sceneReady = true;
} else {
  updateHud();
  requestAnimationFrame(frame);
}
