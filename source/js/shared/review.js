import { OBJECT_TYPES } from './config.js';
// Doradca jakości (1.08): czysta funkcja sprawdzająca projekt i zwracająca listę uwag.
// Każda uwaga: { id, level: 'warn'|'tip', text, fix: { id, label } | null }.
export function reviewProject(p) {
  const out = [];
  const objs = p.objects || [];
  const types = new Set(objs.map(o => o.type));
  const st = p.settings || {};
  const night = (st.sky?.time ?? 0.5) > 0.85 || (st.sky?.time ?? 0.5) < 0.1;
  const add = (id, level, text, fix = null) => out.push({ id, level, text, fix });
  if (!objs.length) { add('empty', 'warn', 'Scena jest pusta. Uruchom Kreator, a zbuduję całą grę.', null); return out; }
  if (!st.music || !st.music.style || st.music.style === 'none') add('music', 'tip', 'Gra jest bez muzyki. Muzyka bardzo ożywia nastrój.', { id: 'music', label: 'Dodaj muzykę' });
  if (!st.menu || st.menu.style === 'none') add('menu', 'tip', 'Brak menu startowego. Pierwsze wrażenie robi dużo.', { id: 'menu', label: 'Dodaj menu' });
  if (!st.helper || !st.helper.on) add('helper', 'tip', 'Pomocnik w grze jest wyłączony. Podpowiadałby i żartował.', { id: 'helper', label: 'Włącz pomocnika' });
  if (!st.loading || st.loading.style === 'engine') add('loading', 'tip', 'Ekran ładowania jest techniczny. Można ładniejszy.', { id: 'loading', label: 'Ładny ekran ładowania' });
  if (objs.length < 35) add('detail', 'tip', `Tylko ${objs.length} obiektów: świat wygląda pusto.`, { id: 'detail', label: 'Dosyp detali' });
  else if (types.size < 8) add('variety', 'tip', `Mało rodzajów obiektów (${types.size}). Dodam różnorodności.`, { id: 'detail', label: 'Dodaj różnorodność' });
  if (night && !objs.some(o => o.type === 'lamp' || o.type === 'lamppost2' || o.type === 'torch')) add('lamps', 'tip', 'Jest noc, a nie ma żadnych świateł.', { id: 'lamps', label: 'Dodaj latarnie' });
  if ((st.look?.style || 'natural') === 'natural') add('look', 'tip', 'Obraz jest w stylu „naturalnym”. Filmowy lub soczysty daje więcej charakteru.', { id: 'look', label: 'Styl filmowy' });
  const timer = objs.flatMap(o => o.components || []).find(c => c.type === 'timer');
  if (timer && st.par && timer.props.limit < st.par * 1.3) add('time', 'warn', `Limit czasu (${timer.props.limit} s) jest bardzo ciasny jak na idealny czas ${st.par} s.`, { id: 'time', label: 'Wydłuż o 30%' });
  const hasGoal = objs.some(o => ['goal', 'coin', 'gem', 'star', 'chest', 'key'].includes(o.type));
  if (!hasGoal) add('goal', 'warn', 'Nie widzę celu: ani mety, ani monet do zebrania.', null);
  if (!objs.some(o => o.type === 'spawn' || (o.components || []).some(c => c.type === 'fp-player' || c.type === 'tp-player' || c.type === 'vehicle'))) add('spawn', 'warn', 'Brak punktu startu gracza.', null);
  const spawn = objs.find(o => o.type === 'spawn');
  if (spawn) {
    const near = objs.filter(o => ['guard', 'zombie', 'robot', 'skeleton', 'vampire'].includes(o.type) && o.visible !== false && Math.hypot(o.position[0] - spawn.position[0], o.position[2] - spawn.position[2]) < 10);
    if (near.length) add('spawnEnemy', 'warn', `${near.length} wróg(ów) stoi tuż przy starcie. Gracz nie ma szans się rozejrzeć.`, { id: 'spawnEnemy', label: 'Odsuń wrogów' });
  }
  // ---- 1.10: więcej uwag ----
  const enemies = objs.filter(o => ['guard', 'zombie', 'robot', 'skeleton', 'vampire', 'soldier'].includes(o.type));
  const coins = objs.filter(o => ['coin', 'gem', 'star'].includes(o.type)).length;
  const hasVeh = objs.some(o => (o.components || []).some(c => c.type === 'vehicle'));
  if (objs.length > 700) add('toomany', 'warn', `Aż ${objs.length} obiektów. Na słabszym komputerze gra może zwalniać.`, null);
  if (enemies.length > 24) add('manyEnemies', 'warn', `${enemies.length} wrogów to bardzo dużo. Gracz może się czuć zalany.`, { id: 'easier', label: 'Ułatw grę' });
  if (!enemies.length && coins > 0 && !objs.some(o => ['lava', 'spikes', 'turret'].includes(o.type))) add('noThreat', 'tip', 'Nic nie zagraża graczowi. Jeden wróg albo pułapka dodałyby napięcia.', { id: 'spawnEnemy', label: 'Dodaj wroga' });
  if (!hasVeh && objs.filter(o => o.type === 'road').length > 3) add('roadNoCar', 'tip', 'Są drogi, ale żadne auto nie stoi do wsiadania. Dodam pojazd przy starcie.', { id: 'add:car:1', label: 'Dodaj auto' });
  if (coins > 80) add('manyCoins', 'tip', `${coins} monet to dużo zbierania. Można skrócić albo dodać bonus za serię.`, null);
  if (!objs.some(o => ['water', 'lake', 'river', 'pond'].includes(o.type)) && !['race', 'maze'].includes(p.generated?.kind)) add('noWater', 'tip', 'Brak wody. Jezioro lub rzeka bardzo ożywia krajobraz.', { id: 'add:pond:1', label: 'Dodaj staw' });
  if ((st.weather?.type || 'none') === 'none' && !night) add('weather', 'tip', 'Pogoda jest zawsze ta sama. Deszcz albo śnieg zmienia nastrój.', { id: 'weather:rain', label: 'Deszcz' });
  if (!(st.missions && st.missions.length)) add('missions', 'tip', 'Brak misji pobocznych. Panel misji daje graczowi cele na dłużej.', null);
  if (!objs.some(o => o.type === 'bench' || o.type === 'lamp' || o.type === 'tree') && objs.length > 20) add('life', 'tip', 'Świat nie ma drzew ani ławek, więc wygląda sztucznie.', { id: 'detail', label: 'Dosyp detali' });
  const groups = new Set(objs.map(o => (OBJECT_TYPES[o.type] || {}).group).filter(Boolean));
  if (objs.length > 40 && groups.size < 4) add('groups', 'tip', `Obiekty są z ${groups.size} grup. Dodaj coś z miasta, natury i rekwizytów.`, { id: 'detail', label: 'Dodaj różnorodność' });
  return out;
}
