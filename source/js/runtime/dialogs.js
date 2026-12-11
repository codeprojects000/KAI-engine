// Drzewka rozmów 1.15: wybory mają konsekwencje (punkty, złoto, reputacja, tarcza, zadania, leczenie).
// Węzeł: { q, a: [{ t, next?, say?, fx?, need? }] }. fx: { score, gold, rep, shield, heal, quest:{goal,reward}, item }.
export const TREES = [
  { id: 'lost', start: 'a', nodes: {
    a: { q: 'Witaj, podróżniku! Zgubiłem kilka rzeczy w okolicy. Pomożesz mi?', a: [
      { t: 'Pomogę (zbierz 5 rzeczy)', next: 'ok', fx: { quest: { goal: 5, reward: 60 }, rep: 1 } },
      { t: 'Co dostanę?', next: 'reward' },
      { t: 'Nie mam czasu', next: 'no', fx: { rep: -1 } }] },
    reward: { q: 'Sporo punktów i trochę złota. Uczciwie!', a: [{ t: 'Zgoda, pomogę', next: 'ok', fx: { quest: { goal: 5, reward: 60 }, rep: 1 } }, { t: 'Za mało', next: 'no', fx: { rep: -1 } }] },
    ok: { q: 'Dziękuję! Wróć, jak skończysz.', a: [{ t: 'Do zobaczenia' }] },
    no: { q: 'Szkoda. Gdyby coś, jestem tutaj.', a: [{ t: 'Zamknij' }] } } },
  { id: 'guardian', start: 'a', nodes: {
    a: { q: 'Nocą kręcą się tu dziwne typy. Chcesz tarczę na drogę?', a: [
      { t: 'Tak (12 s tarczy)', next: 'thx', fx: { shield: 12 } },
      { t: 'Zapłacę 5 złota za lepszą', next: 'pay', need: { gold: 5 } },
      { t: 'Poradzę sobie', next: 'brave', fx: { rep: 1 } }] },
    pay: { q: 'Proszę, solidna tarcza! Uważaj na siebie.', a: [{ t: 'Dzięki', fx: { gold: -5, shield: 30 } }] },
    thx: { q: 'Uważaj na siebie!', a: [{ t: 'Zamknij' }] },
    brave: { q: 'Odważnie. Szanuję. Powodzenia!', a: [{ t: 'Zamknij' }] } } },
  { id: 'merchant', start: 'a', nodes: {
    a: { q: 'Mam rzadką rzecz, ale zdradzę, skąd ją mam, tylko zaufanym.', a: [
      { t: 'Kupię (10 złota)', next: 'buy', need: { gold: 10 } },
      { t: 'Pokaż, a zdecyduję', next: 'show' },
      { t: 'Oszukujesz!', next: 'angry', fx: { rep: -2 } }] },
    show: { q: 'To klejnot z kopalni. Dla Ciebie 10 złota.', a: [{ t: 'Biorę', next: 'buy', need: { gold: 10 } }, { t: 'Rezygnuję' }] },
    buy: { q: 'Świetny wybór! Klejnot jest Twój.', a: [{ t: 'Dzięki', fx: { gold: -10, score: 80, rep: 1 } }] },
    angry: { q: 'Jak śmiesz! Wynocha z mojego stoiska.', a: [{ t: 'Idę' }] } } },
  { id: 'wounded', start: 'a', nodes: {
    a: { q: 'Ktoś ranny leży przy drodze. Pomóż mu albo go ominąć.', a: [
      { t: 'Opatrzę go', next: 'help', fx: { rep: 2, score: 20 } },
      { t: 'Zostawię jabłko', next: 'apple', fx: { rep: 1 } },
      { t: 'Ominę go', next: 'skip', fx: { rep: -2 } }] },
    help: { q: 'Dziękuję! W nagrodę dam Ci wzmocnienie.', a: [{ t: 'Zamknij', fx: { shield: 15, heal: 1 } }] },
    apple: { q: 'Miło z Twojej strony. Odpocznę.', a: [{ t: 'Zamknij' }] },
    skip: { q: 'Nie spodziewałem się wiele...', a: [{ t: 'Zamknij' }] } } },
  { id: 'riddle', start: 'a', nodes: {
    a: { q: 'Zagadka: im więcej wyciągasz, tym większy jestem. Co to?', a: [
      { t: 'Dziura', next: 'win' }, { t: 'Zegar', next: 'lose' }, { t: 'Cień', next: 'lose' }] },
    win: { q: 'Brawo! Mądra głowa. Oto nagroda.', a: [{ t: 'Odbierz', fx: { score: 50, rep: 1 } }] },
    lose: { q: 'Niestety nie. Spróbuj jeszcze kiedyś.', a: [{ t: 'Zamknij' }] } } },
  { id: 'fisher', start: 'a', nodes: {
    a: { q: 'Ryby dziś nie biorą. Wiesz, jak je zwabić?', a: [
      { t: 'Przynęta to klucz', next: 'bait' }, { t: 'Trzeba ciszy', next: 'quiet' }, { t: 'Nie znam się', next: 'idk' }] },
    bait: { q: 'Racja! Masz tu przynętę.', a: [{ t: 'Dzięki', fx: { item: 'bait', rep: 1 } }] },
    quiet: { q: 'Mądrze mówisz. Dam Ci parę monet.', a: [{ t: 'Dzięki', fx: { gold: 2 } }] },
    idk: { q: 'Nic nie szkodzi, wszystkiego można się nauczyć.', a: [{ t: 'Zamknij' }] } } },
  { id: 'builder', start: 'a', nodes: {
    a: { q: 'Buduję mur, ale brakuje mi pomocnika. Dasz radę?', a: [
      { t: 'Pomogę (zbierz 3 rzeczy)', next: 'ok', fx: { quest: { goal: 3, reward: 45 }, rep: 1 } }, { t: 'Zapłacisz z góry?', next: 'adv' }, { t: 'Nie dziś', next: 'no' }] },
    adv: { q: 'Dobrze, 3 złota z góry. Ale wróć!', a: [{ t: 'Biorę', next: 'ok', fx: { gold: 3, quest: { goal: 3, reward: 30 } } }, { t: 'Zrezygnuję' }] },
    ok: { q: 'Świetnie! Czekam na Ciebie.', a: [{ t: 'Zamknij' }] }, no: { q: 'Trudno, poszukam kogoś innego.', a: [{ t: 'Zamknij' }] } } },
  { id: 'guide', start: 'a', nodes: {
    a: { q: 'Znam okolicę jak własną kieszeń. Chcesz wskazówkę?', a: [
      { t: 'Gdzie są skarby?', next: 'treasure' }, { t: 'Gdzie jest cel?', next: 'goal' }, { t: 'Dziękuję, sam znajdę', next: 'proud', fx: { rep: 1 } }] },
    treasure: { q: 'Szukaj błysku w pobliżu skał i wody. Skrzynie lubią ukryte miejsca.', a: [{ t: 'Zamknij' }] },
    goal: { q: 'Cel stoi na końcu szlaku. Kompas wskaże kierunek.', a: [{ t: 'Zamknij' }] },
    proud: { q: 'Duma przede wszystkim. Szczęśliwej drogi!', a: [{ t: 'Zamknij' }] } } },
  { id: 'gambler', start: 'a', nodes: {
    a: { q: 'Zagrajmy: stawiasz 5 złota i rzucam monetą. Wygrasz, dostajesz 10.', a: [
      { t: 'Gram (5 złota)', next: 'flip', need: { gold: 5 } }, { t: 'Nie hazardzę się', next: 'no', fx: { rep: 1 } }] },
    flip: { q: 'Rzucam…', a: [{ t: 'Zobacz wynik', fx: { gamble: 5 } }] },
    no: { q: 'Rozsądnie. Rozsądni żyją dłużej.', a: [{ t: 'Zamknij' }] } } },
  { id: 'kid', start: 'a', nodes: {
    a: { q: 'Mój latawiec utknął na drzewie! Pomożesz?', a: [
      { t: 'Zdejmę go', next: 'ok', fx: { rep: 2, score: 25 } }, { t: 'Kupię nowy (3 złota)', next: 'new', need: { gold: 3 } }, { t: 'Nie mam czasu', next: 'no', fx: { rep: -1 } }] },
    ok: { q: 'Hurra! Jesteś najlepszy!', a: [{ t: 'Zamknij' }] },
    new: { q: 'Dziękuję! Nowy latawiec jest piękny.', a: [{ t: 'Zamknij', fx: { gold: -3, rep: 1 } }] },
    no: { q: 'Och... no dobrze.', a: [{ t: 'Zamknij' }] } } }
];
export const treeFor = (id) => TREES[(String(id).length * 7 + String(id).charCodeAt(0) + String(id).charCodeAt(String(id).length - 1)) % TREES.length];
export const repTitle = (r) => r >= 6 ? 'Bohater okolicy' : r >= 3 ? 'Szanowany' : r >= 0 ? 'Obcy' : r >= -3 ? 'Podejrzany' : 'Wróg publiczny';
export const priceMul = (r) => r >= 6 ? 0.8 : r >= 3 ? 0.9 : r <= -4 ? 1.3 : r <= -2 ? 1.15 : 1;

// Edytor rozmów (1.16): prosty zapis tekstowy.
//   # nazwa_węzła        – początek węzła (pierwszy jest startem)
//   Tekst wypowiedzi      – linie bez znaku specjalnego
//   > Odpowiedź -> cel [rep 1] [gold -5] [score 20] [shield 10] [quest 5 60] [need 10]
export function parseTree(src) {
  const nodes = {}; let cur = null, start = null;
  for (const raw of String(src).split(/\r?\n/)) {
    const line = raw.trim(); if (!line) continue;
    if (line.startsWith('#')) { cur = line.slice(1).trim().split(/\s+/)[0]; nodes[cur] = { q: '', a: [] }; if (!start) start = cur; continue; }
    if (!cur) continue;
    if (line.startsWith('>')) {
      let body = line.slice(1).trim(); const fx = {}; let need = null;
      body = body.replace(/\[(\w+)\s*([^\]]*)\]/g, (_, k, v) => { const n = v.trim().split(/\s+/).map(Number);
        if (k === 'quest') fx.quest = { goal: n[0] || 3, reward: n[1] || 30 }; else if (k === 'need') need = { gold: n[0] || 0 }; else if (['rep', 'gold', 'score', 'shield'].includes(k)) fx[k] = n[0] || 0; return ''; }).trim();
      const m = body.split('->'); const a = { t: m[0].trim() || '…' }; if (m[1] && m[1].trim()) a.next = m[1].trim(); if (Object.keys(fx).length) a.fx = fx; if (need) a.need = need;
      nodes[cur].a.push(a);
    } else nodes[cur].q += (nodes[cur].q ? ' ' : '') + line;
  }
  for (const n of Object.values(nodes)) if (!n.a.length) n.a.push({ t: 'Zamknij' });
  if (!start) return null;
  return { id: 'custom', start, nodes };
}
export function validateTree(tree) {
  const err = []; if (!tree) return ['Brak węzłów: zacznij od „# start”.'];
  for (const [id, n] of Object.entries(tree.nodes)) { if (!n.q) err.push(`Węzeł „${id}” nie ma tekstu.`); for (const a of n.a) if (a.next && !tree.nodes[a.next]) err.push(`„${id}”: odpowiedź „${a.t}” prowadzi do nieistniejącego węzła „${a.next}”.`); }
  return err;
}
