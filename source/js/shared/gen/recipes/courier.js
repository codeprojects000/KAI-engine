// Kurier: zbierz paczki w mieście (przyspieszacze na trasie), potem odwieź wszystko do punktu startowego.
import { put, spread, beginTerrain, hero, playerComp, timerComp, tourLength, check, round, addRule, win, startMessage } from '../blocks.js';
import { INTRO } from '../dialogs.js';

export const courierRecipe = {
  id: 'courier', label: 'Kurier', goal: 'Zbierz wszystkie paczki, a potem dowieź je do bazy na czas.', terrain: true,
  plan(ctx) {
    const { D, L, eff, theme, rng } = ctx;
    const { start, startSlope } = beginTerrain(ctx);
    const n = Math.round((D.chests + 1) * L.scale), parcels = [];
    const colors = ['#e0a030', '#d94a3a', '#3c8fd1', '#7ac45a'];
    for (let k = 0; k < n; k++) {
      const s = spread(ctx, L.radius * 1.4, 10);
      if (!s) continue;
      parcels.push(s); put(ctx, 'giftbox', s[0], s[1], { name: `Paczka ${k + 1}`, color: colors[k % 4], components: [{ type: 'collectible', props: { value: 30, sound: 'coin' } }] });
      if (k % 2 === 1) { const m = [round((s[0] + (parcels[k - 1]?.[0] ?? start[0])) / 2), round((s[1] + (parcels[k - 1]?.[1] ?? start[1])) / 2)]; put(ctx, 'boostpad', m[0], m[1], { name: 'Przyspieszacz', color: '#2ad4ff' }); }
    }
    const base = put(ctx, 'goal', start[0] + 4, start[1], { name: 'Baza kuriera', color: '#e04848', visible: false, components: [{ type: 'goal', props: { message: 'Wszystko dostarczone!' } }] });
    put(ctx, 'mailbox', start[0] + 4, start[1] + 2.4, { name: 'Skrzynka bazy' });
    for (let k = 0; k < Math.round(12 * L.scale); k++) { const s = spread(ctx, L.radius * 1.3, 4); if (s) put(ctx, k % 3 === 0 ? 'lamppost2' : theme.decor[Math.floor(rng() * theme.decor.length)], s[0], s[1], { name: 'Dekoracja' }); }
    const len = tourLength(start, parcels) + Math.hypot(parcels.at(-1)?.[0] - start[0] || 0, parcels.at(-1)?.[1] - start[1] || 0), par = len / (eff * 1.1) + parcels.length * 2;
    hero(ctx, start, [playerComp(D), timerComp(par * D.slackFactor + 20)]);
    addRule(ctx.p, { type: 'collectAll' }, [{ type: 'message', text: 'Komplet paczek! Wracaj do bazy.', seconds: 3 }, { type: 'show', target: base.id }]);
    startMessage(ctx.p, INTRO.courier(parcels.length));
    return {
      score: 50 - startSlope * 40 + (parcels.length / n) * 50, spawn: start, par, compass: true,
      checks: [check(parcels.length === n, `Rozstawiono ${parcels.length} z ${n} paczek.`)],
      notes: [`Trasa po paczkach i z powrotem: ok. ${round(len, 0)} m. Przyspieszacze co drugą paczkę, baza pojawia się po zebraniu wszystkiego.`]
    };
  }
};
