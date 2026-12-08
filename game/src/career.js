// Career state: the three-round Piala Cakrawala run, the tactics picked between
// matches, and the skill points earned by winning. Pure data + transitions; the
// match engine reads it, the screens write it.
import { FORMATIONS, ROUNDS, SKILLS } from './config.js';

export function createCareer() {
  return {
    roundIndex: 0,
    points: 0,
    skills: { speed: 0, shot: 0, stamina: 0 },
    formationKey: 'balanced',
    results: [], // { round, home, away, outcome: 'win'|'draw'|'loss' }
    champion: false,
    eliminated: false,
    replayRound: false,
  };
}

export function currentRound(career) { return ROUNDS[career.roundIndex]; }
export function formation(career) { return FORMATIONS[career.formationKey]; }

export function setFormation(career, key) {
  if (FORMATIONS[key]) career.formationKey = key;
}

/** Speed multiplier from skill points: +8% per point. */
export function speedBonus(career) { return 1 + 0.08 * career.skills.speed; }
/** Shot power multiplier: +12% per point. */
export function shotBonus(career) { return 1 + 0.12 * career.skills.shot; }
/** Extra stamina: +25 per point, regen +15% per point. */
export function staminaBonus(career) { return { max: 25 * career.skills.stamina, regen: 1 + 0.15 * career.skills.stamina }; }

export function spendPoint(career, skillKey) {
  if (career.points <= 0) return false;
  const skill = SKILLS.find((s) => s.key === skillKey);
  if (!skill) return false;
  career.skills[skillKey] += 1;
  career.points -= 1;
  return true;
}

/** Record a finished match and advance the career. Returns the next screen. */
export function recordResult(career, home, away) {
  const round = currentRound(career);
  if (home > away) {
    career.results.push({ round: round.key, home, away, outcome: 'win' });
    career.points += 3;
    if (career.roundIndex >= ROUNDS.length - 1) { career.champion = true; return 'champions'; }
    career.roundIndex += 1;
    return 'upgrade';
  }
  if (home < away) {
    career.results.push({ round: round.key, home, away, outcome: 'loss' });
    career.eliminated = true;
    return 'eliminated';
  }
  career.results.push({ round: round.key, home, away, outcome: 'draw' });
  career.replayRound = true;
  return 'fulltime-draw';
}

export function careerSummary(career) {
  const wins = career.results.filter((r) => r.outcome === 'win').length;
  return { wins, played: career.results.length, points: career.points, skills: { ...career.skills } };
}
