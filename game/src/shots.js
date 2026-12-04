// Kestrel Reach — screenshot scenes. One job: stage the four screenshots behind
// ?shot=cover|scan|discovery|victory. Each one plays the real rules forward from
// a fresh world for a fixed script, steered by a simple autopilot, so the frame
// is what a real game looks like and the same seed always gives the same frame.

import { SHIP, STEP } from './config.js';
import { startScan, startHarvest, stepGame } from './main.js';
import { chartedCount } from './world.js';

const NO_CONTROLS = { thrust: 0, turn: 0 };
const MAX_SECONDS = 600;

/** Step the game until `done(game)` or the time budget runs out. */
function runUntil(game, done, budgetSeconds) {
  const steps = Math.floor(budgetSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepGame(game, STEP, NO_CONTROLS);
    if (game.screen !== 'play') return true;
    if (done(game)) return true;
  }
  return false;
}

/** Fly (autopilot) to a world point; true when arrived. */
function flyTo(game, x, y, budgetSeconds = 90) {
  game.ship.autopilot = { x, y };
  return runUntil(game, () => game.ship.autopilot === null, budgetSeconds);
}

/** Hover point near a body: just outside it, on the side the ship approaches from. */
function hoverPoint(body, standOff) {
  return { x: body.x, y: body.y - (body.r + standOff) };
}

/** Fly to a body, scan it. If stopEarly, stop mid-channel so the pulse shows. */
function doScan(game, body, stopEarly = false) {
  const hover = hoverPoint(body, 130);
  if (!flyTo(game, hover.x, hover.y)) return false;
  if (!startScan(game)) {
    // Nudge closer and try once more.
    const closer = hoverPoint(body, 90);
    flyTo(game, closer.x, closer.y, 20);
    if (!startScan(game)) return false;
  }
  if (stopEarly) {
    runUntil(game, () => game.channel && game.channel.t < 0.55, 5);
    return true;
  }
  runUntil(game, () => game.channel === null, 5);
  return game.channel === null;
}

/** Fly to a body and harvest it (it must already be scanned). */
function doHarvest(game, body) {
  const hover = hoverPoint(body, 26);
  if (!flyTo(game, hover.x, hover.y)) return false;
  if (!startHarvest(game)) {
    // Nudge closer and try once more.
    const closer = hoverPoint(body, 18);
    flyTo(game, closer.x, closer.y, 20);
    if (!startHarvest(game)) return false;
  }
  runUntil(game, () => game.channel === null, 6);
  return game.channel === null;
}

function bodyById(game, id) {
  return game.world.bodies.find((b) => b.id === id);
}

/** Refuel when low: beacon is free, gas giants skim fuel on harvest. */
function ensureFuel(game, threshold = 45) {
  if (game.ship.fuel >= threshold) return true;
  const beacon = bodyById(game, 'beacon');
  const giants = game.world.bodies.filter((b) => b.skimsFuel && !b.harvested);
  let best = null;
  let bestD = Infinity;
  for (const cand of [beacon, ...giants]) {
    const d = Math.hypot(cand.x - game.ship.x, cand.y - game.ship.y);
    if (d < bestD) {
      bestD = d;
      best = cand;
    }
  }
  if (!best) return false;
  if (best.beacon) {
    flyTo(game, best.x + 90, best.y + 60);
    runUntil(game, () => game.ship.fuel >= 95, 20);
    return game.ship.fuel >= 90;
  }
  if (!best.scanned) doScan(game, best);
  doHarvest(game, best);
  return game.ship.fuel >= 60;
}

/**
 * Set the world to the named scene and return the screen to draw.
 * cover: two worlds charted, scanning the ringed giant. scan: a scan pulse
 * mid-bloom over a crystal world. discovery: the artifact found on Voss.
 * victory: all six keystones charted, home at the beacon.
 */
export function stageShot(name, game) {
  // The caller hands in a fresh game; stage straight into play.
  game.screen = 'play';
  game.channel = null;
  game.fx = { scan: null, harvest: null, selected: null };

  if (name === 'cover') {
    ensureFuel(game, 60);
    doScan(game, bodyById(game, 'mirell'));
    doHarvest(game, bodyById(game, 'mirell'));
    ensureFuel(game, 50);
    doScan(game, bodyById(game, 'sable'));
    // Leave a scan pulse blooming over the ringed giant for the frame.
    game.fx.scan = { t: 0.9, dur: 1.2 };
    game.fx.selected = bodyById(game, 'sable');
    return { screen: 'play', best: game.world.score };
  }

  if (name === 'scan') {
    ensureFuel(game, 60);
    doScan(game, bodyById(game, 'pell'), true);
    game.fx.selected = bodyById(game, 'pell');
    return { screen: 'play', best: game.world.score };
  }

  if (name === 'discovery') {
    ensureFuel(game, 60);
    doScan(game, bodyById(game, 'voss'));
    game.fx.selected = bodyById(game, 'voss');
    return { screen: 'play', best: game.world.score };
  }

  // victory: chart every keystone, then come home.
  const route = ['mirell', 'tarnok', 'keth', 'ilara', 'sable', 'veyra'];
  for (const id of route) {
    ensureFuel(game, 45);
    const body = bodyById(game, id);
    doScan(game, body);
    doHarvest(game, body);
    if (game.screen !== 'play') break;
  }
  if (game.screen === 'play') {
    const beacon = bodyById(game, 'beacon');
    flyTo(game, beacon.x + 90, beacon.y + 60, 120);
    runUntil(game, () => game.screen !== 'play', 10);
  }
  return { screen: game.screen, best: game.world.score };
}

export { chartedCount };
