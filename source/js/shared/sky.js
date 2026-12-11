// Pora dnia: pozycja słońca i jasność na podstawie `time` (0–1). Ten sam wzór używa gra i edytor.
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x, a, b) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export function skyState(time = 0.35) {
  const a = (time - 0.25) * Math.PI * 2;
  const sy = Math.sin(a), cy = Math.cos(a);
  const len = Math.hypot(cy, sy, 0.35);
  return {
    dir: [cy / len, sy / len, 0.35 / len],
    sy, cy,
    day: smooth(sy, -0.15, 0.25),
    warm: Math.max(0, 1 - Math.abs(sy) * 4) * (cy > -0.2 ? 1 : 0)
  };
}

// Godzina w formacie HH:MM (0.35 to około 8:24, 0.5 to południe).
export function skyClock(time = 0.35) {
  const minutes = Math.round((((time % 1) + 1) % 1) * 24 * 60) % (24 * 60);
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}
