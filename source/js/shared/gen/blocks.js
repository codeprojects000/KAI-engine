// Wspólne klocki generatora: pomiary fizyki (na prawdziwym silniku), analiza terenu, rozkładanie obiektów,
// składanie reguł. Przepisy gier (recipes/*.js) składają z nich gry. Bez three.js.
import { createObject, uid } from '../project.js';
import { sampleHeight } from '../terrain.js';
import { stepBody, steerBody } from '../physics.js';
import { GRAVITY } from '../config.js';

const G = Math.abs(GRAVITY);
export const DT = 1 / 120;
export const PBOX = { minX: -0.3, maxX: 0.3, minY: 0, maxY: 1.8, minZ: -0.3, maxZ: 0.3 };
export const round = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- Fizyka: wzory i pomiary ----------
export const jumpSpeed = (h) => Math.sqrt(2 * G * h);
export function landTime(v, rise = 0) {
  const disc = v * v - 2 * G * rise;
  return disc < 0 ? 0 : (v + Math.sqrt(disc)) / G;
}
export const horizontalReach = (speed, jumpH, rise = 0) => speed * landTime(jumpSpeed(jumpH), rise); // wzór idealny (bez tarcia)

const newPlayer = (x, y, z) => ({ x, y, z, vx: 0, vy: 0, vz: 0, box: PBOX, dynamic: true, mass: 80, friction: 0.7, restitution: 0, grounded: false });

// Realna prędkość biegu: tarcie w silniku zmniejsza nominalne „speed”. Mierzymy po 3 s biegu.
export function runSpeed(speed) {
  const b = newPlayer(0, 0, 0);
  const env = { colliders: [], ground: () => 0, gravity: -G };
  for (let i = 0; i < 360; i++) { steerBody(b, 1, 0, speed, b.grounded ? 16 : 4, DT); stepBody(b, DT, env); }
  return Math.hypot(b.vx, b.vz);
}
// Zmierzony skok: wysokość szczytu, czas w powietrzu i zasięg z rozbiegu.
export function measureJump(speed, jumpH) {
  const b = newPlayer(0, 0, 0);
  const env = { colliders: [], ground: () => 0, gravity: -G };
  for (let i = 0; i < 240; i++) { steerBody(b, 1, 0, speed, b.grounded ? 16 : 4, DT); stepBody(b, DT, env); }
  const x0 = b.x;
  b.vy = jumpSpeed(jumpH);
  let apex = 0, t = 0;
  do {
    steerBody(b, 1, 0, speed, b.grounded ? 16 : 4, DT); stepBody(b, DT, env); t += DT;
    apex = Math.max(apex, b.y);
  } while (!b.grounded && t < 5);
  return { height: apex, airTime: t, reach: b.x - x0 };
}

// Czas przejazdu dystansu autem startującym z miejsca: przyspieszenie `a` do prędkości maksymalnej `vmax`.
export function driveTime(dist, vmax, a = 14) {
  const tAcc = vmax / a, dAcc = vmax * vmax / (2 * a);
  return dist <= dAcc ? Math.sqrt(2 * dist / a) : tAcc + (dist - dAcc) / vmax;
}

export const boxOf = (p) => ({ minX: p.x - p.size / 2, maxX: p.x + p.size / 2, minY: p.top - 1, maxY: p.top, minZ: p.z - p.size / 2, maxZ: p.z + p.size / 2 });

// Czy gracz biegnący z platformy A skoczy na platformę B? `early` = o ile sekund za wcześnie człowiek naciska skok.
export function pairOk(A, B, D, early = 0.06) {
  const dx = B.x - A.x, dz = B.z - A.z, dist = Math.hypot(dx, dz);
  const ux = dx / dist, uz = dz / dist, m = Math.max(Math.abs(ux), Math.abs(uz));
  const extA = (A.size / 2) / m;
  const b = newPlayer(A.x - ux * extA * 0.7, A.top, A.z - uz * extA * 0.7);
  const env = { colliders: [{ box: boxOf(A) }, { box: boxOf(B) }], ground: () => null, gravity: -G };
  const v = jumpSpeed(D.jump);
  let jumped = false, t = 0, air = 0;
  while (t < 4) {
    const proj = (b.x - A.x) * ux + (b.z - A.z) * uz;
    // W powietrzu człowiek puszcza klawisz, gdy jest nad celem, więc nie przelatuje za platformę.
    const overB = jumped && (b.x - B.x) * ux + (b.z - B.z) * uz > -B.size * 0.15;
    steerBody(b, ux, uz, overB ? 0 : D.speed, b.grounded ? 16 : 4, DT);
    if (!jumped && b.grounded && proj >= extA - 0.1 - early * Math.hypot(b.vx, b.vz)) { b.vy = v; jumped = true; }
    stepBody(b, DT, env); t += DT;
    if (jumped) {
      air += DT;
      if (b.grounded && air > 0.05) {
        return Math.abs(b.x - B.x) <= B.size / 2 + 0.3 && Math.abs(b.z - B.z) <= B.size / 2 + 0.3 && Math.abs(b.y - B.top) < 0.06;
      }
      if (b.y < Math.min(A.top, B.top) - 1.5) return false;
    }
  }
  return false;
}

// ---------- Teren: nachylenie, płaskie miejsca, rozkładanie obiektów ----------
export function slopeAt(t, x, z) {
  const h0 = sampleHeight(t, x, z);
  if (h0 === null) return 9;
  let s = 0;
  for (const [a, b] of [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) {
    const h = sampleHeight(t, x + a, z + b);
    if (h === null) return 9;
    s = Math.max(s, Math.abs(h - h0) / 1.5);
  }
  return s;
}
export const okSpot = (ctx, x, z) => Math.abs(x) <= ctx.t.size / 2 - 6 && Math.abs(z) <= ctx.t.size / 2 - 6 && slopeAt(ctx.t, x, z) <= ctx.maxS;
export const nearest = (placed, x, z) => placed.reduce((m, p) => Math.min(m, Math.hypot(p[0] - x, p[1] - z)), Infinity);
export const groundY = (ctx, x, z) => (ctx.t ? (sampleHeight(ctx.t, x, z) ?? 0) : 0);

// Najlepszy kandydat: z kilku losowych miejsc wybiera to najdalsze od już zajętych (równomierny rozkład).
export function spread(ctx, r, minDist, cx = 0, cz = 0, cand = 28) {
  let best = null, bestD = -1;
  for (let k = 0; k < cand; k++) {
    const a = ctx.rng() * Math.PI * 2, d = Math.sqrt(ctx.rng()) * r;
    const x = Math.round(cx + Math.cos(a) * d), z = Math.round(cz + Math.sin(a) * d);
    if (!okSpot(ctx, x, z)) continue;
    const nd = nearest(ctx.placed, x, z);
    if (nd >= minDist && nd > bestD) { best = [x, z]; bestD = nd; }
  }
  if (best) ctx.placed.push(best);
  return best;
}
// Najbardziej płaskie miejsce w pobliżu środka: tu startuje gracz.
export function flatStart(ctx) {
  let best = [0, 0], bs = Infinity;
  for (let x = -14; x <= 14; x += 2) for (let z = -14; z <= 14; z += 2) {
    const s = slopeAt(ctx.t, x, z) + Math.hypot(x, z) * 0.004;
    if (s < bs) { bs = s; best = [x, z]; }
  }
  return best;
}
// Ścieżka punktów: każdy kolejny leży w zasięgu kroku od poprzedniego i bez stromego zbocza po drodze.
export function trail(ctx, start, count, step) {
  const pts = [];
  let cur = start, heading = ctx.rng() * Math.PI * 2, stuck = 0;
  while (pts.length < count && stuck < 200) {
    const h2 = heading + (ctx.rng() - 0.5) * 1.5;
    const len = step[0] + ctx.rng() * (step[1] - step[0]);
    const x = Math.round(cur[0] + Math.cos(h2) * len), z = Math.round(cur[1] + Math.sin(h2) * len);
    let ok = okSpot(ctx, x, z) && Math.hypot(x, z) <= ctx.radius && nearest(ctx.placed, x, z) >= 2.5;
    if (ok) {
      const ha = sampleHeight(ctx.t, cur[0], cur[1]) ?? 0, hb = sampleHeight(ctx.t, x, z) ?? 0;
      if (Math.abs(hb - ha) / len > 0.5) ok = false;
    }
    if (ok) { pts.push([x, z]); ctx.placed.push([x, z]); cur = [x, z]; heading = h2; stuck = 0; }
    else { stuck++; if (stuck % 6 === 0) { cur = pts.length ? pts[Math.floor(ctx.rng() * pts.length)] : start; heading = ctx.rng() * Math.PI * 2; } }
  }
  return pts;
}
export const pathLength = (start, pts) => pts.reduce((s, p, i) => s + Math.hypot(p[0] - (i ? pts[i - 1][0] : start[0]), p[1] - (i ? pts[i - 1][1] : start[1])), 0);
// Kolejność odwiedzania „do najbliższego” i jej długość.
export function tourLength(start, pts) {
  let cur = start, len = 0;
  const left = pts.slice();
  while (left.length) {
    left.sort((a, b) => Math.hypot(a[0] - cur[0], a[1] - cur[1]) - Math.hypot(b[0] - cur[0], b[1] - cur[1]));
    const n = left.shift();
    len += Math.hypot(n[0] - cur[0], n[1] - cur[1]);
    cur = n;
  }
  return len;
}

// ---------- Kontekst gry i dodawanie obiektów ----------
// ctx zbiera wszystko, czego przepis potrzebuje: projekt, generator losowy, trudność, długość, motyw, pomiary fizyki.
export function makeCtx({ project, rng, D, L, eff, jm, theme, answers, seed, terrain }) {
  return { p: project, rng, D, L, eff, jm, theme, a: answers, answers, seed, t: terrain || null, maxS: 0.5, radius: L.radius * 1.2, placed: [] };
}
export function put(ctx, type, x, z, extra = {}) {
  const o = createObject(type, { position: [round(x), round(groundY(ctx, x, z)), round(z)], ...extra });
  ctx.p.objects.push(o);
  return o;
}
// Zaczyna grę na terenie: wybiera płaski start i go rezerwuje. Zwraca { start, startSlope }.
export function beginTerrain(ctx) {
  const start = flatStart(ctx);
  ctx.placed.push(start);
  return { start, startSlope: slopeAt(ctx.t, start[0], start[1]) };
}
export function hero(ctx, start, comps, extra = {}) {
  return put(ctx, ctx.answers.hero || 'person', start[0], start[1], { name: 'Bohater', color: ctx.answers.heroColor || '#3c6fd1', components: comps, ...extra });
}
export const playerComp = (D, extra = {}) => ({ type: 'tp-player', props: { speed: D.speed, jump: round(jumpSpeed(D.jump)), distance: 6, height: 2.2, ...extra } });
export const timerComp = (seconds) => ({ type: 'timer', props: { limit: Math.max(15, Math.round(seconds / 5) * 5) } });
export const check = (ok, text) => ({ ok: !!ok, text });

// ---------- Reguły ----------
export const win = (text) => [{ type: 'message', text, seconds: 3 }, { type: 'win' }];
export function addRule(project, when, actions) {
  const r = { id: uid('r'), when, actions };
  project.rules.push(r);
  return r;
}
export const startMessage = (project, text, seconds = 3) => addRule(project, { type: 'start' }, [{ type: 'message', text, seconds }]);
