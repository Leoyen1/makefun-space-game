// Kestrel Reach — configuration: the sector, the ship, the resources, the balance.
// One job: every number the game tunes lives here, so balance changes touch one file.

export const WORLD = { width: 3600, height: 2200 };

export const SHIP = {
  radius: 13,
  thrust: 300, // acceleration units/s^2
  drag: 0.45, // velocity damping /s
  maxSpeed: 340,
  turnRate: 5.2,
  fuelMax: 100,
  fuelBurn: 2.1, // per second of thrust
  hullMax: 100,
  scanRange: 300,
  harvestRange: 52, // beyond a body's radius
  scanTime: 1.2, // seconds to complete a scan
  harvestTime: 2.6, // seconds to complete a harvest
  refuelRate: 12, // per second near the beacon
  beaconRange: 150,
};

export const SCORE = {
  scan: 10, // first scan of a body
  keystoneScan: 40, // first scan of a keystone site
  harvestPerUnit: 2, // per unit of resource harvested
  relic: 60,
  artifact: 50,
  derelict: 25,
  timeBonusPerSecond: 1, // remaining mission time at victory, per second
  missionSeconds: 600, // 10:00 mission clock; victory before it runs out
};

// Resources: key, display name, colour, survey value per unit.
export const RESOURCES = {
  he3: { name: 'Helium-3', short: 'He-3', color: '#7fe7ff', value: 2 },
  ti: { name: 'Titanium', short: 'Ti', color: '#c9d4e6', value: 2 },
  xeno: { name: 'Xenocrystals', short: 'Xeno', color: '#c07fff', value: 3 },
  relic: { name: 'Relics', short: 'Relic', color: '#ffd76a', value: 6 },
};

// Body kinds and how they look / what they hide.
export const KINDS = {
  ice: { label: 'Ice world', base: '#bfe6f2', dark: '#5f93ad', accent: '#ffffff' },
  lava: { label: 'Volcanic world', base: '#e2593a', dark: '#7a1f0e', accent: '#ffd23e' },
  jungle: { label: 'Jungle world', base: '#3fae6a', dark: '#14532d', accent: '#b8f26a' },
  desert: { label: 'Desert world', base: '#e0a458', dark: '#8a5a22', accent: '#ffe1a1' },
  ocean: { label: 'Ocean world', base: '#2f7fd0', dark: '#0b3a6b', accent: '#9fdcff' },
  gas: { label: 'Gas giant', base: '#d8a86a', dark: '#7a5230', accent: '#ffe9c4' },
  barren: { label: 'Barren rock', base: '#9a938a', dark: '#4d4841', accent: '#d8d2c8' },
  crystal: { label: 'Crystalline world', base: '#a78bfa', dark: '#4c2a85', accent: '#e9d5ff' },
  anomaly: { label: 'Anomaly', base: '#ffd76a', dark: '#8a6d1f', accent: '#fff3c4' },
};

// The sector's bodies. Positions get a small seeded jitter at world build; the layout
// is hand-placed so the map reads well and the keystones spread across the sector.
// yield: resource amounts a harvest takes. hazard 0-3: harvest damage risk.
export const BODY_DEFS = [
  { id: 'beacon', name: 'Meridian Station', kind: 'anomaly', x: 320, y: 320, r: 34, beacon: true, blurb: 'Home beacon. Refuel here.' },
  { id: 'veyra', name: 'Veyra', kind: 'ice', x: 2850, y: 480, r: 62, keystone: true, yield: { he3: 46 }, hazard: 1, blurb: 'Glacial plains over a helium sea.' },
  { id: 'keth', name: 'Keth Prime', kind: 'lava', x: 880, y: 1620, r: 70, keystone: true, yield: { ti: 38 }, hazard: 3, blurb: 'Rivers of fire, rich in titanium.' },
  { id: 'ilara', name: 'Ilara', kind: 'jungle', x: 2380, y: 1720, r: 66, keystone: true, yield: { xeno: 22 }, hazard: 1, blurb: 'A breathing canopy. Crystals grow like fruit.' },
  { id: 'tarnok', name: 'Tarnok', kind: 'desert', x: 1520, y: 920, r: 58, keystone: true, yield: { ti: 30, he3: 12 }, hazard: 0, blurb: 'Dune seas hide old mining works.' },
  { id: 'sable', name: 'Sable-9', kind: 'gas', x: 3120, y: 1240, r: 96, keystone: true, yield: { he3: 60 }, hazard: 1, skimsFuel: true, blurb: 'A ringed giant. Skim helium to refuel.' },
  { id: 'mirell', name: 'Mirell', kind: 'ocean', x: 620, y: 640, r: 60, keystone: true, yield: { xeno: 18, he3: 14 }, hazard: 0, blurb: 'One endless ocean. Something glints below.' },
  { id: 'ostro', name: 'Ostro', kind: 'barren', x: 1820, y: 300, r: 48, yield: { ti: 24 }, hazard: 0, blurb: 'Cratered rock, easy pickings.' },
  { id: 'pell', name: 'Pell', kind: 'crystal', x: 2620, y: 940, r: 52, yield: { xeno: 26 }, hazard: 1, blurb: 'The whole crust is one crystal.' },
  { id: 'rhu', name: 'Rhu', kind: 'ice', x: 1180, y: 1180, r: 44, yield: { he3: 26 }, hazard: 0, blurb: 'A cold moon with a warm heart.' },
  { id: 'voss', name: 'Voss', kind: 'crystal', x: 1980, y: 1960, r: 64, yield: { relic: 3, xeno: 12 }, hazard: 2, artifact: true, blurb: 'A signal older than the Reach itself.' },
  { id: 'nadir', name: 'Nadir', kind: 'barren', x: 3300, y: 1820, r: 50, yield: { ti: 20, relic: 1 }, hazard: 1, blurb: 'Dark side of the sector.' },
  { id: 'caelum', name: 'Caelum', kind: 'gas', x: 480, y: 1820, r: 78, yield: { he3: 40 }, hazard: 0, skimsFuel: true, blurb: 'A calm giant. Skim helium to refuel.' },
  { id: 'halcyon', name: 'SS Halcyon', kind: 'anomaly', x: 1480, y: 480, r: 30, derelict: true, yield: { ti: 26, relic: 1 }, hazard: 0, blurb: 'A lost survey ship, adrift for decades.' },
  { id: 'comet', name: 'Ashen Comet', kind: 'anomaly', x: 2820, y: 220, r: 26, comet: true, yield: { he3: 30 }, hazard: 1, blurb: 'A dirty snowball on a long loop.' },
];

export const VIEW = { width: 1280, height: 800 };
export const STEP = 1 / 60; // fixed simulation step
