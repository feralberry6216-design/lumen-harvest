// Everything the eye sees: a pre-rendered starfield and nebula, the drone, shards, mines and
// seekers drawn as bold vector shapes, the HUD (score on top, lives top-left, wave top-right),
// and the title, pause and game-over screens. The logical field is 1280x720; the canvas scales
// it to the window, letterboxed, so the screenshots match what a player sees.
import { FIELD, PALETTE, FONT, PLAYER, SHARD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  // The backdrop is painted once, at boot, onto an offscreen canvas: two nebula blobs, a faint
  // grid and 140 stars. The game then draws it as one image a frame.
  const backdrop = document.createElement('canvas');
  backdrop.width = FIELD.width;
  backdrop.height = FIELD.height;
  {
    const b = backdrop.getContext('2d');
    b.fillStyle = PALETTE.backdrop;
    b.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const [x, y, r, color] of [
      [300, 220, 260, PALETTE.nebulaA],
      [1020, 520, 300, PALETTE.nebulaB],
      [880, 140, 180, PALETTE.nebulaA],
    ]) {
      const g = b.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(7,10,24,0)');
      b.fillStyle = g;
      b.fillRect(x - r, y - r, r * 2, r * 2);
    }
    b.strokeStyle = PALETTE.grid;
    b.lineWidth = 1;
    b.globalAlpha = 0.5;
    for (let x = 0; x <= FIELD.width; x += 80) {
      b.beginPath(); b.moveTo(x, 56); b.lineTo(x, FIELD.height); b.stroke();
    }
    for (let y = 56; y <= FIELD.height; y += 80) {
      b.beginPath(); b.moveTo(0, y); b.lineTo(FIELD.width, y); b.stroke();
    }
    b.globalAlpha = 1;
    let seed = 1234567;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 140; i += 1) {
      const x = rand() * FIELD.width;
      const y = 56 + rand() * (FIELD.height - 56);
      const r = rand() * 1.6 + 0.4;
      b.fillStyle = rand() < 0.12 ? '#ffd166' : PALETTE.star;
      b.globalAlpha = 0.35 + rand() * 0.65;
      b.beginPath();
      b.arc(x, y, r, 0, Math.PI * 2);
      b.fill();
    }
    b.globalAlpha = 1;
  }

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    scale = Math.min(w / FIELD.width, h / FIELD.height);
    offsetX = (w - FIELD.width * scale) / 2;
    offsetY = (h - FIELD.height * scale) / 2;
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offsetX, dpr * offsetY);
  }

  window.addEventListener('resize', resize);
  resize();

  /** Convert a canvas-pixel aim point into logical field coordinates. */
  function toField(px, py) {
    return { x: (px - offsetX) / scale, y: (py - offsetY) / scale };
  }

  function drawDrone(x, y, angle, color, core, radius, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(radius + 6, 0);
    ctx.lineTo(-radius * 0.7, radius * 0.75);
    ctx.lineTo(-radius * 0.35, 0);
    ctx.lineTo(-radius * 0.7, -radius * 0.75);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(2, 0, radius * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawShard(item) {
    const pulse = 1 + Math.sin(item.pulse) * 0.12;
    const r = SHARD.radius * pulse;
    const color = item.hot ? PALETTE.hotShard : PALETTE.shard;
    const core = item.hot ? PALETTE.hotCore : PALETTE.shardCore;
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.rotate(item.pulse * 0.4);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.7, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.7, 0);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawMine(item) {
    const pulse = 1 + Math.sin(item.pulse * 1.6) * 0.1;
    const r = item.radius * pulse;
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.fillStyle = PALETTE.mineCore;
    ctx.strokeStyle = PALETTE.mine;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = PALETTE.mine;
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + item.pulse * 0.15;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9);
      ctx.lineTo(Math.cos(a) * (r + 7), Math.sin(a) * (r + 7));
      ctx.stroke();
    }
    ctx.fillStyle = Math.sin(item.pulse * 2) > 0 ? '#ff8fa3' : PALETTE.mine;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSeeker(item) {
    ctx.save();
    ctx.translate(item.x, item.y);
    const angle = Math.atan2(item.vy, item.vx);
    ctx.rotate(angle);
    ctx.fillStyle = PALETTE.seeker;
    ctx.beginPath();
    ctx.moveTo(item.radius + 5, 0);
    ctx.lineTo(-item.radius, item.radius * 0.8);
    ctx.lineTo(-item.radius * 0.5, 0);
    ctx.lineTo(-item.radius, -item.radius * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.seekerEye;
    ctx.beginPath();
    ctx.arc(2, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawHud(state, best) {
    // Top bar.
    ctx.fillStyle = 'rgba(7,10,24,0.72)';
    ctx.fillRect(0, 0, FIELD.width, 56);
    ctx.fillStyle = PALETTE.grid;
    ctx.fillRect(0, 55, FIELD.width, 1);

    // Lives, top-left, as little drones.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('LIVES', 20, 20);
    for (let i = 0; i < state.lives; i += 1) {
      drawDrone(48 + i * 34, 40, -Math.PI / 2, PALETTE.player, PALETTE.playerCore, 9, 1);
    }
    if (state.lives === 0) {
      ctx.fillStyle = PALETTE.danger;
      ctx.fillText('—', 48, 40);
    }

    // Score, top-centre, big.
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 26px ${FONT}`;
    ctx.fillText(String(state.score).padStart(6, '0'), FIELD.width / 2, 22);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 11px ${FONT}`;
    ctx.fillText(`BEST ${best}`, FIELD.width / 2, 44);

    // Combo bar under the score.
    if (state.combo > 1 && state.comboTimer > 0) {
      const w = 120;
      const frac = state.comboTimer / 3.5;
      ctx.fillStyle = 'rgba(255,209,102,0.25)';
      roundRect(ctx, FIELD.width / 2 - w / 2, 50, w, 4, 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.gold;
      roundRect(ctx, FIELD.width / 2 - w / 2, 50, w * frac, 4, 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `700 13px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(`COMBO x${state.combo}`, FIELD.width / 2 + w / 2 + 8, 52);
    }

    // Wave, top-right, with the wave quota.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 20px ${FONT}`;
    ctx.fillText(`WAVE ${state.wave}`, FIELD.width - 20, 22);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText(`SHARDS ${state.quotaGot}/${state.quota}`, FIELD.width - 20, 42);
  }

  function drawPanel(title, lines, hint) {
    ctx.fillStyle = 'rgba(7,10,24,0.66)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 64px ${FONT}`;
    ctx.fillText(title, FIELD.width / 2, 218);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `400 20px ${FONT}`;
    lines.forEach((line, i) => {
      ctx.fillText(line, FIELD.width / 2, 288 + i * 34);
    });
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText(hint, FIELD.width / 2, 288 + lines.length * 34 + 28);
  }

  function draw(state, screen, best) {
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    ctx.save();
    if (state.shake > 0) {
      ctx.translate((Math.random() - 0.5) * state.shake * 18, (Math.random() - 0.5) * state.shake * 18);
    }
    ctx.drawImage(backdrop, 0, 0);

    for (const item of state.items) {
      if (item.kind === 'shard') drawShard(item);
      else if (item.kind === 'mine') drawMine(item);
      else if (item.kind === 'seeker') drawSeeker(item);
      else if (item.kind === 'bolt') {
        ctx.fillStyle = PALETTE.bolt;
        ctx.beginPath();
        ctx.arc(item.x, item.y, item.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fffbe0';
        ctx.beginPath();
        ctx.arc(item.x, item.y, item.radius * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // The drone, blinking while invulnerable; a faint aim line shows where bolts will go.
    const player = state.player;
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED || screen === SCREEN_TITLE) {
      if (player.invuln <= 0 || Math.floor(state.time * 12) % 2 === 0) {
        ctx.strokeStyle = 'rgba(77,243,255,0.25)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 10]);
        ctx.beginPath();
        ctx.moveTo(player.x, player.y);
        ctx.lineTo(player.x + Math.cos(player.angle) * 52, player.y + Math.sin(player.angle) * 52);
        ctx.stroke();
        ctx.setLineDash([]);
        drawDrone(player.x, player.y, player.angle, PALETTE.player, PALETTE.playerCore, PLAYER.radius, 1);
      }
    }

    for (const t of state.texts) {
      ctx.globalAlpha = Math.max(0, t.life / 0.9);
      ctx.fillStyle = t.color;
      ctx.font = `700 18px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;

    drawHud(state, best);

    if (state.bannerTimer > 0 && state.banner) {
      ctx.globalAlpha = Math.min(1, state.bannerTimer);
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `800 34px ${FONT}`;
      ctx.fillText(state.banner, FIELD.width / 2, 120);
      ctx.globalAlpha = 1;
    }

    if (screen === SCREEN_TITLE) {
      drawPanel('LUMEN HARVEST', [
        'Pilot the salvage drone Mote through the Shatter Belt.',
        'Gather lumen shards — the orange ones beside the mines pay triple.',
        'WASD / arrows to fly · mouse to aim · click or Space to fire.',
        'Mines and seekers cost a life. Chain shards fast to raise your combo.',
        `Clear ${state.quota} shards to open the next wave.`,
        `Best score: ${best}`,
      ], 'Press Enter, Space or click to launch');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The belt waits for no one — except now.'], 'Press P or Enter to keep flying');
    } else if (screen === SCREEN_OVER) {
      drawPanel('GAME OVER', [
        `FINAL SCORE  ${state.score}`,
        `Wave reached: ${state.wave}   ·   Shards gathered: ${state.shardsCollected}`,
        `Hot shards: ${state.hotCollected}   ·   Best combo: x${state.bestCombo}`,
        `Mines popped: ${state.minesPopped}   ·   Seekers down: ${state.seekersPopped}`,
        `Best score: ${Math.max(best, state.score)}`,
      ], 'Press R or Enter to fly again');
    }
    ctx.restore();
  }

  return { draw, resize, toField };
}
