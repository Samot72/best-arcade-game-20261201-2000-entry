// The screenshot scenes behind ?shot=title|play|wave|over. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot
// (flee the nearest drone, chase the nearest core, shoot the nearest drone), so the
// frame is what a short game really looks like and the same seed always gives the same
// frame. The over scene's pilot never fires and never dodges, so it is caught out.
import { STEP, VIEW } from './config.js';
import { EVENT_OVER, resetWorld, startWave, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 6;
const PLAY_SECONDS = 26;
const WAVE_SECONDS = 58;
const OVER_LIMIT_SECONDS = 600;

/** Where the autopilot wants to fly: away from the nearest drone, toward the nearest core. */
function autopilotMove(world) {
  const player = world.player;
  let threat = null;
  let threatDist = Infinity;
  for (const e of world.enemies) {
    const d = Math.hypot(e.x - player.x, e.y - player.y);
    if (d < threatDist) {
      threatDist = d;
      threat = e;
    }
  }
  let mx = 0;
  let my = 0;
  if (threat && threatDist < 260) {
    mx += (player.x - threat.x) / threatDist;
    my += (player.y - threat.y) / threatDist;
  }
  let core = null;
  let coreDist = Infinity;
  for (const c of world.cores) {
    const d = Math.hypot(c.x - player.x, c.y - player.y);
    if (d < coreDist) {
      coreDist = d;
      core = c;
    }
  }
  if (core && coreDist < 320) {
    mx += ((core.x - player.x) / coreDist) * 0.7;
    my += ((core.y - player.y) / coreDist) * 0.7;
  }
  // Never hug a wall: drift back toward the middle when close to an edge.
  if (player.x < 120) mx += 0.6;
  if (player.x > VIEW.width - 120) mx -= 0.6;
  if (player.y < 120) my += 0.6;
  if (player.y > VIEW.height - 120) my -= 0.6;
  const len = Math.hypot(mx, my);
  if (len < 0.05) return { x: 0, y: 0 };
  return { x: mx / len, y: my / len };
}

/** The nearest drone's position, for the autopilot's aim. */
function autopilotAim(world) {
  const player = world.player;
  let target = null;
  let best = Infinity;
  for (const e of world.enemies) {
    const d = Math.hypot(e.x - player.x, e.y - player.y);
    if (d < best) {
      best = d;
      target = e;
    }
  }
  if (!target) return { x: player.x + 100, y: player.y };
  // Lead the target a little, so the shots land on a moving drone.
  return {
    x: target.x + (target.vx || 0) * 0.12,
    y: target.y + (target.vy || 0) * 0.12,
  };
}

/** Advance the clock to the next moment the blinking prompt line is lit. */
function snapBlinkOn(world) {
  while (Math.sin(world.time * 4) <= 0.3) world.time += 0.05;
}

/**
 * Set `world` to the named scene (title, play, wave or over; any other name is title)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  resetWorld(world);
  if (name !== 'play' && name !== 'wave' && name !== 'over') {
    // Title: the yard alive behind the panel — drones prowl in attract mode.
    startWave(world, 1);
    for (let i = 0; i < TITLE_SECONDS / STEP; i += 1) {
      stepWorld(world, STEP, null);
    }
    snapBlinkOn(world);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'over') {
    // A careless pilot: it stands still, never fires, and the drones close in.
    startWave(world, 1);
    for (let i = 0; i < OVER_LIMIT_SECONDS / STEP; i += 1) {
      const events = stepWorld(world, STEP, { move: { x: 0, y: 0 }, aim: { x: world.player.x + 100, y: world.player.y }, firing: false });
      if (events & EVENT_OVER) break;
    }
    snapBlinkOn(world);
    return { screen: SCREEN_OVER, best: world.score };
  }
  const seconds = name === 'wave' ? WAVE_SECONDS : PLAY_SECONDS;
  startWave(world, 1);
  let elapsed = 0;
  let over = false;
  // Play at least `seconds`. For the wave scene, keep going until the frame is busy:
  // wave 5 or later, six seconds into the wave so its drones have flown in, with
  // drones still on screen — so the shot never catches a wave gap.
  const maxSeconds = name === 'wave' ? 150 : PLAY_SECONDS;
  const waveBusy = () => world.wave >= 5 && world.time - world.waveStartedAt >= 6 && world.enemies.length >= 5
    && world.enemies.every((e) => e.y > 90)
    && world.particles.every((p) => p.y > 110)
    && world.floats.every((f) => f.y > 110);
  while (elapsed < seconds || (name === 'wave' && !over && !waveBusy() && elapsed < maxSeconds)) {
    const control = {
      move: autopilotMove(world),
      aim: autopilotAim(world),
      firing: true,
    };
    const events = stepWorld(world, STEP, control);
    elapsed += STEP;
    if (events & EVENT_OVER) {
      over = true;
      break;
    }
  }
  // Light the "press to play again" line, so it is never caught in its blink-off phase.
  snapBlinkOn(world);
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.score };
}
