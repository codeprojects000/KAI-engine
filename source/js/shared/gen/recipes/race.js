// Wyścig: wijący się tor, prędkość ograniczona zakrętem, rywale jadący po torze, pozycja i limit czasu.
const RIVAL_CARS = ['sportcar', 'racecar', 'jeep', 'suv', 'taxi'];
import { put, spread, groundY, timerComp, check, round, startMessage, driveTime } from '../blocks.js';
import { createObject } from '../../project.js';
import { INTRO } from '../dialogs.js';

export const raceRecipe = {
  id: 'race', label: 'Wyścig samochodem', goal: 'Dojedź samochodem do mety przed rywalami.', terrain: true, place: 'plains', blocked: ['quest', 'guards'],
  plan(ctx) {
    const { D, L, rng, theme } = ctx;
    const R = L.radius * 2, N = L.points * 2;
    const a1 = 0.08 + 0.14 * rng(), a2 = 0.05 + 0.08 * rng(), f1 = rng() * 6.28, f2 = rng() * 6.28;
    const pts = [];
    for (let k = 0; k < N; k++) {
      const a = (k / N) * Math.PI * 2, r = R * (1 + a1 * Math.sin(2 * a + f1) + a2 * Math.sin(3 * a + f2));
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      pts.push([round(x), round(groundY(ctx, x, z)), round(z)]);
    }
    let minR = Infinity, len = 0;
    for (let k = 0; k < N; k++) {
      const A = pts[(k + N - 1) % N], B = pts[k], C = pts[(k + 1) % N];
      const ab = Math.hypot(B[0] - A[0], B[2] - A[2]), bc = Math.hypot(C[0] - B[0], C[2] - B[2]), ca = Math.hypot(A[0] - C[0], A[2] - C[2]);
      const area2 = Math.abs((B[0] - A[0]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[0] - A[0]));
      if (area2 > 1e-6) minR = Math.min(minR, (ab * bc * ca) / (2 * area2));
      len += bc;
    }
    const turnRate = 2.2;
    const cap = minR * turnRate * 0.85;
    const speed = Math.min(D.carSpeed, Math.floor(cap));
    const gi = Math.floor(N * 0.8);
    const goalLen = len * 0.8;
    const playerT = driveTime(goalLen, speed);
    const par = playerT * 1.1;
    const margin = { easy: 1.5, normal: 1.3, hard: 1.15 }[ctx.a.difficulty] || 1.3;   // o ile wolniejsi od gracza (z rozpędzeniem) muszą być rywale
    ctx.p.objects.push(createObject('route', { name: 'Tor wyścigu', position: [0, 0, 0], params: { points: pts, width: 8, loop: true } }));
    const dx = pts[1][0] - pts[0][0], dz = pts[1][2] - pts[0][2];
    const heading = round(Math.atan2(dx, dz) * 180 / Math.PI, 1);
    const side = [Math.cos(heading * Math.PI / 180), -Math.sin(heading * Math.PI / 180)];
    put(ctx, ctx.answers.vehicle || 'car', pts[0][0], pts[0][2], { name: 'Samochód', color: ctx.answers.vehicleColor || ctx.answers.heroColor || '#d94a3a', rotation: [0, heading, 0], components: [
      { type: 'vehicle', props: { maxSpeed: speed, accel: 14, brake: 26, turnRate } },
      { type: 'follow-camera', props: { distance: 7, height: 3 } },
      timerComp(par * D.slackFactor)] });
    // Rywale: jadą po tym samym torze z prędkością zależną od trudności (zawsze wolniej niż maksimum gracza).
    const rivalColors = ['#2b6cb0', '#f2c12e', '#3d8b3d', '#6b3fa0'];
    const rivalSpeeds = [];
    for (let k = 0; k < D.rivals; k++) {
      const rs = round(Math.min(speed * D.rival * (0.94 + 0.12 * rng()), goalLen / (playerT * margin)), 1);
      rivalSpeeds.push(rs);
      const off = (k % 2 ? 1 : -1) * (2.6 + Math.floor(k / 2) * 2.6);
      put(ctx, RIVAL_CARS[k % RIVAL_CARS.length], pts[0][0] + side[0] * off, pts[0][2] + side[1] * off - 2 * (k + 1), { name: `Rywal ${k + 1}`, color: rivalColors[k % rivalColors.length], rotation: [0, heading, 0], components: [
        { type: 'npc-path', props: { speed: rs, loop: true, points: pts } },
        { type: 'rival', props: { goalIndex: gi } }] });
    }
    put(ctx, 'goal', pts[gi][0], pts[gi][2], { name: 'Meta', color: '#e04848', components: [{ type: 'goal', props: { message: 'Meta! Wygrałeś wyścig.' } }] });
    ctx.placed.push(...pts.map(q => [q[0], q[2]]));
    for (let k = 0; k < Math.round(10 * L.scale); k++) {
      const s = spread(ctx, R * 1.6, 6);
      if (s && Math.hypot(s[0], s[1]) > R * 1.3) put(ctx, theme.decor[k % theme.decor.length], s[0], s[1], { name: 'Ozdoba przy trasie' });
    }
    startMessage(ctx.p, INTRO.race(), 2.5);
    return {
      score: 60 + Math.min(speed, 30) - Math.abs(minR - 18), spawn: [pts[0][0], pts[0][2]], par,
      checks: [
        check(speed >= 10, `Najciaśniejszy zakręt ma promień ${round(minR, 0)} m, więc auto jedzie najwyżej ${speed} m/s (przy zakręcie ${turnRate} rad/s).`),
        check(rivalSpeeds.every(r => (goalLen + 2 * D.rivals) / r > playerT * margin * 0.98), `${D.rivals} rywali jedzie ${Math.min(...rivalSpeeds)}–${Math.max(...rivalSpeeds)} m/s. Gracz z rozpędzeniem dojeżdża w ${round(playerT, 1)} s, rywale potrzebują co najmniej ${round(Math.min(...rivalSpeeds.map(r => (goalLen + 2) / r)), 1)} s, więc wygrana jest możliwa.`)
      ],
      notes: [`Tor: ${N} punktów, okrążenie ${round(len, 0)} m. Meta po 80% okrążenia. Idealny czas około ${Math.round(par)} s, limit ${Math.round(par * D.slackFactor)} s.`]
    };
  }
};
