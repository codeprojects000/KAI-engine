// Skradanka: kradnij dokumenty ukryte między strażnikami, trzymaj się osłon; po zebraniu wszystkiego otwiera się wyjście.
import { put, spread, okSpot, beginTerrain, hero, playerComp, timerComp, check, round, addRule, startMessage } from '../blocks.js';
import { INTRO } from '../dialogs.js';

export const stealthRecipe = {
  id: 'stealth', label: 'Skradanka', goal: 'Wykradnij dokumenty bez alarmu i uciekaj wyjściem.', terrain: true,
  plan(ctx) {
    const { D, L, eff, theme, rng } = ctx;
    const { start, startSlope } = beginTerrain(ctx);
    const docs = [];
    const nd = 3 + ['easy', 'normal', 'hard'].indexOf(ctx.answers.difficulty);
    for (let k = 0; k < nd; k++) { const s = spread(ctx, L.radius * 1.2, 14); if (s) { docs.push(s); put(ctx, 'scroll', s[0], s[1], { name: `Dokument ${k + 1}`, color: '#e8d9a8', components: [{ type: 'collectible', props: { value: 40, sound: 'coin' } }] }); } }
    const speed = Math.min(D.patrolSpeed, round(eff * 0.7, 1)), enemy = ctx.answers.enemy || 'guard';
    let made = 0;
    for (const d of docs) {
      const r = 5 + D.patrolR, cx = d[0] + (rng() - 0.5) * 6, cz = d[1] + (rng() - 0.5) * 6;
      const pts = [[cx - r, 0, cz - r * 0.6], [cx + r, 0, cz - r * 0.6], [cx + r, 0, cz + r * 0.6], [cx - r, 0, cz + r * 0.6]];
      put(ctx, enemy, cx, cz, { name: `Strażnik ${++made}`, color: '#2a3a5a', components: [{ type: 'npc-path', props: { speed, loop: true, points: pts } }, { type: 'hazard', props: {} }] });
      put(ctx, 'lantern', cx + r, cz - r * 0.6, { name: 'Latarnia strażnika' });
    }
    // Czujne straże: wyczuwają dopiero z bliska (zasięg 11 m), więc osłony mają sens.
    const chaseSpeed = round(eff * D.chase * 0.9, 1);
    for (let k = 0; k < D.chasers; k++) { const s = spread(ctx, L.radius * 1.1, 14); if (s) put(ctx, enemy, s[0], s[1], { name: `Wartownik ${k + 1}`, color: '#1f2a44', components: [{ type: 'chaser', props: { speed: chaseSpeed, range: 11 } }] }); }
    // Osłony: żywopłoty, skrzynie i beczki skupione w kępy.
    for (let k = 0; k < Math.round(9 * L.scale); k++) { const s = spread(ctx, L.radius * 1.2, 5); if (s) { put(ctx, ['hedge', 'crate', 'barrel'][k % 3], s[0], s[1], { name: 'Osłona' }); put(ctx, theme.decor[Math.floor(rng() * theme.decor.length)], s[0] + 2, s[1] + 1, { name: 'Dekoracja' }); } }
    let exit = null;
    for (let k = 0; k < 20 && !exit; k++) { const a = rng() * 6.283, x = Math.round(start[0] + Math.cos(a) * L.radius * 1.3), z = Math.round(start[1] + Math.sin(a) * L.radius * 1.3); if (okSpot(ctx, x, z)) exit = [x, z]; }
    exit = exit || [start[0] + 10, start[1]];
    ctx.placed.push(exit);
    const gate = put(ctx, 'goal', exit[0], exit[1], { name: 'Wyjście', color: '#4ad47a', visible: false, components: [{ type: 'goal', props: { message: 'Zniknąłeś bez śladu!' } }] });
    put(ctx, 'exitsign', exit[0] + 1.5, exit[1], { name: 'Znak wyjścia' });
    const tour = [start, ...docs, exit].reduce((s, p, i, a) => s + (i ? Math.hypot((p[0] ?? 0) - (a[i - 1][0] ?? 0), (p[1] ?? 0) - (a[i - 1][1] ?? 0)) : 0), 0);
    const par = tour / (eff * 0.8) + docs.length * 3;
    hero(ctx, start, [playerComp(D), timerComp(par * D.slackFactor + 30)]);
    addRule(ctx.p, { type: 'collectAll' }, [{ type: 'message', text: 'Masz wszystkie dokumenty! Wyjście otwarte.', seconds: 3 }, { type: 'show', target: gate.id }]);
    startMessage(ctx.p, INTRO.stealth(docs.length));
    return {
      score: 50 - startSlope * 40 + (docs.length === nd ? 40 : 0) + (made ? 10 : 0), spawn: start, par, compass: true,
      checks: [check(docs.length === nd, `Ukryto ${docs.length} z ${nd} dokumentów, każdy pod okiem strażnika.`), check(chaseSpeed < eff, `Wartownicy biegną ${chaseSpeed} m/s (zasięg 11 m), gracz realnie ${round(eff)} m/s.`)],
      notes: [`${made} strażników z latarniami patroluje trasy, ${D.chasers} wartowników gania z bliska. Wyjście otwiera się po zebraniu dokumentów.`]
    };
  }
};
