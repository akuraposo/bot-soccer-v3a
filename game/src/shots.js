// Staged scenes for screenshots: each ?shot= name builds a fixed, seeded state
// and paints it twice, then sets window.__shotReady. All four are real renders
// of the game's own code — never edited or composited.
import { createCareer, currentRound } from './career.js';
import { createMatch, stepMatch } from './match-core.js';
import { FORMATIONS, ROUNDS, TEAMS } from './config.js';

function baseCareer() {
  const c = createCareer();
  c.formationKey = 'attack';
  c.skills = { speed: 1, shot: 1, stamina: 1 };
  return c;
}

function stagedMatch(seed, minutesPlayed, home, away, tacticKey) {
  const career = baseCareer();
  career.formationKey = tacticKey || 'attack';
  career.roundIndex = 2;
  const round = ROUNDS[2];
  const m = createMatch({ seed, round, career });
  m.home = home; m.away = away;
  // Fast-forward the clock and scatter the players into a live midfield battle.
  m.clock = 120 - minutesPlayed * 60;
  const rng = m.rng;
  for (const p of m.players) {
    p.x += (rng() - 0.5) * 260; p.y += (rng() - 0.5) * 160;
    p.x = Math.max(90, Math.min(1190, p.x)); p.y = Math.max(120, Math.min(640, p.y));
  }
  const fw = m.players.find((p) => p.team === 'home' && p.num === 9);
  fw.x = 820; fw.y = 340; fw.hasBall = true;
  m.ball.owner = fw; m.ball.x = fw.x; m.ball.y = fw.y;
  return { match: m, career };
}

export function stageShot(name, seed) {
  if (name === 'play') {
    // COVER: live play, mid-attack, scoreboard 1-0, clock running.
    const s = stagedMatch(seed, 0.62, 1, 0, 'attack');
    s.match.banner = ''; s.match.bannerT = 0;
    return { ...s, screen: 'play' };
  }
  if (name === 'tactics') {
    const career = baseCareer();
    career.roundIndex = 1;
    return { match: null, career, screen: 'tactics' };
  }
  if (name === 'goal') {
    const s = stagedMatch(seed, 1.1, 2, 0, 'balanced');
    s.match.banner = 'GOOOL!'; s.match.bannerT = 2.0; s.match.crowdExcite = 1;
    const fw = s.match.players.find((p) => p.team === 'home' && p.num === 9);
    fw.x = 1080; fw.y = 360;
    s.match.ball.owner = null; s.match.ball.x = 1240; s.match.ball.y = 360; s.match.ball.z = 10;
    return { ...s, screen: 'play' };
  }
  if (name === 'champions') {
    const career = baseCareer();
    career.champion = true;
    career.results = [
      { round: 'qf', home: 2, away: 1, outcome: 'win' },
      { round: 'sf', home: 3, away: 1, outcome: 'win' },
      { round: 'fin', home: 2, away: 0, outcome: 'win' },
    ];
    career.formationKey = 'attack';
    return { match: null, career, screen: 'champions' };
  }
  return { match: null, career: baseCareer(), screen: 'title' };
}

export { currentRound, FORMATIONS, TEAMS };
