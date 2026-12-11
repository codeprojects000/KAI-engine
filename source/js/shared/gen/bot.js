// Bot testujący: „przechodzi” wygenerowaną grę i zgłasza, czy się da i ile to zajmie.
// Parkour: łańcuch skoków sprawdzony symulacją fizyki (także na obu końcach ruchu platform).
// Teren i labirynt: najkrótsza droga A* z omijaniem przeszkód do wszystkich celów po kolei.
import { runSpeed, pairOk, round, driveTime } from './blocks.js';
import { sampleHeight } from '../terrain.js';
import { GRAVITY } from '../config.js';

const G = Math.abs(GRAVITY);
const compOf = (o, type) => (o.components || []).find(c => c.type === type);
const BIG = { house: 3.6, castle: 6, tower: 2.5, hut: 2.6, shop: 3, school: 3.6, farm: 3.4, windmill: 2.8, lighthouse: 2.2, gazebo: 2, fountain: 2, well: 1.2 };
const SMALL = { tree: 0.9, oak: 0.9, birch: 0.8, pine: 0.9, palm: 0.7, cactus: 0.6, rock: 1.3, crate: 0.8, barrel: 0.6, statue: 1, hay: 1.3 };

// Prosta kolejka priorytetowa (kopiec binarny).
class Heap {
  constructor() { this.a = []; }
  push(f, v) { const a = this.a; a.push([f, v]); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
  pop() { const a = this.a, top = a[0], last = a.pop(); if (a.length) { a[0] = last; let i = 0; for (;;) { let l = 2 * i + 1, r = l + 1, m = i; if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } } return top; }
  get size() { return this.a.length; }
}

function astar(blocked, W, H, s, g) {
  const idx = (x, z) => z * W + x;
  const dist = new Float32Array(W * H).fill(Infinity);
  const open = new Heap();
  dist[idx(s[0], s[1])] = 0;
  open.push(0, idx(s[0], s[1]));
  const goal = idx(g[0], g[1]);
  const h = (x, z) => { const dx = Math.abs(x - g[0]), dz = Math.abs(z - g[1]); return (dx + dz) + (Math.SQRT2 - 2) * Math.min(dx, dz); };
  while (open.size) {
    const [, cur] = open.pop();
    if (cur === goal) return dist[cur];
    const cx = cur % W, cz = (cur / W) | 0;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      if (!dx && !dz) continue;
      const nx = cx + dx, nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= W || nz >= H || blocked[idx(nx, nz)]) continue;
      if (dx && dz && (blocked[idx(cx + dx, cz)] || blocked[idx(cx, cz + dz)])) continue;   // bez przecinania rogów
      const nd = dist[cur] + (dx && dz ? Math.SQRT2 : 1);
      const ni = idx(nx, nz);
      if (nd < dist[ni]) { dist[ni] = nd; open.push(nd + h(nx, nz), ni); }
    }
  }
  return -1;
}

function platformTest(project, player, D, eff) {
  const plats = project.objects.filter(o => /^Platforma \d+$/.test(o.name)).sort((a, b) => Number(a.name.split(' ')[1]) - Number(b.name.split(' ')[1]));
  const rec = (o, k = 0) => {
    const m = compOf(o, 'mover');
    return { x: o.position[0] + (m ? m.props.dx * k : 0), z: o.position[2] + (m ? m.props.dz * k : 0), size: o.scale[0], top: o.position[1] + o.scale[1] };
  };
  const states = (o) => (compOf(o, 'mover') ? [0, 1] : [0]).map(k => rec(o, k));
  const failed = [];
  let path = 0;
  for (let i = 1; i < plats.length; i++) {
    const as = states(plats[i - 1]), bs = states(plats[i]);
    // Człowiek czeka na dogodny moment: wystarczy, że jakaś kombinacja skrajnych położeń daje udany skok.
    const ok = as.some(a => bs.some(b => pairOk(a, b, D)));
    if (!ok) failed.push(i);
    path += Math.hypot(plats[i].position[0] - plats[i - 1].position[0], plats[i].position[2] - plats[i - 1].position[2]);
  }
  const first = plats[0] && rec(plats[0]);
  const onStart = first && Math.abs(player.position[0] - first.x) < 0.5 && Math.abs(player.position[2] - first.z) < 0.5 && Math.abs(player.position[1] - first.top) < 0.3;
  const goal = project.objects.find(o => compOf(o, 'goal'));
  const last = plats.length && rec(plats[plats.length - 1]);
  const onGoal = goal && last && Math.abs(goal.position[0] - last.x) < 0.5 && Math.abs(goal.position[2] - last.z) < 0.5;
  const time = path / eff + plats.length * 0.9;
  const lines = [`Bot: skoki ${plats.length - 1 - failed.length} z ${plats.length - 1} przechodzą symulację${failed.length ? `, nie przechodzą: ${failed.join(', ')}` : ''}.`, `Bot: start ${onStart ? 'na pierwszej' : 'POZA pierwszą'} platformą, meta ${onGoal ? 'na ostatniej' : 'POZA ostatnią'}.`];
  return { ok: !failed.length && !!onStart && !!onGoal && plats.length >= 3, mode: 'platformy', time, lines };
}

function gridTest(project, player, eff, boss) {
  const objs = project.objects;
  const t = project.terrain?.enabled ? project.terrain : null;
  const blockers = [];
  const add = (x, z, hx, hz) => blockers.push({ minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz });
  for (const o of objs) {
    const [x, , z] = o.position;
    if (o.type === 'box' && o.physics?.enabled && !o.physics.dynamic && o.scale[1] >= 1.5) {
      const hx = o.scale[0] / 2, hz = o.scale[2] / 2, a = ((o.rotation?.[1] || 0) * Math.PI) / 180;
      const ex = Math.abs(Math.cos(a)) * hx + Math.abs(Math.sin(a)) * hz, ez = Math.abs(Math.sin(a)) * hx + Math.abs(Math.cos(a)) * hz;
      add(x, z, ex, ez);
    } else if (BIG[o.type]) add(x, z, BIG[o.type], BIG[o.type]);
    else if (SMALL[o.type]) add(x, z, SMALL[o.type], SMALL[o.type]);
    else if (o.type === 'lava' || o.type === 'spikes') add(x, z, o.scale[0] / 2 + 0.3, o.scale[2] / 2 + 0.3);
  }
  // Granice planszy.
  let minX, maxX, minZ, maxZ;
  if (t) { minX = minZ = -t.size / 2 + 3; maxX = maxZ = t.size / 2 - 3; }
  else {
    minX = minZ = Infinity; maxX = maxZ = -Infinity;
    for (const o of objs) { if (o.type !== 'box') continue; minX = Math.min(minX, o.position[0] - o.scale[0] / 2); maxX = Math.max(maxX, o.position[0] + o.scale[0] / 2); minZ = Math.min(minZ, o.position[2] - o.scale[2] / 2); maxZ = Math.max(maxZ, o.position[2] + o.scale[2] / 2); }
  }
  if (!Number.isFinite(minX)) return { ok: false, mode: 'labirynt', time: 0, lines: ['Bot: brak planszy do przejścia.'] };
  const span = Math.max(maxX - minX, maxZ - minZ);
  const cell = t ? 2 : (span > 200 ? Math.ceil(span / 200) : 1);
  const W = Math.max(2, Math.ceil((maxX - minX) / cell)), H = Math.max(2, Math.ceil((maxZ - minZ) / cell));
  const blocked = new Uint8Array(W * H);
  const pad = 0.45;   // promień gracza z zapasem
  for (const b of blockers) {
    const x0 = Math.max(0, Math.floor((b.minX - pad - minX) / cell)), x1 = Math.min(W - 1, Math.floor((b.maxX + pad - minX) / cell));
    const z0 = Math.max(0, Math.floor((b.minZ - pad - minZ) / cell)), z1 = Math.min(H - 1, Math.floor((b.maxZ + pad - minZ) / cell));
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) blocked[z * W + x] = 1;
  }
  const toCell = (x, z) => [Math.min(W - 1, Math.max(0, Math.floor((x - minX) / cell))), Math.min(H - 1, Math.max(0, Math.floor((z - minZ) / cell)))];
  const snap = (c) => {
    if (!blocked[c[1] * W + c[0]]) return c;
    for (let r = 1; r <= 4; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      const x = c[0] + dx, z = c[1] + dz;
      if (x >= 0 && z >= 0 && x < W && z < H && !blocked[z * W + x]) return [x, z];
    }
    return c;
  };
  const targets = objs.filter(o => compOf(o, 'collectible')).map(o => ({ name: o.name, p: [o.position[0], o.position[2]] }));
  const goals = objs.filter(o => compOf(o, 'goal')).map(o => ({ name: o.name, p: [o.position[0], o.position[2]] }));
  const hasBoss = objs.some(o => compOf(o, 'stompable'));
  if (hasBoss) { const b = objs.find(o => compOf(o, 'stompable')); targets.push({ name: b.name, p: [b.position[0], b.position[2]] }); }
  const order = [];
  let cur = [player.position[0], player.position[2]];
  const left = targets.slice();
  while (left.length) {
    left.sort((a, b) => Math.hypot(a.p[0] - cur[0], a.p[1] - cur[1]) - Math.hypot(b.p[0] - cur[0], b.p[1] - cur[1]));
    const n = left.shift(); order.push(n); cur = n.p;
  }
  goals.sort((a, b) => Math.hypot(b.p[0] - cur[0], b.p[1] - cur[1]) - Math.hypot(a.p[0] - cur[0], a.p[1] - cur[1]));
  // Gdy w grze są monety i meta, zbieramy monety po kolei, a metę dopiero na końcu.
  if (!hasBoss && goals.length) order.push(goals[0]);
  let pos = snap(toCell(player.position[0], player.position[2])), meters = 0;
  const unreachable = [];
  for (const tg of order) {
    const c = snap(toCell(tg.p[0], tg.p[1]));
    const d = astar(blocked, W, H, pos, c);
    if (d < 0) { unreachable.push(tg.name); continue; }
    meters += d * cell;
    pos = c;
  }
  const time = meters / eff + order.length * 0.3;
  const lines = [`Bot: dotarł do ${order.length - unreachable.length} z ${order.length} celów, droga ${round(meters, 0)} m, około ${Math.round(time)} s.`];
  if (unreachable.length) lines.push(`Bot: nieosiągalne: ${unreachable.slice(0, 4).join(', ')}.`);
  return { ok: !unreachable.length && order.length > 0, mode: t ? 'teren' : 'labirynt', time, meters, lines };
}

function raceTest(project, player) {
  const route = project.objects.find(o => o.type === 'route');
  const goal = project.objects.find(o => compOf(o, 'goal'));
  const pts = route?.params?.points || [];
  const near = goal && pts.length ? Math.min(...pts.map(p => Math.hypot(p[0] - goal.position[0], p[2] - goal.position[2]))) : Infinity;
  const rivals = project.objects.filter(o => compOf(o, 'rival'));
  const veh = compOf(player, 'vehicle').props;
  const gi = rivals.length ? compOf(rivals[0], 'rival').props.goalIndex : pts.length - 1;
  let len = 0;
  for (let i = 1; i <= gi && i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]);
  const playerT = driveTime(len, veh.maxSpeed, veh.accel);
  const rivalT = rivals.map(r => (len + Math.hypot(r.position[0] - pts[0][0], r.position[2] - pts[0][2])) / compOf(r, 'npc-path').props.speed);
  const slowest = rivalT.length ? Math.min(...rivalT) : Infinity;
  const lines = [`Bot: meta leży ${Math.round(near)} m od osi toru, rywali: ${rivals.length}.`, `Bot: gracz dojeżdża w ${round(playerT, 1)} s, najszybszy rywal w ${Number.isFinite(slowest) ? round(slowest, 1) : '-'} s.`];
  return { ok: near < 4 && pts.length > 6 && playerT * 1.08 < slowest, mode: 'wyścig', time: playerT, lines };
}

// Zwraca raport: { ok, mode, time, lines }. Nie zmienia projektu.
export function playtest(project) {
  const objs = project.objects;
  const hero = objs.find(o => compOf(o, 'tp-player') || compOf(o, 'fp-player'));
  const car = objs.find(o => compOf(o, 'vehicle'));
  const player = hero || car;
  if (!player) return { ok: false, mode: 'brak', time: 0, lines: ['Bot: w grze nie ma gracza.'] };
  const pc = compOf(player, 'tp-player') || compOf(player, 'fp-player');
  const speed = pc?.props?.speed ?? 5.5;
  const jumpV = pc?.props?.jump ?? 7;
  const D = { speed, jump: (jumpV * jumpV) / (2 * G) };
  const eff = runSpeed(speed);
  let rep;
  if (!hero && car) rep = raceTest(project, player);
  else if (!project.terrain?.enabled && objs.some(o => /^Platforma \d+$/.test(o.name))) rep = platformTest(project, player, D, eff);
  else rep = gridTest(project, player, eff);
  return rep;
}
