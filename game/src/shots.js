// Golden Boot — deterministic screenshot staging behind
// ?shot=cover|match|goal|fulltime. Each shot arranges a real match state
// (positions, score, clock, charge, confetti) and freezes it, so the frame
// is exactly what a player sees at that moment.
import { CX, CY, PITCH } from './config.js';
import { teamPlayers } from './world.js';

function place(st, team, spots) {
  const ps = teamPlayers(st, team);
  spots.forEach(([x, y, face], i) => {
    const p = ps[i];
    p.x = x; p.y = y; p.vx = 0; p.vy = 0;
    p.face = face ?? (team === 0 ? 0 : Math.PI);
    p.moving = 0; p.celebrate = 0; p.dive = 0; p.lunge = 0;
  });
  return ps;
}

function confetti(st, n, seedStart) {
  let seed = seedStart;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const colors = ['#2470e0', '#ffffff', '#ffd23e', '#7ec8ff', '#2ee6a8'];
  st.confetti = [];
  for (let i = 0; i < n; i++) {
    st.confetti.push({
      x: 120 + rnd() * 1040, y: 60 + rnd() * 430,
      vx: 0, vy: 0, rot: rnd() * 6.28, vr: 0,
      w: 6 + rnd() * 7, h: 3 + rnd() * 5,
      color: colors[(rnd() * colors.length) | 0], life: 9,
    });
  }
}

export function applyShot(st, name) {
  st.t = 7.3;
  st.diff = 1;
  st.events = [];
  st.banner = ''; st.bannerT = 0; st.kickoffT = 0; st.shake = 0;
  st.charging = false; st.charge = 0; st.confetti = []; st.puffs = []; st.trail = [];

  switch (name) {
    case 'cover': { // title over the lined-up teams, scoreboard at 0-0
      st.screen = 'title';
      st.score = [0, 0]; st.clock = 120; st.stamina = 1;
      st.best = 'Last match: AZURE 2 — 1 CRIMSON (PRO)';
      place(st, 0, [[140, CY], [320, 268], [320, 544], [500, CY], [614, CY]]);
      place(st, 1, [[1140, CY], [960, 268], [960, 544], [780, CY], [666, CY]]);
      st.ball.x = CX; st.ball.y = CY; st.ball.owner = null; st.ball.spin = 0.7;
      st.active = teamPlayers(st, 0)[4];
      return true;
    }
    case 'match': { // Azure break: striker charging a shot at the edge of the box
      st.screen = 'play';
      st.score = [1, 0]; st.clock = 63; st.stamina = 0.62;
      const you = place(st, 0, [[168, 392], [430, 250], [452, 566], [742, 512, -0.5], [918, 392, -0.12]]);
      place(st, 1, [[1136, 352, Math.PI], [1012, 300, 2.7], [986, 500, -2.8], [812, 330, 2.9], [560, 420, 0.4]]);
      you[3].moving = 210; you[4].moving = 150;
      st.active = you[4];
      st.ball.owner = you[4];
      st.ball.x = you[4].x + 26; st.ball.y = you[4].y - 3; st.ball.spin = 2.1;
      st.charging = true; st.charge = 0.58;
      st.stats = { shots: [4, 3], passes: [11, 9], poss: [31, 26], saves: [2, 2] };
      return true;
    }
    case 'goal': { // the winner flies in: confetti, celebration, ball in the net
      st.screen = 'goal';
      st.score = [2, 1]; st.clock = 38; st.stamina = 0.48;
      st.lastScorerTeam = 0; st.goalT = 2.0;
      const you = place(st, 0, [[210, 400], [560, 300], [600, 540], [820, 500], [958, 356]]);
      place(st, 1, [[1118, 452, Math.PI], [1006, 296, 2.6], [992, 512, -2.7], [770, 372, 3.0], [520, 430, 0.2]]);
      you.forEach((p, i) => { if (i > 0) p.celebrate = 2; });
      st.scorer = you[4];
      st.active = you[4];
      st.ball.owner = null;
      st.ball.x = PITCH.r + 24; st.ball.y = CY - 34; st.ball.vx = 0; st.ball.vy = 0; st.ball.spin = 4.2;
      confetti(st, 150, 987654);
      return true;
    }
    case 'fulltime': { // result panel with the match stats
      st.screen = 'fulltime';
      st.score = [2, 1]; st.clock = 0; st.stamina = 0.35;
      st.result = 'AZURE WIN THE GOLDEN BOOT!';
      st.stats = { shots: [7, 5], passes: [23, 19], poss: [64, 56], saves: [3, 4] };
      const you = place(st, 0, [[300, 420], [520, 300], [560, 540], [700, 470], [760, 340]]);
      place(st, 1, [[980, 420], [860, 300], [900, 540], [760, 560], [640, 260]]);
      you.forEach((p) => { p.celebrate = 5; });
      st.ball.x = CX - 40; st.ball.y = CY + 90; st.ball.owner = null; st.ball.spin = 1.3;
      confetti(st, 110, 24680);
      return true;
    }
    default:
      return false;
  }
}
