// Ball physics: friction, wall bounces, goal-mouth detection, dribbling, shooting
// and passing. The ball is owned by a player while dribbling; a shot or a pass
// releases it with velocity and a little height (z) so shots visibly rise.
import { BALL, GOAL, PITCH, PLAYER } from './config.js';
import { clamp, dist2 } from './random.js';

export function createBall() {
  return { x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: 'home' };
}

/** Move the ball one step. Returns 'home' | 'away' when a goal is scored, else null. */
export function stepBall(m, dt) {
  const b = m.ball;
  if (b.owner) {
    const o = b.owner;
    b.x = o.x + o.vx * 0.02; b.y = o.y + o.vy * 0.02;
    b.x = clamp(b.x, PITCH.x - 10, PITCH.x + PITCH.w + 10);
    b.y = clamp(b.y, PITCH.y - 10, PITCH.y + PITCH.h + 10);
    return null;
  }
  b.x += b.vx * dt; b.y += b.vy * dt;
  if ((b.noTrapT ?? 0) > 0) b.noTrapT -= dt;
  const fr = Math.exp(-BALL.friction * dt);
  b.vx *= fr; b.vy *= fr;
  if (b.z > 0 || b.vz > 0) {
    b.z += b.vz * dt; b.vz -= 520 * dt;
    if (b.z <= 0) { b.z = 0; b.vz = 0; }
  }
  const cy = PITCH.y + PITCH.h / 2;
  const inMouth = b.y > cy - GOAL.half && b.y < cy + GOAL.half;
  // Crossbar: a ball flying over the bar (z > 38 at the line) bounces back, no goal.
  if (inMouth && b.z > 38) {
    if (b.x < PITCH.x) { b.x = PITCH.x; b.vx = Math.abs(b.vx) * 0.4; b.vz = -120; }
    else if (b.x > PITCH.x + PITCH.w) { b.x = PITCH.x + PITCH.w; b.vx = -Math.abs(b.vx) * 0.4; b.vz = -120; }
  }
  // Goal: the ball fully past the line inside the mouth and under the bar.
  if (inMouth && b.z <= 38 && b.x <= PITCH.x - GOAL.depth + 4) return 'away';
  if (inMouth && b.z <= 38 && b.x >= PITCH.x + PITCH.w + GOAL.depth - 4) return 'home';
  // Walls: bounce everywhere except the goal mouth, where the ball travels in.
  if (b.x < PITCH.x && !inMouth) { b.x = PITCH.x; b.vx = Math.abs(b.vx) * 0.55; }
  if (b.x > PITCH.x + PITCH.w && !inMouth) { b.x = PITCH.x + PITCH.w; b.vx = -Math.abs(b.vx) * 0.55; }
  if (b.y < PITCH.y) { b.y = PITCH.y; b.vy = Math.abs(b.vy) * 0.55; }
  if (b.y > PITCH.y + PITCH.h) { b.y = PITCH.y + PITCH.h; b.vy = -Math.abs(b.vy) * 0.55; }
  return null;
}

/** A player close to a loose ball traps it. Returns the new owner or null.
 * The player who just released the ball cannot re-trap it for 0.45 s (so a shot
 * actually travels); everyone else — including a keeper who just passed — can. */
export function trapBall(m, p) {
  const b = m.ball;
  if (b.owner || b.z > 26) return null;
  if (b.noTrapPlayer === p && (b.noTrapT ?? 0) > 0) return null;
  if (dist2(p.x, p.y, b.x, b.y) < (PLAYER.radius + BALL.radius + 6) ** 2) {
    const speed = Math.hypot(b.vx, b.vy);
    if (p.role === 'gk' && speed > 320) m.saves += 1;
    b.owner = p; p.hasBall = true; b.vx = 0; b.vy = 0; b.z = 0; b.vz = 0;
    b.lastTouch = p.team;
    return p;
  }
  return null;
}

function releaseBall(m, p) {
  m.ball.owner = null; p.hasBall = false;
  m.ball.noTrapPlayer = p; m.ball.noTrapT = 0.45; // the ball must travel before its releaser re-traps it
}

/** Shoot toward the opponent goal. Power scales with the striker's Shot skill. */
export function tryShoot(m, p, powerMult, sound) {
  if (!p.hasBall || p.kickCd > 0) return false;
  const attackingRight = p.team === 'home';
  const gx = attackingRight ? PITCH.x + PITCH.w + GOAL.depth : PITCH.x - GOAL.depth;
  // Aim at the corner farthest from the keeper: a shot at the keeper's chest is saved.
  const gk = m.players.find((q) => q.team !== p.team && q.role === 'gk');
  const cy = PITCH.y + PITCH.h / 2;
  const dx0 = gx - p.x, dy0 = (PITCH.y + PITCH.h / 2) - p.y;
  const d0 = Math.hypot(dx0, dy0) || 1;
  const farSide = gk && gk.y > cy ? -1 : 1;
  const gy0 = cy + farSide * GOAL.half * (0.55 + m.rng() * 0.35) + (m.rng() - 0.5) * d0 * 0.22;
  // Rushed finishing: a marker breathing down the shooter's neck spoils the aim.
  const opps = m.players.filter((q) => q.team !== p.team);
  const marker = opps.reduce((a, q) => (dist2(q.x, q.y, p.x, p.y) < dist2(a.x, a.y, p.x, p.y) ? q : a), opps[0]);
  const markD = marker ? Math.hypot(marker.x - p.x, marker.y - p.y) : 999;
  const rushErr = markD < 70 ? (70 - markD) * 0.9 * (m.rng() - 0.5) * 2 : 0;
  const gy = gy0 + rushErr;
  const dx = gx - p.x, dy = gy - p.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = 620 * powerMult * (0.9 + m.rng() * 0.25);
  releaseBall(m, p);
  m.ball.x = p.x + (dx / d) * 26; m.ball.y = p.y + (dy / d) * 26;
  m.ball.vx = (dx / d) * speed; m.ball.vy = (dy / d) * speed;
  m.ball.vz = 60 + m.rng() * 70;
  m.ball.lastTouch = p.team;
  p.kickCd = PLAYER.kickCooldown;
  if (p.team === 'home') m.shotsHome += 1; else m.shotsAway += 1;
  if (sound) sound.kick();
  return true;
}

/** Pass to the best teammate: ahead of the ball, in the facing cone, weighted by
// the formation's risk (attacking = forward passes, defensive = safe sideways). */
export function tryPass(m, p, risk, sound) {
  if (!p.hasBall || p.kickCd > 0) return false;
  const mates = m.players.filter((q) => q.team === p.team && q !== p);
  const fwd = p.team === 'home' ? 1 : -1;
  let best = null, bestScore = -Infinity;
  for (const q of mates) {
    const dx = (q.x - p.x) * fwd, dy = q.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    const forwardness = dx / d;
    const score = forwardness * (0.4 + risk) - d / 900 + (q.role === 'fw' ? 0.15 : 0);
    if (score > bestScore) { bestScore = score; best = q; }
  }
  if (!best) return false;
  const dx = best.x - p.x, dy = best.y - p.y;
  const d = Math.hypot(dx, dy) || 1;
  const lead = 0.25;
  releaseBall(m, p);
  m.ball.x = p.x + (dx / d) * 26; m.ball.y = p.y + (dy / d) * 26;
  m.ball.vx = (dx / d) * 520 + best.vx * lead;
  m.ball.vy = (dy / d) * 520 + best.vy * lead;
  m.ball.lastTouch = p.team;
  p.kickCd = PLAYER.kickCooldown;
  if (sound) sound.kick();
  return true;
}
