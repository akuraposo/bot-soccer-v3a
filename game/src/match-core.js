// Match core: state machine, clock, goals, kickoffs and golden goal.
// Physics lives in match-physics.js, AI in match-ai.js, drawing in match-render.js.
import { BALL, FORMATIONS, GOAL, MATCH_SECONDS, GOLDEN_GOAL_SECONDS, PITCH, STEP, TEAMS } from './config.js';
import { createRandom, clamp, range } from './random.js';
import { createBall, stepBall, tryShoot, tryPass } from './match-physics.js';
import { stepPlayers, autopilotInput } from './match-ai.js';

export const EVENT_GOAL_HOME = 1;
export const EVENT_GOAL_AWAY = 2;
export const EVENT_FULLTIME = 4;

export function createMatch({ seed, round, career, goldenGoal = false }) {
  const rng = createRandom(seed);
  const opp = TEAMS[round.opponent];
  const formation = FORMATIONS[career.formationKey];
  const match = {
    rng, round, career, formation, opp,
    home: 0, away: 0,
    clock: goldenGoal ? GOLDEN_GOAL_SECONDS : MATCH_SECONDS,
    goldenGoal, phase: 'play', // play | celebrate | fulltime
    phaseT: 0, banner: '', bannerT: 0,
    time: 0, shotsHome: 0, shotsAway: 0, saves: 0,
    ball: createBall(),
    players: [],
    crowdExcite: 0,
    lastTouch: 'home',
  };
  buildTeams(match);
  resetKickoff(match, 'home');
  return match;
}

function mkPlayer(team, idx, num, role, x, y) {
  return {
    team, idx, num, role, x, y, vx: 0, vy: 0,
    homeX: x, homeY: y, stamina: 100, kickCd: 0, hasBall: false,
    speedJitter: 0.92 + Math.random() * 0.16,
  };
}

function buildTeams(m) {
  const f = m.formation;
  const px = (fx) => PITCH.x + fx * PITCH.w;
  const py = (fy) => PITCH.y + fy * PITCH.h;
  m.players = [];
  // Home: GK + 4 outfielders from the chosen formation. #9 is the controlled striker.
  m.players.push(mkPlayer('home', 0, 1, 'gk', px(0.04), py(0.5)));
  const nums = [2, 4, 6, 9];
  const roles = ['df', 'df', 'mf', 'fw'];
  f.slots.forEach((s, i) => {
    m.players.push(mkPlayer('home', i + 1, nums[i], roles[i], px(s.x), py(s.y)));
  });
  // Away: mirrored 2-1-1, strength scales speed and shot.
  m.players.push(mkPlayer('away', 5, 1, 'gk', px(0.96), py(0.5)));
  const aSlots = [
    { x: 0.70, y: 0.28 }, { x: 0.70, y: 0.72 },
    { x: 0.54, y: 0.50 }, { x: 0.38, y: 0.50 },
  ];
  const aNums = [2, 4, 6, 9];
  aSlots.forEach((s, i) => {
    m.players.push(mkPlayer('away', 6 + i, aNums[i], roles[i], px(s.x), py(s.y)));
  });
  m.players.forEach((p) => { p.homeX = p.x; p.homeY = p.y; });
}

export function resetKickoff(m, scoringTeam) {
  const px = (fx) => PITCH.x + fx * PITCH.w;
  const py = (fy) => PITCH.y + fy * PITCH.h;
  m.players.forEach((p) => { p.x = p.homeX; p.y = p.homeY; p.vx = 0; p.vy = 0; p.hasBall = false; });
  m.ball.x = PITCH.x + PITCH.w / 2; m.ball.y = PITCH.y + PITCH.h / 2;
  m.ball.vx = 0; m.ball.vy = 0; m.ball.z = 0; m.ball.vz = 0;
  m.ball.owner = null;
  const taker = scoringTeam === 'home'
    ? m.players.find((p) => p.team === 'away' && p.role === 'fw')
    : m.players.find((p) => p.team === 'home' && p.role === 'fw');
  taker.x = m.ball.x - 20; taker.y = m.ball.y;
  taker.hasBall = true; m.ball.owner = taker;
  taker.kickoffProtect = 1.5; // the taker cannot be tackled straight from kickoff
  m.phase = 'play';
}

function onGoal(m, team) {
  if (team === 'home') m.home += 1; else m.away += 1;
  m.lastScorer = team;
  m.banner = 'GOOOL!'; m.bannerT = 2.2; m.phase = 'celebrate'; m.phaseT = 0;
  m.crowdExcite = 1;
  if (m.goldenGoal) {
    m.phase = 'fulltime'; m.phaseT = 0;
  }
}

export function stepMatch(m, dt, input, sound) {
  m.time += dt;
  if (m.bannerT > 0) m.bannerT -= dt;
  m.crowdExcite = Math.max(0, m.crowdExcite - dt * 0.25);
  if (m.phase === 'fulltime') return 0;
  if (m.phase === 'celebrate') {
    m.phaseT += dt;
    stepBall(m, dt);
    if (m.phaseT > 2.2) resetKickoff(m, m.lastScorer ?? 'home');
    return 0;
  }
  m.clock -= dt;
  let events = 0;
  // Player control (or autopilot when the playtest asks for it).
  const controlled = m.players.find((p) => p.team === 'home' && p.num === 9);
  const ctrl = input.autoplay ? autopilotInput(m, controlled) : input;
  stepPlayers(m, dt, ctrl, sound);
  const goal = stepBall(m, dt);
  if (goal === 'home') { onGoal(m, 'home'); events |= EVENT_GOAL_HOME; if (sound) sound.goal(); }
  if (goal === 'away') { onGoal(m, 'away'); events |= EVENT_GOAL_AWAY; if (sound) sound.goal(); }
  // A golden-goal strike ends the match at once: the phase is already 'fulltime'.
  if (m.phase === 'fulltime') events |= EVENT_FULLTIME;
  if (m.clock <= 0) {
    m.clock = 0; m.phase = 'fulltime'; m.phaseT = 0;
    events |= EVENT_FULLTIME;
    if (sound) sound.whistle(true);
  }
  return events;
}

/** Clock text, e.g. "1:23" or "GG 0:18" during golden goal. */
export function clockText(m) {
  const s = Math.max(0, Math.ceil(m.clock));
  const mm = Math.floor(s / 60), ss = String(s % 60).padStart(2, '0');
  return (m.goldenGoal ? 'GG ' : '') + mm + ':' + ss;
}

export function scoreText(m) { return m.home + ' - ' + m.away; }
export { tryShoot, tryPass, range, clamp };
