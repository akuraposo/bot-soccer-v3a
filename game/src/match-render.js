// Canvas renderer: pitch, stands and crowd, players, ball, HUD and every screen.
// All drawing is vector + text; no images, no network.
import { FIELD, FONT, FORMATIONS, GOAL, PALETTE, PITCH, ROUNDS, TEAMS } from './config.js';
import { clockText } from './match-core.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_STORY = 'story';
export const SCREEN_TACTICS = 'tactics';
export const SCREEN_UPGRADE = 'upgrade';
export const SCREEN_PLAY = 'play';
export const SCREEN_FULLTIME = 'fulltime';
export const SCREEN_CHAMPIONS = 'champions';
export const SCREEN_ELIMINATED = 'eliminated';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const crowd = [];
  for (let i = 0; i < 420; i++) {
    crowd.push({
      x: 8 + Math.random() * (FIELD.width - 16),
      y: Math.random() < 0.5 ? 8 + Math.random() * 66 : FIELD.height - 74 + Math.random() * 66,
      c: ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#f8f9fa', '#ff9f1c'][i % 6],
      ph: Math.random() * 6.28,
    });
  }
  function scale() {
    const s = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    ctx.setTransform(s, 0, 0, s, (canvas.width - FIELD.width * s) / 2, (canvas.height - FIELD.height * s) / 2);
  }
  function text(str, x, y, size, color, align = 'center', weight = '700') {
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }
  function panel(x, y, w, h, fill = PALETTE.panel) {
    ctx.fillStyle = fill;
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 2;
    roundRect(x, y, w, h, 14); ctx.fill(); ctx.stroke();
  }
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawCrowd(t, excite) {
    ctx.fillStyle = PALETTE.crowdB;
    ctx.fillRect(0, 0, FIELD.width, 84);
    ctx.fillRect(0, FIELD.height - 84, FIELD.width, 84);
    for (const c of crowd) {
      const jump = excite > 0.3 ? Math.abs(Math.sin(t * 9 + c.ph)) * 7 * excite : 0;
      ctx.fillStyle = c.c;
      ctx.fillRect(c.x, c.y - jump, 7, 7);
    }
  }

  function drawPitch() {
    ctx.fillStyle = PALETTE.pitchA; ctx.fillRect(0, 84, FIELD.width, FIELD.height - 168);
    const stripes = 8;
    for (let i = 0; i < stripes; i++) {
      if (i % 2) { ctx.fillStyle = PALETTE.pitchB; ctx.fillRect(PITCH.x + (i * PITCH.w) / stripes, PITCH.y, PITCH.w / stripes, PITCH.h); }
    }
    ctx.strokeStyle = PALETTE.line; ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    ctx.beginPath(); ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y); ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h); ctx.stroke();
    ctx.beginPath(); ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 72, 0, 6.2832); ctx.stroke();
    // Penalty boxes and arcs, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(x0, x0 + dir * 150), PITCH.y + 120, 150, PITCH.h - 240);
      ctx.strokeRect(Math.min(x0, x0 + dir * 62), PITCH.y + 190, 62, PITCH.h - 380);
      ctx.beginPath(); ctx.arc(x0 + dir * 110, PITCH.y + PITCH.h / 2, 60, side === 0 ? -0.9 : Math.PI - 0.9, side === 0 ? 0.9 : Math.PI + 0.9); ctx.stroke();
    }
    // Goals (nets).
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.w;
      const gy = PITCH.y + PITCH.h / 2;
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillRect(x0, gy - GOAL.half, GOAL.depth, GOAL.half * 2);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
      ctx.strokeRect(x0, gy - GOAL.half, GOAL.depth, GOAL.half * 2);
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        ctx.beginPath(); ctx.moveTo(x0, gy - GOAL.half + (i * GOAL.half * 2) / 4); ctx.lineTo(x0 + GOAL.depth, gy - GOAL.half + (i * GOAL.half * 2) / 4); ctx.stroke();
      }
    }
  }

  function drawPlayers(m, t) {
    for (const p of m.players) {
      const isHome = p.team === 'home';
      const col = isHome ? PALETTE.home : m.opp.color;
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 12, 14, 5, 0, 0, 6.2832); ctx.fill();
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(p.x, p.y, 15, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke();
      if (p.num === 9 && isHome) {
        ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(p.x, p.y, 20 + Math.sin(t * 5) * 2, 0, 6.2832); ctx.stroke();
      }
      text(String(p.num), p.x, p.y + 1, 15, '#ffffff');
    }
    // Ball with height shadow.
    const b = m.ball;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.ellipse(b.x, b.y + 8, 8 - Math.min(4, b.z / 20), 3.5, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath(); ctx.arc(b.x, b.y - b.z * 0.35, BALL_R(b), 0, 6.2832); ctx.fill();
    ctx.strokeStyle = '#222'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#222';
    ctx.beginPath(); ctx.arc(b.x - 2, b.y - b.z * 0.35 - 2, 2.2, 0, 6.2832); ctx.fill();
  }
  function BALL_R(b) { return 8 + Math.min(4, b.z / 30); }

  function drawHud(m, career) {
    const cx = FIELD.width / 2;
    panel(cx - 260, 6, 520, 66, 'rgba(20,33,61,0.92)');
    text('NUS', cx - 220, 40, 26, '#ffffff');
    text(String(m.home), cx - 165, 40, 34, PALETTE.gold);
    text('-', cx - 120, 40, 26, '#ffffff');
    text(String(m.away), cx - 88, 40, 34, PALETTE.gold);
    text(m.opp.short, cx - 30, 40, 26, '#ffffff');
    text(clockText(m), cx + 80, 32, 28, '#ffffff');
    text(m.round.label, cx + 80, 60, 13, PALETTE.muted);
    // Formation + stamina strip under the scoreboard.
    const p9 = m.players.find((p) => p.team === 'home' && p.num === 9);
    text('Formasi ' + m.formation.code + ' ' + m.formation.name, cx - 190, 84, 13, PALETTE.gold, 'left');
    if (p9) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; roundRect(cx + 60, 76, 170, 12, 6); ctx.fill();
      ctx.fillStyle = p9.stamina > 30 ? '#06d6a0' : '#ef476f';
      roundRect(cx + 60, 76, 170 * (p9.stamina / 100), 12, 6); ctx.fill();
      text('STAMINA', cx + 236, 82, 11, '#ffffff', 'left');
    }
    if (m.bannerT > 0) {
      const a = Math.min(1, m.bannerT);
      ctx.globalAlpha = a;
      text(m.banner, cx, 300, 84, PALETTE.banner);
      ctx.globalAlpha = 1;
    }
    if (m.goldenGoal) text('⚽ GOLDEN GOAL — gol berikutnya menang!', cx, 620, 22, PALETTE.gold);
  }

  function drawTitle(best) {
    drawCrowd(0, 0); drawPitch();
    ctx.fillStyle = 'rgba(10,20,40,0.55)'; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('PIALA CAKRAWALA', 640, 150, 30, PALETTE.gold, 'center', '800');
    text('ROAD TO GLORY', 640, 230, 76, '#ffffff');
    text('TACTICS EDITION', 640, 295, 34, PALETTE.gold);
    text('Mode karier 3 laga • Pilih formasi antar laga • Upgrade skill • Golden goal', 640, 350, 20, '#e9ecef');
    panel(440, 400, 400, 110, 'rgba(20,33,61,0.9)');
    text('WASD / Panah — bergerak      SHIFT — sprint', 640, 428, 17, '#ffffff');
    text('SPASI — tembak      X — umpan      P — jeda', 640, 458, 17, '#ffffff');
    text('Klik / Enter untuk mulai', 640, 488, 17, PALETTE.gold);
    if (best > 0) text('Rekor: ' + best + ' gelar', 640, 560, 18, PALETTE.muted);
    text('Kamu Raka Pratama (#9). Bawa Nusantara Stars juara!', 640, 600, 18, '#ffffff');
  }

  function drawStory(career) {
    const r = ROUNDS[career.roundIndex];
    const opp = TEAMS[r.opponent];
    drawCrowd(0, 0); drawPitch();
    ctx.fillStyle = 'rgba(10,20,40,0.72)'; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text(r.label, 640, 130, 30, PALETTE.gold);
    text('NUSANTARA STARS', 640, 210, 52, '#ffffff');
    text('vs', 640, 275, 28, PALETTE.muted);
    text(opp.name.toUpperCase(), 640, 335, 52, opp.color);
    panel(290, 400, 700, 110);
    wrapText(r.story, 640, 430, 660, 22, '#e9ecef');
    text('Klik / Enter — lanjut ke taktik', 640, 570, 19, PALETTE.gold);
  }

  function drawTactics(career, hover) {
    drawCrowd(0, 0); drawPitch();
    ctx.fillStyle = 'rgba(10,20,40,0.78)'; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('PILIH FORMASI & TAKTIK', 640, 70, 40, '#ffffff');
    text('Formasi mengubah posisi DAN perilaku rekan tim di laga berikutnya', 640, 110, 19, PALETTE.muted);
    const cards = [
      { key: 'attack', x: 90 }, { key: 'balanced', x: 470 }, { key: 'defense', x: 850 },
    ];
    for (const c of cards) {
      const f = FORMATIONS[c.key];
      const sel = career.formationKey === c.key;
      const hov = hover && hover.x > c.x && hover.x < c.x + 340 && hover.y > 150 && hover.y < 560;
      panel(c.x, 150, 340, 410, sel ? '#1d3557' : 'rgba(20,33,61,0.85)');
      if (sel || hov) { ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 4; roundRect(c.x, 150, 340, 410, 14); ctx.stroke(); }
      text(f.code, c.x + 170, 195, 46, PALETTE.gold);
      text(f.name, c.x + 170, 240, 26, '#ffffff');
      text(f.tag, c.x + 170, 272, 16, PALETTE.muted);
      drawMiniPitch(c.x + 45, 300, 250, 130, f);
      wrapText(f.desc, c.x + 170, 458, 300, 15, '#e9ecef');
      text(sel ? '✓ DIPILIH' : 'Klik / tekan ' + (c.key === 'attack' ? '1' : c.key === 'balanced' ? '2' : '3'), c.x + 170, 548, 17, sel ? PALETTE.gold : '#ffffff');
    }
    text('Enter — mulai laga dengan formasi ini', 640, 620, 20, PALETTE.gold);
  }
  function drawMiniPitch(x, y, w, h, f) {
    ctx.fillStyle = PALETTE.pitchA; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PALETTE.line; ctx.lineWidth = 1.5; ctx.strokeRect(x, y, w, h);
    ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x + 14, y + h / 2, 6, 0, 6.2832); ctx.fill();
    for (const s of f.slots) {
      ctx.fillStyle = PALETTE.home;
      ctx.beginPath(); ctx.arc(x + s.x * w, y + s.y * h, 8, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
    }
  }

  function drawUpgrade(career) {
    drawCrowd(0, 0); drawPitch();
    ctx.fillStyle = 'rgba(10,20,40,0.78)'; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('MENANG! +3 SKILL POINT', 640, 110, 44, PALETTE.gold);
    text('Sisa poin: ' + career.points, 640, 165, 24, '#ffffff');
    const names = ['speed', 'shot', 'stamina'];
    const labels = ['KECEPATAN', 'TEMBAKAN', 'STAMINA'];
    const descs = ['+8% laju lari & sprint', '+12% power & akurasi tembakan', '+25 stamina & regen lebih cepat'];
    for (let i = 0; i < 3; i++) {
      const x = 140 + i * 340;
      panel(x, 220, 300, 220, 'rgba(20,33,61,0.9)');
      text(labels[i], x + 150, 265, 26, '#ffffff');
      text('Level ' + career.skills[names[i]], x + 150, 305, 20, PALETTE.gold);
      wrapText(descs[i], x + 150, 345, 260, 17, '#e9ecef');
      text('Tekan ' + (i + 1) + ' / klik', x + 150, 405, 18, PALETTE.gold);
    }
    text('Enter — lanjut ke laga berikutnya', 640, 500, 20, PALETTE.gold);
    text('Menang lagi = +3 poin. Kalah = turnamen berakhir.', 640, 540, 17, PALETTE.muted);
  }

  function drawFulltime(m, career, outcome) {
    drawPitch(); drawPlayers(m, 0); drawHud(m, career);
    ctx.fillStyle = 'rgba(10,20,40,0.72)'; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const title = outcome === 'win' ? 'MENANG ' + m.home + ' - ' + m.away
      : outcome === 'loss' ? 'KALAH ' + m.home + ' - ' + m.away : 'SERI ' + m.home + ' - ' + m.away;
    text(title, 640, 200, 56, outcome === 'win' ? PALETTE.gold : '#ffffff');
    text(m.round.label + ' • ' + m.opp.name, 640, 270, 24, '#e9ecef');
    text('Tembakan ' + m.shotsHome + ' - ' + m.shotsAway + '   •   Penyelamatan kiper: ' + m.saves, 640, 320, 20, PALETTE.muted);
    if (outcome === 'win') text('Raka Pratama membawa Nusantara Stars melaju! +3 skill point.', 640, 380, 21, '#ffffff');
    if (outcome === 'loss') text('Perjalanan berakhir di ' + m.round.label.toLowerCase() + '. Coba lagi dari awal.', 640, 380, 21, '#ffffff');
    if (outcome === 'draw') text('Golden goal 30 detik! Gol berikutnya memenangkan laga.', 640, 380, 21, PALETTE.gold);
    text('Klik / Enter — lanjut', 640, 470, 20, PALETTE.gold);
  }

  function drawChampions(career) {
    drawCrowd(0.5, 1); drawPitch();
    ctx.fillStyle = 'rgba(10,20,40,0.45)'; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawTrophy(640, 300);
    text('JUARA PIALA CAKRAWALA!', 640, 130, 54, PALETTE.gold);
    text('NUSANTARA STARS • RAKA PRATAMA #9', 640, 185, 24, '#ffffff');
    const w = career.results.filter((r) => r.outcome === 'win').length;
    text('3 laga dimenangkan • ' + w + ' kemenangan • Skill: SPD ' + career.skills.speed + ' / SHT ' + career.skills.shot + ' / STA ' + career.skills.stamina, 640, 520, 20, '#e9ecef');
    text('Formasi pamungkas: ' + FORMATIONS[career.formationKey].code + ' ' + FORMATIONS[career.formationKey].name, 640, 555, 20, '#e9ecef');
    text('Enter — main lagi dari perempat final', 640, 610, 20, PALETTE.gold);
  }
  function drawTrophy(cx, cy) {
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath(); ctx.moveTo(cx - 70, cy - 60); ctx.lineTo(cx + 70, cy - 60); ctx.lineTo(cx + 55, cy + 10);
    ctx.quadraticCurveTo(cx + 40, cy + 55, cx, cy + 55); ctx.quadraticCurveTo(cx - 40, cy + 55, cx - 55, cy + 10); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(cx - 78, cy - 30, 26, Math.PI * 0.4, Math.PI * 1.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + 78, cy - 30, 26, Math.PI * 1.5, Math.PI * 0.6); ctx.stroke();
    ctx.fillRect(cx - 12, cy + 55, 24, 40);
    ctx.fillRect(cx - 45, cy + 95, 90, 14);
    text('★', cx, cy - 15, 54, '#fff3c4');
  }

  function drawEliminated(career) {
    drawCrowd(0, 0); drawPitch();
    ctx.fillStyle = 'rgba(10,20,40,0.78)'; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('TURNAMEN BERAKHIR', 640, 220, 52, '#ffffff');
    text('Nusantara Stars tersingkir. Raka akan kembali lebih kuat.', 640, 300, 22, '#e9ecef');
    text('Enter — coba lagi dari perempat final', 640, 380, 20, PALETTE.gold);
  }

  function wrapText(str, x, y, maxW, size, color) {
    ctx.fillStyle = color; ctx.font = `400 ${size}px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const words = str.split(' ');
    let line = '', yy = y;
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, yy); line = w; yy += size + 6; }
      else line = test;
    }
    if (line) ctx.fillText(line, x, yy);
  }

  return {
    draw(state, screen, t) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#0b1020'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      scale();
      const m = state.match, career = state.career;
      if (screen === SCREEN_TITLE) drawTitle(state.best);
      else if (screen === SCREEN_STORY) drawStory(career);
      else if (screen === SCREEN_TACTICS) drawTactics(career, state.mouse);
      else if (screen === SCREEN_UPGRADE) drawUpgrade(career);
      else if (screen === SCREEN_PLAY) {
        drawCrowd(t, m.crowdExcite); drawPitch(); drawPlayers(m, t); drawHud(m, career);
      } else if (screen === SCREEN_FULLTIME) drawFulltime(m, career, state.outcome);
      else if (screen === SCREEN_CHAMPIONS) drawChampions(career);
      else if (screen === SCREEN_ELIMINATED) drawEliminated(career);
    },
  };
}
