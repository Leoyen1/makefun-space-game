// Kestrel Reach — the HUD. One job: the DOM panels around the canvas: the top
// bar (fuel, hull, cargo, survey, clock), the objectives, the discovery log,
// the event banners, and the title / victory / game-over overlays.

import { KINDS, RESOURCES, SCORE } from './config.js';
import { chartedCount, fmtClock, yieldText } from './world.js';

function el(id) {
  return document.getElementById(id);
}

function barFill(id, frac, good) {
  const bar = el(id);
  if (!bar) return;
  bar.style.width = `${Math.max(0, Math.min(100, frac * 100))}%`;
  bar.style.background = good === false ? '#ef4444' : frac < 0.25 ? '#f59e0b' : '#22d3ee';
}

export function updateHud(world, ship) {
  barFill('fuel-fill', ship.fuel / 100);
  el('fuel-num').textContent = `${Math.ceil(ship.fuel)}`;
  barFill('hull-fill', ship.hull / 100);
  el('hull-num').textContent = `${Math.ceil(ship.hull)}`;
  el('cargo-he3').textContent = ship.cargo.he3;
  el('cargo-ti').textContent = ship.cargo.ti;
  el('cargo-xeno').textContent = ship.cargo.xeno;
  el('cargo-relic').textContent = ship.cargo.relic;
  el('survey-num').textContent = world.score;
  el('clock-num').textContent = fmtClock(Math.max(0, SCORE.missionSeconds - world.time));
  el('clock-num').classList.toggle('urgent', SCORE.missionSeconds - world.time < 90);

  // Objectives.
  const done = chartedCount(world);
  el('obj-keystones').textContent = `${done} / ${world.keystones.length}`;
  el('obj-keystones').classList.toggle('done', done === world.keystones.length);
  const beacon = world.bodies.find((b) => b.beacon);
  const home = Math.hypot(ship.x - beacon.x, ship.y - beacon.y) < 150;
  el('obj-return').textContent = done === world.keystones.length
    ? home ? 'docked ✓' : 'return to Meridian Station'
    : 'chart all keystones first';
  el('obj-return').classList.toggle('done', done === world.keystones.length && home);

  // Discovery log (newest first, keep the last render cheap).
  const logEl = el('log-list');
  const items = world.log.slice(-9).reverse();
  const html = items.map((e) => `<li><span class="t">${fmtClock(e.at)}</span> ${e.text}</li>`).join('');
  if (logEl.dataset.html !== html) {
    logEl.innerHTML = html || '<li class="dim">No discoveries yet. Fly to a world and press Space to scan.</li>';
    logEl.dataset.html = html;
  }

  // Event banner (the newest live one).
  const bannerEl = el('banner');
  const live = world.events[world.events.length - 1];
  if (live) {
    bannerEl.innerHTML = `<strong>${live.text}</strong><span>${live.sub}</span>`;
    bannerEl.classList.add('show');
  } else {
    bannerEl.classList.remove('show');
  }
}

/** Fill the selected-body panel, or hide it when nothing is selected. */
export function updateSelection(world, ship, selected) {
  const panel = el('selection');
  if (!selected) {
    panel.classList.add('hidden');
    return;
  }
  panel.classList.remove('hidden');
  const inScan = Math.hypot(ship.x - selected.x, ship.y - selected.y) - selected.r <= 300;
  const inHarvest = Math.hypot(ship.x - selected.x, ship.y - selected.y) - selected.r <= 52;
  el('sel-name').textContent = selected.name;
  el('sel-kind').textContent = KINDS[selected.kind].label + (selected.keystone ? ' · ◆ keystone' : '');
  el('sel-blurb').textContent = selected.blurb;
  el('sel-yield').textContent = selected.scanned
    ? yieldText(selected) || 'No resources'
    : 'Unscanned — press Space in range to reveal.';
  el('sel-hazard').textContent = selected.scanned ? `Hazard: ${['Calm', 'Mild', 'Rough', 'Severe'][selected.hazard]}` : 'Hazard: unknown';
  el('sel-status').textContent = selected.harvested ? 'Harvested ✓' : selected.scanned ? 'Charted ✓' : 'Uncharted';
  el('btn-scan').disabled = !inScan || selected.beacon;
  el('btn-harvest').disabled = !inHarvest || selected.beacon || selected.harvested || !selected.scanned;
}

export function showScreen(name, world, ship) {
  for (const id of ['screen-title', 'screen-over', 'screen-pause']) el(id).classList.add('hidden');
  if (name === 'title') {
    el('screen-title').classList.remove('hidden');
  } else if (name === 'paused') {
    el('screen-pause').classList.remove('hidden');
  } else if (name === 'over') {
    const over = el('screen-over');
    over.classList.remove('hidden');
    el('over-title').textContent = world.won ? 'SECTOR CHARTED' : 'MISSION LOST';
    el('over-title').className = world.won ? 'win' : 'lose';
    el('over-reason').textContent = world.won
      ? `All ${world.keystones.length} keystones charted and the Wayfinder is home. The Reach is on the charts now.`
      : world.overReason;
    el('over-survey').textContent = world.score;
    el('over-scanned').textContent = world.stats.scanned;
    el('over-harvested').textContent = world.stats.harvested;
    el('over-time').textContent = fmtClock(world.time);
    el('over-bonus').textContent = world.won ? `Time bonus +${world.timeBonus || 0}` : '—';
    el('over-cargo').textContent = Object.entries(ship.cargo)
      .map(([k, v]) => `${RESOURCES[k].short} ${v}`)
      .join(' · ');
  }
}
