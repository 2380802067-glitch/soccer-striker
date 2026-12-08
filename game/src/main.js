// Golden Boot — boot, fixed-step loop, screen flow, mouse menus.
// ?shot=cover|match|goal|fulltime stages a frozen frame for screenshots.
import { W, H, BEST_KEY, DIFFICULTIES } from './config.js';
import { createState, startMatch, update, releaseKick, tackleOrSwitch, switchPlayer } from './world.js';
import { paint, titleButtons, rematchButton } from './render.js';
import { createInput } from './input.js';
import { createSound } from './sound.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
canvas.width = W; canvas.height = H;

function fit() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
window.addEventListener('resize', fit);
fit();

const st = createState();
const sound = createSound();
const input = createInput(canvas, (e) => {
  const rect = canvas.getBoundingClientRect();
  return { x: (e.clientX - rect.left) / rect.width * W, y: (e.clientY - rect.top) / rect.height * H };
});

try {
  const best = window.localStorage.getItem(BEST_KEY);
  if (best) st.best = best;
} catch { /* private mode: no saved result */ }

const shot = new URLSearchParams(window.location.search).get('shot');
if (shot && applyShot(st, shot)) {
  paint(ctx, st);
  paint(ctx, st);
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}

let last = performance.now();
let acc = 0;
const STEP = 1 / 120;

function announce() {
  status.textContent = st.screen === 'title'
    ? 'Golden Boot title screen. Choose a difficulty and press Enter to kick off.'
    : `Azure ${st.score[0]}, Crimson ${st.score[1]}. ${Math.ceil(st.clock)} seconds left.`;
}

function saveBest() {
  const line = `Last match: AZURE ${st.score[0]} — ${st.score[1]} CRIMSON (${DIFFICULTIES[st.diff].name})`;
  st.best = line;
  try { window.localStorage.setItem(BEST_KEY, line); } catch { /* ignore */ }
}

function handleAction(action) {
  sound.unlock();
  if (action && typeof action === 'object' && action.type === 'click') {
    if (st.screen === 'title') {
      const btns = titleButtons();
      for (const b of btns.diffs) {
        if (action.x >= b.x && action.x <= b.x + b.w && action.y >= b.y && action.y <= b.y + b.h) {
          st.diff = b.i; sound.play('click', st.muted); return;
        }
      }
      const k = btns.kickoff;
      if (action.x >= k.x && action.x <= k.x + k.w && action.y >= k.y && action.y <= k.y + k.h) {
        startMatch(st); announce(); return;
      }
    } else if (st.screen === 'fulltime') {
      const b = rematchButton();
      if (action.x >= b.x && action.x <= b.x + b.w && action.y >= b.y && action.y <= b.y + b.h) {
        startMatch(st); announce();
      }
    }
    return;
  }
  switch (action) {
    case 'mute': st.muted = !st.muted; break;
    case 'left': if (st.screen === 'title') st.diff = (st.diff + DIFFICULTIES.length - 1) % DIFFICULTIES.length; break;
    case 'right': if (st.screen === 'title') st.diff = (st.diff + 1) % DIFFICULTIES.length; break;
    case 'diff-0': case 'diff-1': case 'diff-2':
      if (st.screen === 'title') st.diff = Number(action.slice(-1));
      break;
    case 'confirm':
      if (st.screen === 'title' || st.screen === 'fulltime') { startMatch(st); announce(); }
      break;
    case 'restart':
      if (st.screen === 'fulltime' || st.screen === 'paused' || st.screen === 'play') { startMatch(st); announce(); }
      break;
    case 'pause':
      if (st.screen === 'play') st.screen = 'paused';
      else if (st.screen === 'paused') st.screen = 'play';
      break;
    case 'blur':
      if (st.screen === 'play') st.screen = 'paused';
      break;
    case 'kick-down':
      if (st.screen === 'play' && st.ball.owner === st.active) { st.charging = true; st.charge = 0; }
      break;
    case 'kick-up':
      if (st.charging) releaseKick(st, input.vector());
      break;
    case 'tackle':
      if (st.screen === 'play') tackleOrSwitch(st);
      break;
    case 'switch':
      if (st.screen === 'play') switchPlayer(st);
      break;
    default: break;
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  for (const action of input.drain()) handleAction(action);
  const vec = input.vector();
  const wasFulltime = st.screen === 'fulltime';
  acc += dt;
  while (acc >= STEP) {
    update(st, STEP, vec);
    acc -= STEP;
  }
  for (const ev of st.events.splice(0)) sound.play(ev, st.muted);
  if (!wasFulltime && st.screen === 'fulltime') { saveBest(); announce(); }
  paint(ctx, st);
}
announce();
