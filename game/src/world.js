// Golden Boot — match simulation: players, ball physics, team AI, goals.
// Pure logic, no DOM: main.js feeds it input, render.js paints the state,
// shots.js stages frozen states, and sound.js drains st.events.
import {
  PITCH, CX, CY, GOAL_HALF, POST_R, MATCH_SECONDS, BALL_R, PLAYER_R,
  TEAM, FORMATION, DIFFICULTIES, PLAYER_SPEED, SPRINT_SPEED,
} from './config.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const len = (x, y) => Math.hypot(x, y) || 1;

export function homeSpot(team, i) {
  const f = FORMATION[i];
  const fx = team === 0 ? f.fx : 1 - f.fx;
  return { x: PITCH.l + fx * (PITCH.r - PITCH.l), y: PITCH.t + f.fy * (PITCH.b - PITCH.t) };
}

export function createState(rng = Math.random) {
  const st = {
    rng, screen: 'title', t: 0, diff: 1,
    score: [0, 0], clock: MATCH_SECONDS,
    players: [], ball: { x: CX, y: CY, vx: 0, vy: 0, owner: null, spin: 0 },
    active: null, charge: 0, charging: false, stamina: 1,
    stats: { shots: [0, 0], passes: [0, 0], poss: [0, 0], saves: [0, 0] },
    events: [], confetti: [], puffs: [], trail: [],
    goalT: 0, scorer: null, kickoffT: 0, kickoffTeam: 0,
    banner: '', bannerT: 0, shake: 0, muted: false, result: '',
    cpuThink: 0, cpuPlan: null, lastScorerTeam: -1,
  };
  for (let team = 0; team < 2; team++) {
    FORMATION.forEach((f, i) => {
      const home = homeSpot(team, i);
      st.players.push({
        team, idx: i, role: f.role, num: f.num,
        x: home.x, y: home.y, vx: 0, vy: 0, home,
        face: team === 0 ? 0 : Math.PI, phase: rng() * 6.28,
        cooldown: 0, lunge: 0, stumble: 0, dive: 0, celebrate: 0, speedMul: 0.94 + rng() * 0.12,
      });
    });
  }
  st.active = st.players[4]; // your striker
  return st;
}

export function teamPlayers(st, team) { return st.players.filter((p) => p.team === team); }
export function goalX(team) { return team === 0 ? PITCH.r : PITCH.l; } // goal a team attacks

export function kickoff(st, teamWithBall) {
  for (const p of st.players) {
    const h = homeSpot(p.team, p.idx);
    p.x = h.x; p.y = h.y; p.vx = 0; p.vy = 0; p.lunge = 0; p.stumble = 0; p.dive = 0; p.celebrate = 0;
    p.face = p.team === 0 ? 0 : Math.PI;
  }
  const taker = teamPlayers(st, teamWithBall)[4];
  taker.x = CX - TEAM[teamWithBall].dir * 26; taker.y = CY;
  st.ball.x = CX; st.ball.y = CY; st.ball.vx = 0; st.ball.vy = 0;
  st.ball.owner = taker;
  st.active = teamWithBall === 0 ? taker : teamPlayers(st, 0)[3];
  st.charge = 0; st.charging = false; st.kickoffT = 0.9; st.kickoffTeam = teamWithBall;
  st.screen = 'play';
  st.events.push('whistle');
}

export function startMatch(st) {
  st.score = [0, 0]; st.clock = MATCH_SECONDS; st.stamina = 1;
  st.stats = { shots: [0, 0], passes: [0, 0], poss: [0, 0], saves: [0, 0] };
  st.confetti = []; st.puffs = []; st.lastScorerTeam = -1;
  kickoff(st, 0);
  showBanner(st, 'KICK OFF!');
}

export function showBanner(st, text, secs = 1.4) { st.banner = text; st.bannerT = secs; }

function puff(st, x, y, n = 6, color = 'rgba(255,255,255,0.5)') {
  for (let i = 0; i < n; i++) {
    const a = st.rng() * 6.283, s = 20 + st.rng() * 60;
    st.puffs.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 14, life: 0.45 + st.rng() * 0.3, r: 3 + st.rng() * 5, color });
  }
}

function burstConfetti(st, team) {
  const colors = team === 0 ? ['#2470e0', '#ffffff', '#ffd23e', '#7ec8ff'] : ['#d92b3a', '#ffd23e', '#ffffff', '#ff8a5c'];
  for (let i = 0; i < 160; i++) {
    st.confetti.push({
      x: CX + (st.rng() - 0.5) * 900, y: -20 - st.rng() * 260,
      vx: (st.rng() - 0.5) * 90, vy: 90 + st.rng() * 150,
      rot: st.rng() * 6.28, vr: (st.rng() - 0.5) * 12,
      w: 6 + st.rng() * 7, h: 3 + st.rng() * 5,
      color: colors[(st.rng() * colors.length) | 0], life: 3.4,
    });
  }
}

// ---------- player actions ----------

export function switchPlayer(st) {
  const mates = teamPlayers(st, 0).filter((p) => p.role !== 'GK');
  const sorted = mates.slice().sort((a, b) => dist(a, st.ball) - dist(b, st.ball));
  const next = sorted.find((p) => p !== st.active) || sorted[0];
  if (next && next !== st.active) { st.active = next; st.events.push('switch'); }
}

export function tackleOrSwitch(st) {
  const me = st.active, owner = st.ball.owner;
  if (owner && owner.team === 1 && dist(me, owner) < 120 && me.cooldown <= 0) {
    // Lunge at the carrier: win it clean if close, stumble if you whiff.
    const d = len(owner.x - me.x, owner.y - me.y);
    me.vx = ((owner.x - me.x) / d) * 460; me.vy = ((owner.y - me.y) / d) * 460;
    me.face = Math.atan2(owner.y - me.y, owner.x - me.x);
    me.lunge = 0.22; me.cooldown = 0.85;
    puff(st, me.x, me.y + 12, 5, 'rgba(190,230,170,0.55)');
    st.events.push('tackle');
  } else {
    switchPlayer(st);
  }
}

function kickBall(st, from, angle, power, kind) {
  st.ball.owner = null;
  st.ball.vx = Math.cos(angle) * power;
  st.ball.vy = Math.sin(angle) * power;
  st.ball.x = from.x + Math.cos(angle) * (PLAYER_R + BALL_R + 2);
  st.ball.y = from.y + Math.sin(angle) * (PLAYER_R + BALL_R + 2);
  from.cooldown = Math.max(from.cooldown, 0.35);
  puff(st, st.ball.x, st.ball.y, kind === 'shot' ? 8 : 4);
  st.events.push(kind === 'shot' ? 'kick' : 'pass');
}

/** Tap = pass to the best-placed team-mate; hold = charged shot. Called on release. */
export function releaseKick(st, input) {
  const me = st.active;
  if (!me || st.ball.owner !== me || st.screen !== 'play') { st.charge = 0; st.charging = false; return; }
  const charge = st.charge;
  st.charge = 0; st.charging = false;
  const aimX = input.x, aimY = input.y;
  const aiming = Math.hypot(aimX, aimY) > 0.25;

  if (charge < 0.16) {
    // Pass: pick the team-mate best aligned with the aim (or facing).
    const ax = aiming ? aimX : Math.cos(me.face), ay = aiming ? aimY : Math.sin(me.face);
    let best = null, bestScore = -1e9;
    for (const mate of teamPlayers(st, 0)) {
      if (mate === me || mate.role === 'GK') continue;
      const dx = mate.x - me.x, dy = mate.y - me.y, d = len(dx, dy);
      const align = (dx / d) * ax + (dy / d) * ay;
      const score = align * 2.2 - d / 900 + (mate.x > me.x ? 0.25 : 0);
      if (score > bestScore) { bestScore = score; best = mate; }
    }
    if (best) {
      const lead = 0.32;
      const tx = best.x + best.vx * lead, ty = best.y + best.vy * lead;
      const angle = Math.atan2(ty - me.y, tx - me.x);
      const power = clamp(dist(me, best) * 1.55, 330, 640);
      st.stats.passes[0]++;
      kickBall(st, me, angle, power, 'pass');
      st.active = best; // you take over the receiver
    }
    return;
  }

  // Shot: aim with the stick, else pick the far corner from their keeper.
  let angle;
  if (aiming) {
    angle = Math.atan2(aimY, aimX);
  } else {
    const gk = teamPlayers(st, 1)[0];
    const cornerY = CY + (gk.y < CY ? GOAL_HALF - 16 : -(GOAL_HALF - 16));
    angle = Math.atan2(cornerY - me.y, PITCH.r - me.x);
  }
  const overhit = Math.max(0, charge - 0.82) / 0.18;
  angle += (st.rng() - 0.5) * (0.03 + overhit * 0.22);
  const power = 540 + charge * 560;
  st.stats.shots[0]++;
  kickBall(st, me, angle, power, 'shot');
  if (charge > 0.75) st.shake = Math.max(st.shake, 3);
}

// ---------- AI ----------

function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
  if (d < 4) { p.vx *= 0.8; p.vy *= 0.8; return; }
  const s = Math.min(speed, d / Math.max(dt, 0.001));
  p.vx = (dx / d) * s; p.vy = (dy / d) * s;
  p.face = Math.atan2(dy, dx);
}

function keeperAI(st, gk, dt) {
  const ball = st.ball;
  const ownGoalX = gk.team === 0 ? PITCH.l : PITCH.r;
  const dirOut = gk.team === 0 ? 1 : -1;
  if (ball.owner === gk) {
    // Distribute to the most open team-mate.
    gk.distribute = (gk.distribute || 0) + dt;
    moveToward(gk, ownGoalX + dirOut * 46, CY, 120, dt);
    if (gk.distribute > 0.8) {
      gk.distribute = 0;
      const mates = teamPlayers(st, gk.team).filter((p) => p.role !== 'GK');
      const target = mates.sort((a, b) => dist(b, gk) - dist(a, gk))[0];
      const angle = Math.atan2(target.y - gk.y, target.x - gk.x) + (st.rng() - 0.5) * 0.08;
      st.stats.passes[gk.team]++;
      kickBall(st, gk, angle, clamp(dist(gk, target) * 1.5, 380, 700), 'pass');
      if (gk.team === 0) st.active = target;
    }
    return;
  }
  gk.distribute = 0;
  const diff = DIFFICULTIES[st.diff];
  const skill = gk.team === 1 ? diff.gk : 0.72;
  // Track the ball's line to goal; rush a loose ball that is close.
  const ballDistX = Math.abs(ball.x - ownGoalX);
  let tx = ownGoalX + dirOut * clamp(ballDistX * 0.16, 14, 74);
  let ty = CY + clamp((ball.y - CY) * 0.72, -GOAL_HALF + 8, GOAL_HALF - 8);
  const shotIncoming = !ball.owner && Math.sign(ball.vx) === -dirOut && Math.abs(ball.vx) > 380 && ballDistX < 420;
  if (shotIncoming) {
    const tHit = ballDistX / Math.max(1, Math.abs(ball.vx));
    const predicted = clamp(ball.y + ball.vy * tHit, CY - GOAL_HALF - 6, CY + GOAL_HALF + 6);
    ty = gk.y + (predicted - gk.y) * (0.4 + skill * 0.55); // keepers read it late
    tx = ownGoalX + dirOut * 22;
    if (Math.abs(ty - gk.y) > 26) gk.dive = 0.45;
  } else if (!ball.owner && dist(gk, ball) < 130 && Math.hypot(ball.vx, ball.vy) < 300) {
    tx = ball.x; ty = ball.y;
  }
  const speed = shotIncoming ? 250 + skill * 190 : 240;
  moveToward(gk, tx, ty, speed, dt);
}

function cpuCarrierAI(st, carrier, dt) {
  const diff = DIFFICULTIES[st.diff];
  st.cpuThink -= dt;
  const gx = PITCH.l, gy = CY; // Crimson attacks the left goal
  const dGoal = Math.hypot(carrier.x - gx, carrier.y - gy);
  const nearestDef = teamPlayers(st, 0).filter((p) => p.role !== 'GK')
    .sort((a, b) => dist(a, carrier) - dist(b, carrier))[0];
  const pressured = nearestDef && dist(nearestDef, carrier) < 105;

  if (st.cpuThink <= 0) {
    st.cpuThink = diff.react;
    if (dGoal < 370 && (st.rng() < 0.82 || pressured)) st.cpuPlan = 'shoot';
    else if (pressured && st.rng() < 0.55) st.cpuPlan = 'pass';
    else st.cpuPlan = 'dribble';
  }
  if (st.cpuPlan === 'shoot' && carrier.cooldown <= 0) {
    const gk = teamPlayers(st, 0)[0];
    const cornerY = CY + (gk.y < CY ? GOAL_HALF - 14 : -(GOAL_HALF - 14));
    const angle = Math.atan2(cornerY - carrier.y, gx - carrier.x) + (st.rng() - 0.5) * diff.shotErr;
    st.stats.shots[1]++;
    kickBall(st, carrier, angle, 720 + st.rng() * 320, 'shot');
    st.cpuPlan = null;
    return;
  }
  if (st.cpuPlan === 'pass' && carrier.cooldown <= 0) {
    const mates = teamPlayers(st, 1).filter((p) => p !== carrier && p.role !== 'GK');
    const target = mates.sort((a, b) => (a.home.x + dist(a, carrier) * 0.4) - (b.home.x + dist(b, carrier) * 0.4))[0];
    const angle = Math.atan2(target.y - carrier.y, target.x - carrier.x) + (st.rng() - 0.5) * diff.passErr;
    st.stats.passes[1]++;
    kickBall(st, carrier, angle, clamp(dist(carrier, target) * 1.55, 340, 640), 'pass');
    st.cpuPlan = null;
    return;
  }
  // Dribble: head for goal, veer away from the nearest defender.
  let tx = gx + 60, ty = CY + clamp((carrier.y - CY) * 0.4, -90, 90);
  if (nearestDef && dist(nearestDef, carrier) < 130) {
    ty += carrier.y < nearestDef.y ? -120 : 120;
    tx -= 30;
  }
  moveToward(carrier, tx, ty, diff.cpuSpeed * 1.03 * carrier.speedMul, dt);
}

function azureCarrierAI(st, carrier, dt) {
  // A team-mate who won the ball: carry it a few strides, then find you
  // (or the most open man) so the attack keeps flowing.
  carrier.holdT = (carrier.holdT || 0) + dt;
  const nearestOpp = teamPlayers(st, 1).filter((p) => p.role !== 'GK')
    .sort((a, b) => dist(a, carrier) - dist(b, carrier))[0];
  const pressured = nearestOpp && dist(nearestOpp, carrier) < 95;
  if ((carrier.holdT > 0.55 || pressured) && carrier.cooldown <= 0) {
    carrier.holdT = 0;
    const mates = teamPlayers(st, 0).filter((p) => p !== carrier && p.role !== 'GK');
    const target = mates.sort((a, b) => (b.x - dist(b, carrier) * 0.35) - (a.x - dist(a, carrier) * 0.35))[0];
    const angle = Math.atan2(target.y - carrier.y, target.x - carrier.x);
    st.stats.passes[0]++;
    kickBall(st, carrier, angle, clamp(dist(carrier, target) * 1.55, 340, 640), 'pass');
    st.active = target;
    return;
  }
  moveToward(carrier, Math.min(carrier.x + 260, PITCH.r - 140), CY + clamp((carrier.y - CY) * 0.5, -110, 110), 222, dt);
}

function outfieldAI(st, p, dt) {
  const ball = st.ball, diff = DIFFICULTIES[st.diff];
  const owner = ball.owner;
  const myTeamHas = owner && owner.team === p.team;
  const oppHas = owner && owner.team !== p.team;
  // Formation spot, shifted toward the ball so the team moves as a block.
  const shiftX = (ball.x - CX) * 0.34, shiftY = (ball.y - CY) * 0.22;
  let tx = clamp(p.home.x + shiftX, PITCH.l + 24, PITCH.r - 24);
  let ty = clamp(p.home.y + shiftY, PITCH.t + 24, PITCH.b - 24);
  let speed = (p.team === 1 ? diff.cpuSpeed : 228) * p.speedMul;

  if (!owner) {
    // Loose ball: the closest outfielder on each side goes for it.
    const mates = teamPlayers(st, p.team).filter((q) => q.role !== 'GK');
    const closest = mates.sort((a, b) => dist(a, ball) - dist(b, ball))[0];
    if (closest === p && !(p.team === 0 && p === st.active)) {
      const lead = clamp(dist(p, ball) / 700, 0, 0.4);
      tx = ball.x + ball.vx * lead; ty = ball.y + ball.vy * lead;
      speed *= 1.18;
    }
  } else if (oppHas) {
    const mates = teamPlayers(st, p.team).filter((q) => q.role !== 'GK' && !(p.team === 0 && q === st.active));
    const byDist = mates.sort((a, b) => dist(a, owner) - dist(b, owner));
    const rank = byDist.indexOf(p);
    const pressers = p.team === 1 ? (diff.press > 0.8 ? 2 : 1) : 1;
    if (rank >= 0 && rank < pressers) {
      // Press the carrier, goal-side.
      const gx = p.team === 0 ? PITCH.l : PITCH.r;
      tx = owner.x + Math.sign(gx - owner.x) * 30;
      ty = owner.y + clamp(CY - owner.y, -1, 1) * 8;
      speed *= p.team === 1 ? 0.92 + diff.press * 0.22 : 0.98;
      // Tackle attempt when in range (your AI team-mates are gentler).
      if (dist(p, owner) < 47 && p.cooldown <= 0) {
        p.cooldown = p.team === 1 ? 0.9 : 1.2; p.lunge = 0.2;
        if (st.rng() < (p.team === 1 ? diff.tackle : 0.42)) {
          ball.owner = p; st.events.push('tackle');
          puff(st, owner.x, owner.y + 10, 6, 'rgba(190,230,170,0.55)');
        } else { p.stumble = 0.55; }
      }
    } else {
      // Drop goal-side of your spot.
      tx += (p.team === 0 ? -46 : 46);
    }
  } else if (myTeamHas && owner !== p) {
    // Support: push up and offer an angle.
    tx += TEAM[p.team].dir * (p.role === 'FW' ? 90 : 55);
    ty += (p.home.y < CY ? -1 : 1) * 36;
  }
  if (p.team === 0 && p === st.active && owner !== p && !(!owner)) {
    // The controlled player is yours; AI only helps when the ball is loose
    // and you are not already chasing (handled above by exclusion).
    if (oppHas || myTeamHas) { p.vx *= 0.85; p.vy *= 0.85; return; }
  }
  moveToward(p, tx, ty, speed, dt);
}

// ---------- ball & collisions ----------

function goalScored(st, team) {
  st.score[team]++;
  st.lastScorerTeam = team;
  st.screen = 'goal'; st.goalT = 2.6; st.shake = 6;
  st.scorer = st.scorer || teamPlayers(st, team)[4];
  for (const p of teamPlayers(st, team)) p.celebrate = 2.4;
  burstConfetti(st, team);
  st.events.push('goal', 'cheer');
  showBanner(st, team === 0 ? 'GOAL! AZURE SCORE!' : 'GOAL — CRIMSON SCORE', 2.4);
}

function ballPhysics(st, dt) {
  const ball = st.ball;
  if (ball.owner) {
    const o = ball.owner;
    const sprinting = o === st.active && st.sprinting;
    const ahead = sprinting ? 36 : 24;
    const tx = o.x + Math.cos(o.face) * ahead;
    const ty = o.y + Math.sin(o.face) * ahead;
    const k = 1 - Math.exp(-14 * dt);
    ball.x += (tx - ball.x) * k;
    ball.y += (ty - ball.y) * k;
    ball.vx = o.vx; ball.vy = o.vy;
    ball.spin += Math.hypot(o.vx, o.vy) * dt / BALL_R;
    return;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const fr = Math.exp(-0.85 * dt);
  ball.vx *= fr; ball.vy *= fr;
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt / BALL_R;
  if (Math.hypot(ball.vx, ball.vy) > 260) {
    st.trail.push({ x: ball.x, y: ball.y, life: 0.22 });
    if (st.trail.length > 26) st.trail.shift();
  }

  // Posts.
  for (const px of [PITCH.l, PITCH.r]) {
    for (const py of [CY - GOAL_HALF, CY + GOAL_HALF]) {
      const dx = ball.x - px, dy = ball.y - py, d = Math.hypot(dx, dy);
      if (d < POST_R + BALL_R && d > 0.01) {
        const nx = dx / d, ny = dy / d;
        ball.x = px + nx * (POST_R + BALL_R);
        ball.y = py + ny * (POST_R + BALL_R);
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx; ball.vy -= 2 * dot * ny;
          ball.vx *= 0.78; ball.vy *= 0.78;
          st.events.push('post'); st.shake = Math.max(st.shake, 2.5);
          puff(st, px, py, 4, 'rgba(255,255,255,0.7)');
        }
      }
    }
  }

  // Goals and rebound boards.
  const inMouth = Math.abs(ball.y - CY) < GOAL_HALF - 2;
  if (ball.x < PITCH.l - BALL_R * 0.4 && inMouth && st.screen === 'play') { st.scorer = st.lastKicker; goalScored(st, 1); return; }
  if (ball.x > PITCH.r + BALL_R * 0.4 && inMouth && st.screen === 'play') { st.scorer = st.lastKicker; goalScored(st, 0); return; }
  if (ball.y < PITCH.t + BALL_R) { ball.y = PITCH.t + BALL_R; ball.vy = Math.abs(ball.vy) * 0.74; st.events.push('board'); }
  if (ball.y > PITCH.b - BALL_R) { ball.y = PITCH.b - BALL_R; ball.vy = -Math.abs(ball.vy) * 0.74; st.events.push('board'); }
  if (!inMouth) {
    if (ball.x < PITCH.l + BALL_R) { ball.x = PITCH.l + BALL_R; ball.vx = Math.abs(ball.vx) * 0.74; st.events.push('board'); }
    if (ball.x > PITCH.r - BALL_R) { ball.x = PITCH.r - BALL_R; ball.vx = -Math.abs(ball.vx) * 0.74; st.events.push('board'); }
  } else {
    // Inside the net: settle.
    ball.vx *= Math.exp(-6 * dt); ball.vy *= Math.exp(-6 * dt);
    ball.x = clamp(ball.x, PITCH.l - 34, PITCH.r + 34);
  }

  // Pickups, interceptions and saves.
  const speed = Math.hypot(ball.vx, ball.vy);
  for (const p of st.players) {
    if (p.cooldown > 0.28) continue; // just kicked it
    const d = dist(p, ball);
    const reach = p.role === 'GK' ? 30 : 25;
    if (d > reach) continue;
    if (p.role === 'GK' && speed > 430) {
      // A real shot: catch it if it is close to the body, parry otherwise.
      const skill = p.team === 1 ? DIFFICULTIES[st.diff].gk : 0.72;
      if (d < 12 + skill * 8) {
        ball.owner = p; ball.vx = 0; ball.vy = 0;
        st.stats.saves[p.team]++; st.events.push('save');
        showBanner(st, p.team === 0 ? 'SAVED BY YOUR KEEPER!' : 'SAVED! SO CLOSE…', 1.1);
      } else {
        const away = p.team === 0 ? 1 : -1;
        ball.vx = away * (260 + st.rng() * 180);
        ball.vy = (ball.y < CY ? -1 : 1) * (300 + st.rng() * 260);
        p.dive = 0.5; p.cooldown = 0.5;
        st.stats.saves[p.team]++; st.events.push('save');
        showBanner(st, 'PARRIED AWAY!', 1.0);
        puff(st, ball.x, ball.y, 7);
      }
      return;
    }
    const controllable = st.lastKicker && st.lastKicker.team === p.team ? 700 : 430;
    if (speed < controllable || p.role === 'GK') {
      ball.owner = p;
      if (p.team === 0 && p.role !== 'GK') st.active = p;
      if (speed > 300) puff(st, ball.x, ball.y, 4);
      return;
    }
    // Too hot to control: deflect off the body.
    const nx = (ball.x - p.x) / (d || 1), ny = (ball.y - p.y) / (d || 1);
    ball.vx = nx * speed * 0.42; ball.vy = ny * speed * 0.42;
    p.cooldown = 0.3;
    return;
  }
}

// ---------- main update ----------

export function update(st, dt, input) {
  st.t += dt;
  st.bannerT = Math.max(0, st.bannerT - dt);
  st.shake = Math.max(0, st.shake - dt * 14);
  for (const c of st.confetti) {
    c.x += c.vx * dt + Math.sin(st.t * 3 + c.rot) * 26 * dt;
    c.y += c.vy * dt; c.rot += c.vr * dt; c.life -= dt;
  }
  st.confetti = st.confetti.filter((c) => c.life > 0 && c.y < H_FALL);
  for (const p of st.puffs) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  st.puffs = st.puffs.filter((p) => p.life > 0);
  for (const tr of st.trail) tr.life -= dt;
  st.trail = st.trail.filter((tr) => tr.life > 0);

  if (st.screen === 'title' || st.screen === 'paused' || st.screen === 'fulltime') {
    idleCelebration(st, dt);
    return;
  }

  if (st.screen === 'goal') {
    st.goalT -= dt;
    idleCelebration(st, dt);
    ballPhysics(st, dt);
    if (st.goalT <= 0) {
      if (st.clock <= 0) finishMatch(st);
      else kickoff(st, 1 - st.lastScorerTeam);
    }
    return;
  }

  // play
  if (st.kickoffT > 0) st.kickoffT -= dt;
  st.clock -= dt;
  if (st.clock <= 0) { st.clock = 0; finishMatch(st); return; }
  if (st.ball.owner) st.stats.poss[st.ball.owner.team] += dt;

  const me = st.active;
  const frozen = st.kickoffT > 0.55;
  st.sprinting = !!(input.sprint && st.stamina > 0.02 && Math.hypot(input.x, input.y) > 0.1);
  if (st.sprinting) st.stamina = Math.max(0, st.stamina - dt * 0.34);
  else st.stamina = Math.min(1, st.stamina + dt * 0.20);

  if (st.charging) st.charge = clamp(st.charge + dt / 0.85, 0, 1);

  for (const p of st.players) {
    p.cooldown = Math.max(0, p.cooldown - dt);
    p.lunge = Math.max(0, p.lunge - dt);
    p.stumble = Math.max(0, p.stumble - dt);
    p.dive = Math.max(0, p.dive - dt);
    p.celebrate = Math.max(0, p.celebrate - dt);
  }

  if (!frozen) {
    // Controlled player.
    if (me && me.lunge <= 0) {
      const mag = Math.hypot(input.x, input.y);
      if (mag > 0.12) {
        const speed = (st.sprinting ? SPRINT_SPEED : PLAYER_SPEED) * (st.ball.owner === me ? 0.88 : 1);
        me.vx = (input.x / Math.max(1, mag)) * speed * Math.min(1, mag);
        me.vy = (input.y / Math.max(1, mag)) * speed * Math.min(1, mag);
        me.face = Math.atan2(input.y, input.x);
      } else { me.vx *= 0.72; me.vy *= 0.72; }
    }
    // Everyone else.
    for (const p of st.players) {
      if (p === me) continue;
      if (p.stumble > 0) { p.vx *= 0.8; p.vy *= 0.8; continue; }
      if (p.lunge > 0) continue;
      if (p.role === 'GK') keeperAI(st, p, dt);
      else if (st.ball.owner === p && p.team === 1) cpuCarrierAI(st, p, dt);
      else if (st.ball.owner === p && p.team === 0) azureCarrierAI(st, p, dt);
      else outfieldAI(st, p, dt);
    }
    if (me && me.role === 'GK') keeperAI(st, me, dt); // never happens, safety
  }

  // Integrate + keep on the pitch, soft player separation.
  for (const p of st.players) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    const inBox = Math.abs(p.y - CY) < GOAL_HALF + 26;
    p.x = clamp(p.x, PITCH.l - (inBox ? 26 : -14), PITCH.r + (inBox ? 26 : -14));
    p.y = clamp(p.y, PITCH.t + 14, PITCH.b - 14);
    const sp = Math.hypot(p.vx, p.vy);
    p.phase += dt * (4 + sp * 0.045);
    p.moving = sp;
  }
  for (let i = 0; i < st.players.length; i++) {
    for (let j = i + 1; j < st.players.length; j++) {
      const a = st.players[i], b = st.players[j];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d > 0.01 && d < PLAYER_R * 1.7) {
        const push = (PLAYER_R * 1.7 - d) / 2;
        a.x -= (dx / d) * push; a.y -= (dy / d) * push;
        b.x += (dx / d) * push; b.y += (dy / d) * push;
      }
    }
  }

  // Your lunge tackle connecting?
  const owner = st.ball.owner;
  if (owner && owner.team === 1 && me && me.lunge > 0 && dist(me, owner) < 40) {
    st.ball.owner = me; owner.stumble = 0.6; me.lunge = 0;
    st.events.push('tackle'); showBanner(st, 'WON IT BACK!', 0.9);
    puff(st, owner.x, owner.y + 10, 7, 'rgba(190,230,170,0.6)');
  } else if (me && me.lunge > 0 && me.lunge - dt <= 0 && owner && owner.team === 1) {
    me.stumble = 0.45; // whiffed
  }

  if (owner && dist(owner, st.ball) > 30) {
    for (const p of st.players) {
      if (p.team !== owner.team && p.role !== 'GK' && p.cooldown <= 0 && dist(p, st.ball) < 21) {
        st.ball.owner = p; owner.stumble = 0.4; p.cooldown = 0.4;
        if (p.team === 0) st.active = p;
        st.events.push('tackle');
        showBanner(st, p.team === 0 ? 'POKED IT AWAY!' : 'DISPOSSESSED!', 0.9);
        break;
      }
    }
  }
  const prevOwner = st.ball.owner;
  ballPhysics(st, dt);
  if (prevOwner && !st.ball.owner) st.lastKicker = prevOwner;
  if (st.ball.owner) st.lastKicker = st.ball.owner;
}

const H_FALL = 760;

function idleCelebration(st, dt) {
  for (const p of st.players) {
    p.phase += dt * (p.celebrate > 0 ? 11 : 2.2);
    p.celebrate = Math.max(0, p.celebrate - dt);
    if (p.celebrate > 0) { p.y += Math.sin(st.t * 9 + p.idx * 1.7) * 26 * dt; }
    p.moving = p.celebrate > 0 ? 120 : 0;
  }
}

function finishMatch(st) {
  st.screen = 'fulltime';
  st.charging = false; st.charge = 0;
  const [a, b] = st.score;
  st.result = a > b ? 'AZURE WIN THE GOLDEN BOOT!' : a < b ? 'CRIMSON TAKE IT THIS TIME' : 'HONOURS EVEN — A DRAW';
  if (a > b) { for (const p of teamPlayers(st, 0)) p.celebrate = 6; burstConfetti(st, 0); }
  st.events.push('fulltime', 'cheer');
}
