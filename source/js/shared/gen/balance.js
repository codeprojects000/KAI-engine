// Tabela balansu generatora: wszystkie liczby, które wpływają na trudność i rozmiar gry, w jednym miejscu.
// Chcesz łatwiejszą grę? Zmień liczbę tutaj, nie szukaj jej w kodzie przepisów.

// frac: jaką część maksymalnego bezpiecznego odstępu wykorzystuje skok (większa = trudniej).
// slackFactor: ile razy dłużej niż idealne przejście trwa limit czasu.
// rival: ułamek prędkości auta, jaką jadą rywale. chase: ułamek realnej prędkości gracza, jaką biegnie goniący wróg.
export const DIFFICULTY = {
  easy: { label: 'Łatwa', jump: 1.6, speed: 5.5, frac: 0.4, coins: 10, patrols: 2, patrolSpeed: 1.6, patrolR: 3, platform: 3.6, carSpeed: 18, keys: 2, timer: 90, slackFactor: 3, rivals: 2, rival: 0.55, chase: 0.55, chasers: 1, boss: 3, traps: 3, chests: 5 },
  normal: { label: 'Średnia', jump: 1.9, speed: 5.5, frac: 0.62, coins: 12, patrols: 3, patrolSpeed: 2.5, patrolR: 4, platform: 3.0, carSpeed: 24, keys: 3, timer: 60, slackFactor: 2.1, rivals: 3, rival: 0.72, chase: 0.72, chasers: 2, boss: 4, traps: 5, chests: 7 },
  hard: { label: 'Trudna', jump: 2.2, speed: 6.2, frac: 0.82, coins: 16, patrols: 4, patrolSpeed: 3.5, patrolR: 5, platform: 2.4, carSpeed: 30, keys: 4, timer: 40, slackFactor: 1.55, rivals: 4, rival: 0.88, chase: 0.86, chasers: 3, boss: 5, traps: 8, chests: 9 }
};
export const DIFF_ORDER = ['easy', 'normal', 'hard'];

export const LENGTHS = {
  short: { label: 'Krótka', n: 8, radius: 18, points: 8, scale: 0.75, maze: 6 },
  medium: { label: 'Średnia', n: 12, radius: 26, points: 12, scale: 1, maze: 9 },
  long: { label: 'Długa', n: 18, radius: 34, points: 16, scale: 1.35, maze: 12 }
};

// Żyć na grę: [łatwa, średnia, trudna]. 0 = bez limitu (upadek tylko cofa do startu).
export const LIVES = { collect: [0, 0, 0], race: [0, 0, 0], house: [0, 0, 0], defend: [5, 4, 3], parkour: [0, 5, 3], maze: [0, 0, 0], hunt: [0, 0, 0], escape: [5, 4, 3], boss: [6, 5, 4], survival: [0, 5, 4], arena: [5, 4, 3], courier: [0, 0, 0], stealth: [4, 3, 2], rescue: [5, 4, 3], relic: [0, 5, 3] };
export const livesFor = (kind, diff) => (LIVES[kind] || [0, 0, 0])[Math.max(0, DIFF_ORDER.indexOf(diff))] || 0;

// Drabinka trudności dla serii poziomów: zależy od wybranej trudności bazowej.
export const LADDER = {
  easy: ['easy', 'easy', 'normal', 'normal', 'hard'],
  normal: ['easy', 'normal', 'normal', 'hard', 'hard'],
  hard: ['normal', 'hard', 'hard', 'hard', 'hard']
};

export const PLACES = { plains: 'Łąka', hills: 'Pagórki', mountains: 'Góry', valleys: 'Doliny' };
export const TIMES = { morning: { label: 'Poranek', time: 0.3 }, noon: { label: 'Południe', time: 0.5 }, sunset: { label: 'Zachód słońca', time: 0.72 }, night: { label: 'Noc', time: 0.95 }, cycle: { label: 'Dzień i noc (płynnie)', time: 0.3, cycle: true } };
export const MUSIC_BY_KIND = { collect: 'calm', race: 'adventure', house: 'happy', defend: 'tense', parkour: 'happy', maze: 'tense', hunt: 'adventure', escape: 'tense', boss: 'tense', survival: 'tense', arena: 'epic', courier: 'happy', stealth: 'tense', rescue: 'adventure', relic: 'adventure' };
export const MUSIC_LABELS = { auto: 'Dobierz do gry', calm: 'Spokojna', happy: 'Wesoła', tense: 'Napięcie', adventure: 'Przygoda', phonk: 'Phonk', synthwave: 'Synthwave', chiptune: 'Chiptune 8-bit', epic: 'Epicka', lofi: 'Lo-fi chill', techno: 'Techno', horror: 'Horror', none: 'Brak muzyki' };
export const LEVEL_OPTIONS = { 1: 'Jeden poziom', 3: 'Seria 3 poziomów', 5: 'Seria 5 poziomów' };
