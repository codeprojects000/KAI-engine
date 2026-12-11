// Teren: generator proceduralny, próbkowanie wysokości, rzeźbienie i malowanie. Bez three.js.
import { AUTO_COLOR } from './config.js';

// Deterministyczny generator losowy (mulberry32).
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(ix, iy, seed) {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 982451653)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function valueNoise(x, y, seed) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, seed), b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed), d = hash2(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm(x, y, seed, octaves = 5) {
  let amp = 1, freq = 1, sum = 0, norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * valueNoise(x * freq, y * freq, seed + o * 17);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

// Wysokość w metrach dla współrzędnych znormalizowanych u,v w [0,1].
function heightAt(u, v, seed, type) {
  const mountains = Math.pow(fbm(u * 3, v * 3, seed), 2.4) * 46;
  const valleys = (1 - fbm(u * 3, v * 3, seed + 5)) * 18 - 4;
  const plains = fbm(u * 5, v * 5, seed + 9) * 4;
  switch (type) {
    case 'mountains': return mountains + plains * 0.5;
    case 'valleys': return valleys + plains;
    case 'mix': return mountains * 0.6 + valleys * 0.5 + plains * 0.5;
    default: return plains;
  }
}

export function createTerrain({ res = 129, size = 200, seed = 1, type = 'plains' } = {}) {
  const heights = new Array(res * res);
  for (let i = 0; i < res; i++) {
    for (let j = 0; j < res; j++) {
      heights[i * res + j] = round(heightAt(j / (res - 1), i / (res - 1), seed, type));
    }
  }
  return { res, size, seed, type, heights, colors: new Array(res * res).fill(AUTO_COLOR) };
}

export function regenerate(terrain, opts) {
  const t = createTerrain({ res: terrain.res, size: terrain.size, ...opts });
  terrain.seed = t.seed;
  terrain.type = t.type;
  terrain.heights = t.heights;
  terrain.colors = t.colors;
  return terrain;
}

const round = (v) => Math.round(v * 100) / 100;

// Wysokość w świecie (x,z) – interpolacja dwuliniowa. Poza terenem zwraca null.
export function sampleHeight(terrain, x, z) {
  const half = terrain.size / 2;
  if (x < -half || x > half || z < -half || z > half) return null;
  const step = terrain.size / (terrain.res - 1);
  const fj = (x + half) / step, fi = (z + half) / step;
  const j0 = Math.min(Math.floor(fj), terrain.res - 2);
  const i0 = Math.min(Math.floor(fi), terrain.res - 2);
  const tx = fj - j0, tz = fi - i0;
  const r = terrain.res;
  const h = terrain.heights;
  const h00 = h[i0 * r + j0], h01 = h[i0 * r + j0 + 1];
  const h10 = h[(i0 + 1) * r + j0], h11 = h[(i0 + 1) * r + j0 + 1];
  return (h00 * (1 - tx) + h01 * tx) * (1 - tz) + (h10 * (1 - tx) + h11 * tx) * tz;
}

// Rzeźbienie pędzlem. mode: 'raise' | 'lower' | 'smooth'. Zwraca liczbę zmienionych wierzchołków.
export function sculpt(terrain, cx, cz, radius, strength, mode, dt = 1 / 60) {
  const { res, size, heights } = terrain;
  const half = size / 2, step = size / (res - 1);
  const minJ = Math.max(0, Math.floor((cx - radius + half) / step));
  const maxJ = Math.min(res - 1, Math.ceil((cx + radius + half) / step));
  const minI = Math.max(0, Math.floor((cz - radius + half) / step));
  const maxI = Math.min(res - 1, Math.ceil((cz + radius + half) / step));
  let changed = 0;
  const snapshot = mode === 'smooth' ? heights.slice() : null;
  for (let i = minI; i <= maxI; i++) {
    for (let j = minJ; j <= maxJ; j++) {
      const x = -half + j * step, z = -half + i * step;
      const d = Math.hypot(x - cx, z - cz);
      if (d > radius) continue;
      const f = Math.pow(1 - d / radius, 2) * strength * dt;
      const k = i * res + j;
      if (mode === 'raise') heights[k] = round(heights[k] + f * 40);
      else if (mode === 'lower') heights[k] = round(heights[k] - f * 40);
      else if (mode === 'smooth') {
        let sum = 0, n = 0;
        for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
          const ii = i + di, jj = j + dj;
          if (ii < 0 || jj < 0 || ii >= res || jj >= res) continue;
          sum += snapshot[ii * res + jj]; n++;
        }
        const avg = sum / n;
        heights[k] = round(heights[k] + (avg - heights[k]) * Math.min(1, f * 6));
      }
      changed++;
    }
  }
  return changed;
}

// Malowanie: ustawia indeks palety dla wierzchołków w promieniu pędzla.
export function paint(terrain, cx, cz, radius, colorIndex) {
  const { res, size, colors } = terrain;
  const half = size / 2, step = size / (res - 1);
  let changed = 0;
  for (let i = 0; i < res; i++) {
    for (let j = 0; j < res; j++) {
      const x = -half + j * step, z = -half + i * step;
      if (Math.hypot(x - cx, z - cz) <= radius) {
        colors[i * res + j] = colorIndex;
        changed++;
      }
    }
  }
  return changed;
}

// Automatyczny kolor terenu bez malowania: płynne przejścia piasek–trawa–skała–śnieg.
// h – wysokość, ny – składowa Y normalnej (1 = płasko), noise – 0–1 (lekka wariacja).
export function terrainAutoColor(h, ny, noise = 0.5) {
  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  const smooth = (x, a, b) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const grass = [0.31, 0.54, 0.24], sand = [0.79, 0.72, 0.48], rock = [0.48, 0.48, 0.5], snow = [0.93, 0.95, 0.97];
  let c = mix(grass, sand, 1 - smooth(h, 0.6, 2.4));
  c = mix(c, snow, smooth(h, 34, 44));
  c = mix(c, rock, smooth(1 - ny, 0.22, 0.4));
  const v = 1 + (noise - 0.5) * 0.12;
  return c.map(x => clamp01(x * v));
}
