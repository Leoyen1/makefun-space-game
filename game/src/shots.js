// Staged screenshot scenes (?shot=cover|scan|discovery|victory&seed=1).
// Every scene is driven through the real game: the victory scene really
// flies the survey — scan and harvest each keystone, then dock — at 10x
// speed via substeps, so the victory frame is a genuine win, not a mock.
// When a scene is ready it sets `ready` and the main loop freezes the
// world so the screenshot captures the frozen frame.

import { HARVEST_RANGE } from './config.js';
import { addLog } from './world.js';
import { clearAutopilot, setAutopilot, shipSpeed } from './ship.js';

const VICTORY_ROUTE = ['veyra', 'keth', 'ilara', 'tarnok', 'sable9', 'mirell'];

export function installShots(game) {
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  const shots = {
    name: shot || null,
    active: !!shot,
    ready: false,
    _driver: null,
    drive() { if (shots._driver) shots._driver(); },
    substeps() { return shot === 'victory' ? 12 : 1; },
  };
  if (!shot) return shots;

  const world = game.world;
  const ship = game.ship;
  const find = (id) => world.bodies.find((b) => b.id === id);

  function placeNear(body, dx, dy) {
    ship.x = body.x + dx;
    ship.y = body.y + dy;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = Math.atan2(body.y - ship.y, body.x - ship.x);
    clearAutopilot(ship);
    game.selected = body;
  }

  function banner(html, ms) {
    const el = document.getElementById('banner');
    if (!el) return;
    el.innerHTML = html;
    el.style.display = 'block';
    if (ms) setTimeout(() => { el.style.display = 'none'; }, ms);
  }

  if (shot === 'cover') {
    // Ringed giant, ship, HUD, log and a scan pulse in one frame.
    const sable = find('sable9');
    game.actions.launch();
    placeNear(sable, -300, 150);
    addLog(world, 'Long-range sweep: six keystone signatures across the sector.', 'info');
    addLog(world, 'Sable-9 ring system mapped from 300 units out. Skim window open.', 'scan');
    game.fx.push({ kind: 'pulse', x: sable.x, y: sable.y, age: 0.35, life: 1.4, maxR: sable.r + 190 });
    setTimeout(() => { shots.ready = true; }, 700);
  } else if (shot === 'scan') {
    // Mid-scan: the channel ring half-drawn over Pell.
    const pell = find('pell');
    game.actions.launch();
    placeNear(pell, -150, 95);
    game.actions.startScan();
    shots._driver = () => {
      if (game.channel && game.channel.elapsed >= 0.55) shots.ready = true;
    };
  } else if (shot === 'discovery') {
    // The artifact, scanned for real, banner up.
    const art = find('artifact');
    game.actions.launch();
    placeNear(art, -190, 120);
    game.actions.startScan();
    shots._driver = () => {
      if (!game.channel && art.scanned && !shots.ready) {
        banner('UNKNOWN SIGNAL — THE VOSS ARTIFACT <small>It answers in prime numbers. +50 survey score</small>');
        shots.ready = true;
      }
    };
  } else if (shot === 'victory') {
    // Fly the whole survey for real: scan + harvest every keystone, dock.
    game.actions.launch();
    let leg = 0;
    let phase = 'fly'; // fly | scan | harvest | home
    const inHarvestReach = (b) => Math.hypot(b.x - ship.x, b.y - ship.y) < b.r + HARVEST_RANGE - 4;
    const inScanReach = (b) => Math.hypot(b.x - ship.x, b.y - ship.y) < 300;
    shots._driver = () => {
      if (game.state === 'won') { shots.ready = true; return; }
      if (game.state !== 'playing') return;
      if (phase === 'home') {
        game.selected = world.beacon;
        if (!ship.autopilot) setAutopilot(ship, world.beacon.x, world.beacon.y);
        return;
      }
      const body = find(VICTORY_ROUTE[leg]);
      if (!body) { phase = 'home'; return; }
      game.selected = body;
      if (phase === 'fly') {
        if (inHarvestReach(body) && shipSpeed(ship) < 90) {
          clearAutopilot(ship);
          phase = 'scan';
        } else if (!ship.autopilot) {
          const a = Math.atan2(ship.y - body.y, ship.x - body.x);
          setAutopilot(ship, body.x + Math.cos(a) * (body.r + 30), body.y + Math.sin(a) * (body.r + 30));
        }
      } else if (phase === 'scan') {
        if (body.scanned) { phase = 'harvest'; return; }
        if (!inScanReach(body)) { phase = 'fly'; return; }
        if (!game.channel) game.actions.startScan();
      } else if (phase === 'harvest') {
        if (body.harvested) {
          leg += 1;
          phase = leg >= VICTORY_ROUTE.length ? 'home' : 'fly';
          return;
        }
        if (!inHarvestReach(body)) { phase = 'fly'; return; }
        if (!game.channel) game.actions.startHarvest();
      }
    };
  }

  shots.drive = (g, dt) => { if (shots._driver) shots._driver(); };
  return shots;
}
