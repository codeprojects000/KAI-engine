// Kreator gry: odpowiedzi na pytania -> gotowy projekt. Fasada nad przepisami gier (gen/recipes), klockami (gen/blocks),
// tabelą balansu (gen/balance), motywami, dodatkami i botem testującym.
// Program nie zgaduje: skoki sprawdza prawdziwą fizyką gry, teren ocenia po nachyleniu, limity czasu liczy z długości trasy,
// a gotową grę „przechodzi” botem. Z jednego ziarna powstaje kilka wariantów; wybierany jest najlepszy. Bez AI.
import { addShortcuts, makeTutorial, HUD_FOR } from './kai15.js';
import { createProject } from './project.js';
import { MUSIC_STYLES } from './music.js';
import { regenerate, mulberry32 } from './terrain.js';
import { jumpSpeed, landTime, horizontalReach, runSpeed, measureJump, pairOk, makeCtx, round, check } from './gen/blocks.js';
import { DIFFICULTY, DIFF_ORDER, LENGTHS, PLACES, TIMES, MUSIC_BY_KIND, MUSIC_LABELS, LEVEL_OPTIONS, LADDER, livesFor } from './gen/balance.js';
import { THEMES, THEME_ORDER, themeOf } from './gen/themes.js';
import { RECIPES, getRecipe } from './gen/recipes/index.js';
import { EXTRAS, applyExtras } from './gen/extras.js';
import { playtest } from './gen/bot.js';
import { BONUSES, FOLK_COUNTS, ANIMAL_SETS } from './gen/ai.js';
import { HEROES, HERO_COLORS, VEHICLES, ENEMIES, WEATHER, LIVES_OPTIONS } from './gen/options.js';
import { buildMissions } from './gen/world.js';
import { WORLD_OPTIONS, withWorld, applyLive } from './gen/live.js';
import { applyArch } from './gen/arch.js';
import { LANDMARK_OPTIONS, GUIDE_OPTIONS, CHALLENGE_OPTIONS, MENU_OPTIONS, LOADING_OPTIONS, HELPER_OPTIONS, FEEL_OPTIONS, CAMERA_OPTIONS, HUD_OPTIONS, ENEMY_SPEED_OPTIONS, TIME_OPTIONS, SCENERY, IDEAS, LOOK_OPTIONS, DRIVE_OPTIONS, DETAIL_OPTIONS, RULE_OPTIONS } from './gen/settings-opts.js';

export { IDEAS, SCENERY };
const MUSIC_HINTS = Object.fromEntries(MUSIC_STYLES.map(m => [m.id, m.desc || '']));
export { jumpSpeed, landTime, horizontalReach, runSpeed, measureJump, pairOk, DIFFICULTY, LENGTHS, PLACES, TIMES, MUSIC_BY_KIND, MUSIC_LABELS, THEMES, RECIPES, EXTRAS };

export const KINDS = RECIPES.map(r => ({ id: r.id, label: r.label, goal: r.goal }));

// Pytania kreatora. section: grupa w panelu bocznym; skipFor: rodzaje gier, dla których pytanie jest pomijane; art: klucz ilustracji.
const opt = (id, label, hint = '', art) => ({ id, label, hint, art: art || id });
export const QUESTIONS = [
  { id: 'kind', section: 'Gra', text: 'Jaka ma być gra?', options: KINDS.map(k => opt(k.id, k.label, k.goal)) },
  { id: 'difficulty', section: 'Gra', text: 'Jak trudna?', options: [
    opt('easy', 'Łatwa', 'Bezpieczne skoki i dużo czasu'), opt('normal', 'Średnia', 'Zrównoważona'), opt('hard', 'Trudna', 'Małe platformy, mało czasu')] },
  { id: 'length', section: 'Gra', text: 'Jak długa?', options: Object.entries(LENGTHS).map(([id, l]) => opt(id, l.label, `ok. ${l.n} elementów`, 'len-' + id)) },
  { id: 'levels', section: 'Gra', text: 'Jeden poziom czy seria?', options: Object.entries(LEVEL_OPTIONS).map(([id, label]) => opt(Number(id), label, Number(id) > 1 ? 'Trudność rośnie z poziomu na poziom' : 'Jedna plansza', 'lv-' + id)) },
  { id: 'world', section: 'Świat', text: 'Jak bardzo ma się dziać w świecie?', skipFor: ['parkour', 'maze', 'boss', 'arena'], options: WORLD_OPTIONS.map(o => opt(o.id, o.label, o.hint)) },
  { id: 'theme', section: 'Świat', text: 'Jaki motyw świata?', options: THEME_ORDER.map(id => opt(id, THEMES[id].label, THEMES[id].decor.slice(0, 3).join(', '))) },
  { id: 'place', section: 'Świat', text: 'Jaki kształt terenu? (parkour i labirynt nie mają terenu, wyścig jest na łące)', skipFor: ['parkour', 'maze'], options: Object.entries(PLACES).map(([id, label]) => opt(id, label, 'Losowany z ziarna', 'place-' + id)) },
  { id: 'time', section: 'Świat', text: 'Która pora dnia?', options: Object.entries(TIMES).map(([id, t]) => opt(id, t.label, '', 'time-' + id)) },
  { id: 'weather', section: 'Świat', text: 'Jaka pogoda?', options: WEATHER.map(w => opt(w.id, w.label, w.hint, 'weather-' + w.id)) },
  { id: 'scenery', section: 'Świat', text: 'Jakie dekoracje tematyczne dodać? (można kilka)', multi: true, skipFor: ['parkour', 'maze', 'boss', 'arena'], options: SCENERY.map(s => opt(s.id, s.label, s.hint, 'scn-' + s.id)) },
  { id: 'landmarks', section: 'Świat', text: 'Jakie punkty orientacyjne postawić? (można kilka)', multi: true, skipFor: ['parkour', 'maze', 'boss', 'arena'], options: LANDMARK_OPTIONS.map(o => opt(o.id, o.label, o.hint, 'landmark-' + o.id)) },
  { id: 'detail', section: 'Świat', text: 'Ile drobnych detali w okolicy?', skipFor: ['parkour', 'maze', 'boss', 'arena'], options: DETAIL_OPTIONS.map(o => opt(o.id, o.label, o.hint, 'detail-' + o.id)) },
  { id: 'hero', section: 'Postacie', text: 'Kim grasz?', options: HEROES.map(h => opt(h.id, h.label, h.hint, 'hero-' + h.id)) },
  { id: 'heroColor', section: 'Postacie', text: 'Jaki kolor ubrania (lub auta)?', options: HERO_COLORS.map(c => opt(c.id, c.label, '', 'color')) },
  { id: 'vehicle', section: 'Postacie', text: 'Jakim pojazdem jedziesz?', skipFor: ['collect', 'house', 'defend', 'parkour', 'maze', 'hunt', 'escape', 'boss', 'survival', 'arena', 'courier', 'stealth', 'rescue', 'relic'], options: VEHICLES.map(v => opt(v.id, v.label, v.hint, 'veh-' + v.id)) },
  { id: 'enemy', section: 'Przeciwnicy i AI', text: 'Kim są przeciwnicy?', skipFor: ['parkour', 'maze', 'race', 'courier'], options: ENEMIES.map(e => opt(e.id, e.label, e.hint, 'hero-' + e.id)) },
  { id: 'ai', section: 'Przeciwnicy i AI', text: 'Jak sprytni są przeciwnicy?', skipFor: ['parkour', 'maze', 'race', 'boss', 'arena', 'courier'], options: [
    opt('patrol', 'Patrol', 'Chodzą stałą trasą', 'ai-patrol'), opt('smart', 'Mądrzy strażnicy', 'Ruszają za tobą, gdy podejdziesz', 'ai-smart'), opt('hunters', 'Łowcy', 'Gonią z daleka, ale są wolniejsi', 'ai-hunters')] },
  { id: 'folk', section: 'Świat żyje', text: 'Ilu mieszkańców ma chodzić po okolicy?', skipFor: ['parkour', 'maze', 'boss', 'arena'], options: Object.keys(FOLK_COUNTS).map(id => opt(id, { none: 'Nikogo', few: 'Kilku (3)', many: 'Tłum (6)' }[id], id === 'none' ? '' : 'Chodzą, zagadują i mają własne dymki', 'folk-' + id)) },
  { id: 'animals', section: 'Świat żyje', text: 'Jakie zwierzęta mają biegać?', skipFor: ['parkour', 'maze', 'boss', 'arena'], options: Object.keys(ANIMAL_SETS).map(id => opt(id, { none: 'Żadne', farm: 'Gospodarstwo', pets: 'Zwierzaki domowe', wild: 'Łąka i stajnia' }[id], { none: '', farm: 'Krowa, owca, świnia, kura, kaczka', pets: 'Pies, kot, królik, kaczka', wild: 'Króliki uciekają, konie spacerują' }[id], 'animals-' + id)) },
  { id: 'bonuses', section: 'Pomoc i bonusy', text: 'Jakie bonusy rozrzucić? (można kilka)', multi: true, skipFor: ['maze', 'boss', 'arena'], options: BONUSES.map(b => opt(b.id, b.label, b.hint, 'bonus-' + b.id)) },
  { id: 'lives', section: 'Pomoc i bonusy', text: 'Ile żyć?', options: LIVES_OPTIONS.map(l => opt(l.id, l.label, l.hint, 'lives-' + l.id)) },
  { id: 'adaptive', section: 'Pomoc i bonusy', text: 'Czy gra ma pomagać, gdy giniesz?', options: [opt('on', 'Tak, adaptacyjna', 'Po kilku porażkach wrogowie zwalniają', 'help-on'), opt('off', 'Nie, bez pomocy', 'Stały poziom trudności', 'help-off')] },
  { id: 'feel', section: 'Ustawienia gry', text: 'Jakie ma być czucie sterowania?', options: FEEL_OPTIONS.map(o => opt(o.id, o.label, o.hint, 'feel-' + o.id)) },
  { id: 'camera', section: 'Ustawienia gry', text: 'Jaka kamera?', options: CAMERA_OPTIONS.map(o => opt(o.id, o.label, o.hint, 'cam-' + o.id)) },
  { id: 'enemySpeed', section: 'Ustawienia gry', text: 'Jak szybcy są wrogowie?', skipFor: ['parkour', 'maze', 'race'], options: ENEMY_SPEED_OPTIONS.map(o => opt(o.id, o.label, o.hint, 'espeed-' + o.id)) },
  { id: 'timeAmount', section: 'Ustawienia gry', text: 'Ile czasu na przejście?', options: TIME_OPTIONS.map(o => opt(o.id, o.label, o.hint, 'timeamt-' + o.id)) },
  { id: 'hud', section: 'Ustawienia gry', text: 'Co pokazywać na ekranie gry? (można kilka)', multi: true, options: HUD_OPTIONS.map(o => opt(o.id, o.label, o.hint, 'hud-' + o.id)) },
  { id: 'look', section: 'Grafika', text: 'Jaki styl obrazu?', options: LOOK_OPTIONS.map(o => opt(o.id, o.label, o.hint, 'look-' + o.id)) },
  { id: 'driveStyle', section: 'Grafika', text: 'Jak ma się prowadzić pojazd?', skipFor: ['collect', 'house', 'defend', 'parkour', 'maze', 'hunt', 'escape', 'boss', 'survival', 'arena', 'courier', 'stealth', 'rescue', 'relic'], options: DRIVE_OPTIONS.map(o => opt(o.id, o.label, o.hint, 'drive-' + o.id)) },
  { id: 'guide', section: 'Zasady i misje', text: 'Jak prowadzić gracza do celu?', skipFor: ['parkour', 'maze', 'boss', 'arena'], options: GUIDE_OPTIONS.map(o => opt(o.id, o.label, o.hint, 'guide-' + o.id)) },
  { id: 'challenges', section: 'Zasady i misje', text: 'Jakie wyzwania z medalami dodać? (można kilka)', multi: true, options: CHALLENGE_OPTIONS.map(o => opt(o.id, o.label, o.hint, 'challenge-' + o.id)) },
  { id: 'rules', section: 'Zasady i misje', text: 'Jakie klocki zasad dodać? (można kilka)', multi: true, skipFor: ['parkour', 'maze', 'boss', 'arena'], options: RULE_OPTIONS.map(o => opt(o.id, o.label, o.hint, 'rule-' + o.id)) },
  { id: 'menuStyle', section: 'Ekrany i menu', text: 'Jakie menu startowe?', options: MENU_OPTIONS.map(o => opt(o.id, o.label, o.hint, 'menu-' + o.id)) },
  { id: 'loadingStyle', section: 'Ekrany i menu', text: 'Jaki ekran ładowania?', options: LOADING_OPTIONS.map(o => opt(o.id, o.label, o.hint, 'load-' + o.id)) },
  { id: 'helper', section: 'Pomocnik w grze', text: 'Jaki ma być pomocnik w grze?', options: HELPER_OPTIONS.map(o => opt(o.id, o.label, o.hint, 'helper-' + o.id)) },
  { id: 'helperName', section: 'Pomocnik w grze', type: 'text', text: 'Jak ma mieć na imię pomocnik? (puste = Kai)', placeholder: 'np. Kai', options: [] },
  { id: 'music', section: 'Dodatki', text: 'Jaka muzyka?', options: Object.entries(MUSIC_LABELS).map(([id, label]) => opt(id, label, MUSIC_HINTS[id] || '', 'mus-' + id)) },
  { id: 'extras', section: 'Dodatki', text: 'Co jeszcze dodać? (można kilka)', multi: true, options: EXTRAS.map(e => ({ ...e, art: 'extra-' + e.id })) },
  { id: 'title', section: 'Dodatki', type: 'text', text: 'Jak ma się nazywać gra? (puste = nazwa automatyczna)', placeholder: 'np. Przygoda Kai', options: [] }
];
export const DEFAULT_ANSWERS = { kind: 'collect', difficulty: 'normal', length: 'medium', levels: 3, world: 'lively', theme: 'meadow', place: 'plains', time: 'noon', weather: 'clear', hero: 'person', heroColor: '#3c6fd1', vehicle: 'car', enemy: 'guard', ai: 'patrol', folk: 'none', animals: 'none', bonuses: [], lives: 'auto', adaptive: 'on', music: 'auto', extras: [], title: '', scenery: [], feel: 'normal', camera: 'normal', enemySpeed: 'normal', timeAmount: 'normal', hud: ['score', 'timer', 'controls'], menuStyle: 'classic', loadingStyle: 'bars', helper: 'friendly', helperName: '', detail: 'normal', landmarks: [], guide: 'signs', challenges: [], look: 'vivid', driveStyle: 'arcade', rules: [] };

// ---------- Jeden wariant gry ----------
function candidate(a0, seed, userSeed) {
  const recipe = getRecipe(a0.kind);
  const a = withWorld(a0, recipe);
  const rng = mulberry32(seed);
  const D = DIFFICULTY[a.difficulty] || DIFFICULTY.normal;
  const L = LENGTHS[a.length] || LENGTHS.medium;
  const theme = themeOf(a.theme);
  const eff = runSpeed(D.speed);
  const jm = measureJump(D.speed, D.jump);
  const p = createProject(a.length && a.length !== 'medium' && L.label !== D.label ? `${recipe.label} – ${D.label} – ${L.label}` : `${recipe.label} – ${D.label}`);
  p.settings.quality = 'high';
  p.settings.sky = { time: TIMES[a.time]?.time ?? theme.sky, cycle: !!TIMES[a.time]?.cycle, speed: TIMES[a.time]?.cycle ? 0.012 : 0.01 };
  p.settings.fog = { ...p.settings.fog, ...theme.fog };
  p.settings.music = { ...p.settings.music, style: a.music === 'auto' ? (MUSIC_BY_KIND[a.kind] || 'calm') : a.music, seed: userSeed };
  p.settings.lives = livesFor(a.kind, a.difficulty);
  if (a.lives && a.lives !== 'auto') p.settings.lives = a.lives === 'inf' ? 0 : Number(a.lives);
  p.settings.adaptive = a.adaptive !== 'off';
  const feel = FEEL_OPTIONS.find(o => o.id === a.feel) || FEEL_OPTIONS[0], cam = CAMERA_OPTIONS.find(o => o.id === a.camera) || CAMERA_OPTIONS[1];
  const esp = ENEMY_SPEED_OPTIONS.find(o => o.id === a.enemySpeed) || ENEMY_SPEED_OPTIONS[1], tm = TIME_OPTIONS.find(o => o.id === a.timeAmount) || TIME_OPTIONS[1];
  const hud = Array.isArray(a.hud) ? a.hud : ['score', 'timer', 'controls'];
  p.settings.game = { ...p.settings.game, speedMul: feel.speedMul, jumpMul: feel.jumpMul, fov: cam.fov, camDist: cam.camDist, enemySpeedMul: esp.mul, timeMul: tm.mul, showScore: hud.includes('score'), showTimer: hud.includes('timer'), showControls: hud.includes('controls'), vignette: hud.includes('vignette') };
  { const dv = DRIVE_OPTIONS.find(o => o.id === a.driveStyle) || DRIVE_OPTIONS[0]; p.settings.game = { ...p.settings.game, driveStyle: dv.driveStyle, nitro: dv.nitro, invertSteer: !!dv.invertSteer }; }
  p.settings.look = { style: (LOOK_OPTIONS.find(o => o.id === a.look) || LOOK_OPTIONS[0]).id };
  p.settings.menu = { style: a.menuStyle || 'none', title: '', subtitle: recipe.goal };
  p.settings.loading = { style: a.loadingStyle || 'engine', seconds: 1.8, tips: [] };
  p.settings.helper = { on: a.helper !== 'off', tone: a.helper === 'off' ? 'friendly' : (a.helper || 'friendly'), name: (a.helperName || '').trim().slice(0, 14) || 'Kai', goal: recipe.goal };
  const wx = WEATHER.find(w => w.id === a.weather);
  p.settings.weather = { type: (wx && wx.precip) || 'none' };
  if (wx && wx.fog) p.settings.fog = { ...p.settings.fog, enabled: true, density: (p.settings.fog.density || 0.004) * wx.fog };
  let terrain = null;
  if (recipe.terrain) {
    const type = recipe.place || (PLACES[a.place] ? a.place : theme.place);
    regenerate(p.terrain, { type, seed });
    p.terrain.enabled = true;
    if (theme.ground != null) p.terrain.colors.fill(theme.ground);
    terrain = p.terrain;
    if (type === 'mountains' || type === 'valleys') terrain.maxSlopeHint = 0.7;
  } else p.terrain.enabled = false;
  const ctx = makeCtx({ project: p, rng, D, L, eff, jm, theme, answers: { ...a, extras: a.extras || [] }, seed, terrain });
  if (terrain && (terrain.type === 'mountains' || terrain.type === 'valleys')) ctx.maxS = 0.7;
  const res = recipe.plan(ctx);
  const notes = [...res.notes];
  applyExtras(ctx, a.extras || [], recipe, res, notes);
  applyLive(ctx, recipe, res.spawn || [0, 0], notes);
  applyArch(ctx, recipe, res.spawn || [0, 0], notes);
  if (a.title && String(a.title).trim()) p.name = String(a.title).trim().slice(0, 60);
  if ((a.rules || []).includes('missions')) p.settings.missions = buildMissions(p);
  if ((a.rules || []).includes('shop')) p.settings.shop = { on: true };
  if ((a.challenges || []).length) p.settings.game = { ...p.settings.game, medals: [...a.challenges] };
  if ((a.rules || []).includes('dynweather')) p.settings.weather = { ...(p.settings.weather || {}), type: (p.settings.weather && p.settings.weather.type) || 'none', dynamic: true };
  if ((a.rules || []).includes('survival')) p.settings.game = { ...p.settings.game, survival: true };
  if ((a.rules || []).includes('coop')) p.settings.game = { ...p.settings.game, coop: true };
  p.settings.menu.title = (a.title && String(a.title).trim()) ? p.name : recipe.label;
  p.settings.par = res.par ? Math.round(res.par) : 0;
  p.settings.compass = !!res.compass;
  p.objects.forEach(o => { o.gen = true; });
  p.rules.forEach(r => { r.gen = true; });
  const bot = playtest(p);
  // Limit czasu dopasowany do czasu bota (uwzględnia monety z dodatków, ślepe zaułki, omijanie przeszkód).
  const timer = p.objects.flatMap(o => o.components || []).find(c => c.type === 'timer');
  let limitLine = null;
  if (timer && bot.time) {
    const need = Math.max(15, Math.round(bot.time * Math.max(1.5, D.slackFactor * (recipe.timeMul || 1)) / 5) * 5);
    if (need > timer.props.limit) timer.props.limit = need;
    limitLine = `Limit czasu ${timer.props.limit} s to ${round(timer.props.limit / bot.time, 1)}× czasu przejścia przez bota (${Math.round(bot.time)} s).`;
  }
  if (bot.time) p.settings.par = Math.max(p.settings.par, Math.round(bot.time));
  const checks = [...res.checks, check(bot.ok, bot.lines[0])];
  bot.lines.slice(1).forEach(l => notes.push(l));
  if (limitLine) notes.push(limitLine);
  return {
    project: p, score: res.score + (bot.ok ? 15 : -80),
    summary: {
      title: p.name, kind: a.kind, goal: recipe.goal, difficulty: D.label, length: L.label, theme: theme.label,
      lives: p.settings.lives, par: p.settings.par,
      physics: { jumpHeight: D.jump, jumpSpeed: round(jumpSpeed(D.jump)), airTime: round(jm.airTime), reach: round(jm.reach), speed: D.speed, runSpeed: round(eff) },
      checks, notes, bot: { ok: bot.ok, mode: bot.mode, time: Math.round(bot.time || 0) }
    }
  };
}

function bestOf(a, seed, userSeed, tries) {
  let best = null;
  for (let k = 0; k < tries; k++) {
    const c = candidate(a, seed + k * 7919, userSeed);
    if (!best || c.score > best.score) best = c;
  }
  return best;
}

// ---------- Główna funkcja: odpowiedzi + ziarno -> najlepszy z kilku wariantów (opcjonalnie seria poziomów) ----------
export function buildPlan(input = {}, seed = 1) {
  const a = { ...DEFAULT_ANSWERS, ...input, extras: [...(input.extras || [])], bonuses: [...(input.bonuses || [])] };
  const s = Math.max(1, Math.floor(seed) || 1);
  const levels = [1, 3, 5].includes(Number(a.levels)) ? Number(a.levels) : 1;
  const tries = a.kind === 'parkour' ? 5 : 6;
  const ladder = LADDER[a.difficulty] || LADDER.normal;
  const first = bestOf(levels > 1 ? { ...a, difficulty: ladder[0] } : a, s, s, tries);
  const project = first.project;
  const summary = first.summary;
  summary.variants = tries;
  summary.score = Math.round(first.score);
  summary.levels = [{ title: 'Poziom 1', difficulty: summary.difficulty, par: summary.par }];
  if (levels > 1) {
    const rest = [];
    for (let i = 1; i < levels; i++) {
      const vary = a.world !== 'calm' ? { time: a.time === 'noon' ? ['noon', 'sunset', 'night', 'morning', 'sunset'][i] : a.time, weather: a.weather === 'clear' ? ['clear', 'clear', 'fog', 'clear', 'rain'][i] : a.weather } : {};
      const lv = bestOf({ ...a, ...vary, difficulty: ladder[i] }, s + i * 104729, s, 3);
      const lp = lv.project;
      rest.push({ name: `Poziom ${i + 1}`, settings: { sky: lp.settings.sky, fog: lp.settings.fog, music: lp.settings.music, lives: lp.settings.lives, par: lp.settings.par, compass: lp.settings.compass }, terrain: lp.terrain, objects: lp.objects, rules: lp.rules });
      summary.levels.push({ title: `Poziom ${i + 1}`, difficulty: lv.summary.difficulty, par: lp.settings.par, ok: lv.summary.bot.ok });
      if (!lv.summary.bot.ok) summary.checks.push(check(false, `Poziom ${i + 1}: bot nie przeszedł gry.`));
    }
    project.series = { levels: rest };
    project.name = `${project.name} (seria ${levels} poziomów)`;
    summary.title = project.name;
  }
  try {
    if (a.kind === 'race' && addShortcuts(project, 2)) summary.checks.push(check(true, 'Wyścig ma skróty z przyspieszaczami.'));
    const g15 = { tutorial: makeTutorial(project), ghost: true, craft: true, introText: String(project.name || '').split(' – ')[0] };
    project.settings.game15 = { ...(project.settings.game15 || {}), ...g15 };
    if (!project.settings.hudStyle) project.settings.hudStyle = HUD_FOR(a.kind, project.settings.look?.style || '');
  } catch (_) { /* dodatki 1.15 są opcjonalne */ }
  project.generated = { answers: a, seed: s };
  return { project, summary };
}

// Przebudowuje wygenerowaną grę z nowymi parametrami, ale zachowuje obiekty i reguły dodane ręcznie (bez znacznika gen).
export function rebuildPlan(project, patch = {}) {
  const gen = project.generated;
  if (!gen) return null;
  const answers = { ...gen.answers, ...(patch.answers || {}) };
  const seed = patch.seed ?? gen.seed;
  const plan = buildPlan(answers, seed);
  const manualObjects = project.objects.filter(o => !o.gen);
  const manualRules = project.rules.filter(r => !r.gen);
  const next = plan.project;
  const ids = new Set([...next.objects, ...manualObjects].map(o => o.id));
  manualObjects.forEach(o => { if (o.parent && !ids.has(o.parent)) o.parent = null; });
  const merged = { ...project, name: next.name, settings: { ...project.settings, ...next.settings }, terrain: next.terrain, objects: [...next.objects, ...manualObjects], rules: [...next.rules, ...manualRules], series: next.series, generated: next.generated };
  if (!merged.series) delete merged.series;
  plan.project = merged;
  plan.summary.kept = manualObjects.length;
  return plan;
}
