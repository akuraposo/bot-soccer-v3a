// Team AI: formation positioning, pressing, support runs and goalkeeping.
// The chosen formation really changes behaviour: its press scales how far
// teammates chase, pushUp shifts their line with the ball, and risk steers passes.
// The controlled player is #9 (home striker); everyone else is driven here.
import { BALL, GOAL, PITCH, PLAYER } from './config.js';
import { clamp, dist2 } from './random.js';
import { tryShoot, tryPass, trapBall } from './match-physics.js';

function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x, dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) { p.vx *= 0.8; p.vy *= 0.8; return; }
  const s = Math.min(speed, d / dt);
  p.vx = (dx / d) * s; p.vy = (dy / d) * s;
  p.x += p.vx * dt; p.y += p.vy * dt;
}

function clampToPitch(p) {
  p.x = clamp(p.x, PITCH.x + 8, PITCH.x + PITCH.w - 8);
  p.y = clamp(p.y, PITCH.y + 8, PITCH.y + PITCH.h - 8);
}

function nearestCarrierChaser(m, p) {
  const mates = m.players.filter((q) => q.team === p.team && q.role !== 'gk' && !(q.team === 'home' && q.num === 9));
  if (!mates.length || !m.ball.owner) return null;
  return mates.reduce((a, q) => (dist2(q.x, q.y, m.ball.owner.x, m.ball.owner.y) < dist2(a.x, a.y, m.ball.owner.x, m.ball.owner.y) ? q : a), mates[0]);
}

function opponentGoalX(team) {
  return team === 'home' ? PITCH.x + PITCH.w : PITCH.x;
}

/** One AI step for a single non-controlled player. */
function stepAiPlayer(m, p, dt) {
  const b = m.ball;
  const str = m.round.strength;
  const speed = PLAYER.baseSpeed * (p.team === 'away' ? str : 1) * p.speedJitter;
  const f = m.formation;
  const fwd = p.team === 'home' ? 1 : -1;
  const ballFx = (b.x - PITCH.x) / PITCH.w; // 0 left .. 1 right

  if (p.role === 'gk') {
    // Hold nearer the centre while the ball is far; track it as danger nears.
    // On a fast shot at goal, dive for the intercept — but only once the ball is
    // close, so a well-placed corner beats the reaction.
    const gx = p.team === 'home' ? PITCH.x + 14 : PITCH.x + PITCH.w - 14;
    const cy = PITCH.y + PITCH.h / 2;
    const bSpeed = Math.hypot(b.vx, b.vy);
    const towardGoal = p.team === 'home' ? b.vx < -300 : b.vx > 300;
    const distGoal = p.team === 'home' ? b.x - PITCH.x : PITCH.x + PITCH.w - b.x;
    if (!b.owner && bSpeed > 350 && towardGoal && distGoal < 380) {
      // Dive for where the ball WILL cross the line, not where it is now.
      const goalX = p.team === 'home' ? PITCH.x : PITCH.x + PITCH.w;
      const tHit = Math.abs(b.vx) > 1 ? (goalX - b.x) / b.vx : 0;
      const projY = b.y + b.vy * Math.max(0, tHit);
      moveToward(p, gx, clamp(projY, cy - GOAL.half - 6, cy + GOAL.half + 6), 560, dt);
    } else {
      const track = distGoal < 400 ? 0.85 : 0.45;
      const gy = cy + clamp(b.y - cy, -70, 70) * track;
      const ballNear = dist2(p.x, p.y, b.x, b.y) < 150 * 150 && !b.owner;
      if (ballNear) moveToward(p, b.x, b.y, speed * 1.1, dt);
      else moveToward(p, gx, gy, speed * 0.9, dt);
    }
    clampToPitch(p);
    return;
  }

  // Formation home slot, shifted with the ball (pushUp) and spread by width.
  const slotFx = (p.homeX - PITCH.x) / PITCH.w;
  const slotFy = (p.homeY - PITCH.y) / PITCH.h;
  const shift = (ballFx - 0.5) * 2 * f.pushUp * (p.team === 'home' ? 1 : -1);
  let tx = PITCH.x + clamp(slotFx + shift, 0.04, 0.96) * PITCH.w;
  let ty = PITCH.y + (0.5 + (slotFy - 0.5) * (0.6 + f.width)) * PITCH.h;

  // Chase: the nearest outfielder of the ball's side hunts a loose ball.
  const loose = !b.owner;
  const mates = m.players.filter((q) => q.team === p.team && q.role !== 'gk' && !(q.team === 'home' && q.num === 9));
  const nearest = mates.reduce((a, q) => (dist2(q.x, q.y, b.x, b.y) < dist2(a.x, a.y, b.x, b.y) ? q : a), mates[0]);
  const press = p.team === 'home' ? f.press : 1.0; // the away side always presses at 1.0
  const chaseRange = 340 * press;
  if (loose && p === nearest && dist2(p.x, p.y, b.x, b.y) < chaseRange * chaseRange) {
    moveToward(p, b.x, b.y, speed * 1.08, dt);
  } else if (!loose && b.owner.team !== p.team && p === nearestCarrierChaser(m, p) && dist2(p.x, p.y, b.owner.x, b.owner.y) < (300 * press) ** 2) {
    // Close down the ball carrier: the nearest outfielder presses, the rest hold shape.
    moveToward(p, b.owner.x, b.owner.y, speed * 1.08, dt);
  } else if (p.hasBall) {
    // Dribble toward goal, veering away from the nearest opponent.
    const gx = opponentGoalX(p.team);
    const gy = PITCH.y + PITCH.h / 2;
    let ax = gx - p.x, ay = gy - p.y;
    const opp = m.players.filter((q) => q.team !== p.team && q.role !== 'gk')
      .reduce((a, q) => (dist2(q.x, q.y, p.x, p.y) < dist2(a.x, a.y, p.x, p.y) ? q : a));
    const oppD = opp ? Math.hypot(opp.x - p.x, opp.y - p.y) : 999;
    if (opp && oppD < 110) {
      // Veer hard around the marker instead of running into a body-block.
      ax += (p.x - opp.x) * 2.4;
      ay += (p.y - opp.y) * 2.4 + (p.y <= PITCH.y + PITCH.h / 2 ? 60 : -60);
    }
    const d = Math.hypot(ax, ay) || 1;
    moveToward(p, p.x + (ax / d) * 60, p.y + (ay / d) * 60, speed * 0.9, dt);
  } else if (b.owner && b.owner.team === p.team) {
    // Support run: push ahead of the carrier when the tactic says so.
    const ahead = fwd * (60 + 120 * f.runForward);
    tx = clamp(b.x + ahead, PITCH.x + 20, PITCH.x + PITCH.w - 20);
    ty = clamp(ty + (p.homeY - (PITCH.y + PITCH.h / 2)) * 0.3, PITCH.y + 20, PITCH.y + PITCH.h - 20);
    moveToward(p, tx, ty, speed * 0.95, dt);
  } else {
    moveToward(p, tx, ty, speed * 0.85, dt);
  }
  clampToPitch(p);
}

/** Step every player: the controlled one from input, the rest from AI. */
export function stepPlayers(m, dt, ctrl, sound) {
  const controlled = m.players.find((p) => p.team === 'home' && p.num === 9);
  for (const p of m.players) {
    if (p.kickCd > 0) p.kickCd -= dt;
    if ((p.kickoffProtect ?? 0) > 0) p.kickoffProtect -= dt;
    // Stamina regen for everyone; the controlled player drains it on sprint.
    if (p !== controlled) p.stamina = Math.min(100, p.stamina + 8 * dt);
  }
  // Controlled player.
  if (controlled) {
    const dir = ctrl.direction ? ctrl.direction() : { x: 0, y: 0 };
    const sprinting = ctrl.sprinting && ctrl.sprinting() && (dir.x || dir.y) && controlled.stamina > 1;
    const mult = (sprinting ? PLAYER.sprintMult : 1) * (m.career ? speedBonusOf(m) : 1);
    const sp = PLAYER.baseSpeed * mult * controlled.speedJitter;
    controlled.vx = dir.x * sp; controlled.vy = dir.y * sp;
    controlled.x += controlled.vx * dt; controlled.y += controlled.vy * dt;
    if (sprinting) controlled.stamina = Math.max(0, controlled.stamina - PLAYER.staminaDrain * dt);
    else controlled.stamina = Math.min(staminaMaxOf(m), controlled.stamina + PLAYER.staminaRegen * staminaRegenOf(m) * dt);
    clampToPitch(controlled);
    const shoot = ctrl.shooting ? ctrl.shooting() : false;
    const pass = ctrl.isDown ? ctrl.isDown('x') : false;
    if (shoot) tryShootLocal(m, controlled, sound);
    else if (pass && controlled.hasBall && controlled.kickCd <= 0) tryPassLocal(m, controlled, sound);
  }
  for (const p of m.players) {
    if (p === controlled) continue;
    stepAiPlayer(m, p, dt);
    // AI ball actions: shoot when close to goal, pass when pressured.
    if (p.hasBall) {
      const gx = opponentGoalX(p.team);
      const dGoal = Math.hypot(gx - p.x, (PITCH.y + PITCH.h / 2) - p.y);
      const nearestOpp = m.players.filter((q) => q.team !== p.team)
        .reduce((a, q) => (dist2(q.x, q.y, p.x, p.y) < dist2(a.x, a.y, p.x, p.y) ? q : a));
      const pressured = nearestOpp && dist2(nearestOpp.x, nearestOpp.y, p.x, p.y) < 60 * 60;
      if (dGoal < 260 && m.rng() < 0.025) tryShootLocal(m, p, sound);
      else if (m.rng() < (pressured ? 0.12 : (p.kickoffProtect > 0 ? 0.2 : 0.02))) tryPassLocal(m, p, sound);
    }
  }
  // Tackles: a defender glued to the carrier can win the ball loose.
  // No tackling straight from a kickoff: the taker gets 1.5 s to play out.
  for (const p of m.players) {
    if (!p.hasBall || (p.kickoffProtect ?? 0) > 0) continue;
    const tackler = m.players.filter((q) => q.team !== p.team && q.role !== 'gk')
      .reduce((a, q) => (dist2(q.x, q.y, p.x, p.y) < dist2(a.x, a.y, p.x, p.y) ? q : a));
    if (tackler && dist2(tackler.x, tackler.y, p.x, p.y) < 28 * 28 && m.rng() < 0.03) {
      m.ball.owner = null; p.hasBall = false; p.kickCd = 0.5;
      m.ball.vx = (p.x - tackler.x) * 4 + (m.rng() - 0.5) * 160;
      m.ball.vy = (p.y - tackler.y) * 4 + (m.rng() - 0.5) * 160;
      m.ball.x = p.x; m.ball.y = p.y;
    }
  }
  // Trapping: anyone near a loose ball takes it.
  if (!m.ball.owner) {
    for (const p of m.players) {
      if (trapBallLocal(m, p)) break;
    }
  }
  // Soft separation so players never stack on one spot.
  for (let i = 0; i < m.players.length; i++) {
    for (let j = i + 1; j < m.players.length; j++) {
      const a = m.players[i], b = m.players[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy, min = PLAYER.radius * 2;
      if (d2 > 0.01 && d2 < min * min) {
        const d = Math.sqrt(d2), push = (min - d) / 2;
        const nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
      }
    }
  }
}

function speedBonusOf(m) { return 1 + 0.08 * (m.career ? m.career.skills.speed : 0); }
function staminaMaxOf(m) { return 100 + 25 * (m.career ? m.career.skills.stamina : 0); }
function staminaRegenOf(m) { return 1 + 0.15 * (m.career ? m.career.skills.stamina : 0); }

function tryShootLocal(m, p, sound) {
  const mult = p.team === 'home' ? 1 + 0.12 * (m.career ? m.career.skills.shot : 0) : m.round.strength;
  return tryShoot(m, p, mult, sound);
}
function tryPassLocal(m, p, sound) {
  const risk = p.team === 'home' ? m.formation.risk : 0.5;
  return tryPass(m, p, risk, sound);
}
function trapBallLocal(m, p) { return trapBall(m, p); }

/** Autopilot for headless playtests: the same brain the AI uses, driving #9. */
export function autopilotInput(m, p) {
  const b = m.ball;
  const gx = PITCH.x + PITCH.w, gy = PITCH.y + PITCH.h / 2;
  const dGoal = Math.hypot(gx - p.x, gy - p.y);
  let tx = p.homeX, ty = p.homeY;
  let shoot = false, pass = false;
  if (p.hasBall) {
    if (dGoal < 300) shoot = true;
    else {
      // Curve around the nearest marker instead of dribbling into a block.
      const opp = m.players.filter((q) => q.team !== 'home' && q.role !== 'gk')
        .reduce((a, q) => (dist2(q.x, q.y, p.x, p.y) < dist2(a.x, a.y, p.x, p.y) ? q : a), m.players[5]);
      const od = opp ? Math.hypot(opp.x - p.x, opp.y - p.y) : 999;
      tx = gx; ty = gy + (od < 110 ? (p.y <= 362 ? 170 : -170) : 0);
    }
  } else if (!b.owner) {
    tx = b.x; ty = b.y;
  } else if (b.owner.team === 'home') {
    tx = clamp(b.x + 120, PITCH.x + 20, PITCH.x + PITCH.w - 20); ty = b.y;
  } else {
    tx = b.x; ty = b.y;
  }
  const dx = tx - p.x, dy = ty - p.y;
  const d = Math.hypot(dx, dy) || 1;
  const mag = Math.min(1, d / 40);
  return {
    direction: () => ({ x: (dx / d) * mag, y: (dy / d) * mag }),
    sprinting: () => dGoal < 420 && p.hasBall,
    shooting: () => shoot,
    isDown: () => false,
  };
}
