// Golden Boot — all painting. paint(ctx, st) draws one full 1280x720 frame
// from state alone (no DOM), so the same code renders in the browser and in
// the headless screenshot tool.
import { W, H, PITCH, CX, CY, GOAL_HALF, GOAL_DEPTH, BALL_R, TEAM, DIFFICULTIES } from './config.js';

const FONT = 'Arial, Helvetica, sans-serif';

// Deterministic crowd: fixed dots so every frame (and screenshot) matches.
const CROWD = (() => {
  let seed = 1234567;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const palette = ['#e8e3d8', '#c94f4f', '#4f79c9', '#e5c15c', '#7fb069', '#d8d8e8', '#b56576', '#f2f2f2'];
  const dots = [];
  for (let row = 0; row < 7; row++) {
    for (let x = 14; x < W - 10; x += 15) {
      if (rnd() < 0.12) continue;
      dots.push({ x: x + rnd() * 7, y: 16 + row * 13 + rnd() * 5, r: 3.4 + rnd() * 1.8, c: palette[(rnd() * palette.length) | 0], ph: rnd() * 6.28 });
    }
  }
  return dots;
})();

const ADS = ['GOLDEN BOOT', 'FIZZ COLA', 'TURBO TYRES', 'AZURE AIR', 'CRIMSON BANK', 'BOOT ROOM', 'NOODLE CO', 'STAR SPORTS'];

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'center', weight = 800) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function titleButtons() {
  return {
    diffs: DIFFICULTIES.map((d, i) => ({ x: CX - 252 + i * 176, y: 468, w: 160, h: 46, i })),
    kickoff: { x: CX - 150, y: 532, w: 300, h: 58 },
  };
}
export function rematchButton() { return { x: CX - 150, y: 556, w: 300, h: 56 }; }

function drawStadium(ctx, st) {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#101a33'); bg.addColorStop(0.2, '#16264a'); bg.addColorStop(1, '#0b1224');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

  // Stands with a bouncing crowd (they jump higher after a goal).
  ctx.fillStyle = '#1d2c52'; ctx.fillRect(0, 0, W, 112);
  ctx.fillStyle = '#26396b'; ctx.fillRect(0, 104, W, 10);
  const excitement = st.screen === 'goal' || st.screen === 'fulltime' ? 3.4 : 1.1;
  for (const d of CROWD) {
    const bounce = Math.abs(Math.sin(st.t * (2.2 + excitement) + d.ph)) * excitement * 1.6;
    ctx.fillStyle = d.c;
    ctx.beginPath(); ctx.arc(d.x, d.y - bounce, d.r, 0, 6.283); ctx.fill();
  }
  // Banners in the stand.
  ctx.fillStyle = 'rgba(16,26,51,0.88)'; rr(ctx, 56, 30, 300, 44, 8); ctx.fill();
  text(ctx, '★ AZURE ★', 206, 53, 30, '#7ec8ff');
  ctx.fillStyle = 'rgba(51,16,22,0.88)'; rr(ctx, W - 356, 30, 300, 44, 8); ctx.fill();
  text(ctx, '★ CRIMSON ★', W - 206, 53, 30, '#ff9aa5');
  // Floodlight glows.
  for (const fx of [70, W - 70]) {
    const glow = ctx.createRadialGradient(fx, 26, 4, fx, 26, 190);
    glow.addColorStop(0, 'rgba(255,250,210,0.55)'); glow.addColorStop(1, 'rgba(255,250,210,0)');
    ctx.fillStyle = glow; ctx.fillRect(fx - 200, 0, 400, 230);
    ctx.fillStyle = '#fff8d6';
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(fx - 18 + i * 12, 20, 4.5, 0, 6.283); ctx.fill(); }
  }

  // Ad boards around the pitch.
  const boardY = PITCH.t - 30;
  ADS.forEach((ad, i) => {
    const bw = (PITCH.r - PITCH.l + 72) / ADS.length;
    const x = PITCH.l - 36 + i * bw;
    ctx.fillStyle = i % 2 ? '#f4f1e6' : '#173a75';
    ctx.fillRect(x + 2, boardY, bw - 4, 24);
    text(ctx, ad, x + bw / 2, boardY + 13, 14, i % 2 ? '#173a75' : '#ffd23e');
  });
  ctx.fillStyle = '#0e2a18'; ctx.fillRect(0, PITCH.b + 8, W, H - PITCH.b);
  if (st.screen === 'title' || st.screen === 'fulltime') {
    text(ctx, 'GOLDEN BOOT ARENA  ·  AZURE vs CRIMSON  ·  TWO MINUTES, WINNER TAKES THE BOOT', CX, PITCH.b + 30, 15, 'rgba(255,255,255,0.55)', 'center', 700);
  }
}

function drawPitch(ctx) {
  const { l, r, t, b } = PITCH;
  // Mowing stripes.
  const stripes = 12, sw = (r - l) / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? '#2e9e4f' : '#35b259';
    ctx.fillRect(l + i * sw, t, sw + 1, b - t);
  }
  // Soft vignette so the centre pops.
  const vg = ctx.createRadialGradient(CX, CY, 240, CX, CY, 780);
  vg.addColorStop(0, 'rgba(255,255,220,0.10)'); vg.addColorStop(1, 'rgba(0,40,10,0.28)');
  ctx.fillStyle = vg; ctx.fillRect(l, t, r - l, b - t);

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(l, t, r - l, b - t);
  ctx.beginPath(); ctx.moveTo(CX, t); ctx.lineTo(CX, b); ctx.stroke();
  ctx.beginPath(); ctx.arc(CX, CY, 84, 0, 6.283); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(CX, CY, 4, 0, 6.283); ctx.fill();
  // Boxes, penalty spots, corner arcs.
  for (const side of [0, 1]) {
    const gx = side === 0 ? l : r, dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(gx, gx + dir * 150), CY - 150, 150, 300);
    ctx.strokeRect(Math.min(gx, gx + dir * 62), CY - 84, 62, 168);
    ctx.beginPath(); ctx.arc(gx + dir * 108, CY, 4, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.arc(gx + dir * 150, CY, 62, side === 0 ? -0.93 : Math.PI - 0.93, side === 0 ? 0.93 : Math.PI + 0.93); ctx.stroke();
  }
  for (const [cx, cy, a0] of [[l, t, 0], [r, t, Math.PI / 2], [r, b, Math.PI], [l, b, -Math.PI / 2]]) {
    ctx.beginPath(); ctx.arc(cx, cy, 18, a0, a0 + Math.PI / 2); ctx.stroke();
  }
  // Rebound boards hint on the touchlines.
  ctx.fillStyle = 'rgba(255,210,62,0.85)';
  ctx.fillRect(l - 4, t - 5, r - l + 8, 4);
  ctx.fillRect(l - 4, b + 1, r - l + 8, 4);
}

function drawGoal(ctx, side) {
  const gx = side === 0 ? PITCH.l : PITCH.r;
  const dir = side === 0 ? -1 : 1;
  const x0 = Math.min(gx, gx + dir * GOAL_DEPTH);
  // Net.
  ctx.fillStyle = 'rgba(240,248,255,0.20)';
  ctx.fillRect(x0, CY - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    ctx.beginPath(); ctx.moveTo(x0 + (GOAL_DEPTH / 5) * i, CY - GOAL_HALF); ctx.lineTo(x0 + (GOAL_DEPTH / 5) * i, CY + GOAL_HALF); ctx.stroke();
  }
  for (let i = 1; i < 8; i++) {
    const y = CY - GOAL_HALF + (GOAL_HALF * 2 / 8) * i;
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + GOAL_DEPTH, y); ctx.stroke();
  }
  // Frame + posts.
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5;
  ctx.strokeRect(x0, CY - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2);
  ctx.fillStyle = '#ff4757';
  for (const py of [CY - GOAL_HALF, CY + GOAL_HALF]) {
    ctx.beginPath(); ctx.arc(gx, py, 6, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(gx, py, 2.6, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#ff4757';
  }
}

function drawPlayer(ctx, st, p) {
  const team = TEAM[p.team];
  const isGK = p.role === 'GK';
  const shirt = isGK ? (p.team === 0 ? '#ffd23e' : '#2ee6a8') : team.shirt;
  const trim = isGK ? '#22262e' : team.shirt2;
  const run = Math.min(1, (p.moving || 0) / 240);
  const swing = Math.sin(p.phase) * 9 * run;
  const fx = Math.cos(p.face), fy = Math.sin(p.face);
  const px = -fy, py = fx; // perpendicular
  const diveLean = p.dive > 0 ? Math.sign(p.vy || 1) * 0.5 : 0;

  // Shadow.
  ctx.fillStyle = 'rgba(0,30,10,0.35)';
  ctx.beginPath(); ctx.ellipse(p.x + 3, p.y + 17, 17, 6.5, 0, 0, 6.283); ctx.fill();

  // Active-player marker.
  if (p === st.active && (st.screen === 'play')) {
    const pulse = 1 + Math.sin(st.t * 6) * 0.07;
    ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 15, 21 * pulse, 8.5 * pulse, 0, 0, 6.283); ctx.stroke();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(p.x - 8, p.y - 46); ctx.lineTo(p.x + 8, p.y - 46); ctx.lineTo(p.x, p.y - 34);
    ctx.closePath(); ctx.fill();
  }

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(1.14, 1.14);
  ctx.rotate(diveLean * 0.35);

  // Legs + boots (animated run cycle).
  for (const s of [-1, 1]) {
    const lx = px * 6.5 * s + fx * swing * s;
    const ly = 12 + py * 6.5 * s + fy * swing * s * 0.55;
    ctx.strokeStyle = team.skin; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px * 5 * s, 6); ctx.lineTo(lx, ly); ctx.stroke();
    ctx.strokeStyle = team.socks; ctx.lineWidth = 6.5;
    ctx.beginPath(); ctx.moveTo(lx * 0.82, ly * 0.82 + 2); ctx.lineTo(lx, ly); ctx.stroke();
    ctx.fillStyle = '#1c1f26';
    ctx.beginPath(); ctx.ellipse(lx + fx * 3, ly + 2, 6, 3.6, p.face, 0, 6.283); ctx.fill();
  }
  // Shorts.
  ctx.fillStyle = team.shorts;
  rr(ctx, -11, 0, 22, 13, 5); ctx.fill();
  // Arms: swinging, or thrown up in celebration / a keeper's dive.
  const celebrate = p.celebrate > 0;
  for (const s of [-1, 1]) {
    const ax = s * (celebrate ? 17 : 15);
    const ay = celebrate ? -26 - Math.abs(Math.sin(st.t * 9 + p.idx)) * 5 : -2 - swing * s * 0.7;
    ctx.strokeStyle = shirt; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(s * 10, -12); ctx.lineTo(ax, ay); ctx.stroke();
    ctx.fillStyle = team.skin;
    ctx.beginPath(); ctx.arc(ax, ay, 4, 0, 6.283); ctx.fill();
  }
  // Jersey torso with a chest stripe and number.
  ctx.fillStyle = shirt;
  rr(ctx, -14, -20, 28, 24, 9); ctx.fill();
  ctx.fillStyle = trim;
  ctx.fillRect(-14, -11, 28, 5);
  text(ctx, String(p.num), 0, -15.5, 13, isGK ? '#22262e' : '#ffffff');
  // Head + hair.
  ctx.fillStyle = team.skin;
  ctx.beginPath(); ctx.arc(0, -27, 8.6, 0, 6.283); ctx.fill();
  ctx.fillStyle = p.idx % 2 ? '#2b1c12' : '#101216';
  ctx.beginPath(); ctx.arc(0, -30, 8.2, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
  ctx.restore();
}

function drawBall(ctx, st) {
  const b = st.ball;
  for (const tr of st.trail) {
    ctx.fillStyle = `rgba(255,255,255,${tr.life * 0.9})`;
    ctx.beginPath(); ctx.arc(tr.x, tr.y, BALL_R * tr.life * 2.6, 0, 6.283); ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,30,10,0.35)';
  ctx.beginPath(); ctx.ellipse(b.x + 3, b.y + BALL_R + 3, BALL_R, 3.6, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(b.x, b.y, BALL_R, 0, 6.283); ctx.fill();
  ctx.strokeStyle = 'rgba(20,24,32,0.35)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(b.x, b.y, BALL_R, 0, 6.283); ctx.stroke();
  // Pentagon patches rolling with the spin.
  ctx.fillStyle = '#1c1f26';
  for (let i = 0; i < 5; i++) {
    const a = b.spin + (i / 5) * 6.283;
    const px = b.x + Math.cos(a) * BALL_R * 0.62, py = b.y + Math.sin(a) * BALL_R * 0.62;
    ctx.beginPath(); ctx.arc(px, py, 2.7, 0, 6.283); ctx.fill();
  }
  ctx.beginPath(); ctx.arc(b.x, b.y, 3.1, 0, 6.283); ctx.fill();
}

function drawHUD(ctx, st) {
  // Scoreboard pill, top centre over the stands.
  const mm = Math.floor(st.clock / 60), ss = Math.floor(st.clock % 60);
  const clock = `${mm}:${String(ss).padStart(2, '0')}`;
  const urgent = st.clock <= 15 && st.screen === 'play';
  ctx.fillStyle = 'rgba(10,16,32,0.92)';
  rr(ctx, CX - 215, 14, 430, 56, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,62,0.8)'; ctx.lineWidth = 2;
  rr(ctx, CX - 215, 14, 430, 56, 14); ctx.stroke();
  ctx.fillStyle = TEAM[0].shirt; rr(ctx, CX - 202, 24, 104, 36, 9); ctx.fill();
  text(ctx, TEAM[0].short, CX - 150, 43, 24, '#fff');
  text(ctx, `${st.score[0]} — ${st.score[1]}`, CX, 43, 36, '#ffffff');
  ctx.fillStyle = TEAM[1].shirt; rr(ctx, CX + 98, 24, 104, 36, 9); ctx.fill();
  text(ctx, TEAM[1].short, CX + 150, 43, 24, '#fff');
  ctx.fillStyle = urgent && Math.sin(st.t * 8) > 0 ? '#ff4757' : 'rgba(10,16,32,0.92)';
  rr(ctx, CX - 84, 74, 168, 32, 9); ctx.fill();
  text(ctx, `${clock}  ·  ${DIFFICULTIES[st.diff].name}`, CX, 91, 21, urgent ? '#ffffff' : '#ffd23e');
  if (st.muted) text(ctx, 'MUTED (M)', CX - 262, 43, 15, 'rgba(255,255,255,0.6)', 'right', 700);

  if (st.screen === 'play' || st.screen === 'goal') {
    // Stamina + shot charge, bottom-left / above the active player.
    ctx.fillStyle = 'rgba(10,16,32,0.75)'; rr(ctx, 22, H - 44, 190, 30, 9); ctx.fill();
    text(ctx, 'SPRINT', 34, H - 28, 13, '#cfe3ff', 'left', 700);
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; rr(ctx, 92, H - 35, 108, 13, 6); ctx.fill();
    ctx.fillStyle = st.stamina > 0.25 ? '#2ee6a8' : '#ff4757';
    if (st.stamina > 0.01) { rr(ctx, 92, H - 35, 108 * st.stamina, 13, 6); ctx.fill(); }
    text(ctx, 'WASD move · SHIFT sprint · SPACE tap pass / hold shoot · E tackle/switch · P pause', W - 22, H - 28, 14.5, 'rgba(255,255,255,0.78)', 'right', 600);
  }
  if (st.charging && st.active) {
    const p = st.active, w = 64;
    ctx.fillStyle = 'rgba(10,16,32,0.8)'; rr(ctx, p.x - w / 2 - 3, p.y - 66, w + 6, 14, 7); ctx.fill();
    const c = st.charge;
    ctx.fillStyle = c < 0.16 ? '#2ee6a8' : c < 0.82 ? '#ffd23e' : '#ff4757';
    rr(ctx, p.x - w / 2, p.y - 63, w * c, 8, 4); ctx.fill();
    text(ctx, c < 0.16 ? 'PASS' : c < 0.82 ? 'SHOOT!' : 'OVERHIT!', p.x, p.y - 78, 14, '#ffffff');
  }
  if (st.kickoffT > 0.15 && st.screen === 'play') {
    text(ctx, st.kickoffTeam === 0 ? 'YOUR BALL — GO!' : 'CRIMSON TO KICK OFF', CX, CY - 120, 30, '#ffffff');
  }
  if (st.bannerT > 0 && st.screen !== 'goal') {
    const a = Math.min(1, st.bannerT / 0.35);
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(10,16,32,0.82)';
    const w = Math.max(300, st.banner.length * 21);
    rr(ctx, CX - w / 2, 116, w, 48, 12); ctx.fill();
    text(ctx, st.banner, CX, 141, 28, '#ffd23e');
    ctx.globalAlpha = 1;
  }
}

function drawTitle(ctx, st) {
  ctx.fillStyle = 'rgba(6,10,22,0.52)'; ctx.fillRect(0, 0, W, H);
  // Trophy-ish boot emblem.
  ctx.save(); ctx.translate(CX, 196);
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.moveTo(-16, -34); ctx.lineTo(10, -34); ctx.lineTo(14, 6); ctx.lineTo(44, 16);
  ctx.quadraticCurveTo(58, 21, 56, 32); ctx.lineTo(54, 38); ctx.lineTo(-18, 38);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e0a81e';
  for (let i = 0; i < 5; i++) ctx.fillRect(-14 + i * 15, 38, 8, 9);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(38, -22, 13, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#1c1f26'; ctx.beginPath(); ctx.arc(38, -22, 4.4, 0, 6.283); ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 5;
  text(ctx, 'GOLDEN BOOT', CX, 292, 92, '#ffd23e', 'center', 900);
  ctx.restore();
  text(ctx, '5-a-side arena soccer · Azure (you, attacking right) vs Crimson · two minutes on the clock', CX, 348, 21, '#eaf2ff', 'center', 600);
  text(ctx, 'Boards keep the ball live — only goals stop play. Tap SPACE to pass, hold it to shoot.', CX, 378, 19, 'rgba(234,242,255,0.85)', 'center', 600);

  const btns = titleButtons();
  text(ctx, 'DIFFICULTY  (← → or click)', CX, 440, 16, '#ffd23e', 'center', 700);
  for (const b of btns.diffs) {
    const sel = st.diff === b.i;
    ctx.fillStyle = sel ? '#ffd23e' : 'rgba(16,26,51,0.9)';
    rr(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
    ctx.strokeStyle = sel ? '#ffffff' : 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2;
    rr(ctx, b.x, b.y, b.w, b.h, 12); ctx.stroke();
    text(ctx, DIFFICULTIES[b.i].name, b.x + b.w / 2, b.y + b.h / 2 + 1, 21, sel ? '#173a75' : '#eaf2ff');
  }
  const k = btns.kickoff;
  ctx.fillStyle = '#2e9e4f'; rr(ctx, k.x, k.y, k.w, k.h, 14); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; rr(ctx, k.x, k.y, k.w, k.h, 14); ctx.stroke();
  text(ctx, '▶  KICK OFF  (Enter)', CX, k.y + k.h / 2 + 1, 27, '#ffffff');
  text(ctx, 'WASD / arrows move · SHIFT sprint · SPACE tap pass, hold shoot · E tackle or switch · P pause · M mute', CX, 632, 17.5, '#ffffff', 'center', 600);
  if (st.best) text(ctx, st.best, CX, 662, 16, 'rgba(255,210,62,0.9)', 'center', 600);
}

function drawGoalOverlay(ctx, st) {
  const team = st.lastScorerTeam;
  const pop = 1 + Math.max(0, st.goalT - 2.2) * 0.9;
  ctx.save(); ctx.translate(CX, CY - 96); ctx.scale(pop, pop);
  ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 6;
  text(ctx, 'GOAL!', 0, 0, 118, team === 0 ? '#ffd23e' : '#ff8a5c', 'center', 900);
  ctx.restore();
  text(ctx, `${TEAM[0].name} ${st.score[0]} — ${st.score[1]} ${TEAM[1].name}`, CX, CY - 18, 40, '#ffffff');
  if (st.scorer) text(ctx, `Scored by No. ${st.scorer.num} (${st.scorer.role})`, CX, CY + 22, 22, 'rgba(255,255,255,0.92)', 'center', 600);
}

function drawFulltime(ctx, st) {
  ctx.fillStyle = 'rgba(6,10,22,0.58)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(12,20,40,0.94)'; rr(ctx, CX - 330, 128, 660, 500, 22); ctx.fill();
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3; rr(ctx, CX - 330, 128, 660, 500, 22); ctx.stroke();
  text(ctx, 'FULL TIME', CX, 182, 54, '#ffd23e', 'center', 900);
  text(ctx, st.result, CX, 232, 27, '#ffffff');
  text(ctx, `${TEAM[0].short}  ${st.score[0]} — ${st.score[1]}  ${TEAM[1].short}`, CX, 292, 64, '#ffffff', 'center', 900);
  const possTotal = Math.max(1, st.stats.poss[0] + st.stats.poss[1]);
  const rows = [
    ['Shots', st.stats.shots[0], st.stats.shots[1]],
    ['Passes', st.stats.passes[0], st.stats.passes[1]],
    ['Saves', st.stats.saves[0], st.stats.saves[1]],
    ['Possession', `${Math.round(st.stats.poss[0] / possTotal * 100)}%`, `${Math.round(st.stats.poss[1] / possTotal * 100)}%`],
  ];
  rows.forEach(([label, a, b], i) => {
    const y = 356 + i * 42;
    if (i % 2 === 0) { ctx.fillStyle = 'rgba(255,255,255,0.06)'; rr(ctx, CX - 280, y - 19, 560, 38, 9); ctx.fill(); }
    text(ctx, String(a), CX - 190, y, 24, '#7ec8ff');
    text(ctx, label.toUpperCase(), CX, y, 19, 'rgba(255,255,255,0.85)', 'center', 700);
    text(ctx, String(b), CX + 190, y, 24, '#ff9aa5');
  });
  const btn = rematchButton();
  ctx.fillStyle = '#2e9e4f'; rr(ctx, btn.x, btn.y, btn.w, btn.h, 14); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; rr(ctx, btn.x, btn.y, btn.w, btn.h, 14); ctx.stroke();
  text(ctx, '↻  REMATCH  (R)', CX, btn.y + btn.h / 2 + 1, 26, '#ffffff');
}

export function paint(ctx, st) {
  ctx.save();
  if (st.shake > 0) {
    ctx.translate((Math.sin(st.t * 91) * st.shake), (Math.cos(st.t * 83) * st.shake));
  }
  drawStadium(ctx, st);
  drawPitch(ctx);
  drawGoal(ctx, 0); drawGoal(ctx, 1);
  for (const p of st.puffs) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, p.life * 1.6);
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const sorted = st.players.slice().sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, st, p);
  drawBall(ctx, st);
  for (const c of st.confetti) {
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot);
    ctx.fillStyle = c.color; ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.restore();
  }
  ctx.restore();

  drawHUD(ctx, st);
  if (st.screen === 'title') drawTitle(ctx, st);
  else if (st.screen === 'goal') drawGoalOverlay(ctx, st);
  else if (st.screen === 'fulltime') drawFulltime(ctx, st);
  else if (st.screen === 'paused') {
    ctx.fillStyle = 'rgba(6,10,22,0.55)'; ctx.fillRect(0, 0, W, H);
    text(ctx, 'PAUSED', CX, CY - 30, 64, '#ffffff', 'center', 900);
    text(ctx, 'P or Esc to resume · R to restart the match', CX, CY + 26, 21, '#eaf2ff', 'center', 600);
  }
}
