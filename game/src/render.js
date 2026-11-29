// Crumbleworks Yard — the renderer. Everything is drawn with canvas
// paths, so materials read by texture (wood grain, steel rivets, rope
// fibres) without a single image file. Beams show their stress as colour:
// calm steel blue, loaded amber, about-to-snap red.
import { CFG } from './config.js';

// Stress colour: 0 = calm steel, 0.6 = amber, 1 = red.
export function stressColor(strain01) {
  const s = Math.max(0, Math.min(1, strain01));
  if (s < 0.5) {
    const k = s / 0.5;
    return `rgb(${Math.round(79 + (242 - 79) * k)},${Math.round(126 + (194 - 126) * k)},${Math.round(168 + (48 - 168) * k)})`;
  }
  const k = (s - 0.5) / 0.5;
  return `rgb(${Math.round(242 + (214 - 242) * k)},${Math.round(194 + (48 - 194) * k)},${Math.round(48 + (48 - 48) * k)})`;
}

export function makeRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const particles = [];   // {x,y,vx,vy,life,maxLife,size,color,kind}
  const floats = [];      // {x,y,text,life,color}

  function spawnDust(x, y, n, rng) {
    for (let i = 0; i < n; i++) {
      particles.push({
        x, y,
        vx: (rng() - 0.5) * 120, vy: -rng() * 90 - 10,
        life: 0.6 + rng() * 0.5, maxLife: 1.1,
        size: 2 + rng() * 4, color: '200,180,140', kind: 'dust',
      });
    }
  }

  function spawnSparks(x, y, n, rng) {
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2;
      const sp = 120 + rng() * 260;
      particles.push({
        x, y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 0.25 + rng() * 0.3, maxLife: 0.55,
        size: 1.5 + rng() * 2, color: '255,190,60', kind: 'spark',
      });
    }
  }

  function spawnConfetti(x, y, n, rng) {
    const cols = ['255,90,90', '90,200,120', '90,140,255', '255,210,60', '200,90,255'];
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (rng() - 0.5) * 2.2;
      const sp = 180 + rng() * 320;
      particles.push({
        x, y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 1 + rng() * 1.2, maxLife: 2.2,
        size: 3 + rng() * 4, color: cols[Math.floor(rng() * cols.length)], kind: 'confetti',
      });
    }
  }

  function floatText(x, y, text, color) {
    floats.push({ x, y, text, life: 1.6, color: color || '#fff' });
  }

  function updateFx(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.vy += (p.kind === 'confetti' ? 320 : 140) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'dust') { p.vx *= 0.98; p.vy *= 0.98; }
    }
    for (let i = floats.length - 1; i >= 0; i--) {
      floats[i].life -= dt;
      floats[i].y -= 26 * dt;
      if (floats[i].life <= 0) floats.splice(i, 1);
    }
  }

  // ---- background ---------------------------------------------------------
  function drawSky(t) {
    const g = ctx.createLinearGradient(0, 0, 0, CFG.H);
    g.addColorStop(0, CFG.SKY_TOP);
    g.addColorStop(0.55, CFG.SKY_MID);
    g.addColorStop(1, CFG.SKY_BOT);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CFG.W, CFG.H);
    // Low sun, soft.
    const sg = ctx.createRadialGradient(1080, 150, 8, 1080, 150, 70);
    sg.addColorStop(0, 'rgba(255,214,140,0.9)');
    sg.addColorStop(0.5, 'rgba(255,170,90,0.3)');
    sg.addColorStop(1, 'rgba(255,170,90,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(990, 60, 180, 180);
    // Distant crane + container silhouettes (parallax, drawn dark).
    ctx.fillStyle = 'rgba(38,44,58,0.55)';
    ctx.fillRect(60, 300, 14, 340);
    ctx.fillRect(60, 300, 260, 12);
    ctx.fillRect(300, 312, 10, 60);
    ctx.fillRect(1050, 360, 16, 280);
    ctx.fillRect(1050, 360, 180, 12);
    ctx.fillRect(1200, 372, 10, 50);
    ctx.fillStyle = 'rgba(52,58,74,0.7)';
    ctx.fillRect(150, 560, 130, 80);
    ctx.fillRect(300, 580, 110, 60);
    ctx.fillRect(880, 575, 120, 65);
    // Container ribs.
    ctx.fillStyle = 'rgba(20,24,34,0.35)';
    for (let x = 158; x < 272; x += 14) ctx.fillRect(x, 560, 4, 80);
    for (let x = 888; x < 992; x += 14) ctx.fillRect(x, 575, 4, 65);
    void t;
  }

  function drawGround(world, mode) {
    for (const s of world.ground) {
      ctx.fillStyle = CFG.GROUND;
      ctx.fillRect(s.x1, s.y1, s.x2 - s.x1, CFG.H - s.y1);
      ctx.fillStyle = CFG.GROUND_DARK;
      ctx.fillRect(s.x1, s.y1, s.x2 - s.x1, 6);
      // Speckles.
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      for (let x = s.x1 + 12; x < s.x2; x += 46) {
        ctx.fillRect(x, s.y1 + 18 + ((x * 7) % 30), 10, 4);
      }
    }
    if (mode === 'bridge') {
      // Hazard stripes on both lips of the chasm.
      const [gx1, gx2] = CFG.BRIDGE_GAP;
      for (const gx of [gx1 - 34, gx2]) {
        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = i % 2 ? CFG.HAZARD_B : CFG.HAZARD_A;
          ctx.beginPath();
          ctx.moveTo(gx + i * 9, CFG.GROUND_Y);
          ctx.lineTo(gx + i * 9 + 9, CFG.GROUND_Y);
          ctx.lineTo(gx + i * 9 + 3, CFG.GROUND_Y + 12);
          ctx.lineTo(gx + i * 9 - 6, CFG.GROUND_Y + 12);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
  }

  // ---- parts ---------------------------------------------------------------
  function drawBeam(c) {
    const { a, b } = c;
    const w = 7;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    ctx.strokeStyle = stressColor(c.strain / c.breakAt);
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    // Rivets along the beam.
    ctx.fillStyle = 'rgba(20,30,44,0.55)';
    const n = Math.max(1, Math.floor(len / 34));
    for (let i = 1; i <= n; i++) {
      const t = i / (n + 1);
      ctx.beginPath();
      ctx.arc(a.x + dx * t, a.y + dy * t, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    void nx; void ny;
  }

  function drawBoxBody(pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fillStyle = CFG.WOOD;
    ctx.fill();
    ctx.strokeStyle = CFG.WOOD_DARK;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Wood grain: two lines across the face.
    ctx.strokeStyle = 'rgba(125,85,39,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo((pts[0].x + pts[3].x) / 2, (pts[0].y + pts[3].y) / 2);
    ctx.lineTo((pts[1].x + pts[2].x) / 2, (pts[1].y + pts[2].y) / 2);
    ctx.stroke();
  }

  function drawBall(p) {
    const g = ctx.createRadialGradient(p.x - p.r * 0.3, p.y - p.r * 0.35, 2, p.x, p.y, p.r);
    if (p.tag === 'payload') {
      g.addColorStop(0, '#ffd76e');
      g.addColorStop(1, '#c78a1b');
    } else {
      g.addColorStop(0, '#8fb6d9');
      g.addColorStop(1, '#2f5b84');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,30,44,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawWheel(hub, rim, r) {
    ctx.fillStyle = '#23262e';
    ctx.beginPath();
    ctx.arc(hub.x, hub.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#454b58';
    ctx.lineWidth = 3;
    ctx.stroke();
    // Spokes.
    ctx.strokeStyle = '#8b93a5';
    ctx.lineWidth = 2.5;
    for (const p of rim) {
      ctx.beginPath();
      ctx.moveTo(hub.x, hub.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    ctx.fillStyle = '#c8ccd6';
    ctx.beginPath();
    ctx.arc(hub.x, hub.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawRope(c) {
    const { a, b } = c;
    ctx.strokeStyle = CFG.ROPE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2 + Math.max(0, Math.hypot(b.x - a.x, b.y - a.y) * 0.04);
    ctx.quadraticCurveTo(mx, my, b.x, b.y);
    ctx.stroke();
  }

  function drawSpring(c) {
    const { a, b } = c;
    const coils = 7;
    const dx = (b.x - a.x) / coils;
    const dy = (b.y - a.y) / coils;
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const nx = (-(b.y - a.y) / len) * 7;
    const ny = ((b.x - a.x) / len) * 7;
    ctx.strokeStyle = '#d7dde6';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    for (let i = 1; i < coils; i++) {
      const s = i % 2 ? 1 : -1;
      ctx.lineTo(a.x + dx * i + nx * s, a.y + dy * i + ny * s);
    }
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  function drawPin(p) {
    ctx.fillStyle = CFG.HAZARD_A;
    ctx.strokeStyle = '#22242a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 12);
    ctx.lineTo(p.x + 10, p.y + 8);
    ctx.lineTo(p.x - 10, p.y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#22242a';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 2, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- markers ---------------------------------------------------------------
  function drawMarkers(state, t) {
    if (state.mode === 'tower') {
      // Pulsing star target.
      const s = CFG.STAR;
      const pulse = 1 + Math.sin(t * 3) * 0.12;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#ffd94a';
      ctx.strokeStyle = '#a87c00';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 9 : 22;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#fff3c4';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TOUCH THE STAR', s.x, s.y - 34);
    }
    if (state.mode === 'catapult') {
      const r = CFG.RING;
      ctx.strokeStyle = '#ff5a5a';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,90,90,0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r + 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd9d9';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TARGET', r.x, r.y - r.r - 14);
    }
    if (state.mode === 'bridge') {
      ctx.fillStyle = '#ffe9b0';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('◀ DOCK', 430, CFG.GROUND_Y - 14);
      ctx.fillText('DOCK ▶', 850, CFG.GROUND_Y - 14);
    }
  }

  // ---- ghost preview -----------------------------------------------------------
  function drawGhost(ghost) {
    if (!ghost) return;
    ctx.save();
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    if (ghost.kind === 'beam' || ghost.kind === 'rope' || ghost.kind === 'spring') {
      ctx.beginPath();
      ctx.moveTo(ghost.x1, ghost.y1);
      ctx.lineTo(ghost.x2, ghost.y2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ghost.x1, ghost.y1, 5, 0, Math.PI * 2);
      ctx.arc(ghost.x2, ghost.y2, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (ghost.kind === 'box') {
      ctx.strokeRect(ghost.x - 22, ghost.y - 22, 44, 44);
    } else if (ghost.kind === 'ball') {
      ctx.beginPath();
      ctx.arc(ghost.x, ghost.y, 18, 0, Math.PI * 2);
      ctx.stroke();
    } else if (ghost.kind === 'wheel') {
      ctx.beginPath();
      ctx.arc(ghost.x, ghost.y, 26, 0, Math.PI * 2);
      ctx.stroke();
    } else if (ghost.kind === 'pin') {
      ctx.beginPath();
      ctx.moveTo(ghost.x, ghost.y - 12);
      ctx.lineTo(ghost.x + 10, ghost.y + 8);
      ctx.lineTo(ghost.x - 10, ghost.y + 8);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---- main draw ------------------------------------------------------------------
  function draw(world, state, tools, dt, t, rng) {
    // Consume world events into particles.
    for (const ev of world.events) {
      if (ev.kind === 'snap') spawnSparks(ev.x, ev.y, 14, rng);
      else if (ev.kind === 'boom') { spawnDust(ev.x, ev.y, 26, rng); spawnSparks(ev.x, ev.y, 18, rng); }
    }
    world.events.length = 0;
    updateFx(dt);

    ctx.save();
    if (world.shake > 0.5) {
      ctx.translate((rng() - 0.5) * world.shake, (rng() - 0.5) * world.shake);
    }
    drawSky(t);
    // Grid, faint, for placement.
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= CFG.W; x += CFG.GRID * 2) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, CFG.GROUND_Y); ctx.stroke();
    }
    for (let y = 0; y <= CFG.GROUND_Y; y += CFG.GRID * 2) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(CFG.W, y); ctx.stroke();
    }
    drawGround(world, state.mode);
    drawMarkers(state, t);

    // Constraints first (beams under bodies), grouped by type.
    for (const c of world.cons) {
      if (c.dead) continue;
      if (c.type === 'beam') drawBeam(c);
      else if (c.type === 'rope') drawRope(c);
      else if (c.type === 'spring') drawSpring(c);
    }
    // Bodies: boxes (4-point groups), balls, wheels, pins.
    const drawn = new Set();
    for (const p of world.points) {
      if (p.dead || drawn.has(p)) continue;
      if (p.tag === 'box' || p.tag === 'cart') {
        const group = world.points.filter((q) => !q.dead && q.tag === p.tag && Math.abs(q.y - p.y) < 60 && Math.abs(q.x - p.x) < 60);
        // Boxes are stored as 4 corners; find the matching quad by weld links.
        const quad = [];
        for (const c of world.cons) {
          if (c.type !== 'weld' || c.dead) continue;
          if (c.a === p && !quad.includes(c.b)) quad.push(c.b);
          if (c.b === p && !quad.includes(c.a)) quad.push(c.a);
        }
        if (quad.length >= 3) {
          const pts = [p, ...quad.slice(0, 3)];
          // Order the corners around their centroid for a clean quad.
          const cx = pts.reduce((s, q) => s + q.x, 0) / 4;
          const cy = pts.reduce((s, q) => s + q.y, 0) / 4;
          pts.sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
          drawBoxBody(pts);
          for (const q of pts) drawn.add(q);
          void group;
        } else {
          drawBall(p);
          drawn.add(p);
        }
      } else if (p.tag === 'ball' || p.tag === 'payload') {
        drawBall(p);
        drawn.add(p);
      } else if (p.tag === 'wheel') {
        // Find this wheel's hub + rim via its weld links.
        const rim = [];
        for (const c of world.cons) {
          if (c.type !== 'weld' || c.dead) continue;
          if (c.a === p && c.b.tag === 'wheel') rim.push(c.b);
          if (c.b === p && c.a.tag === 'wheel') rim.push(c.a);
        }
        if (rim.length >= 6) {
          const r = Math.hypot(rim[0].x - p.x, rim[0].y - p.y);
          drawWheel(p, rim, r);
          drawn.add(p);
          for (const q of rim) drawn.add(q);
        } else {
          drawBall(p);
          drawn.add(p);
        }
      } else if (p.tag === 'pin') {
        drawPin(p);
        drawn.add(p);
      } else {
        // Joint dots.
        ctx.fillStyle = '#dfe6ef';
        ctx.beginPath();
        ctx.arc(p.x, p.y, CFG.POINT_R, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(20,30,44,0.6)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        drawn.add(p);
      }
    }

    // Particles and floating text on top.
    for (const pt of particles) {
      const a = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = `rgba(${pt.color},${a})`;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.textAlign = 'center';
    for (const f of floats) {
      ctx.globalAlpha = Math.max(0, f.life / 1.6);
      ctx.fillStyle = f.color;
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText(f.text, f.x, f.y);
      ctx.globalAlpha = 1;
    }
    drawGhost(tools.state.ghost);
    ctx.restore();
  }

  return { draw, spawnDust, spawnSparks, spawnConfetti, floatText };
}
