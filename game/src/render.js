// Canvas rendering: the sector, the ship, effects and the minimap.
// Everything draws from game state; nothing here mutates it.

import { WORLD_W, WORLD_H, KIND_STYLE } from './config.js';
import { clamp } from './random.js';

export function createCamera(viewW, viewH) {
  return { x: 0, y: 0, w: viewW, h: viewH };
}

export function followCamera(cam, ship) {
  cam.x = clamp(ship.x - cam.w / 2, -80, WORLD_W - cam.w + 80);
  cam.y = clamp(ship.y - cam.h / 2, -80, WORLD_H - cam.h + 80);
}

export function drawWorld(ctx, game, cam) {
  const { world, ship, fx, channel } = game;
  ctx.fillStyle = '#04060d';
  ctx.fillRect(0, 0, cam.w, cam.h);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);

  drawNebulae(ctx, world);
  drawStars(ctx, world, cam);
  drawSectorFrame(ctx);
  drawFlare(ctx, world);
  drawBeacon(ctx, world, game.time);
  for (const b of world.bodies) drawBody(ctx, b, game.time);
  drawFx(ctx, fx);
  drawShip(ctx, ship, game.time);
  drawSelection(ctx, game);
  drawChannelRing(ctx, game);
  if (ship.autopilot) drawAutopilotMarker(ctx, ship);
  ctx.restore();

  // Vignette + scanline-free darkening at the edges, drawn in screen space.
  const vg = ctx.createRadialGradient(
    cam.w / 2, cam.h / 2, Math.min(cam.w, cam.h) * 0.42,
    cam.w / 2, cam.h / 2, Math.max(cam.w, cam.h) * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,10,0.35)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, cam.w, cam.h);
  void channel;
}

function drawNebulae(ctx, world) {
  for (const n of world.nebulae) {
    const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    g.addColorStop(0, `hsla(${n.hue}, 70%, 45%, ${n.a})`);
    g.addColorStop(1, 'hsla(220, 70%, 40%, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStars(ctx, world, cam) {
  for (const s of world.stars) {
    if (s.x < cam.x - 10 || s.x > cam.x + cam.w + 10) continue;
    if (s.y < cam.y - 10 || s.y > cam.y + cam.h + 10) continue;
    const tw = 0.55 + 0.45 * Math.sin(world.time * 1.4 + s.tw);
    ctx.globalAlpha = tw;
    ctx.fillStyle = '#dfeeff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSectorFrame(ctx) {
  ctx.strokeStyle = 'rgba(127, 212, 255, 0.28)';
  ctx.lineWidth = 2;
  ctx.setLineDash([14, 10]);
  ctx.strokeRect(0, 0, WORLD_W, WORLD_H);
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(127, 212, 255, 0.6)';
  ctx.font = '12px "Segoe UI", sans-serif';
  ctx.fillText('SECTOR BOUNDARY — KESTREL REACH', 24, 28);
}

function drawFlare(ctx, world) {
  const f = world.flare;
  if (!f.active) return;
  const pulse = 0.10 + 0.05 * Math.sin(world.time * 3);
  const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
  g.addColorStop(0, `rgba(255, 90, 40, ${pulse + 0.10})`);
  g.addColorStop(0.75, `rgba(255, 60, 20, ${pulse})`);
  g.addColorStop(1, 'rgba(255, 60, 20, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 120, 60, 0.7)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffb37a';
  ctx.font = 'bold 13px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SOLAR FLARE', f.x, f.y - f.r - 10);
  ctx.textAlign = 'left';
}

function drawBeacon(ctx, world, time) {
  const b = world.beacon;
  const pulse = 0.5 + 0.5 * Math.sin(time * 2.2);
  const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r * 3.2);
  g.addColorStop(0, `rgba(125, 255, 176, ${0.22 + pulse * 0.10})`);
  g.addColorStop(1, 'rgba(125, 255, 176, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.r * 3.2, 0, Math.PI * 2);
  ctx.fill();
  // Station: hub + ring + spokes.
  ctx.fillStyle = '#2f9e6e';
  ctx.strokeStyle = '#c4ffdd';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(b.x, b.y, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + time * 0.15;
    ctx.beginPath();
    ctx.moveTo(b.x + Math.cos(a) * 12, b.y + Math.sin(a) * 12);
    ctx.lineTo(b.x + Math.cos(a) * b.r, b.y + Math.sin(a) * b.r);
    ctx.stroke();
  }
  drawLabel(ctx, b.x, b.y - b.r - 12, 'MERIDIAN STATION', '#c4ffdd');
}

function drawBody(ctx, b, time) {
  const st = KIND_STYLE[b.kind] || KIND_STYLE.rock;
  const x = b.x;
  const y = b.y;
  const r = b.r;

  if (b.kind === 'comet') {
    // Ashen tail streaming behind the head.
    const tailA = b.spin + time * 0.05;
    const tx = x - Math.cos(tailA) * 150;
    const ty = y - Math.sin(tailA) * 150;
    const tg = ctx.createLinearGradient(x, y, tx, ty);
    tg.addColorStop(0, 'rgba(220, 228, 235, 0.55)');
    tg.addColorStop(1, 'rgba(220, 228, 235, 0)');
    ctx.strokeStyle = tg;
    ctx.lineWidth = r * 0.9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }

  // Atmosphere glow.
  const glow = ctx.createRadialGradient(x, y, r * 0.7, x, y, r * 1.7);
  glow.addColorStop(0, st.glow + '22');
  glow.addColorStop(1, st.glow + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.7, 0, Math.PI * 2);
  ctx.fill();

  // Body disc.
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, st.land);
  g.addColorStop(0.55, st.base);
  g.addColorStop(1, st.dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  // Surface detail per kind.
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  if (b.kind === 'gas') {
    for (let i = 0; i < 6; i++) {
      const yy = y - r + ((i + 0.5) / 6) * r * 2;
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.14)' : 'rgba(90,50,20,0.18)';
      ctx.fillRect(x - r, yy - r * 0.09 + Math.sin(b.bandPhase + i) * 3, r * 2, r * 0.18);
    }
    // Great storm spot.
    ctx.fillStyle = 'rgba(190, 90, 40, 0.55)';
    ctx.beginPath();
    ctx.ellipse(x + r * 0.3, y + r * 0.25, r * 0.22, r * 0.13, 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (b.kind === 'lava') {
    ctx.strokeStyle = 'rgba(255, 220, 120, 0.85)';
    ctx.lineWidth = 2.5;
    for (const s of b.spots) {
      ctx.beginPath();
      ctx.arc(x + Math.cos(s.a + b.spin * 0.02) * s.d * r,
              y + Math.sin(s.a + b.spin * 0.02) * s.d * r, s.r * r * 0.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (b.kind === 'crystal') {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (const s of b.spots) {
      const px = x + Math.cos(s.a) * s.d * r;
      const py = y + Math.sin(s.a) * s.d * r;
      ctx.beginPath();
      ctx.moveTo(px, py - s.r * r);
      ctx.lineTo(px + s.r * r * 0.4, py + s.r * r * 0.5);
      ctx.lineTo(px - s.r * r * 0.4, py + s.r * r * 0.5);
      ctx.closePath();
      ctx.fill();
    }
  } else if (b.kind === 'derelict') {
    ctx.strokeStyle = '#c4d8e4';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.8, y);
    ctx.lineTo(x + r * 0.8, y);
    ctx.moveTo(x - r * 0.4, y - r * 0.45);
    ctx.lineTo(x + r * 0.5, y - r * 0.45);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 196, 107, 0.9)';
    ctx.beginPath();
    ctx.arc(x + r * 0.3, y - r * 0.1, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (b.kind === 'artifact') {
    const pulse = 0.5 + 0.5 * Math.sin(time * 3.5);
    ctx.strokeStyle = `rgba(255, 157, 245, ${0.5 + pulse * 0.5})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y - r * 0.7);
    ctx.lineTo(x + r * 0.5, y);
    ctx.lineTo(x, y + r * 0.7);
    ctx.lineTo(x - r * 0.5, y);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = `rgba(255, 157, 245, ${0.25 + pulse * 0.3})`;
    ctx.fill();
  } else {
    // Generic mottling: craters / ice ridges / canopy blobs.
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (const s of b.spots) {
      ctx.beginPath();
      ctx.arc(x + Math.cos(s.a) * s.d * r, y + Math.sin(s.a) * s.d * r, s.r * r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    for (const s of b.spots) {
      ctx.beginPath();
      ctx.arc(x + Math.cos(s.a + 1.2) * s.d * r * 0.9, y + Math.sin(s.a + 1.2) * s.d * r * 0.9, s.r * r * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Terminator shadow on the night side.
  ctx.fillStyle = 'rgba(0, 0, 10, 0.28)';
  ctx.beginPath();
  ctx.arc(x, y, r, Math.PI * 0.15, Math.PI * 0.85);
  ctx.arc(x, y, r, Math.PI * 0.85, Math.PI * 0.15, true);
  ctx.fill();

  // Rings for the gas giant.
  if (b.kind === 'gas') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.32);
    ctx.strokeStyle = 'rgba(255, 233, 196, 0.75)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.85, r * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 233, 196, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 2.15, r * 0.52, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Keystone marker: a small diamond above the world.
  if (b.keystone) {
    const ky = y - r - 26;
    ctx.fillStyle = b.scanned ? '#7dffb0' : '#ffc46b';
    ctx.beginPath();
    ctx.moveTo(x, ky - 6);
    ctx.lineTo(x + 5, ky);
    ctx.lineTo(x, ky + 6);
    ctx.lineTo(x - 5, ky);
    ctx.closePath();
    ctx.fill();
  }

  // Scanned ring + name label.
  if (b.scanned) {
    ctx.strokeStyle = 'rgba(127, 255, 176, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, r + 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawLabel(ctx, x, y + r + 18, b.name.toUpperCase(), b.scanned ? '#c4ffdd' : '#d8ecff');
}

function drawLabel(ctx, x, y, text, color) {
  ctx.font = 'bold 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(3, 6, 14, 0.65)';
  const w = ctx.measureText(text).width + 10;
  ctx.fillRect(x - w / 2, y - 10, w, 15);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y + 2);
  ctx.textAlign = 'left';
}

function drawShip(ctx, ship, time) {
  const x = ship.x;
  const y = ship.y;
  ctx.save();
  ctx.translate(x, y);
  // Engine flame while thrusting.
  if (ship.thrusting) {
    const flick = 10 + Math.random() * 8;
    ctx.fillStyle = 'rgba(255, 180, 80, 0.9)';
    ctx.beginPath();
    ctx.moveTo(-10, 5);
    ctx.lineTo(-10 - flick, 0);
    ctx.lineTo(-10, -5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 240, 180, 0.9)';
    ctx.beginPath();
    ctx.moveTo(-10, 3);
    ctx.lineTo(-10 - flick * 0.55, 0);
    ctx.lineTo(-10, -3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.rotate(ship.angle);
  // Hull: a swept survey dart.
  ctx.fillStyle = '#dfe9f2';
  ctx.strokeStyle = '#7fd4ff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-10, 8);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-10, -8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#2f9e6e';
  ctx.beginPath();
  ctx.arc(4, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Soft glow under the ship so it reads at a glance.
  const g = ctx.createRadialGradient(x, y, 0, x, y, 26);
  g.addColorStop(0, 'rgba(127, 212, 255, 0.18)');
  g.addColorStop(1, 'rgba(127, 212, 255, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, 26, 0, Math.PI * 2);
  ctx.fill();
  void time;
}

function drawSelection(ctx, game) {
  const sel = game.selected;
  if (!sel) return;
  const x = sel.x;
  const y = sel.y;
  const r = (sel.r || 20) + 12;
  ctx.strokeStyle = 'rgba(127, 212, 255, 0.9)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawChannelRing(ctx, game) {
  const ch = game.channel;
  if (!ch) return;
  const x = game.ship.x;
  const y = game.ship.y;
  const p = clamp(ch.elapsed / ch.seconds, 0, 1);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x, y, 30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = ch.kind === 'scan' ? '#7fd4ff' : '#ffc46b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x, y, 30, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
  ctx.stroke();
}

function drawAutopilotMarker(ctx, ship) {
  const t = ship.autopilot;
  ctx.strokeStyle = 'rgba(127, 212, 255, 0.8)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(t.x - 10, t.y);
  ctx.lineTo(t.x + 10, t.y);
  ctx.moveTo(t.x, t.y - 10);
  ctx.lineTo(t.x, t.y + 10);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(t.x, t.y, 14, 0, Math.PI * 2);
  ctx.stroke();
}

function drawFx(ctx, fx) {
  for (const f of fx) {
    if (f.kind === 'pulse') {
      const p = clamp(f.age / f.life, 0, 1);
      const radius = 20 + p * f.maxR;
      ctx.strokeStyle = `rgba(127, 212, 255, ${0.85 * (1 - p)})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(f.x, f.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(127, 212, 255, ${0.4 * (1 - p)})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, radius * 0.7, 0, Math.PI * 2);
      ctx.stroke();
    } else if (f.kind === 'beam') {
      const p = clamp(f.age / f.life, 0, 1);
      ctx.strokeStyle = `rgba(255, 196, 107, ${0.9 * (1 - p)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(f.x1, f.y1);
      ctx.lineTo(f.x2, f.y2);
      ctx.stroke();
    } else if (f.kind === 'burst') {
      const p = clamp(f.age / f.life, 0, 1);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + f.seed;
        const d = p * 46;
        ctx.fillStyle = `rgba(255, 220, 140, ${0.9 * (1 - p)})`;
        ctx.beginPath();
        ctx.arc(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

export function drawMinimap(mctx, game) {
  const { world, ship } = game;
  const W = 220;
  const H = 134;
  const sx = W / WORLD_W;
  const sy = H / WORLD_H;
  mctx.clearRect(0, 0, W, H);
  mctx.fillStyle = '#050a16';
  mctx.fillRect(0, 0, W, H);
  if (world.flare.active) {
    mctx.fillStyle = 'rgba(255, 90, 40, 0.35)';
    mctx.beginPath();
    mctx.arc(world.flare.x * sx, world.flare.y * sy, world.flare.r * sx, 0, Math.PI * 2);
    mctx.fill();
  }
  for (const b of world.bodies) {
    const st = KIND_STYLE[b.kind] || KIND_STYLE.rock;
    mctx.fillStyle = b.keystone ? (b.scanned ? '#7dffb0' : '#ffc46b') : st.base;
    mctx.beginPath();
    mctx.arc(b.x * sx, b.y * sy, Math.max(2.5, b.r * sx), 0, Math.PI * 2);
    mctx.fill();
  }
  mctx.fillStyle = '#7dffb0';
  mctx.beginPath();
  mctx.arc(world.beacon.x * sx, world.beacon.y * sy, 4, 0, Math.PI * 2);
  mctx.fill();
  if (ship.autopilot) {
    mctx.strokeStyle = '#7fd4ff';
    mctx.beginPath();
    mctx.moveTo(ship.x * sx, ship.y * sy);
    mctx.lineTo(ship.autopilot.x * sx, ship.autopilot.y * sy);
    mctx.stroke();
  }
  // Ship marker: white triangle pointing along the facing.
  mctx.save();
  mctx.translate(ship.x * sx, ship.y * sy);
  mctx.rotate(ship.angle);
  mctx.fillStyle = '#ffffff';
  mctx.beginPath();
  mctx.moveTo(6, 0);
  mctx.lineTo(-4, 4);
  mctx.lineTo(-4, -4);
  mctx.closePath();
  mctx.fill();
  mctx.restore();
  // Viewport rectangle.
  mctx.strokeStyle = 'rgba(127, 212, 255, 0.5)';
  mctx.strokeRect(0, 0, W, H);
}
