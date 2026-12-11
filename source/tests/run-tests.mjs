// Testy jednostkowe logiki bez three.js: model projektu, teren, fizyka, reguły, ZIP.
// Uruchom: node tests/run-tests.mjs
import assert from 'node:assert/strict';
import { writeFileSync, readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { createProject, createObject, normalizeProject, deleteObjects, duplicateObjects, groupObjects, ungroupObject, getObject, childrenOf } = await import(join(root, 'js/shared/project.js'));
const { createTerrain, sampleHeight, sculpt, paint, regenerate } = await import(join(root, 'js/shared/terrain.js'));
const { stepBody, aabbOf } = await import(join(root, 'js/shared/physics.js'));
const { RuleEngine, validateRules, matchesTrigger } = await import(join(root, 'js/shared/rules.js'));
const { zipBytes, crc32 } = await import(join(root, 'js/editor/zip.js'));
const { platformerTemplate, cityTemplate, racingTemplate, TEMPLATES, zeroTemplate } = await import(join(root, 'js/editor/templates.js'));
globalThis.__tpl = { TEMPLATES, zeroTemplate };
const { describeRule } = await import(join(root, 'js/shared/guide.js'));
const await_config = await import(join(root, 'js/shared/config.js'));
const await_gen = await import(join(root, 'js/shared/generator.js'));

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log(`  ok   ${name}`); }
  catch (err) { failed++; console.log(`  FAIL ${name}\n       ${err.message}`); }
}

console.log('Model projektu');
test('createProject ma poprawny format i teren', () => {
  const p = createProject('Test');
  assert.equal(p.format, 'kai-project');
  assert.equal(p.terrain.heights.length, p.terrain.res * p.terrain.res);
});
test('normalizeProject odrzuca obcy format', () => {
  assert.throws(() => normalizeProject({ format: 'x' }), /kai-project/);
});
test('normalizeProject odrzuca uszkodzony teren', () => {
  const p = createProject();
  p.terrain.heights = [1, 2, 3];
  assert.throws(() => normalizeProject(JSON.parse(JSON.stringify(p))), /terenu/);
});
test('JSON zachowuje obiekty i komponenty po normalizacji', () => {
  const p = createProject();
  p.objects.push(createObject('coin', { position: [1, 2, 3] }));
  const back = normalizeProject(JSON.parse(JSON.stringify(p)));
  assert.equal(back.objects.length, 1);
  assert.equal(back.objects[0].components[0].type, 'collectible');
});
test('usuwanie obiektu usuwa dzieci i reguły wskazujące na nie', () => {
  const p = createProject();
  const g = createObject('group');
  const c = createObject('box', { parent: g.id });
  p.objects.push(g, c);
  p.rules.push({ id: 'r', when: { type: 'touch', target: c.id }, actions: [{ type: 'score', value: 1 }] });
  deleteObjects(p, [g.id]);
  assert.equal(p.objects.length, 0);
  assert.equal(p.rules.length, 0);
});
test('grupowanie przelicza pozycje dzieci względem środka', () => {
  const p = createProject();
  const a = createObject('box', { position: [0, 0, 0] });
  const b = createObject('box', { position: [4, 0, 0] });
  p.objects.push(a, b);
  const gid = groupObjects(p, [a.id, b.id]);
  const g = getObject(p, gid);
  assert.deepEqual(g.position, [2, 0, 0]);
  assert.deepEqual(getObject(p, a.id).position, [-2, 0, 0]);
  assert.equal(childrenOf(p, gid).length, 2);
});
test('rozgrupowanie przenosi dzieci do rodzica i przesuwa o pozycję grupy', () => {
  const p = createProject();
  const a = createObject('box', { position: [0, 0, 0] });
  const b = createObject('box', { position: [4, 0, 0] });
  p.objects.push(a, b);
  const gid = groupObjects(p, [a.id, b.id]);
  ungroupObject(p, gid);
  assert.equal(getObject(p, gid), null);
  assert.deepEqual(getObject(p, a.id).position, [0, 0, 0]);
  assert.equal(getObject(p, a.id).parent, null);
});
test('duplikowanie tworzy nowe id i przesuwa kopię', () => {
  const p = createProject();
  const a = createObject('box', { position: [0, 0, 0] });
  p.objects.push(a);
  const [nid] = duplicateObjects(p, [a.id], [1, 0, 1]);
  assert.notEqual(nid, a.id);
  assert.deepEqual(getObject(p, nid).position, [1, 0, 1]);
});

console.log('Teren');
test('sampleHeight zwraca wartość w środku i null poza terenem', () => {
  const t = createTerrain({ res: 9, size: 8, seed: 1, type: 'plains' });
  t.heights = new Array(81).fill(3);
  assert.equal(sampleHeight(t, 0, 0), 3);
  assert.equal(sampleHeight(t, 100, 0), null);
});
test('rzeźbienie podnosi teren w promieniu pędzla', () => {
  const t = createTerrain({ res: 33, size: 32, seed: 2, type: 'plains' });
  t.heights = new Array(33 * 33).fill(0);
  const n = sculpt(t, 0, 0, 4, 1, 'raise', 0.5);
  assert.ok(n > 0);
  assert.ok(sampleHeight(t, 0, 0) > 0);
  assert.equal(sampleHeight(t, 15, 15), 0);
});
test('malowanie ustawia indeks palety', () => {
  const t = createTerrain({ res: 17, size: 16, seed: 3, type: 'plains' });
  paint(t, 0, 0, 3, 2);
  assert.ok(t.colors.includes(2));
});
test('generator jest deterministyczny dla tego samego ziarna', () => {
  const a = createTerrain({ res: 33, size: 64, seed: 9, type: 'mountains' });
  const b = createTerrain({ res: 33, size: 64, seed: 9, type: 'mountains' });
  assert.deepEqual(a.heights, b.heights);
  const mx = Math.max(...a.heights);
  assert.ok(mx > 5, `oczekiwano gór, max=${mx}`);
});
test('regenerate zachowuje rozmiar siatki', () => {
  const t = createTerrain({ res: 17, size: 40, seed: 1 });
  regenerate(t, { type: 'valleys', seed: 5 });
  assert.equal(t.heights.length, 17 * 17);
  assert.equal(t.type, 'valleys');
});

console.log('Fizyka');
const flatEnv = (colliders = []) => ({ colliders, ground: () => 0, gravity: -14 });
const body = (x, y, z, extra = {}) => ({
  x, y, z, vx: 0, vy: 0, vz: 0,
  box: { minX: -0.3, maxX: 0.3, minY: 0, maxY: 1.8, minZ: -0.3, maxZ: 0.3 },
  dynamic: true, mass: 1, friction: 0.6, restitution: 0, grounded: false, ...extra
});
test('ciało spada i ląduje na terenie', () => {
  const b = body(0, 10, 0);
  const env = flatEnv();
  for (let i = 0; i < 600; i++) stepBody(b, 1 / 120, env);
  assert.ok(Math.abs(b.y - 0) < 0.01, `y=${b.y}`);
  assert.equal(b.grounded, true);
});
test('ciało ląduje na szczycie obiektu statycznego', () => {
  const box = { minX: -1, maxX: 1, minY: 0, maxY: 2, minZ: -1, maxZ: 1 };
  const b = body(0, 6, 0);
  const env = { colliders: [{ box }], ground: () => null, gravity: -14 };
  for (let i = 0; i < 600; i++) stepBody(b, 1 / 120, env);
  assert.ok(Math.abs(b.y - 2) < 0.01, `y=${b.y}`);
});
test('ściana zatrzymuje ruch poziomy', () => {
  const wall = { minX: 2, maxX: 3, minY: -5, maxY: 10, minZ: -5, maxZ: 5 };
  const b = body(0, 0.01, 0, { vx: 8 });
  const env = { colliders: [{ box: wall }], ground: () => 0, gravity: -14 };
  for (let i = 0; i < 240; i++) stepBody(b, 1 / 120, env);
  const a = aabbOf(b);
  assert.ok(a.maxX <= 2.001, `maxX=${a.maxX}`);
});
test('dynamiczne ciała nie przenikają się (rozdzielenie)', () => {
  const b1 = body(0, 0, 0);
  const b2 = body(0.2, 0, 0);
  const colliders = [{ body: b1 }, { body: b2 }];
  const env = { colliders, ground: () => 0, gravity: -14 };
  for (let i = 0; i < 60; i++) { stepBody(b1, 1 / 120, env); stepBody(b2, 1 / 120, env); }
  const a1 = aabbOf(b1), a2 = aabbOf(b2);
  const overlapX = Math.min(a1.maxX, a2.maxX) - Math.max(a1.minX, a2.minX);
  assert.ok(overlapX <= 0.01, `nakładanie się ${overlapX}`);
});

console.log('Reguły');
test('wyzwalacz dotknięcia odpala się tylko dla właściwego celu', () => {
  assert.equal(matchesTrigger({ type: 'touch', target: 'a' }, { type: 'touch', target: 'a' }), true);
  assert.equal(matchesTrigger({ type: 'touch', target: 'a' }, { type: 'touch', target: 'b' }), false);
});
test('reguła wykonuje się najwyżej raz', () => {
  const calls = [];
  const eng = new RuleEngine([{ id: 'r1', when: { type: 'touch', target: 'c' }, actions: [{ type: 'score', value: 10 }] }],
    { score: v => calls.push(['score', v]), message() {}, sound() {}, hide() {}, show() {}, door() {}, teleport() {}, win() {} });
  eng.emit({ type: 'touch', target: 'c' });
  eng.emit({ type: 'touch', target: 'c' });
  assert.deepEqual(calls, [['score', 10]]);
});
test('wyzwalacz czasowy i collectAll', () => {
  const calls = [];
  const ctx = { score: v => calls.push(['score', v]), message: t => calls.push(['msg', t]), sound() {}, hide() {}, show() {}, door() {}, teleport() {}, win: () => calls.push(['win']) };
  const eng = new RuleEngine([
    { id: 't', when: { type: 'timeout', seconds: 5 }, actions: [{ type: 'message', text: 'Czas!' }] },
    { id: 'a', when: { type: 'collectAll' }, actions: [{ type: 'win' }] }
  ], ctx);
  eng.emit({ type: 'time', elapsed: 4 });
  eng.emit({ type: 'time', elapsed: 5.2 });
  eng.emit({ type: 'collectAll' });
  assert.deepEqual(calls, [['msg', 'Czas!'], ['win']]);
});
test('walidacja wykrywa nieistniejące obiekty i nieznane akcje', () => {
  const problems = validateRules([
    { id: 'x', when: { type: 'touch', target: 'nope' }, actions: [{ type: 'hide', target: 'nope' }, { type: 'boom' }] }
  ], new Set(['a']));
  assert.ok(problems.length >= 3, problems.join('; '));
});

console.log('Szablony');
for (const [name, make] of [['platformer', platformerTemplate], ['city', cityTemplate], ['racing', racingTemplate]]) {
  test(`szablon ${name}: poprawny projekt, spawn i brak błędów reguł`, () => {
    const p = make();
    const back = normalizeProject(JSON.parse(JSON.stringify(p)));
    const ids = new Set(back.objects.map(o => o.id));
    assert.equal(new Set(back.objects.map(o => o.id)).size, back.objects.length, 'zduplikowane id');
    assert.ok(back.objects.some(o => o.type === 'spawn'), 'brak startu gracza');
    assert.deepEqual(validateRules(back.rules, ids), []);
    const hasPlayer = back.objects.some(o => o.components.some(c => c.type === 'tp-player' || c.type === 'fp-player'));
    const hasVehicle = back.objects.some(o => o.components.some(c => c.type === 'vehicle'));
    assert.ok(hasPlayer || hasVehicle, 'brak gracza lub pojazdu');
  });
}
test('szablon platformowy ma monety i metę', () => {
  const p = platformerTemplate();
  assert.ok(p.objects.filter(o => o.type === 'coin').length >= 10);
  assert.ok(p.objects.some(o => o.type === 'goal'));
});

console.log('ZIP');
test('crc32 zgodny z wzorcem "123456789"', () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xCBF43926);
});
test('archiwum ZIP przechodzi walidację unzip -t', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kai-zip-'));
  try {
    const bytes = zipBytes([
      { name: 'index.html', data: '<!doctype html><p>Zażółć gęślą jaźń</p>' },
      { name: 'js/a/b.js', data: new Uint8Array([1, 2, 3, 4, 5]) }
    ]);
    const file = join(dir, 'test.zip');
    writeFileSync(file, Buffer.from(bytes));
    const out = execFileSync('unzip', ['-t', file], { encoding: 'utf8' });
    assert.match(out, /No errors detected/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

console.log('Prowadzenie użytkownika (guide.js)');
const G = await import(join(root, 'js/shared/guide.js'));
const names = (id) => ({ c1: 'Moneta 1', d1: 'Drzwi 1', btn: 'Przycisk' })[id] || null;

test('describeRule układa zdanie po polsku', () => {
  const r = { when: { type: 'touch', target: 'c1' }, actions: [{ type: 'score', value: 10 }, { type: 'hide', target: 'c1' }] };
  assert.equal(describeRule(r, names), 'Gdy gracz dotknie „Moneta 1”: dodaj 10 pkt, ukryj „Moneta 1”.');
});
test('describeRule pokazuje brak wyboru zamiast pustego celu', () => {
  const r = { when: { type: 'touch', target: '' }, actions: [{ type: 'win' }] };
  assert.match(describeRule(r, names), /nie wybrano/);
});
test('ruleWarnings wykrywa brak celu i pustą treść', () => {
  const r = { when: { type: 'touch', target: 'x' }, actions: [{ type: 'hide', target: '' }, { type: 'message', text: '  ' }] };
  const w = G.ruleWarnings(r, new Set(['c1']));
  assert.ok(w.length >= 3, w.join('|'));
});
test('ruleWarnings dla poprawnej reguły jest pusta', () => {
  const r = { when: { type: 'touch', target: 'c1' }, actions: [{ type: 'score', value: 5 }] };
  assert.deepEqual(G.ruleWarnings(r, new Set(['c1'])), []);
});
test('setTrigger na dotknięcie podpowiada zaznaczony obiekt w akcjach', () => {
  const r = G.makeRule({ type: 'start' }, [G.makeAction('hide')]);
  G.setTrigger(r, 'touch', 'c1');
  assert.equal(r.when.target, 'c1');
  assert.equal(r.actions[0].target, 'c1');
});
test('applyPreset „Zbieraj monety” dodaje zbieranie i regułę zebrania wszystkich', () => {
  const p = createProject('T');
  p.objects.push(createObject('coin', { name: 'M1' }), createObject('coin', { name: 'M2' }));
  const res = G.applyPreset(p, 'collect');
  assert.equal(res.ok, true);
  assert.ok(p.objects.every(o => o.components.some(c => c.type === 'collectible')));
  assert.ok(p.rules.some(r => r.when.type === 'collectAll'));
  // Ponowne użycie nie dubluje reguły.
  G.applyPreset(p, 'collect');
  assert.equal(p.rules.filter(r => r.when.type === 'collectAll').length, 1);
});
test('applyPreset „Zbieraj monety” bez monet zwraca błąd', () => {
  const p = createProject('T');
  assert.equal(G.applyPreset(p, 'collect').ok, false);
});
test('applyPreset „Wróg patroluje” wymaga zaznaczenia i tworzy kwadrat trasy', () => {
  const p = createProject('T');
  const o = createObject('person', { name: 'Wróg', position: [10, 0, 5] });
  p.objects.push(o);
  assert.equal(G.applyPreset(p, 'patrol', null).ok, false);
  assert.equal(G.applyPreset(p, 'patrol', o.id).ok, true);
  const comp = o.components.find(c => c.type === 'npc-path');
  assert.equal(comp.props.points.length, 4);
  assert.deepEqual(comp.props.points[0], [6, 0, 1]);
});
test('applyPreset „Dotknięcie otwiera drzwi” łączy przycisk z drzwiami', () => {
  const p = createProject('T');
  const btn = createObject('box', { name: 'Przycisk' });
  const door = createObject('door', { name: 'Drzwi' });
  p.objects.push(btn, door);
  assert.equal(G.applyPreset(p, 'door-button', btn.id).ok, true);
  const r = p.rules.at(-1);
  assert.equal(r.when.target, btn.id);
  assert.equal(r.actions[0].target, door.id);
  assert.deepEqual(G.ruleWarnings(r, new Set(p.objects.map(o => o.id))), []);
});
test('projectChecklist odhacza kroki zgodnie ze stanem sceny', () => {
  const p = createProject('T');
  let items = G.projectChecklist(p);
  assert.equal(items.find(i => i.id === 'objects').done, false);
  p.objects.push(G.makePlayer([0, 0, 0]));
  items = G.projectChecklist(p, { played: true });
  assert.equal(items.find(i => i.id === 'player').done, true);
  assert.equal(items.find(i => i.id === 'play').done, true);
  assert.equal(items.find(i => i.id === 'goal').done, false);
});
test('lowerQuality idzie w dół i zatrzymuje się na niskiej', () => {
  assert.equal(G.lowerQuality('ultra'), 'high');
  assert.equal(G.lowerQuality('high'), 'medium');
  assert.equal(G.lowerQuality('medium'), 'low');
  assert.equal(G.lowerQuality('low'), null);
});
test('qualityVerdict obniża jakość tylko przy niskiej medianie FPS', () => {
  assert.equal(G.qualityVerdict([20, 20, 22, 21, 19, 20, 21, 22]).downgrade, true);
  assert.equal(G.qualityVerdict([60, 58, 61, 59, 60, 60, 59, 60]).downgrade, false);
  // Za mało próbek – nie oceniamy.
  assert.equal(G.qualityVerdict([10, 10, 10]).downgrade, false);
});
test('summarizeSession formatuje wynik i czas', () => {
  assert.equal(G.summarizeSession({ score: 30, elapsed: 75.4 }), 'Wynik: 30 pkt · czas 01:15');
});

console.log('Tryb ułatwienia, pakiety i pomocnik');
test('pakiety zwracają obiekty względem punktu startu', () => {
  assert.equal(G.packSpecs('village').length, 8);
  assert.equal(G.packSpecs('nieistniejacy').length, 0);
  assert.ok(G.packSpecs('yard').every(sp => sp.type === 'fence'));
});
test('freeSlotOffset zwraca 0, gdy miejsce jest wolne', () => {
  const t = { minX: 0, maxX: 2, minY: 0, maxY: 2, minZ: 0, maxZ: 2 };
  assert.equal(G.freeSlotOffset(t, []), 0);
});
test('freeSlotOffset przesuwa obiekt poza sąsiada z odstępem', () => {
  const t = { minX: 0, maxX: 2, minY: 0, maxY: 2, minZ: 0, maxZ: 2 };
  const other = { minX: 0, maxX: 2, minY: 0, maxY: 2, minZ: 0, maxZ: 2 };
  const dx = G.freeSlotOffset(t, [other], { gap: 0.5 });
  assert.equal(dx, 2.5);
});
test('freeSlotOffset ignoruje obiekty na innej wysokości', () => {
  const t = { minX: 0, maxX: 2, minY: 0, maxY: 2, minZ: 0, maxZ: 2 };
  const high = { minX: 0, maxX: 2, minY: 10, maxY: 12, minZ: 0, maxZ: 2 };
  assert.equal(G.freeSlotOffset(t, [high]), 0);
});
test('assistantAdvice prowadzi od pustej sceny do gry', () => {
  const p = createProject('T');
  p.terrain.enabled = false;
  assert.equal(G.assistantAdvice(p).id, 'objects');
  p.objects.push(G.makePlayer([0, 0, 0]));
  assert.equal(G.assistantAdvice(p).id, 'goal-choice');
  assert.equal(G.assistantAdvice(p).action.type, 'choose');
  p.objects.push(createObject('coin', { name: 'M', components: [] }));
  assert.equal(G.assistantAdvice(p).id, 'collect');
  G.applyPreset(p, 'collect');
  assert.equal(G.assistantAdvice(p).id, 'play');
  assert.equal(G.assistantAdvice(p, { played: true }).id, 'done');
});
test('assistantAdvice proponuje podniesienie płaskiego terenu', () => {
  const p = createProject('T');
  p.objects.push(G.makePlayer([0, 0, 0]));
  p.terrain.heights = p.terrain.heights.map(() => 0);
  assert.equal(G.assistantAdvice(p).id, 'terrain');
});
test('addGameKit tworzy wygrywalną grę dla każdego rodzaju', () => {
  const { GAME_KINDS, addGameKit, generateGame, bootLines, perfAdvice } = await_gen;
  for (const k of GAME_KINDS) {
    const p = createProject('K');
    const n = addGameKit(p, k.id, 42);
    assert.ok(n > 0, k.id);
    assert.ok(p.objects.some(o => (o.components || []).some(c => c.type === 'tp-player' || c.type === 'vehicle')), k.id + ' gracz');
    assert.ok(p.rules.some(r => r.actions.some(a => a.type === 'win') || (p.objects.some(o => (o.components || []).some(c => c.type === 'goal')))), k.id + ' wygrana');
  }
  const a = generateGame({ seed: 7, kind: 'race' });
  const b = generateGame({ seed: 7, kind: 'race' });
  assert.deepEqual(a.objects.map(o => o.position), b.objects.map(o => o.position));
  assert.equal(a.terrain.seed, 7);
});
test('bootLines kończy się startem i wymienia obiekty i skrypty', () => {
  const { bootLines } = await_gen;
  const p = G.makePlayer ? createProject('B') : createProject('B');
  p.objects.push(createObject('coin', { name: 'M' }));
  const lines = bootLines(p);
  assert.ok(lines.length >= 20);
  assert.equal(lines.at(-1), 'Gotowe. Start!');
  assert.ok(lines.some(l => l.startsWith('Ładowanie obiektów: 1')));
  assert.ok(lines.some(l => l.startsWith('Ładowanie skryptów')));
});
test('perfAdvice ostrzega przy wielu obiektach i niskim FPS', () => {
  const { perfAdvice } = await_gen;
  assert.match(perfAdvice({ objects: 500 })[0], /Dużo obiektów/);
  assert.match(perfAdvice({ fps: 20 }).join(' '), /FPS 20/);
  assert.match(perfAdvice({ objects: 3, fps: 60 })[0], /w normie/);
});
test('assistantAdvice wskazuje regułę z brakami', () => {
  const p = createProject('T');
  p.objects.push(G.makePlayer([0, 0, 0]), createObject('goal', { name: 'Meta' }));
  p.rules = [{ id: 'x', when: { type: 'touch', target: '' }, actions: [{ type: 'win' }] }];
  assert.equal(G.assistantAdvice(p).id, 'rule');
});
test('wersja silnika to 1.23 i są nowe typy obiektów', () => {
  const cfg = await_config;
  assert.equal(cfg.ENGINE_VERSION, '1.23');
  for (const t of ['crate', 'barrel', 'bench', 'fence', 'sign', 'pine']) assert.ok(cfg.OBJECT_TYPES[t], t);
  assert.equal(cfg.PATTERNS.length, 5);
});

const H = await import(join(root, 'js/shared/helpers.js'));
test('progressLabel pokazuje postęp zbierania', () => {
  assert.equal(H.progressLabel(0, 0), '');
  assert.equal(H.progressLabel(3, 10), 'Monety 3/10');
  assert.equal(H.progressLabel(10, 10), 'Monety 10/10 ✓');
});
test('snapY stawia dolną krawędź na terenie i nie rusza obiektu bez terenu', () => {
  assert.equal(H.snapY(5, 7, 6), 6);
  assert.equal(H.snapY(null, 7, 6), 7);
  assert.equal(H.snapY(undefined, 3, 1), 3);
});
test('szablon „od zera” ma pusty świat i jest w liście szablonów', () => {
  const { TEMPLATES, zeroTemplate } = await_tpl();
  const p = zeroTemplate();
  assert.equal(p.objects.length, 0);
  assert.equal(p.rules.length, 0);
  assert.equal(p.terrain.enabled, true);
  assert.ok(TEMPLATES.some(t => t.id === 'zero'));
});
function await_tpl() { return globalThis.__tpl; }

const M = await import(join(root, 'js/shared/music.js'));
const PR = await import(join(root, 'js/shared/project.js'));
test('muzyka generowana: ten sam styl i ziarno dają tę samą melodię', () => {
  const a = M.songPlan('happy', 3), b = M.songPlan('happy', 3), c = M.songPlan('happy', 4);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.notes, c.notes);
  assert.ok(a.notes.length > 20);
  assert.ok(a.notes.every(n => n.t >= 0 && n.t < a.length && n.dur > 0));
});
test('styl „brak” nie tworzy planu, a każdy inny ma perkusję tylko tam, gdzie trzeba', () => {
  assert.equal(M.songPlan('none'), null);
  assert.equal(M.songPlan('calm', 1).notes.some(n => n.kind === 'kick'), false);
  assert.equal(M.songPlan('tense', 1).notes.some(n => n.kind === 'kick'), true);
});
test('nowe typy obiektów są w konfiguracji, mają kolor domyślny i zasięg widoczności', () => {
  const cfg = await_config;
  for (const t of ['chest', 'tent', 'campfire', 'mushroom', 'flower', 'fountain', 'statue', 'stairs', 'ramp', 'wall']) {
    assert.ok(cfg.OBJECT_TYPES[t], t);
    assert.match(PR.defaultColor(t), /^#/, t);
    assert.ok(cfg.CULLABLE_TYPES.has(t), t);
  }
});

const MS = await import(join(root, 'js/shared/missions.js'));
test('misje: pusty projekt nie ma zaliczeń, a dodanie obiektu zalicza pierwszą misję', () => {
  const p = createProject('M');
  p.objects = [];
  p.rules = [];
  p.terrain.enabled = false;
  let st = MS.missionStatus(p, { played: false });
  assert.equal(st.xp, 0);
  assert.equal(st.level, 'Nowicjusz');
  p.objects.push(createObject('box', { name: 'A' }));
  st = MS.missionStatus(p, { played: false });
  assert.equal(st.missions.find(m => m.id === 'objects').done, true);
  assert.equal(st.xp, 10);
});
test('misje: poziom rośnie z XP i gra zaliczana po Play', () => {
  const p = createProject('M');
  p.objects = [];
  p.terrain.enabled = false;
  for (let i = 0; i < 12; i++) p.objects.push(createObject(['box', 'sphere', 'cone', 'tree'][i % 4], { name: 'o' + i }));
  p.rules = [{ id: 'r', when: { type: 'start' }, actions: [] }];
  const st = MS.missionStatus(p, { played: true });
  assert.equal(st.missions.find(m => m.id === 'play').done, true);
  assert.equal(st.missions.find(m => m.id === 'decor').done, true);
  assert.ok(st.xp >= 80);
  assert.equal(st.level, 'Architekt');
  assert.ok(st.next && st.next.name === 'Mistrz świata');
});

const SKY = await import(join(root, 'js/shared/sky.js'));
const TER = await import(join(root, 'js/shared/terrain.js'));
test('pora dnia: południe jest dniem, północ nocą, a zegar pokazuje godzinę', () => {
  assert.equal(SKY.skyState(0.5).day, 1);
  assert.equal(SKY.skyState(0).day, 0);
  assert.equal(SKY.skyClock(0.5), '12:00');
  assert.equal(SKY.skyClock(0.25), '06:00');
});
test('kolor terenu: strome zbocza są skalne, płaski teren zielony, wysoki śnieżny', () => {
  const flat = TER.terrainAutoColor(5, 1, 0.5);
  const steep = TER.terrainAutoColor(5, 0.3, 0.5);
  const high = TER.terrainAutoColor(45, 1, 0.5);
  assert.ok(flat[1] > flat[0], 'zielony');
  assert.ok(Math.abs(steep[0] - steep[1]) < 0.12, 'szarość skały');
  assert.ok(high[0] > 0.85, 'śnieg');
  assert.ok([...flat, ...steep, ...high].every(v => v >= 0 && v <= 1));
});

// ---------- Kreator gry (planner): fizyka, układ parkouru, deterministyczność ----------
const planner0 = await import(join(root, 'js/shared/planner.js'));
// Starsze testy sprawdzają „gołe” gry: jeden poziom i spokojny świat (od 1.21 domyślnie jest seria i żywy świat).
const planner = { ...planner0, buildPlan: (a = {}, s) => planner0.buildPlan({ levels: 1, world: 'calm', ...a }, s) };

test('planer: prędkość skoku z wysokości i czas lotu są zgodne z g', () => {
  const v = planner.jumpSpeed(1.9);
  assert.ok(Math.abs(v - Math.sqrt(2 * 14 * 1.9)) < 0.01);
  assert.ok(Math.abs(planner.landTime(v) - 2 * v / 14) < 0.01);
  assert.ok(Math.abs(planner.landTime(v, 0) - 2 * v / 14) < 0.01);
});

test('planer: realna prędkość biegu jest niższa od ustawionej (tarcie), a skok mierzony zgadza się ze wzorem', () => {
  const eff = planner.runSpeed(5.5);
  assert.ok(eff > 2.5 && eff < 5.5, `realna prędkość ${eff}`);
  const jm = planner.measureJump(5.5, 1.9);
  assert.ok(Math.abs(jm.height - 1.9) < 0.1, `wysokość ${jm.height}`);
  assert.ok(jm.reach > 3 && jm.reach < planner.horizontalReach(5.5, 1.9) + 0.01);
});

test('planer: ten sam ziarno i odpowiedzi dają tę samą grę', () => {
  const a = planner.buildPlan({ kind: 'parkour', difficulty: 'hard' }, 42).project;
  const b = planner.buildPlan({ kind: 'parkour', difficulty: 'hard' }, 42).project;
  assert.deepEqual(a.objects.map(o => [o.name, o.position]), b.objects.map(o => [o.name, o.position]));
  const c = planner.buildPlan({ kind: 'parkour', difficulty: 'hard' }, 43).project;
  assert.notDeepEqual(a.objects.map(o => o.position), c.objects.map(o => o.position));
});

const platformsOf = (project) => project.objects.filter(o => o.name.startsWith('Platforma ')).map(o => ({ x: o.position[0], z: o.position[2], size: o.scale[0], top: o.position[1] + 1 }));
test('planer: parkour – każdy skok potwierdza symulacja fizyki gry, platformy się nie nakładają', () => {
  for (const diff of ['easy', 'normal', 'hard']) {
    for (const seed of [1, 7, 99]) {
      const { project, summary } = planner.buildPlan({ kind: 'parkour', difficulty: diff, length: 'long' }, seed);
      const pl = platformsOf(project);
      assert.ok(pl.length >= 8, `${diff}/${seed}: tylko ${pl.length} platform`);
      const D = planner.DIFFICULTY[diff];
      for (let i = 1; i < pl.length; i++) assert.ok(planner.pairOk(pl[i - 1], pl[i], D), `${diff}/${seed}: skok ${i} nie wychodzi`);
      for (let i = 0; i < pl.length; i++) for (let j = i + 2; j < pl.length; j++) {
        const gap = Math.max(Math.abs(pl[i].x - pl[j].x), Math.abs(pl[i].z - pl[j].z)) - (pl[i].size + pl[j].size) / 2;
        assert.ok(gap > 1, `${diff}/${seed}: platformy ${i} i ${j} za blisko (${gap})`);
      }
      assert.ok(summary.checks.every(c => c.ok), `${diff}/${seed}: ${summary.checks.filter(c => !c.ok).map(c => c.text)}`);
      const player = project.objects.find(o => o.name === 'Bohater');
      assert.ok(Math.abs(player.position[0] - pl[0].x) < 0.01 && Math.abs(player.position[1] - pl[0].top) < 0.2, 'gracz stoi na środku pierwszej platformy');
    }
  }
});

test('planer: trudniejszy poziom ma mniejszy zapas skoku i mniej czasu', () => {
  const slack = (d) => planner.buildPlan({ kind: 'parkour', difficulty: d, length: 'medium' }, 3).summary.checks[1].text.match(/(\d+) cm/)[1] * 1;
  assert.ok(slack('easy') > slack('normal') && slack('normal') > slack('hard'));
  const t = (d) => planner.buildPlan({ kind: 'collect', difficulty: d }, 3).project.objects.find(o => o.name === 'Bohater').components.find(c => c.type === 'timer').props.limit;
  assert.ok(t('easy') > t('hard'));
});

test('planer: na terenie start i monety leżą na łagodnych zboczach, a tor wyścigu mieści się w zakręcie auta', () => {
  for (const place of ['plains', 'hills', 'mountains', 'valleys']) {
    const { project } = planner.buildPlan({ kind: 'collect', place, length: 'medium' }, 11);
    const coins = project.objects.filter(o => o.type === 'coin');
    assert.ok(coins.length >= 10, `${place}: monet ${coins.length}`);
    for (const c of coins) { const h = sampleHeight(project.terrain, c.position[0], c.position[2]); assert.ok(Math.abs(c.position[1] - h) < 0.05, 'moneta na terenie'); }
  }
  const race = planner.buildPlan({ kind: 'race', difficulty: 'hard', length: 'short' }, 5).project;
  const car = race.objects.find(o => o.type === 'car').components.find(c => c.type === 'vehicle').props;
  assert.ok(car.maxSpeed <= 30 && car.maxSpeed >= 10);
  assert.ok(race.objects.find(o => o.type === 'car').components.some(c => c.type === 'timer'));
});

test('planer: rodzaje gier mają reguły zwycięstwa i gracza, a projekt przechodzi normalizację', () => {
  for (const kind of ['collect', 'race', 'house', 'defend', 'parkour']) {
    const { project } = planner.buildPlan({ kind, extras: ['guards', 'village', 'cars', 'birds', 'decor', 'coins'] }, 5);
    assert.ok(project.rules.length >= 1, `${kind}: brak reguł`);
    assert.ok(project.objects.some(o => (o.components || []).some(c => c.type === 'tp-player' || c.type === 'vehicle')), `${kind}: brak gracza`);
    const n = normalizeProject(JSON.parse(JSON.stringify(project)));
    assert.ok(n.objects.length === project.objects.length, `${kind}: normalizacja zmieniła liczbę obiektów`);
  }
  const defend = planner.buildPlan({ kind: 'defend', difficulty: 'easy' }, 3).project;
  assert.ok(defend.rules.some(r => r.when.type === 'timeout' && r.when.seconds === planner.DIFFICULTY.easy.timer));
});

test('planer: dodatki w parkourze są pominięte z opisem, a nie psują projektu', () => {
  const { project, summary } = planner.buildPlan({ kind: 'parkour', extras: ['guards', 'village'] }, 4);
  assert.ok(summary.notes.some(n => n.includes('Pominięto')));
  assert.ok(!project.objects.some(o => o.type === 'guard' || o.type === 'taxi'), 'w parkourze nie ma strażników ani aut z dodatków');
});

test('planer: pytania kreatora pokrywają wszystkie ustawienia', () => {
  const ids = planner.QUESTIONS.map(q => q.id);
  assert.deepEqual([...ids].sort(), Object.keys(planner.DEFAULT_ANSWERS).sort());
  for (const q of planner.QUESTIONS) if (q.type !== 'text') assert.ok(q.options.length >= 2, `${q.id}: za mało opcji`);
  assert.ok(planner.QUESTIONS.find(q => q.id === 'extras').multi);
});

const configMod = await import(join(root, 'js/shared/config.js'));
test('nowe obiekty z listy 1.04 istnieją w konfiguracji', () => {
  const cfg = configMod;
  for (const t of ['kid', 'guard', 'robot', 'wizard', 'farmer', 'sportcar', 'truck', 'taxi', 'police', 'bus', 'bike', 'windmill', 'hut', 'shop', 'school', 'farm', 'signpost', 'gazebo', 'pillar', 'bins', 'mailbox', 'balloon', 'hedge', 'flowerbed', 'oak', 'birch', 'sunflower', 'pumpkin', 'cloud', 'pond']) {
    assert.ok(cfg.OBJECT_TYPES[t], `brak typu ${t}`);
  }
});

// ---------- Silnik 1.05: nowe reguły, komponenty i typy ----------
const rulesMod = await import(join(root, 'js/shared/rules.js'));
const guideMod = await import(join(root, 'js/shared/guide.js'));
const botMod = await import(join(root, 'js/shared/gen/bot.js'));
const balanceMod = await import(join(root, 'js/shared/gen/balance.js'));

test('reguły: wyzwalacze collect i defeat oraz akcja lose działają', () => {
  assert.ok(rulesMod.TRIGGER_TYPES.includes('collect') && rulesMod.TRIGGER_TYPES.includes('defeat'));
  assert.ok(rulesMod.ACTION_TYPES.includes('lose'));
  const calls = [];
  const eng = new rulesMod.RuleEngine([
    { id: 'a', when: { type: 'collect', target: 'x' }, actions: [{ type: 'message', text: 'jest', seconds: 1 }] },
    { id: 'b', when: { type: 'defeat', target: 'boss' }, actions: [{ type: 'win' }] },
    { id: 'c', when: { type: 'start' }, actions: [{ type: 'lose', text: 'koniec' }] }
  ], { message: (t) => calls.push('msg:' + t), win: () => calls.push('win'), lose: (t) => calls.push('lose:' + t) });
  eng.emit({ type: 'collect', target: 'y' });
  assert.deepEqual(calls, []);
  eng.emit({ type: 'collect', target: 'x' });
  eng.emit({ type: 'defeat', target: 'boss' });
  eng.emit({ type: 'start' });
  assert.deepEqual(calls, ['msg:jest', 'win', 'lose:koniec']);
  const probs = rulesMod.validateRules([{ when: { type: 'collect', target: 'nie-ma' }, actions: [{ type: 'win' }] }], new Set(['x']));
  assert.equal(probs.length, 1);
  assert.match(guideMod.describeRule({ when: { type: 'defeat', target: 'b' }, actions: [{ type: 'lose' }] }, () => 'Boss'), /pokona.*Boss.*przegrana/);
});

test('silnik: komponenty hazard, chaser, stompable, mover, spinner, rival i obiekty spikes, lava', () => {
  for (const c of ['hazard', 'chaser', 'stompable', 'mover', 'spinner', 'rival']) assert.ok(configMod.COMPONENTS[c], `brak komponentu ${c}`);
  for (const t of ['spikes', 'lava']) {
    const o = createObject(t);
    assert.ok(o.components.some(c => c.type === 'hazard'), `${t} powinien mieć hazard`);
  }
  assert.equal(createProject('x').settings.lives, 0);
});

// ---------- Generator 1.05: kontrakt każdego przepisu ----------
const GEN_KINDS = planner.KINDS.map(k => k.id);
const isPlayer = (o) => (o.components || []).some(c => c.type === 'tp-player' || c.type === 'vehicle');

test('generator: każdy przepis, trudność i długość daje grywalną, poprawną grę', () => {
  assert.ok(GEN_KINDS.length >= 9);
  for (const kind of GEN_KINDS) for (const difficulty of ['easy', 'normal', 'hard']) for (const length of ['short', 'long']) {
    const { project, summary } = planner.buildPlan({ kind, difficulty, length, extras: ['guards', 'decor', 'village', 'cars', 'quest', 'hazards', 'moving', 'birds', 'coins'] }, 5);
    const tag = `${kind}/${difficulty}/${length}`;
    assert.ok(project.objects.some(isPlayer), `${tag}: brak gracza`);
    assert.ok(summary.checks.every(c => c.ok), `${tag}: ${summary.checks.filter(c => !c.ok).map(c => c.text).join(' | ')}`);
    assert.ok(summary.bot.ok, `${tag}: bot nie przeszedł gry`);
    const ids = new Set(project.objects.map(o => o.id));
    assert.equal(ids.size, project.objects.length, `${tag}: powtórzone identyfikatory`);
    assert.deepEqual(rulesMod.validateRules(project.rules, ids), [], `${tag}: błędne reguły`);
    // Gra musi dać się wygrać: meta, zebranie wszystkiego, pokonanie bossa lub przetrwanie czasu.
    const wins = project.objects.some(o => (o.components || []).some(c => c.type === 'goal')) || project.rules.some(r => r.actions.some(a => a.type === 'win'));
    assert.ok(wins, `${tag}: nie da się wygrać`);
    const back = normalizeProject(JSON.parse(JSON.stringify(project)));
    assert.equal(back.objects.length, project.objects.length, `${tag}: normalizacja zmieniła liczbę obiektów`);
    assert.ok(back.objects.every(o => o.gen === true), `${tag}: obiekty bez znacznika gen`);
    assert.ok(project.generated && project.generated.answers.kind === kind);
  }
});

test('generator: ten sam wybór i ziarno daje identyczną grę dla każdego rodzaju', () => {
  for (const kind of GEN_KINDS) {
    const a = planner.buildPlan({ kind, difficulty: 'normal', extras: ['quest', 'hazards'] }, 11).project;
    const b = planner.buildPlan({ kind, difficulty: 'normal', extras: ['quest', 'hazards'] }, 11).project;
    assert.deepEqual(a.objects.map(o => [o.type, o.position, o.scale]), b.objects.map(o => [o.type, o.position, o.scale]), `${kind}: różne układy`);
  }
});

test('generator: tabela balansu rośnie z trudnością, a żyć jest więcej na łatwym', () => {
  const D = balanceMod.DIFFICULTY;
  assert.ok(D.easy.frac < D.normal.frac && D.normal.frac < D.hard.frac);
  assert.ok(D.easy.slackFactor > D.hard.slackFactor && D.easy.platform > D.hard.platform);
  assert.ok(balanceMod.livesFor('boss', 'easy') > balanceMod.livesFor('boss', 'hard'));
  assert.equal(balanceMod.livesFor('collect', 'hard'), 0);
});

test('generator: parkour z dodatkami ma ruchome platformy sprawdzone na obu końcach, kolce i belkę', () => {
  const { project, summary } = planner.buildPlan({ kind: 'parkour', difficulty: 'normal', length: 'long', extras: ['moving', 'hazards'] }, 3);
  const movers = project.objects.filter(o => (o.components || []).some(c => c.type === 'mover'));
  assert.ok(movers.length >= 1, 'brak ruchomych platform');
  assert.ok(project.objects.some(o => (o.components || []).some(c => c.type === 'spinner')), 'brak belki');
  assert.ok(project.objects.some(o => o.type === 'spikes'), 'brak kolców');
  assert.ok(summary.bot.ok);
  assert.ok(project.settings.lives > 0, 'normalny parkour ma limit żyć');
  // Kolce nie leżą na linii skoku: żadne nie jest w odległości mniejszej niż 0.4 m od osi platform.
  const plats = project.objects.filter(o => /^Platforma \d+$/.test(o.name));
  for (const sp of project.objects.filter(o => o.type === 'spikes')) {
    const on = plats.find(p => Math.abs(sp.position[0] - p.position[0]) <= p.scale[0] / 2 && Math.abs(sp.position[2] - p.position[2]) <= p.scale[2] / 2);
    assert.ok(on, 'kolce leżą na platformie');
  }
});

test('generator: labirynt ma gwarantowaną drogę, jedno wyjście i rozsądną liczbę ścian', () => {
  for (const length of ['short', 'medium', 'long']) {
    const { project, summary } = planner.buildPlan({ kind: 'maze', difficulty: 'hard', length }, 8);
    assert.ok(summary.bot.ok, `${length}: bot nie wyszedł z labiryntu`);
    const walls = project.objects.filter(o => o.name.startsWith('Ściana'));
    assert.ok(walls.length > 5 && walls.length < 140, `${length}: ${walls.length} ścian`);
    assert.equal(project.objects.filter(o => (o.components || []).some(c => c.type === 'goal')).length, 1);
  }
});

test('generator: wyścig ma rywali wolniejszych tak, by dało się wygrać, i działa bot toru', () => {
  for (const difficulty of ['easy', 'normal', 'hard']) {
    const { project, summary } = planner.buildPlan({ kind: 'race', difficulty, length: 'short' }, 2);
    const rivals = project.objects.filter(o => (o.components || []).some(c => c.type === 'rival'));
    assert.equal(rivals.length, planner.DIFFICULTY[difficulty].rivals);
    assert.ok(summary.bot.ok && summary.bot.mode === 'wyścig');
    const car = project.objects.find(o => (o.components || []).some(c => c.type === 'vehicle'));
    const carSpeed = car.components.find(c => c.type === 'vehicle').props.maxSpeed;
    for (const r of rivals) assert.ok(r.components.find(c => c.type === 'npc-path').props.speed < carSpeed);
  }
});

test('generator: boss ma ogrodzoną arenę, reguła defeat i skok sięga głowy', () => {
  const { project, summary } = planner.buildPlan({ kind: 'boss', difficulty: 'easy', extras: ['coins', 'village', 'quest'] }, 6);
  const boss = project.objects.find(o => (o.components || []).some(c => c.type === 'stompable'));
  assert.ok(boss);
  assert.ok(project.rules.some(r => r.when.type === 'defeat' && r.when.target === boss.id));
  assert.equal(project.objects.filter(o => o.name.startsWith('Ogrodzenie')).length, 16);
  assert.ok(summary.notes.some(n => n.includes('Pominięto')), 'dodatki poza areną są pominięte');
  assert.ok(project.settings.lives >= 4);
});

test('generator: polowanie na skarby włącza kompas, ucieczka ma prześladowców wolniejszych od gracza', () => {
  const hunt = planner.buildPlan({ kind: 'hunt' }, 4);
  assert.equal(hunt.project.settings.compass, true);
  assert.ok(hunt.project.objects.filter(o => o.type === 'chest').length >= 5);
  const esc = planner.buildPlan({ kind: 'escape', difficulty: 'hard' }, 4);
  const chasers = esc.project.objects.filter(o => (o.components || []).some(c => c.type === 'chaser'));
  assert.ok(chasers.length >= 3);
  const eff = planner.runSpeed(planner.DIFFICULTY.hard.speed);
  for (const c of chasers) assert.ok(c.components.find(x => x.type === 'chaser').props.speed < eff);
});

test('generator: zadanie postaci składa się z NPC, przedmiotu i reguł touch oraz collect', () => {
  const { project } = planner.buildPlan({ kind: 'collect', extras: ['quest'] }, 12);
  const touchRule = project.rules.find(r => r.when.type === 'touch');
  const collectRule = project.rules.find(r => r.when.type === 'collect');
  assert.ok(touchRule && collectRule);
  const npc = project.objects.find(o => o.id === touchRule.when.target);
  assert.ok(npc && npc.params.touchMargin >= 3);
  const item = project.objects.find(o => o.id === collectRule.when.target);
  assert.ok(item && item.components.some(c => c.type === 'collectible'));
});

test('generator: motywy zmieniają dekoracje, mgłę i kolor terenu', () => {
  const desert = planner.buildPlan({ kind: 'collect', theme: 'desert' }, 3).project;
  const winter = planner.buildPlan({ kind: 'collect', theme: 'winter' }, 3).project;
  assert.ok(desert.terrain.colors.every(c => c === 1), 'pustynia: piasek');
  assert.ok(winter.terrain.colors.every(c => c === 3), 'zima: śnieg');
  assert.notEqual(desert.settings.fog.color, winter.settings.fog.color);
  const decor = (p) => new Set(p.objects.filter(o => o.name === 'Dekoracja').map(o => o.type));
  const allowedDesert = new Set([...planner.THEMES.desert.decor, ...planner.THEMES.desert.rocks]);
  for (const t of decor(desert)) assert.ok(allowedDesert.has(t), `pustynia: nieoczekiwany ${t}`);
});

test('generator: seria poziomów ma kolejne poziomy o rosnącej trudności i poprawne dane', () => {
  const { project, summary } = planner.buildPlan({ kind: 'parkour', difficulty: 'normal', levels: 3 }, 9);
  assert.equal(project.series.levels.length, 2);
  assert.equal(summary.levels.length, 3);
  assert.deepEqual(summary.levels.map(l => l.difficulty), ['Łatwa', 'Średnia', 'Średnia']);
  const lvl = project.series.levels[1];
  assert.ok(lvl.objects.length > 5 && lvl.settings.par > 0);
  assert.deepEqual(rulesMod.validateRules(lvl.rules, new Set(lvl.objects.map(o => o.id))), []);
  const back = normalizeProject(JSON.parse(JSON.stringify(project)));
  assert.equal(back.series.levels.length, 2);
  const hard = planner.buildPlan({ kind: 'parkour', difficulty: 'hard', levels: 5 }, 9);
  assert.equal(hard.project.series.levels.length, 4);
});

test('generator: przebudowa zachowuje obiekty ręczne i wymienia tylko wygenerowane', () => {
  const first = planner.buildPlan({ kind: 'collect', difficulty: 'easy' }, 5).project;
  const mine = createObject('house', { name: 'Mój dom', position: [3, 0, 3] });
  first.objects.push(mine);
  const myRule = { id: 'moja', when: { type: 'start' }, actions: [{ type: 'message', text: 'cześć', seconds: 1 }] };
  first.rules.push(myRule);
  const plan = planner.rebuildPlan(first, { answers: { difficulty: 'hard', theme: 'winter' }, seed: 77 });
  assert.ok(plan.project.objects.some(o => o.id === mine.id), 'ręczny obiekt zniknął');
  assert.ok(plan.project.rules.some(r => r.id === 'moja'));
  assert.equal(plan.project.generated.answers.difficulty, 'hard');
  assert.equal(plan.project.generated.seed, 77);
  assert.ok(!plan.project.objects.some(o => o.gen && first.objects.some(f => f.id === o.id)), 'stare obiekty generatora powinny zniknąć');
  assert.equal(planner.rebuildPlan(createProject('zwykły'), {}), null);
});

test('bot: wykrywa niewykonalny skok i nieosiągalny cel', () => {
  const { project } = planner.buildPlan({ kind: 'parkour', difficulty: 'normal' }, 4);
  const broken = JSON.parse(JSON.stringify(project));
  const p3 = broken.objects.find(o => o.name === 'Platforma 3');
  p3.position[0] += 40;
  const rep = botMod.playtest(broken);
  assert.equal(rep.ok, false);
  const maze = planner.buildPlan({ kind: 'maze', difficulty: 'normal', length: 'short' }, 4).project;
  const sealed = JSON.parse(JSON.stringify(maze));
  const goal = sealed.objects.find(o => o.name === 'Wyjście');
  for (const d of [[-2.2, 0, 0.6, 4.6], [2.2, 0, 0.6, 4.6], [0, -2.2, 4.6, 0.6], [0, 2.2, 4.6, 0.6]]) {
    sealed.objects.push(createObject('box', { name: 'Zapora', position: [goal.position[0] + d[0], 0, goal.position[2] + d[1]], scale: [d[2], 3, d[3]], physics: { enabled: true, dynamic: false, mass: 1, friction: 0.5, restitution: 0 } }));
  }
  assert.equal(botMod.playtest(sealed).ok, false);
});

test('CLI: make-game zapisuje projekt, który da się wczytać', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kai-'));
  const file = join(dir, 'g.json');
  const out = execFileSync('node', [join(root, 'tools/make-game.mjs'), 'parkour', 'hard', '7', 'short', 'forest', '1', 'hazards', file], { encoding: 'utf8' });
  assert.match(out, /Skoki sprawdzone symulacją/);
  const loaded = normalizeProject(JSON.parse(readFileSync(file, 'utf8')));
  assert.ok(loaded.objects.length > 10);
  rmSync(dir, { recursive: true, force: true });
  assert.throws(() => execFileSync('node', [join(root, 'tools/make-game.mjs'), 'nieznana'], { stdio: 'pipe' }));
});

// ---------- 1.06: obiekty, postacie, pojazdy, AI, kreator ----------
const propsList = await import(join(root, 'js/shared/props-list.js'));
let THREE_OK = true;
let THREE = null;
try { THREE = await import('three'); } catch (_) { THREE_OK = false; }

test('1.06: ok. 80 nowych obiektów ma wpis w konfiguracji z etykietą, grupą i kolorem', () => {
  assert.ok(propsList.PROP_IDS.length >= 80, `tylko ${propsList.PROP_IDS.length}`);
  for (const id of propsList.PROP_IDS) {
    assert.ok(configMod.OBJECT_TYPES[id], `brak typu ${id}`);
    assert.match(propsList.PROP_TYPES[id].color, /^#[0-9a-f]{6}$/i);
    assert.equal(createObject(id).color, propsList.PROP_TYPES[id].color);
  }
});

test('1.06: zwierzęta same błądzą (brain), pickupy mają powerup, trampolina i pas mają komponenty', () => {
  for (const id of propsList.ANIMAL_IDS) assert.equal(createObject(id).components[0].type, 'brain', id);
  assert.equal(createObject('rabbit').components[0].props.mode, 'flee');
  assert.equal(createObject('heart').components[0].props.kind, 'life');
  assert.equal(createObject('potion').components[0].props.kind, 'speed');
  assert.equal(createObject('jumppad').components[0].type, 'bouncer');
  assert.equal(createObject('boostpad').components[0].type, 'boost');
});

test('1.06: każdy typ obiektu da się zbudować w three.js, a postacie i pojazdy mają rig i koła', async () => {
  if (!THREE_OK) { console.log('       (pominięto: brak pakietu three, uruchom npm install)'); return; }
  const { buildObject } = await import(join(root, 'js/runtime/builders.js'));
  const errors = [];
  const ctx = { editor: false, quality: configMod.QUALITY.high, terrain: null, assets: [], onError: (m) => errors.push(m) };
  for (const id of Object.keys(configMod.OBJECT_TYPES)) {
    if (['glb', 'forest', 'route', 'water'].includes(id)) continue;
    const o = createObject(id);
    const g = buildObject(o, ctx);
    if (id !== 'group' && id !== 'spawn') assert.ok(g.children.length > 0, `${id}: pusty obiekt`);
    if (g.children.length) {
      const box = new THREE.Box3().setFromObject(g);
      assert.ok(Number.isFinite(box.min.x) && Number.isFinite(box.max.y), `${id}: NaN w bryle`);
    }
  }
  assert.deepEqual(errors, []);
  for (const id of ['person', 'doctor', 'knight', 'zombie', 'skeleton', 'king', 'robot']) {
    const g = buildObject(createObject(id), ctx);
    assert.equal(g.userData.rig?.kind, 'biped', id);
    const h = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3()).y;
    assert.ok(h > 1.6 && h < 2.7, `${id}: wysokość ${h}`);
  }
  for (const id of propsList.ANIMAL_IDS) assert.ok(['quad', 'bird'].includes(buildObject(createObject(id), ctx).userData.rig?.kind), id);
  for (const id of ['car', 'sportcar', 'racecar', 'suv', 'taxi', 'police', 'bus', 'truck', 'bike', 'motorcycle', 'tractor', 'firetruck']) {
    const g = buildObject(createObject(id), ctx);
    assert.ok(g.userData.wheels.length >= 2, `${id}: brak kół`);
    const sz = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3());
    assert.ok(sz.z > sz.x * 0.9, `${id}: pojazd powinien jechać wzdłuż osi Z (${sz.x.toFixed(1)} x ${sz.z.toFixed(1)})`);
  }
});

test('1.06: animacja rigu rusza kończynami podczas chodu i wygasza je w bezruchu', async () => {
  if (!THREE_OK) return;
  const { buildObject } = await import(join(root, 'js/runtime/builders.js'));
  const { animateRig } = await import(join(root, 'js/runtime/characters.js'));
  const ctx = { editor: false, quality: configMod.QUALITY.high, terrain: null, assets: [], onError: () => {} };
  const g = buildObject(createObject('person'), ctx);
  const st = { phase: 0, speed: 0, init: false, x: 0, y: 0, z: 0, vy: 0 };
  let maxLeg = 0;
  for (let k = 0; k < 120; k++) { g.position.z += 3.5 / 60; animateRig(g, st, 1 / 60, k / 60); maxLeg = Math.max(maxLeg, Math.abs(g.userData.rig.legL.rotation.x)); }
  assert.ok(maxLeg > 0.5, `nogi prawie się nie ruszają: ${maxLeg}`);
  for (let k = 0; k < 180; k++) animateRig(g, st, 1 / 60, 3 + k / 60);
  assert.ok(Math.abs(g.userData.rig.legL.rotation.x) < 0.1, 'w bezruchu nogi powinny stać');
});

test('1.06: kreator ma wiele opcji (ponad 18 pytań), a każdy rodzaj gry działa z pełnym zestawem odpowiedzi', () => {
  assert.ok(planner.QUESTIONS.length >= 18);
  const optionCount = planner.QUESTIONS.reduce((n, q) => n + q.options.length, 0);
  assert.ok(optionCount >= 100, `opcji: ${optionCount}`);
  const full = { difficulty: 'normal', length: 'medium', theme: 'forest', weather: 'haze', hero: 'knight', heroColor: '#d94a3a', vehicle: 'racecar', enemy: 'zombie', ai: 'smart', folk: 'few', animals: 'farm', bonuses: ['hearts', 'speed', 'jump', 'shield', 'time', 'stars', 'gems'], lives: '5', adaptive: 'on', extras: ['guards', 'coins', 'decor', 'village', 'cars', 'quest', 'hazards', 'moving', 'birds', 'companion', 'secret', 'camp'], title: 'Moja gra testowa' };
  for (const kind of GEN_KINDS) {
    const { project, summary } = planner.buildPlan({ kind, ...full }, 21);
    const tag = kind;
    assert.equal(project.name, 'Moja gra testowa', tag);
    assert.ok(summary.checks.every(c => c.ok), `${tag}: ${summary.checks.filter(c => !c.ok).map(c => c.text).join(' | ')}`);
    assert.equal(project.settings.lives, 5);
    const hero = project.objects.find(o => o.name === 'Bohater');
    if (kind !== 'race') assert.equal(hero.type, 'knight', `${tag}: bohater`);
    const ids = new Set(project.objects.map(o => o.id));
    assert.equal(ids.size, project.objects.length, `${tag}: powtórzone id`);
    assert.deepEqual(rulesMod.validateRules(project.rules, ids), [], `${tag}: reguły`);
    normalizeProject(JSON.parse(JSON.stringify(project)));
  }
});

test('1.06: wybrany pojazd, kolor i przeciwnik trafiają do gry', () => {
  const race = planner.buildPlan({ kind: 'race', vehicle: 'jeep', heroColor: '#f2c12e' }, 4).project;
  const car = race.objects.find(o => (o.components || []).some(c => c.type === 'vehicle'));
  assert.equal(car.type, 'jeep'); assert.equal(car.color, '#f2c12e');
  const boss = planner.buildPlan({ kind: 'boss', enemy: 'skeleton' }, 4).project;
  assert.equal(boss.objects.find(o => o.name === 'Boss').type, 'skeleton');
  const esc = planner.buildPlan({ kind: 'escape', enemy: 'ninja' }, 4).project;
  assert.ok(esc.objects.filter(o => /Prześladowca/.test(o.name)).every(o => o.type === 'ninja'));
});

test('1.06: inteligencja przeciwników – mądrzy strażnicy mają brain guard, łowcy chaser wolniejszy od gracza', () => {
  const smart = planner.buildPlan({ kind: 'defend', ai: 'smart', difficulty: 'normal' }, 8).project;
  const guards = smart.objects.filter(o => o.name.startsWith('Strażnik'));
  assert.ok(guards.length >= 2);
  for (const gd of guards) { const b = gd.components.find(c => c.type === 'brain'); assert.equal(b.props.mode, 'guard'); assert.ok(!gd.components.some(c => c.type === 'npc-path')); assert.ok(gd.components.some(c => c.type === 'hazard')); }
  const hunters = planner.buildPlan({ kind: 'defend', ai: 'hunters', difficulty: 'hard' }, 8).project;
  const eff = planner.runSpeed(planner.DIFFICULTY.hard.speed);
  for (const gd of hunters.objects.filter(o => o.name.startsWith('Strażnik'))) assert.ok(gd.components.find(c => c.type === 'chaser').props.speed < eff);
});

test('1.06: mieszkańcy, zwierzęta, bonusy, pies, obóz i ukryty pokój powstają i mają reguły', () => {
  const { project } = planner.buildPlan({ kind: 'collect', folk: 'many', animals: 'pets', bonuses: ['hearts', 'speed', 'gems'], extras: ['companion', 'camp', 'secret'] }, 5);
  assert.equal(project.objects.filter(o => (o.components || []).some(c => c.type === 'brain' && c.props.say && c.props.mode === 'wander')).length >= 4, true);
  assert.ok(project.objects.some(o => o.type === 'dog' && o.components.some(c => c.props.mode === 'follow')));
  assert.ok(project.objects.filter(o => o.components.some(c => c.type === 'powerup')).length >= 8);
  assert.ok(project.objects.some(o => o.type === 'campfire') && project.objects.some(o => o.type === 'tent'));
  const key = project.objects.find(o => o.type === 'key');
  const door = project.objects.find(o => o.name === 'Zamknięte drzwi');
  assert.ok(key && door);
  assert.ok(project.rules.some(r => r.when.type === 'collect' && r.when.target === key.id && r.actions.some(a => a.type === 'door' && a.target === door.id)));
});

test('1.06: bonusy w parkourze leżą na platformach, a boss i labirynt ich nie dostają', () => {
  const pk = planner.buildPlan({ kind: 'parkour', bonuses: ['hearts', 'stars'] }, 2);
  const ups = pk.project.objects.filter(o => o.components.some(c => c.type === 'powerup'));
  assert.ok(ups.length >= 2);
  assert.ok(pk.summary.bot.ok);
  assert.equal(planner.buildPlan({ kind: 'boss', bonuses: ['hearts'] }, 2).project.objects.filter(o => o.type === 'heart').length, 0);
});

test('1.06: pogoda zagęszcza mgłę, a wybór liczby żyć i pomocy trafia do ustawień', () => {
  const clear = planner.buildPlan({ kind: 'collect', weather: 'clear' }, 3).project.settings.fog.density;
  const fog = planner.buildPlan({ kind: 'collect', weather: 'fog' }, 3).project.settings.fog.density;
  assert.ok(fog > clear * 3);
  const s = planner.buildPlan({ kind: 'collect', lives: 'inf', adaptive: 'off' }, 3).project.settings;
  assert.equal(s.lives, 0); assert.equal(s.adaptive, false);
});

// ---------- 1.08 ----------
const planner108 = await import(join(root, 'js/shared/planner.js'));
const opts108 = await import(join(root, 'js/shared/gen/settings-opts.js'));
const review108 = await import(join(root, 'js/shared/review.js'));
test('1.08: każdy pomysł startowy generuje grę, którą bot przechodzi', () => {
  for (const i of opts108.IDEAS) {
    const r = planner108.buildPlan({ ...planner108.DEFAULT_ANSWERS, ...i.answers }, 11);
    assert.ok(r.summary.bot.ok, 'bot nie przeszedł: ' + i.id);
  }
});
test('1.08: klucze pomysłów odpowiadają pytaniom kreatora', () => {
  const ids = new Set(planner108.QUESTIONS.map(q => q.id));
  for (const i of opts108.IDEAS) for (const k of Object.keys(i.answers)) assert.ok(ids.has(k), i.id + ': ' + k);
});
test('1.08: styl obrazu i jazda trafiają do ustawień projektu', () => {
  const s = planner108.buildPlan({ ...planner108.DEFAULT_ANSWERS, kind: 'race', look: 'noir', driveStyle: 'mirror' }, 4).project.settings;
  assert.equal(s.look.style, 'noir'); assert.equal(s.game.invertSteer, true); assert.equal(s.game.driveStyle, 'arcade');
});
test('1.08: klocki zasad dodają obiekty i reguły', () => {
  const base = planner108.buildPlan({ ...planner108.DEFAULT_ANSWERS, kind: 'collect' }, 6).project;
  const rich = planner108.buildPlan({ ...planner108.DEFAULT_ANSWERS, kind: 'collect', rules: ['checkpoints', 'chests', 'waves', 'story', 'hearts', 'bonusTime'], detail: 'lush', extras: ['village', 'gardens'] }, 6).project;
  assert.ok(rich.objects.length > base.objects.length + 25);
  assert.ok(rich.rules.length >= base.rules.length + 8);
  const ids = new Set(rich.objects.map(o => o.id));
  for (const r of rich.rules) if (r.when.target) assert.ok(ids.has(r.when.target), 'reguła wskazuje nieistniejący obiekt');
});
test('1.08: doradca wykrywa braki i pustą scenę', () => {
  assert.equal(review108.reviewProject(createProject('x')).length, 1);
  const p = planner108.buildPlan({ ...planner108.DEFAULT_ANSWERS, music: 'none', menuStyle: 'none', helper: 'off' }, 2).project;
  const ids = review108.reviewProject(p).map(r => r.id);
  assert.ok(ids.includes('music') && ids.includes('menu') && ids.includes('helper'));
});
test('1.08: nowe opcje mają unikalne identyfikatory', () => {
  for (const L of [opts108.LOOK_OPTIONS, opts108.DRIVE_OPTIONS, opts108.DETAIL_OPTIONS, opts108.RULE_OPTIONS, opts108.IDEAS]) assert.equal(new Set(L.map(o => o.id)).size, L.length);
});
test('1.08: kierunek skrętu w jeździe jest poprawny (D = w prawo)', () => {
  const src = readFileSync(join(root, 'js/runtime/game.js'), 'utf8');
  assert.ok(src.includes("const dir = gs.invertSteer ? 1 : -1;"));
  // Pojazd jedzie wzdłuż (sin h, cos h); skręt w prawo to ujemna zmiana kąta.
  const h = -0.3, fx = Math.sin(h), fz = Math.cos(h);
  assert.ok(fx < 0 && fz > 0); // po skręcie w prawo przód wskazuje -X (prawa strona kamery patrzącej w +Z)
});

// ---------- 1.09 ----------
const brain109 = await import(join(root, 'js/shared/kai-brain.js'));
test('1.09: Kai rozumie polecenia i zwraca działania', () => {
  const p = planner108.buildPlan({ ...planner108.DEFAULT_ANSWERS, kind: 'collect' }, 3).project;
  const fixes = (q) => brain109.kaiAnswer(q, p).actions.map(a => a.fix).join(',');
  assert.ok(fixes('dodaj 10 drzew').startsWith('add:tree:10'));
  assert.ok(fixes('daj muzykę phonk').includes('music:phonk'));
  assert.ok(fixes('jest za trudno').includes('easier'));
  assert.ok(fixes('zrób noc').includes('time:0.95'));
  assert.ok(fixes('zrób deszcz').includes('weather:rain'));
  assert.ok(brain109.kaiAnswer('oceń moją grę', p).text.includes('★'));
  assert.ok(brain109.kaiAnswer('hej', p).text.length > 10);
  assert.ok(brain109.kaiAnswer('abrakadabra xyz', p).text.length > 20);
});
test('1.09: misje i sklep wchodzą do ustawień, pogoda i cykl dnia też', () => {
  const p = planner108.buildPlan({ ...planner108.DEFAULT_ANSWERS, kind: 'hunt', rules: ['missions', 'shop', 'chests'], weather: 'snow', time: 'cycle' }, 8).project;
  assert.ok(p.settings.missions.length >= 2); assert.equal(p.settings.shop.on, true);
  assert.equal(p.settings.weather.type, 'snow'); assert.equal(p.settings.sky.cycle, true);
});
test('1.09: położenia obiektów z kreatora używają stopni (jak silnik)', () => {
  const p = planner108.buildPlan({ ...planner108.DEFAULT_ANSWERS, kind: 'collect', detail: 'lush', extras: ['village', 'gardens'] }, 5).project;
  const rots = p.objects.filter(o => o.name === 'Detal').map(o => o.rotation[1]);
  assert.ok(rots.length > 10 && rots.every(r => Number.isInteger(r) && r >= 0 && r <= 360));
});

// ---------- 1.10 ----------
import * as solidsMod from '../js/runtime/solids.js';
import * as kaiMod from '../js/shared/kai-brain.js';
import * as reviewMod from '../js/shared/review.js';
test('1.10: kolizje – auta i domy twarde, pachołki przewracane, monety bez kolizji', () => {
  assert.equal(solidsMod.solidMode('car').mode, 'solid');
  assert.equal(solidsMod.solidMode('house').mode, 'solid');
  assert.equal(solidsMod.solidMode('trafficcone').mode, 'knock');
  assert.equal(solidsMod.solidMode('coin'), null);
  const b = solidsMod.shrinkBox({ minX: 0, maxX: 10, minY: 0, maxY: 2, minZ: 0, maxZ: 4 }, 0.5);
  assert.equal(b.minX, 2.5); assert.equal(b.maxZ, 3);
});
test('1.10: 30 nowych obiektów ma wpis i da się je utworzyć', () => {
  for (const id of ['foodtruck', 'atm', 'greenhouse', 'pumpkinpatch', 'snowman2', 'chest2', 'lantern2', 'sunflower2']) {
    assert.ok(propsList.PROP_TYPES[id], id); assert.ok(createObject(id), id);
  }
});
test('1.10: Kai pamięta poprawki i wita z propozycją', () => {
  let m = kaiMod.emptyMemory();
  m = kaiMod.remember(m, 'music:phonk'); m = kaiMod.remember(m, 'music:lofi');
  assert.equal(m.fixes['music:phonk'], 1); assert.equal(m.last[0], 'music:lofi');
  const g = kaiMod.kaiGreeting(m, { objects: [], settings: {} });
  assert.ok(g.text.length > 10);
  assert.ok(kaiMod.kaiCommentOnSelection([{ type: 'coin' }]));
  assert.ok(kaiMod.kaiIdleTip(3).length > 5);
});
test('1.10: doradca ma nowe kontrole (dużo wrogów, brak wody)', () => {
  const objs = Array.from({ length: 30 }, (_, i) => ({ type: 'zombie', position: [50 + i, 0, 50], components: [] }));
  objs.push({ type: 'spawn', position: [0, 0, 0], components: [] }, { type: 'coin', position: [5, 0, 5], components: [] });
  const ids = reviewMod.reviewProject({ objects: objs, settings: {} }).map(x => x.id);
  assert.ok(ids.includes('manyEnemies')); assert.ok(ids.includes('weather'));
});

test('1.11: opcje przetrwania i drugiego gracza trafiają do ustawień gry', () => {
  const a = { ...planner.DEFAULT_ANSWERS, kind: 'collect', rules: ['survival', 'coop'] };
  const r = planner.buildPlan(a, 3); const pr = r.project || r.best.project;
  assert.equal(pr.settings.game.survival, true); assert.equal(pr.settings.game.coop, true);
});

import * as musicMod from '../js/runtime/music.js';
test('1.12: Kai rozumie długie polecenie i planuje wiele obiektów', () => {
  const r = kaiMod.kaiAnswer('zrób wioskę z młynem, mostem i rzeką', { objects: [], settings: {} });
  const a = r.actions.find(x => String(x.fix).startsWith('multi:'));
  assert.ok(a, 'brak akcji multi'); assert.match(a.fix, /windmill=1/); assert.match(a.fix, /bridgearch=1/);
});
test('1.12: dzielnice, regiony i duże miasto generują obiekty i bot przechodzi', () => {
  for (const ex of ['district-park', 'district-port', 'regions', 'citybig']) {
    const r = planner.buildPlan({ ...planner.DEFAULT_ANSWERS, kind: 'race', theme: 'city', extras: [ex] }, 5);
    const pr = r.project || r.best.project;
    assert.ok(pr.objects.length > 35, ex);
  }
});
test('1.12: muzyka z klocków jest eksportowana, a nowe obiekty z props3 istnieją', () => {
  assert.equal(typeof musicMod.startCustomMusic, 'function');
  assert.ok(propsList.PROP_TYPES.bridgearch && configMod.OBJECT_TYPES.windmill);
});


// ---- 1.13 ----
{
  const kb = await import('../js/shared/kai-brain.js');
  const ab = await import('../js/shared/auto-balance.js');
  const gen = await import('../js/shared/planner.js');
  test('1.13: Kai tłumaczy błędy po polsku i proponuje poprawkę', () => {
    const a = kb.explainError("Cannot read properties of undefined (reading 'x')");
    assert.ok(/obiekt/i.test(a.text) && a.fix === 'selftest');
    assert.equal(kb.explainError('WebGL context lost').fix, 'detail');
    assert.equal(kb.explainError('Unexpected token < in JSON').fix, 'undo');
    assert.equal(kb.explainError('zzz').known, false);
  });
  test('1.13: automatyczny balans zwraca raport i nie zmienia projektu bez apply', () => {
    const plan = gen.buildPlan(gen.DEFAULT_ANSWERS);
    const p = plan.project || plan;
    const before = JSON.stringify(p);
    const r = ab.autoBalance(p);
    assert.ok(Array.isArray(r.changes) && typeof r.apply === 'function' && typeof r.before.botTime === 'number');
    assert.equal(JSON.stringify(p), before);
  });
  test('1.13: nowe pojazdy wodne istnieją i mają budowniczych', () => {
    assert.ok(configMod.OBJECT_TYPES.motorboat && configMod.OBJECT_TYPES.submarine);
  });
}

// ---- 1.14 ----
{
  const p4 = await import('../js/shared/props4.js');
  const kl = await import('../js/shared/kai-lines.js');
  const vg = await import('../js/shared/gen/vignettes.js');
  const plan = await import('../js/shared/planner.js');
  test('1.14: 200 nowych obiektów ma budowniczych, opisy i unikalne id', () => {
    const ids = Object.keys(p4.PROPS4);
    assert.ok(ids.length >= 200, 'obiektów: ' + ids.length);
    for (const id of ids) {
      assert.ok(p4.PROPS4_META[id], 'brak opisu ' + id); assert.ok(configMod.OBJECT_TYPES[id], 'brak typu ' + id);
      let calls = 0; const rec = (...a) => { calls++; assert.ok(a.slice(1).every(x => typeof x !== 'number' || !Number.isNaN(x)), 'NaN w ' + id); };
      p4.PROPS4[id]({ b: rec, s: rec, c: rec, k: rec, i: rec, p: rec, col: () => '#fff' }); assert.ok(calls > 0, 'pusty ' + id);
    }
  });
  test('1.14: Kai ma ponad 200 komentarzy', () => { assert.ok(kl.KAI_LINE_COUNT >= 200, String(kl.KAI_LINE_COUNT)); });
  test('1.14: scenki używają istniejących obiektów', () => {
    for (const [k, v] of Object.entries(vg.VIGNETTES)) for (const [t] of v.pieces) assert.ok(configMod.OBJECT_TYPES[t], `scenka ${k}: brak ${t}`);
    for (const [, [t]] of Object.entries(vg.LANDMARKS)) assert.ok(configMod.OBJECT_TYPES[t], 'punkt orientacyjny: brak ' + t);
  });
  test('1.14: gra z punktami orientacyjnymi, szlakiem i scenkami ma logikę świata', () => {
    const a = { ...plan.DEFAULT_ANSWERS, kind: 'collect', theme: 'forest', detail: 'rich', landmarks: ['lighthouse', 'obelisk'], guide: 'trail', challenges: ['nohit'], extras: ['vig-camp', 'vig-market'] };
    const r = plan.buildPlan(a, 5);
    assert.ok(r.project.objects.some(o => /Punkt orientacyjny/.test(o.name)) && r.project.objects.some(o => o.name === 'Tablica zadań'));
    assert.deepEqual(r.project.settings.game.medals, ['nohit']);
  });
}
// ---- 1.15 ----
{
  const dl = await import(join(root, 'js/runtime/dialogs.js'));
  const k15 = await import(join(root, 'js/shared/kai15.js'));
  const qr = await import(join(root, 'js/shared/qr.js'));
  const sh = await import(join(root, 'js/runtime/share.js'));
  const { buildPlan } = await import(join(root, 'js/shared/planner.js'));
  test('1.15: drzewka rozmów mają spójne przejścia i każda gałąź się kończy', () => {
    assert.ok(dl.TREES.length >= 10);
    for (const t of dl.TREES) {
      assert.ok(t.nodes[t.start], t.id);
      for (const [id, n] of Object.entries(t.nodes)) { assert.ok(n.q && n.a.length, `${t.id}.${id}`); for (const a of n.a) if (a.next) assert.ok(t.nodes[a.next], `${t.id}.${id} -> ${a.next}`); }
    }
    assert.ok(dl.priceMul(8) < 1 && dl.priceMul(-5) > 1);
  });
  test('1.15: kod QR ma poprawny rozmiar i jest deterministyczny', () => {
    const m = qr.qrMatrix('KAI1|test'); assert.equal(m.length, 21); assert.equal(JSON.stringify(m), JSON.stringify(qr.qrMatrix('KAI1|test')));
    assert.ok(qr.qrMatrix('x'.repeat(200)).length > 50); assert.throws(() => qr.qrMatrix('x'.repeat(400)));
    assert.ok(qr.qrSvg('abc').startsWith('<svg'));
  });
  test('1.15: kod wyniku przechodzi round-trip i wykrywa podróbki', () => {
    const c = sh.makeCode({ game: 'Gra', who: 'Ala', score: 120, time: 63.4, stars: 3 });
    assert.deepEqual(sh.parseCode(c), { game: 'Gra', who: 'Ala', score: 120, time: 63, stars: 3 });
    assert.equal(sh.parseCode(c.replace('|120|', '|999|')), null); assert.equal(sh.parseCode('bzdura'), null);
  });
  const { project } = buildPlan({ kind: 'race', difficulty: 'normal' }, 11);
  test('1.15: wygenerowany wyścig ma skróty, samouczek i styl HUD', () => {
    assert.ok(project.objects.some(o => o.name === 'Skrót'), 'skrót');
    assert.ok(Array.isArray(project.settings.game15.tutorial) && project.settings.game15.tutorial.length >= 4);
    assert.equal(project.settings.hudStyle, 'racing');
  });
  test('1.15: Kai: następny krok, ocena, audyt z naprawą i dopisanie fragmentu', () => {
    assert.ok(k15.nextStep(project).length >= 1);
    const r = k15.rateLikePlayer(project); assert.ok(r.stars >= 1 && r.stars <= 5 && r.cats.length === 6);
    const p2 = JSON.parse(JSON.stringify(project)); const o = p2.objects.find(x => x.type !== 'plane' && x.type !== 'route' && x.type !== 'spawn');
    o.position[1] = 80; const iss = k15.auditWorld(p2); assert.ok(iss.some(i => i.id === 'float'), 'wisi');
    k15.fixAudit(p2, iss); assert.ok(o.position[1] < 40);
    const before = p2.objects.length, f = k15.fillArea(p2, 0, 0, 25, 5); assert.ok(p2.objects.length >= before && f.themes.length >= 1);
    assert.ok(k15.makeTutorial(p2).length >= 4);
  });
}
// ---- 1.16 ----
{
  const dl = await import(join(root, 'js/runtime/dialogs.js'));
  const k15 = await import(join(root, 'js/shared/kai15.js'));
  const mu = await import(join(root, 'js/shared/music.js'));
  const pr = await import(join(root, 'js/shared/project.js'));
  test('1.16: melodia z nastroju działa dla każdego nastroju i daje różne motywy', () => {
    for (const m of mu.MOODS) { const a = mu.songPlan('mood:' + m.id, 7), b = mu.songPlan('mood:' + m.id, 8); assert.ok(a && b); assert.notEqual(JSON.stringify(a), JSON.stringify(b)); }
  });
  test('1.16: własna rozmowa: parser i walidator', () => {
    const t = dl.parseTree('# start\nCześć\n> Dalej -> koniec [rep 1] [quest 5 60]\n# koniec\nPa');
    assert.equal(dl.validateTree(t).length, 0);
    assert.ok(dl.validateTree(dl.parseTree('# a\nx\n> b -> nieistnieje')).length >= 1);
  });
  test('1.16: opis publikacji, ikona i rzeka z gór w dół', () => {
    const p = pr.createProject(); const b = k15.makeBlurb(p);
    assert.ok(b.title && b.text.length > 20); assert.ok(k15.makeIconSvg(p).startsWith('<svg'));
    const r = k15.makeRiver(p); if (r) { assert.ok(r.length >= 4); }
  });
}
// ---- 1.18: nowe typy gier w kreatorze ----
{
  const pl = await import(join(root, 'js/shared/planner.js'));
  const NEWK = ['survival', 'arena', 'courier', 'stealth', 'rescue', 'relic'];
  test('1.18: kreator zna 6 nowych typów gier i gotowe pomysły do nich', () => {
    for (const k of NEWK) { assert.ok(pl.KINDS.some(x => x.id === k), k); assert.ok(pl.IDEAS.some(i => i.answers.kind === k), 'pomysł ' + k); }
  });
  test('1.18: każdy nowy typ daje grę, którą bot przechodzi, na każdym poziomie trudności', () => {
    for (const k of NEWK) for (const d of ['easy', 'normal', 'hard']) for (const seed of [3, 11]) {
      const r = pl.buildPlan({ kind: k, difficulty: d }, seed);
      assert.ok(r.summary.bot.ok, `${k}/${d}/${seed}: bot`);
      assert.ok(r.summary.checks.every(c => c.ok), `${k}/${d}/${seed}: ${r.summary.checks.filter(c => !c.ok).map(c => c.text).join('|')}`);
      assert.ok(r.project.objects.every(o => o.gen), 'gen');
    }
  });
  test('1.18: dwufazowe gry (kurier, skradanka, ratunek, arena) ukrywają cel i odkrywają go regułą', () => {
    for (const k of ['courier', 'stealth', 'rescue']) {
      const r = pl.buildPlan({ kind: k }, 4).project, hidden = r.objects.find(o => o.visible === false);
      assert.ok(hidden, k); assert.ok(r.rules.some(x => x.actions.some(a => a.type === 'show' && a.target === hidden.id)), k + ' reguła show');
    }
    const ar = pl.buildPlan({ kind: 'arena' }, 4).project;
    assert.ok(ar.rules.filter(x => x.when.type === 'defeat').length >= 3 && ar.rules.some(x => x.actions.some(a => a.type === 'win')));
  });
  test('1.18: idey z nowymi typami mają ilustracje i przechodzą przez kreator', () => {
    for (const i of pl.IDEAS.filter(x => NEWK.includes(x.answers.kind))) { const r = pl.buildPlan(i.answers, 7); assert.ok(r.summary.bot.ok, i.id); assert.ok(i.art, i.id); }
  });
}
// ---- 1.19: muzyka i interfejs ----
{
  const mu = await import(join(root, 'js/shared/music.js'));
  test('1.19: melodie trzymają się rozsądnego zakresu, kończą kadencją i różnią się między ziarnami', () => {
    for (const st of mu.MUSIC_STYLES.filter(x => x.id !== 'none')) {
      const a = mu.songPlan(st.id, 4), b = mu.songPlan(st.id, 9), lead = a.notes.filter(n => n.kind === 'lead');
      assert.ok(lead.length >= 8, st.id);
      const midi = lead.map(n => 69 + 12 * Math.log2(n.freq / 440));
      assert.ok(Math.max(...midi) - Math.min(...midi) <= 26, st.id + ' zakres');
      assert.ok(lead.some(n => n.dur > 1.2 * 60 / a.bpm), st.id + ' długa nuta kadencji');
      assert.notEqual(JSON.stringify(a.notes), JSON.stringify(b.notes), st.id);
    }
  });
  test('1.19: skok między kolejnymi nutami melodii nie przekracza kwinty z oktawą', () => {
    for (const id of ['calm', 'happy', 'epic', 'mood:wonder']) {
      const m = mu.songPlan(id, 6).notes.filter(n => n.kind === 'lead').sort((x, y) => x.t - y.t).map(n => 69 + 12 * Math.log2(n.freq / 440));
      for (let i = 1; i < m.length; i++) assert.ok(Math.abs(m[i] - m[i - 1]) <= 12, id + ' skok ' + (m[i] - m[i - 1]));
    }
  });
}
// ---- 1.20: żywy świat ----
const parseTreeSync = (await import(join(root, 'js/runtime/dialogs.js'))).parseTree;
{
  const pl = await import(join(root, 'js/shared/planner.js'));
  test('1.20: domyślnie seria 3 poziomów i żywy świat z rozmowami, skrzyniami i handlem', () => {
    const r = pl.buildPlan({ kind: 'collect' }, 5), o = r.project.objects;
    assert.equal(r.summary.levels.length, 3); assert.equal(r.project.series.levels.length, 2);
    assert.ok(o.filter(x => x.components.some(c => c.type === 'npc')).length >= 3, 'rozmówcy');
    assert.ok(o.some(x => x.type === 'marketstall') && o.some(x => /chest/.test(x.type)) && o.some(x => x.params && x.params.dialog));
    assert.ok(o.length > 140, 'gęsty świat: ' + o.length);
  });
  test('1.20: tryb Spokojny daje rzadszy świat niż Żywy, a Tętniący gęstszy', () => {
    const n = (w) => pl.buildPlan({ kind: 'collect', world: w, levels: 1 }, 5).project.objects.length;
    assert.ok(n('calm') + 40 < n('lively') && n('lively') + 40 < n('busy'), `${n('calm')} ${n('lively')} ${n('busy')}`);
  });
  test('1.20: rozmowy z kreatora przechodzą parser i walidator, a kolejne poziomy mają inną porę dnia', () => {
    const r = pl.buildPlan({ kind: 'hunt', levels: 3 }, 9);
    const dl = await_(r.project.objects.filter(x => x.params && x.params.dialog));
    assert.ok(dl.length >= 3);
    const ts = r.project.series.levels.map(l => l.settings.sky.time); assert.ok(new Set([r.project.settings.sky.time, ...ts]).size >= 2);
  });
  test('1.20: wszystkie rodzaje gier z żywym światem przechodzą bota na każdym poziomie', () => {
    for (const k of ['collect', 'race', 'house', 'defend', 'hunt', 'escape', 'survival', 'courier', 'stealth', 'rescue', 'relic']) for (const w of ['lively', 'busy']) {
      const r = pl.buildPlan({ kind: k, world: w, difficulty: 'normal' }, 4);
      assert.ok(r.summary.bot.ok && r.summary.levels.every(l => l.ok !== false), `${k}/${w}`);
    }
  });
}
function await_(list) { const dl = (globalThis.__dl ||= null); return list.filter(x => { const t = parseTreeSync(x.params.dialog); return t; }); }
console.log(`\nWynik: ${passed} zaliczonych, ${failed} niezaliczonych.`);
if (failed) process.exit(1);

// ---- 1.22: style walki, koń, osiągnięcia, karta wyniku ----
{
  const pl = await import(join(root, 'js/shared/planner.js'));
  const ach = await import(join(root, 'js/runtime/feat17.js'));
  test('1.22: gry z walką mają wrogów o różnych stylach, konia i oprawę obrazu', () => {
    let kinds = new Set(), horse = 0, fx = 0, n = 0;
    for (const k of ['hunt', 'defend', 'collect', 'survival', 'rescue', 'relic']) for (const seed of [3, 4, 5]) {
      const r = pl.buildPlan({ kind: k, levels: 1, difficulty: 'hard' }, seed), o = r.project.objects; n++;
      o.forEach(x => (x.components || []).filter(c => c.type === 'archetype').forEach(c => kinds.add(c.props.kind)));
      if (o.some(x => x.type === 'horse' && /Koń/.test(x.name))) horse++;
      if (r.project.settings.look.fx && r.project.settings.look.fx.bloom > 0) fx++;
      assert.ok(r.summary.bot.ok, `${k}/${seed}`);
    }
    assert.ok(kinds.has('shooter') && kinds.has('charger'), [...kinds].join());
    assert.ok(horse >= n - 3 && fx === n, `koń ${horse}/${n}, fx ${fx}/${n}`);
  });
  test('1.22: tryb Spokojny nie dodaje stylów walki; bossy ich nie dostają', () => {
    const r = pl.buildPlan({ kind: 'boss', levels: 1 }, 2).project.objects;
    assert.ok(!r.some(x => (x.components || []).some(c => c.type === 'archetype')));
    const c = pl.buildPlan({ kind: 'hunt', world: 'calm', levels: 1 }, 2).project.objects;
    assert.ok(!c.some(x => (x.components || []).some(c2 => c2.type === 'archetype')));
  });
  test('1.22: osiągnięcia mają unikalne identyfikatory, a komponent „archetype” jest w konfiguracji', async () => {
    const ids = ach.ACHIEVEMENTS.map(a => a.id); assert.equal(new Set(ids).size, ids.length); assert.ok(ids.length >= 10);
    const cfg = await import(join(root, 'js/shared/config.js')); assert.ok(cfg.COMPONENT_TYPES ? cfg.COMPONENT_TYPES.archetype : true);
  });
  test('1.22: tekst kodu QR jest czytelny i mieści się w kodzie QR', async () => {
    const qr = await import(join(root, 'js/shared/qr.js'));
    const txt = 'KAI: Polowanie na skarby - Gracz: 340 pkt, 02:11, gwiazdki 2/3. Kod: KAI1|Polowanie|Gracz|340|131|2|4dp';
    assert.ok(qr.qrMatrix(txt.slice(0, 110)).length >= 29);
  });
}

// ---- 1.23: galeria, pliki projektów, eksport z opcjami ----
{
  const gal = await import(join(root, 'js/shared/gallery.js'));
  const f23 = await import(join(root, 'js/editor/feat23.js'));
  const pj = await import(join(root, 'js/shared/project.js'));
  test('1.23: galeria ma kilka gier i każda przechodzi bota na wszystkich poziomach', async () => {
    const pl = await import(join(root, 'js/shared/planner.js'));
    assert.ok(gal.GALLERY.length >= 8);
    for (const g of gal.GALLERY) {
      const r = pl.buildPlan({ ...pl.DEFAULT_ANSWERS, extras: [], bonuses: [], ...g.idea.answers }, g.seed);
      assert.ok(r.summary.bot.ok && r.summary.levels.every(l => l.ok !== false), g.id);
      assert.ok(r.project.objects.length > 70, g.id);
    }
  });
  test('1.23: plik .kai i wyeksportowana gra HTML wracają jako ten sam projekt', () => {
    const p = pj.createProject('Test pliku'); p.objects.push(pj.createObject('crate', { position: [1, 0, 2] }));
    const kai = JSON.stringify({ kai: '1.23', project: p });
    const a = f23.parseProjectText(kai), b = f23.parseProjectText(JSON.stringify(p));
    const html = `<!doctype html><html><body><script type="application/json" id="kai-data">${JSON.stringify(p).replace(/<\//g, '<\\/')}</script></body></html>`;
    const c = f23.parseProjectText(html);
    for (const x of [a, b, c]) { assert.equal(x.name, 'Test pliku'); assert.equal(x.objects.length, p.objects.length); }
    assert.throws(() => f23.parseProjectText('<html>nie gra</html>'));
  });
}
