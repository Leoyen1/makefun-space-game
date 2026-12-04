// Kestrel Reach — rendering. One job: everything drawn on the canvas: the
// starfield, the nebulae, the planets (each kind drawn its own way), the ship
// with its thrust and trail, scan pulses, the flare zone, and the minimap.

import { KINDS, WORLD } from './config.js';
import { mulberry32 } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

/** Precompute the background: three parallax star layers and nebula blobs. */
export function createBackground(seed) {
  const rng = mulberry32(seed * 7919 + 13);
  const layers = [0.25, 0.5, 0.85].map((par, li) => ({
    par,
    stars: Array.from({ length: 130 - li * 30 }, () => ({
      x: rng() * WORLD.width,
      y: rng() * WORLD.height,
      r: 0.5 + rng() * (li === 2 ? 1.6 : 1.0),
      tw: rng() * Math.PI * 2,
      warm: rng() < 0.25,
    })),
  }));
  const nebulae = [
    { x: 700, y: 500, r: 620, c: 'rgba(124, 58, 237, 0.16)' },
    { x: 2900, y: 1500, r: 700, c: 'rgba(13, 148, 136, 0.14)' },
    { x: 1800, y: 300, r: 520, c: 'rgba(234, 88, 12, 0.10)' },
    { x: 2400, y: 2000, r: 560, c: 'rgba(59, 130, 246, 0.12)' },
    { x: 350, y: 1900, r: 480, c: 'rgba(190, 24, 93, 0.10)' },
  ];
  return { layers, nebulae };
}

function drawPlanet(ctx, body, time, view) {
  const kind = KINDS[body.kind];
  const { x, y, r } = body;
  ctx.save();
  ctx.translate(x, y);
  // Glow halo.
  const glow = ctx.createRadialGradient(0, 0, r * 0.7, 0, 0, r * 1.9);
  glow.addColorStop(0, kind.base + '44');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2);
  ctx.fill();

  // Body disc.
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
  g.addColorStop(0, kind.base);
  g.addColorStop(0.75, kind.dark);
  g.addColorStop(1, '#05070d');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Kind-specific surface.
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.rotate(Math.sin(time * 0.05 + body.phase) * 0.08);
  if (body.kind === 'gas') {
    body.bands.forEach((b, i) => {
      ctx.fillStyle = i % 2 ? kind.dark + 'cc' : kind.accent + '55';
      const by = -r + ((i + b) / 5) * 2 * r;
      ctx.fillRect(-r, by, 2 * r, r * 0.16);
    });
    ctx.strokeStyle = kind.accent + '88';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.1, r * 0.34, r * 0.16, -0.4, 0, Math.PI * 2);
    ctx.stroke();
  } else if (body.kind === 'lava') {
    ctx.strokeStyle = kind.accent;
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      const y0 = -r * 0.6 + i * r * 0.4;
      ctx.moveTo(-r, y0);
      ctx.bezierCurveTo(-r * 0.3, y0 + r * 0.25, r * 0.3, y0 - r * 0.25, r, y0);
      ctx.stroke();
    }
    ctx.fillStyle = kind.accent;
    ctx.beginPath();
    ctx.arc(r * 0.3, -r * 0.4, 3 + Math.sin(time * 3) * 1.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    for (const m of body.marks) {
      const mx = Math.cos(m.a) * m.d * r;
      const my = Math.sin(m.a) * m.d * r;
      ctx.fillStyle = body.kind === 'ice' ? 'rgba(255,255,255,0.75)'
        : body.kind === 'crystal' ? kind.accent + 'aa'
        : kind.dark + 'aa';
      ctx.beginPath();
      if (body.kind === 'crystal') {
        ctx.moveTo(mx, my - m.r * r);
        ctx.lineTo(mx + m.r * r * 0.7, my + m.r * r * 0.6);
        ctx.lineTo(mx - m.r * r * 0.7, my + m.r * r * 0.6);
        ctx.closePath();
      } else {
        ctx.arc(mx, my, m.r * r, 0, Math.PI * 2);
      }
      ctx.fill();
    }
  }
  // Terminator: the night side.
  const night = ctx.createLinearGradient(-r, -r, r, r);
  night.addColorStop(0, 'rgba(2,4,10,0)');
  night.addColorStop(1, 'rgba(2,4,10,0.55)');
  ctx.fillStyle = night;
  ctx.fillRect(-r, -r, 2 * r, 2 * r);
  ctx.restore();

  // Rings for gas giants.
  if (body.ring) {
    ctx.strokeStyle = kind.accent + '99';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.7, r * 0.42, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = kind.base + '55';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.85, r * 0.5, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Keystone marker: a diamond above the body.
  if (body.keystone) {
    const bob = Math.sin(time * 2 + body.phase) * 4;
    ctx.fillStyle = body.scanned ? '#7fe7ff' : '#ffd76a';
    ctx.beginPath();
    ctx.moveTo(0, -r - 26 + bob);
    ctx.lineTo(7, -r - 17 + bob);
    ctx.lineTo(0, -r - 8 + bob);
    ctx.lineTo(-7, -r - 17 + bob);
    ctx.closePath();
    ctx.fill();
  }
  // Name label — only when the whole label block sits inside the viewport,
  // so a half-visible body never leaves a clipped label on the screen edge.
  const labelX = view.w / 2 + (x - view.x) * view.zoom;
  const labelTop = view.h / 2 + (y - view.y) * view.zoom + (r + 6) * view.zoom;
  const labelBottom = view.h / 2 + (y - view.y) * view.zoom + (r + 38) * view.zoom;
  if (labelX > -80 && labelX < view.w + 80 && labelTop > 6 && labelBottom < view.h - 4) {
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.92)';
    ctx.fillText(body.name, 0, r + 20);
    if (body.scanned && !body.beacon) {
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(127, 231, 255, 0.85)';
      ctx.fillText('charted', 0, r + 36);
    }
  }
  ctx.restore();
}

function drawBeacon(ctx, body, time, view) {
  const { x, y } = body;
  ctx.save();
  ctx.translate(x, y);
  const pulse = 1 + Math.sin(time * 2) * 0.08;
  ctx.strokeStyle = '#7fe7ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 34 * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.rotate(time * 0.5);
  ctx.strokeStyle = 'rgba(127, 231, 255, 0.6)';
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.arc(0, 0, 46, (i * Math.PI * 2) / 3, (i * Math.PI * 2) / 3 + 0.9);
    ctx.stroke();
  }
  ctx.rotate(-time * 0.5);
  ctx.fillStyle = '#e2f6ff';
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0b3a6b';
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  // Labels — only when they sit inside the viewport (same rule as planets).
  const labelX = view.w / 2 + (x - view.x) * view.zoom;
  const labelTop = view.h / 2 + (y - view.y) * view.zoom + 52 * view.zoom;
  const labelBottom = view.h / 2 + (y - view.y) * view.zoom + 84 * view.zoom;
  if (labelX > -80 && labelX < view.w + 80 && labelTop > 6 && labelBottom < view.h - 4) {
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.92)';
    ctx.fillText('Meridian Station', 0, 66);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(127, 231, 255, 0.85)';
    ctx.fillText('home · refuel', 0, 82);
  }
  ctx.restore();
}

function drawShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  // Exhaust trail.
  for (const p of ship.trail) {
    ctx.globalAlpha = Math.max(0, p.life * 1.6);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(p.x - ship.x, p.y - ship.y, 3 + (0.5 - p.life) * 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Autopilot line.
  if (ship.autopilot) {
    ctx.strokeStyle = 'rgba(127, 231, 255, 0.45)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(ship.autopilot.x - ship.x, ship.autopilot.y - ship.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#7fe7ff';
    ctx.beginPath();
    ctx.arc(ship.autopilot.x - ship.x, ship.autopilot.y - ship.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.rotate(ship.angle + Math.PI / 2);
  // Thrust flame.
  if (ship.thrusting) {
    const f = 14 + Math.sin(time * 40) * 4;
    const fg = ctx.createLinearGradient(0, 10, 0, 10 + f);
    fg.addColorStop(0, '#ffe9a8');
    fg.addColorStop(0.5, '#ff9d45');
    fg.addColorStop(1, 'rgba(255, 80, 40, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-5, 10);
    ctx.lineTo(0, 10 + f);
    ctx.lineTo(5, 10);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a dart silhouette you know at a glance.
  ctx.fillStyle = '#e8eef7';
  ctx.strokeStyle = '#7fe7ff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(10, 10);
  ctx.lineTo(4, 6);
  ctx.lineTo(-4, 6);
  ctx.lineTo(-10, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#0ea5e9';
  ctx.beginPath();
  ctx.arc(0, -4, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The whole world frame. `view` is {x, y, zoom, w, h} (camera). */
export function drawWorld(ctx, bg, world, ship, view, fx, time) {
  const { w, h } = view;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#04060d';
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2 - view.x * view.zoom, h / 2 - view.y * view.zoom);
  ctx.scale(view.zoom, view.zoom);
  // Nebulae (screen-space parallax would be nicer, world-space is deterministic).
  for (const n of bg.nebulae) {
    const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    g.addColorStop(0, n.c);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Stars.
  for (const layer of bg.layers) {
    for (const s of layer.stars) {
      const tw = 0.55 + 0.45 * Math.sin(time * 1.5 + s.tw);
      ctx.globalAlpha = tw;
      ctx.fillStyle = s.warm ? '#ffe9c4' : '#dbeafe';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // Sector border.
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.setLineDash([10, 8]);
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, WORLD.width, WORLD.height);
  ctx.setLineDash([]);
  // Flare zone.
  if (world.flare && time >= world.flare.at && time < world.flare.until) {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.10)';
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(world.flare.x, world.flare.y, world.flare.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(254, 202, 202, 0.9)';
    ctx.fillText('SOLAR FLARE', world.flare.x, world.flare.y);
  }
  // Bodies.
  for (const b of world.bodies) {
    if (b.beacon) drawBeacon(ctx, b, time, view);
    else drawPlanet(ctx, b, time, view);
  }
  // Scan pulse rings.
  if (fx.scan) {
    const p = 1 - fx.scan.t / fx.scan.dur;
    ctx.strokeStyle = `rgba(127, 231, 255, ${0.8 * p})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, 40 + (1 - p) * 320, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(127, 231, 255, ${0.4 * p})`;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, 20 + (1 - p) * 200, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Harvest beam.
  if (fx.harvest && fx.harvest.target) {
    const t = fx.harvest.target;
    ctx.strokeStyle = 'rgba(255, 215, 106, 0.8)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(t.x, t.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const prog = 1 - fx.harvest.t / fx.harvest.dur;
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r + 12, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
    ctx.stroke();
  }
  drawShip(ctx, ship, time);
  ctx.restore();

  // Selection ring around the hovered/selected body (screen space, drawn last).
  if (fx.selected) {
    const sx = w / 2 + (fx.selected.x - view.x) * view.zoom;
    const sy = h / 2 + (fx.selected.y - view.y) * view.zoom;
    const sr = fx.selected.r * view.zoom;
    if (sx > -sr && sx < w + sr && sy > -sr && sy < h + sr) {
      ctx.strokeStyle = 'rgba(255, 215, 106, 0.9)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(sx, sy, sr + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
}

/** The corner minimap: the whole sector, bodies, beacon and ship at a glance. */
export function drawMinimap(ctx, world, ship, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 8, 18, 0.78)';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.fill();
  ctx.stroke();
  const sx = w / WORLD.width;
  const sy = h / WORLD.height;
  for (const b of world.bodies) {
    const bx = x + b.x * sx;
    const by = y + b.y * sy;
    if (b.beacon) {
      ctx.fillStyle = '#7fe7ff';
      ctx.fillRect(bx - 3, by - 3, 6, 6);
    } else {
      ctx.fillStyle = b.scanned ? '#7fe7ff' : b.keystone ? '#ffd76a' : '#94a3b8';
      ctx.beginPath();
      ctx.arc(bx, by, b.keystone ? 3.5 : 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (world.flare && world.time >= world.flare.at && world.time < world.flare.until) {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
    ctx.beginPath();
    ctx.arc(x + world.flare.x * sx, y + world.flare.y * sy, world.flare.r * sx, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(x + ship.x * sx, y + ship.y * sy - 5);
  ctx.lineTo(x + ship.x * sx + 4, y + ship.y * sy + 4);
  ctx.lineTo(x + ship.x * sx - 4, y + ship.y * sy + 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
