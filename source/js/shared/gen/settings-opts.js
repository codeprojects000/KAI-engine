// Opcje kreatora 1.07: ekrany (menu, ładowanie), pomocnik w grze, „czucie” gry, kamera, HUD, dekoracje tematyczne i gotowe pomysły.
// Każda opcja: id, etykieta, krótki opis. Wartości liczbowe (mnożniki) trafiają do project.settings.game.

export const MENU_OPTIONS = [
  { id: 'none', label: 'Bez menu', hint: 'Gra startuje od razu' },
  { id: 'classic', label: 'Klasyczne', hint: 'Tytuł i duży przycisk Graj' },
  { id: 'neon', label: 'Neonowe', hint: 'Świecące napisy w nocy' },
  { id: 'retro', label: 'Retro', hint: 'Zielony monitor z lat 80.' },
  { id: 'cinematic', label: 'Filmowe', hint: 'Czarne pasy i szeroki tytuł' },
  { id: 'comic', label: 'Komiksowe', hint: 'Kolorowe z grubą obwódką' },
  { id: 'minimal', label: 'Minimalne', hint: 'Tylko to, co trzeba' }
];
export const LOADING_OPTIONS = [
  { id: 'none', label: 'Bez ekranu ładowania', hint: 'Od razu do gry' },
  { id: 'engine', label: 'Techniczne (w edytorze)', hint: 'Logi silnika; w wyeksportowanej grze pasek' },
  { id: 'bars', label: 'Pasek i wskazówki', hint: 'Klasyczny pasek postępu' },
  { id: 'neon', label: 'Neonowe', hint: 'Fiolet i niebieski blask' },
  { id: 'retro', label: 'Retro', hint: 'Piksele jak w starych grach' },
  { id: 'cinematic', label: 'Filmowe', hint: 'Cienka linia i napisy' },
  { id: 'tips', label: 'Karty z poradami', hint: 'Duże wskazówki do gry' }
];
export const HELPER_OPTIONS = [
  { id: 'funny', label: 'Z humorem', hint: 'Żarty i docinki' },
  { id: 'friendly', label: 'Przyjazny', hint: 'Ciepłe słowa' },
  { id: 'serious', label: 'Rzeczowy', hint: 'Krótko i konkretnie' },
  { id: 'off', label: 'Bez pomocnika', hint: 'Sam sobie sterem' }
];
// „Czucie” sterowania: mnożniki prędkości biegu i skoku.
export const FEEL_OPTIONS = [
  { id: 'normal', label: 'Normalne', hint: 'Wyważone', speedMul: 1, jumpMul: 1 },
  { id: 'fast', label: 'Szybkie', hint: 'Bieg o 25% szybszy', speedMul: 1.25, jumpMul: 1 },
  { id: 'floaty', label: 'Lekkie', hint: 'Wyższe skoki', speedMul: 1, jumpMul: 1.2 },
  { id: 'heavy', label: 'Ciężkie', hint: 'Wolniej, niżej', speedMul: 0.85, jumpMul: 0.92 },
  { id: 'turbo', label: 'Turbo', hint: 'Szybko i wysoko', speedMul: 1.4, jumpMul: 1.15 }
];
export const CAMERA_OPTIONS = [
  { id: 'close', label: 'Blisko', hint: 'Kamera tuż za plecami', camDist: 0.7, fov: 65 },
  { id: 'normal', label: 'Normalnie', hint: 'Standardowy widok', camDist: 1, fov: 65 },
  { id: 'far', label: 'Daleko', hint: 'Więcej widać naokoło', camDist: 1.5, fov: 65 },
  { id: 'wide', label: 'Szeroki kąt', hint: 'Efekt prędkości', camDist: 1, fov: 85 }
];
export const HUD_OPTIONS = [
  { id: 'score', label: 'Punkty', hint: 'Licznik w rogu' },
  { id: 'timer', label: 'Zegar', hint: 'Pokazuj czas' },
  { id: 'controls', label: 'Podpowiedź sterowania', hint: 'Mały napis na dole' },
  { id: 'vignette', label: 'Ciemne rogi', hint: 'Filmowy efekt' }
];
export const ENEMY_SPEED_OPTIONS = [
  { id: 'slow', label: 'Wolni', hint: 'Łatwo uciec', mul: 0.75 },
  { id: 'normal', label: 'Normalni', hint: 'Standard', mul: 1 },
  { id: 'fast', label: 'Szybcy', hint: 'Musisz biec', mul: 1.3 }
];
export const TIME_OPTIONS = [
  { id: 'relaxed', label: 'Dużo czasu', hint: 'Limit +50%', mul: 1.5 },
  { id: 'normal', label: 'Normalnie', hint: 'Dobrany botem', mul: 1 },
  { id: 'tight', label: 'Na styk', hint: 'Limit −20%', mul: 0.8 }
];

// Dekoracje tematyczne: ile sztuk którego obiektu (nowa paczka 1.07). comps: opcjonalne komponenty dla danego typu.
export const SCENERY = [
  { id: 'fair', label: 'Wesołe miasteczko', hint: 'Diabelski młyn, karuzela, trampoliny', items: [['ferriswheel', 1], ['carousel', 1], ['trampoline', 2], ['marketstall', 2], ['vendingcart', 1]] },
  { id: 'graveyard', label: 'Cmentarz', hint: 'Nagrobki, kocioł, lampy', items: [['tombstone', 5], ['coffin', 1], ['cauldron', 1], ['lamppost2', 2], ['pinesnow', 0]] },
  { id: 'scifi', label: 'Baza sci-fi', hint: 'UFO, panele, maszt', items: [['ufo', 1], ['satellite', 1], ['solarpanel', 3], ['windturbine', 2], ['radiotower', 1], ['robotarm', 1]] },
  { id: 'market', label: 'Targ i wieś', hint: 'Stragany, wozy, beczki', items: [['marketstall', 3], ['haycart', 1], ['barrelstack', 2], ['marketflag', 3], ['watchtower', 1]] },
  { id: 'beach', label: 'Plaża', hint: 'Parasole, leżaki, zamek z piasku', items: [['parasol', 3], ['deckchair', 3], ['sandcastle', 2], ['surfboard', 2], ['beachball', 2], ['picnic', 1]] },
  { id: 'fairy', label: 'Bajkowa polana', hint: 'Domki-grzyby, tęcza, zamek', items: [['mushroomhouse', 2], ['fairyring', 2], ['rainbow', 1], ['treehouse', 1], ['castle2', 1]] },
  { id: 'town', label: 'Miasto nowoczesne', hint: 'Automaty, neony, kontenery, dźwig', items: [['arcade', 1], ['vending', 2], ['neonsign', 2], ['dumpster', 2], ['container', 2], ['crane', 1], ['pool', 1]] },
  { id: 'treasure', label: 'Skarby i ruiny', hint: 'Piramida, obelisk, totem, skrzynie', items: [['pyramid', 1], ['obelisk', 2], ['totem', 2], ['treasure', 2], ['anchor', 1], ['giftbox', 2], ['trophy', 1]] }
];

// Gotowe pomysły: jedno kliknięcie ustawia całą grę. Klucze zgodne z DEFAULT_ANSWERS.
export const IDEAS = [
  { id: 'camp-night', label: 'Noc w obozie', hint: 'Ognisko, drapieżniki i drewno do zebrania', art: 'survival', answers: { kind: 'survival', difficulty: 'normal', theme: 'forest', time: 'night', weather: 'fog', hero: 'person', enemy: 'zombie', music: 'horror', look: 'cinematic', hud: ['score', 'timer', 'controls'], menuStyle: 'cinematic', loadingStyle: 'tips', helper: 'friendly', scenery: ['graveyard'], bonuses: ['hearts', 'shield'] } },
  { id: 'arena-fury', label: 'Arena gladiatorów', hint: 'Fale wrogów, skoki na głowy, serca', art: 'arena', answers: { kind: 'arena', difficulty: 'normal', theme: 'desert', time: 'sunset', weather: 'haze', hero: 'knight', heroColor: '#d94a3a', enemy: 'skeleton', music: 'epic', look: 'cinematic', menuStyle: 'cinematic', loadingStyle: 'cinematic', helper: 'funny', bonuses: ['hearts', 'stars'] } },
  { id: 'city-courier', label: 'Kurier w mieście', hint: 'Paczki, przyspieszacze i wyścig z czasem', art: 'courier', answers: { kind: 'courier', difficulty: 'normal', theme: 'city', time: 'noon', weather: 'clear', hero: 'person', heroColor: '#e0a030', music: 'happy', look: 'vivid', feel: 'fast', camera: 'wide', hud: ['score', 'timer', 'controls'], menuStyle: 'comic', loadingStyle: 'neon', helper: 'funny', scenery: ['town'], challenges: ['speed'] } },
  { id: 'spy-night', label: 'Nocna skradanka', hint: 'Dokumenty, latarnie strażników i osłony', art: 'stealth', answers: { kind: 'stealth', difficulty: 'normal', theme: 'city', time: 'night', weather: 'clear', hero: 'ninja', enemy: 'guard', music: 'tense', look: 'noir', menuStyle: 'neon', loadingStyle: 'neon', helper: 'friendly', bonuses: ['shield'] } },
  { id: 'prison-break', label: 'Misja ratunkowa', hint: 'Uwolnij więźniów zza kolców i uciekaj portalem', art: 'rescue', answers: { kind: 'rescue', difficulty: 'normal', theme: 'forest', time: 'sunset', weather: 'haze', hero: 'soldier', enemy: 'robot', music: 'adventure', look: 'retro', menuStyle: 'cinematic', loadingStyle: 'tips', helper: 'friendly', bonuses: ['hearts', 'shield'] } },
  { id: 'lost-temple', label: 'Zaginiona świątynia', hint: 'Relikwie, wirujące belki i ruiny w złocie', art: 'relic', answers: { kind: 'relic', difficulty: 'normal', theme: 'desert', time: 'noon', weather: 'clear', hero: 'person', heroColor: '#8a5a2b', music: 'adventure', look: 'vivid', menuStyle: 'comic', loadingStyle: 'tips', helper: 'funny', scenery: ['treasure'], bonuses: ['hearts', 'gems'] } },
  { id: 'castle', label: 'Ucieczka z zamku', hint: 'Skradanie, strażnicy, epicka muzyka', art: 'idea-castle', answers: { kind: 'escape', difficulty: 'normal', theme: 'forest', time: 'night', weather: 'haze', hero: 'knight', heroColor: '#d94a3a', enemy: 'skeleton', ai: 'smart', music: 'epic', menuStyle: 'cinematic', loadingStyle: 'cinematic', helper: 'funny', scenery: ['treasure'], bonuses: ['shield', 'hearts'] } },
  { id: 'phonk-race', label: 'Nocny drift (phonk)', hint: 'Wyścig sportowym autem w mieście', art: 'idea-race', answers: { kind: 'race', difficulty: 'normal', theme: 'city', time: 'night', weather: 'clear', vehicle: 'sportcar', heroColor: '#d62b2b', music: 'phonk', menuStyle: 'neon', loadingStyle: 'neon', helper: 'funny', scenery: ['town'], feel: 'fast', camera: 'wide' } },
  { id: 'pirates', label: 'Polowanie na skarby', hint: 'Pirat, strzałka i dużo błyszczącego', art: 'idea-pirate', answers: { kind: 'hunt', difficulty: 'easy', theme: 'desert', time: 'noon', hero: 'pirate', enemy: 'pirate', music: 'adventure', menuStyle: 'comic', loadingStyle: 'tips', helper: 'funny', scenery: ['beach', 'treasure'], bonuses: ['gems', 'stars'] } },
  { id: 'zombie', label: 'Noc żywych trupów', hint: 'Obrona bazy przed zombie', art: 'idea-zombie', answers: { kind: 'defend', difficulty: 'hard', theme: 'forest', time: 'night', weather: 'fog', hero: 'soldier', enemy: 'zombie', ai: 'hunters', music: 'horror', menuStyle: 'retro', loadingStyle: 'retro', helper: 'serious', scenery: ['graveyard'], bonuses: ['shield', 'speed'], lives: '5' } },
  { id: 'neon-parkour', label: 'Neonowy parkour', hint: 'Platformy, skoki i synthwave', art: 'idea-parkour', answers: { kind: 'parkour', difficulty: 'hard', time: 'night', hero: 'ninja', heroColor: '#22d3ee', music: 'synthwave', menuStyle: 'neon', loadingStyle: 'neon', helper: 'friendly', feel: 'floaty', bonuses: ['jump', 'shield'], extras: ['moving', 'birds'] } },
  { id: 'farm', label: 'Dzień na farmie', hint: 'Spokojne zbieranie, zwierzęta i wieś', art: 'idea-farm', answers: { kind: 'collect', difficulty: 'easy', theme: 'meadow', time: 'morning', hero: 'person', music: 'happy', menuStyle: 'comic', loadingStyle: 'bars', helper: 'friendly', folk: 'few', animals: 'farm', scenery: ['market'], extras: ['village', 'coins'] } },
  { id: 'space', label: 'Skok przez kosmos', hint: 'Astronauta i muzyka 8-bit', art: 'idea-space', answers: { kind: 'parkour', difficulty: 'normal', time: 'night', hero: 'astronaut', music: 'chiptune', menuStyle: 'retro', loadingStyle: 'retro', helper: 'funny', feel: 'floaty', bonuses: ['stars', 'gems'] } },
  { id: 'boss', label: 'Pojedynek z bossem', hint: 'Arena, wielka walka i epika', art: 'idea-boss', answers: { kind: 'boss', difficulty: 'hard', theme: 'desert', time: 'sunset', hero: 'knight', enemy: 'knight', music: 'epic', menuStyle: 'cinematic', loadingStyle: 'cinematic', helper: 'serious', lives: '5' } },
  { id: 'maze', label: 'Mroczny labirynt', hint: 'Mgła, ciasne korytarze, horror', art: 'idea-maze', answers: { kind: 'maze', difficulty: 'normal', theme: 'forest', time: 'night', weather: 'fog', hero: 'person', music: 'horror', menuStyle: 'minimal', loadingStyle: 'cinematic', helper: 'funny' } },
  { id: 'chill', label: 'Spokojny spacer', hint: 'Bez pośpiechu, lo-fi i mgiełka', art: 'idea-chill', answers: { kind: 'collect', difficulty: 'easy', theme: 'meadow', time: 'sunset', weather: 'haze', hero: 'chef', music: 'lofi', menuStyle: 'minimal', loadingStyle: 'bars', helper: 'friendly', folk: 'few', animals: 'pets', extras: ['companion', 'camp'], lives: 'inf', timeAmount: 'relaxed' } },
  { id: 'rain-race', label: 'Wyścig w deszczu', hint: 'Mokry asfalt, synthwave, nitro', art: 'idea2-rain', answers: { kind: 'race', difficulty: 'normal', theme: 'city', time: 'sunset', weather: 'rain', vehicle: 'racecar', heroColor: '#1f5fd6', music: 'synthwave', look: 'cinematic', driveStyle: 'real', menuStyle: 'cinematic', loadingStyle: 'cinematic', helper: 'serious', scenery: ['town'], extras: ['streetlife', 'cars'], detail: 'rich', rules: ['checkpoints', 'missions'] } },
  { id: 'island', label: 'Wyspa skarbów', hint: 'Plaża, skrzynie i wesoła muzyka', art: 'idea2-island', answers: { kind: 'hunt', difficulty: 'easy', theme: 'desert', time: 'noon', weather: 'clear', hero: 'pirate', music: 'happy', look: 'vivid', scenery: ['beach', 'treasure'], detail: 'rich', rules: ['chests', 'story'], menuStyle: 'comic', loadingStyle: 'tips', helper: 'funny' } },
  { id: 'village', label: 'Cicha wioska', hint: 'Domki z ogródkami, zwierzęta, lo-fi', art: 'idea2-village', answers: { kind: 'collect', difficulty: 'easy', theme: 'meadow', time: 'cycle', weather: 'clear', music: 'lofi', look: 'dream', scenery: ['market'], folk: 'some', animals: 'farm', extras: ['village', 'gardens', 'decor', 'streetlife'], detail: 'lush', rules: ['hearts', 'bonusTime', 'shop', 'missions'], menuStyle: 'minimal', helper: 'friendly' } },
  { id: 'snow-escape', label: 'Ucieczka w śniegu', hint: 'Zimowy las, mgła i napięcie', art: 'idea2-snow', answers: { kind: 'escape', difficulty: 'normal', theme: 'winter', time: 'sunset', weather: 'snow', music: 'tense', look: 'cold', detail: 'rich', rules: ['waves', 'checkpoints', 'missions'], menuStyle: 'cinematic', loadingStyle: 'cinematic', helper: 'serious' } },
  { id: 'arcade-night', label: 'Miasto arcade', hint: 'Neony, automaty i techno', art: 'idea2-arcade', answers: { kind: 'collect', difficulty: 'normal', theme: 'city', time: 'night', weather: 'clear', music: 'techno', look: 'vivid', scenery: ['town', 'fair'], extras: ['streetlife', 'coins'], rules: ['bonusTime', 'story'], menuStyle: 'neon', loadingStyle: 'neon', helper: 'funny', feel: 'fast' } },
  { id: 'dino-hunt', label: 'Łowy w dżungli', hint: 'Gęsty las, wrogowie falami', art: 'idea2-jungle', answers: { kind: 'hunt', difficulty: 'hard', theme: 'forest', time: 'morning', weather: 'fog', music: 'adventure', look: 'vivid', detail: 'lush', rules: ['waves', 'chests', 'missions', 'shop'], menuStyle: 'retro', loadingStyle: 'retro', helper: 'funny' } },
];

// ---------- 1.08 ----------
// Styl obrazu: ekspozycja, nasycenie, kontrast, odcień, winieta i siła świateł. Stosowane w grze (runtime) i w podglądzie.
export const LOOK_OPTIONS = [
  { id: 'natural', label: 'Naturalny', hint: 'Wiernie i spokojnie', exposure: 1.15, saturate: 1, contrast: 1, sepia: 0, hue: 0, hemi: 0.9, vignette: false },
  { id: 'vivid', label: 'Soczysty', hint: 'Mocne kolory jak w bajce', exposure: 1.2, saturate: 1.35, contrast: 1.08, sepia: 0, hue: 0, hemi: 1, vignette: false },
  { id: 'cinematic', label: 'Filmowy', hint: 'Kontrast, ciepłe cienie, winieta', exposure: 1.05, saturate: 1.12, contrast: 1.18, sepia: 0.12, hue: -6, hemi: 0.7, vignette: true },
  { id: 'dream', label: 'Senny', hint: 'Miękko, jasno, trochę różowo', exposure: 1.35, saturate: 1.15, contrast: 0.92, sepia: 0.06, hue: 12, hemi: 1.2, vignette: true },
  { id: 'noir', label: 'Noir', hint: 'Prawie czarno-biały, ostry', exposure: 1.0, saturate: 0.15, contrast: 1.3, sepia: 0.1, hue: 0, hemi: 0.6, vignette: true },
  { id: 'retro', label: 'Retro VHS', hint: 'Spłowiałe, ciepłe, nostalgiczne', exposure: 1.1, saturate: 0.85, contrast: 1.05, sepia: 0.35, hue: -10, hemi: 0.9, vignette: true },
  { id: 'cold', label: 'Zimny', hint: 'Chłodny błękit, ostre światło', exposure: 1.1, saturate: 0.95, contrast: 1.1, sepia: 0, hue: 18, hemi: 0.8, vignette: false }
];
export const DRIVE_OPTIONS = [
  { id: 'arcade', label: 'Zręcznościowa', hint: 'Zwinnie, jak w grach z automatów', driveStyle: 'arcade', nitro: true },
  { id: 'real', label: 'Realistyczna', hint: 'Przy dużej prędkości auto skręca słabiej', driveStyle: 'real', nitro: true },
  { id: 'chill', label: 'Spokojna (bez nitro)', hint: 'Bez turbo, wygodne tempo', driveStyle: 'arcade', nitro: false },
  { id: 'mirror', label: 'Odwrócony skręt', hint: 'Dla tych, którzy chcą na odwrót', driveStyle: 'arcade', nitro: true, invertSteer: true }
];
export const DETAIL_OPTIONS = [
  { id: 'sparse', label: 'Minimalistycznie', hint: 'Mało ozdób, czysty widok', n: 0 },
  { id: 'normal', label: 'Normalnie', hint: 'Kilka kamieni, kwiatów i pni', n: 14 },
  { id: 'rich', label: 'Bogato', hint: 'Dużo detali na każdym kroku', n: 34 },
  { id: 'lush', label: 'Bujnie', hint: 'Gęsto jak w prawdziwej przyrodzie', n: 64 }
];
// Klocki zasad: gotowe fragmenty gry do włączenia.
export const RULE_OPTIONS = [
  { id: 'checkpoints', label: 'Punkty kontrolne', hint: 'Trzy flagi z premią za dotarcie' },
  { id: 'chests', label: 'Ukryte skrzynie', hint: 'Cztery skrzynie z punktami do znalezienia' },
  { id: 'waves', label: 'Fale wrogów', hint: 'Co jakiś czas pojawia się grupa strażników' },
  { id: 'story', label: 'Fabuła na starcie', hint: 'Krótkie komunikaty wprowadzające do gry' },
  { id: 'hearts', label: 'Serca w pułapce', hint: 'Dodatkowe życia ukryte w trudnych miejscach' },
  { id: 'bonusTime', label: 'Gwiazdy bonusowe', hint: 'Gwiazdy rozsypane po mapie za dodatkowe punkty' },
  { id: 'missions', label: 'Lista misji na ekranie', hint: 'Cele z nagrodą: zbierz, pokonaj, przetrwaj' },
  { id: 'shop', label: 'Sklep za punkty (klawisz B)', hint: 'Kupujesz szybszy bieg, skok, życie, tarczę, nitro' },
  { id: 'dynweather', label: 'Zmienna pogoda', hint: 'Słońce, deszcz i burza zmieniają się w czasie gry, z tęczą po deszczu' },
  { id: 'survival', label: 'Przetrwanie (głód)', hint: 'Pasek głodu: jedz chleb, jabłka i ryby z plecaka' },
  { id: 'coop', label: 'Drugi gracz (IJKL)', hint: 'Kolega na tej samej klawiaturze zbiera z tobą' }
];

// 1.14: punkty orientacyjne, prowadzenie gracza i wyzwania (medale)
export const LANDMARK_OPTIONS = [
  { id: 'lighthouse', label: 'Latarnia morska', hint: 'Biała wieża widoczna z każdego miejsca' },
  { id: 'windmill', label: 'Wiatrak', hint: 'Obracające się skrzydła na horyzoncie' },
  { id: 'clocktower', label: 'Wieża zegarowa', hint: 'Zegar, który widać z daleka' },
  { id: 'obelisk', label: 'Obelisk', hint: 'Kamienna iglica ze złotym czubkiem' },
  { id: 'statue', label: 'Pomnik konia', hint: 'Dumny jeździec na cokole' },
  { id: 'baobab', label: 'Baobab', hint: 'Gigantyczne drzewo z szeroką koroną' },
  { id: 'waterfall', label: 'Wodospad', hint: 'Skała ze spadającą wodą' },
  { id: 'volcano', label: 'Wulkan', hint: 'Dymiąca góra z lawą' },
  { id: 'crystals', label: 'Kryształy', hint: 'Świecące fioletowe pryzmaty' },
  { id: 'crane', label: 'Dźwig', hint: 'Żółty dźwig budowlany' },
  { id: 'castle', label: 'Zamek', hint: 'Mury i baszty na wzgórzu' },
  { id: 'radar', label: 'Stacja radarowa', hint: 'Talerz z migającą lampką' }
];
export const GUIDE_OPTIONS = [
  { id: 'none', label: 'Bez wskazówek', hint: 'Sam znajdź drogę' },
  { id: 'signs', label: 'Znaki', hint: 'Tablica zadań, drogowskaz i znak przy celu' },
  { id: 'trail', label: 'Szlak z latarniami', hint: 'Latarnie i punkty odpoczynku prowadzą do celu' }
];
export const CHALLENGE_OPTIONS = [
  { id: 'speedrun', label: 'Szybki bieg', hint: 'Medal za wynik poniżej czasu wzorcowego' },
  { id: 'nohit', label: 'Bez draśnięcia', hint: 'Medal, gdy nie stracisz życia' },
  { id: 'allcoins', label: 'Wszystkie monety', hint: 'Medal za zebranie każdej monety' },
  { id: 'explorer', label: 'Odkrywca', hint: 'Medal za wizytę we wszystkich punktach orientacyjnych' },
  { id: 'combo', label: 'Mistrz combo', hint: 'Medal za serię x5 w jednej grze' }
];
