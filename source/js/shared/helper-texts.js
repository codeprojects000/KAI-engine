// Teksty pomocnika: w grze (krótkie komentarze zależne od tonu) i w kreatorze (komentarze do każdego wyboru).
// Moduł czysty (same dane i dwie funkcje), dlatego da się go testować w Node.

export const HELPER_TONES = [
  { id: 'funny', label: 'Z humorem', hint: 'Żarty i docinki' },
  { id: 'friendly', label: 'Przyjazny', hint: 'Ciepłe słowa i wsparcie' },
  { id: 'serious', label: 'Rzeczowy', hint: 'Krótko i konkretnie' }
];

// Linie w grze. {goal} to krótki opis celu, {n} liczba (np. pozostałych przedmiotów).
export const GAME_LINES = {
  funny: {
    start: ['Cześć, tu {name}. {goal} Ja tylko doradzam, to Ty biegasz.', '{goal} Powodzenia! Ja potrzymam kciuki, bo nie mam rąk.', 'Dobra, jedziemy. {goal}', 'Zaczynamy! {goal} Obiecuję nie ironizować. Długo.'],
    idle: ['Stoisz i stoisz… Gra sama się nie przejdzie, niestety.', 'Jeśli tak podziwiasz widoki, polecam zrobić zdjęcie.', 'Halo? Czy to ten moment, w którym zasnąłeś na klawiaturze?', 'Wskazówka: ruszanie się pomaga. Serio.'],
    hurt: ['Auć. To musiało boleć. Mnie też, empatycznie.', 'Spokojnie, każdy mistrz zaczynał od leżenia na ziemi.', 'Hm. To nie była planowana taktyka, prawda?', 'Podobno upadek to część nauki. Zaliczyłeś lekcję.'],
    manyDeaths: ['Zauważyłem, że ta część Cię lubi. Spróbuj inaczej: wolniej i z głową.', 'Trzeci raz? Może krótki oddech, a potem plan.', 'Cierpliwość to też umiejętność. Poćwicz ją na tej sekcji.'],
    half: ['Połowa za Tobą! Tak trzymać.', 'Już pół drogi. Reszta to formalność (jak mówią optymiści).'],
    last: ['Został ostatni! Nie zepsuj tego.', 'Jeszcze jeden i będziesz mógł się chwalić.'],
    power: ['Ooo, bonus! Wykorzystaj go, zanim się skończy.', 'Moc! Teraz możesz być lekko nieznośny.'],
    time: ['Czas ucieka! Mniej gadania, więcej biegania.', 'Zegar tyka głośniej, niż myślisz.'],
    jump: ['Pierwszy skok zaliczony. Grawitacja wygrywa, ale tylko na chwilę.'],
    win: ['Brawo! Zapisuję w notatkach: „był genialny”.', 'Wygrana! Ja oczywiście też miałem w tym swój udział (dopingowałem).'],
    lose: ['Cóż, było blisko. Mniej więcej.', 'Spróbuj jeszcze raz. Ja nie będę oceniał. Za bardzo.']
  },
  friendly: {
    start: ['Cześć! Jestem {name}. {goal} Dasz radę!', '{goal} Będę obok, jeśli będziesz potrzebować podpowiedzi.', 'Miłej zabawy! {goal}'],
    idle: ['Wszystko w porządku? Rozejrzyj się, cel czeka gdzieś niedaleko.', 'Nie spiesz się, ale warto ruszyć dalej. Wierzę w Ciebie.'],
    hurt: ['Nic się nie stało, próbuj dalej!', 'Każda próba uczy czegoś nowego.', 'Spokojnie, masz to w zasięgu.'],
    manyDeaths: ['To trudny fragment. Zwolnij i obserwuj, a na pewno się uda.', 'Nie poddawaj się, ćwiczysz i robisz postępy.'],
    half: ['Już połowa! Świetnie Ci idzie.', 'Super tempo, jesteś w połowie drogi.'],
    last: ['Został ostatni, dasz radę!', 'Prawie koniec. Jeszcze jeden krok.'],
    power: ['Dobry wybór! Skorzystaj z bonusu.', 'Brawo, bonus Twój!'],
    time: ['Zostało mało czasu, ale spokojnie, zdążysz!', 'Trochę szybciej, dasz radę.'],
    jump: ['Pierwszy skok, ślicznie!'],
    win: ['Gratulacje! Świetna robota!', 'Udało się! Jestem z Ciebie dumny.'],
    lose: ['Nie szkodzi, spróbuj jeszcze raz. Następnym razem pójdzie lepiej.', 'Prawie! Spróbujmy ponownie.']
  },
  serious: {
    start: ['{goal}', 'Cel: {goal}', '{goal} Sterowanie w prawym dolnym rogu.'],
    idle: ['Brak ruchu od dłuższego czasu. Cel czeka dalej.', 'Podpowiedź: rozejrzyj się kamerą.'],
    hurt: ['Utrata życia. Zachowaj ostrożność.', 'Trafienie. Zmień trasę.'],
    manyDeaths: ['Wiele prób w tym miejscu. Zmień podejście.', 'Spróbuj wolniejszego tempa w tym fragmencie.'],
    half: ['Połowa celów zebrana.', 'Postęp: 50%.'],
    last: ['Pozostał ostatni cel.', 'Jeden element do końca.'],
    power: ['Bonus aktywny.', 'Wzmocnienie aktywne czasowo.'],
    time: ['Mało czasu.', 'Czas się kończy.'],
    jump: ['Skok wykonany.'],
    win: ['Poziom ukończony.', 'Cel osiągnięty.'],
    lose: ['Porażka. Spróbuj ponownie.', 'Koniec próby.']
  }
};

// Wybiera linię; rand to funkcja 0..1 (żeby testy były deterministyczne).
export function helperLine(tone, kind, vars = {}, rand = Math.random) {
  const set = GAME_LINES[tone] || GAME_LINES.friendly;
  const arr = set[kind] || GAME_LINES.friendly[kind] || [];
  if (!arr.length) return '';
  const s = arr[Math.floor(rand() * arr.length) % arr.length];
  return s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
}

// Domyślne wskazówki na ekranie ładowania.
export const LOADING_TIPS = [
  'Spacja to skok. Przytrzymaj kierunek, żeby skoczyć dalej.',
  'Zbierz wszystko po drodze: bonusy potrafią uratować skórę.',
  'Mgła i pora dnia zmieniają klimat gry. Sprawdź w kreatorze.',
  'Po kilku porażkach gra staje się łagodniejsza. To normalne.',
  'Szukaj strzałki kompasu: wskazuje najbliższy cel.',
  'Esc zatrzymuje grę i pokazuje menu.',
  'Nie bój się spadać. Tu nikt nie liczy.',
  'Tarcza chroni przed jednym trafieniem.'
];

export const CONTROL_LINES = [
  ['WASD / strzałki', 'ruch'],
  ['Spacja', 'skok'],
  ['Mysz', 'kamera'],
  ['F', 'atak (trzy ciosy z rzędu = combo)'],
  ['J', 'dziennik: sterowanie i osiągnięcia'],
  ['Shift / Spacja', 'w aucie: nitro / hamulec ręczny'],
  ['B', 'sklep (jeśli jest w grze)'],
  ['E', 'wsiądź lub wysiądź z pojazdu'],
  ['Esc', 'pauza']
];

// ---------- Kreator: komentarze pomocnika do wyborów ----------
// WIZ_COMMENTS[pytanie][opcja] = linia. Brak opcji: komentarz ogólny dla pytania (WIZ_QUESTION), potem losowy żart.
export const WIZ_COMMENTS = {
  kind: {
    collect: 'Zbieranie skarbów: klasyka. Prosto, miło i nikt nie krzyczy.', hunt: 'Polowanie! Strzałka pokaże drogę, a Ty tylko biegniesz.', parkour: 'Parkour: skoki, skoki i jeszcze raz skoki. Przygotuj nerwy.',
    boss: 'Walka z bossem? Ambitnie. Zaufaj mi, będzie epicko.', escape: 'Ucieczka: ktoś Cię goni, a Ty musisz być szybszy.', defend: 'Obrona bazy: stań na posterunku, nie ruszaj się za daleko.',
    survival: 'Obóz przetrwania: drewno, ognisko i oczy w ciemności. Klasyka.', arena: 'Arena! Jedna fala, potem druga. Oddychaj między skokami.', courier: 'Kurier: każda sekunda to napiwek. Przyspieszacze są Twoimi przyjaciółmi.', stealth: 'Skradanka: cierpliwość wygrywa. Patrz na latarnie strażników.', rescue: 'Misja ratunkowa: kolce wokół więźniów, ale zawsze jest przejście.', relic: 'Świątynia: złoto, belki i dramatyczna muzyka. Skacz w rytm!', race: 'Wyścig! Pamiętaj, że hamulec też jest przyjacielem.', maze: 'Labirynt. Zabierz cierpliwość i dobry humor.', house: 'Dom do zwiedzania: spokojnie, bez pośpiechu.'
  },
  difficulty: { easy: 'Łatwa: idealna na start i na nerwowe dni.', normal: 'Średnia: wyważona, jak dobry obiad.', hard: 'Trudna? Szanuję. Ale masz tarczę w bonusach, tak na wszelki wypadek.' },
  length: { short: 'Krótka gra: pięć minut i po sprawie.', medium: 'Średnia długość: w sam raz na herbatę.', long: 'Długa gra. Zrób sobie przerwę po drodze.' },
  levels: { 1: 'Jeden poziom: zwarty i konkretny.', 3: 'Seria trzech poziomów: trudność rośnie.', 5: 'Pięć poziomów! Ktoś tu chce zostać legendą.' },
  theme: {
    meadow: 'Łąka: trawa, kwiatki i święty spokój.', forest: 'Las: drzewa tak gęste, że nawet kompas się zgubi.', desert: 'Pustynia: dużo piasku, mało cienia.', winter: 'Zima! Włóż czapkę, bo skocznie będą śliskie.',
    city: 'Miasto: budynki, ulice i trochę ruchu.'
  },
  place: { plains: 'Równina: łatwo się biega.', hills: 'Pagórki: lekki trening łydek.', mountains: 'Góry! Pamiętaj o wspinaczce.', valleys: 'Doliny: widoki jak z pocztówki.' },
  time: { morning: 'Poranek: pierwsze promienie i rosa.', noon: 'Południe: wszystko widać, nic się nie ukryje.', sunset: 'Zachód słońca: najładniejszy kadr do zrzutów ekranu.', night: 'Noc: romantycznie albo strasznie, zależy od wrogów.' },
  weather: { clear: 'Czyste niebo: zero wymówek.', haze: 'Lekka mgiełka: klimat jak w filmie.', fog: 'Gęsta mgła! Wróg może wyskoczyć z niczego.' },
  hero: {
    soldier: 'Żołnierz: karnie, w hełmie i z planem.', firefighter: 'Strażak: gasi problemy, zanim urosną.', scientist: 'Naukowiec: wszystko policzy, nawet skok.', vampire: 'Wampir: nie lubi słońca, więc wybierz noc.', princess: 'Księżniczka: sama ratuje, nikt nie musi.', cowboy: 'Kowboj: kapelusz i wolność.', mechanic: 'Mechanik: poradzi sobie nawet z grawitacją.', viking: 'Wiking: broda gwarantuje respekt.',
    person: 'Podróżnik: klasyk, który nigdy nie zawodzi.', kid: 'Dzieciak: mały, szybki i zwinny.', knight: 'Rycerz w zbroi. Miecz tylko do ozdoby (na razie).', astronaut: 'Astronauta: skafander też się liczy jako zbroja.',
    ninja: 'Ninja: cichy i szybki. Nikt go nie zauważy, nawet Ty.', pirate: 'Pirat! Arrr! Skarby same się nie zbiorą.', doctor: 'Lekarz: przepisuje ucieczkę na każdą dolegliwość.', chef: 'Kucharz: biega, dopóki zupa się nie przypali.',
    policeman: 'Policjant: prawo jest po Twojej stronie.', wizard: 'Czarodziej: kapelusz sam zadba o klimat.', robot: 'Robot: metalowy i bez wymówek.', king: 'Król. Ktoś tu lubi mieć koronę.'
  },
  heroColor: {},
  scenery: { fair: 'Wesołe miasteczko! Karuzela, młyn i trampoliny do skakania.', graveyard: 'Cmentarz: dodaj noc i mgłę, a będzie gęsto.', scifi: 'Baza sci-fi: UFO już tu było.', market: 'Targ: stragany, wozy i beczki.', beach: 'Plaża: parasole i leżaki na każdym kroku.', fairy: 'Bajkowa polana: domki-grzyby i tęcza.', town: 'Nowoczesne miasto: neony i automaty.', treasure: 'Skarby i ruiny: piramida czeka na odkrywcę.', general: 'Dekoracje to dodatkowe obiekty rozrzucone po mapie. Im więcej, tym bardziej żywo.' },
  feel: { normal: 'Normalne czucie: sprawdzone przez bota.', fast: 'Szybko! Pamiętaj, że hamulec jest opcjonalny.', floaty: 'Lekkie skoki: grawitacja jakby się zawahała.', heavy: 'Ciężki bohater: ciężko się rusza, ale solidnie.', turbo: 'Turbo! Trzymaj się klawiatury.' },
  camera: { close: 'Blisko: czuć akcję, ale mniej widać.', normal: 'Standardowa kamera: bezpieczny wybór.', far: 'Daleko: widać całą okolicę.', wide: 'Szeroki kąt: wrażenie prędkości.' },
  enemySpeed: { slow: 'Wolni wrogowie: każdy ucieknie.', normal: 'Normalni: sprawiedliwa walka.', fast: 'Szybcy! Będzie zadyszka.' },
  timeAmount: { relaxed: 'Dużo czasu: bez presji.', normal: 'Normalnie: limit liczy bot.', tight: 'Na styk: zegar patrzy Ci na ręce.' },
  hud: { general: 'HUD to napisy na ekranie. Mniej napisów, więcej klimatu.' },
  vehicle: { car: 'Zwykłe auto: niezawodne.', sportcar: 'Sportowe! Hamulec ręczny jest dla słabych.', racecar: 'Bolid. Zawartość żołądka może się przesunąć.', jeep: 'Jeep: nie zna pojęcia „droga”.', pickup: 'Pickup: zabierze i pakę, i humor.' },
  enemy: { guard: 'Strażnicy: nudni, ale skuteczni.', zombie: 'Zombie: wolne, ale uparte.', skeleton: 'Szkielety. Dzwonią kośćmi na kilometr.', ninja: 'Wrogie ninja? Będzie trudno.', pirate: 'Piraci, całe stado. Arrr.', knight: 'Wrogi rycerz: zbroja przeciw Twojej sprytnej głowie.' },
  ai: { patrol: 'Patrol: chodzą stałą trasą, więc da się ich wykiwać.', smart: 'Mądrzy strażnicy: ruszą za Tobą, jak podejdziesz za blisko. Cicho!', hunters: 'Łowcy: gonią z daleka. Zabierz dobre buty.' },
  folk: { none: 'Pustka. Ciszej, spokojniej.', few: 'Kilku mieszkańców: będzie z kim pogadać.', many: 'Tłum! Ktoś tu lubi życie towarzyskie.' },
  animals: { none: 'Bez zwierząt: spokój.', farm: 'Gospodarstwo: kury, krowy i owce. Kto da mleko?', pets: 'Zwierzaki domowe: psy i koty.', wild: 'Dzikie zwierzęta! Uważaj, gdzie stajesz.' },
  bonuses: { general: 'Bonusy to cukier dla gracza: im więcej, tym słodziej. Ale nie przesadzaj.' },
  lives: { auto: 'Dobiorę życia do trudności.', inf: 'Bez limitu żyć: gra bez presji.', 3: 'Trzy życia: klasyk.', 5: 'Pięć żyć: rozsądnie.', 7: 'Siedem żyć jak kot.' },
  adaptive: { on: 'Pomoc adaptacyjna: gdy zginiesz kilka razy, wrogowie zwolnią. Elegancko.', off: 'Bez pomocy: to się nazywa ambicja.' },
  music: {
    auto: 'Dobiorę muzykę do gry. Zaufaj uszom.', phonk: 'Phonk! Cowbell i ciężki bas. Szyby w aucie zadrżą.', synthwave: 'Synthwave: neon, noc i vibe jak w latach 80.', chiptune: 'Chiptune: pikselowy dźwięk z dzieciństwa.',
    epic: 'Epicka: bitwa gwarantowana.', lofi: 'Lo-fi: tu się wyciszysz.', techno: 'Techno: równy puls i trans.', horror: 'Horror: włącz, jeśli lubisz gęsią skórkę.', none: 'Cisza. Czasem to najlepsza muzyka.', calm: 'Spokojna: łąka zachwycona.', happy: 'Wesoła: uśmiech gwarantowany.', tense: 'Napięcie: czekasz, aż coś się stanie.', adventure: 'Przygoda: do przodu!'
  },
  menuStyle: { none: 'Gra startuje od razu, bez menu.', classic: 'Klasyczne menu: tytuł i przycisk Graj.', neon: 'Neonowe menu: świeci jak miasto nocą.', retro: 'Retro: ekran z lat 80.', cinematic: 'Filmowe: paski kinowe i duży tytuł.', comic: 'Komiksowe: kolorowo i z przytupem.', minimal: 'Minimalistyczne: tylko to, co trzeba.' },
  loadingStyle: { none: 'Bez ekranu ładowania: od razu do akcji.', engine: 'Techniczne ładowanie z logami. Wygląda mądrze.', bars: 'Pasek postępu i wskazówki.', neon: 'Neonowy pasek i napisy.', retro: 'Retro piksele.', cinematic: 'Filmowy klimat z napisami.', tips: 'Duże karty z poradami do gry.' },
  helper: { funny: 'Pomocnik z humorem: spodziewaj się docinków.', friendly: 'Pomocnik przyjazny: będzie Cię chwalił.', serious: 'Pomocnik rzeczowy: krótko i na temat.', off: 'Bez pomocnika: sam sobie sterem.' },
  extras: { general: 'Dodatki to przyprawy: dobierz do smaku, ale nie wrzucaj wszystkich naraz.' }
};

export const WIZ_QUESTION = {
  kind: 'Od tego zależy cała reszta, wybieraj śmiało.', difficulty: 'Dopasuję skoki i czas do trudności, policzę to prawdziwą fizyką.', length: 'Dłuższa gra to więcej elementów i więcej czasu na przejście.',
  theme: 'Motyw zmienia kolory, drzewa i klimat.', place: 'Kształt terenu to góry, doliny albo równina.', time: 'Pora dnia zmienia światło i cienie.', weather: 'Mgła potrafi zmienić grę na horror.',
  hero: 'To Ty, więc wybierz kogoś fajnego.', heroColor: 'Kolor ubrania lub auta. Wybierz taki, który widać z daleka.', vehicle: 'Pojazd: każdy ma inne koła i klimat.', enemy: 'Wróg dobrze dobrany to pół zabawy.', ai: 'Sprytniejsi wrogowie to większe wyzwanie.',
  folk: 'Mieszkańcy ożywiają świat, bo chodzą i gadają.', animals: 'Zwierzęta biegają, a niektóre uciekają.', bonuses: 'Bonusy dają tarczę, szybkość, skok i życie. Zaznacz kilka.', lives: 'Życia to bufor na błędy.', adaptive: 'Mądra pomoc, która nie psuje zabawy.',
  music: 'Wciśnij ▶, żeby posłuchać próbki stylu.', menuStyle: 'Menu startowe to pierwsze wrażenie, nie żałuj stylu.', scenery: 'Dekoracje tematyczne dodają dziesiątki obiektów z nowej paczki.', feel: 'Czucie to prędkość biegu i siła skoku.', camera: 'Kamera zmienia, ile widzisz za plecami.', enemySpeed: 'Szybkość wrogów wpływa na trudność bardziej niż liczba żyć.', timeAmount: 'Limit czasu liczę z czasu przejścia przez bota.', hud: 'Zaznacz, co ma być widać na ekranie. Zawsze można zmienić.', helperName: 'Imię pomocnika pojawia się w dymkach w grze.', loadingStyle: 'Ekran ładowania pojawi się przed grą.', helper: 'Pomocnik w grze komentuje i podpowiada.', extras: 'Zaznacz kilka, a gra będzie bogatsza.', title: 'Jak nazwiesz grę, tak będzie ją widać w menu.'
};

const JOKES = [
  'Dobry wybór. A przynajmniej nie widzę powodu, żeby go oprotestować.', 'Zapisane! Moje sensory mówią, że to dobry pomysł.', 'Ciekawe. Z takim zestawem powstają legendy (albo przynajmniej fajne zrzuty ekranu).',
  'Mmm, smakowite. Idziemy dalej?', 'Zanotowane na złotym papierze.', 'Ooo, to się może udać!', 'Podoba mi się Twój styl.'
];

export function wizardComment(qid, optionId, rand = Math.random) {
  const byQ = WIZ_COMMENTS[qid];
  const direct = byQ && byQ[optionId];
  if (direct) return direct;
  return JOKES[Math.floor(rand() * JOKES.length) % JOKES.length];
}
export function wizardQuestionTip(qid) { return WIZ_QUESTION[qid] || 'Wybierz opcję, a ja ją skomentuję.'; }
export function wizardMultiComment(qid, ids) {
  const g = WIZ_COMMENTS[qid]?.general || '';
  if (!ids.length) return 'Nic nie wybrane. Też można, ale zrobi się pusto.';
  if (ids.length >= 6) return `Aż ${ids.length} wybranych! Ktoś tu lubi szaleństwo. ${g}`;
  return `Wybrane: ${ids.length}. ${g}`;
}

// ---------- Edytor: komentarze pomocnika „Co dalej?” po akcjach użytkownika ----------
export const EDITOR_LINES = {
  add: ['Nowy obiekt: {label}. Coraz lepiej to wygląda.', '{label} na scenie! Świat się rozrasta.', 'Dodałeś: {label}. Ciekawy wybór, dawaj dalej.', '{label}? Śmiało. Ja bym jeszcze dołożył drzewo, ale nie wtrącam się.', 'Jest! {label}. Jak coś, Ctrl+Z cofa wszystko (poza złymi decyzjami życiowymi).'],
  addCharacter: ['{label} dołączył do gry. Pamiętaj, że postacie same się poruszają, jeśli dasz im zachowanie „brain”.', 'Nowa postać: {label}. Ktoś tu robi tłok!'],
  addVehicle: ['{label}: koła się kręcą, silnik czeka. Zrób z niego pojazd gracza w Inspektorze.', 'Pojazd {label} gotowy. Wrrrum!'],
  addAnimal: ['{label}: zwierzak chodzi sam po okolicy. Oby nie uciekł.', 'Super, {label} ożywi okolicę.'],
  delete: ['Usunięto. Nic się nie stało, nikt nie widział.', 'Puf, zniknęło. Ctrl+Z, jeśli to było za szybko.'],
  duplicate: ['Sklonowane! Teraz mamy dwa. Matematyka działa.', 'Duplikat gotowy.'],
  save: ['Zapisane. Teraz możesz spać spokojnie.', 'Projekt bezpieczny. Dobra robota.'],
  play: ['Do dzieła! Esc zatrzyma grę, a ja będę kibicował.', 'Odpalamy! Powodzenia w testach.'],
  win: ['Wygrałeś własną grę. Tak, to się liczy.', 'Przeszedłeś! Jeśli była łatwa, podnieś trudność w Kreatorze.'],
  built: ['Gra z Kreatora gotowa! Teraz możesz ją zagrać (Play) albo dopieścić w „Zaawansowanych dodatkach”.', 'Zbudowane i sprawdzone botem. Kliknij Play, żeby zobaczyć na własne oczy.'],
  addons: ['Zaawansowane dodatki: tu są wszystkie narzędzia. Kreator czeka, gdybyś zatęsknił.', 'Tryb ręczny! Biblioteka, obiekty, logika i teren są do Twojej dyspozycji.'],
  creator: ['Wróciliśmy do Kreatora. Tu jest najszybciej.', 'Kreator: najkrótsza droga do gry.']
};
export function editorLine(kind, vars = {}, rand = Math.random) {
  const arr = EDITOR_LINES[kind];
  if (!arr || !arr.length) return '';
  return arr[Math.floor(rand() * arr.length) % arr.length].replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}

// ---- 1.08: komentarze Kai do nowych pytań ----
Object.assign(WIZ_COMMENTS, {
  look: { natural: 'Naturalny obraz: nic nie psuje, wszystko widać.', vivid: 'Soczysty! Kolory aż krzyczą, bajka.', cinematic: 'Filmowy: kontrast i winieta, od razu jak z kina.', dream: 'Senny: miękko i jasno, idealne do spokojnych gier.', noir: 'Noir. Czarno-biały detektyw w Tobie się odezwał.', retro: 'Retro VHS: nostalgia gratis.', cold: 'Zimny błękit, brr. Dobrze pasuje do śniegu.' },
  driveStyle: { arcade: 'Zręcznościowa jazda: skręca zwinnie, nitro pod Shiftem, hamulec ręczny pod spacją.', real: 'Realistyczna: przy dużej prędkości trzeba hamować przed zakrętem.', chill: 'Spokojna jazda bez nitro. Dla zdrowia nerwów.', mirror: 'Odwrócony skręt. Odważne. Mam nadzieję, że wiesz, co robisz.' },
  detail: { sparse: 'Czysty widok, ale trochę pusto, no nie?', normal: 'Kilka detali tu i tam: w sam raz.', rich: 'Bogato! Świat nie wygląda już jak makieta.', lush: 'Bujnie! Uwaga, żeby się nie zgubić w trawie.' },
  rules: { general: 'Każdy klocek to osobne wydarzenie w grze.' }
});
Object.assign(WIZ_QUESTION, {
  look: 'Styl obrazu zmienia kolory i nastrój całej gry. Zerknij na miniatury, to ta sama scena.',
  driveStyle: 'Jazda: Shift to nitro, spacja to hamulec ręczny. Można też odwrócić skręt.',
  detail: 'Detale to kamienie, kwiaty, pnie i krzaki rozsypane po okolicy.',
  rules: 'Klocki zasad dodają do gry konkretne wydarzenia: flagi, skrzynie, fale wrogów.'
});
