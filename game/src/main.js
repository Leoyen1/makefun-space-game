// Kestrel Reach — game loop, states, channels and the wiring between the
// modules. The game object is the single shared state: world, ship, camera,
// selection, channel, effects and the UI/audio/input handles.

import {
  MISSION_SECONDS, SCAN_SECONDS, SCAN_RANGE, HARVEST_SECONDS, HARVEST_RANGE,
  BEACON_RANGE, REFUEL_RATE, SCORE,
} from './config.js';
import { createWorld, addLog, applyScan, applyHarvest, stepWorld, flareDamage,
  inScanRange, inHarvestRange, allKeystonesScanned, cargoValue, nearestBody, bodyAt } from './world.js';
import { createShip, stepShip, setAutopilot, clearAutopilot, shipSpeed, isDriftingDead } from './ship.js';
import { createInput } from './input.js';
import { createCamera, followCamera, drawWorld, drawMinimap } from './render.js';
import { createUi } from './ui.js';
import { createAudio } from './audio.js';
import { installShots } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const minimap = document.getElementById('minimap');
const mctx = minimap.getContext('2d');

function readSeed() {
  const p = new URLSearchParams(location.search);
  const s = parseInt(p.get('seed') || '1', 10);
  return Number.isFinite(s) && s > 0 ? s : 1;
}

function buildGame(seed) {
  const world = createWorld(seed);
  const ship = createShip();
  return {
    seed,
    world,
    ship,
    state: 'title',           // title | playing | paused | won | lost
    camera: createCamera(canvas.width, canvas.height),
    selected: null,
    channel: null,            // { kind: 'scan'|'harvest', body, seconds, elapsed }
    fx: [],                   // transient visual effects
    time: 0,                  // render clock (advances with the world while playing)
    endReason: '',
    endStats: null,
    inScanRange: false,
    inHarvestRange: false,
    flareWarned: false,
    muted: false,
  };
}

const game = buildGame(readSeed());
addLog(game.world, 'Kestrel Reach survey loaded. Awaiting launch orders.', 'info');
const audio = createAudio();
const ui = createUi(game);
// Actions the staged-shot driver (shots.js) may call — the same functions
// the buttons and keys call, so a staged scene plays the real game.
game.actions = { startScan, startHarvest, launch, togglePause, restart };
const shots = installShots(game);

function resizeCanvas() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = w;
  canvas.height = h;
  game.camera.w = w;
  game.camera.h = h;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();
followCamera(game.camera, game.ship);

// ---- effects -------------------------------------------------------------
function addFx(f) { game.fx.push(f); }
function stepFx(dt) {
  for (const f of game.fx) f.age += dt;
  game.fx = game.fx.filter((f) => f.age < f.life);
}

// ---- channels: scan / harvest --------------------------------------------
function startScan() {
  if (game.state !== 'playing' || game.channel) return;
  const body = game.selected;
  if (!body || body.id === 'beacon' || body.scanned) return;
  if (!inScanRange(game.world, game.ship, body)) {
    ui.showBanner('TOO FAR TO SCAN — CLOSE TO WITHIN SCAN RANGE');
    return;
  }
  game.channel = { kind: 'scan', body, seconds: SCAN_SECONDS, elapsed: 0 };
  audio.scanStart();
  addFx({ kind: 'pulse', x: body.x, y: body.y, age: 0, life: 1.1, maxR: body.r + 130 });
}

function startHarvest() {
  if (game.state !== 'playing' || game.channel) return;
  const body = game.selected;
  if (!body || body.id === 'beacon' || body.harvested) return;
  if (!inHarvestRange(game.world, game.ship, body)) {
    ui.showBanner('TOO FAR TO HARVEST — FLY CLOSER');
    return;
  }
  game.channel = { kind: 'harvest', body, seconds: HARVEST_SECONDS, elapsed: 0 };
  audio.harvestStart();
}

function finishChannel() {
  const ch = game.channel;
  game.channel = null;
  if (!ch) return;
  if (ch.kind === 'scan') {
    if (!inScanRange(game.world, game.ship, ch.body)) return;
    const gained = applyScan(game.world, ch.body);
    audio.scanDone();
    addFx({ kind: 'pulse', x: ch.body.x, y: ch.body.y, age: 0, life: 1.4, maxR: ch.body.r + 190 });
    addFx({ kind: 'burst', x: ch.body.x, y: ch.body.y, age: 0, life: 0.7, seed: Math.random() * 6 });
    if (ch.body.keystone) {
      ui.showBanner(`KEYSTONE CHARTED — ${ch.body.name.toUpperCase()} <small>Survey score +${gained}</small>`);
      audio.discover();
    }
    if (ch.body.kind === 'artifact') {
      ui.showBanner('UNKNOWN SIGNAL — THE VOSS ARTIFACT <small>It answers in prime numbers. +50 survey score</small>', 6000);
      audio.discover();
    }
  } else {
    if (!inHarvestRange(game.world, game.ship, ch.body)) return;
    const { gained, fuel } = applyHarvest(game.world, ch.body);
    if (fuel > 0) game.ship.fuel = Math.min(100, game.ship.fuel + fuel);
    audio.harvestDone();
    addFx({ kind: 'beam', x1: game.ship.x, y1: game.ship.y, x2: ch.body.x, y2: ch.body.y, age: 0, life: 0.5 });
    addFx({ kind: 'burst', x: ch.body.x, y: ch.body.y, age: 0, life: 0.7, seed: Math.random() * 6 });
    if (gained > 0) ui.showBanner(`HARVEST COMPLETE — ${ch.body.name.toUpperCase()} <small>Survey score +${gained}</small>`);
  }
}

// ---- flow: launch / pause / end ------------------------------------------
function launch() {
  audio.ensure();
  audio.click();
  game.state = 'playing';
  ui.hideOverlays();
  addLog(game.world, 'Survey launched from Meridian Station. Chart all six keystones, then come home.', 'info');
  addLog(game.world, 'Tip: click a world to fly to it. Space scans, E harvests.', 'info');
}

function togglePause() {
  if (game.state === 'playing') {
    game.state = 'paused';
    ui.showPause(true);
    audio.setThrust(false);
  } else if (game.state === 'paused') {
    game.state = 'playing';
    ui.showPause(false);
  }
}

function endGame(won, reason) {
  if (game.state === 'won' || game.state === 'lost') return;
  game.state = won ? 'won' : 'lost';
  game.endReason = reason;
  audio.setThrust(false);
  const w = game.world;
  const timeBonus = won ? Math.ceil(w.clockLeft) : 0;
  if (won) w.score += timeBonus;
  game.endStats = {
    score: w.score,
    timeUsed: w.time,
    keystones: w.keystonesScanned,
    scanned: w.scannedCount,
    harvested: w.harvestedCount,
    fuel: game.ship.fuel,
    cargoValue: cargoValue(w),
    timeBonus,
    reason,
  };
  if (won) audio.win(); else audio.lose();
  ui.showEnd(won, game.endStats);
}

function restart() {
  const fresh = buildGame(game.seed);
  Object.assign(game, fresh);
  followCamera(game.camera, game.ship);
  ui.showTitle();
  ui.update();
}

// ---- input hooks ----------------------------------------------------------
const input = createInput(canvas, {
  onScan: () => { audio.ensure(); startScan(); },
  onHarvest: () => { audio.ensure(); startHarvest(); },
  onPause: () => togglePause(),
  onMute: () => { game.muted = audio.toggleMute(); },
  onRestart: () => { if (game.state === 'won' || game.state === 'lost') restart(); },
  onConfirm: () => {
    if (game.state === 'title') launch();
    else if (game.state === 'won' || game.state === 'lost') restart();
  },
  onClick: (sx, sy) => {
    audio.ensure();
    if (game.state !== 'playing') return;
    const wx = sx + game.camera.x;
    const wy = sy + game.camera.y;
    const hit = bodyAt(game.world, wx, wy);
    if (hit) {
      game.selected = hit;
      audio.click();
      const reach = hit.r + HARVEST_RANGE + 24;
      const d = Math.hypot(hit.x - game.ship.x, hit.y - game.ship.y);
      if (d > reach) {
        // Fly to a stand-off point just outside the body's edge.
        const a = Math.atan2(game.ship.y - hit.y, game.ship.x - hit.x);
        setAutopilot(game.ship, hit.x + Math.cos(a) * (hit.r + 30), hit.y + Math.sin(a) * (hit.r + 30));
      }
    } else {
      game.selected = null;
      setAutopilot(game.ship, wx, wy);
    }
  },
});

document.getElementById('btn-launch').addEventListener('click', launch);
document.getElementById('btn-resume').addEventListener('click', togglePause);
document.getElementById('btn-again').addEventListener('click', restart);
document.getElementById('btn-scan').addEventListener('click', () => { audio.ensure(); startScan(); });
document.getElementById('btn-harvest').addEventListener('click', () => { audio.ensure(); startHarvest(); });

// ---- per-frame update ------------------------------------------------------
function stepGame(dt) {
  const w = game.world;
  const ship = game.ship;

  // Mission clock + flare.
  const flareEvent = stepWorld(w, dt);
  if (flareEvent === 'flare') {
    ui.showBanner('SOLAR FLARE — CHARGED STORM FRONT INBOUND <small>Keep clear of the marked zone or take hull damage</small>', 6000);
    audio.alarm();
  }
  game.time = w.time;

  // Hold station during a channel: the ship must not drift out of range
  // while a scan or harvest is running.
  if (game.channel) {
    setAutopilot(ship, ship.x, ship.y);
    game.channel.elapsed += dt;
    if (game.channel.elapsed >= game.channel.seconds) finishChannel();
  }

  stepShip(ship, input.keys, dt);
  audio.setThrust(ship.thrusting && game.state === 'playing');

  // Docking at the beacon: free refuel, and the win when the survey is done.
  const beaconDist = Math.hypot(ship.x - w.beacon.x, ship.y - w.beacon.y);
  const wasDocked = ship.docked;
  ship.docked = beaconDist < BEACON_RANGE;
  if (ship.docked) {
    if (!wasDocked) {
      audio.dock();
      addLog(w, 'Docked at Meridian Station — refuelling.', 'good');
    }
    ship.fuel = Math.min(100, ship.fuel + REFUEL_RATE * dt);
    if (allKeystonesScanned(w)) {
      endGame(true, 'All six keystones charted. The Wayfinder is home.');
      return;
    }
  }

  // Flare damage.
  const dps = flareDamage(w, ship);
  if (dps > 0) {
    ship.hull -= dps * dt;
    if (!game.flareWarned) {
      game.flareWarned = true;
      ui.showBanner('WARNING — INSIDE THE FLARE ZONE <small>Hull taking damage. Get clear.</small>');
      audio.alarm();
    }
  } else {
    game.flareWarned = false;
  }

  // Selection range flags for the panel buttons.
  game.inScanRange = game.selected ? inScanRange(w, ship, game.selected) : false;
  game.inHarvestRange = game.selected ? inHarvestRange(w, ship, game.selected) : false;

  stepFx(dt);
  followCamera(game.camera, ship);

  // Lose conditions.
  if (ship.hull <= 0) { endGame(false, 'Hull integrity lost — the Wayfinder broke apart.'); return; }
  if (isDriftingDead(ship)) { endGame(false, 'Fuel exhausted and the Wayfinder drifted to a stop.'); return; }
  if (w.clockLeft <= 0) { endGame(false, 'The mission clock ran out with keystones still uncharted.'); return; }
}

// ---- main loop -------------------------------------------------------------
let lastT = performance.now();
function frame(now) {
  const rawDt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  if (game.state === 'playing' && !shots.ready) {
    // Victory staging runs the real game in substeps for a stable 10x.
    const steps = shots.substeps ? shots.substeps() : 1;
    for (let i = 0; i < steps; i++) {
      shots.drive(game, rawDt);
      stepGame(rawDt);
      if (game.state !== 'playing' || shots.ready) break;
    }
  } else if (game.state === 'title' || game.state === 'won' || game.state === 'lost') {
    // Idle drift on the title / end screens: the sector stays alive.
    game.time += rawDt * 0.25;
    stepFx(rawDt);
  }
  if (!shots.ready) ui.update();
  // The victory driver only runs while playing, so catch the win here:
  // once the survey is won the staged frame is ready to capture.
  if (shots.name === 'victory' && (game.state === 'won' || game.state === 'lost')) shots.ready = true;
  drawWorld(ctx, game, game.camera);
  drawMinimap(mctx, game);
  requestAnimationFrame(frame);
}

if (!shots.active) ui.showTitle();
ui.update();
requestAnimationFrame(frame);

// Test / automation hooks (harmless in normal play).
window.__kestrel = game;
window.__kestrelShots = shots;
