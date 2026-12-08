// Road to Glory: Tactics Edition — every tuning number, team and tactic in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window,
// so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };
export const PITCH = { x: 60, y: 92, w: 1160, h: 540 };
export const GOAL = { half: 62, depth: 26 };
export const STEP = 1 / 60;
export const MATCH_SECONDS = 120;
export const GOLDEN_GOAL_SECONDS = 30;

export const PLAYER = {
  radius: 15,
  baseSpeed: 205,
  sprintMult: 1.45,
  accel: 1500,
  staminaMax: 100,
  sprintDrain: 26,
  staminaRegen: 13,
  kickCooldown: 0.35,
};

export const BALL = { radius: 8, friction: 0.62, maxSpeed: 980, dribbleDist: 26 };

export const TEAMS = {
  home: { name: 'Nusantara Stars', short: 'NUS', color: '#e63946', trim: '#ffffff', gk: '#ffd166' },
  qf: { name: 'Pelita Rovers', short: 'PEL', color: '#2a9d8f', trim: '#ffffff', gk: '#f4a261' },
  sf: { name: 'Harimau United', short: 'HAR', color: '#f77f00', trim: '#1d3557', gk: '#90be6d' },
  fin: { name: 'Rajawali FC', short: 'RAJ', color: '#4361ee', trim: '#ffffff', gk: '#ef476f' },
};

export const ROUNDS = [
  { key: 'qf', label: 'PEREMPAT FINAL', opponent: 'qf', strength: 0.86, story: 'Piala Cakrawala dimulai. Pelita Rovers menanti di perempat final — menangkan laga ini, atau pulang lebih awal.' },
  { key: 'sf', label: 'SEMIFINAL', opponent: 'sf', strength: 1.0, story: 'Satu kemenangan lagi menuju final. Harimau United lebih cepat dan lebih disiplin — taktikmu akan diuji.' },
  { key: 'fin', label: 'FINAL', opponent: 'fin', strength: 1.14, story: 'FINAL PIALA CAKRAWALA. Rajawali FC, juara bertahan, berdiri di antara Raka dan trofi. Sembilan puluh detik... eh, dua menit penentuan.' },
];

// Formations pick how the four outfielders line up (fractions of pitch width, attack to the right)
// and how the AI teammates behave in the next match. The controlled striker is always #9.
export const FORMATIONS = {
  attack: {
    key: 'attack', code: '2-1-1', name: 'MENYERANG', tag: 'Gegenpress & garis tinggi',
    slots: [ { x: 0.30, y: 0.28 }, { x: 0.30, y: 0.72 }, { x: 0.46, y: 0.50 }, { x: 0.62, y: 0.50 } ],
    press: 1.1, pushUp: 0.08, width: 0.62, risk: 0.85, runForward: 0.7,
    desc: 'Dua bek naik, gelandang menekan tinggi. Rekan tim mengejar bola jauh ke wilayah lawan — banyak peluang, tapi rawan serangan balik.',
  },
  balanced: {
    key: 'balanced', code: '2-2-0', name: 'SEIMBANG', tag: 'False nine & kontrol',
    slots: [ { x: 0.27, y: 0.26 }, { x: 0.27, y: 0.74 }, { x: 0.44, y: 0.34 }, { x: 0.46, y: 0.66 } ],
    press: 1.0, pushUp: 0.05, width: 0.5, risk: 0.5, runForward: 0.5,
    desc: 'Striker turun jadi false nine, dua gelandang menguasai tengah. Aman dan seimbang — taktik default juara bertahan.',
  },
  defense: {
    key: 'defense', code: '1-2-1', name: 'BERTAHAN', tag: 'Blok rendah & serangan balik',
    slots: [ { x: 0.22, y: 0.50 }, { x: 0.38, y: 0.30 }, { x: 0.38, y: 0.70 }, { x: 0.55, y: 0.50 } ],
    press: 0.85, pushUp: 0.0, width: 0.42, risk: 0.35, runForward: 0.45,
    desc: 'Satu bek jangkar, blok rendah yang rapat. Rekan tim bertahan di belakang bola dan menunggu momen serangan balik.',
  },
};
export const FORMATION_KEYS = ['attack', 'balanced', 'defense'];

export const SKILLS = [
  { key: 'speed', name: 'KECEPATAN', desc: '+8% laju lari & sprint' },
  { key: 'shot', name: 'TEMBAKAN', desc: '+12% power & akurasi tembakan' },
  { key: 'stamina', name: 'STAMINA', desc: '+25 stamina maks & regen cepat' },
];

export const PALETTE = {
  pitchA: '#2f9e44', pitchB: '#2b8f3e', line: '#e9f5ec', crowdA: '#1d3557', crowdB: '#14213d',
  home: '#e63946', away: '#2a9d8f', ball: '#ffffff', text: '#f8f9fa', muted: '#adb5bd',
  panel: '#14213d', panel2: '#1d3557', gold: '#ffd166', banner: '#ffd166',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'road-to-glory-tactics.best';
