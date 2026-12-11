// Labirynt: idealny labirynt (każde dwa pola połączone jedną drogą) z kilkoma pętlami zależnie od trudności.
import { createObject } from '../../project.js';
import { hero, playerComp, timerComp, check, round, startMessage } from '../blocks.js';
import { INTRO } from '../dialogs.js';

const CELL = 4, WALL_H = 2.6, TH = 0.6;

function carve(n, rng, loops) {
  // vw[i][j]: ściana pionowa po lewej stronie komórki (i,j); hw[i][j]: ściana pozioma nad komórką.
  const vw = Array.from({ length: n + 1 }, () => Array(n).fill(true));
  const hw = Array.from({ length: n }, () => Array(n + 1).fill(true));
  const seen = Array.from({ length: n }, () => Array(n).fill(false));
  const stack = [[0, 0]];
  seen[0][0] = true;
  while (stack.length) {
    const [i, j] = stack[stack.length - 1];
    const nb = [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < n && b < n && !seen[a][b]);
    if (!nb.length) { stack.pop(); continue; }
    const [a, b] = nb[Math.floor(rng() * nb.length)];
    if (a !== i) vw[Math.max(a, i)][j] = false; else hw[i][Math.max(b, j)] = false;
    seen[a][b] = true;
    stack.push([a, b]);
  }
  // Pętle: usuwamy losowe wewnętrzne ściany, żeby było kilka dróg (łatwiej na łatwym poziomie).
  const extra = Math.floor(n * n * loops);
  for (let k = 0; k < extra; k++) {
    if (rng() < 0.5) { const i = 1 + Math.floor(rng() * (n - 1)), j = Math.floor(rng() * n); vw[i][j] = false; }
    else { const i = Math.floor(rng() * n), j = 1 + Math.floor(rng() * (n - 1)); hw[i][j] = false; }
  }
  return { vw, hw };
}
function distances(n, vw, hw) {
  const dist = Array.from({ length: n }, () => Array(n).fill(-1));
  dist[0][0] = 0;
  const q = [[0, 0]];
  while (q.length) {
    const [i, j] = q.shift();
    const next = [];
    if (i + 1 < n && !vw[i + 1][j]) next.push([i + 1, j]);
    if (i - 1 >= 0 && !vw[i][j]) next.push([i - 1, j]);
    if (j + 1 < n && !hw[i][j + 1]) next.push([i, j + 1]);
    if (j - 1 >= 0 && !hw[i][j]) next.push([i, j - 1]);
    for (const [a, b] of next) if (dist[a][b] < 0) { dist[a][b] = dist[i][j] + 1; q.push([a, b]); }
  }
  return dist;
}

export const mazeRecipe = {
  id: 'maze', label: 'Labirynt', goal: 'Znajdź wyjście z labiryntu przed końcem czasu.', terrain: false,
  plan(ctx) {
    const { D, L, rng, eff, theme } = ctx;
    const n = L.maze;
    const loops = { easy: 0.12, normal: 0.05, hard: 0 }[ctx.a.difficulty] ?? 0.05;
    const { vw, hw } = carve(n, rng, loops);
    const dist = distances(n, vw, hw);
    let goal = [0, 0], far = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (dist[i][j] > far) { far = dist[i][j]; goal = [i, j]; }
    const x0 = -n * CELL / 2, z0 = -n * CELL / 2;
    const cc = (i, j) => [x0 + (i + 0.5) * CELL, z0 + (j + 0.5) * CELL];
    const phys = { enabled: true, dynamic: false, mass: 1, friction: 0.5, restitution: 0 };
    const W = n * CELL + 8;
    ctx.p.objects.push(createObject('box', { name: 'Podłoga', position: [0, -1, 0], scale: [W, 1, W], color: theme.platform[0], physics: phys }));
    // Ściany łączone w długie odcinki (mniej obiektów).
    let walls = 0;
    const wall = (cx, cz, sx, sz) => { walls++; ctx.p.objects.push(createObject('box', { name: `Ściana ${walls}`, position: [round(cx), 0, round(cz)], scale: [round(sx), WALL_H, round(sz)], color: theme.wall, physics: phys })); };
    for (let i = 0; i <= n; i++) {
      for (let j = 0; j < n;) {
        if (!vw[i][j]) { j++; continue; }
        let j1 = j;
        while (j1 + 1 < n && vw[i][j1 + 1]) j1++;
        wall(x0 + i * CELL, z0 + (j + (j1 - j + 1) / 2) * CELL, TH, (j1 - j + 1) * CELL + TH);
        j = j1 + 1;
      }
    }
    for (let j = 0; j <= n; j++) {
      for (let i = 0; i < n;) {
        if (!hw[i][j]) { i++; continue; }
        let i1 = i;
        while (i1 + 1 < n && hw[i1 + 1][j]) i1++;
        wall(x0 + (i + (i1 - i + 1) / 2) * CELL, z0 + j * CELL, (i1 - i + 1) * CELL + TH, TH);
        i = i1 + 1;
      }
    }
    // Monety w ślepych zaułkach (nagroda za zaglądanie w boczne odnogi).
    const deadEnds = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const open = (!vw[i][j] ? 1 : 0) + (!vw[i + 1][j] ? 1 : 0) + (!hw[i][j] ? 1 : 0) + (!hw[i][j + 1] ? 1 : 0);
      if (open === 1 && !(i === 0 && j === 0) && !(i === goal[0] && j === goal[1])) deadEnds.push([i, j]);
    }
    const maxCoins = Math.round(D.coins * 0.6);
    deadEnds.sort(() => rng() - 0.5).slice(0, maxCoins).forEach(([i, j], k) => {
      const [x, z] = cc(i, j);
      ctx.p.objects.push(createObject('coin', { name: `Moneta ${k + 1}`, color: '#f5c842', position: [round(x), 0.4, round(z)] }));
    });
    const [sx, sz] = cc(0, 0), [gx, gz] = cc(goal[0], goal[1]);
    const solve = far * CELL;
    const par = solve / eff * 1.15 + 5;
    ctx.p.objects.push(createObject(ctx.answers.hero || 'person', { name: 'Bohater', color: ctx.answers.heroColor || '#3c6fd1', position: [round(sx), 0.05, round(sz)], components: [playerComp(D, { distance: 4, height: 1.8 }), timerComp(par * D.slackFactor * 2.4)] }));
    ctx.p.objects.push(createObject('goal', { name: 'Wyjście', color: '#e04848', position: [round(gx), 0, round(gz)], components: [{ type: 'goal', props: { message: 'Znalazłeś wyjście!' } }] }));
    startMessage(ctx.p, INTRO.maze());
    return {
      score: 60 + far * 1.2 + Math.min(deadEnds.length, 12), spawn: [sx, sz], par,
      checks: [check(far >= n, `Wyjście oddalone o ${far} pól (najkrótsza droga ${round(solve, 0)} m), gwarantowane przejście.`)],
      notes: [`Labirynt ${n}×${n}, ${walls} odcinków ścian, ${deadEnds.length} ślepych zaułków (${Math.min(maxCoins, deadEnds.length)} z monetami). Idealny czas około ${Math.round(par)} s, limit ${Math.round(par * D.slackFactor * 2.4)} s.`]
    };
  }
};
