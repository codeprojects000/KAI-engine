// 1.22: wrogowie z różnymi stylami walki, koń do wsiadania i oprawa obrazu dobrana do pory dnia.
import { put, spread } from './blocks.js';

const SKIP_KINDS = new Set(['escape', 'stealth', 'race', 'courier', 'parkour', 'maze']);
const SHOOTERS = new Set(['soldier', 'skeleton', 'robot', 'guard']);

export function applyArch(ctx, recipe, spawn, notes) {
  const a = ctx.answers, p = ctx.p, rng = ctx.rng, out = [];
  if (a.world === 'calm') return;
  const kind = a.kind;
  if (!SKIP_KINDS.has(kind)) {
    const chance = ({ easy: 0.35, normal: 0.5, hard: 0.65 })[a.difficulty] || 0.5;
    const cnt = { shooter: 0, charger: 0, brute: 0 };
    for (const o of p.objects) {
      const comps = o.components || [];
      if (!comps.some(c => c.type === 'chaser') || comps.some(c => c.type === 'archetype')) continue;
      const st = comps.find(c => c.type === 'stompable');
      if (st && /boss/i.test(String(st.props && st.props.name))) continue;
      if (rng() > chance) continue;
      const r = rng();
      const k = r < 0.4 && SHOOTERS.has(o.type) ? 'shooter' : r < 0.7 ? 'charger' : r < 0.85 ? 'brute' : (SHOOTERS.has(o.type) ? 'shooter' : 'charger');
      comps.push({ type: 'archetype', props: { kind: k } });
      if (k === 'brute') { const ch = comps.find(c => c.type === 'chaser'); if (ch) ch.props.speed = Math.max(1.2, Math.round(ch.props.speed * 0.6 * 10) / 10); if (st) st.props.hp = (Number(st.props.hp) || 2) + 1; }
      o.components = comps; cnt[k]++;
    }
    const total = cnt.shooter + cnt.charger + cnt.brute;
    if (total) out.push(`Style wrogów: ${cnt.shooter} strzelców, ${cnt.charger} szarżujących, ${cnt.brute} ciężkich.`);
  }
  if (recipe.terrain && !['arena', 'boss', 'parkour', 'maze'].includes(recipe.id)) {
    const s = spread(ctx, 12, 8, spawn[0], spawn[1]) || spread(ctx, 16, 4, spawn[0], spawn[1]) || spread(ctx, 22, 2.5, spawn[0], spawn[1]) || spread(ctx, 30, 2, spawn[0], spawn[1]);
    if (s) { put(ctx, 'horse', s[0], s[1], { name: 'Koń (E: wsiądź)' }); out.push('Koń do wsiadania.'); }
  }
  // oprawa obrazu: bloom (poświata) zawsze delikatnie, mocniej nocą; ziarno przy stylach filmowych
  const look = p.settings.look = p.settings.look || {};
  if (!look.fx) {
    const night = a.time === 'night' || a.time === 'dusk' || /night|noc/.test(String(a.time || ''));
    const grainy = ['cinematic', 'noir', 'retro'].includes(look.style);
    look.fx = { bloom: night ? 0.55 : 0.28, grain: grainy ? 0.35 : 0, dof: 0 };
    out.push(`Oprawa obrazu: poświata${grainy ? ' i ziarno' : ''}.`);
  }
  notes.push(...out);
}
