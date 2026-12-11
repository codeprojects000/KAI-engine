// Mózg Kai (1.09): rozumie pytania po polsku (bez internetu), zna stan projektu i proponuje działania.
// kaiAnswer(pytanie, projekt) → { text, actions: [{ label, fix }], mood }. Czysta funkcja, bez DOM.
import { OBJECT_TYPES } from './config.js';
import { reviewProject } from './review.js';

const norm = (s) => String(s || '').toLowerCase().replace(/ą/g, 'a').replace(/ć/g, 'c').replace(/ę/g, 'e').replace(/ł/g, 'l').replace(/ń/g, 'n').replace(/ó/g, 'o').replace(/ś/g, 's').replace(/[źż]/g, 'z').replace(/[^a-z0-9 ]/g, ' ');
const has = (q, ...stems) => stems.some(s => q.includes(s));
const pick = (arr, seed) => arr[Math.abs(seed) % arr.length];

const MUSIC = { phonk: 'phonk', synthwave: 'synthwave', lofi: 'lofi', 'lo fi': 'lofi', techno: 'techno', epick: 'epic', horror: 'horror', chiptune: 'chiptune', '8 bit': 'chiptune', spokojn: 'calm', wesol: 'happy', napiec: 'tense', przygod: 'adventure' };
const LOOKS = { filmow: 'cinematic', noir: 'noir', czarno: 'noir', retro: 'retro', vhs: 'retro', sennej: 'dream', senny: 'dream', soczyst: 'vivid', kolorow: 'vivid', zimn: 'cold', naturaln: 'natural' };
const TIMES = { noc: 0.95, noca: 0.95, nocny: 0.95, nocna: 0.95, dzien: 0.5, poludni: 0.5, poranek: 0.3, rano: 0.3, zachod: 0.72, wieczor: 0.72 };

// Szukanie obiektu po nazwie (etykiety po polsku, fleksja przez rdzeń słowa).
function findType(q) {
  const STOP = new Set(['dodaj', 'postaw', 'wstaw', 'dorzuc', 'wiecej', 'chce', 'jeszcze', 'jakies', 'troche', 'zasadz', 'mi', 'na', 'do', 'dla', 'moze', 'prosze', 'gry', 'gre', 'scene', 'mape', 'swiat', 'okolo']);
  const words = q.split(' ').filter(w => w.length > 2 && !STOP.has(w));
  let best = null, bestScore = 0;
  for (const [id, t] of Object.entries(OBJECT_TYPES)) {
    if (['group', 'route', 'plane', 'sphere', 'cylinder', 'cone'].includes(id)) continue;
    const lab = norm(t.label);
    let sc = 0;
    for (const w of words) {
      let hit = 0;
      for (let cut = 0; cut <= 3; cut++) { const stem = w.slice(0, Math.max(3, w.length - cut)); if (stem.length >= 3 && lab.split(' ').some(lw => lw.startsWith(stem))) { hit = stem.length; break; } }
      sc += hit;
      if (norm(id) === w) sc += 6;
    }
    if (sc > bestScore) { bestScore = sc; best = id; }
  }
  return bestScore >= 3 ? best : null;
}
const numberIn = (q, def) => { const m = q.match(/(\d{1,3})/); return m ? Math.max(1, Math.min(60, +m[1])) : def; };

export function summarize(p) {
  const objs = p.objects || [];
  const cnt = (types) => objs.filter(o => types.includes(o.type)).length;
  const st = p.settings || {};
  return {
    total: objs.length,
    coins: cnt(['coin', 'gem', 'star', 'heart', 'key']),
    enemies: cnt(['guard', 'zombie', 'robot', 'skeleton', 'vampire', 'soldier']),
    houses: cnt(['house', 'hut', 'shop', 'farm', 'school', 'apartment', 'cafe']),
    trees: cnt(['tree', 'oak', 'birch', 'pine', 'palm', 'willow', 'cypress']),
    vehicles: cnt(['car', 'sportcar', 'truck', 'police', 'bus', 'bike', 'suv', 'pickup', 'racecar', 'jeep']),
    music: st.music?.style || 'none', look: st.look?.style || 'natural', menu: st.menu?.style || 'none',
    lives: st.lives ?? 0, timer: objs.flatMap(o => o.components || []).find(c => c.type === 'timer')?.props.limit || 0,
    par: st.par || 0, weather: st.weather?.type || 'none', time: st.sky?.time ?? 0.5
  };
}

export function rate(p) {
  const rv = reviewProject(p);
  const warn = rv.filter(r => r.level === 'warn').length, tips = rv.filter(r => r.level === 'tip').length;
  const stars = Math.max(1, Math.min(5, 5 - warn * 1.2 - tips * 0.35));
  return { stars: Math.round(stars * 2) / 2, rv };
}
const starText = (s) => '★'.repeat(Math.floor(s)) + (s % 1 ? '½' : '') + '☆'.repeat(5 - Math.ceil(s));

const JOKES = ['Dlaczego programista nie lubi natury? Za dużo bugów.', 'Moja ulubiona gra to ta, w której wszystko działa za pierwszym razem. Jeszcze nie grałem.', 'Powiedziałem monecie dowcip, ale się nie śmiała. Była płaska.', 'Gra bez bugów? To tak jak kot, który słucha poleceń.'];

export function kaiAnswer(question, project, seed = 0) {
  const q = norm(question).trim();
  const S = summarize(project);
  const A = (label, fix) => ({ label, fix });
  const R = (text, actions = [], mood = 'ok') => ({ text, actions, mood });
  if (!q) return R('Napisz, o co chodzi. Mogę poradzić, naprawić albo zbudować kawałek gry.');

  // Długie polecenia: „zrób wioskę nad rzeką z młynem i mostem” → kilka obiektów naraz.
  {
    const NOUNS = [['mlyn', 'windmill', 1, 'młyn'], ['most', 'bridgearch', 1, 'most'], ['rzek', 'pond', 3, 'rzekę (stawy)'], ['jezior', 'pond', 3, 'jezioro'], ['staw', 'pond', 2, 'staw'], ['fontann', 'fountain2', 1, 'fontannę'], ['kosciol', 'church', 1, 'kościół'], ['kawiarn', 'cafe', 2, 'kawiarnie'], ['sklep', 'shop', 3, 'sklepy'], ['farm', 'farm', 2, 'farmy'], ['stodol', 'farm', 1, 'stodołę'], ['szklarn', 'greenhouse', 1, 'szklarnię'], ['latarni', 'lamp', 8, 'latarnie'], ['lawk', 'bench', 6, 'ławki'], ['kwiat', 'flower', 12, 'kwiaty'], ['drzew', 'tree', 12, 'drzewa'], ['las', 'pine', 14, 'las'], ['domk', 'house', 6, 'domki'], ['dom', 'house', 6, 'domy'], ['magazyn', 'warehouse', 3, 'magazyny'], ['port', 'container', 6, 'kontenery'], ['wiosk', 'house', 7, 'domy wioski'], ['park', 'oak', 10, 'park'], ['ognisk', 'campfire2', 1, 'ognisko'], ['namiot', 'tent', 2, 'namioty'], ['zwierz', 'cow', 4, 'zwierzęta'], ['krow', 'cow', 4, 'krowy'], ['dyni', 'pumpkinpatch', 3, 'dynie'], ['balwan', 'snowman2', 2, 'bałwany'], ['pustyn', 'cactus', 10, 'pustynię'], ['droga', 'road', 2, 'drogi']];
    const found = []; for (const [stem, type, n, label] of NOUNS) if (q.includes(stem) && !found.some(f => f.type === type) && OBJECT_TYPES[type]) found.push({ type, n, label });
    if (has(q, 'zrob', 'zbuduj', 'stworz', 'wygeneruj', 'ulóz', 'uloz', 'wymysl', 'zaprojektuj') && found.length >= 2) {
      const list = found.map(f => `${f.n}× ${f.label}`).join(', ');
      return R(`Plan: ${list}. Rozłożę to wokół miejsca startu, a po wszystkim pokażę, ile obiektów doszło. Możesz cofnąć jednym kliknięciem.`, [A('Zrób to', 'multi:' + found.map(f => `${f.type}=${f.n}`).join(',')), A('Dosyp detali', 'detail')]);
    }
  }
  if (has(q, 'zbalansuj', 'balans', 'wyważ', 'za trudna', 'za latwa', 'dostroj gre')) return R('Puszczam bota na kilku wariantach i dobieram limit czasu oraz tempo rywali. Zaraz pokażę liczby przed i po.', [{ label: 'Zbalansuj grę', fix: 'balance' }]);
  if (has(q, 'blad', 'błąd', 'nie dziala', 'wywala', 'error')) return R('Wklej treść błędu albo uruchom autotest: sprawdzę, czy gra da się przejść, i wytłumaczę po ludzku, co poszło nie tak.', [{ label: 'Autotest', fix: 'selftest' }]);
  if (has(q, 'przetestuj', 'przetestuje', 'sprawdz czy da sie przejsc', 'czy da sie przejsc', 'test gry', 'przejdz gre')) return R('Puszczam bota testowego na twoją grę. Za chwilę dam wynik: czy da się przejść i gdzie jest najtrudniej.', [A('Uruchom test', 'selftest')]);
  // Zmiana ustawień jednym zdaniem: muzyka, styl obrazu, pora dnia, pogoda.
  if (has(q, 'muzyk', 'piosenk', 'utwor', 'dzwiek')) {
    for (const [k, v] of Object.entries(MUSIC)) if (q.includes(k)) return R(`Przestawiam muzykę na styl „${v}”. Jeśli nie brzmi, wróć i kliknij inny.`, [A('Ustaw muzykę: ' + v, 'music:' + v)]);
    return R(`Teraz gra: ${S.music === 'none' ? 'cisza' : S.music}. Do wyboru: phonk, synthwave, lo-fi, techno, epicka, horror, chiptune, spokojna, wesoła, napięcie, przygoda. Napisz np. „daj muzykę phonk”.`, [A('Phonk', 'music:phonk'), A('Lo-fi', 'music:lofi'), A('Epicka', 'music:epic')]);
  }
  if (has(q, 'styl obraz', 'grafik', 'kolor', 'filtr', 'wyglad') && !has(q, 'drzew', 'dom')) {
    for (const [k, v] of Object.entries(LOOKS)) if (q.includes(k)) return R(`Styl obrazu „${v}”, już ustawiam.`, [A('Zastosuj styl: ' + v, 'look:' + v)]);
    return R('Mam 7 stylów obrazu: naturalny, soczysty, filmowy, senny, noir, retro VHS i zimny. Który wypróbować?', [A('Filmowy', 'look:cinematic'), A('Soczysty', 'look:vivid'), A('Noir', 'look:noir')]);
  }
  if (has(q, 'noc', 'dzien', 'poludni', 'poranek', 'rano', 'zachod', 'wieczor', 'ciemn', 'jasn')) {
    for (const [k, v] of Object.entries(TIMES)) if (q.split(' ').includes(k)) return R(`Pora dnia zmieniona. Latarnie i gwiazdy zadziałają w nocy.`, [A('Ustaw porę dnia', 'time:' + v)]);
    if (has(q, 'ciemn')) return R('Za ciemno? Przestawię na południe, a noc zawsze można przywrócić.', [A('Zrób dzień', 'time:0.5')]);
    if (has(q, 'jasn')) return R('Chcesz klimat? Noc z gwiazdami i poświatą latarni wygląda świetnie.', [A('Zrób noc', 'time:0.95')]);
  }
  if (has(q, 'deszcz', 'snieg', 'burz', 'mgl', 'pogod')) {
    const w = has(q, 'burz') ? 'storm' : has(q, 'deszcz') ? 'rain' : has(q, 'snieg') ? 'snow' : has(q, 'mgl') ? 'fog' : null;
    if (w) return R('Pogoda zmieniona: ' + ({ storm: 'burza', rain: 'deszcz', snow: 'śnieg', fog: 'mgła' }[w]) + '. Słychać ją też w grze.', [A('Ustaw pogodę', 'weather:' + w)]);
    return R(`Pogoda: ${S.weather === 'none' ? 'bez opadów' : S.weather}. Mogę dać deszcz, śnieg, burzę albo mgłę.`, [A('Deszcz', 'weather:rain'), A('Śnieg', 'weather:snow'), A('Burza', 'weather:storm')]);
  }

  // Dodawanie / usuwanie obiektów.
  if (has(q, 'dodaj', 'postaw', 'wstaw', 'chce wiecej', 'wiecej', 'dorzuc', 'zasadz')) {
    const t = findType(q);
    if (t) { const n = numberIn(q, t === 'tree' || t === 'oak' ? 10 : 4); return R(`Stawiam: ${OBJECT_TYPES[t].label} × ${n}. Rozrzucę je wokół startu, a Ty przesuniesz, jak będzie trzeba.`, [A(`Dodaj ${OBJECT_TYPES[t].label} ×${n}`, `add:${t}:${n}`)]); }
    return R('Co dodać? Napisz np. „dodaj 10 drzew”, „dodaj domy”, „więcej latarni” albo użyj pędzla Maluj świat.', [A('Dosyp detali', 'detail'), A('Dodaj latarnie', 'lamps')]);
  }
  if (has(q, 'usun', 'skasuj', 'wywal') && has(q, 'wszystk', 'wrog')) return R('Usuwanie wielu rzeczy naraz wolę zostawić Tobie. Zaznacz obiekty myszą i skasuj, albo użyj gumki w trybie Maluj świat.', [A('Włącz malowanie', 'paint')]);

  // Trudność i długość.
  if (has(q, 'za trudn', 'zbyt trudn', 'trudna', 'nie da sie', 'nie mog przejsc', 'za ciezk', 'umieram', 'gine')) return R(`Rozumiem. Zrobię łatwiej: wolniejsi wrogowie, więcej czasu${S.lives ? ' i dodatkowe życie' : ''}. ${S.enemies ? `Masz ${S.enemies} wrogów, wiec daję im luz.` : ''}`, [A('Ułatw grę', 'easier')], 'help');
  if (has(q, 'za latw', 'nudn', 'zbyt latw', 'banaln')) return R('Dokręcam śrubę: szybsi wrogowie i mniej czasu. Jak będzie za ostro, powiedz „za trudne”.', [A('Utrudnij grę', 'harder')]);
  if (has(q, 'za krotk', 'krotka')) return R('Dodam więcej do zrobienia: skrzynie, gwiazdy i fale wrogów. Albo przebuduj grę w Kreatorze z dłuższą długością.', [A('Dodaj skrzynie i gwiazdy', 'more')]);
  if (has(q, 'pust', 'nuda', 'brzydk', 'ubog')) return R(`Masz ${S.total} obiektów i ${S.trees} drzew. Dosypię detali i różnych ozdób, a Ty ewentualnie domalujesz resztę pędzlem.`, [A('Dosyp detali', 'detail'), A('Włącz malowanie', 'paint')]);

  // Pomoc wg tematów.
  if (has(q, 'sterowa', 'klawisz', 'jak gra', 'jak steruj', 'przyciski', 'sterowanie')) return R('Sterowanie: WASD lub strzałki to ruch, Spacja skok (w aucie hamulec ręczny), Shift to nitro, F to atak, B to sklep, E wsiada do auta, Esc pauza. D i strzałka w prawo skręcają w prawo.');
  if (has(q, 'auto', 'samochod', 'jazd', 'skret', 'pojazd', 'nitro', 'wyscig')) return R(`Jazda: W gaz, S hamulec i wsteczny, A/D skręt, Spacja hamulec ręczny (drift), Shift nitro. W ustawieniach gry wybierzesz jazdę zręcznościową lub realistyczną, a nawet odwrócony skręt.${S.vehicles ? '' : ' Zauważ, że nie ma tu żadnego auta.'}`, S.vehicles ? [] : [A('Dodaj auto', 'add:sportcar:1')]);
  if (has(q, 'walk', 'atak', 'bic', 'wrog', 'pokonac', 'miecz')) return R(`Walka: stań przed wrogiem i naciśnij F. Wrogowie mają 2 punkty życia, bossowie więcej. Można też skakać im na głowy. ${S.enemies ? `Masz ${S.enemies} wrogów.` : 'Jeszcze nie ma wrogów w tej grze.'}`);
  if (has(q, 'sklep', 'kupi', 'ulepsz')) return R('Sklep otwiera klawisz B, o ile jest włączony. Włącz go w Kreatorze: Zasady i misje → Sklep. Za punkty kupisz bieg, skok, życie, tarczę i nitro.', [A('Otwórz Kreator', 'wizard')]);
  if (has(q, 'misj', 'zadani', 'cel')) return R('Misje to lista celów na ekranie z nagrodami: zbierz, pokonaj, przetrwaj, zdobądź punkty. Włącz je w Kreatorze: Zasady i misje → Lista misji.', [A('Otwórz Kreator', 'wizard')]);
  if (has(q, 'maluj', 'pedzel', 'rysow')) return R('Kliknij „Maluj świat” na dolnym pasku, wybierz pędzel (drzewa, domy, drogi) i przeciągaj po scenie. Gumka usuwa. Rozmiar i gęstość są na suwakach.', [A('Włącz malowanie', 'paint')]);
  if (has(q, 'postac', 'fryzur', 'wlos', 'bohater')) return R('Kliknij postać na scenie: po prawej pojawi się karta z edytorem. Zmienisz fryzurę, kolory włosów, skóry i spodni oraz nakrycie głowy.');
  if (has(q, 'eksport', 'udostepn', 'wyslac', 'znajom', 'pochwal', 'plik')) return R('Eksport robi jeden plik HTML z Twoją grą, menu i ekranem ładowania. Działa po dwukliknięciu, bez edytora i bez instalacji.', [A('Eksportuj grę', 'export')]);
  if (has(q, 'zapis', 'zachowa')) return R('Projekt zapisuje się sam, a ręcznie klawiszem Ctrl+S albo w menu Plik. Własne zestawy z Kreatora zapiszesz przyciskiem „Zapisz zestaw”.');
  if (has(q, 'menu', 'ekran startowy', 'ladowan')) return R(`Menu startowe: ${S.menu === 'none' ? 'brak' : S.menu}. Dostępne: klasyczne, neonowe, retro, filmowe, komiksowe, minimalne. Ekran ładowania też można wybrać w Kreatorze, w sekcji Ekrany i menu.`, [A('Dodaj menu', 'menu'), A('Otwórz Kreator', 'wizard')]);
  if (has(q, 'pomocnik', 'kai')) return R('To ja! W grze komentuję, podpowiadam i żartuję (ton wybierasz w Kreatorze). W edytorze radzę, co dalej, i odpowiadam na pytania.', [A('Włącz pomocnika w grze', 'helper')]);

  // Stan gry, ocena, rady.
  if (has(q, 'ocen', 'sprawdz', 'co poprawic', 'co zmienic', 'jak wyglada', 'czy dobra', 'rada', 'porad', 'recenz')) {
    const { stars, rv } = rate(project);
    const list = rv.slice(0, 4).map(r => '• ' + r.text).join('\n');
    return R(`Ocena gry: ${starText(stars)} (${stars}/5).${rv.length ? '\nNajważniejsze:\n' + list : '\nNie mam żadnych uwag.'}`, rv.filter(r => r.fix).slice(0, 3).map(r => A(r.fix.label, r.fix.id)), stars >= 4 ? 'happy' : 'help');
  }
  if (has(q, 'co mam', 'ile', 'statyst', 'podsumuj', 'opisz', 'stan')) return R(`Masz ${S.total} obiektów: ${S.houses} budynków, ${S.trees} drzew, ${S.vehicles} pojazdów, ${S.enemies} wrogów i ${S.coins} rzeczy do zebrania. Muzyka: ${S.music === 'none' ? 'brak' : S.music}, styl obrazu: ${S.look}${S.timer ? `, limit czasu ${S.timer} s` : ''}.`);
  if (has(q, 'wydajn', 'lag', 'wolno', 'zacina', 'slabo dziala')) return R(`Masz ${S.total} obiektów. ${S.total > 220 ? 'To dużo dla słabego komputera: zmniejsz jakość grafiki w ustawieniach albo usuń część detali.' : 'Powinno działać płynnie.'} Test wydajności jest w panelu zaawansowanym.`);
  if (has(q, 'zart', 'dowcip', 'smiesz')) return R(pick(JOKES, seed), [], 'happy');
  if (has(q, 'dzieki', 'dziekuje', 'super', 'swietnie')) return R(pick(['Do usług! Gram w to z Tobą od początku.', 'Proszę bardzo. Zbuduj coś epickiego.', 'Cała przyjemność po mojej stronie. A co dalej?'], seed), [], 'happy');
  if (has(q, 'czesc', 'hej', 'witaj', 'siema', 'hello', 'dzien dobry')) return R(pick(['Cześć! Gotowy na budowanie? Zapytaj o cokolwiek.', 'Hej! Mogę dodać obiekty, zmienić muzykę, ocenić grę albo naprawić problemy.'], seed), [A('Oceń moją grę', 'advisor'), A('Otwórz Kreator', 'wizard')], 'happy');
  if (has(q, 'co umiesz', 'pomoc', 'pomocy', 'co potrafisz', 'help', 'jak dzial')) return R('Umiem: dodawać obiekty („dodaj 10 drzew”), zmieniać muzykę, styl obrazu, porę dnia i pogodę, ułatwiać lub utrudniać grę, oceniać projekt, tłumaczyć sterowanie i wyjaśniać funkcje (malowanie, sklep, misje, eksport). Pytaj po ludzku.', [A('Oceń moją grę', 'advisor')]);

  // Rozpoznanie samej nazwy obiektu: „drzewa”, „latarnia”.
  const t = findType(q);
  if (t) return R(`${OBJECT_TYPES[t].label}: mogę dodać kilka na scenę. Chcesz?`, [A(`Dodaj ×3`, `add:${t}:3`), A('Dodaj ×10', `add:${t}:10`)]);

  // Odpowiedź awaryjna z uwzględnieniem stanu.
  const { rv } = rate(project);
  return R(`Nie jestem pewien, o co chodzi, ale mogę pomóc na kilka sposobów. ${rv.length ? 'Zauważyłem np.: ' + rv[0].text : 'Gra wygląda dobrze.'} Spróbuj: „dodaj 10 drzew”, „daj muzykę phonk”, „zrób noc z deszczem”, „oceń moją grę” albo „jest za trudno”.`, rv.filter(r => r.fix).slice(0, 2).map(r => A(r.fix.label, r.fix.id)), 'help');
}

export const KAI_CHIPS = ['Przetestuj grę', 'Zrób wioskę z młynem, mostem i rzeką', 'Oceń moją grę', 'Dodaj 10 drzew', 'Zrób noc z deszczem', 'Jest za trudno', 'Daj muzykę phonk', 'Jak sterować autem?', 'Opowiedz żart'];

// ---------- 1.10: pamięć, komentarze i podpowiedzi ----------
// Pamięć Kai to zwykły obiekt { fixes: {id: ile razy}, asks: n, last: [..], made: n } – zapisywany w przeglądarce.
export const emptyMemory = () => ({ fixes: {}, asks: 0, last: [], made: 0, seen: 0 });
export function remember(mem, fixId) {
  const m = { ...emptyMemory(), ...mem, fixes: { ...(mem?.fixes || {}) }, last: [...(mem?.last || [])] };
  const key = String(fixId).split(':').slice(0, 2).join(':');
  m.fixes[key] = (m.fixes[key] || 0) + 1;
  m.last = [key, ...m.last.filter(x => x !== key)].slice(0, 6);
  return m;
}
const FIX_NAMES = { 'music': 'muzykę', 'look': 'styl obrazu', 'time': 'porę dnia', 'weather': 'pogodę', 'add': 'dokładanie obiektów', 'detail': 'detale świata', 'harder': 'trudność', 'easier': 'łatwiejszą grę', 'menu': 'menu', 'helper': 'pomocnika', 'lamps': 'oświetlenie' };
// Powitanie z propozycją kolejnego kroku na podstawie tego, co użytkownik już robił.
export function kaiGreeting(mem, project) {
  const m = { ...emptyMemory(), ...(mem || {}) };
  const issues = reviewProject(project).filter(i => i.fix);
  const first = m.last[0];
  const lines = [];
  if (!m.seen) lines.push('Cześć! Jestem Kai. Opowiedz, co chcesz zmienić w grze, a zrobię to albo podpowiem jak.');
  else lines.push(`Cześć znowu! To nasze ${m.seen + 1}. spotkanie.`);
  if (first) { const nm = FIX_NAMES[first.split(':')[0]]; if (nm) lines.push(`Ostatnio zmienialiśmy ${nm}. Chcesz ciągnąć dalej?`); }
  const actions = [];
  if (issues.length) { lines.push(`Widzę ${issues.length} rzeczy do poprawy, na przykład: ${issues[0].text}`); actions.push({ label: issues[0].fix.label, fix: issues[0].fix.id }); }
  else if (project.objects?.length) lines.push('Gra wygląda dobrze. Mogę ją ocenić albo dodać coś na deser.');
  return { text: lines.join(' '), actions };
}
// Krótki komentarz do zaznaczonego obiektu.
const BY_GROUP = {
  'Pojazdy': 'Auto da się prowadzić: strzałki lub WASD, Shift to nitro, Spacja hamulec ręczny. Teraz nie przenika przez inne obiekty.',
  'Postacie': 'Postać możesz przebrać w karcie wyglądu: włosy, skóra, ubranie i czapka.',
  'Zwierzęta': 'Krowy, owce i kury uciekają przed graczem, a psy i koty podchodzą z ciekawości.',
  'Natura': 'Dobrze wyglądają grupy po kilka sztuk. Pędzlem „Maluj świat” zrobisz las w kilka sekund.',
  'Miasto': 'Ustaw to przy drodze. Latarnie i ławki najlepiej co kilka metrów.',
  'Rekwizyty': 'Lekkie rzeczy (pachołki, beczki, kosze) wywracają się po uderzeniu autem.'
};
const BY_TYPE = {
  coin: 'Monety najlepiej układać w łuk albo ścieżkę, wtedy gracz wie, gdzie iść.',
  goal: 'Meta powinna być widoczna z daleka. Dobrze dodać obok flagi albo latarnie.',
  zombie: 'Zombie są wolne, ale w grupie groźne. Zostaw graczowi miejsce na ucieczkę.',
  boss: 'Boss ma fazy: przy 66% i 33% życia wpada w szał i rzuca falę uderzeniową. Trzeba skakać.',
  spawn: 'To miejsce startu. Nie stawiaj tu wrogów, bo gracz nie zdąży się rozejrzeć.',
  road: 'Typ drogi (polna, bruk, autostrada) ustawisz w Kreatorze w dodatkach.',
  cow: 'Krowa ucieka przed graczem, ale zostaje w pobliżu swojego miejsca.',
  dog: 'Pies podchodzi do gracza. Ustaw tryb „podążaj”, by chodził za nim.',
  tree: 'Drzewa są twarde: auto się od nich odbije, a postać nie przejdzie.'
};
export function kaiCommentOnSelection(objs) {
  if (!objs || !objs.length) return null;
  if (objs.length > 1) return `Zaznaczono ${objs.length} obiektów. Możesz je przesuwać razem, duplikować (Ctrl+D) albo usunąć.`;
  const o = objs[0], t = OBJECT_TYPES[o.type] || {};
  return BY_TYPE[o.type] || BY_GROUP[t.group] || null;
}
const IDLE = [
  'Wskazówka: klawisz F w grze to atak, B otwiera sklep, Shift to nitro.',
  'Spróbuj zmienić porę roku w Centrum: wiosna, jesień albo zima.',
  'Pomysł: dodaj deszcz, a drogi zrobią się mokre i błyszczące.',
  'Zajrzyj do doradcy. Znajduje rzeczy, o których łatwo zapomnieć.',
  'Boss ma teraz trzy fazy. Warto go dodać na końcu gry.',
  'Minimapa w rogu pokazuje cele (żółte), wrogów (czerwone) i auta (niebieskie).',
  'Możesz mnie zapytać głosem tekstu: „dodaj 10 drzew”, „zrób noc z deszczem”.'
];
export const kaiIdleTip = (n) => IDLE[Math.abs(n) % IDLE.length];

// ---------- 1.13: Kai tłumaczy błędy po ludzku ----------
// Zwraca { text, fix } – fix to id akcji dla applyFix (jedno kliknięcie), albo null.
const ERR_RULES = [
  [/webgl|context lost|getcontext/i, 'Twoja przeglądarka nie dała rady uruchomić grafiki 3D. Spróbuj odświeżyć stronę albo zmniejszyć jakość grafiki.', 'detail'],
  [/cannot read propert(y|ies) of (undefined|null)|undefined is not|null is not/i, 'Któryś obiekt w grze odwołuje się do czegoś, czego nie ma (np. usunięty cel albo brakujący element). Uruchom autotest, a Kai znajdzie, co jest zepsute.', 'selftest'],
  [/quota|storage|localstorage/i, 'Skończyło się miejsce na zapisy w przeglądarce. Usuń stare zapisy gry (F6) albo wyeksportuj grę do pliku.', 'export'],
  [/failed to fetch|networkerror|load failed|cdn|import/i, 'Nie udało się pobrać biblioteki z internetu (three.js). Sprawdź połączenie i odśwież stronę – po pierwszym razem przeglądarka zapamięta pliki.', null],
  [/audio|audiocontext|autoplay/i, 'Przeglądarka blokuje dźwięk, dopóki nie klikniesz w grę. Kliknij raz w okno, a muzyka ruszy.', null],
  [/json|unexpected token|parse/i, 'Plik projektu jest uszkodzony albo to nie jest plik KAI. Cofnij ostatnią zmianę albo wczytaj wcześniejszy zapis.', 'undo'],
  [/maximum call stack|too much recursion/i, 'Coś w grze wpadło w pętlę bez końca (np. obiekt zależny sam od siebie). Cofnij ostatnią zmianę.', 'undo'],
  [/out of memory|array buffer allocation|allocation failed/i, 'Gra jest za ciężka dla tej przeglądarki. Zmniejsz liczbę obiektów lub rozmiar terenu – Kai może to zrobić jednym kliknięciem.', 'detail'],
  [/shader|glsl|program/i, 'Karta graficzna nie obsłużyła jednego z efektów. Wyłącz efekty filmowe (suwaki Bloom/Ziarno/Głębia) albo obniż jakość.', 'detail'],
];
export function explainError(msg) {
  const m = String(msg || '');
  for (const [re, text, fix] of ERR_RULES) if (re.test(m)) return { text, fix, known: true };
  return { text: 'Coś poszło nie tak, ale nie rozpoznaję tego błędu. Uruchom autotest – sprawdzę, czy gra nadal da się przejść.', fix: 'selftest', known: false };
}
