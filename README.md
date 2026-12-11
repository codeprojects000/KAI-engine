# KAI Game Engine 1.23

Edytor i silnik gier 3D w przeglądarce, z kreatorem gier. **Cała aplikacja to jeden plik HTML: `index.html`** (z intro KAI Engine). Pozostałe pliki są dodatkami: instalacja jako aplikacja i praca offline.

## Co potrafi

- **Kreator gier**: wybierasz pomysł, a KAI buduje całą grę (teren, wrogowie, mieszkańcy z rozmowami, zadania, muzyka, seria 3 poziomów).
- **Galeria**: 10 gotowych gier do uruchomienia jednym kliknięciem.
- **Edytor**: obiekty, teren, logika „gdy → wtedy”, własne ścieżki, dialogi, muzyka z klocków.
- **Walka i ruch**: atak z combo (F), łuk (R), blok (Q), unik (C), koń (E), towarzysz (U), pojazdy.
- **Pliki**: zapis projektu do `.kai`, otwieranie projektów i gier, eksport gry do jednego HTML z własnym ekranem startowym.
- **Telefon**: ekran grania z galerią i sterowaniem dotykiem.
- **Bezpieczeństwo pracy**: cofnij/ponów, autozapis, 8 wcześniejszych wersji, raport o błędzie.

## Pliki w repozytorium

| Plik | Do czego |
|---|---|
| `index.html` | cała aplikacja (jedyny wymagany plik) |
| `manifest.webmanifest`, `icon-192.png`, `icon-512.png` | instalacja jako aplikacja (opcjonalne) |
| `sw.js` | praca offline (opcjonalne) |
| `source/` | kod źródłowy i testy, potrzebne tylko do rozwijania KAI |
| `LICENSE` | licencja MIT |

Bez plików opcjonalnych `index.html` działa tak samo, tylko bez instalacji i pracy offline.

## Publikacja na GitHub Pages

1. Utwórz repozytorium i wgraj do niego całą zawartość tego folderu.
2. Settings → Pages → **Deploy from a branch** → gałąź **main**, folder **/ (root)** → Save.
3. Po minucie aplikacja jest pod `https://TWOJA-NAZWA.github.io/NAZWA-REPOZYTORIUM/`.
4. Na komputerze lub telefonie wybierz w KAI menu **Pomoc → Zainstaluj aplikację** (albo ikonę instalacji w pasku adresu przeglądarki).

`index.html` można też otworzyć dwuklikiem z dysku. Do wczytania three.js potrzebny jest internet (po instalacji aplikacji kolejne uruchomienia działają offline).

## Sterowanie w grze

WASD / strzałki: ruch · Spacja: skok · Mysz: kamera · F: atak · R: łuk · Q: blok · C: unik · E: wsiądź · U: towarzysz · G: rozmowa · V: plecak · M: mapa · J: dziennik · Esc: pauza. Na telefonie: joystick i przyciski na ekranie.

## Rozwój

```bash
cd source
npm install
npm test            # testy
npm run build       # składa KAI-Engine.html i kopiuje go jako ../index.html
```
Historia zmian: `source/CHANGELOG.md`.
