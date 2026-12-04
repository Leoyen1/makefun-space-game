// Kestrel Reach — the ship. One job: how the Wayfinder moves: thrust, drift,
// autopilot, fuel and the trail it leaves behind.

import { SHIP, WORLD } from './config.js';

export function createShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2, // facing up
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    cargo: { he3: 0, ti: 0, xeno: 0, relic: 0 },
    thrusting: false,
    autopilot: null, // {x, y} or null
    speed: 0,
    trail: [], // {x, y, life} exhaust particles
  };
}

/**
 * Step the ship for dt seconds. `thrust` is -1..1 along the facing angle (W/S),
 * `strafe` -1..1 sideways (A/D turn instead — see input), `turn` -1..1 to rotate.
 * Autopilot overrides manual thrust when set: steer toward the target, brake
 * inside 40 units, and clear the target on arrival.
 */
export function stepShip(ship, controls, dt) {
  let ax = 0;
  let ay = 0;
  ship.thrusting = false;

  if (ship.autopilot) {
    const dx = ship.autopilot.x - ship.x;
    const dy = ship.autopilot.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= 18) {
      // Arrived: docking thrusters kill the drift, so the ship holds station.
      ship.autopilot = null;
      ship.vx = 0;
      ship.vy = 0;
      ship.speed = 0;
    } else if (ship.fuel > 0) {
      // Ease in: slow down when close, and brake when faster than the approach
      // speed allows. Thrust only once roughly facing the steering direction,
      // so no fuel is wasted pushing sideways while turning.
      const cur = Math.hypot(ship.vx, ship.vy);
      const desired = Math.min(SHIP.maxSpeed, 55 + dist * 0.4);
      const braking = cur > desired;
      const steer = braking ? Math.atan2(-ship.vy, -ship.vx) : Math.atan2(dy, dx);
      let diff = steer - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      ship.angle += Math.max(-SHIP.turnRate * dt, Math.min(SHIP.turnRate * dt, diff));
      let aligned = steer - ship.angle;
      while (aligned > Math.PI) aligned -= Math.PI * 2;
      while (aligned < -Math.PI) aligned += Math.PI * 2;
      if (Math.abs(aligned) < 0.6 && (braking || cur < desired)) {
        ax = Math.cos(ship.angle) * SHIP.thrust;
        ay = Math.sin(ship.angle) * SHIP.thrust;
        ship.thrusting = true;
      }
    }
  } else {
    // Manual: A/D rotate, W thrust forward, S brake/reverse.
    ship.angle += controls.turn * SHIP.turnRate * dt;
    if (controls.thrust !== 0 && ship.fuel > 0) {
      const t = controls.thrust > 0 ? 1 : 0.45;
      ax = Math.cos(ship.angle) * SHIP.thrust * t * Math.abs(controls.thrust);
      ay = Math.sin(ship.angle) * SHIP.thrust * t * Math.abs(controls.thrust);
      ship.thrusting = true;
    }
  }

  if (ship.thrusting) {
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
    // Exhaust particles trail behind the ship.
    const bx = ship.x - Math.cos(ship.angle) * 16;
    const by = ship.y - Math.sin(ship.angle) * 16;
    ship.trail.push({ x: bx, y: by, life: 0.5 });
  }

  ship.vx += ax * dt;
  ship.vy += ay * dt;
  // Drag: space is not quite empty in the Reach.
  const damp = Math.exp(-SHIP.drag * dt);
  ship.vx *= damp;
  ship.vy *= damp;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  const px = ship.x;
  const py = ship.y;
  ship.x = Math.max(24, Math.min(WORLD.width - 24, ship.x + ship.vx * dt));
  ship.y = Math.max(24, Math.min(WORLD.height - 24, ship.y + ship.vy * dt));
  // Soft bounce off the sector edge.
  if (ship.x === 24 || ship.x === WORLD.width - 24) ship.vx *= -0.4;
  if (ship.y === 24 || ship.y === WORLD.height - 24) ship.vy *= -0.4;
  ship.speed = Math.hypot(ship.vx, ship.vy);
  const moved = Math.hypot(ship.x - px, ship.y - py);
  for (const p of ship.trail) p.life -= dt;
  ship.trail = ship.trail.filter((p) => p.life > 0);
  return moved;
}

/** Point the ship at a world position and fly there. */
export function setAutopilot(ship, x, y) {
  ship.autopilot = { x, y };
}
