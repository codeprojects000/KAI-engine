// Muzyka generowana w przeglądarce: melodia, bas, akordy, arpeggio i perkusja z wybranego stylu. Bez plików audio.
// Moduł czysty (bez WebAudio), więc da się go testować w Node. Brzmienie nut (kind) opisuje runtime/music.js.
//
// Styl = tempo + gama + progresja akordów + wzorce perkusji (16 kroków na takt) + ustawienia melodii i basu.
// Nowy styl: dopisz obiekt do STYLES. Wzorce perkusji to ciągi znaków: 'x' = uderzenie, 'o' = cichsze, '.' = cisza.

const P = (s) => s.replace(/\s/g, '');
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MIN_PENT = [0, 3, 5, 7, 10];
const MAJ_PENT = [0, 2, 4, 7, 9];

// prog: [przesunięcie w półtonach od tonacji, 'm' | 'M'] na każdy takt (powtarza się).
const STYLES = [
  { id: 'calm', label: 'Spokojna (łąka)', bpm: 84, root: 57, scale: MAJ_PENT, prog: [[0, 'M'], [5, 'M'], [7, 'M'], [5, 'M']], lead: { wave: 'triangle', density: 0.6, oct: 1, vel: 0.12 }, bass: { type: 'sine', pat: 'whole' }, pad: true, desc: 'Łagodne dźwięki do zbierania i spaceru.' },
  { id: 'happy', label: 'Wesoła (miasto)', bpm: 116, root: 57, scale: MAJOR, prog: [[0, 'M'], [5, 'M'], [7, 'M'], [5, 'M']], lead: { wave: 'triangle', density: 0.75, oct: 1, vel: 0.12 }, bass: { type: 'sine', pat: 'beat' }, drums: { kick: P('x... .... x... ....'), hat: P('..o. ..o. ..o. ..o.') }, desc: 'Skoczna melodia i prosty rytm.' },
  { id: 'tense', label: 'Napięcie (patrol)', bpm: 96, root: 57, scale: [0, 1, 3, 5, 7, 8, 10], prog: [[0, 'm'], [0, 'm'], [11, 'm'], [10, 'M']], lead: { wave: 'triangle', density: 0.6, oct: 1, vel: 0.11 }, bass: { type: 'sine', pat: 'whole' }, drums: { kick: P('x... .... x... ....'), hat: P('..o. ..o. ..o. ..o.') }, desc: 'Niski puls, gdy coś czai się w pobliżu.' },
  { id: 'adventure', label: 'Przygoda (tor)', bpm: 132, root: 57, scale: MAJ_PENT, prog: [[0, 'M'], [5, 'M'], [2, 'm'], [7, 'M']], lead: { wave: 'triangle', density: 0.8, oct: 1, vel: 0.12 }, bass: { type: 'sine', pat: 'beat' }, drums: { kick: P('x... .... x... ....'), hat: P('..o. ..o. ..o. ..o.') }, desc: 'Szybko i wesoło, jak na wyprawie.' },
  { id: 'phonk', label: 'Phonk (ciemny drift)', bpm: 140, root: 55, scale: MIN_PENT, prog: [[0, 'm'], [8, 'M'], [3, 'M'], [10, 'M']], lead: { wave: 'cowbell', density: 0.55, oct: 1, vel: 0.2, motif: true }, bass: { type: '808', pat: 'slide' }, drums: { kick: P('x..x ..x. .x.. x...'), snare: P('.... x... .... x...'), clap: P('.... x... .... x...'), hat: P('xoxo xoxo xoxo xoxx') }, roll: true, delay: 0.75, desc: 'Cowbell, ciężki bas 808 i szybkie hi-haty. Do driftu i pościgów.' },
  { id: 'synthwave', label: 'Synthwave (neon)', bpm: 108, root: 57, scale: MINOR, prog: [[0, 'm'], [8, 'M'], [3, 'M'], [10, 'M']], lead: { wave: 'sawtooth', density: 0.7, oct: 1, vel: 0.1, motif: true }, bass: { type: 'saw', pat: 'eighth' }, pad: true, arp: true, drums: { kick: P('x... x... x... x...'), snare: P('.... x... .... x...'), hat: P('.o.o .o.o .o.o .o.o') }, delay: 0.75, desc: 'Retro synthy, arpeggio i nocne miasto.' },
  { id: 'chiptune', label: 'Chiptune (8-bit)', bpm: 150, root: 60, scale: MAJOR, prog: [[0, 'M'], [7, 'M'], [9, 'm'], [5, 'M']], lead: { wave: 'square', density: 0.9, oct: 1, vel: 0.09, motif: true }, bass: { type: 'pulse', pat: 'eighth' }, arp: true, drums: { kick: P('x... x... x... x...'), snare: P('.... x... .... x...'), hat: P('xoxo xoxo xoxo xoxo') }, desc: 'Brzmienie starych konsol, do platformówek.' },
  { id: 'epic', label: 'Epicka (bitwa)', bpm: 100, root: 50, scale: MINOR, prog: [[0, 'm'], [8, 'M'], [10, 'M'], [7, 'm']], lead: { wave: 'sawtooth', density: 0.45, oct: 1, vel: 0.1, motif: true }, bass: { type: 'saw', pat: 'beat' }, pad: true, drums: { kick: P('x... .... x.x. ....'), snare: P('.... x... .... x...'), hat: P('o... o... o... o...') }, desc: 'Potężne akordy i wielki rytm do walki z bossem.' },
  { id: 'lofi', label: 'Lo-fi (chill)', bpm: 78, root: 57, scale: MIN_PENT, prog: [[0, 'm'], [5, 'M'], [10, 'M'], [7, 'm']], lead: { wave: 'triangle', density: 0.4, oct: 1, vel: 0.1, motif: true }, bass: { type: 'sine', pat: 'beat' }, pad: true, swing: 0.18, drums: { kick: P('x... ..x. x... ....'), snare: P('.... x... .... x...'), hat: P('o.o. o.o. o.o. o.o.') }, desc: 'Leniwy bit do nauki i spokojnych gier.' },
  { id: 'techno', label: 'Techno (klub)', bpm: 128, root: 57, scale: MIN_PENT, prog: [[0, 'm'], [0, 'm'], [3, 'm'], [0, 'm']], lead: { wave: 'sawtooth', density: 0.35, oct: 0, vel: 0.09, motif: true }, bass: { type: 'saw', pat: 'offbeat' }, arp: true, drums: { kick: P('x... x... x... x...'), clap: P('.... x... .... x...'), hat: P('..x. ..x. ..x. ..x.') }, desc: 'Równy puls kopa i pulsujące synthy.' },
  { id: 'horror', label: 'Horror (cisza i szepty)', bpm: 66, root: 52, scale: [0, 1, 3, 6, 7, 10], prog: [[0, 'm'], [1, 'M'], [0, 'm'], [6, 'M']], lead: { wave: 'sine', density: 0.25, oct: 1, vel: 0.1 }, bass: { type: 'sine', pat: 'whole' }, pad: true, desc: 'Niski dron i rzadkie dźwięki. Do ucieczek.' }
];


// ---------- 1.16: melodie z nastroju ----------
// Nastrój -> własny styl budowany z ziarna: gama, tempo, progresja, perkusja i brzmienia dobrane do klimatu.
const MODES = { harmonic: [0, 2, 3, 5, 7, 8, 11], phrygian: [0, 1, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11] };
export const MOODS = [
  { id: 'mystery', label: 'Tajemniczo', desc: 'Dziwne interwały, powolne pady, rzadka melodia.' },
  { id: 'epic', label: 'Epicko', desc: 'Mocne tempo, perkusja, brzmienie orkiestry.' },
  { id: 'sleepy', label: 'Sennie', desc: 'Wolno, miękko, łagodna pentatonika.' },
  { id: 'joy', label: 'Radośnie', desc: 'Dur, skocznie, jasne brzmienia.' },
  { id: 'danger', label: 'Niebezpiecznie', desc: 'Napięcie, szybki puls, mroczne akordy.' },
  { id: 'wonder', label: 'Zachwyt', desc: 'Lidyjska gama, otwarta przestrzeń, arpeggia.' }
];
export function moodStyle(mood, seed = 1) {
  const r = rng(seed * 7 + 3), pick = (a) => a[Math.floor(r() * a.length)];
  const root = pick([48, 50, 52, 53, 55, 57]);
  const base = { id: 'mood:' + mood, label: 'Nastrój', root };
  const kick = P('x... .... x... ....'), kick2 = P('x... ..x. x... .x..'), snare = P('.... x... .... x...'), hat = P('o.o. o.o. o.o. o.o.');
  if (mood === 'mystery') return { ...base, bpm: 70 + Math.floor(r() * 16), scale: pick([MODES.harmonic, MODES.phrygian]), prog: [[0, 'm'], [pick([1, 8]), 'M'], [0, 'm'], [pick([6, 10]), 'M']], lead: { wave: 'sine', density: 0.3, oct: 1, vel: 0.1, motif: true }, bass: { type: 'sine', pat: 'whole' }, pad: true, delay: 0.75 };
  if (mood === 'epic') return { ...base, bpm: 96 + Math.floor(r() * 24), scale: MINOR, prog: pick([[[0, 'm'], [8, 'M'], [10, 'M'], [7, 'm']], [[0, 'm'], [10, 'M'], [8, 'M'], [7, 'M']]]), lead: { wave: 'sawtooth', density: 0.5, oct: 1, vel: 0.1, motif: true }, bass: { type: 'saw', pat: 'beat' }, pad: true, drums: { kick: kick2, snare, clap: P('................'), hat: P('o... o... o... o...') }, delay: 0.5 };
  if (mood === 'sleepy') return { ...base, bpm: 60 + Math.floor(r() * 14), scale: MAJ_PENT, prog: [[0, 'M'], [5, 'M'], [9, 'm'], [7, 'M']], lead: { wave: 'triangle', density: 0.35, oct: 1, vel: 0.09 }, bass: { type: 'sine', pat: 'whole' }, pad: true, delay: 1 };
  if (mood === 'joy') return { ...base, bpm: 112 + Math.floor(r() * 24), scale: MAJOR, prog: [[0, 'M'], [5, 'M'], [7, 'M'], [5, 'M']], lead: { wave: 'triangle', density: 0.8, oct: 1, vel: 0.12, motif: true }, bass: { type: 'sine', pat: 'beat' }, drums: { kick, snare, clap: P('................'), hat } };
  if (mood === 'danger') return { ...base, bpm: 110 + Math.floor(r() * 30), scale: MODES.phrygian, prog: [[0, 'm'], [1, 'M'], [0, 'm'], [6, 'M']], lead: { wave: 'square', density: 0.4, oct: 1, vel: 0.09, motif: true }, bass: { type: 'saw', pat: 'eighth' }, arp: true, drums: { kick: kick2, snare, clap: P('................'), hat: P('oooo oooo oooo oooo') } };
  return { ...base, bpm: 90 + Math.floor(r() * 20), scale: MODES.lydian, prog: [[0, 'M'], [2, 'M'], [7, 'M'], [4, 'm']], lead: { wave: 'triangle', density: 0.6, oct: 1, vel: 0.11, motif: true }, bass: { type: 'sine', pat: 'beat' }, arp: true, pad: true, delay: 0.75 };
}
const MOODS_FOR_LIST = MOODS.map(m => ({ id: 'mood:' + m.id, label: 'Nastrój: ' + m.label.toLowerCase(), desc: m.desc, bpm: 0, drums: m.id === 'epic' || m.id === 'joy' || m.id === 'danger' }));
export const MUSIC_STYLES = [{ id: 'none', label: '(brak)', desc: 'Bez muzyki.' }, ...MOODS_FOR_LIST, ...STYLES.map(s => ({ id: s.id, label: s.label, bpm: s.bpm, desc: s.desc, drums: !!s.drums }))];

// Mały, deterministyczny generator liczb: to samo ziarno daje tę samą melodię.
function rng(seed) {
  let s = (Math.floor(seed) * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);

// Jedna pętla utworu (domyślnie 8 taktów po 4 uderzenia). Czasy są w sekundach od początku pętli.
export function songPlan(styleId, seed = 1, bars = 8) {
  const st = String(styleId).startsWith('mood:') ? moodStyle(String(styleId).slice(5), seed) : STYLES.find(s => s.id === styleId);
  if (!st) return null;
  const rand = rng(seed + 1);
  const beat = 60 / st.bpm;
  const step = beat / 4;
  const sc = st.scale;
  const len = sc.length;
  const noteOf = (deg, oct = 0) => st.root + 12 * oct + sc[((deg % len) + len) % len] + 12 * Math.floor(deg / len);
  const notes = [];
  const swingAt = (s) => (s % 2 === 1 ? (st.swing || 0) * step : 0);
  const add = (t, dur, midiOrFreq, kind, vel, extra = {}) => notes.push({ t, dur, freq: midiOrFreq > 200 ? midiOrFreq : midiToFreq(midiOrFreq), kind, vel, ...extra });

  // Motyw melodii (8 kroków) powtarzany z wariacjami: dzięki temu utwór ma „hak”, a nie losowy szum.
  const motif = Array.from({ length: 8 }, () => (rand() < st.lead.density ? Math.floor(rand() * len) + len * st.lead.oct : -1));
  let deg = len + Math.floor(rand() * len);
  let prevMidi = st.root + 12;

  for (let bar = 0; bar < bars; bar++) {
    const [coff, q] = st.prog[bar % st.prog.length];
    const third = q === 'm' ? 3 : 4;
    const chord = [coff, coff + third, coff + 7];
    const t0 = bar * 4 * beat;
    const fill = (bar % 4 === 3);

    // Perkusja
    if (st.drums) {
      for (let s = 0; s < 16; s++) {
        const t = t0 + s * step + swingAt(s);
        for (const [kind, pat, base, dur, vel] of [['kick', st.drums.kick, 120, 0.14, 0.3], ['snare', st.drums.snare, 200, 0.12, 0.16], ['clap', st.drums.clap, 1200, 0.1, 0.15], ['hat', st.drums.hat, 7000, 0.05, 0.06]]) {
          const c = pat && pat[s];
          if (c === 'x' || c === 'o') add(t, dur, base, kind, c === 'o' ? vel * 0.55 : vel);
        }
        if (st.roll && fill && s >= 12) add(t + step / 2, 0.04, 7000, 'hat', 0.05);
      }
    }
    // Bas
    const bm = st.root - 24 + coff;
    const bt = st.bass.type;
    if (st.bass.pat === 'whole') add(t0, 4 * beat * 0.92, bm + 12, 'bass', 0.16, { wave: bt });
    else if (st.bass.pat === 'beat') for (let b = 0; b < 4; b++) add(t0 + b * beat, beat * 0.8, bm + 12 + (b === 2 ? 7 : 0), 'bass', 0.14, { wave: bt });
    else if (st.bass.pat === 'eighth') for (let k = 0; k < 8; k++) add(t0 + k * beat / 2, beat / 2 * 0.8, bm + 12 + (k % 4 === 3 ? 12 : 0), 'bass', 0.12, { wave: bt });
    else if (st.bass.pat === 'offbeat') for (let b = 0; b < 4; b++) add(t0 + b * beat + beat / 2, beat * 0.4, bm + 12, 'bass', 0.13, { wave: bt });
    else if (st.bass.pat === 'slide') {
      // Phonk: długie nuty 808 z zsuwaniem wysokości na końcu taktu.
      add(t0, beat * 1.4, bm + 12, '808', 0.34);
      add(t0 + beat * 1.5, beat * 0.9, bm + 12, '808', 0.3);
      add(t0 + beat * 2.5, beat * 0.5, bm + 12 + (rand() < 0.5 ? 0 : 7), '808', 0.3);
      add(t0 + beat * 3, beat * 1.0, bm + 12 - (fill ? 5 : 0), '808', 0.3, { slide: fill ? -5 : 0 });
    }
    // Akordy
    if (st.pad) for (const c of chord) add(t0, 4 * beat * 0.98, st.root + c + 12, 'pad', 0.05);
    // Arpeggio
    if (st.arp) for (let s = 0; s < 16; s++) add(t0 + s * step, step * 0.8, st.root + 12 + chord[s % 3] + (s % 6 >= 3 ? 12 : 0), 'arp', 0.05);
    // Melodia (1.19): mocne części taktu przyciągane do dźwięków akordu, reszta kroczy stopniowo; frazy 4-taktowe z oddechem i kadencją.
    const chordPcs = chord.map(c => (((st.root + c) % 12) + 12) % 12);
    const nearChord = (m) => { let best = m, bd = 99; for (let d = -6; d <= 6; d++) { const x = m + d; if (chordPcs.includes(((x % 12) + 12) % 12) && Math.abs(d) < bd) { best = x; bd = Math.abs(d); } } return best; };
    const ph = bar % 4, last = bar === bars - 1;
    for (let s = 0; s < 8; s++) {
      const t = t0 + s * 2 * step + swingAt(s * 2);
      const strong = s % 4 === 0;
      let midi;
      if (ph === 3 && s >= 4) break;                         // po kadencji cisza: oddech przed nową frazą
      if (ph === 3 && s === 0) {                              // kadencja: długa nuta na pryncypale akordu
        midi = nearChord(prevMidi); if (last) midi = nearChord(st.root + 12 + coff);
        add(t, beat * (last ? 3.4 : 2.4), midi, 'lead', st.lead.vel * 1.1, { wave: st.lead.wave }); prevMidi = midi; continue;
      }
      if (st.lead.motif) {
        let d = motif[s];
        if (ph === 2) d = d < 0 ? d : d + 1;                  // wariacja: kolejny raz motyw o stopień wyżej
        if (d < 0) { if (!strong) continue; midi = nearChord(prevMidi); }
        else { midi = noteOf(d, 0); if (rand() < 0.1) midi = noteOf(d + (rand() < 0.5 ? -1 : 1), 0); }
      } else {
        if (!strong && rand() > st.lead.density) continue;
        deg = Math.min(2 * len - 1, Math.max(len - 2, deg + (rand() < 0.7 ? (rand() < 0.5 ? -1 : 1) : (rand() < 0.5 ? -2 : 2))));
        midi = noteOf(deg, 0);
      }
      while (midi - prevMidi > 7) midi -= 12;
      while (prevMidi - midi > 7) midi += 12;
      midi = Math.max(st.root + 5, Math.min(st.root + 26, midi));
      if (strong) midi = nearChord(midi);
      add(t, step * (strong ? 3.4 : 1.7), midi, 'lead', st.lead.vel * (strong ? 1.08 : 0.85), { wave: st.lead.wave });
      prevMidi = midi;
    }
  }
  return { bpm: st.bpm, length: bars * 4 * beat, notes, delay: (st.delay || 0) * beat, wave: st.lead.wave };
}
