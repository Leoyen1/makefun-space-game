// Kestrel Reach — the game loop. One job: wire everything together: the states
// (title, playing, paused, over), the scan/harvest channels, the camera, and
// the animation frame. The simulation itself lives in world.js and ship.js.

import { SCORE, SHIP, STEP, VIEW } from './config.js';
import { createWorld, stepWorld, scanNearest, harvestNearest, bodyAt, chartedCount, EVENT_OVER, EVENT_WIN } from './world.js';
import { createShip, stepShip, setAutopilot } from './ship.js';
import { createInput, attachInput, consumePressed, endFrame, readControls } from './input.js';
import { createBackground, drawWorld, drawMinimap, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './render.js';
import { updateHud, updateSelection, showScreen } from './ui.js';
import { ensureAudio, setThrustHum, sfxScan, sfxHarvest, sfxDiscovery, sfxWin, sfxLose, sfxClick, toggleMute } from './audio.js';

export function createGame(seed) {
  const world = createWorld(seed);
  const beacon = world.bodies.find((b) => b.beacon);
  const ship = createShip(beacon.x + 90, beacon.y + 60);
  return {
    seed,
    world,
    ship,
    bg: createBackground(seed),
    screen: SCREEN_TITLE,
    channel: null, // {type: 'scan'|'harvest', target, t, dur}
    fx: { scan: null, harvest: null, selected: null },
    camera: { x: ship.x, y: ship.y, zoom: 0.85 },
    time: 0, // render clock (keeps going on the title screen)
    frozen: false, // shot mode: render one frame and stop
    overReason: '',
    muted: false,
  };
}

export function resetGame(game) {
  const fresh = createGame(game.seed);
  Object.assign(game, fresh);
}

/** Begin a scan channel on the nearest body in range. */
export function startScan(game) {
  if (game.channel || game.screen !== SCREEN_PLAY) return false;
  const { body, edge } = bodyAt(game.world, game.ship.x, game.ship.y);
  if (!body || body.beacon || edge > SHIP.scanRange) return false;
  game.channel = { type: 'scan', target: body, t: SHIP.scanTime, dur: SHIP.scanTime };
  return true;
}

/** Begin a harvest channel on the nearest scanned body in range. */
export function startHarvest(game) {
  if (game.channel || game.screen !== SCREEN_PLAY) return false;
  const { body, edge } = bodyAt(game.world, game.ship.x, game.ship.y);
  if (!body || body.beacon || body.harvested || !body.scanned || edge > SHIP.harvestRange) return false;
  game.channel = { type: 'harvest', target: body, t: SHIP.harvestTime, dur: SHIP.harvestTime };
  return true;
}

/**
 * One fixed simulation step. `controls` is {thrust, turn} from the keyboard.
 * Returns the event mask from the world step.
 */
export function stepGame(game, dt, controls) {
  const { world, ship } = game;
  if (game.screen !== SCREEN_PLAY) return 0;

  // Channel progress: hold station where the channel started (the range was
  // checked when it began) while it runs.
  if (game.channel) {
    const ch = game.channel;
    if (!ship.autopilot) setAutopilot(ship, ship.x, ship.y);
    ch.t -= dt;
    if (ch.type === 'scan') game.fx.scan = { t: Math.max(0, ch.t), dur: ch.dur };
    if (ch.type === 'harvest') game.fx.harvest = { t: Math.max(0, ch.t), dur: ch.dur, target: ch.target };
    if (ch.t <= 0) {
      if (ch.type === 'scan') {
        scanNearest(world, ship);
        sfxScan();
        if (world.artifactFound) sfxDiscovery();
      } else {
        harvestNearest(world, ship);
        sfxHarvest();
      }
      game.channel = null;
    }
  } else {
    if (game.fx.scan) {
      game.fx.scan.t -= dt;
      if (game.fx.scan.t <= 0) game.fx.scan = null;
    }
    if (game.fx.harvest) {
      game.fx.harvest.t -= dt;
      if (game.fx.harvest.t <= 0) game.fx.harvest = null;
    }
  }

  const moved = stepShip(ship, controls, dt);
  world.stats.distance += moved;
  const mask = stepWorld(world, ship, dt);
  setThrustHum(ship.thrusting);

  // Camera follows the ship, clamped to the sector.
  const vw = VIEW.width / game.camera.zoom;
  const vh = VIEW.height / game.camera.zoom;
  game.camera.x = Math.max(vw / 2, Math.min(3600 - vw / 2, ship.x));
  game.camera.y = Math.max(vh / 2, Math.min(2200 - vh / 2, ship.y));

  if (mask & EVENT_OVER) {
    game.screen = SCREEN_OVER;
    game.overReason = world.overReason;
    setThrustHum(false);
    if (mask & EVENT_WIN) sfxWin();
    else sfxLose();
    showScreen('over', world, ship);
  }
  return mask;
}

/** Draw one frame: world canvas, minimap, HUD, selection panel. */
export function renderGame(game, canvas, mapCanvas) {
  const ctx = canvas.getContext('2d');
  const view = { x: game.camera.x, y: game.camera.y, zoom: game.camera.zoom, w: canvas.width, h: canvas.height };
  drawWorld(ctx, game.bg, game.world, game.ship, view, game.fx, game.time);
  const mctx = mapCanvas.getContext('2d');
  drawMinimap(mctx, game.world, game.ship, 0, 0, mapCanvas.width, mapCanvas.height);
  updateHud(game.world, game.ship);
  updateSelection(game.world, game.ship, game.fx.selected);
}

// ---- browser wiring -------------------------------------------------------

function nearestBodyForSelection(game) {
  const { body, edge } = bodyAt(game.world, game.ship.x, game.ship.y);
  if (body && edge < 420) return body;
  return game.fx.selected;
}

function boot() {
  const params = new URLSearchParams(location.search);
  const seed = Number(params.get('seed') || 1);
  const shot = params.get('shot');
  const game = createGame(seed);
  const canvas = document.getElementById('game');
  const mapCanvas = document.getElementById('minimap');
  const input = createInput();
  attachInput(input, canvas);
  showScreen('title', game.world, game.ship);

  // Shot mode: stage a deterministic scene, hide the title overlay, render
  // it once, stop.
  if (shot) {
    import('./shots.js').then(({ stageShot }) => {
      const staged = stageShot(shot, game);
      game.frozen = true;
      showScreen(staged.screen === 'over' ? 'over' : 'play', game.world, game.ship);
      renderGame(game, canvas, mapCanvas);
      document.title = `Kestrel Reach — shot ${shot}`;
      document.body.dataset.shot = 'ready';
    });
    return;
  }

  // Buttons.
  document.getElementById('btn-launch').addEventListener('click', () => {
    ensureAudio();
    sfxClick();
    game.screen = SCREEN_PLAY;
    showScreen('play', game.world, game.ship);
  });
  document.getElementById('btn-scan').addEventListener('click', () => { ensureAudio(); startScan(game); });
  document.getElementById('btn-harvest').addEventListener('click', () => { ensureAudio(); startHarvest(game); });
  document.getElementById('btn-restart').addEventListener('click', () => {
    sfxClick();
    resetGame(game);
    game.screen = SCREEN_PLAY;
    showScreen('play', game.world, game.ship);
  });
  document.getElementById('btn-title').addEventListener('click', () => {
    resetGame(game);
    showScreen('title', game.world, game.ship);
  });
  document.getElementById('btn-mute').addEventListener('click', (e) => {
    const muted = toggleMute();
    e.currentTarget.textContent = muted ? '🔇 Sound off' : '🔊 Sound on';
  });
  document.getElementById('btn-help').addEventListener('click', () => {
    document.getElementById('help').classList.toggle('hidden');
  });

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    game.time += dt;

    if (game.screen === SCREEN_PLAY) {
      // Keyboard.
      if (consumePressed(input, ' ')) startScan(game);
      if (consumePressed(input, 'e')) startHarvest(game);
      if (consumePressed(input, 'p')) {
        game.screen = 'paused';
        showScreen('paused', game.world, game.ship);
      }
      if (consumePressed(input, 'm')) {
        game.camera.zoom = game.camera.zoom > 0.6 ? 0.5 : 0.85;
      }
      // Mouse: click a body to select it, click empty space for autopilot.
      if (input.mouse.clicked) {
        ensureAudio();
        const view = { x: game.camera.x, y: game.camera.y, zoom: game.camera.zoom };
        const wx = view.x + (input.mouse.x - VIEW.width / 2) / view.zoom;
        const wy = view.y + (input.mouse.y - VIEW.height / 2) / view.zoom;
        input.mouse.worldX = wx;
        input.mouse.worldY = wy;
        const { body, edge } = bodyAt(game.world, wx, wy);
        if (body && edge < 30) {
          game.fx.selected = body;
          sfxClick();
        } else {
          game.fx.selected = game.fx.selected;
          setAutopilot(game.ship, wx, wy);
        }
      }
      const controls = readControls(input);
      // Fixed-step simulation for determinism.
      acc += dt;
      while (acc >= STEP) {
        stepGame(game, STEP, controls);
        acc -= STEP;
        if (game.screen !== SCREEN_PLAY) break;
      }
      // Hover selection follows the mouse.
      const view = { x: game.camera.x, y: game.camera.y, zoom: game.camera.zoom };
      const wx = view.x + (input.mouse.x - VIEW.width / 2) / view.zoom;
      const wy = view.y + (input.mouse.y - VIEW.height / 2) / view.zoom;
      const { body, edge } = bodyAt(game.world, wx, wy);
      if (body && edge < 20) game.fx.selected = body;
    } else if (game.screen === 'paused') {
      if (consumePressed(input, 'p')) {
        game.screen = SCREEN_PLAY;
        showScreen('play', game.world, game.ship);
      }
    }
    if (game.screen === SCREEN_TITLE || game.screen === SCREEN_PLAY || game.screen === SCREEN_OVER || game.screen === 'paused') {
      renderGame(game, canvas, mapCanvas);
    }
    endFrame(input);
  }
  requestAnimationFrame(frame);
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
}
