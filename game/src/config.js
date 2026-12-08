// Golden Boot — shared geometry, palette and tuning.
// The whole match lives on one 1280x720 canvas: a floodlit arena pitch with
// rebound boards (the ball never leaves play except into a goal), two 5-a-side
// teams, and a two-minute clock.

export const W = 1280;
export const H = 720;

// Pitch rectangle (the white lines). Goals sit in the left/right lines.
export const PITCH = { l: 96, r: 1184, t: 148, b: 664 };
export const CX = (PITCH.l + PITCH.r) / 2;
export const CY = (PITCH.t + PITCH.b) / 2;
export const GOAL_HALF = 78;          // half the goal mouth height
export const GOAL_DEPTH = 40;         // net depth behind the line
export const POST_R = 6;

export const MATCH_SECONDS = 120;     // a two-minute match
export const BALL_R = 9;
export const PLAYER_R = 15;

export const TEAM = [
  { key: 'you', name: 'AZURE', short: 'AZU', shirt: '#2470e0', shirt2: '#ffffff', shorts: '#123a75', socks: '#2470e0', skin: '#f2c79b', dir: 1 },
  { key: 'cpu', name: 'CRIMSON', short: 'CRI', shirt: '#d92b3a', shirt2: '#ffd23e', shorts: '#5c0f18', socks: '#d92b3a', skin: '#c98a5e', dir: -1 },
];

// Formation spots as fractions of the pitch (x from own goal, y across).
// Index 0 is always the goalkeeper.
export const FORMATION = [
  { role: 'GK', fx: 0.035, fy: 0.50, num: 1 },
  { role: 'DF', fx: 0.20, fy: 0.26, num: 4 },
  { role: 'DF', fx: 0.20, fy: 0.74, num: 5 },
  { role: 'MF', fx: 0.38, fy: 0.50, num: 8 },
  { role: 'FW', fx: 0.46, fy: 0.50, num: 9 },
];

export const DIFFICULTIES = [
  { name: 'AMATEUR', cpuSpeed: 205, press: 0.8, react: 0.42, shotErr: 0.26, passErr: 0.30, tackle: 0.42, gk: 0.66 },
  { name: 'PRO', cpuSpeed: 240, press: 1.0, react: 0.22, shotErr: 0.09, passErr: 0.15, tackle: 0.65, gk: 0.78 },
  { name: 'LEGEND', cpuSpeed: 268, press: 1.15, react: 0.13, shotErr: 0.06, passErr: 0.08, tackle: 0.78, gk: 0.95 },
];

export const PLAYER_SPEED = 248;
export const SPRINT_SPEED = 336;
export const BEST_KEY = 'golden-boot-best';
