// The sector: bodies, cargo, score, log, flare and the rules that turn a
// scan or a harvest into points. Pure state + rules; no drawing, no input.

import {
  BODIES, ANOMALIES, BEACON, SCORE, FLARE_AT, FLARE_RADIUS, FLARE_DPS,
  GAS_SKIM_FUEL, HARVEST_RANGE, SCAN_RANGE, MISSION_SECONDS,
} from './config.js';
import { mulberry32, range, dist2, clamp } from './random.js';

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const bodies = [...BODIES, ...ANOMALIES].map((def) => ({
    ...def,
    yield: { ...def.yield },
    scanned: false,
    harvested: false,
    // cosmetic variation, seeded so a seed always looks the same
    spin: range(rng, 0, Math.PI * 2),
    spots: Array.from({ length: 5 }, () => ({
      a: range(rng, 0, Math.PI * 2),
      d: range(rng, 0.15, 0.8),
      r: range(rng, 0.08, 0.2),
    })),
    bandPhase: range(rng, 0, Math.PI * 2),
  }));
  const stars = Array.from({ length: 420 }, () => ({
    x: range(rng, 0, 3600), y: range(rng, 0, 2200),
    r: range(rng, 0.5, 1.8), tw: range(rng, 0, Math.PI * 2),
  }));
  const nebulae = Array.from({ length: 9 }, () => ({
    x: range(rng, 200, 3400), y: range(rng, 200, 2000),
    r: range(rng, 260, 560),
    hue: pickHue(rng),
    a: range(rng, 0.05, 0.11),
  }));
  // Flare spawns away from the usual survey route so the staged victory run
  // is not ambushed by it; in normal play it is a random sector point.
  const flareX = seed === 1 ? 3400 : range(rng, 400, 3200);
  const flareY = seed === 1 ? 300 : range(rng, 300, 1900);
  return {
    seed,
    bodies,
    beacon: { ...BEACON },
    stars,
    nebulae,
    time: 0,                       // seconds since launch
    clockLeft: MISSION_SECONDS,
    score: 0,
    cargo: { he3: 0, ti: 0, xeno: 0, relic: 0 },
    scannedCount: 0,
    harvestedCount: 0,
    keystonesScanned: 0,
    keystonesTotal: BODIES.filter((b) => b.keystone).length,
    relicFound: false,
    artifactFound: false,
    derelictSalvaged: false,
    log: [],
    flare: {
      active: false, x: flareX, y: flareY, r: FLARE_RADIUS,
      vx: range(rng, -9, 9), vy: range(rng, -6, 6),
      warned: false,
    },
  };
}

function pickHue(rng) {
  const hues = [210, 265, 190, 320, 30];
  return hues[Math.floor(rng() * hues.length)];
}

export function addLog(world, text, kind = 'info') {
  world.log.push({ text, kind, at: world.time });
  if (world.log.length > 40) world.log.shift();
}

export function keystoneList(world) {
  return world.bodies.filter((b) => b.keystone);
}

export function nearestBody(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist * maxDist;
  for (const b of world.bodies) {
    const d = dist2(x, y, b.x, b.y);
    if (d < bestD) { bestD = d; best = b; }
  }
  const bd = dist2(x, y, world.beacon.x, world.beacon.y);
  if (bd < bestD) return world.beacon;
  return best;
}

export function bodyAt(world, x, y) {
  for (const b of world.bodies) {
    if (dist2(x, y, b.x, b.y) < (b.r + 14) * (b.r + 14)) return b;
  }
  if (dist2(x, y, world.beacon.x, world.beacon.y) < (world.beacon.r + 16) * (world.beacon.r + 16)) {
    return world.beacon;
  }
  return null;
}

// Score a scan. Returns the points gained (0 when there was nothing new).
export function applyScan(world, body) {
  if (!body || body.id === 'beacon') return 0;
  if (body.scanned) return 0;
  body.scanned = true;
  world.scannedCount += 1;
  let gained = body.keystone ? SCORE.keystoneScan : SCORE.scan;
  if (body.keystone) world.keystonesScanned += 1;
  world.score += gained;
  const tag = body.keystone ? 'KEYSTONE CHARTED' : 'Scanned';
  addLog(world, `${tag}: ${body.name} — ${yieldText(body.yield)}`, body.keystone ? 'find' : 'scan');
  if (body.kind === 'artifact') {
    world.artifactFound = true;
    world.score += SCORE.artifact;
    gained += SCORE.artifact;
    addLog(world, `UNKNOWN SIGNAL decoded — the Voss Artifact answers in prime numbers. +${SCORE.artifact}`, 'find');
  }
  if (body.kind === 'comet') {
    addLog(world, `Ashen Comet tracked — its ash tail is rich in helium-3.`, 'scan');
  }
  return gained;
}

// Score a harvest. Returns { gained, fuel }.
export function applyHarvest(world, body) {
  if (!body || body.id === 'beacon') return { gained: 0, fuel: 0 };
  if (body.harvested) return { gained: 0, fuel: 0 };
  body.harvested = true;
  world.harvestedCount += 1;
  const y = body.yield;
  world.cargo.he3 += y.he3;
  world.cargo.ti += y.ti;
  world.cargo.xeno += y.xeno;
  world.cargo.relic += y.relic;
  let gained = y.he3 * SCORE.he3 + y.ti * SCORE.ti + y.xeno * SCORE.xeno + y.relic * SCORE.relic;
  let fuel = 0;
  if (body.kind === 'gas') {
    fuel = GAS_SKIM_FUEL;
    addLog(world, `Skimmed Sable-9 — He-3 +${y.he3}, fuel +${fuel}.`, 'good');
  } else if (body.kind === 'derelict') {
    world.derelictSalvaged = true;
    gained += SCORE.derelict;
    addLog(world, `Salvaged SS Halcyon — her log names a lost colony fleet. +${SCORE.derelict}`, 'find');
    if (y.relic > 0) addLog(world, `Recovered a relic from the Halcyon's vault.`, 'find');
  } else {
    addLog(world, `Harvested ${body.name} — ${yieldText(y)}.`, 'good');
  }
  if (y.relic > 0 && !world.relicFound) {
    world.relicFound = true;
    gained += SCORE.relicFind;
    addLog(world, `RELIC recovered — an object older than the sector itself. +${SCORE.relicFind}`, 'find');
  }
  world.score += gained;
  return { gained, fuel };
}

export function yieldText(y) {
  const parts = [];
  if (y.he3) parts.push(`He-3 ${y.he3}`);
  if (y.ti) parts.push(`Ti ${y.ti}`);
  if (y.xeno) parts.push(`Xeno ${y.xeno}`);
  if (y.relic) parts.push(`Relic ${y.relic}`);
  return parts.length ? parts.join(' · ') : 'no usable yield';
}

export function allKeystonesScanned(world) {
  return world.keystonesScanned >= world.keystonesTotal;
}

// Advance the clock and the flare. Returns 'flare' on the tick the flare
// first appears, so the UI can banner it.
export function stepWorld(world, dt) {
  world.time += dt;
  world.clockLeft = Math.max(0, MISSION_SECONDS - world.time);
  if (!world.flare.active && world.time >= FLARE_AT) {
    world.flare.active = true;
    addLog(world, 'SOLAR FLARE — a charged storm front is sweeping the sector. Keep clear.', 'warn');
    return 'flare';
  }
  if (world.flare.active) {
    const f = world.flare;
    f.x = clamp(f.x + f.vx * dt, f.r, 3600 - f.r);
    f.y = clamp(f.y + f.vy * dt, f.r, 2200 - f.r);
    if (f.x <= f.r || f.x >= 3600 - f.r) f.vx *= -1;
    if (f.y <= f.r || f.y >= 2200 - f.r) f.vy *= -1;
  }
  return null;
}

export function flareDamage(world, ship) {
  if (!world.flare.active) return 0;
  const d = dist2(ship.x, ship.y, world.flare.x, world.flare.y);
  if (d < world.flare.r * world.flare.r) return FLARE_DPS;
  return 0;
}

export function inScanRange(world, ship, body) {
  if (!body || body.id === 'beacon') return false;
  return dist2(ship.x, ship.y, body.x, body.y) < SCAN_RANGE * SCAN_RANGE;
}

export function inHarvestRange(world, ship, body) {
  if (!body || body.id === 'beacon') return false;
  const reach = body.r + HARVEST_RANGE;
  return dist2(ship.x, ship.y, body.x, body.y) < reach * reach;
}

export function cargoValue(world) {
  const c = world.cargo;
  return c.he3 * SCORE.he3 + c.ti * SCORE.ti + c.xeno * SCORE.xeno + c.relic * SCORE.relic;
}
