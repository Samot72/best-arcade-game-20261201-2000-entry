// Nova Salvage: every tuned number in one place, so a balance change is one edit here.
// The arena is a fixed 1280x720 logical field; the canvas scales it to the window.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const BEST_KEY = 'nova-salvage-best';

export const PLAYER = {
  radius: 16,
  speed: 350,
  fireInterval: 0.16,
  bulletSpeed: 680,
  bulletRadius: 5,
  lives: 3,
  invulnerableSeconds: 2.0,
  respawnSeconds: 1.0,
};

export const ARENA = {
  // Salvage cores drift and fade; grab them fast for the hot bonus.
  coreLifeSeconds: 6,
  hotCoreSeconds: 1.5,
  magnetRadius: 130,
  collectRadius: 30,
  // A kill chain with no hit builds the multiplier; one hit resets it.
  comboStep: 5,
  maxMultiplier: 5,
  powerupDropChance: 0.12,
  powerupSeconds: 10,
};

// Enemy roster: one shape, one behaviour and one price each, so the eye can read the
// nearest threat at a glance. Speeds and hit points scale a little with the wave.
export const ENEMY = {
  drifter: { radius: 18, speed: 95, hp: 1, score: 100, color: '#ff4fd8', dark: '#a3128a' },
  dasher: { radius: 14, speed: 150, lungeSpeed: 430, lungeEverySeconds: 2.2, hp: 1, score: 150, color: '#ff9f1c', dark: '#b35c00' },
  splitter: { radius: 26, speed: 70, hp: 2, score: 200, color: '#3dff7a', dark: '#0d8a37' },
  mini: { radius: 10, speed: 210, hp: 1, score: 50, color: '#7dff5e', dark: '#3da32a' },
  gunner: { radius: 20, speed: 80, hp: 2, score: 300, color: '#ff3b30', dark: '#8f130c', shotEverySeconds: 2.4, bulletSpeed: 260 },
};

export const SCORE = {
  core: 25,
  hotCore: 50,
  // Wave-clear bonus: 250 points per wave number.
  waveClearPerWave: 250,
};

// Wave N fields 4 + 3N drones, trickled in from the edges. New types join as waves rise.
export const WAVES = {
  baseCount: 4,
  perWave: 3,
  spawnIntervalSeconds: 0.9,
  minSpawnIntervalSeconds: 0.35,
  // Composition unlocks: dashers from wave 2, splitters from wave 3, gunners from wave 4.
  unlockWave: { dasher: 2, splitter: 3, gunner: 4 },
  // Enemy speed and hit points grow slowly with the wave, capped so wave 20 stays fair.
  speedPerWave: 0.045,
  maxSpeedScale: 1.8,
};

export const PALETTE = {
  backgroundTop: '#070a1c',
  backgroundBottom: '#12082b',
  nebulaA: '#2a1052',
  nebulaB: '#0b2a4a',
  grid: 'rgba(90, 140, 255, 0.07)',
  hudText: '#eaf6ff',
  hudDim: '#8fb4d8',
  gold: '#ffd23f',
  danger: '#ff3b30',
  ok: '#3dff7a',
};
