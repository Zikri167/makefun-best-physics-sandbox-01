// Crumbleworks Yard — tools and input. The toolbar (DOM buttons), mouse
// and keyboard all funnel through here. Drawing uses a ghost preview so
// the player sees exactly what a click will place, snapped to the grid.
import { CFG, TOOLS } from './config.js';
import { makePoint, addPoint } from './physics.js';
import { makeBeam, makeBox, makeBall, makeWheel, makeRope, makeSpring, makePin, nearestPoint } from './parts.js';

export function makeTools(world, hooks) {
  const t = {
    tool: 'beam',
    playing: false,
    mouse: { x: 0, y: 0, down: false, startX: 0, startY: 0 },
    drag: null,       // {ax, ay} start of a beam/rope/spring drag
    ghost: null,      // {x, y, kind} preview for placement tools
    selected: null,   // point grabbed by the select tool
    pan: { x: 0, y: 0 },
    zoom: 1,
  };

  function snap(v) {
    return Math.round(v / CFG.GRID) * CFG.GRID;
  }

  function toWorld(clientX, clientY, rect) {
    return {
      x: (clientX - rect.left - t.pan.x) / t.zoom,
      y: (clientY - rect.top - t.pan.y) / t.zoom,
    };
  }

  // --- placement -----------------------------------------------------------
  function placeAt(x, y) {
    const sx = snap(x);
    const sy = snap(y);
    if (t.tool === 'box') {
      makeBox(world, sx, sy, 44, 'box');
      hooks.sfx('place');
    } else if (t.tool === 'ball') {
      makeBall(world, sx, sy, 18, 'ball');
      hooks.sfx('place');
    } else if (t.tool === 'wheel') {
      makeWheel(world, sx, sy, 26, 'wheel');
      hooks.sfx('place');
    } else if (t.tool === 'pin') {
      makePin(world, sx, sy);
      hooks.sfx('place');
    }
  }

  function finishDrag(x, y) {
    if (!t.drag) return;
    const sx = snap(x);
    const sy = snap(y);
    const a = nearestPoint(world, t.drag.ax, t.drag.ay, CFG.SNAP_R)
      || addPoint(world, makePoint(t.drag.ax, t.drag.ay, CFG.POINT_R, 1, 'joint'));
    const b = nearestPoint(world, sx, sy, CFG.SNAP_R)
      || addPoint(world, makePoint(sx, sy, CFG.POINT_R, 1, 'joint'));
    if (a === b) { t.drag = null; return; }
    if (t.tool === 'beam') makeBeam(world, a, b);
    else if (t.tool === 'rope') makeRope(world, a, b);
    else if (t.tool === 'spring') makeSpring(world, a, b);
    hooks.sfx('place');
    t.drag = null;
  }

  function deleteAt(x, y) {
    let best = null;
    let bestD = 26;
    for (const p of world.points) {
      if (p.dead || p.inv === 0) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { best = p; bestD = d; }
    }
    if (!best) return;
    best.dead = true;
    for (const c of world.cons) {
      if (c.a === best || c.b === best) c.dead = true;
    }
    hooks.sfx('delete');
  }

  // --- public API ------------------------------------------------------------
  return {
    state: t,
    setTool(id) {
      t.tool = id;
      t.drag = null;
      t.ghost = null;
      document.querySelectorAll('[data-tool]').forEach((el) => {
        el.classList.toggle('active', el.dataset.tool === id);
      });
    },
    togglePlay() {
      t.playing = !t.playing;
      hooks.onPlay(t.playing);
    },
    bind(canvas) {
      canvas.addEventListener('mousedown', (e) => {
        if (e.button === 2) return; // right-drag pans (handled in mousemove)
        const rect = canvas.getBoundingClientRect();
        const p = toWorld(e.clientX, e.clientY, rect);
        t.mouse.down = true;
        t.mouse.startX = p.x;
        t.mouse.startY = p.y;
        if (t.tool === 'bomb') {
          hooks.bomb(p.x, p.y);
          return;
        }
        if (t.tool === 'select') {
          t.selected = nearestPoint(world, p.x, p.y, 24);
          return;
        }
        if (t.tool === 'beam' || t.tool === 'rope' || t.tool === 'spring') {
          t.drag = { ax: snap(p.x), ay: snap(p.y) };
          return;
        }
        if (t.tool === 'delete') { deleteAt(p.x, p.y); return; }
        placeAt(p.x, p.y);
      });
      canvas.addEventListener('mousemove', (e) => {
        const rect = canvas.getBoundingClientRect();
        const p = toWorld(e.clientX, e.clientY, rect);
        t.mouse.x = p.x;
        t.mouse.y = p.y;
        if (t.selected) {
          t.selected.x = p.x;
          t.selected.y = p.y;
          t.selected.px = p.x;
          t.selected.py = p.y;
          return;
        }
        if (t.drag) {
          t.ghost = { kind: t.tool, x1: t.drag.ax, y1: t.drag.ay, x2: snap(p.x), y2: snap(p.y) };
          return;
        }
        if (t.tool === 'box' || t.tool === 'ball' || t.tool === 'wheel' || t.tool === 'pin') {
          t.ghost = { kind: t.tool, x: snap(p.x), y: snap(p.y) };
        } else {
          t.ghost = null;
        }
      });
      canvas.addEventListener('mouseup', (e) => {
        if (!t.mouse.down) return;
        t.mouse.down = false;
        const rect = canvas.getBoundingClientRect();
        const p = toWorld(e.clientX, e.clientY, rect);
        if (t.selected) { t.selected = null; return; }
        if (t.drag) finishDrag(p.x, p.y);
      });
      canvas.addEventListener('mouseleave', () => {
        t.mouse.down = false;
        t.selected = null;
        t.drag = null;
        t.ghost = null;
      });
      canvas.addEventListener('contextmenu', (e) => e.preventDefault());
      canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        t.zoom = Math.max(0.6, Math.min(1.6, t.zoom + (e.deltaY < 0 ? 0.1 : -0.1)));
      }, { passive: false });

      window.addEventListener('keydown', (e) => {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
        const tool = TOOLS.find((x) => x.key === e.key);
        if (tool) { this.setTool(tool.id); return; }
        if (e.code === 'Space') { e.preventDefault(); this.togglePlay(); }
        else if (e.key === 'r' || e.key === 'R') hooks.reset();
        else if (e.key === 'c' || e.key === 'C') hooks.clear();
        else if (e.key === 'g' || e.key === 'G') hooks.flipGravity();
        else if (e.key === 'w' || e.key === 'W') hooks.gust();
        else if (e.key === 'm' || e.key === 'M') hooks.mute();
        else if (e.key === 'h' || e.key === 'H') hooks.help();
      });
    },
  };
}
