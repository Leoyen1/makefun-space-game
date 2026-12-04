// The SS Wayfinder: thrust physics, drift and the autopilot.
// Autopilot rules (they matter — a sloppy pilot orbits its target forever):
// brake against velocity, thrust only when roughly facing the steering
// direction, and snap velocity to zero on arrival so the ship holds station.

import { SHIP } from './config.js';
import { angleDiff, angleTo, clamp, dist2 } from './random.js';

export function createShip() {
  return {
    x: SHIP.startX,
    y: SHIP.startY,
    vx: 0,
    vy: 0,
    angle: 0,            // facing, radians; 0 = east
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    thrusting: false,
    autopilot: null,     // { x, y } or null
    docked: false,
  };
}

export function setAutopilot(ship, x, y) {
  ship.autopilot = { x, y };
}

export function clearAutopilot(ship) {
  ship.autopilot = null;
}

// Manual thrust: keys { up, down, left, right } push the ship in screen
// directions; the nose follows the velocity. Returns true while thrusting.
function manualThrust(ship, keys, dt) {
  let ax = 0;
  let ay = 0;
  if (keys.up) ay -= 1;
  if (keys.down) ay += 1;
  if (keys.left) ax -= 1;
  if (keys.right) ax += 1;
  if (ax === 0 && ay === 0) return false;
  const len = Math.hypot(ax, ay);
  ax /= len;
  ay /= len;
  ship.vx += ax * SHIP.accel * dt;
  ship.vy += ay * SHIP.accel * dt;
  ship.angle = Math.atan2(ay, ax);
  return true;
}

// Autopilot: steer toward the target, braking against sideways drift.
// Thrust only while the nose is within ~0.6 rad of the steering direction.
function autopilotThrust(ship, dt) {
  const t = ship.autopilot;
  if (!t) return false;
  const dx = t.x - ship.x;
  const dy = t.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (dist <= 8 && speed < 25) {
    ship.vx = 0;
    ship.vy = 0;
    ship.autopilot = null;
    return false;
  }
  // Desired velocity: cruise toward the target, slowing as we close in.
  const cruise = clamp(dist * 0.9, 40, 235);
  const wantVx = (dx / (dist || 1)) * cruise;
  const wantVy = (dy / (dist || 1)) * cruise;
  const steerX = wantVx - ship.vx;
  const steerY = wantVy - ship.vy;
  const steerLen = Math.hypot(steerX, steerY);
  if (steerLen < 4) return false;
  const steerAngle = Math.atan2(steerY, steerX);
  const diff = angleDiff(ship.angle, steerAngle);
  // Turn the nose toward the steering direction first.
  const turn = clamp(diff, -SHIP.turnRate * dt, SHIP.turnRate * dt);
  ship.angle += turn;
  // Thrust only when roughly facing where we need to go.
  if (Math.abs(angleDiff(ship.angle, steerAngle)) < 0.6) {
    ship.vx += Math.cos(ship.angle) * SHIP.accel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.accel * dt;
    return true;
  }
  return false;
}

export function stepShip(ship, keys, dt) {
  let thrusting = false;
  if (ship.fuel > 0) {
    if (keys.up || keys.down || keys.left || keys.right) {
      clearAutopilot(ship);
      thrusting = manualThrust(ship, keys, dt);
    } else if (ship.autopilot) {
      thrusting = autopilotThrust(ship, dt);
    }
  } else {
    ship.autopilot = null;
  }
  if (thrusting) {
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
  }
  // Drag + integrate.
  const damp = Math.exp(-SHIP.drag * dt);
  ship.vx *= damp;
  ship.vy *= damp;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // Sector walls are soft: bounce back in, scrubbing a little hull.
  if (ship.x < 20) { ship.x = 20; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > 3580) { ship.x = 3580; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < 20) { ship.y = 20; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > 2180) { ship.y = 2180; ship.vy = -Math.abs(ship.vy) * 0.4; }
  ship.thrusting = thrusting;
  // Keep the facing angle wrapped so it never grows without bound.
  if (ship.angle > Math.PI || ship.angle <= -Math.PI) {
    ship.angle = Math.atan2(Math.sin(ship.angle), Math.cos(ship.angle));
  }
  return thrusting;
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

export function isDriftingDead(ship) {
  return ship.fuel <= 0 && shipSpeed(ship) < 6;
}

export function angleToTarget(ship, x, y) {
  return angleTo(ship.x, ship.y, x, y);
}

export { dist2 };
