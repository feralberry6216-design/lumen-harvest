// The screenshot scenes behind ?shot=start|play|wave|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot (fly
// toward the nearest shard, keep clear of mines, fire at the nearest mine or seeker in range),
// so the frame is what a short game really looks like and the same seed always gives the same
// frame. The end scene's pilot is deliberately sloppy, so it is caught out once the mines
// thicken, as a hurried player is.
import { PLAYER, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 20;
const WAVE_SECONDS = 42;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

/** Steer the drone: blend a pull toward the nearest shard with a push away from the nearest
 * mine or seeker (stronger the closer it is), and fire only at seekers — mines are fled, not
 * shot, so the field stays dangerous and the screenshots stay busy. */
function autopilot(state, careless) {
  const player = state.player;
  let shard = null;
  let shardD = Infinity;
  let threat = null;
  let threatD = Infinity;
  let seeker = null;
  let seekerD = Infinity;
  for (const item of state.items) {
    if (!item.active) continue;
    const dx = item.x - player.x;
    const dy = item.y - player.y;
    const d = Math.hypot(dx, dy);
    if (item.kind === 'shard' && d < shardD) { shard = item; shardD = d; }
    if ((item.kind === 'mine' || item.kind === 'seeker') && d < threatD) { threat = item; threatD = d; }
    if (item.kind === 'seeker' && d < seekerD) { seeker = item; seekerD = d; }
  }
  let sx = 0;
  let sy = 0;
  if (shard !== null) {
    sx += (shard.x - player.x) / shardD;
    sy += (shard.y - player.y) / shardD;
  }
  const fleeRange = careless ? 110 : 170;
  if (threat !== null && threatD < fleeRange) {
    const weight = ((fleeRange - threatD) / fleeRange) * (careless ? 1.4 : 2.4);
    sx += ((player.x - threat.x) / threatD) * weight;
    sy += ((player.y - threat.y) / threatD) * weight;
  }
  const sl = Math.hypot(sx, sy) || 1;
  const thrust = { x: sx / sl, y: sy / sl };
  const moveAngle = Math.atan2(thrust.y, thrust.x);
  const aim = seeker !== null && seekerD < PLAYER.boltRange
    ? Math.atan2(seeker.y - player.y, seeker.x - player.x)
    : moveAngle;
  const firing = seeker !== null && seekerD < PLAYER.boltRange && Math.abs(((aim - player.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.4;
  return { thrust, aim, firing };
}

/** Run the world forward for `seconds`, steering with the autopilot; stop early on game over. */
function playFor(world, seconds, careless) {
  for (let i = 0; i < seconds / STEP; i += 1) {
    const { thrust, aim, firing } = autopilot(world.state, careless);
    if (world.step(STEP, thrust, aim, firing) & EVENT_OVER) break;
  }
}

/**
 * Set `world` to the named scene (start, play, wave or end; any other name is start) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'wave' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { x: 0, y: 0 }, -Math.PI / 2, false);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'wave') {
    playFor(world, WAVE_SECONDS, false);
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'end') {
    playFor(world, END_LIMIT_SECONDS, true);
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  playFor(world, PLAY_SECONDS, false);
  return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
