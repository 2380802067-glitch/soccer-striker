// Golden Boot — synthesized WebAudio: referee whistle, kicks, post clang,
// crowd cheer and a low crowd bed. No audio files, no network.
export function createSound() {
  let ctx = null, master = null, crowdGain = null;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination);
    // Crowd bed: looped filtered noise, very quiet, swells on a goal.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.03 * w) / 1.03; data[i] = last * 3.2; }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const filt = ctx.createBiquadFilter(); filt.type = 'bandpass'; filt.frequency.value = 520; filt.Q.value = 0.5;
    crowdGain = ctx.createGain(); crowdGain.gain.value = 0.05;
    src.connect(filt).connect(crowdGain).connect(master);
    src.start();
    return true;
  }

  function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  function noiseBurst(dur, freq, vol, delay = 0) {
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, (ctx.sampleRate * dur) | 0);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = freq;
    const g = ctx.createGain(); g.gain.value = vol;
    src.connect(filt).connect(g).connect(master);
    src.start(t0);
  }

  function whistle(long = false, delay = 0) {
    if (!ctx) return;
    const t0 = ctx.currentTime + delay, dur = long ? 0.55 : 0.28;
    const osc = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lfoG = ctx.createGain();
    osc.type = 'square'; osc.frequency.value = 2250;
    lfo.frequency.value = 38; lfoG.gain.value = 260;
    lfo.connect(lfoG).connect(osc.frequency);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.11, t0 + 0.03);
    g.gain.setValueAtTime(0.11, t0 + dur - 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(master);
    osc.start(t0); lfo.start(t0); osc.stop(t0 + dur + 0.02); lfo.stop(t0 + dur + 0.02);
  }

  function cheer(big = false) {
    if (!ctx || !crowdGain) return;
    const t0 = ctx.currentTime;
    crowdGain.gain.cancelScheduledValues(t0);
    crowdGain.gain.setValueAtTime(crowdGain.gain.value, t0);
    crowdGain.gain.linearRampToValueAtTime(big ? 0.5 : 0.28, t0 + 0.25);
    crowdGain.gain.exponentialRampToValueAtTime(0.05, t0 + (big ? 3.2 : 1.8));
    noiseBurst(0.7, 2400, 0.12);
  }

  return {
    unlock() { ensure(); },
    play(name, muted) {
      if (muted || !ensure()) return;
      switch (name) {
        case 'whistle': whistle(false); break;
        case 'fulltime': whistle(true); whistle(true, 0.35); whistle(true, 0.7); break;
        case 'kick': tone(120, 0.16, 'sine', 0.5, 46); noiseBurst(0.07, 900, 0.22); break;
        case 'pass': tone(150, 0.1, 'sine', 0.28, 70); break;
        case 'tackle': noiseBurst(0.14, 500, 0.3); tone(90, 0.12, 'triangle', 0.25, 55); break;
        case 'board': tone(210, 0.09, 'triangle', 0.16, 140); break;
        case 'post': tone(1180, 0.5, 'triangle', 0.22); tone(1760, 0.34, 'sine', 0.12); break;
        case 'save': noiseBurst(0.12, 700, 0.3); cheer(false); break;
        case 'goal': cheer(true); tone(523, 0.22, 'triangle', 0.2); tone(659, 0.22, 'triangle', 0.2, null, 0.14); tone(784, 0.4, 'triangle', 0.24, null, 0.28); break;
        case 'cheer': break; // goal/fulltime already swell the crowd
        case 'switch': tone(660, 0.06, 'sine', 0.1); break;
        case 'click': tone(880, 0.06, 'sine', 0.12); break;
        default: break;
      }
    },
  };
}
