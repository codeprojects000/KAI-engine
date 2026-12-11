// Odtwarzanie muzyki generowanej (WebAudio). Plan nut pochodzi z shared/music.js.
// Brzmienia: lead (kilka fal albo cowbell), bas (sinus/piła/pulse/808), pad, arpeggio, kick, werbel, klaśnięcie, hi-hat.
import { songPlan } from '../shared/music.js';
import { reverbIR } from './synth.js';

const noiseCache = new WeakMap();
function noiseBuf(ac) {
  let b = noiseCache.get(ac);
  if (!b) {
    b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noiseCache.set(ac, b);
  }
  return b;
}
const distCurve = (() => { const c = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; c[i] = Math.tanh(x * 3); } return c; })();

// Zwraca funkcję zatrzymującą. 1.19: pogłos splotowy, miękkie brzmienia, łagodny filtr i limiter.
export function startGeneratedMusic(ac, destination, styleId, seed, volume, only = null) {
  const plan = songPlan(styleId, seed);
  if (!plan) return null;
  if (only) plan.notes = plan.notes.filter(n => only.includes(n.kind));
  const out = ac.createGain();
  out.gain.value = volume;
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -20; comp.ratio.value = 3.5; comp.knee.value = 14; comp.attack.value = 0.01; comp.release.value = 0.25;
  const lpAll = ac.createBiquadFilter();
  lpAll.type = 'lowpass'; lpAll.frequency.value = 12000; lpAll.Q.value = 0.5;
  out.connect(comp); comp.connect(lpAll); lpAll.connect(destination);
  // pogłos wspólny dla warstw
  const conv = ac.createConvolver(); conv.buffer = reverbIR(ac, 2.4, 2.8);
  const wet = ac.createGain(); wet.gain.value = 0.8; conv.connect(wet); wet.connect(out);
  let send = null;
  if (plan.delay) {
    send = ac.createGain(); send.gain.value = 0.3;
    const dl = ac.createDelay(2); dl.delayTime.value = plan.delay;
    const fb = ac.createGain(); fb.gain.value = 0.3;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
    send.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(out); lp.connect(conv);
  }
  // Warstwy (podkład, bas, melodia, perkusja, arpeggio) wchodzą stopniowo wraz z napięciem; część sygnału idzie do pogłosu.
  const LAYER_OF = { pad: 'bed', bass: 'bass', '808': 'bass', lead: 'lead', kick: 'rhythm', snare: 'rhythm', clap: 'rhythm', hat: 'rhythm', arp: 'arp' };
  const REV = { bed: 0.55, bass: 0.04, lead: 0.4, rhythm: 0.12, arp: 0.5 };
  const layers = {};
  for (const k of ['bed', 'bass', 'lead', 'rhythm', 'arp']) {
    layers[k] = ac.createGain(); layers[k].gain.value = { bed: 0.9, bass: 0.5, lead: 1.35, rhythm: 0.6, arp: 0.9 }[k]; layers[k].connect(out);
    const r = ac.createGain(); r.gain.value = REV[k]; layers[k].connect(r); r.connect(conv);
  }
  const setLayers = (v) => {
    const t = ac.currentTime, g = (x, a, b) => Math.max(0.0001, Math.min(1, (x - a) / (b - a)));
    layers.lead.gain.setTargetAtTime(Math.max(1.3, g(v, 0, 0.3) * 1.4), t, 0.8);
    layers.rhythm.gain.setTargetAtTime(Math.max(0.55, g(v, 0.15, 0.5) * 0.9), t, 0.8);
    layers.arp.gain.setTargetAtTime(Math.max(0.65, g(v, 0.4, 0.8)), t, 0.8);
  };
  setLayers(0.3);
  let when = ac.currentTime + 0.15;
  let stopped = false;
  let timer = null;
  const schedule = () => {
    if (stopped) return;
    for (const n of plan.notes) voice(ac, layers[LAYER_OF[n.kind]] || out, send, n, when + n.t);
    when += plan.length;
    timer = setTimeout(schedule, Math.max(50, (when - ac.currentTime - 1.2) * 1000));
  };
  schedule();
  const stopFn = () => {
    stopped = true;
    clearTimeout(timer);
    try { out.gain.setTargetAtTime(0.0001, ac.currentTime, 0.12); setTimeout(() => { try { out.disconnect(); } catch (_) { /* już odłączone */ } }, 700); } catch (_) { /* brak */ }
  };
  // Napięcie 0..1: im wyżej, tym jaśniej i głośniej gra utwór (wrogowie blisko, mało czasu).
  stopFn.setIntensity = (k) => {
    const v = Math.max(0, Math.min(1, k));
    setLayers(v);
    try { lpAll.frequency.setTargetAtTime(6500 + v * 6500, ac.currentTime, 0.3); out.gain.setTargetAtTime(volume * (0.9 + v * 0.25), ac.currentTime, 0.3); } catch (_) { /* brak */ }
  };
  return stopFn;
}

function env(g, t, vel, a, dur, rel = 0.05) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vel), t + a);
  g.gain.setValueAtTime(Math.max(0.0002, vel), t + Math.max(a, dur - rel));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + rel);
}

function noiseHit(ac, out, t, { dur, vel, type, freq, q = 1, lp = 0 }) {
  const src = ac.createBufferSource(); src.buffer = noiseBuf(ac);
  const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ac.createGain();
  g.gain.setValueAtTime(vel, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); let last = f;
  if (lp) { const l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = lp; f.connect(l); last = l; }
  last.connect(g).connect(out);
  src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
}

// Delikatne drżenie wysokości (vibrato) wchodzące po chwili: tylko dla dłuższych nut.
function vibrato(ac, osc, t, dur, depth = 7, rate = 5.2) {
  if (dur < 0.35) return;
  const l = ac.createOscillator(), lg = ac.createGain();
  l.frequency.value = rate; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(depth, t + Math.min(0.5, dur * 0.7));
  l.connect(lg).connect(osc.detune); l.start(t); l.stop(t + dur + 0.2);
}

function voice(ac, out, send, n, t) {
  const dur = Math.max(0.04, n.dur);
  const connect = (node, sendAmt = 0) => { node.connect(out); if (send && sendAmt) { const s = ac.createGain(); s.gain.value = sendAmt; node.connect(s); s.connect(send); } };
  const osc = (type, freq, detune = 0) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = freq; o.detune.value = detune; return o; };
  if (n.kind === 'kick') {
    const o = osc('sine', n.freq); const g = ac.createGain();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.09); o.frequency.exponentialRampToValueAtTime(38, t + dur + 0.1);
    env(g, t, n.vel * 0.85, 0.003, Math.max(dur, 0.18), 0.04);
    o.connect(g); connect(g); o.start(t); o.stop(t + dur + 0.3);
    noiseHit(ac, out, t, { dur: 0.012, vel: n.vel * 0.5, type: 'lowpass', freq: 3000, lp: 3000 });
  } else if (n.kind === 'snare') {
    noiseHit(ac, out, t, { dur: 0.2, vel: n.vel * 1.1, type: 'bandpass', freq: 2000, q: 0.6, lp: 6000 });
    const o = osc('triangle', 185); const g = ac.createGain(); env(g, t, n.vel * 0.9, 0.002, 0.09, 0.03); o.connect(g); connect(g); o.start(t); o.stop(t + 0.16);
  } else if (n.kind === 'clap') {
    for (let k = 0; k < 3; k++) noiseHit(ac, out, t + k * 0.011, { dur: 0.1, vel: n.vel * 0.8, type: 'bandpass', freq: 1500, q: 1, lp: 5000 });
  } else if (n.kind === 'hat') {
    noiseHit(ac, out, t, { dur: Math.max(0.03, Math.min(0.09, n.dur)), vel: n.vel * 0.8, type: 'highpass', freq: 8000, lp: 13000 });
  } else if (n.kind === '808') {
    const o = osc('sine', n.freq); const g = ac.createGain(); const ws = ac.createWaveShaper(); ws.curve = distCurve;
    if (n.slide) o.frequency.setValueAtTime(n.freq, t + dur * 0.4), o.frequency.exponentialRampToValueAtTime(n.freq * Math.pow(2, n.slide / 12), t + dur);
    env(g, t, n.vel * 0.8, 0.006, dur, 0.1);
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    o.connect(ws).connect(lp).connect(g); connect(g); o.start(t); o.stop(t + dur + 0.2);
  } else if (n.kind === 'bass') {
    // sinus + cichy trójkąt oktawę wyżej: ciepły bas bez ostrych składowych
    const g = ac.createGain(); const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = n.wave === 'saw' ? 700 : 520;
    env(g, t, n.vel, 0.012, dur, 0.07);
    const o = osc('sine', n.freq), o2 = osc(n.wave === 'sine' ? 'sine' : 'triangle', n.freq * 2); const g2 = ac.createGain(); g2.gain.value = n.wave === 'sine' ? 0.12 : 0.3;
    o.connect(f); o2.connect(g2).connect(f); f.connect(g); connect(g); o.start(t); o2.start(t); o.stop(t + dur + 0.15); o2.stop(t + dur + 0.15);
  } else if (n.kind === 'pad') {
    // trzy rozstrojone trójkąty + sinus oktawę niżej, wolny atak, filtr lekko się otwiera
    const g = ac.createGain(); const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.4;
    f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(1500, t + Math.min(1.6, dur * 0.5)); f.frequency.linearRampToValueAtTime(800, t + dur);
    env(g, t, n.vel * 0.8, Math.min(0.9, dur * 0.3), dur, 0.7);
    for (const d of [-10, 0, 10]) { const o = osc('triangle', n.freq, d); o.connect(f); o.start(t); o.stop(t + dur + 0.9); }
    const sb = osc('sine', n.freq / 2); const gs = ac.createGain(); gs.gain.value = 0.5; sb.connect(gs).connect(f); sb.start(t); sb.stop(t + dur + 0.9);
    f.connect(g); connect(g);
  } else if (n.kind === 'arp') {
    // szarpnięta struna: trójkąt z filtrem, który szybko się przymyka
    const o = osc('triangle', n.freq); const g = ac.createGain(); const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(3600, t); f.frequency.exponentialRampToValueAtTime(900, t + 0.18);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(n.vel * 1.4, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.16, dur * 1.6));
    o.connect(f).connect(g); connect(g, 0.5); o.start(t); o.stop(t + Math.max(0.2, dur * 1.6) + 0.05);
  } else {
    // lead
    if (n.wave === 'cowbell') {
      const g = ac.createGain(); const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 1;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
      g.gain.setValueAtTime(n.vel * 0.7, t); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(0.3, dur));
      for (const r of [1, 1.5]) { const o = osc('square', n.freq * 2 * r); o.connect(f); o.start(t); o.stop(t + 0.35); }
      f.connect(lp).connect(g); connect(g, 0.6);
      return;
    }
    const sq = n.wave === 'square', saw = n.wave === 'sawtooth', sine = n.wave === 'sine';
    const g = ac.createGain(); const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.7;
    const top = saw ? 2600 : sq ? 2400 : sine ? 3500 : 4200;
    f.frequency.setValueAtTime(top * 0.45, t); f.frequency.exponentialRampToValueAtTime(top, t + 0.06); f.frequency.exponentialRampToValueAtTime(top * 0.6, t + Math.max(0.2, dur));
    env(g, t, n.vel * (saw ? 0.75 : sq ? 0.7 : 1), sq ? 0.006 : 0.02, dur, 0.14);
    const o = osc(n.wave === 'triangle' || sine ? n.wave : saw ? 'sawtooth' : 'square', n.freq);
    o.connect(f); o.start(t); o.stop(t + dur + 0.25); vibrato(ac, o, t, dur);
    if (saw) { const o2 = osc('sawtooth', n.freq, 11), o3 = osc('sawtooth', n.freq, -11); o2.connect(f); o3.connect(f); o2.start(t); o3.start(t); o2.stop(t + dur + 0.25); o3.stop(t + dur + 0.25); }
    else if (!sq) { const o2 = osc('sine', n.freq * 2); const g2 = ac.createGain(); g2.gain.value = 0.22; o2.connect(g2).connect(f); o2.start(t); o2.stop(t + dur + 0.25); }
    f.connect(g); connect(g, 0.6);
  }
}

// ---------- 1.12: muzyka z klocków (edytor w kreatorze) ----------
// pattern: { bpm, rows: { kick:[16], snare:[16], hat:[16], bass:[16], lead:[16] } }; bass/lead: -1 cisza albo stopień skali 0..7.
const SCALE = [0, 3, 5, 7, 10, 12, 15, 17];
export function startCustomMusic(ac, destination, pattern, volume) {
  const out = ac.createGain(); out.gain.value = volume;
  out.connect(destination);
  const step = 60 / Math.max(60, Math.min(200, pattern.bpm || 110)) / 4;
  let n = 0, when = ac.currentTime + 0.12, stopped = false, timer = null;
  const tone = (freq, t, len, type, vol) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(g); g.connect(out); o.start(t); o.stop(t + len + 0.02); };
  const noise = (t, len, vol, hp) => { const buf = ac.createBuffer(1, Math.ceil(ac.sampleRate * len), ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(); s.buffer = buf; const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); s.connect(f); f.connect(g); g.connect(out); s.start(t); };
  const R = pattern.rows || {};
  const tick = () => {
    if (stopped) return;
    while (when < ac.currentTime + 0.4) {
      const i = n % 16;
      if (R.kick?.[i]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(150, when); o.frequency.exponentialRampToValueAtTime(40, when + 0.12); g.gain.setValueAtTime(0.9, when); g.gain.exponentialRampToValueAtTime(0.001, when + 0.2); o.connect(g); g.connect(out); o.start(when); o.stop(when + 0.22); }
      if (R.snare?.[i]) noise(when, 0.15, 0.5, 1500);
      if (R.hat?.[i]) noise(when, 0.04, 0.25, 7000);
      if (R.bass?.[i] >= 0) tone(55 * Math.pow(2, SCALE[R.bass[i] % 8] / 12), when, step * 1.8, 'sawtooth', 0.28);
      if (R.lead?.[i] >= 0) tone(220 * Math.pow(2, SCALE[R.lead[i] % 8] / 12), when, step * 1.5, 'square', 0.13);
      when += step; n++;
    }
    timer = setTimeout(tick, 120);
  };
  tick();
  const stop = () => { stopped = true; clearTimeout(timer); try { out.disconnect(); } catch (_) {} };
  stop.setIntensity = () => {};
  return stop;
}
