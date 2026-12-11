# Historia zmian – KAI Game Engine

Miniaturowy silnik gier 3D działający w przeglądarce: JavaScript, three.js (WebGL), bez kompilacji.
Edytor z hierarchią, inspektorem, gizmo, teren proceduralny, fizyka AABB, system komponentów,
wizualna logika „gdy → wtedy”, dźwięk, zapis lokalny i eksport gry jako pakiet HTML/JS/CSS (ZIP).

## Szybki start

1. Otwórz plik **`KAI-Engine.html`** dwukrotnym kliknięciem (Chrome lub Edge). Nie potrzeba serwera ani instalacji.
2. Potrzebny jest internet: three.js ładuje się z CDN jsDelivr.
3. Przy pierwszym uruchomieniu pojawi się ekran startowy z wyborem szablonu, a potem krótki samouczek, który pokazuje, co gdzie kliknąć. Samouczek uruchomisz ponownie przyciskiem **Pomoc / samouczek**.
4. **Tryb: Prosty** pokazuje tylko podstawowe przyciski i panele. **Tryb: Zaawansowany** odsłania resztę (fizyka, konsola, diagnostyka, eksport JSON).
5. Ramka **„Co dalej?”** po lewej pokazuje, czego brakuje w grze. Przycisk **Zrób** wykona krok za Ciebie.
6. Gotowe zachowania (np. „Zbieraj monety”, „Wróg patroluje”) są w zakładce **Logika** i działają jednym kliknięciem. Reguły opisują się zdaniami „Gdy … → Wtedy …”.
7. **Enter** uruchamia grę, **Esc** ją zatrzymuje i pokazuje wynik sesji. Jeśli gra chodzi wolno, silnik sam obniży jakość grafiki na tę sesję.
8. Biblioteka obiektów po lewej: przeciągnij element na scenę albo kliknij, by dodać go w środku widoku.
9. **Ułatwienia** (przycisk na pasku): nowe obiekty same szukają wolnego miejsca i stają na ziemi. W inspektorze są też przyciski „Na ziemię” i „Obok (wolne miejsce)”.
10. **Pakiety** w lewym panelu (Wioska, Magazyn, Park, Plac z płotem) dodają gotowe zestawy jednym kliknięciem. W inspektorze możesz też wybrać wzór: cegłę, deski, kratę albo paski.
11. **Pomocnik** w prawym dolnym rogu pyta, czy pomóc. Po „tak” kursor pokazuje kolejny krok i może go wykonać za Ciebie. To prosty doradca oparty na regułach, nie model AI.
12. **Eksport gry (HTML)** zapisuje jeden plik z grą. Też działa dwuklikiem i można go wrzucić na GitHub Pages.

Dla programistów: źródła są w `js/`. Po zmianach uruchom `node tools/build.mjs`, który składa `KAI-Engine.html`.

## Zależności

| Zależność | Wersja | Skąd | Uwagi |
|---|---|---|---|
| three.js | 0.160.0 (MIT) | CDN jsDelivr przez `importmap` w `index.html` | Wymaga połączenia z internetem przy pierwszym uruchomieniu. |
| Przeglądarka z WebGL 2 | Chrome, Edge, Firefox (aktualne) | – | Dla GPU NVIDIA RTX 3060 Laptop wybierz w ustawieniach przeglądarki wysoką wydajność. |
| Python 3 lub Node.js | dowolna | – | Tylko do lokalnego serwera HTTP. |

Brak innych bibliotek. Testy (`npm test`) wymagają Node.js 18+ i polecenia `unzip`.

### Tryb offline
Pobierz `build/three.module.js` oraz katalog `examples/jsm` z `three@0.160.0` (np. `npm pack three@0.160.0`),
umieść je w `vendor/three/` i w importmap w `index.html` edytora oraz w `index.html` wyeksportowanej gry
zamień adresy CDN na:
```json
"three": "./vendor/three/build/three.module.js",
"three/addons/": "./vendor/three/examples/jsm/"
```

## Struktura

```
index.html              edytor
css/editor.css          wygląd edytora
css/game.css            HUD gry (współdzielony z eksportem)
js/shared/              czysta logika bez three.js (testowalna w Node)
  config.js             typy obiektów, komponenty, paleta, jakość
  project.js            model projektu: obiekty, grupy, duplikowanie, normalizacja
  terrain.js            generator, próbkowanie, rzeźbienie, malowanie
  physics.js            grawitacja, kolizje AABB, podłoże
  rules.js              silnik reguł „gdy → wtedy”
js/runtime/
  builders.js           budowa scen three.js (bryły, domy, drzewa, auta, woda, las InstancedMesh)
  game.js               pętla gry, sterowanie, komponenty, dźwięk, HUD, diagnostyka
js/editor/
  app.js                interfejs edytora i logika paneli
  viewport.js           widok 3D, kamery, gizmo, zaznaczanie, pędzel terenu
  history.js            cofnij / ponów
  storage.js            zapis lokalny, import/eksport JSON
  exporter.js           eksport gry (ZIP)
  zip.js                minimalny zapis ZIP (bez bibliotek)
  templates.js          trzy projekty demonstracyjne
tests/run-tests.mjs     testy jednostkowe (node tests/run-tests.mjs)
```

## Sterowanie w edytorze

| Akcja | Sterowanie |
|---|---|
| Zaznacz | LPM na obiekcie; Shift/Ctrl – wielokrotne zaznaczenie |
| Przesuń / Obróć / Skaluj | gizmo na pasku albo klawisze 1 / 2 / 3 |
| Przyciąganie do siatki | przełącznik w zakładce Ustawienia (krok 0.5–5 m, obrót co 15°) |
| Orbita / zoom | LPM lub PPM + przeciągnij / kółko myszy |
| Lot kamery | WASD (poziomo), Q/E (góra/dół), w widoku perspektywy |
| Fokus na zaznaczenie | F |
| Widoki | Perspektywa, Góra, Przód, Bok (ortograficzne) |
| Cofnij / Ponów | Ctrl+Z / Ctrl+Y (lub Ctrl+Shift+Z) |
| Duplikuj / Grupuj / Rozgrupuj | Ctrl+D / Ctrl+G / Ctrl+Shift+G |
| Usuń | Delete |
| Zapis | Ctrl+S (autozapis co 4 s przy zmianach) |

Teren: przełącz narzędzie **Teren**, wybierz tryb (podnieś, obniż, wygładź, maluj) i przeciągaj LPM.
Zakładka „Teren i materiały” zawiera generator (góry, doliny, równiny, mieszany) i paletę malowania.

## Sterowanie w grze

| Tryb | Klawisze |
|---|---|
| Pierwsza osoba | WASD ruch, mysz kamera (kliknij, aby zablokować kursor), Spacja skok |
| Trzecia osoba | WASD ruch względem kamery, mysz orbita, kółko dystans, Spacja skok |
| Pojazd | W/S gaz i hamulec, A/D skręt, E wsiądź/wysiądź |
| Pauza | Esc |

## Tworzenie gry bez programowania

* **Komponenty** (zakładka inspektora „Komponenty”): sterowanie graczem (pierwsza/trzecia osoba), pojazd,
  kamera podążająca, NPC po trasie (lista punktów, przycisk „+ Dodaj bieżącą pozycję”), zbieranie przedmiotów,
  drzwi, teleport, punkt kontrolny, warunek zwycięstwa, licznik czasu.
* **Logika** (zakładka „Logika”): reguły „Gdy” (start gry, gracz dotyka obiektu, zebrano wszystkie monety,
  upłynął czas) → „Wtedy” (dodaj punkty, komunikat, dźwięk, ukryj/pokaż, otwórz drzwi, teleportuj, wygrana).
  Przycisk „+ Dotknięcie zaznaczonego” tworzy gotową regułę dla wybranego obiektu.
  Każda reguła wykonuje się najwyżej raz w czasie jednej rozgrywki.

Przykład z instrukcji: *Gracz dotyka monety → moneta znika → dodaj 10 punktów → odtwórz dźwięk.*
Komponent „Zbieranie przedmiotu” robi to automatycznie, a reguła „Dotknięcie” pozwala zrobić to samo ręcznie.

## Zapis i eksport

* **Zapis lokalny** – localStorage przeglądarki (lista „Otwórz zapisany…”). Limit około 5 MB, duże pliki audio
  mogą go przekroczyć – wtedy użyj eksportu JSON.
* **Eksport / import JSON** – pełny projekt z zasobami (`*.kai.json`).
* **Eksport gry (ZIP)** – `index.html`, `js/`, `css/`, `game-data.json`, `README.txt`. Gra działa bez edytora.
  Wrzuć zawartość do repozytorium GitHub i włącz GitHub Pages (gałąź `main`, katalog `/`). Ścieżki są względne.

## Szablony

1. **Gra platformowa 3D ze zbieraniem monet** – skoki po platformach, 14 monet, meta.
2. **Małe miasto z postacią (trzecia osoba)** – drogi, latarnie, domy, wieżowce, las (InstancedMesh), staw, most, samochód do wsiadania (E).
3. **Prosty tor wyścigowy z samochodem** – zamknięta trasa, bariery, 3 punkty kontrolne, meta, bonusowe monety.

## Diagnostyka

Zakładka „Diagnostyka”: FPS, czas klatki, liczba obiektów, trójkąty i wywołania rysowania (z renderera),
licznik błędów. Błędy z runtime i edytora trafiają też do konsoli.

Wydajność: przy jakości **niskiej** cienie są wyłączone; **średnia**/**wysoka**/**ultra** ustawiają mapy cieni
(1024/2048/4096), liczbę pikseli na piksel i zasięg rysowania drobnych obiektów (drzewa, krzewy, skały, lampy,
domy itd. są ukrywane poza `cullDistance`). Obiekty poza kadrem są pomijane przez three.js (frustum culling).
Las jest rysowany przez `InstancedMesh` (dwa wywołania dla całego lasu).

## Ograniczenia (znane)

* Renderowanie nie zostało zweryfikowane w prawdziwej przeglądarce – patrz sekcja „Testy” niżej.
* **Efekty cząsteczkowe nie są zaimplementowane.**
* **Brak osobnego typu chodnika** – można go zbudować z sześcianów (box) o odpowiedniej skali.
* **Brak odbić środowiskowych** (environment map). Materiały mają metaliczność i chropowatość, ale nie odbijają otoczenia.
* Import modeli: tylko **GLB** (pliki `.gltf` z zewnętrznymi buforami są pomijane z ostrzeżeniem).
* Tekstury: przypisywane do obiektu jako mapa koloru (bez UV-skalowania per obiekt).
* Fizyka: uproszczona AABB, bez obrotu wokół osi X/Z; kolizje obiekt–obiekt dynamicznych są uproszczone
  (masa decyduje tylko o podziale przesunięcia przy nakładaniu się). Brak sił, momentu obrotowego i ciał sztywnych.
* Obiekty NPC poruszają się po trasie i nie omijają przeszkód.
* Pojazd jest sterowany arcade’owo (prędkość i skręt), bez zawieszenia.
* Dźwięk: MP3, WAV, OGG (przez `decodeAudioData`). Dźwięki obiektów są przestrzenne (`PositionalAudio`).
* Liczba świateł punktowych (latarnie) jest ograniczona do 10 w jednej scenie.
* Teren ma stałą siatkę 129 × 129 wierzchołków; rozmiar można zmienić tylko w danych projektu.
* Logika jest formularzem „Gdy → Wtedy”, nie graficznym edytorem węzłów.
* Hierarchia: rodzic ustawiany w inspektorze (lista grup), bez przeciągania myszą.
* Brak kompresji w ZIP (metoda „store”), więc archiwum z dużymi zasobami będzie duże.
* Edytor i eksport wymagają serwera HTTP (nie działają z `file://`).

## Testy

```bash
node tests/run-tests.mjs
```

Zakres: model projektu (grupowanie, duplikowanie, usuwanie, normalizacja), teren (próbkowanie, rzeźbienie,
malowanie, determinizm generatora), fizyka (lądowanie na terenie i na obiekcie, ściany, rozdzielanie ciał),
silnik reguł (wyzwalacze, jednorazowość, walidacja), trzy szablony (poprawność danych i reguł) oraz zapis ZIP
(sprawdzany przez `unzip -t`). Wszystkie 27 testów przechodzi.

Dodatkowo wszystkie moduły JavaScript przechodzą kontrolę składni (`node --check`).

## Co nowego w 1.05 (generator jako zestaw klocków)

**Architektura generatora** (`js/shared/gen/`), bez AI i bez API:
- `recipes/*.js` – po jednym przepisie na rodzaj gry: `{id, label, goal, terrain, plan(ctx)}`. Rodzaje: zbieranie, wyścig, dom, obrona, parkour, labirynt, skarby, ucieczka, boss. Rejestr w `recipes/index.js`.
- `extras.js` – dodatki (strażnicy, monety, dekoracje, wioska, auta, zadanie postaci, pułapki, ruchome platformy, ptaki) działają na każdym przepisie.
- `themes.js` – motywy świata (łąka, las, pustynia, zima, miasto). `balance.js` – tabela trudności, długości, żyć, seria poziomów.
- `blocks.js` – wspólne klocki i fizyka (skok, zasięg, czas jazdy). `bot.js` – bot-tester, który „przechodzi” grę i raportuje wykonalność i czas.
- `planner.js` – fasada: `buildPlan(odpowiedzi, ziarno)`, `rebuildPlan(projekt, zmiany)`.

**Jak dodać nowy przepis:** utwórz `recipes/moj.js` z obiektem przepisu, dopisz go w `recipes/index.js` i dodaj `kind` w `KINDS`. Test kontraktowy sprawdzi go automatycznie. Nowy motyw to wpis w `THEMES`, nowy dodatek to wpis w `EXTRAS`.

**Rozgrywka:** życia i akcja `lose`, kolce i lawa, ruchome platformy, obrotowa belka, wrogowie gonią i dają się zdeptać (boss), rywale w wyścigu z pozycją na HUD, kompas do skarbów, gwiazdki (czas wzorcowy `par`), rekordy lokalne, seria 3 lub 5 poziomów z przejściami, zadania postaci z dymkami.

**Edytor:** panel „Parametry gry” przebudowuje grę z generatora, zachowując obiekty ręczne (generator znakuje własne obiekty `gen`). CLI: `node tools/make-game.mjs parkour hard 7 medium forest 3 hazards,moving plik.json`.

## Co nowego w 1.04 (lepiej obliczony generator)

- **Skoki sprawdza symulacja prawdziwej fizyki gry.** Każdy skok w parkourze jest przeliczany silnikiem (`physics.js`), z uwzględnieniem tarcia, sterowania w powietrzu i błędu człowieka (skok 0,06 s za wcześnie). Odstęp to ułamek maksymalnego, znalezionego wyszukiwaniem binarnym; trudność zmienia ten ułamek i rozmiar platform, a zapas w cm widać w podsumowaniu.
- **Naprawione błędy 1.03:** platformy parkouru były przesunięte o pół szerokości względem gracza i monet, a zasięg skoku liczył się ze wzoru przy prędkości 5,5 m/s, choć tarcie daje realnie ok. 3,5 m/s.
- **Układ bez nakładania:** platformy nie wchodzą na siebie, maleją ku końcowi, mają punkty kontrolne co 5 sztuk.
- **Teren:** start na najbardziej płaskim miejscu, obiekty tylko na łagodnych zboczach, monety w ścieżce (każda w zasięgu kroku), klucze rozłożone równomiernie, wyścig z zakrętami i prędkością ograniczoną promieniem najciaśniejszego zakrętu.
- **Limity czasu** z długości trasy i realnej prędkości (komponent `timer` = prawdziwa przegrana po czasie).
- **Kilka wariantów z jednego ziarna:** wybierany jest najlepiej oceniony. Podsumowanie pokazuje listę sprawdzeń.

## Co nowego w 1.03

- **Kreator gry (arkusz pytań)** – w zakładce Generator przycisk „Kreator gry”. Pytania: rodzaj (zbieranie, wyścig, dom, przetrwanie, parkour), trudność, długość, teren, pora dnia, muzyka, dodatki. Na końcu widać policzoną fizykę: wysokość skoku, prędkość startową, czas w powietrzu i zasięg skoku. Parkour ustawia platformy tak, by każdy odstęp mieścił się w zasięgu skoku. Ten sam numer ziarna daje tę samą grę. Przycisk „Zaskocz mnie” losuje wszystko.
- **Zwijanie „Co dalej?”** – strzałka przy tytule chowa listę, a wybór pamięta się po odświeżeniu.
- **30 nowych obiektów** – ludzie (dziecko, strażnik, robot, czarodziej, rolnik), auta (sportowe, ciężarówka, taksówka, policja, autobus, rower), budynki i ozdoby (wiatrak, chatka, sklep, szkoła, stodoła, altana, latarnia, słup, kosz, skrzynka, balon, żywopłot, kwiaty, dęby, brzozy, słoneczniki, dynia, chmura, staw). Są w bibliotece w kategoriach.
- Testy planera: fizyka skoku, zasięg, deterministyczność, odstępy parkouru, reguły zwycięstwa.

- **Intro przy starcie** – animacja: proste bryły składają się w logo KAI GAME ENGINE 1.03, a potem w mały świat z domem, drzewem i postacią. Pominąć można klikając, Enterem albo Esc.
- **Sekwencja ładowania po Play** – nakładka z prawdziwymi etapami (ładowanie obiektów, skryptów i dźwięków, przygotowanie terenu, testowanie fizyki i grawitacji, sprawdzanie zasad gry). Liczby pochodzą z projektu. Gra startuje po ostatniej linii.
- **Generator gier** – panel „Losuj nową grę” (rodzaj i ziarno; ten sam numer daje tę samą grę) oraz „Dodaj zestaw”. Rodzaje: zbieranie skarbów, wyścig, wejście do domu, przetrwanie patroli.
- **Pomocnik** – w dolnym prawym rogu. Przy pytaniu o cel pokazuje wybór rodzaju gry z przyciskami, a po teście zasad podpowiada kolejny krok.
- **Moje zestawy** – zaznaczone obiekty można zapisać jako własny zestaw (przechowywany w przeglądarce) i wstawić ponownie.
- **Historia** – zakładka „Historia i sceny” pokazuje nazwane kroki. Kliknięcie cofa projekt do wybranego kroku.
- **Sceny (częściowo)** – w zakładce „Historia i sceny” można dodawać i przełączać sceny w edytorze. Eksport zawiera scenę aktywną. Przejścia między poziomami w grze nie są jeszcze zaimplementowane.
- **Tryb nauki** – w Ustawieniach. Po dodaniu obiektu, reguły, zestawu lub Play pojawia się krótkie wyjaśnienie.
- **Test wydajności** – w zakładce Diagnostyka. Liczy obiekty, trójkąty i wywołania rysowania oraz podaje wskazówki przed eksportem.
- **Odznaki reguł** – każda reguła ma znacznik „✓ działa” albo „⚠ popraw”.

Testy: `node tests/run-tests.mjs` (51 testów, moduły bez three.js).
Build: `node tools/build.mjs` tworzy `KAI-Engine.html`.

## Sterowanie w edytorze (1.03)

- **Lewy przycisk** – zaznacza i przesuwa obiekty. Nie kręci światem.
- **Prawy przycisk** – obraca widok. **Alt + lewy** też obraca. **Środkowy** – przesuwa widok. Kółko – przybliża.
- **Przeciągnięcie na pustym miejscu** – zaznacza obiekty ramką (z Shift dokłada do zaznaczenia).
- **Podwójne kliknięcie** – płynnie przelatuje kamerą w miejsce kliknięcia.
- **WASD** – ruch kamery. **Shift** – trzy razy szybciej. Prędkość bazową ustawisz w Ustawieniach.
- **F** – przelot do zaznaczonego obiektu.
- **4, 5, 6** – wraca do zapisanego widoku. **Shift+4/5/6** – zapisuje obecny widok.
- **B** – tryb budowania (zwija prawy i dolny panel).
- Przeciągając obiekt z biblioteki, zobaczysz półprzezroczysty podgląd miejsca, w którym stanie.
- Test gry: w pasku obok Pauzy wybierz tempo 100%, 50% lub 25%.

## Biblioteka i muzyka (1.03, nowa runda)

- Lewy panel ma trzy zakładki: **Biblioteka** (domyślnie, kafelki pogrupowane w kategorie i filtr u góry), **Obiekty** (hierarchia i duplikuj/grupuj/usuń) oraz **Generator** (losowe gry i zestawy).
- Nowe obiekty: skarb, namiot, ognisko, grzyb, kwiaty, fontanna, posąg, schody, rampa, mur obronny.
- **Muzyka generowana** w Ustawieniach: cztery style (spokojna, wesoła, napięcie, przygoda) i ziarno melodii. Działa, gdy nie wybrano pliku audio. Ta sama melodia dla tego samego ziarna.

## Misje budowania i nowe obiekty (1.03, runda z misjami)

- Lewy panel otwiera się na zakładce **Misje**: poziom budowniczego (Nowicjusz, Rzemieślnik, Architekt, Mistrz świata), pasek XP i osiem zadań. Zadania zaliczają się same, gdy zrobisz daną rzecz. Po zaliczeniu pojawia się powiadomienie.
- Dziesięć nowych obiektów: studnia, palma, kaktus, bałwan, latarnia morska, zamek, brama, kryształ, łódka, stóg siana.

## Wygoda i grafika (runda 10 propozycji)

- **Schowek:** Ctrl+C kopiuje zaznaczenie, Ctrl+V wkleja je pod kursorem (z zachowaniem układu i rodziców).
- **Koło wyboru:** przytrzymaj R, przesuń mysz w stronę obiektu i puść R. Obiekt pojawi się pod kursorem.
- **Pora dnia:** suwak w Ustawieniach zmienia słońce w edytorze i w grze (ta sama formuła). Godzinę pokazuje zegar.
- **Ładna grafika:** jeden przycisk w Ustawieniach ustawia Ultra, łagodną mgłę i zachód słońca.
- **Woda:** falujący wzór na powierzchni, który przesuwa się w czasie. To nie są prawdziwe odbicia.
- **Dym:** ognisko wypuszcza obłoczki, które unoszą się i zanikają.
- **Teren:** kolory przechodzą płynnie między piaskiem, trawą, skałą i śniegiem, z lekką wariacją.

## Co nowego w 1.06
- **Kreator gry jest głównym wejściem**: przycisk „✨ Kreator gry” na górze, duża karta na ekranie startowym, domyślna zakładka „Kreator”. 21 kroków z ilustracjami, animowane przejścia, panel boczny z sekcjami, „Zaskocz mnie”, podsumowanie z fizyką i botem.
- **Parametry gry** (zakładka Kreator): wszystkie pytania jako listy i pola wyboru, przebudowa zachowuje ręcznie dodane obiekty.
- **ok. 81 nowych obiektów** (`js/shared/props-list.js`): postacie, zwierzęta, pojazdy, budynki, natura, przedmioty, meble.
- **Ludzie i zwierzęta się ruszają** (szkielet `rig`), auta mają koła z szprychami i światła, śmigła się kręcą.
- **AI i interakcje**: komponenty `brain` (wander/flee/follow/guard), `powerup`, `bouncer`, `boost`; dymki rozmów, tarcza, adaptacyjna pomoc po porażkach.
- **Dodawanie własnego obiektu**: wpis w `props-list.js` + builder w `props.js` (DSL malarza) albo `characters.js`/`vehicles.js`.

### 1.06b: porządki w interfejsie
- Pasek górny: Kreator gry (duży, podświetlony), menu Plik / Widok / Pomoc, Cofnij/Ponów, Play/Pauza/Stop. Narzędzia Zaznacz/Teren i Przesuń/Obróć/Skaluj są na scenie po lewej.
- Dolny panel startuje zwinięty (same zakładki); kliknięcie zakładki rozwija, kliknięcie aktywnej zwija.
- Jeden pomocnik „Co dalej?” (prawy dolny róg) zastąpił listę po lewej i osobnego pomocnika: postęp, porada, „Zrób to za mnie”, „Później”, wskazówka zależna od zaznaczenia, lista wszystkich kroków.

## Co nowego w 1.07
- Kreator jest głównym widokiem; reszta edytora pod przyciskiem „⚙ Zaawansowane dodatki”.
- Kreator: pomysły na start, podgląd na żywo, komentarze Kai, odsłuch muzyki, wybór menu startowego i ekranu ładowania, wiele ustawień gry, pomocnik w grze.
- +61 obiektów (142 typy), nowe postacie i pojazdy, nowy silnik muzyki (m.in. phonk), nowe intro.

## Co nowego w 1.08
- Naprawiony skręt pojazdu (D/→ skręca w prawo). Nowe: nitro (Shift), hamulec ręczny (Spacja), jazda zręcznościowa/realistyczna, opcja odwrócenia skrętu.
- Grafika: 7 stylów obrazu (naturalny, soczysty, filmowy, senny, noir, retro, zimny).
- Generator: detale otoczenia, ogródki przy domach, latarnie i ławki przy drogach, klocki zasad (punkty kontrolne, skrzynie, fale wrogów, fabuła, serca, gwiazdy), 6 nowych gotowych gier (16 pomysłów).
- Kreator: malowanie świata pędzlami (drzewa, domy, drogi, gumka), karta wyglądu obiektu (kolor, rozmiar, obrót, wariant), Doradca Kai z poprawkami jednym kliknięciem, własne zestawy, konfetti.
- Układ: 80% Kreator, a reszta pod „Zaawansowane dodatki”.

## Co nowego w 1.09
- Ludzie: twarze (białka, brwi, nos, uszy, policzki, uśmiech), 5 fryzur. Edytor postaci w karcie wyglądu.
- Auta: skręcające przednie koła, przechył na zakrętach, dym spod opon przy driftcie.
- Efekty: poświata latarni, monet i neonów, deszcz, śnieg, burza, gwiazdy i księżyc nocą, wariacje rozmiaru i odcienia drzew, domów i skał.
- Rozgrywka: misje na ekranie, sklep (B), walka wręcz (F), dzień i noc w czasie gry, wrogowie widzą dalej w nocy.
- Dźwięk: kroki, silnik zależny od prędkości, deszcz i wiatr, atak; muzyka dynamiczna reaguje na wrogów i brak czasu.
- Kai: czat po polsku (dodawanie obiektów, zmiana muzyki/stylu/pory dnia/pogody, trudność, ocena gry, wyjaśnienia). Przycisk Eksport na pasku Kreatora.
- Poprawka: rotacje obiektów z Kreatora zapisywane w stopniach (tak jak w silniku).

## 1.10

- **Kolizje**: auta, budynki, drzewa i rekwizyty są twarde (`js/runtime/solids.js`); auto odbija się, traci prędkość i trzęsie kamerą. Lekkie rzeczy (pachołki, beczki, kosze, skrzynie) przewracają się i toczą.
- **Boss w fazach**: przy 66% i 33% życia wpada w szał, rzuca falę uderzeniową (skacz!), pasek życia w HUD.
- **Zwierzęta reagują**: krowy, owce, kury, świnie, kaczki, króliki i konie uciekają, psy i koty podchodzą.
- **Peleryny** falują przy ruchu, **mokre drogi** w deszczu i burzy.
- **Dodatki gry**: minimapa (radar), wstrząs kamery i kopniak FOV przy nitro, wyskakujące punkty z combo, reflektory aut w nocy, czerwony błysk przy obrażeniach.
- **30 nowych obiektów** (`props3.js`): food truck, kiosk, bankomat, szklarnia, ul, dynie, bałwan, lodowisko, ognisko, skrzynia skarbów i inne.
- **Generator**: „Miasto z kwartałów” (siatka ulic, chodniki, przejścia), typy dróg (polna, bruk, autostrada), pory roku (wiosna, jesień, zima).
- **Centrum tworzenia** (`js/editor/hub.js`): duże menu z kafelkami i obrazkami zamiast jednego przycisku, dostępne też z paska („🏠 Centrum”).
- **Kai**: pamięć (localStorage `kai-engine.kai-mem`), głos po polsku (przycisk „Głos Kai”), komentarze do zaznaczanych obiektów, podpowiedzi co ~48 s bezczynności, ponad 10 nowych kontroli w doradcy.

## 1.11

- **Obrażenia aut** (`life.js`): wytrzymałość, dym spod maski, pęknięta szyba, ograniczona prędkość; naprawa przy garażu lub stacji.
- **Przechodnie, policja, poszukiwania**: ludzie chodzą po mieście i uciekają przed autem; potrącenie lub wypadek daje gwiazdki, radiowozy gonią gracza.
- **Burza**: błyskawice z grzmotem; wiatr kołysze drzewami (mocniej w deszczu i burzy).
- **Systemy** (`systems.js`): ekwipunek (V), interakcje (G): handel z targowaniem, kantor przy bankomacie, wędkowanie, automat, rozmowy z wyborami i zadaniem, oswajanie zwierząt jabłkiem lub chlebem; unik (C) i blok (Q); tryb przetrwania (głód) i drugi gracz na IJKL (opcje w „Zasady i misje”).

## 1.12

- **Grafika** (`visuals.js`): odbicia na autach, wodzie i mokrych drogach, smugi światła latarni, cząsteczki (iskry, pył nitro, plusk), ślady opon i stóp w śniegu, ruchome chmury, tęcza w deszczu, zorza zimą, rośliny uginają się przy graczu, pływanie, wnętrza domów (G przy drzwiach).
- **Pojazdy**: helikopter i samolot (Spacja w górę, C w dół), żaglówka płynie po wodzie.
- **Świat** (`worldplay.js`): ruch uliczny z przerwami świateł, wydarzenia (festyn złota, wyścig z czasem), umiejętności (K), mapa (M, podwójne kliknięcie to szybka podróż), niszczenie płotów i budek autem, latarka (H), kamera filmowa (Y), automatyczne dostrajanie trudności, zapisy (F6), kompan Kai z komentarzami.
- **Garaż**: przy garażu G otwiera tuning (kolor, spoiler, silnik).
- **Generator**: dzielnice (śródmieście, osiedle, przemysł, park, port), cztery regiony świata, duże miasto 5×5.
- **Kreator**: edytor muzyki z klocków, okładka i zwiastun (PNG + opis), samouczek z odznaką, szafa postaci (8 strojów), Kai: długie polecenia, test gry botem, „przed/po” i cofanie.
- **Telefon**: sterowanie dotykowe, tabela najlepszych wyników, eksport PWA (index.html, manifest.json, sw.js, icon.svg).

## 1.13

- **Grafika:** odbicia w czasie rzeczywistym (CubeCamera) na wodzie, szkle i mokrych drogach; kałuże w deszczu; cienie z latarni (3 najbliższe) i z reflektorów auta; tęcza po deszczu.
- **Tryb filmowy:** przycisk „🎞 Filmowy” – suwaki Bloom, Ziarno i winieta, Głębia ostrości (`settings.look.fx`, moduł `postfx.js`).
- **Zmienna pogoda:** reguła „Zmienna pogoda” – słońce → deszcz → burza → słońce (śnieg w zimnych stylach).
- **Fizyka:** beczki, opony i piłki po uderzeniu turlają się ze zbocza; reszta się ślizga.
- **Postać:** X – taniec, Z – machanie, Ctrl – kucanie (wolniej), wspinaczka przy ścianie; NPC machają, gdy podejdziesz.
- **Rywale:** osobowości (Agresor, Ostrożny, Figlarz) i uczenie się tempa gracza (`kai-rival:<gra>`).
- **Woda:** motorówka i łódź podwodna (Spacja w górę, C w dół), dodatek „Zatoka z łodzią podwodną” ze skarbami na dnie.
- **Wnętrza:** sklep (−30%), bank (odsetki 1% / 10 s), warsztat (naprawa, tuning) – zielone koło + G.
- **Kai:** tłumaczy błędy po ludzku z przyciskiem naprawy (`explainError`), „⚖ Balans” (`auto-balance.js`), „🤖 Auto-Kai” – drobne poprawki w tle z listą do cofnięcia.

## 1.14

- **200 nowych obiektów** (`js/shared/props4.js`): miasto, natura, rekwizyty domowe i warsztatowe, elementy gry (pułapki, rampy, bonusy, teleporty). Mają kolizje, nazwy i kolory.
- **Szlif grafiki:** miękkie cienie kontaktowe pod obiektami, naturalne zróżnicowanie kolorów roślin i skał.
- **Generator:** każda gra dostaje scenki pasujące do motywu i akcenty (`gen/vignettes.js`), a w kreatorze są nowe pytania: punkty orientacyjne, prowadzenie gracza (znaki / szlak z latarniami), wyzwania z medalami (pokazywane po wygranej) oraz 12 scenek jako dodatki.
- **Karty:** animowane ilustracje (chmury, deszcz, śnieg, gwiazdy, ogień, monety, iskry), błysk i oddychanie obrazka, pulsowanie wybranej karty.
- **Kai:** ponad 250 nowych komentarzy (`shared/kai-lines.js`): myśli o każdej karcie po najechaniu (kreator i Centrum) oraz reakcje na to, co dzieje się na ekranie (dodawanie obiektów, noc, deszcz, start i stop gry).


## 1.15 – paczka „życie, walka, budowanie i Kai+”

**Grafika:** świecące okna i dym z kominów (noc), pianka przy wodzie, księżyc ze zmiennymi fazami, spadające gwiazdy, cienie chmur po terenie, ptaki, motyle i ryby, kurz/iskry/błoto spod kół zależnie od nawierzchni (auto brudzi się w błocie), ślady stóp na piasku, odbicia w szkle i lustrach, pierścienie uderzeniowe, adaptacyjne ograniczanie ozdobników przy niskim FPS.

**Rozgrywka:** 10 drzewek rozmów z konsekwencjami (reputacja zmienia ceny), walka z combo 3 uderzeń i ciosem w plecy, rzut kamieniem lub strzał (R), crafting i budowa (T zbiera surowce, U warsztat: mury, wieże, pułapki, ognisko, grządki, farma), koń (E), towarzysz (N) walczący i leczący, scenki filmowe (pasy, napisy, filtr obrazu przy bossie), duch najlepszego przejścia, skróty w wyścigach, samouczek wygenerowany dla Twojej gry.

**Edytor i Kai (bez zewnętrznego API):** „🧭 Kai+” (następny krok, audyt spójności z naprawą, dopisz fragment, ocena okiem gracza, samouczek), „🎨 Wygląd” (7 szablonów HUD, edytor menu startowego), udostępnianie wyniku: kod, QR (własny generator `js/shared/qr.js`) i lokalna tabela znajomych.

**Nie ma jeszcze:** pełnego split-screenu, powtórki ostatnich sekund, przelotu kamery w scence startowej (są pasy i napisy), generatora miasta z obrysu.

## 1.16 – paczka „dźwięk, świat i życie”
- **Droga**: pędzel drogi tworzy jedną gładką wstęgę po terenie (próbkowanie co ~1,4 m, 7 kolumn, wygładzanie, brak zapadania w zbocza), z krawędziami i linią środkową. Ta sama wstęga służy jako **rzeka** (Kai+ → Publikacja → „Dodaj rzekę”) płynąca z najwyższego punktu w dół.
- **Skok (Spacja)**: coyote time, bufor skoku, zmienna wysokość (puszczenie spacji skraca skok), dźwięk lądowania.
- **Dźwięk**: pogłos per strefa, kroki wg powierzchni, silniki per pojazd z biegami i turbo, grzmoty z opóźnieniem, tło (wiatr, ptaki, świerszcze, kapanie), głosy postaci, motywy miejsc, muzyka warstwowa, melodie z nastroju.
- **Świat**: niszczenie obiektów, rozprzestrzeniający się ogień, magia żywiołów (1–4), pochylanie ciała do terenu, dalekie góry, neony w nocy, kryształy w jaskiniach, dłuższe cienie o zachodzie.
- **Życie**: dzień NPC, frakcje i zakończenia, hodowla, polowanie, skradanie, walka pojazdów, loch (O), osada i handel (P).
- **Edytor (Kai+)**: Melodia, Rozmowy (DSL), Ścieżka NPC, Publikacja (opis, ikona, rzeka). Eksport ma ikonę generowaną z projektu.

## 1.17
- Kamera 3. osoby podąża za bohaterem: obraca się za kierunkiem marszu (W/A/D), a ruch myszką (przez ok. 1 s) przejmuje sterowanie kamerą. Cofanie (S) nie obraca kamery. Wyłączenie: `settings.game.camFollow = false`.

## 1.18 – nowe typy gier w kreatorze
Sześć nowych rodzajów gry (każdy z własną rozgrywką, wyglądem, muzyką i gotowym pomysłem):
- **Obóz przetrwania** (`survival`): obóz z ogniskiem, namiotami i pochodniami, zapasy do zebrania, drapieżniki gonią z bliska, serca leczą.
- **Arena fal** (`arena`): ogrodzona arena z pochodniami, wrogowie wchodzą falami (kolejna po pokonaniu poprzedniej), skok na głowę.
- **Kurier** (`courier`): paczki, przyspieszacze na trasie, po zebraniu wszystkich pojawia się baza (dwie fazy).
- **Skradanka** (`stealth`): dokumenty pod okiem strażników z latarniami, osłony, wartownicy z krótkim zasięgiem, wyjście otwiera się po zebraniu.
- **Misja ratunkowa** (`rescue`): uwięzieni w kręgach kolców, portal ewakuacyjny po uwolnieniu wszystkich.
- **Świątynia relikwii** (`relic`): relikwie strzeżone przez wirujące belki, filary, obeliski i pochodnie.
Poprawka: nocne oświetlenie latarni nie zgłasza już błędu w konsoli.

## 1.19 – dźwięk, menu i cisza w grze
- **Menu Plik/Pomoc** wysuwają się teraz nad widokiem gry (naprawiona kolejność warstw).
- **W trakcie gry** znikają nakładki edytora i Pomocnika (pasek narzędzi, „Co dalej?”, okienka). Komentarze Pomocnika są domyślnie wyłączone (włącza je `localStorage 'kai-engine.assist.chatty' = '1'`), a pytanie powitalne pojawia się tylko raz.
- **Muzyka**: nowe brzmienia (miękki bas, pady z trzech rozstrojonych fal, szarpane arpeggia, lead z delikatnym vibrato, łagodniejsza perkusja), pogłos splotowy, limiter i filtr; melodie zgodne z akordami (mocne części taktu na dźwiękach akordu, frazy 4-taktowe z oddechem i kadencją).
- **Intro**: nowy jingle (narastanie, uderzenie z akordem dzwonków, błyski) zamiast „phonk”.
- **Dźwięki wbudowane** (moneta, wygrana, drzwi, trafienie): dzwonki FM z krótkim pogłosem.

## 1.20 – żywy świat i serie poziomów
- Kreator ma nowe pytanie **„Jak bardzo ma się dziać w świecie?”**: Spokojny / Żywy (domyślnie) / Tętniący życiem. Wybory ręczne użytkownika zostają nietknięte; podnoszone są tylko ustawienia „brak” (mieszkańcy, zwierzęta, detale, dodatki, bonusy).
- Moduł `gen/live.js`: osada przy starcie (stragan, staw do łowienia lub studnia, tablica zadań, dom, ognisko), rozmówcy z własnymi dialogami i zadaniami pobocznymi (klawisz G), skrzynie, ścieżki monet z klejnotem, kupki skrzynek i beczek do rozbicia, zwierzęta do oswojenia, skoczki, pojazd do przejażdżki i biwaki. W trybie „Tętniący” wszystkiego jest dwa razy więcej.
- Domyślnie **seria 3 poziomów** o rosnącej trudności; poziomy różnią się porą dnia (południe, zachód, noc) i pogodą, jeśli nie wybrano ich ręcznie.
- Nowy komponent `npc` („Rozmowny mieszkaniec”): obiekt z tym komponentem można zagadnąć klawiszem G; mieszkańcy z kreatora (Postacie → mieszkańcy) też go dostają.
- Parkour, labirynt, arena i boss pozostają bez zmian (nie mają otwartego świata).

## 1.21
- Naprawiony „Pochwal się wynikiem”: wynik jest teraz kartą-obrazkiem (PNG) z widocznym kodem QR; przyciski Pobierz obrazek / Udostępnij / Kopiuj kod. QR po zeskanowaniu pokazuje czytelny opis wyniku i kod dla znajomego (wklejenie całego tekstu też działa). Okno końca poziomu przewija się, gdy jest długie.

## 1.22
- Style walki wrogów (komponent `archetype`): strzelec (kule, unik C / tarcza Q), szarżujący (mruga i pędzi), ciężki (fala uderzeniowa, skacz). Kreator losuje je zależnie od trudności; bossy i tryb Spokojny ich nie dostają.
- Koń do wsiadania (E) w każdej grze z terenem, towarzysz (U) domyślnie w trybie Żywy.
- Oprawa obrazu: delikatna poświata (mocniejsza nocą), ziarno przy stylach filmowych; domyślny styl „Soczysty”.
- Zapis gry: autozapis co ok. 12 s i przy końcu poziomu; menu ma „Kontynuuj”/„Nowa gra”; automatyczna zmiana jakości wznawia grę bez menu.
- Osiągnięcia (12 odznak, zapisywane w przeglądarce) i dziennik pod klawiszem J (sterowanie, wrogowie, odznaki).

## 1.23
- Instalacja jako aplikacja (PWA): przycisk w menu Pomoc, praca offline po pierwszym wczytaniu.
- Zapis i otwieranie plików projektu (.kai), także z gry HTML wyeksportowanej z KAI; przeciągnij plik na okno.
- Okno eksportu gry: tytuł, opis, kolor, ikona, napis przycisku, opcjonalny pakiet do hostingu.
- Galeria 10 gotowych gier (pierwsza karta w Centrum tworzenia), start jednym kliknięciem.
- Ekran grania na telefonie (galeria + otwieranie pliku), pełnoekranowa gra z dotykowym sterowaniem.
- Wcześniejsze wersje projektu (8 ostatnich), „Zgłoś problem” z raportem do skopiowania.
