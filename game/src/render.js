// Everything the eye sees: the scrapyard backdrop, the ships and drones, the particles,
// and the HUD — score at the top, ships in a corner, the wave number, the banners and
// the title / pause / game-over screens. This file never changes the world.
import { ARENA, PALETTE, PLAYER, VIEW } from './config.js';
import { rapidLeft, spreadLeft } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function makeStars(rng, count, width, height) {
  const stars = [];
  for (let i = 0; i < count; i += 1) {
    stars.push({
      x: rng.range(0, width),
      y: rng.range(0, height),
      r: rng.range(0.6, 2.2),
      twinkle: rng.range(0, Math.PI * 2),
      depth: rng.range(0.3, 1),
    });
  }
  return stars;
}

function makeNebulae(rng) {
  return [
    { x: rng.range(100, 500), y: rng.range(80, 300), r: rng.range(180, 300), color: PALETTE.nebulaA },
    { x: rng.range(700, 1200), y: rng.range(350, 650), r: rng.range(200, 320), color: PALETTE.nebulaB },
    { x: rng.range(500, 900), y: rng.range(50, 200), r: rng.range(120, 200), color: '#1c0b3d' },
  ];
}

// Drifting scrap: slow tumbling hull plates that make the yard feel like a place.
function makeScrap(rng, count) {
  const scrap = [];
  for (let i = 0; i < count; i += 1) {
    scrap.push({
      x: rng.range(0, VIEW.width),
      y: rng.range(0, VIEW.height),
      size: rng.range(8, 26),
      angle: rng.range(0, Math.PI * 2),
      spin: rng.range(-0.25, 0.25),
      vx: rng.range(-6, 6),
      vy: rng.range(-4, 4),
      sides: rng.int(4, 6),
    });
  }
  return scrap;
}

export function createRenderer(canvas, rng) {
  const ctx = canvas.getContext('2d');
  const stars = makeStars(rng, 150, VIEW.width, VIEW.height);
  const nebulae = makeNebulae(rng);
  const scrap = makeScrap(rng, 14);
  let dpr = 1;

  function fitCanvas() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(VIEW.width * dpr);
    canvas.height = Math.round(VIEW.height * dpr);
  }
  fitCanvas();
  window.addEventListener('resize', fitCanvas);

  function drawShip(x, y, angle, scale, color, accent, thrust) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    if (thrust > 0.1) {
      const flame = 10 + Math.random() * 8 * thrust;
      ctx.fillStyle = '#ff9f1c';
      ctx.beginPath();
      ctx.moveTo(-14, -5);
      ctx.lineTo(-14 - flame, 0);
      ctx.lineTo(-14, 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = color;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-12, -13);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, 13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(4, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawEnemy(e, time) {
    ctx.save();
    ctx.translate(e.x, e.y);
    const flash = e.flash > 0;
    const body = flash ? '#ffffff' : e.color;
    const dark = flash ? '#ffffff' : e.dark;
    ctx.fillStyle = body;
    ctx.strokeStyle = dark;
    ctx.lineWidth = 2;
    if (e.kind === 'drifter') {
      // A magenta tri-blade that spins as it hunts.
      ctx.rotate(e.angle + time * 1.4);
      ctx.beginPath();
      for (let i = 0; i < 3; i += 1) {
        const a = (i / 3) * Math.PI * 2;
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * e.radius, Math.sin(a) * e.radius);
        ctx.lineTo(Math.cos(a + 0.5) * e.radius * 0.45, Math.sin(a + 0.5) * e.radius * 0.45);
      }
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.35, 0, Math.PI * 2);
      ctx.fillStyle = dark;
      ctx.fill();
    } else if (e.kind === 'dasher') {
      ctx.rotate(Math.atan2(e.vy, e.vx));
      ctx.beginPath();
      ctx.moveTo(e.radius + 6, 0);
      ctx.lineTo(-e.radius, -e.radius * 0.75);
      ctx.lineTo(-e.radius * 0.4, 0);
      ctx.lineTo(-e.radius, e.radius * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (e.kind === 'splitter' || e.kind === 'mini') {
      ctx.rotate(e.angle);
      const r = e.radius;
      ctx.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'gunner') {
      // A red diamond with a gun barrel tracking the player.
      ctx.rotate(Math.PI / 4);
      const r = e.radius;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.rotate(-Math.PI / 4);
      ctx.fillStyle = dark;
      ctx.fillRect(-2, -r - 8, 4, 10);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd23f';
      ctx.fill();
    }
    // A second hit point shows as a cracked ring.
    if (e.maxHp > 1 && e.hp === 1) {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBackground(time) {
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    grad.addColorStop(0, PALETTE.backgroundTop);
    grad.addColorStop(1, PALETTE.backgroundBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    for (const n of nebulae) {
      const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
      g.addColorStop(0, n.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
    }
    ctx.strokeStyle = PALETTE.grid;
    ctx.lineWidth = 1;
    for (let x = 0; x <= VIEW.width; x += 80) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, VIEW.height);
      ctx.stroke();
    }
    for (let y = 0; y <= VIEW.height; y += 80) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(VIEW.width, y);
      ctx.stroke();
    }
    for (const s of stars) {
      const alpha = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.8 + s.twinkle));
      ctx.globalAlpha = alpha * s.depth;
      ctx.fillStyle = '#cfe6ff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(140, 170, 220, 0.25)';
    ctx.fillStyle = 'rgba(90, 110, 150, 0.25)';
    for (const s of scrap) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle + time * s.spin);
      ctx.beginPath();
      for (let i = 0; i < s.sides; i += 1) {
        const a = (i / s.sides) * Math.PI * 2;
        const px = Math.cos(a) * s.size;
        const py = Math.sin(a) * s.size;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawHud(state, best) {
    const pad = 22;
    ctx.textBaseline = 'alphabetic';
    // Top-left: ships left, drawn as little skiffs, plus a shield pip when held.
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '700 15px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('SHIPS', pad, 34);
    for (let i = 0; i < Math.max(0, state.lives); i += 1) {
      drawShip(pad + 74 + i * 34, 28, 0, 0.85, '#7fd4ff', '#eaf6ff', 0);
    }
    if (state.player.shield) {
      ctx.fillStyle = '#6fd3ff';
      ctx.font = '700 15px "Segoe UI", Arial, sans-serif';
      ctx.fillText('SHIELD', pad + 74 + Math.max(0, state.lives) * 34 + 8, 34);
    }
    // Top-centre: the score, big, with the combo multiplier under it.
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '800 34px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`SCORE ${String(state.score).padStart(7, '0')}`, VIEW.width / 2, 40);
    if (state.mult > 1) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = '800 17px "Segoe UI", Arial, sans-serif';
      ctx.fillText(`COMBO x${state.mult}  (${state.combo} CHAIN)`, VIEW.width / 2, 64);
    }
    // Top-right: the wave number and the best score.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '800 26px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`WAVE ${String(Math.max(1, state.wave)).padStart(2, '0')}`, VIEW.width - pad, 36);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '700 15px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`BEST ${String(Math.max(best, state.score)).padStart(7, '0')}`, VIEW.width - pad, 60);
    // Bottom-left: power-up timers, only while one runs.
    const rapid = rapidLeft(state);
    const spread = spreadLeft(state);
    let barY = VIEW.height - 52;
    ctx.textAlign = 'left';
    if (rapid > 0) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = '700 14px "Segoe UI", Arial, sans-serif';
      ctx.fillText('RAPID', pad, barY);
      ctx.fillStyle = 'rgba(255,210,63,0.25)';
      ctx.fillRect(pad + 62, barY - 11, 120, 9);
      ctx.fillStyle = PALETTE.gold;
      ctx.fillRect(pad + 62, barY - 11, 120 * (rapid / ARENA.powerupSeconds), 9);
      barY -= 24;
    }
    if (spread > 0) {
      ctx.fillStyle = '#ff9f1c';
      ctx.font = '700 14px "Segoe UI", Arial, sans-serif';
      ctx.fillText('SPREAD', pad, barY);
      ctx.fillStyle = 'rgba(255,159,28,0.25)';
      ctx.fillRect(pad + 62, barY - 11, 120, 9);
      ctx.fillStyle = '#ff9f1c';
      ctx.fillRect(pad + 62, barY - 11, 120 * (spread / ARENA.powerupSeconds), 9);
    }
  }

  function drawBanner(state) {
    if (state.bannerTimer <= 0 || !state.banner) return;
    const alpha = Math.min(1, state.bannerTimer * 2);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '800 44px "Segoe UI", Arial, sans-serif';
    ctx.shadowColor = 'rgba(255,210,63,0.55)';
    ctx.shadowBlur = 24;
    ctx.fillText(state.banner, VIEW.width / 2, 150);
    ctx.restore();
  }

  function panel(width, height) {
    const x = (VIEW.width - width) / 2;
    const y = (VIEW.height - height) / 2;
    ctx.fillStyle = 'rgba(5, 8, 24, 0.82)';
    ctx.strokeStyle = 'rgba(127, 212, 255, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 18);
    ctx.fill();
    ctx.stroke();
    return { x, y };
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(4, 6, 18, 0.45)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const p = panel(760, 430);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '800 64px "Segoe UI", Arial, sans-serif';
    ctx.shadowColor = 'rgba(255,210,63,0.5)';
    ctx.shadowBlur = 28;
    ctx.fillText('NOVA SALVAGE', VIEW.width / 2, p.y + 104);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '600 21px "Segoe UI", Arial, sans-serif';
    ctx.fillText('Blast the rogue drones. Grab their cores before they fade.', VIEW.width / 2, p.y + 148);
    ctx.fillText('Hot cores pay double — dive in fast, chain kills, stay alive.', VIEW.width / 2, p.y + 178);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '600 18px "Segoe UI", Arial, sans-serif';
    ctx.fillText('WASD / ARROWS — fly      MOUSE — aim      CLICK / SPACE — fire', VIEW.width / 2, p.y + 232);
    ctx.fillText('P — pause      M — mute      3 ships, waves get faster', VIEW.width / 2, p.y + 262);
    const blink = Math.sin(state.time * 4) > -0.2;
    if (blink) {
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 24px "Segoe UI", Arial, sans-serif';
      ctx.fillText('PRESS SPACE OR CLICK TO LAUNCH', VIEW.width / 2, p.y + 322);
    }
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '600 16px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`BEST  ${String(best).padStart(7, '0')}      An original arcade game by Samot72`, VIEW.width / 2, p.y + 372);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(4, 6, 18, 0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(420, 190);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '800 44px "Segoe UI", Arial, sans-serif';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 8);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '600 18px "Segoe UI", Arial, sans-serif';
    ctx.fillText('Press P or click to resume', VIEW.width / 2, VIEW.height / 2 + 32);
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(10, 2, 6, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const p = panel(680, 440);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5a4e';
    ctx.font = '800 58px "Segoe UI", Arial, sans-serif';
    ctx.shadowColor = 'rgba(255,59,48,0.5)';
    ctx.shadowBlur = 26;
    ctx.fillText('GAME OVER', VIEW.width / 2, p.y + 96);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '800 30px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`FINAL SCORE  ${String(state.score).padStart(7, '0')}`, VIEW.width / 2, p.y + 168);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '600 21px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`WAVE REACHED  ${Math.max(1, state.wave)}      DRONES DOWN  ${state.kills}      CORES  ${state.coresCollected}`, VIEW.width / 2, p.y + 212);
    const isBest = state.score > 0 && state.score >= best;
    ctx.fillStyle = isBest ? PALETTE.gold : PALETTE.hudDim;
    ctx.font = '800 22px "Segoe UI", Arial, sans-serif';
    ctx.fillText(isBest ? '★ NEW BEST SCORE ★' : `BEST  ${String(best).padStart(7, '0')}`, VIEW.width / 2, p.y + 256);
    const blink = Math.sin(state.time * 4) > -0.2;
    if (blink) {
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 23px "Segoe UI", Arial, sans-serif';
      ctx.fillText('PRESS R OR CLICK TO FLY AGAIN', VIEW.width / 2, p.y + 322);
    }
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '600 16px "Segoe UI", Arial, sans-serif';
    ctx.fillText('The yard keeps the cores you left behind. Come back for them.', VIEW.width / 2, p.y + 368);
  }

  function draw(state, screen, best) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const shakeX = state.shake > 0 ? (Math.random() * 2 - 1) * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() * 2 - 1) * state.shake : 0;
    ctx.save();
    ctx.translate(shakeX, shakeY);
    drawBackground(state.time);

    // Salvage cores: gold diamonds that pulse while hot, blink as they fade.
    for (const c of state.cores) {
      const hot = state.time - c.born < ARENA.hotCoreSeconds;
      const fade = c.life < 1.5 ? (Math.sin(state.time * 14) > 0 ? 1 : 0.25) : 1;
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(c.x, c.y);
      ctx.rotate(state.time * 3);
      const r = hot ? 11 : 8;
      ctx.fillStyle = hot ? '#ffe066' : '#ffd23f';
      ctx.shadowColor = '#ffd23f';
      ctx.shadowBlur = hot ? 16 : 8;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.7, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.7, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Power-ups: a ringed icon with a letter, so each reads at a glance.
    for (const p of state.powerups) {
      const colors = { shield: '#6fd3ff', rapid: '#ffd23f', spread: '#ff9f1c' };
      const letters = { shield: 'S', rapid: 'R', spread: 'W' };
      const bob = Math.sin(state.time * 3 + p.x) * 3;
      ctx.save();
      ctx.translate(p.x, p.y + bob);
      ctx.fillStyle = 'rgba(5, 8, 24, 0.8)';
      ctx.strokeStyle = colors[p.kind];
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = colors[p.kind];
      ctx.font = '800 16px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(letters[p.kind], 0, 1);
      ctx.restore();
      ctx.textBaseline = 'alphabetic';
    }

    // Enemy bullets: hot red orbs with a glow, so they never hide.
    for (const b of state.enemyBullets) {
      ctx.fillStyle = '#ff3b30';
      ctx.shadowColor = '#ff3b30';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // The player's own bullets: short bright streaks along their flight.
    ctx.strokeStyle = '#bfe9ff';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (const b of state.bullets) {
      ctx.beginPath();
      ctx.moveTo(b.x - b.vx * 0.02, b.y - b.vy * 0.02);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    for (const b of state.bullets) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const e of state.enemies) drawEnemy(e, state.time);

    // The ship: hidden while dead, blinking while invulnerable, ringed while shielded.
    const player = state.player;
    if (player.alive && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED || screen === SCREEN_TITLE)) {
      const blink = player.invulnerable > 0 && Math.sin(state.time * 18) > 0;
      if (!blink) {
        if (player.shield) {
          ctx.strokeStyle = 'rgba(111, 211, 255, 0.8)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(player.x, player.y, PLAYER.radius + 9, 0, Math.PI * 2);
          ctx.stroke();
        }
        drawShip(player.x, player.y, player.angle, 1, '#7fd4ff', '#eaf6ff', player.thrust);
      }
    }

    // Particles and floating score text.
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.font = '800 16px "Segoe UI", Arial, sans-serif';
    for (const f of state.floats) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, Math.max(112, Math.min(VIEW.height - 12, f.y)));
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // The HUD and the screens sit above the shake, always readable.
    drawHud(state, best);
    drawBanner(state);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best);
  }

  return { draw, fitCanvas };
}
