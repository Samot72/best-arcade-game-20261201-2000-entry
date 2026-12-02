// The game state and its rules: waves, spawning, bullets, salvage cores, power-ups,
// collisions and scoring. Rendering lives in render.js; this file never draws.
// A step is deterministic for a fixed seed and a fixed input stream.
import { ARENA, ENEMY, PLAYER, SCORE, STEP, VIEW, WAVES } from './config.js';
import { createEnemy, createMini, KIND_GUNNER, KIND_SPLITTER, updateEnemy } from './enemies.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_KILL = 4;
export const EVENT_WAVE_CLEAR = 8;
export const EVENT_PICKUP = 16;
export const EVENT_POWERUP = 32;

const WAVE_COMPOSITION = [
  { kind: 'drifter', weight: 10 },
  { kind: 'dasher', weight: 5 },
  { kind: 'splitter', weight: 4 },
  { kind: 'gunner', weight: 3 },
];

function pickKind(wave, rng) {
  const unlocked = WAVE_COMPOSITION.filter(
    (entry) => wave >= (WAVES.unlockWave[entry.kind] ?? 1),
  );
  const total = unlocked.reduce((sum, entry) => sum + entry.weight, 0);
  let roll = rng.next() * total;
  for (const entry of unlocked) {
    roll -= entry.weight;
    if (roll <= 0) return entry.kind;
  }
  return 'drifter';
}

export function createWorld(rng) {
  const world = {
    rng,
    time: 0,
    score: 0,
    lives: PLAYER.lives,
    wave: 0,
    combo: 0,
    mult: 1,
    kills: 0,
    coresCollected: 0,
    shake: 0,
    player: null,
    bullets: [],
    enemyBullets: [],
    enemies: [],
    cores: [],
    powerups: [],
    particles: [],
    floats: [],
    spawnQueue: 0,
    spawnTimer: 0,
    waveState: 'intro',
    waveTimer: 0,
    waveStartedAt: 0,
    banner: '',
    bannerTimer: 0,
    over: false,
  };
  resetPlayer(world);
  return world;
}

function resetPlayer(world) {
  world.player = {
    x: VIEW.width / 2,
    y: VIEW.height / 2,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    fireCooldown: 0,
    invulnerable: 0,
    shield: false,
    rapidUntil: 0,
    spreadUntil: 0,
    alive: true,
    thrust: 0,
  };
}

/** Fresh run: score, lives and wave back to the start, ready for wave 1. */
export function resetWorld(world) {
  world.time = 0;
  world.score = 0;
  world.lives = PLAYER.lives;
  world.wave = 0;
  world.combo = 0;
  world.mult = 1;
  world.kills = 0;
  world.coresCollected = 0;
  world.shake = 0;
  world.bullets = [];
  world.enemyBullets = [];
  world.enemies = [];
  world.cores = [];
  world.powerups = [];
  world.particles = [];
  world.floats = [];
  world.spawnQueue = 0;
  world.spawnTimer = 0;
  world.waveState = 'intro';
  world.waveTimer = 1.2;
  world.waveStartedAt = 0;
  world.banner = 'WAVE 1';
  world.bannerTimer = 2;
  world.over = false;
  resetPlayer(world);
}

/** Queue wave N: its drones trickle in from the edges, faster as waves rise. */
export function startWave(world, wave) {
  world.wave = wave;
  world.waveStartedAt = world.time;
  world.spawnQueue = WAVES.baseCount + WAVES.perWave * wave;
  world.spawnTimer = 0.4;
  world.waveState = 'active';
  world.banner = `WAVE ${wave}`;
  world.bannerTimer = 2;
}

function addScore(world, base, x, y, label) {
  const gained = base * world.mult;
  world.score += gained;
  world.floats.push({ x, y, text: `+${gained}${label ? ` ${label}` : ''}`, life: 1, color: '#ffd23f' });
  return gained;
}

function burst(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const a = world.rng.range(0, Math.PI * 2);
    const s = world.rng.range(speed * 0.3, speed);
    world.particles.push({
      x, y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: world.rng.range(0.35, 0.8),
      maxLife: 0.8,
      size: world.rng.range(2, 5),
      color,
    });
  }
}

function dropCores(world, enemy) {
  const count = enemy.kind === KIND_SPLITTER ? 3 : enemy.kind === KIND_GUNNER ? 2 : 1;
  for (let i = 0; i < count; i += 1) {
    const a = world.rng.range(0, Math.PI * 2);
    const s = world.rng.range(40, 130);
    world.cores.push({
      x: enemy.x,
      y: enemy.y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: ARENA.coreLifeSeconds,
      born: world.time,
      hot: true,
    });
  }
}

function maybeDropPowerup(world, x, y) {
  if (!world.rng.chance(ARENA.powerupDropChance)) return;
  const kind = world.rng.pick(['shield', 'rapid', 'spread']);
  world.powerups.push({ x, y, vx: 0, vy: 24, kind, life: 9 });
}

function killEnemy(world, index) {
  const enemy = world.enemies[index];
  world.enemies.splice(index, 1);
  world.kills += 1;
  world.combo += 1;
  world.mult = Math.min(ARENA.maxMultiplier, 1 + Math.floor(world.combo / ARENA.comboStep));
  addScore(world, enemy.score, enemy.x, enemy.y, world.mult > 1 ? `x${world.mult}` : '');
  burst(world, enemy.x, enemy.y, enemy.color, enemy.kind === KIND_SPLITTER ? 26 : 16, 260);
  burst(world, enemy.x, enemy.y, '#ffffff', 6, 160);
  dropCores(world, enemy);
  maybeDropPowerup(world, enemy.x, enemy.y);
  world.shake = Math.max(world.shake, enemy.kind === KIND_SPLITTER ? 7 : 4);
  if (enemy.kind === KIND_SPLITTER) {
    world.enemies.push(createMini(enemy.x, enemy.y, world.wave, world.rng, WAVES));
    world.enemies.push(createMini(enemy.x, enemy.y, world.wave, world.rng, WAVES));
  }
  return EVENT_KILL;
}

function hurtPlayer(world) {
  const player = world.player;
  if (player.invulnerable > 0 || !player.alive) return 0;
  if (player.shield) {
    player.shield = false;
    player.invulnerable = 1.2;
    burst(world, player.x, player.y, '#6fd3ff', 18, 220);
    world.floats.push({ x: player.x, y: player.y - 30, text: 'SHIELD DOWN', life: 1, color: '#6fd3ff' });
    world.shake = Math.max(world.shake, 6);
    return EVENT_HIT;
  }
  world.lives -= 1;
  world.combo = 0;
  world.mult = 1;
  burst(world, player.x, player.y, '#ff5a4e', 30, 320);
  burst(world, player.x, player.y, '#ffd23f', 14, 200);
  world.shake = 12;
  if (world.lives <= 0) {
    player.alive = false;
    world.over = true;
    return EVENT_HIT | EVENT_OVER;
  }
  player.invulnerable = PLAYER.invulnerableSeconds;
  player.x = VIEW.width / 2;
  player.y = VIEW.height / 2;
  player.vx = 0;
  player.vy = 0;
  return EVENT_HIT;
}

function firePlayerBullet(world, angle, spread) {
  const player = world.player;
  const a = angle + spread;
  world.bullets.push({
    x: player.x + Math.cos(a) * (PLAYER.radius + 6),
    y: player.y + Math.sin(a) * (PLAYER.radius + 6),
    vx: Math.cos(a) * PLAYER.bulletSpeed,
    vy: Math.sin(a) * PLAYER.bulletSpeed,
    radius: PLAYER.bulletRadius,
    life: 1.1,
  });
}

/**
 * Advance the world one fixed step.
 * `control` is { move: {x, y}, aim: {x, y}, firing: bool } or null (attract mode:
 * drones drift, nothing shoots, nothing can die). Returns an event bitmask.
 */
export function stepWorld(world, dt, control) {
  world.time += dt;
  world.shake = Math.max(0, world.shake - dt * 26);
  world.bannerTimer = Math.max(0, world.bannerTimer - dt);
  let events = 0;
  const player = world.player;
  const playing = control !== null && !world.over;

  // --- waves ---------------------------------------------------------------
  if (playing) {
    if (world.waveState === 'intro') {
      world.waveTimer -= dt;
      if (world.waveTimer <= 0) startWave(world, world.wave + 1);
    } else if (world.waveState === 'active') {
      if (world.spawnQueue > 0) {
        world.spawnTimer -= dt;
        if (world.spawnTimer <= 0) {
          world.spawnQueue -= 1;
          world.enemies.push(createEnemy(pickKind(world.wave, world.rng), world.wave, world.rng, WAVES));
          const interval = Math.max(
            WAVES.minSpawnIntervalSeconds,
            WAVES.spawnIntervalSeconds - world.wave * 0.05,
          );
          world.spawnTimer = interval;
        }
      } else if (world.enemies.length === 0) {
        const bonus = SCORE.waveClearPerWave * world.wave;
        world.score += bonus;
        world.banner = `WAVE ${world.wave} CLEAR  +${bonus}`;
        world.bannerTimer = 2.2;
        world.waveState = 'clear';
        world.waveTimer = 2.4;
        events |= EVENT_WAVE_CLEAR;
      }
    } else if (world.waveState === 'clear') {
      world.waveTimer -= dt;
      if (world.waveTimer <= 0) {
        world.waveState = 'intro';
        world.waveTimer = 0.6;
      }
    }
  }

  // --- player --------------------------------------------------------------
  if (playing && player.alive) {
    player.invulnerable = Math.max(0, player.invulnerable - dt);
    player.fireCooldown -= dt;
    player.x += control.move.x * PLAYER.speed * dt;
    player.y += control.move.y * PLAYER.speed * dt;
    player.x = Math.max(PLAYER.radius, Math.min(VIEW.width - PLAYER.radius, player.x));
    player.y = Math.max(PLAYER.radius, Math.min(VIEW.height - PLAYER.radius, player.y));
    player.thrust = Math.hypot(control.move.x, control.move.y);
    const aimDx = control.aim.x - player.x;
    const aimDy = control.aim.y - player.y;
    if (Math.hypot(aimDx, aimDy) > 4) player.angle = Math.atan2(aimDy, aimDx);
    const interval = world.time < player.rapidUntil
      ? PLAYER.fireInterval / 1.8
      : PLAYER.fireInterval;
    if (control.firing && player.fireCooldown <= 0) {
      player.fireCooldown = interval;
      firePlayerBullet(world, player.angle, 0);
      if (world.time < player.spreadUntil) {
        firePlayerBullet(world, player.angle, 0.16);
        firePlayerBullet(world, player.angle, -0.16);
      }
    }
  }

  // --- attract mode: the yard stays alive behind the title panel --------------
  // A null control means "attract": the ship drifts in a slow circle, a few drones
  // prowl, and nothing shoots, collides or scores.
  if (control === null) {
    const cx = VIEW.width / 2;
    const cy = VIEW.height / 2;
    const theta = world.time * 0.22;
    player.x = cx + Math.cos(theta) * 190;
    player.y = cy + Math.sin(theta) * 110;
    player.angle = Math.atan2(110 * Math.cos(theta), -190 * Math.sin(theta));
    player.thrust = 0.4;
    world.spawnTimer -= dt;
    if (world.enemies.length < 6 && world.spawnTimer <= 0) {
      world.enemies.push(createEnemy('drifter', 1, world.rng, WAVES));
      world.spawnTimer = 1.4;
    }
    world.enemyBullets.length = 0;
  }

  // --- enemies ---------------------------------------------------------------
  for (let i = 0; i < world.enemies.length; i += 1) {
    updateEnemy(world.enemies[i], dt, player, world);
  }
  if (control === null) {
    // In attract mode the prowling drones keep their distance from the drifting ship.
    for (const e of world.enemies) {
      const dx = e.x - player.x;
      const dy = e.y - player.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist < 100) {
        e.x = player.x + (dx / dist) * 100;
        e.y = player.y + (dy / dist) * 100;
      }
    }
  }

  // --- bullets ---------------------------------------------------------------
  for (let i = world.bullets.length - 1; i >= 0; i -= 1) {
    const b = world.bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.x < -20 || b.x > VIEW.width + 20 || b.y < -20 || b.y > VIEW.height + 20) {
      world.bullets.splice(i, 1);
      continue;
    }
    for (let j = world.enemies.length - 1; j >= 0; j -= 1) {
      const e = world.enemies[j];
      const dx = e.x - b.x;
      const dy = e.y - b.y;
      const rr = e.radius + b.radius;
      if (dx * dx + dy * dy < rr * rr) {
        world.bullets.splice(i, 1);
        e.hp -= 1;
        e.flash = 1;
        burst(world, b.x, b.y, '#ffe9a8', 4, 120);
        if (e.hp <= 0) events |= killEnemy(world, j);
        break;
      }
    }
  }

  // --- enemy bullets ----------------------------------------------------------
  for (let i = world.enemyBullets.length - 1; i >= 0; i -= 1) {
    const b = world.enemyBullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.x < -20 || b.x > VIEW.width + 20 || b.y < -20 || b.y > VIEW.height + 20) {
      world.enemyBullets.splice(i, 1);
      continue;
    }
    if (playing && player.alive) {
      const dx = player.x - b.x;
      const dy = player.y - b.y;
      const rr = PLAYER.radius * 0.8 + b.radius;
      if (dx * dx + dy * dy < rr * rr) {
        world.enemyBullets.splice(i, 1);
        events |= hurtPlayer(world);
      }
    }
  }

  // --- enemy contact -----------------------------------------------------------
  if (playing && player.alive && player.invulnerable <= 0) {
    for (let j = world.enemies.length - 1; j >= 0; j -= 1) {
      const e = world.enemies[j];
      const dx = player.x - e.x;
      const dy = player.y - e.y;
      const rr = PLAYER.radius * 0.85 + e.radius * 0.9;
      if (dx * dx + dy * dy < rr * rr) {
        // Ramming a drone destroys it too, but it still costs you the hit.
        events |= killEnemy(world, j);
        events |= hurtPlayer(world);
        break;
      }
    }
  }

  // --- salvage cores ------------------------------------------------------------
  for (let i = world.cores.length - 1; i >= 0; i -= 1) {
    const c = world.cores[i];
    c.life -= dt;
    if (c.life <= 0) {
      world.cores.splice(i, 1);
      continue;
    }
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vx *= 0.985;
    c.vy *= 0.985;
    if (playing && player.alive) {
      const dx = player.x - c.x;
      const dy = player.y - c.y;
      const dist = Math.hypot(dx, dy);
      if (dist < ARENA.magnetRadius) {
        const pull = 520 * (1 - dist / ARENA.magnetRadius) + 120;
        c.vx += (dx / dist) * pull * dt;
        c.vy += (dy / dist) * pull * dt;
      }
      if (dist < ARENA.collectRadius) {
        const hot = world.time - c.born < ARENA.hotCoreSeconds;
        world.cores.splice(i, 1);
        world.coresCollected += 1;
        addScore(world, hot ? SCORE.hotCore : SCORE.core, c.x, c.y, hot ? 'HOT' : '');
        burst(world, c.x, c.y, '#ffd23f', 8, 140);
        events |= EVENT_PICKUP;
        continue;
      }
    }
    if (c.x < 8 || c.x > VIEW.width - 8) c.vx = -c.vx;
    if (c.y < 8 || c.y > VIEW.height - 8) c.vy = -c.vy;
  }

  // --- power-ups ------------------------------------------------------------------
  for (let i = world.powerups.length - 1; i >= 0; i -= 1) {
    const p = world.powerups[i];
    p.life -= dt;
    p.y += p.vy * dt;
    if (p.life <= 0 || p.y > VIEW.height + 20) {
      world.powerups.splice(i, 1);
      continue;
    }
    if (playing && player.alive) {
      const dx = player.x - p.x;
      const dy = player.y - p.y;
      if (dx * dx + dy * dy < (PLAYER.radius + 22) * (PLAYER.radius + 22)) {
        world.powerups.splice(i, 1);
        if (p.kind === 'shield') {
          player.shield = true;
          world.floats.push({ x: p.x, y: p.y - 24, text: 'SHIELD UP', life: 1.2, color: '#6fd3ff' });
        } else if (p.kind === 'rapid') {
          player.rapidUntil = world.time + ARENA.powerupSeconds;
          world.floats.push({ x: p.x, y: p.y - 24, text: 'RAPID FIRE', life: 1.2, color: '#ffd23f' });
        } else {
          player.spreadUntil = world.time + ARENA.powerupSeconds;
          world.floats.push({ x: p.x, y: p.y - 24, text: 'SPREAD SHOT', life: 1.2, color: '#ff9f1c' });
        }
        burst(world, p.x, p.y, '#ffffff', 10, 160);
        events |= EVENT_POWERUP;
      }
    }
  }

  // --- particles and floating text --------------------------------------------------
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const p = world.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.98;
    p.vy *= 0.98;
    if (p.life <= 0) world.particles.splice(i, 1);
  }
  for (let i = world.floats.length - 1; i >= 0; i -= 1) {
    const f = world.floats[i];
    f.life -= dt;
    f.y -= 34 * dt;
    if (f.life <= 0) world.floats.splice(i, 1);
  }

  return events;
}

/** Seconds of rapid fire left, for the HUD timer bar. */
export function rapidLeft(world) {
  return Math.max(0, world.player.rapidUntil - world.time);
}

/** Seconds of spread shot left, for the HUD timer bar. */
export function spreadLeft(world) {
  return Math.max(0, world.player.spreadUntil - world.time);
}
