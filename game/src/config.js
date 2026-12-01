// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 16,
  thrust: 1500,
  drag: 2.4,
  maxSpeed: 420,
  fireCooldown: 0.22,
  boltSpeed: 720,
  boltRange: 340,
  invulnerable: 1.6,
};

export const LIVES = 3;

/** A wave is cleared by gathering this many shards; the quota grows with the wave. */
export const WAVE = {
  baseQuota: 8,
  quotaPerWave: 2,
  maxWave: 12,
  /** Seconds between shard spawns; shrinks as waves rise. */
  shardInterval: 1.15,
  shardIntervalScale: 0.94,
  minShardInterval: 0.45,
  /** How many mines a wave starts with, and how many more each wave adds. */
  minesBase: 4,
  minesPerWave: 1,
  minesMax: 14,
  mineSpeed: 26,
  mineSpeedPerWave: 3,
  /** Seekers (chasers) start appearing from this wave. */
  seekerWave: 3,
  seekersPerWave: 1,
  seekersMax: 5,
  seekerSpeed: 95,
  seekerSpeedPerWave: 8,
};

export const SHARD = {
  radius: 11,
  points: 10,
  /** A hot shard drifts beside a mine and pays triple: the risk is the reward. */
  hotPoints: 30,
  hotChance: 0.28,
  drift: 34,
};

export const MINE = {
  radius: 20,
  shootPoints: 25,
};

export const SEEKER = {
  radius: 13,
  shootPoints: 50,
};

/** Combo: each shard gathered within the window raises the multiplier, up to x8. */
export const COMBO = {
  window: 3.5,
  max: 8,
};

/** How many moving things can exist at once; pools are allocated once, at boot. */
export const POOL_SIZE = 96;

export const PALETTE = {
  backdrop: '#070a18',
  nebulaA: '#131a3a',
  nebulaB: '#2a1440',
  star: '#cdd7ff',
  grid: '#141b33',
  player: '#4df3ff',
  playerCore: '#eafcff',
  bolt: '#ffe45e',
  shard: '#7dffb0',
  shardCore: '#eafff2',
  hotShard: '#ff9a3d',
  hotCore: '#fff3e0',
  mine: '#ff4d6d',
  mineCore: '#3a0a18',
  seeker: '#c86bff',
  seekerEye: '#ffd7ff',
  text: '#eef1f5',
  muted: '#8b93a3',
  danger: '#ff5d73',
  gold: '#ffd166',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'lumen-harvest.best';
