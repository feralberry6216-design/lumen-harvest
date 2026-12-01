// The simulation: one drone, drifting lumen shards, void mines and (from wave 3) seekers.
// Everything moves in fixed 1/60 s steps; nothing here touches the screen or the network.
// A wave is cleared by gathering its quota of shards, which pays the combo multiplier on every
// shard: a hot shard, glowing orange beside a mine, pays triple. Touching a mine or a seeker
// costs a life and breaks the combo; shooting a mine pays a little and breaks it too, so the
// safe shot is never the rich one.
import { COMBO, FIELD, LIVES, MINE, PLAYER, POOL_SIZE, SEEKER, SHARD, WAVE } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_PICKUP = 4;
export const EVENT_POP = 8;
export const EVENT_WAVE = 16;
export const EVENT_SHOOT = 32;

const KIND_SHARD = 'shard';
const KIND_MINE = 'mine';
const KIND_SEEKER = 'seeker';
const KIND_BOLT = 'bolt';

function dist2(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

export function createWorld(random) {
  const state = {
    score: 0,
    lives: LIVES,
    wave: 1,
    combo: 1,
    comboTimer: 0,
    quota: WAVE.baseQuota,
    quotaGot: 0,
    shardsCollected: 0,
    hotCollected: 0,
    minesPopped: 0,
    seekersPopped: 0,
    bestCombo: 1,
    time: 0,
    shake: 0,
    banner: '',
    bannerTimer: 0,
    over: false,
    player: { x: FIELD.width / 2, y: FIELD.height / 2, vx: 0, vy: 0, angle: -Math.PI / 2, fireTimer: 0, invuln: 0 },
    items: [],
    particles: [],
    texts: [],
    shardTimer: 0,
  };

  function farFromPlayer(x, y, minDist) {
    return dist2({ x, y }, state.player) > minDist * minDist;
  }

  function randomPoint(minDist) {
    for (let tries = 0; tries < 24; tries += 1) {
      const x = random.range(40, FIELD.width - 40);
      const y = random.range(70, FIELD.height - 40);
      if (farFromPlayer(x, y, minDist)) return { x, y };
    }
    return { x: random.range(40, FIELD.width - 40), y: random.range(70, FIELD.height - 40) };
  }

  function addParticle(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      if (state.particles.length >= POOL_SIZE) return;
      const angle = random.range(0, Math.PI * 2);
      const v = random.range(speed * 0.3, speed);
      state.particles.push({ x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v, life: random.range(0.3, 0.7), max: 0.7, color, size: random.range(2, 4.5) });
    }
  }

  function addText(x, y, text, color) {
    if (state.texts.length > 24) state.texts.shift();
    state.texts.push({ x, y, text, color, life: 0.9 });
  }

  function spawnShard() {
    const hot = random.next() < SHARD.hotChance && state.items.some((it) => it.active && it.kind === KIND_MINE);
    let at = randomPoint(170);
    if (hot) {
      const mines = state.items.filter((it) => it.active && it.kind === KIND_MINE);
      const mine = mines[Math.floor(random.next() * mines.length)];
      const angle = random.range(0, Math.PI * 2);
      at = {
        x: Math.min(FIELD.width - 30, Math.max(30, mine.x + Math.cos(angle) * random.range(56, 92))),
        y: Math.min(FIELD.height - 30, Math.max(70, mine.y + Math.sin(angle) * random.range(56, 92))),
      };
    }
    const angle = random.range(0, Math.PI * 2);
    const speed = random.range(SHARD.drift * 0.5, SHARD.drift);
    state.items.push({
      kind: KIND_SHARD, active: true, hot,
      x: at.x, y: at.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      radius: SHARD.radius, pulse: random.range(0, Math.PI * 2),
    });
  }

  function spawnMine() {
    const at = randomPoint(220);
    const angle = random.range(0, Math.PI * 2);
    const speed = WAVE.mineSpeed + (state.wave - 1) * WAVE.mineSpeedPerWave;
    state.items.push({
      kind: KIND_MINE, active: true,
      x: at.x, y: at.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      radius: MINE.radius, pulse: random.range(0, Math.PI * 2),
    });
  }

  function spawnSeeker() {
    // Spawn at an edge, but never on top of the player: a seeker that appears under the drone
    // is a death the player could not have dodged.
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 12; tries += 1) {
      const edge = random.int(0, 3);
      x = edge === 0 ? 30 : edge === 1 ? FIELD.width - 30 : random.range(60, FIELD.width - 60);
      y = edge === 2 ? 80 : edge === 3 ? FIELD.height - 30 : random.range(90, FIELD.height - 60);
      if (farFromPlayer(x, y, 280)) break;
    }
    const speed = WAVE.seekerSpeed + (state.wave - WAVE.seekerWave) * WAVE.seekerSpeedPerWave;
    state.items.push({
      kind: KIND_SEEKER, active: true,
      x, y, vx: 0, vy: 0, radius: SEEKER.radius, pulse: 0, speed,
    });
  }

  function startWave(wave) {
    state.wave = wave;
    state.quota = WAVE.baseQuota + (wave - 1) * WAVE.quotaPerWave;
    state.quotaGot = 0;
    const minesWanted = Math.min(WAVE.minesBase + (wave - 1) * WAVE.minesPerWave, WAVE.minesMax);
    const minesNow = state.items.filter((it) => it.active && it.kind === KIND_MINE).length;
    for (let i = minesNow; i < minesWanted; i += 1) spawnMine();
    const seekersWanted = wave >= WAVE.seekerWave
      ? Math.min((wave - WAVE.seekerWave + 1) * WAVE.seekersPerWave, WAVE.seekersMax)
      : 0;
    const seekersNow = state.items.filter((it) => it.active && it.kind === KIND_SEEKER).length;
    for (let i = seekersNow; i < seekersWanted; i += 1) spawnSeeker();
    state.banner = wave === 1 ? 'WAVE 1 — HARVEST THE LIGHT' : `WAVE ${wave}`;
    state.bannerTimer = 2.2;
    state.shardTimer = 0;
  }

  function breakCombo() {
    state.combo = 1;
    state.comboTimer = 0;
  }

  function loseLife(events) {
    state.lives -= 1;
    state.shake = 0.5;
    breakCombo();
    const player = state.player;
    player.invuln = PLAYER.invulnerable;
    player.vx = 0;
    player.vy = 0;
    addParticle(player.x, player.y, '#ff5d73', 26, 260);
    if (state.lives <= 0) {
      state.over = true;
      return events | EVENT_HIT | EVENT_OVER;
    }
    return events | EVENT_HIT;
  }

  function fireBolt() {
    const player = state.player;
    player.fireTimer = PLAYER.fireCooldown;
    state.items.push({
      kind: KIND_BOLT, active: true,
      x: player.x + Math.cos(player.angle) * (PLAYER.radius + 8),
      y: player.y + Math.sin(player.angle) * (PLAYER.radius + 8),
      vx: Math.cos(player.angle) * PLAYER.boltSpeed,
      vy: Math.sin(player.angle) * PLAYER.boltSpeed,
      radius: 4, travelled: 0, pulse: 0,
    });
  }

  function reset() {
    state.score = 0;
    state.lives = LIVES;
    state.combo = 1;
    state.comboTimer = 0;
    state.shardsCollected = 0;
    state.hotCollected = 0;
    state.minesPopped = 0;
    state.seekersPopped = 0;
    state.bestCombo = 1;
    state.time = 0;
    state.shake = 0;
    state.banner = '';
    state.bannerTimer = 0;
    state.over = false;
    state.items.length = 0;
    state.particles.length = 0;
    state.texts.length = 0;
    state.player.x = FIELD.width / 2;
    state.player.y = FIELD.height / 2;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.angle = -Math.PI / 2;
    state.player.fireTimer = 0;
    state.player.invuln = 0;
    startWave(1);
    for (let i = 0; i < 7; i += 1) spawnShard();
  }

  /**
   * Advance the world one fixed step. `thrust` is a unit vector, `aimAngle` the mouse direction,
   * `firing` whether the bolt button is held. Returns an event bitmask for sound and screens.
   */
  function step(dt, thrust, aimAngle, firing) {
    let events = 0;
    if (state.over) return events;
    state.time += dt;
    const player = state.player;

    // --- the drone: thrust with inertia, drag, and a soft wall bounce ---
    player.vx += thrust.x * PLAYER.thrust * dt;
    player.vy += thrust.y * PLAYER.thrust * dt;
    const drag = Math.max(0, 1 - PLAYER.drag * dt);
    player.vx *= drag;
    player.vy *= drag;
    const speed = Math.hypot(player.vx, player.vy);
    if (speed > PLAYER.maxSpeed) {
      player.vx = (player.vx / speed) * PLAYER.maxSpeed;
      player.vy = (player.vy / speed) * PLAYER.maxSpeed;
    }
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    if (player.x < PLAYER.radius) { player.x = PLAYER.radius; player.vx = Math.abs(player.vx) * 0.5; }
    if (player.x > FIELD.width - PLAYER.radius) { player.x = FIELD.width - PLAYER.radius; player.vx = -Math.abs(player.vx) * 0.5; }
    if (player.y < 56 + PLAYER.radius) { player.y = 56 + PLAYER.radius; player.vy = Math.abs(player.vy) * 0.5; }
    if (player.y > FIELD.height - PLAYER.radius) { player.y = FIELD.height - PLAYER.radius; player.vy = -Math.abs(player.vy) * 0.5; }
    player.angle = aimAngle;
    player.fireTimer -= dt;
    if (player.invuln > 0) player.invuln -= dt;
    if (firing && player.fireTimer <= 0) {
      fireBolt();
      events |= EVENT_SHOOT;
    }

    // --- combo clock: let it lapse and the streak is gone ---
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 1;
    }
    if (state.bannerTimer > 0) state.bannerTimer -= dt;
    if (state.shake > 0) state.shake -= dt;

    // --- shard spawns keep the field stocked ---
    state.shardTimer -= dt;
    const shardsNow = state.items.filter((it) => it.active && it.kind === KIND_SHARD).length;
    if (state.shardTimer <= 0 && shardsNow < 12) {
      spawnShard();
      const interval = Math.max(
        WAVE.shardInterval * Math.pow(WAVE.shardIntervalScale, state.wave - 1),
        WAVE.minShardInterval,
      );
      state.shardTimer = interval;
    }

    // --- move everything; shards and mines bounce, seekers chase, bolts fly straight ---
    for (const item of state.items) {
      if (!item.active) continue;
      item.pulse += dt * 3;
      if (item.kind === KIND_SHARD || item.kind === KIND_MINE) {
        item.x += item.vx * dt;
        item.y += item.vy * dt;
        if (item.x < item.radius || item.x > FIELD.width - item.radius) item.vx = -item.vx;
        if (item.y < 56 + item.radius || item.y > FIELD.height - item.radius) item.vy = -item.vy;
        item.x = Math.min(FIELD.width - item.radius, Math.max(item.radius, item.x));
        item.y = Math.min(FIELD.height - item.radius, Math.max(56 + item.radius, item.y));
      } else if (item.kind === KIND_SEEKER) {
        const dx = player.x - item.x;
        const dy = player.y - item.y;
        const d = Math.hypot(dx, dy) || 1;
        item.vx += (dx / d) * item.speed * 2.4 * dt;
        item.vy += (dy / d) * item.speed * 2.4 * dt;
        const sp = Math.hypot(item.vx, item.vy);
        if (sp > item.speed) {
          item.vx = (item.vx / sp) * item.speed;
          item.vy = (item.vy / sp) * item.speed;
        }
        item.x += item.vx * dt;
        item.y += item.vy * dt;
      } else if (item.kind === KIND_BOLT) {
        item.x += item.vx * dt;
        item.y += item.vy * dt;
        item.travelled += PLAYER.boltSpeed * dt;
        if (item.travelled > PLAYER.boltRange || item.x < 0 || item.x > FIELD.width || item.y < 56 || item.y > FIELD.height) {
          item.active = false;
        }
      }
    }

    // --- bolts against mines and seekers ---
    for (const bolt of state.items) {
      if (!bolt.active || bolt.kind !== KIND_BOLT) continue;
      for (const target of state.items) {
        if (!target.active || (target.kind !== KIND_MINE && target.kind !== KIND_SEEKER)) continue;
        const rr = bolt.radius + target.radius;
        if (dist2(bolt, target) < rr * rr) {
          bolt.active = false;
          target.active = false;
          if (target.kind === KIND_MINE) {
            state.minesPopped += 1;
            state.score += MINE.shootPoints;
            addText(target.x, target.y, `+${MINE.shootPoints}`, '#ff8fa3');
            addParticle(target.x, target.y, '#ff4d6d', 18, 220);
          } else {
            state.seekersPopped += 1;
            state.score += SEEKER.shootPoints;
            addText(target.x, target.y, `+${SEEKER.shootPoints}`, '#d9a7ff');
            addParticle(target.x, target.y, '#c86bff', 18, 220);
          }
          breakCombo();
          events |= EVENT_POP;
          break;
        }
      }
    }

    // --- the drone against shards, mines and seekers ---
    if (player.invuln <= 0) {
      for (const item of state.items) {
        if (!item.active) continue;
        const rr = PLAYER.radius * 0.8 + item.radius;
        if (dist2(player, item) >= rr * rr) continue;
        if (item.kind === KIND_SHARD) {
          item.active = false;
          const base = item.hot ? SHARD.hotPoints : SHARD.points;
          const gained = base * state.combo;
          state.score += gained;
          state.shardsCollected += 1;
          if (item.hot) state.hotCollected += 1;
          state.quotaGot += 1;
          addText(item.x, item.y, `+${gained}`, item.hot ? '#ff9a3d' : '#7dffb0');
          addParticle(item.x, item.y, item.hot ? '#ff9a3d' : '#7dffb0', item.hot ? 14 : 9, 160);
          state.combo = Math.min(state.combo + 1, COMBO.max);
          state.bestCombo = Math.max(state.bestCombo, state.combo);
          state.comboTimer = COMBO.window;
          events |= EVENT_PICKUP;
          if (state.quotaGot >= state.quota) {
            const next = Math.min(state.wave + 1, WAVE.maxWave + 1);
            if (next > WAVE.maxWave) {
              state.banner = 'THE BELT IS YOURS — KEEP HARVESTING';
              state.bannerTimer = 2.5;
              state.quotaGot = 0;
              state.quota = WAVE.baseQuota + (WAVE.maxWave - 1) * WAVE.quotaPerWave;
            } else {
              startWave(next);
            }
            events |= EVENT_WAVE;
          }
        } else if (item.kind === KIND_MINE || item.kind === KIND_SEEKER) {
          item.active = false;
          addParticle(item.x, item.y, '#ff4d6d', 22, 240);
          events = loseLife(events);
          break;
        }
      }
    }

    // --- particles and floating text fade out ---
    for (const p of state.particles) {
      if (p.life <= 0) continue;
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.98;
      p.vy *= 0.98;
    }
    for (const t of state.texts) {
      if (t.life <= 0) continue;
      t.life -= dt;
      t.y -= 34 * dt;
    }
    state.items = state.items.filter((it) => it.active);
    state.particles = state.particles.filter((p) => p.life > 0);
    state.texts = state.texts.filter((t) => t.life > 0);
    return events;
  }

  reset();
  return { state, step, reset, startWave };
}
