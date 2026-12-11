// 1.19: wspólne klocki brzmieniowe (pogłos, dzwonek FM, jingle intro). Czysty WebAudio, bez plików.
const irCache = new WeakMap();

// Pogłos: stereo szum z wykładniczym zanikiem; im później, tym ciemniej (jednobiegunowy filtr dolnoprzepustowy).
export function reverbIR(ac, seconds = 2.2, decay = 3.2) {
  const key = ac, c = irCache.get(key) || {};
  const id = seconds + ':' + decay;
  if (c[id]) return c[id];
  const len = Math.floor(ac.sampleRate * seconds), buf = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch); let lp = 0, s = 12345 + ch * 7919;
    for (let i = 0; i < len; i++) {
      s = (s * 1664525 + 1013904223) >>> 0;
      const n = (s / 4294967296) * 2 - 1, t = i / len, a = 0.55 + 0.4 * (1 - t);
      lp += (n - lp) * (1 - a * 0.85); // rosnące wytłumienie wysokich
      d[i] = lp * Math.pow(1 - t, decay) * (i < 400 ? i / 400 : 1);
    }
  }
  c[id] = buf; irCache.set(key, c);
  return buf;
}

// Dzwonek FM: sinus nośny + modulator o niewymiernym stosunku; wysokie składowe zanikają szybciej niż podstawa.
export function bell(ac, out, t, freq, vel = 0.2, dec = 1.8, ratio = 3.51) {
  const car = ac.createOscillator(), mod = ac.createOscillator(), mg = ac.createGain(), g = ac.createGain();
  car.type = 'sine'; mod.type = 'sine'; car.frequency.value = freq; mod.frequency.value = freq * ratio;
  mg.gain.setValueAtTime(freq * 1.6, t); mg.gain.exponentialRampToValueAtTime(freq * 0.05, t + dec * 0.6);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vel, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
  mod.connect(mg).connect(car.frequency); car.connect(g).connect(out);
  const o2 = ac.createOscillator(), g2 = ac.createGain(); o2.type = 'sine'; o2.frequency.value = freq * 2;
  g2.gain.setValueAtTime(vel * 0.18, t); g2.gain.exponentialRampToValueAtTime(0.0001, t + dec * 0.45); o2.connect(g2).connect(out);
  car.start(t); mod.start(t); o2.start(t); car.stop(t + dec + 0.05); mod.stop(t + dec + 0.05); o2.stop(t + dec * 0.5 + 0.05);
}

// Jingle logo (ok. 3,6 s): narastający szum + sub, uderzenie z akordem dzwonków, błysk, rozwiązanie. Zwraca funkcję stop.
export function playJingle(ac, destination, volume = 0.6) {
  const t0 = ac.currentTime + 0.05;
  const master = ac.createGain(); master.gain.value = volume;
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3; comp.knee.value = 12;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 9500;
  master.connect(comp); comp.connect(lp); lp.connect(destination);
  const conv = ac.createConvolver(); conv.buffer = reverbIR(ac, 2.6, 2.6);
  const wet = ac.createGain(); wet.gain.value = 0.55; conv.connect(wet); wet.connect(master);
  const bus = ac.createGain(); bus.gain.value = 1; bus.connect(master); bus.connect(conv);
  // 0.00–0.45 s: narastanie
  const sub = ac.createOscillator(), sg = ac.createGain();
  sub.type = 'sine'; sub.frequency.setValueAtTime(40, t0); sub.frequency.exponentialRampToValueAtTime(55, t0 + 0.45);
  sg.gain.setValueAtTime(0.0001, t0); sg.gain.exponentialRampToValueAtTime(0.35, t0 + 0.42); sg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5);
  sub.connect(sg).connect(master); sub.start(t0); sub.stop(t0 + 0.6);
  const nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const ns = ac.createBufferSource(), bp = ac.createBiquadFilter(), ng = ac.createGain();
  ns.buffer = nb; ns.loop = true; bp.type = 'bandpass'; bp.Q.value = 1.4;
  bp.frequency.setValueAtTime(300, t0); bp.frequency.exponentialRampToValueAtTime(6500, t0 + 0.45);
  ng.gain.setValueAtTime(0.0001, t0); ng.gain.exponentialRampToValueAtTime(0.16, t0 + 0.43); ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5);
  ns.connect(bp).connect(ng).connect(bus); ns.start(t0); ns.stop(t0 + 0.6);
  // 0.45 s: uderzenie logo
  const hit = t0 + 0.45;
  const k = ac.createOscillator(), kg = ac.createGain();
  k.type = 'sine'; k.frequency.setValueAtTime(110, hit); k.frequency.exponentialRampToValueAtTime(40, hit + 0.5);
  kg.gain.setValueAtTime(0.0001, hit); kg.gain.exponentialRampToValueAtTime(0.7, hit + 0.008); kg.gain.exponentialRampToValueAtTime(0.0001, hit + 0.9);
  k.connect(kg).connect(master); k.start(hit); k.stop(hit + 1);
  // akord A-dur add9 w dzwonkach
  [[220, 0.2, 3.0], [329.63, 0.16, 2.8], [440, 0.16, 2.6], [554.37, 0.14, 2.6], [659.25, 0.12, 2.4], [987.77, 0.07, 2.0]].forEach(([f, v, d], i) => bell(ac, bus, hit + i * 0.035, f, v, d));
  // 1.15 s i 1.85 s: błyski podkreślające napisy
  bell(ac, bus, t0 + 1.15, 1318.5, 0.1, 1.6); bell(ac, bus, t0 + 1.2, 1760, 0.07, 1.4);
  [880, 1108.7, 1318.5, 1760].forEach((f, i) => bell(ac, bus, t0 + 1.85 + i * 0.075, f, 0.1, 1.9));
  const stop = () => { try { master.gain.setTargetAtTime(0.0001, ac.currentTime, 0.08); setTimeout(() => { try { master.disconnect(); } catch (_) { /* ok */ } }, 400); } catch (_) { /* ok */ } };
  return stop;
}
