// Efekty dźwiękowe generowane na żywo (1.09): kroki, silnik, deszcz, wiatr. Bez plików audio.
export function createSfx(ac, master = 1) {
  const len = ac.sampleRate * 2;
  const nb = ac.createBuffer(1, len, ac.sampleRate);
  { const d = nb.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; }
  const noise = () => { const s = ac.createBufferSource(); s.buffer = nb; s.loop = true; return s; };
  const out = ac.createGain(); out.gain.value = master; out.connect(ac.destination);
  // 1.16: pogłos zależny od miejsca (impulsy generowane z szumu) i filtr „pod wodą”.
  const conv = ac.createConvolver(), wet = ac.createGain();
  wet.gain.value = 0.0001; out.connect(wet); wet.connect(conv); conv.connect(ac.destination);
  const ZONES = { outdoor: [0.5, 0.05], house: [0.6, 0.16], cave: [2.8, 0.34], church: [3.6, 0.38], tunnel: [1.8, 0.28], metal: [1.0, 0.24] };
  const makeIr = (sec) => { const n = Math.floor(ac.sampleRate * sec), b = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6); } return b; };
  let zone = '';
  const setZone = (z) => { z = ZONES[z] ? z : 'outdoor'; if (z === zone) return; zone = z; const [sec, mix] = ZONES[z]; conv.buffer = makeIr(sec); wet.gain.setTargetAtTime(mix, ac.currentTime, 0.3); };
  setZone('outdoor');
  let eng = null, amb = [];

  const thump = (f0, f1, dur, vel) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vel, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02); };
  const nz = (type, freq, q, dur, vel, delay = 0) => { const sN = noise(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime + delay; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vel, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); sN.connect(f); f.connect(g); g.connect(out); sN.start(t, Math.random()); sN.stop(t + dur + 0.03); };
  const ring = (freq, dur, vel) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = 'triangle'; o.frequency.value = freq; g.gain.setValueAtTime(vel, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02); };
  // Kroki zależne od podłoża; run = bieg (mocniej i szybciej), heavy = ciężki but/pancerz.
  const step = (kind = 'grass', run = false, heavy = false) => {
    const v = (run ? 1.25 : 1) * (heavy ? 1.3 : 1), r = 0.88 + Math.random() * 0.24;
    switch (kind) {
      case 'road': thump(150 * r, 60, 0.07, 0.16 * v); nz('bandpass', 2000 * r, 0.8, 0.07, 0.14 * v); break;
      case 'sand': nz('bandpass', 700 * r, 0.6, 0.16, 0.13 * v); nz('highpass', 3500, 0.5, 0.1, 0.03 * v, 0.02); break;
      case 'snow': nz('bandpass', 480 * r, 0.7, 0.14, 0.12 * v); nz('highpass', 4200, 0.4, 0.07, 0.05 * v, 0.03); thump(90, 50, 0.1, 0.07 * v); break;
      case 'wood': thump(190 * r, 85, 0.1, 0.2 * v); ring(260 * r, 0.12, 0.05 * v); nz('bandpass', 900, 1, 0.05, 0.08 * v); break;
      case 'metal': thump(220 * r, 100, 0.06, 0.12 * v); ring(780 * r, 0.28, 0.07 * v); ring(1190 * r, 0.2, 0.04 * v); break;
      case 'gravel': for (let k = 0; k < 4; k++) nz('bandpass', 2400 * (0.7 + Math.random() * 0.8), 1.4, 0.04, 0.09 * v, k * 0.02); thump(100, 55, 0.08, 0.08 * v); break;
      case 'puddle': nz('lowpass', 1100, 0.6, 0.2, 0.16 * v); nz('bandpass', 1800 * r, 2, 0.1, 0.09 * v, 0.03); break;
      case 'dirt': thump(110 * r, 55, 0.09, 0.14 * v); nz('bandpass', 1000 * r, 0.7, 0.09, 0.1 * v); break;
      default: nz('bandpass', 1100 * r, 0.8, 0.1, 0.11 * v); nz('lowpass', 500, 0.5, 0.08, 0.08 * v); thump(95 * r, 55, 0.08, 0.06 * v);
    }
  };
  // Silnik 1.16: charakter zależny od pojazdu, biegi z płynnym „szarpnięciem”, turbo i strzały z wydechu.
  const ENG = { car: { base: 46, span: 130, wave: 'sawtooth', sub: 0.5, cut: 500 }, sport: { base: 62, span: 190, wave: 'sawtooth', sub: 0.5, cut: 900 }, truck: { base: 30, span: 80, wave: 'sawtooth', sub: 0.5, cut: 320 }, bike: { base: 78, span: 230, wave: 'square', sub: 0.5, cut: 1100 }, boat: { base: 34, span: 70, wave: 'triangle', sub: 0.5, cut: 380 }, prop: { base: 40, span: 70, wave: 'sawtooth', sub: 0.25, cut: 700 } };
  const engKind = (t = '') => /truck|bus|tractor|tank|van/.test(t) ? 'truck' : /bike|moto|scooter/.test(t) ? 'bike' : /boat|ship|sail|submarine/.test(t) ? 'boat' : /plane|heli|airplane|jet/.test(t) ? 'prop' : /sport|race|formula|super/.test(t) ? 'sport' : 'car';
  let gearPrev = 0;
  const engineUpdate = (k, nitro, vtype = '') => {
    const P = ENG[engKind(vtype)];
    if (!eng) {
      const o1 = ac.createOscillator(), o2 = ac.createOscillator(), lp = ac.createBiquadFilter(), g = ac.createGain(), tb = ac.createOscillator(), tg = ac.createGain();
      o1.type = P.wave; o2.type = 'square'; lp.type = 'lowpass'; lp.frequency.value = P.cut; g.gain.value = 0.0001; tb.type = 'sine'; tg.gain.value = 0.0001;
      o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(out); tb.connect(tg); tg.connect(out); o1.start(); o2.start(); tb.start();
      eng = { o1, o2, lp, g, tb, tg, kind: engKind(vtype) };
    }
    const t = ac.currentTime, gears = engKind(vtype) === 'boat' || engKind(vtype) === 'prop' ? 1 : 5, x = Math.min(1.3, k) * gears, gear = Math.min(gears - 1, Math.floor(x)), rpm = gears === 1 ? Math.min(1, k) : x - gear;
    const f = P.base + P.span * (0.18 + 0.82 * rpm) * (gears === 1 ? 1 : (0.55 + 0.1 * gear)) + (nitro ? 40 : 0);
    if (gear > gearPrev) { // zmiana biegu: krótki spadek obrotów i „pyknięcie”
      eng.o1.frequency.setValueAtTime(f * 0.7, t); if (k > 0.5) nz('bandpass', 260, 2, 0.08, 0.12);
    }
    gearPrev = gear;
    eng.o1.frequency.setTargetAtTime(f, t, 0.05); eng.o2.frequency.setTargetAtTime(f * P.sub, t, 0.05);
    eng.lp.frequency.setTargetAtTime(P.cut + k * 1700, t, 0.08);
    eng.g.gain.setTargetAtTime(0.045 + k * 0.05 + (nitro ? 0.03 : 0), t, 0.08);
    eng.tb.frequency.setTargetAtTime(1500 + k * 3200, t, 0.1);
    eng.tg.gain.setTargetAtTime(k > 0.55 ? (k - 0.55) * 0.03 : 0.0001, t, 0.15);
    if (nitro && Math.random() < 0.05) nz('bandpass', 180, 1.5, 0.07, 0.2); // strzał z wydechu
  };
  const engineOff = () => {
    if (!eng) return;
    const e = eng; eng = null; gearPrev = 0;
    e.g.gain.setTargetAtTime(0.0001, ac.currentTime, 0.05); e.tg.gain.setTargetAtTime(0.0001, ac.currentTime, 0.05);
    setTimeout(() => { try { e.o1.stop(); e.o2.stop(); e.tb.stop(); e.g.disconnect(); e.tg.disconnect(); } catch (_) { /* już zatrzymany */ } }, 300);
  };
  const ambience = (type) => {
    stopAmbience();
    if (!type || type === 'none' || type === 'clear') return;
    const s = noise(), f = ac.createBiquadFilter(), g = ac.createGain();
    if (type === 'snow') { f.type = 'lowpass'; f.frequency.value = 500; g.gain.value = 0.05; }
    else { f.type = 'highpass'; f.frequency.value = type === 'storm' ? 900 : 1500; g.gain.value = type === 'storm' ? 0.12 : 0.07; }
    s.connect(f); f.connect(g); g.connect(out); s.start();
    amb.push({ s, g });
  };
  const stopAmbience = () => { for (const a of amb) { try { a.s.stop(); a.g.disconnect(); } catch (_) { /* brak */ } } amb = []; };
  const hit = () => {
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.type = 'sawtooth'; o.frequency.setValueAtTime(320, t); o.frequency.exponentialRampToValueAtTime(90, t + 0.14);
    g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.18);
  };
  const swing = () => {
    const s = noise(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime;
    f.type = 'bandpass'; f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(2600, t + 0.12); f.Q.value = 1.2;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + 0.16);
  };
  // ---------- 1.16: grzmot z opóźnieniem, warstwy otoczenia, głosy, motywy ----------
  const thunder = (near = 0.5) => { // near 0 (daleko) … 1 (tuż obok)
    const dur = 2.2 + (1 - near) * 2.6, vel = 0.12 + near * 0.3;
    if (near > 0.6) nz('highpass', 3000, 0.6, 0.12, 0.3 * near);                       // trzask
    const sN = noise(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime;
    f.type = 'lowpass'; f.frequency.setValueAtTime(260 + near * 500, t); f.frequency.exponentialRampToValueAtTime(70, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vel, t + 0.05 + (1 - near) * 0.4);
    for (let k = 0; k < 4; k++) g.gain.linearRampToValueAtTime(vel * (0.9 - k * 0.15) * (0.6 + Math.random() * 0.5), t + 0.3 + k * dur / 5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    sN.connect(f); f.connect(g); g.connect(out); sN.start(t, Math.random()); sN.stop(t + dur + 0.05);
    thump(55, 30, dur * 0.5, 0.12 * near + 0.04);
  };
  const chirp = () => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime, base = 2200 + Math.random() * 2200; o.type = 'sine'; for (let k = 0; k < 3; k++) { o.frequency.setValueAtTime(base * (1 + (k % 2) * 0.25), t + k * 0.09); o.frequency.exponentialRampToValueAtTime(base * (1.3 + k * 0.1), t + k * 0.09 + 0.07); } g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.03, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.32); };
  const cricket = () => { const t = ac.currentTime; for (let k = 0; k < 3; k++) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 4300 + Math.random() * 300; g.gain.setValueAtTime(0.0001, t + k * 0.07); g.gain.exponentialRampToValueAtTime(0.012, t + k * 0.07 + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + k * 0.07 + 0.05); o.connect(g); g.connect(out); o.start(t + k * 0.07); o.stop(t + k * 0.07 + 0.06); } };
  const drip = () => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime, f = 900 + Math.random() * 900; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.8, t + 0.05); g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.14); };
  const lap = () => nz('lowpass', 500 + Math.random() * 300, 0.5, 0.9, 0.05); // plusk fali o brzeg
  const bedState = { wind: null, t: { bird: 2, cricket: 1, drip: 3, lap: 1 } };
  // Otoczenie: wywoływane co klatkę. st: { day 0..1, water, zone, wind 0..1, weather, indoors }
  const bed = (dt, st) => {
    if (!bedState.wind) { const sN = noise(), f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'bandpass'; f.frequency.value = 400; f.Q.value = 0.6; g.gain.value = 0.0001; sN.connect(f); f.connect(g); g.connect(out); sN.start(); bedState.wind = { sN, f, g }; }
    const w = bedState.wind, t = ac.currentTime, k = st.indoors ? 0.25 : 1;
    w.g.gain.setTargetAtTime((0.008 + st.wind * 0.05) * k, t, 0.6); w.f.frequency.setTargetAtTime(300 + st.wind * 700 + Math.sin(t * 0.4) * 80, t, 0.5);
    const T = bedState.t; for (const key in T) T[key] -= dt;
    const rainy = st.weather === 'rain' || st.weather === 'storm';
    if (T.bird <= 0) { T.bird = 2 + Math.random() * 5; if (st.day > 0.45 && !rainy && !st.indoors && !st.cave) chirp(); }
    if (T.cricket <= 0) { T.cricket = 0.25 + Math.random() * 0.5; if (st.day < 0.35 && !rainy && !st.indoors && !st.cave) cricket(); }
    if (T.drip <= 0) { T.drip = 0.8 + Math.random() * 2.4; if (st.cave) drip(); }
    if (T.lap <= 0) { T.lap = 1.3 + Math.random() * 1.2; if (st.water && !st.indoors) lap(); }
    if (st.zone) setZone(st.zone);
  };
  // „Głos” mieszkańca: sylaby z formantami, wysokość i rytm z ziarna (bez nagrań).
  const VOWELS = [[700, 1100], [500, 1800], [300, 2300], [450, 800], [320, 700]];
  const voice = (seed = 1, mood = 'neutral') => {
    let h = 0; for (const ch of String(seed)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const pitch = 90 + (h % 130), n = 3 + (h >>> 4) % 4, t0 = ac.currentTime;
    for (let k = 0; k < n; k++) {
      const [f1, f2] = VOWELS[(h >>> (k + 3)) % VOWELS.length], t = t0 + k * 0.13, o = ac.createOscillator(), a = ac.createBiquadFilter(), b = ac.createBiquadFilter(), g = ac.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(pitch * (1 + (mood === 'angry' ? -0.1 : mood === 'happy' ? 0.15 : 0) + ((h >>> k) % 5) * 0.03), t);
      o.frequency.linearRampToValueAtTime(pitch * (k === n - 1 && mood !== 'angry' ? 1.25 : 0.95), t + 0.11);
      a.type = 'bandpass'; a.frequency.value = f1; a.Q.value = 5; b.type = 'bandpass'; b.frequency.value = f2; b.Q.value = 7;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      o.connect(a); o.connect(b); a.connect(g); b.connect(g); g.connect(out); o.start(t); o.stop(t + 0.14);
    }
  };
  // Motyw przewodni (np. boss, miasto): krótka fraza z ziarna, grana dzwonkiem lub „mosiądzem”.
  const motif = (seed = 1, kind = 'bell') => {
    let h = 0; for (const ch of String(seed)) h = (h * 33 + ch.charCodeAt(0)) >>> 0;
    const scale = kind === 'brass' ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9], root = 52 + (h % 7), t0 = ac.currentTime + 0.02;
    for (let k = 0; k < 5; k++) {
      const deg = scale[(h >>> (k * 2)) % 5], f = 440 * Math.pow(2, (root + deg + (k === 4 ? 12 : 0) - 69) / 12), t = t0 + k * (kind === 'brass' ? 0.22 : 0.17), o = ac.createOscillator(), g = ac.createGain(), fl = ac.createBiquadFilter();
      o.type = kind === 'brass' ? 'sawtooth' : 'sine'; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = kind === 'brass' ? 1400 : 5000;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.08, t + (kind === 'brass' ? 0.04 : 0.008)); g.gain.exponentialRampToValueAtTime(0.0001, t + (kind === 'brass' ? 0.4 : 0.8));
      o.connect(fl); fl.connect(g); g.connect(out); o.start(t); o.stop(t + 0.9);
    }
  };
  const jump = () => { nz('bandpass', 1400, 0.8, 0.07, 0.05); thump(180, 320, 0.09, 0.05); };
  const land = (hard = 0.5) => { thump(120, 45, 0.12, 0.12 * hard + 0.04); nz('bandpass', 900, 0.8, 0.1, 0.08 * hard); };
  const splash = () => { nz('lowpass', 1400, 0.5, 0.35, 0.18); nz('bandpass', 2400, 1.5, 0.15, 0.07, 0.04); };
  const pickup = () => { ring(880, 0.18, 0.05); setTimeout(() => ring(1318, 0.3, 0.05), 70); };
  const crash = (k = 0.7) => { nz('bandpass', 600, 0.7, 0.25, 0.25 * k); thump(110, 35, 0.3, 0.25 * k); ring(420, 0.35, 0.06 * k); };
  const dispose = () => { engineOff(); stopAmbience(); if (bedState.wind) { try { bedState.wind.sN.stop(); } catch (_) { /* ok */ } } try { out.disconnect(); } catch (_) { /* brak */ } };
  return { step, engineUpdate, engineOff, ambience, stopAmbience, hit, swing, thunder, bed, voice, motif, jump, land, splash, pickup, crash, setZone, dispose };
}
