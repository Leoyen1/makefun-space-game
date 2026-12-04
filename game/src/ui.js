// DOM HUD: top bar, objectives, discovery log, selected-body panel,
// event banner and the title / pause / end overlays. Reads game state,
// never owns it.

import { fmtClock } from './random.js';
import { KIND_LABEL, HAZARD_LABEL, GAS_SKIM_FUEL } from './config.js';
import { yieldText, allKeystonesScanned } from './world.js';

export function createUi(game) {
  const $ = (id) => document.getElementById(id);
  const els = {
    fuelNum: $('fuel-num'), fuelFill: $('fuel-fill'),
    hullNum: $('hull-num'), hullFill: $('hull-fill'),
    scoreNum: $('score-num'), clockNum: $('clock-num'), phaseNum: $('phase-num'),
    cargoHe3: $('cargo-he3'), cargoTi: $('cargo-ti'),
    cargoXeno: $('cargo-xeno'), cargoRelic: $('cargo-relic'),
    objectiveList: $('objective-list'),
    logList: $('log-list'),
    selName: $('sel-name'), selSub: $('sel-sub'), selDesc: $('sel-desc'), selStats: $('sel-stats'),
    btnScan: $('btn-scan'), btnHarvest: $('btn-harvest'),
    channelLine: $('channel-line'), channelBar: $('channel-bar'), channelFill: $('channel-fill'),
    banner: $('banner'),
    title: $('screen-title'), pause: $('screen-pause'), end: $('screen-end'),
    endTitle: $('end-title'), endTagline: $('end-tagline'),
    endStats: $('end-stats'), endNote: $('end-note'),
  };
  let bannerTimer = null;
  let lastLogCount = -1;
  let lastObjectiveKey = '';

  function showBanner(html, ms = 4200) {
    els.banner.innerHTML = html;
    els.banner.style.display = 'block';
    if (bannerTimer) clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => { els.banner.style.display = 'none'; }, ms);
  }

  function updateTopBar() {
    const { ship, world } = game;
    els.fuelNum.textContent = Math.round(ship.fuel);
    els.fuelFill.style.width = ship.fuel + '%';
    els.hullNum.textContent = Math.round(ship.hull);
    els.hullFill.style.width = ship.hull + '%';
    els.scoreNum.textContent = world.score;
    els.clockNum.textContent = fmtClock(world.clockLeft);
    els.clockNum.classList.toggle('low', world.clockLeft <= 60);
    els.phaseNum.textContent = allKeystonesScanned(world)
      ? 'ALL KEYSTONES CHARTED — RETURN TO MERIDIAN'
      : `CHART THE KEYSTONES ${world.keystonesScanned}/${world.keystonesTotal}`;
    els.cargoHe3.textContent = world.cargo.he3;
    els.cargoTi.textContent = world.cargo.ti;
    els.cargoXeno.textContent = world.cargo.xeno;
    els.cargoRelic.textContent = world.cargo.relic;
  }

  function updateObjectives() {
    const key = worldKey(game);
    if (key === lastObjectiveKey) return;
    lastObjectiveKey = key;
    const items = game.world.bodies
      .filter((b) => b.keystone)
      .map((b) => {
        const cls = b.scanned ? 'done' : (nextKeystone(game) === b ? 'next' : '');
        const box = b.scanned ? '☑' : '☐';
        return `<li class="${cls}"><span class="box">${box}</span> Chart ${b.name}</li>`;
      });
    const home = allKeystonesScanned(game.world)
      ? '<li class="next"><span class="box">☐</span> Dock at Meridian Station</li>'
      : '<li><span class="box">☐</span> Dock at Meridian Station</li>';
    els.objectiveList.innerHTML = items.join('') + home;
  }

  function worldKey(game) {
    return game.world.bodies.map((b) => (b.scanned ? '1' : '0')).join('') + (allKeystonesScanned(game.world) ? 'H' : '');
  }

  function nextKeystone(game) {
    return game.world.bodies.find((b) => b.keystone && !b.scanned) || null;
  }

  function updateLog() {
    if (game.world.log.length === lastLogCount) return;
    lastLogCount = game.world.log.length;
    const tail = game.world.log.slice(-9);
    els.logList.innerHTML = tail
      .map((e) => `<li class="kind-${e.kind}"><b>T+${fmtClock(e.at)}</b> — ${escapeHtml(e.text)}</li>`)
      .join('');
  }

  function updateSelected() {
    const sel = game.selected;
    const ch = game.channel;
    if (!sel) {
      els.selName.textContent = '—';
      els.selSub.textContent = 'Click a planet or anomaly to select it';
      els.selDesc.textContent = 'Fly close, press Space to scan, then E to harvest. Gas giants can be skimmed for fuel.';
      els.selStats.innerHTML = '';
      els.btnScan.disabled = true;
      els.btnHarvest.disabled = true;
    } else if (sel.id === 'beacon') {
      els.selName.textContent = 'Meridian Station';
      els.selSub.textContent = 'HOME BEACON · FREE REFUEL';
      els.selDesc.textContent = sel.desc;
      els.selStats.innerHTML = game.ship.docked
        ? '<b>Docked — refuelling…</b>'
        : 'Fly within range to dock and refuel.';
      els.btnScan.disabled = true;
      els.btnHarvest.disabled = true;
    } else {
      els.selName.textContent = sel.name + (sel.keystone ? ' ★ KEYSTONE' : '');
      els.selSub.textContent = `${KIND_LABEL[sel.kind].toUpperCase()} · HAZARD ${HAZARD_LABEL[sel.hazard].toUpperCase()}`;
      els.selDesc.textContent = sel.desc;
      const scanned = sel.scanned ? 'Yes' : 'Not yet';
      const harvested = sel.harvested ? 'Yes' : 'Not yet';
      const yieldLine = sel.scanned ? yieldText(sel.yield) : '??? — scan to reveal';
      els.selStats.innerHTML =
        `Scanned: <b>${scanned}</b> &nbsp; Harvested: <b>${harvested}</b><br>` +
        `Yield: <b>${yieldLine}</b>` +
        (sel.kind === 'gas' ? `<br>Skimming also restores <b>+${GAS_SKIM_FUEL} fuel</b>` : '');
      els.btnScan.disabled = !!ch || sel.scanned || !game.inScanRange;
      els.btnHarvest.disabled = !!ch || sel.harvested || !game.inHarvestRange;
    }
    if (ch) {
      els.channelLine.style.display = 'block';
      els.channelBar.style.display = 'block';
      els.channelLine.textContent = ch.kind === 'scan'
        ? `Scanning ${ch.body.name}…`
        : `Harvesting ${ch.body.name}…`;
      els.channelFill.style.width = Math.round((ch.elapsed / ch.seconds) * 100) + '%';
    } else {
      els.channelLine.style.display = 'none';
      els.channelBar.style.display = 'none';
    }
  }

  function showTitle() {
    els.title.classList.remove('hidden');
    els.pause.classList.add('hidden');
    els.end.classList.add('hidden');
  }

  function showPause(on) {
    els.pause.classList.toggle('hidden', !on);
  }

  function showEnd(won, stats) {
    els.end.classList.remove('hidden');
    els.pause.classList.add('hidden');
    if (won) {
      els.endTitle.textContent = 'SECTOR CHARTED';
      els.endTitle.className = 'win';
      els.endTagline.textContent = 'ALL SIX KEYSTONES CHARTED · THE WAYFINDER IS HOME';
      els.endNote.textContent = 'The survey is complete. Meridian Station logs the sector as charted — Kestrel Reach is yours.';
    } else {
      els.endTitle.textContent = 'SURVEY LOST';
      els.endTitle.className = 'lose';
      els.endTagline.textContent = stats.reason.toUpperCase();
      els.endNote.textContent = 'The sector keeps its secrets — for now. Fly again and chart them.';
    }
    els.endStats.innerHTML =
      `<div>Survey score <b>${stats.score}</b></div>` +
      `<div>Time used <b>${fmtClock(stats.timeUsed)}</b></div>` +
      `<div>Keystones charted <b>${stats.keystones}/6</b></div>` +
      `<div>Worlds scanned <b>${stats.scanned}</b></div>` +
      `<div>Worlds harvested <b>${stats.harvested}</b></div>` +
      `<div>Fuel remaining <b>${Math.round(stats.fuel)}</b></div>` +
      `<div>Cargo value <b>${stats.cargoValue}</b></div>` +
      `<div>Time bonus <b>+${stats.timeBonus}</b></div>`;
  }

  function hideOverlays() {
    els.title.classList.add('hidden');
    els.pause.classList.add('hidden');
    els.end.classList.add('hidden');
  }

  function update() {
    updateTopBar();
    updateObjectives();
    updateLog();
    updateSelected();
  }

  return { update, showBanner, showTitle, showPause, showEnd, hideOverlays, els };
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
