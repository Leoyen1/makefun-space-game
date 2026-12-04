// Kestrel Reach — the sector. One job: the world state and its rules: bodies,
// scanning, harvesting, fuel, hull, score, events and the discovery log.
// Everything here is deterministic for a given seed and fixed-step simulation.

import { BODY_DEFS, KINDS, RESOURCES, SCORE, SHIP, WORLD } from './config.js';
import { float, int, mulberry32 } from './random.js';

export const EVENT_SCAN = 1;
export const EVENT_HARVEST = 2;
export const EVENT_OVER = 4;
export const EVENT_WIN = 8;

function fmtClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `T+${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const bodies = BODY_DEFS.map((def) => {
    const jitter = def.beacon ? 0 : 70;
    return {
      ...def,
      x: def.x + float(rng, -jitter, jitter),
      y: def.y + float(rng, -jitter, jitter),
      r: def.r,
      scanned: false,
      harvested: false,
      // Seeded surface detail: crater/band positions the renderer draws.
      marks: Array.from({ length: def.kind === 'gas' ? 0 : 7 }, () => ({
        a: rng() * Math.PI * 2,
        d: rng() * 0.62,
        r: 0.05 + rng() * 0.1,
      })),
      bands: def.kind === 'gas' ? Array.from({ length: 5 }, () => rng()) : [],
      ring: def.kind === 'gas',
      spin: float(rng, 0.02, 0.12) * (rng() < 0.5 ? -1 : 1),
      phase: rng() * Math.PI * 2,
    };
  });
  // The comet drifts on a slow loop.
  const comet = bodies.find((b) => b.id === 'comet');
  comet.vx = 6;
  comet.vy = 3;

  return {
    seed,
    rng,
    bodies,
    keystones: bodies.filter((b) => b.keystone),
    time: 0,
    score: 0,
    log: [],
    events: [], // transient banners {text, sub, until}
    flare: null, // {x, y, r, until} — a solar flare hazard zone
    flareWarned: false,
    artifactFound: false,
    over: false,
    won: false,
    overReason: '',
    stats: { scanned: 0, harvested: 0, distance: 0 },
  };
}

export function bodyAt(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const b of world.bodies) {
    const d = Math.hypot(b.x - x, b.y - y) - b.r;
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return { body: best, edge: bestD };
}

export function nearestUnscannedKeystone(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const b of world.keystones) {
    if (b.scanned) continue;
    const d = Math.hypot(b.x - x, b.y - y);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

export function chartedCount(world) {
  return world.keystones.filter((b) => b.scanned).length;
}

function log(world, text) {
  world.log.push({ at: world.time, text });
  if (world.log.length > 40) world.log.shift();
}

function banner(world, text, sub, seconds) {
  world.events.push({ text, sub, until: world.time + seconds });
}

/** Human-readable yield, e.g. "He-3 46 · Ti 12". */
export function yieldText(body) {
  return Object.entries(body.yield || {})
    .map(([k, v]) => `${RESOURCES[k].short} ${v}`)
    .join(' · ');
}

function hazardText(h) {
  return ['Calm', 'Mild', 'Rough', 'Severe'][h] ?? 'Calm';
}

/**
 * Scan the nearest body in range. Returns an event mask. Scanning reveals the
 * body's resources and hazard; keystones count toward the win.
 */
export function scanNearest(world, ship) {
  const { body, edge } = bodyAt(world, ship.x, ship.y);
  if (!body || edge > SHIP.scanRange || body.beacon) return 0;
  const first = !body.scanned;
  body.scanned = true;
  let gained = 0;
  if (first) {
    gained = body.keystone ? SCORE.keystoneScan : SCORE.scan;
    world.score += gained;
    world.stats.scanned += 1;
    log(world, `Scanned ${body.name} — ${KINDS[body.kind].label}. ${yieldText(body) || 'No resources'}. Hazard ${hazardText(body.hazard)}.`);
    if (body.artifact && !world.artifactFound) {
      world.artifactFound = true;
      world.score += SCORE.artifact;
      banner(world, 'UNKNOWN SIGNAL', `A structure on ${body.name} predates every chart of the Reach. +${SCORE.artifact} survey.`, 5);
      log(world, `Artifact found on ${body.name} — a structure older than the Reach. +${SCORE.artifact} survey.`);
    } else if (body.keystone) {
      banner(world, `KEYSTONE CHARTED — ${body.name}`, `${chartedCount(world)} of ${world.keystones.length} keystones charted. +${gained} survey.`, 4);
    } else {
      banner(world, `Scanned ${body.name}`, `${yieldText(body) || 'No resources found'} · Hazard ${hazardText(body.hazard)}`, 3);
    }
  } else {
    banner(world, `${body.name} — already charted`, `${yieldText(body) || 'No resources'} · Hazard ${hazardText(body.hazard)}`, 2.5);
  }
  return EVENT_SCAN;
}

/**
 * Harvest the nearest scanned body in range. Returns an event mask. Harvesting
 * takes the body's yield into cargo; gas giants also skim fuel. Hazards bite.
 */
export function harvestNearest(world, ship) {
  const { body, edge } = bodyAt(world, ship.x, ship.y);
  if (!body || edge > SHIP.harvestRange || body.beacon || body.harvested) return 0;
  body.harvested = true;
  let gained = 0;
  for (const [k, v] of Object.entries(body.yield || {})) {
    ship.cargo[k] = (ship.cargo[k] || 0) + v;
    gained += v * RESOURCES[k].value;
  }
  world.score += gained;
  world.stats.harvested += 1;
  if (body.skimsFuel) {
    ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + 45);
    log(world, `Skimmed ${body.name} — helium intake +45 fuel.`);
  }
  if (body.derelict) {
    world.score += SCORE.derelict;
    banner(world, 'SALVAGE — SS HALCYON', `Recovered the lost survey ship's manifest. +${SCORE.derelict} survey.`, 5);
    log(world, `Salvaged SS Halcyon — her manifest names every world you have yet to see. +${SCORE.derelict} survey.`);
  } else {
    banner(world, `Harvested ${body.name}`, `+${gained} survey · ${yieldText(body)}`, 3.5);
  }
  log(world, `Harvested ${body.name} — ${yieldText(body)}. +${gained} survey.`);
  // Hazard: a rough world bites the hull when harvested.
  if (body.hazard >= 2) {
    const dmg = body.hazard === 3 ? 14 : 9;
    ship.hull = Math.max(0, ship.hull - dmg);
    log(world, `Hazard on ${body.name} — hull -${dmg}.`);
  }
  return EVENT_HARVEST;
}

/** Advance the world clock, the comet, the flare, and win/lose checks. */
export function stepWorld(world, ship, dt) {
  if (world.over) return 0;
  world.time += dt;
  const comet = world.bodies.find((b) => b.id === 'comet');
  if (comet) {
    comet.x += comet.vx * dt;
    comet.y += comet.vy * dt;
    if (comet.x > WORLD.width - 120 || comet.x < 120) comet.vx *= -1;
    if (comet.y > WORLD.height - 120 || comet.y < 120) comet.vy *= -1;
  }
  for (const b of world.bodies) b.phase += b.spin * dt;

  // Solar flare: a warning at T+150, the storm at T+180 over a seeded region.
  if (!world.flareWarned && world.time >= 150) {
    world.flareWarned = true;
    const fx = 1400 + world.rng() * 800;
    const fy = 900 + world.rng() * 500;
    world.flare = { x: fx, y: fy, r: 420, at: world.time + 30, until: world.time + 75 };
    banner(world, 'SOLAR FLARE INBOUND', 'A storm cell is forming. Keep clear of the marked region.', 6);
    log(world, 'Solar flare warning — a storm cell is forming in the mid-sector.');
  }
  if (world.flare && world.time >= world.flare.at && world.time < world.flare.until) {
    const d = Math.hypot(ship.x - world.flare.x, ship.y - world.flare.y);
    if (d < world.flare.r) {
      ship.hull = Math.max(0, ship.hull - 3 * dt);
      if (Math.floor(world.time * 2) !== Math.floor((world.time - dt) * 2)) {
        log(world, 'Solar flare — hull taking damage. Get clear.');
      }
    }
  }
  world.events = world.events.filter((e) => e.until > world.time);

  const beacon = world.bodies.find((b) => b.beacon);
  const home = Math.hypot(ship.x - beacon.x, ship.y - beacon.y) < SHIP.beaconRange;
  if (home) ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + SHIP.refuelRate * dt);

  let mask = 0;
  if (ship.hull <= 0) {
    world.over = true;
    world.overReason = 'Hull breach — the Wayfinder broke apart in the dark.';
    mask |= EVENT_OVER;
  } else if (ship.fuel <= 0 && ship.speed < 5) {
    world.over = true;
    world.overReason = 'Out of fuel — adrift in the Reach, waiting for a rescue that never comes.';
    mask |= EVENT_OVER;
  } else if (world.time >= SCORE.missionSeconds) {
    world.over = true;
    world.overReason = 'Mission window closed — the survey fleet moved on without your charts.';
    mask |= EVENT_OVER;
  } else if (chartedCount(world) === world.keystones.length && home) {
    world.over = true;
    world.won = true;
    const bonus = Math.max(0, Math.floor((SCORE.missionSeconds - world.time) * SCORE.timeBonusPerSecond));
    world.score += bonus;
    world.timeBonus = bonus;
    mask |= EVENT_WIN | EVENT_OVER;
  }
  return mask;
}

export function resetWorld(world) {
  const fresh = createWorld(world.seed);
  Object.assign(world, fresh);
}

export { fmtClock };
