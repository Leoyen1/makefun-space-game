// Kestrel Reach — sector constants, body definitions and balance numbers.
// Everything the rest of the game reads lives here, so tuning is one file.

export const WORLD_W = 3600;
export const WORLD_H = 2200;

export const MISSION_SECONDS = 600;      // 10:00 mission clock
export const FLARE_AT = 150;             // solar flare hazard appears at T+150
export const FLARE_RADIUS = 300;
export const FLARE_DPS = 6;              // hull damage per second inside the flare

export const SHIP = {
  startX: 380,
  startY: 1100,
  accel: 300,          // thrust acceleration, units / s^2
  drag: 0.22,          // exponential velocity damping
  maxSpeed: 265,
  fuelMax: 100,
  fuelBurn: 2.1,       // fuel per second while thrusting
  hullMax: 100,
  turnRate: 5.2,
};

export const SCAN_SECONDS = 1.2;
export const SCAN_RANGE = 320;
export const HARVEST_SECONDS = 2.6;
export const HARVEST_RANGE = 64;
export const BEACON_RANGE = 110;         // dock + free refuel radius
export const REFUEL_RATE = 25;           // fuel per second at the beacon
export const GAS_SKIM_FUEL = 45;         // fuel gained by skimming a gas giant

export const SCORE = {
  scan: 10,
  keystoneScan: 40,     // total for scanning a keystone world (not on top of scan)
  relicFind: 60,        // first relic-bearing body harvested
  artifact: 50,         // the Voss artifact
  derelict: 25,         // salvaging the SS Halcyon
  he3: 2,               // per unit of cargo value
  ti: 3,
  xeno: 3,
  relic: 15,
};

// Meridian Station — home beacon. Dock here (inside BEACON_RANGE) to refuel
// for free and, once all six keystones are charted, to finish the survey.
export const BEACON = {
  id: 'beacon',
  name: 'Meridian Station',
  kind: 'beacon',
  x: 300,
  y: 1100,
  r: 30,
  desc: 'Home beacon. Free refuel while docked. Bring the survey home here once all six keystones are charted.',
};

// Planet / anomaly kinds. `yield` is what one harvest brings in.
// hazard 0 = calm, 1 = rough, 2 = dangerous, 3 = lethal.
export const BODIES = [
  { id: 'veyra', name: 'Veyra', kind: 'ice', keystone: true, x: 650, y: 420, r: 46, hazard: 1,
    desc: 'A frozen world of blue pressure ridges and buried glaciers. Its ice hides titanium veins.',
    yield: { he3: 2, ti: 9, xeno: 0, relic: 0 } },
  { id: 'keth', name: 'Keth Prime', kind: 'lava', keystone: true, x: 1450, y: 380, r: 52, hazard: 3,
    desc: 'A young world still cooling. Rivers of lava cut black basalt plains rich in titanium.',
    yield: { he3: 0, ti: 13, xeno: 0, relic: 0 } },
  { id: 'ilara', name: 'Ilara', kind: 'jungle', keystone: true, x: 2250, y: 520, r: 50, hazard: 1,
    desc: 'A green world under a thick canopy. Strange spores drift above the treetops — xenobiology gold.',
    yield: { he3: 0, ti: 4, xeno: 11, relic: 0 } },
  { id: 'tarnok', name: 'Tarnok', kind: 'desert', keystone: true, x: 2950, y: 430, r: 48, hazard: 2,
    desc: 'Endless dunes under a white sun. Old riverbeds expose titanium and traces of helium-3.',
    yield: { he3: 3, ti: 10, xeno: 0, relic: 0 } },
  { id: 'sable9', name: 'Sable-9', kind: 'gas', keystone: true, x: 2450, y: 1650, r: 78, hazard: 1,
    desc: 'A banded gas giant wearing a bright ring. Skim its upper clouds for helium-3 — and fuel.',
    yield: { he3: 30, ti: 0, xeno: 0, relic: 0 } },
  { id: 'mirell', name: 'Mirell', kind: 'ocean', keystone: true, x: 950, y: 1750, r: 54, hazard: 0,
    desc: 'One endless ocean, broken by chains of volcanic islands. Plankton blooms rich in xenoculture.',
    yield: { he3: 8, ti: 0, xeno: 7, relic: 0 } },
  { id: 'pell', name: 'Pell', kind: 'rock', keystone: false, x: 1150, y: 950, r: 34, hazard: 0,
    desc: 'A quiet grey rock, cratered and calm. Easy titanium for a careful pilot.',
    yield: { he3: 0, ti: 8, xeno: 0, relic: 0 } },
  { id: 'durn', name: 'Durn', kind: 'rock', keystone: false, x: 1750, y: 1500, r: 30, hazard: 1,
    desc: 'A tumbling iron-rich asteroid-planet. Its spin makes docking a chore.',
    yield: { he3: 0, ti: 6, xeno: 0, relic: 0 } },
  { id: 'kess', name: 'Kess', kind: 'crystal', keystone: false, x: 3100, y: 1150, r: 36, hazard: 1,
    desc: 'A world of standing crystal spires that sing in the solar wind. Xenocrystals grow here.',
    yield: { he3: 0, ti: 2, xeno: 9, relic: 0 } },
  { id: 'voss', name: 'Voss', kind: 'barren', keystone: false, x: 3300, y: 1750, r: 40, hazard: 2,
    desc: 'A dead, wind-scoured world. Long-range sweeps keep catching something that should not be here.',
    yield: { he3: 0, ti: 5, xeno: 0, relic: 1 } },
  { id: 'orin', name: 'Orin', kind: 'rock', keystone: false, x: 1850, y: 800, r: 28, hazard: 0,
    desc: 'A small rust-red world, unremarkable except for its unusually pure titanium seams.',
    yield: { he3: 0, ti: 5, xeno: 0, relic: 0 } },
  { id: 'halden', name: 'Halden', kind: 'ice', keystone: false, x: 500, y: 1500, r: 38, hazard: 1,
    desc: 'A cold moon-sized world of methane snow and cracked ice shelves.',
    yield: { he3: 6, ti: 4, xeno: 0, relic: 0 } },
];

// Anomalies are not planets: the derelict, the comet, the artifact.
export const ANOMALIES = [
  { id: 'halcyon', name: 'SS Halcyon', kind: 'derelict', keystone: false, x: 1900, y: 1150, r: 26, hazard: 1,
    desc: 'A derelict survey ship, dark for forty years. Her holds may still carry salvage — and her log.',
    yield: { he3: 0, ti: 3, xeno: 0, relic: 1 } },
  { id: 'comet', name: 'Ashen Comet', kind: 'comet', keystone: false, x: 3200, y: 900, r: 24, hazard: 2,
    desc: 'A comet with a tail of grey ash, swinging through the sector on a long slow arc.',
    yield: { he3: 10, ti: 0, xeno: 0, relic: 0 } },
  { id: 'artifact', name: 'Voss Artifact', kind: 'artifact', keystone: false, x: 3360, y: 1660, r: 22, hazard: 2,
    desc: 'UNKNOWN SIGNAL. Something buried in the dust of Voss is broadcasting in a language no one speaks.',
    yield: { he3: 0, ti: 0, xeno: 0, relic: 2 } },
];

// Palette per kind, used by the renderer and the minimap.
export const KIND_STYLE = {
  ice:     { base: '#9fd8ff', dark: '#3d6f9e', glow: '#bfe9ff', land: '#d9f1ff' },
  lava:    { base: '#ff7a3c', dark: '#7a1f0d', glow: '#ffb37a', land: '#3a0d05' },
  jungle:  { base: '#57c465', dark: '#14532a', glow: '#9fe8a8', land: '#1d5c2e' },
  desert:  { base: '#e8c07a', dark: '#8a6a2f', glow: '#ffe1a1', land: '#a8843f' },
  gas:     { base: '#d8b98a', dark: '#8a6a45', glow: '#ffe9c4', land: '#a8845a' },
  ocean:   { base: '#3f8fd8', dark: '#123a63', glow: '#8ec8ff', land: '#1c5c96' },
  rock:    { base: '#9a9a92', dark: '#4a4a44', glow: '#c9c9c0', land: '#6e6e66' },
  crystal: { base: '#c98cff', dark: '#5b2a8a', glow: '#e3c2ff', land: '#8a4fc0' },
  barren:  { base: '#b08a6a', dark: '#5c3a26', glow: '#d8b090', land: '#7a5238' },
  derelict:{ base: '#8fa8b8', dark: '#33454f', glow: '#c4d8e4', land: '#556b78' },
  comet:   { base: '#cfd8e0', dark: '#5a6a76', glow: '#ffffff', land: '#8a9aa6' },
  artifact:{ base: '#ff9df5', dark: '#7a1f6e', glow: '#ffc4f8', land: '#a83a96' },
  beacon:  { base: '#7dffb0', dark: '#1d7a44', glow: '#c4ffdd', land: '#2f9e6e' },
};

export const KIND_LABEL = {
  ice: 'Ice world', lava: 'Lava world', jungle: 'Jungle world', desert: 'Desert world',
  gas: 'Ringed gas giant', ocean: 'Ocean world', rock: 'Rocky world', crystal: 'Crystal world',
  barren: 'Barren world', derelict: 'Derelict ship', comet: 'Comet', artifact: 'Alien artifact',
  beacon: 'Home beacon',
};

export const HAZARD_LABEL = ['Calm', 'Rough', 'Dangerous', 'Lethal'];
