// The enemy roster: each type is one shape, one movement rule and one price, so the
// player reads the nearest threat at a glance. Update functions only move and act;
// the world owns spawning, damage and scoring.
import { ENEMY, VIEW } from './config.js';

export const KIND_DRIFTER = 'drifter';
export const KIND_DASHER = 'dasher';
export const KIND_SPLITTER = 'splitter';
export const KIND_MINI = 'mini';
export const KIND_GUNNER = 'gunner';

/** Speed scale for a wave: drones get quicker as waves rise, capped so wave 20 stays fair. */
export function waveSpeedScale(wave, waves) {
  return Math.min(waves.maxSpeedScale, 1 + (wave - 1) * waves.speedPerWave);
}

/** Create one enemy of `kind` at the arena edge, already steering in. */
export function createEnemy(kind, wave, rng, waves) {
  const def = ENEMY[kind];
  const scale = waveSpeedScale(wave, waves);
  // Spawn just outside a random edge, so drones visibly fly in.
  const edge = rng.int(0, 3);
  let x;
  let y;
  if (edge === 0) { x = rng.range(0, VIEW.width); y = -30; }
  else if (edge === 1) { x = VIEW.width + 30; y = rng.range(0, VIEW.height); }
  else if (edge === 2) { x = rng.range(0, VIEW.width); y = VIEW.height + 30; }
  else { x = -30; y = rng.range(0, VIEW.height); }
  return {
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    radius: def.radius,
    hp: def.hp,
    maxHp: def.hp,
    speed: def.speed * scale,
    score: def.score,
    color: def.color,
    dark: def.dark,
    angle: rng.range(0, Math.PI * 2),
    spin: rng.range(-1.6, 1.6),
    // Dasher lunge clock; gunner shot clock.
    timer: rng.range(0.5, ENEMY[kind].lungeEverySeconds ?? ENEMY[kind].shotEverySeconds ?? 1),
    state: 'chase',
    stateTimer: 0,
    flash: 0,
    born: 0,
  };
}

/** A mini left behind when a splitter breaks apart. */
export function createMini(x, y, wave, rng, waves) {
  const mini = createEnemy(KIND_MINI, wave, rng, waves);
  mini.x = x + rng.range(-14, 14);
  mini.y = y + rng.range(-14, 14);
  mini.angle = rng.range(0, Math.PI * 2);
  return mini;
}

/**
 * Move one enemy for `dt` seconds. `player` is the ship's position; `world` is the
 * live state, used only to queue enemy bullets and to read the clock.
 */
export function updateEnemy(enemy, dt, player, world) {
  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = dx / dist;
  const ny = dy / dist;
  enemy.flash = Math.max(0, enemy.flash - dt * 6);
  enemy.born += dt;

  if (enemy.kind === KIND_DRIFTER || enemy.kind === KIND_MINI) {
    // A steady chase with a little weave, so a straight line never saves you.
    const weave = Math.sin(world.time * 2.4 + enemy.angle * 3) * 0.35;
    const px = -ny * weave;
    const py = nx * weave;
    enemy.vx = (nx + px) * enemy.speed;
    enemy.vy = (ny + py) * enemy.speed;
  } else if (enemy.kind === KIND_DASHER) {
    enemy.timer -= dt;
    if (enemy.state === 'chase') {
      enemy.vx = nx * enemy.speed;
      enemy.vy = ny * enemy.speed;
      if (enemy.timer <= 0 && dist < 420) {
        enemy.state = 'lunge';
        enemy.stateTimer = 0.45;
        enemy.vx = nx * ENEMY.dasher.lungeSpeed;
        enemy.vy = ny * ENEMY.dasher.lungeSpeed;
      }
    } else {
      // Lunge: a fast straight dart, then a slow recover.
      enemy.stateTimer -= dt;
      if (enemy.stateTimer <= 0) {
        enemy.state = 'chase';
        enemy.timer = ENEMY.dasher.lungeEverySeconds;
        enemy.vx = nx * enemy.speed * 0.4;
        enemy.vy = ny * enemy.speed * 0.4;
      }
    }
  } else if (enemy.kind === KIND_SPLITTER) {
    // Slow and heavy; it turns to face the player as it closes in.
    enemy.vx = nx * enemy.speed;
    enemy.vy = ny * enemy.speed;
    enemy.angle += enemy.spin * dt;
  } else if (enemy.kind === KIND_GUNNER) {
    // Holds a firing range: closes in when far, backs off when crowded, shoots on a clock.
    const want = 300;
    const toward = dist > want + 40 ? 1 : dist < want - 40 ? -0.8 : 0;
    const strafe = Math.sin(world.time * 1.3 + enemy.angle) * 0.6;
    enemy.vx = (nx * toward + -ny * strafe) * enemy.speed;
    enemy.vy = (ny * toward + nx * strafe) * enemy.speed;
    enemy.timer -= dt;
    if (enemy.timer <= 0 && dist < 560 && enemy.born > 0.8) {
      enemy.timer = ENEMY.gunner.shotEverySeconds;
      world.enemyBullets.push({
        x: enemy.x,
        y: enemy.y,
        vx: nx * ENEMY.gunner.bulletSpeed,
        vy: ny * ENEMY.gunner.bulletSpeed,
        radius: 6,
        life: 4,
      });
    }
  }

  enemy.x += enemy.vx * dt;
  enemy.y += enemy.vy * dt;
  // Drones never leave the arena; they slide along its walls instead.
  const m = enemy.radius;
  if (enemy.x < m) { enemy.x = m; enemy.vx = Math.abs(enemy.vx); }
  if (enemy.x > VIEW.width - m) { enemy.x = VIEW.width - m; enemy.vx = -Math.abs(enemy.vx); }
  if (enemy.y < m) { enemy.y = m; enemy.vy = Math.abs(enemy.vy); }
  if (enemy.y > VIEW.height - m) { enemy.y = VIEW.height - m; enemy.vy = -Math.abs(enemy.vy); }
}
