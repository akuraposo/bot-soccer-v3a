// Boot and the one loop: fixed 1/60 s steps, screens title → story → tactics →
// match → full-time → upgrade → … → champions / eliminated. ?seed=N fixes the
// match RNG. ?shot=play|tactics|goal|champions stages that scene for a screenshot
// and sets window.__shotReady. ?autoplay=1 lets the AI drive striker #9 (headless
// playtests). ?round=qf|sf|fin jumps straight into that round for testing.
import { BEST_KEY, FORMATIONS, FORMATION_KEYS, ROUNDS, STEP, TEAMS } from './config.js';
import { createRandom } from './random.js';
import { createCareer, currentRound, formation, recordResult, spendPoint, setFormation } from './career.js';
import { createMatch, stepMatch, EVENT_FULLTIME } from './match-core.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createSound } from './sound.js';
import { createRenderer, SCREEN_CHAMPIONS, SCREEN_ELIMINATED, SCREEN_FULLTIME, SCREEN_PLAY, SCREEN_STORY, SCREEN_TACTICS, SCREEN_TITLE, SCREEN_UPGRADE } from './match-render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const autoplay = params.get('autoplay') === '1';
const roundParam = params.get('round');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const sound = createSound();
const renderer = createRenderer(canvas);

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; }
  catch { return 0; }
}
function saveBest(v) {
  try { window.localStorage.setItem(BEST_KEY, String(v)); } catch { /* private mode */ }
}

function runShot(name) {
  const staged = stageShot(name, seed);
  const state = { match: staged.match, career: staged.career, best: readBest(), mouse: { x: 640, y: 640 }, outcome: 'win' };
  let painted = 0;
  function paint() {
    renderer.draw(state, staged.screen, 1.2);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const career = createCareer();
  if (roundParam) {
    const i = ROUNDS.findIndex((r) => r.key === roundParam);
    if (i >= 0) career.roundIndex = i;
  }
  let screen = SCREEN_TITLE;
  let match = null;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let outcome = 'win';
  let elapsed = 0;
  let paused = false;
  let autoClicks = 0; // autoplay also walks the menus so a full career can be playtested

  const state = {
    get match() { return match; },
    career, best, outcome,
    mouse: { x: 0, y: 0 },
  };

  function announce(msg) { status.textContent = msg; }

  function startMatch(goldenGoal = false) {
    match = createMatch({ seed: seed + career.roundIndex * 7919 + (goldenGoal ? 131 : 0), round: currentRound(career), career, goldenGoal });
    screen = SCREEN_PLAY;
    sound.unlock(); sound.whistle();
    announce(`Laga dimulai. ${currentRound(career).label}.`);
  }

  function confirm() {
    sound.unlock(); sound.click();
    if (screen === SCREEN_TITLE) screen = SCREEN_STORY;
    else if (screen === SCREEN_STORY) screen = SCREEN_TACTICS;
    else if (screen === SCREEN_TACTICS) startMatch(false);
    else if (screen === SCREEN_UPGRADE) screen = SCREEN_STORY;
    else if (screen === SCREEN_FULLTIME) {
      if (outcome === 'draw') startMatch(true);
      else if (outcome === 'win') screen = career.champion ? SCREEN_CHAMPIONS : SCREEN_UPGRADE;
      else screen = SCREEN_ELIMINATED;
    } else if (screen === SCREEN_CHAMPIONS || screen === SCREEN_ELIMINATED) {
      const fresh = createCareer();
      Object.assign(career, fresh);
      screen = SCREEN_STORY;
    }
  }

  function handleMenu() {
    const actions = input.takeActions();
    const digit = input.takeDigit();
    const click = input.takeClick();
    const mouse = input.mouse();
    state.mouse = mouse;
    if (actions & ACTION_CONFIRM) confirm();
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) { paused = !paused; announce(paused ? 'Jeda.' : 'Lanjut.'); }
    if (screen === SCREEN_TACTICS) {
      const pick = digit >= 1 && digit <= 3 ? FORMATION_KEYS[digit - 1] : null;
      if (pick) { setFormation(career, pick); sound.click(); }
      if (click) {
        const cards = [90, 470, 850];
        for (let i = 0; i < 3; i++) {
          if (click.x > cards[i] && click.x < cards[i] + 340 && click.y > 150 && click.y < 560) {
            setFormation(career, FORMATION_KEYS[i]); sound.click();
          }
        }
      }
    }
    if (screen === SCREEN_UPGRADE) {
      if (digit >= 1 && digit <= 3) {
        const key = ['speed', 'shot', 'stamina'][digit - 1];
        if (spendPoint(career, key)) sound.click();
      }
      if (click) {
        for (let i = 0; i < 3; i++) {
          const x = 140 + i * 340;
          if (click.x > x && click.x < x + 300 && click.y > 220 && click.y < 440) {
            spendPoint(career, ['speed', 'shot', 'stamina'][i]); sound.click();
          }
        }
      }
    }
  }

  function step(dt) {
    if (screen !== SCREEN_PLAY || paused || !match) return;
    const events = stepMatch(match, dt, {
      direction: () => input.direction(),
      sprinting: () => input.sprinting(),
      shooting: () => input.shooting(),
      isDown: (k) => input.isDown(k),
      autoplay,
    }, sound);
    if (events & EVENT_FULLTIME) {
      const o = match.home > match.away ? 'win' : match.home < match.away ? 'loss' : 'draw';
      outcome = o; state.outcome = o;
      if (match.goldenGoal && o === 'draw') {
        // Golden goal ended level: replay the round from scratch.
        outcome = 'draw'; state.outcome = 'draw';
        screen = SCREEN_FULLTIME;
        return;
      }
      const next = recordResult(career, match.home, match.away);
      if (next === 'champions') {
        best += 1; saveBest(best); state.best = best;
        screen = SCREEN_CHAMPIONS;
      } else if (next === 'eliminated') screen = SCREEN_ELIMINATED;
      else if (next === 'upgrade') screen = SCREEN_FULLTIME;
      else if (next === 'fulltime-draw') screen = SCREEN_FULLTIME;
      announce(o === 'win' ? `Menang ${match.home}-${match.away}.` : o === 'loss' ? `Kalah ${match.home}-${match.away}.` : `Seri ${match.home}-${match.away}. Golden goal.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    elapsed += 1 / 60;
    handleMenu();
    // Autoplay walks the menus too, so a headless run reaches full-time hands-free.
    if (autoplay && screen !== SCREEN_PLAY) {
      autoClicks += 1;
      if (autoClicks > 90) { autoClicks = 0; confirm(); }
    }
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) { step(STEP); accumulator -= STEP; }
    } else accumulator = 0;
    renderer.draw(state, screen, elapsed);
  }

  announce('Road to Glory: Tactics Edition. Tekan Enter atau klik untuk mulai.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
