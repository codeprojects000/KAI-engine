// Dialogi i zadania postaci składane z szablonów (bez AI). Wybór zależy od ziarna.
export const QUESTS = [
  { npc: 'farmer', npcName: 'Rolnik', item: 'pumpkin', itemName: 'Zgubiona dynia', ask: 'Cześć! Zgubiłem największą dynię w okolicy. Znajdziesz ją dla mnie?', thanks: 'Moja dynia! Dziękuję, oto nagroda.' },
  { npc: 'wizard', npcName: 'Czarodziej', item: 'crystal', itemName: 'Magiczny kryształ', ask: 'Kryształ mocy wypadł mi z torby. Przynieś go, a nagrodzę cię.', thanks: 'Kryształ znowu świeci! Weź tę nagrodę.' },
  { npc: 'kid', npcName: 'Dziecko', item: 'balloon', itemName: 'Uciekający balon', ask: 'Mój balon odfrunął! Złapiesz go dla mnie?', thanks: 'Hura, mam balon! Dziękuję!' },
  { npc: 'guard', npcName: 'Strażnik', item: 'chest', itemName: 'Skradziona skrzynia', ask: 'Złodzieje porzucili skrzynię gdzieś w okolicy. Odnajdź ją.', thanks: 'Dobra robota! Miasto jest ci wdzięczne.' }
];
export function pickQuest(rng) { return QUESTS[Math.floor(rng() * QUESTS.length)]; }

// Komunikaty startowe zależne od rodzaju gry.
export const INTRO = {
  collect: (n) => `Zbierz ${n} monet!`,
  race: () => 'Start wyścigu! Dojedź pierwszy do mety.',
  house: () => 'Znajdź klucze i drzwi do domu.',
  defend: (s) => `Przetrwaj ${s} sekund. Uciekaj przed strażnikami!`,
  parkour: () => 'Przeskocz platformy do mety!',
  maze: () => 'Znajdź wyjście z labiryntu!',
  hunt: (n) => `Odnajdź ${n} skarbów. Strzałka pokaże drogę.`,
  escape: () => 'Biegnij do mety! Coś cię goni.',
  survival: (n) => `Zbierz ${n} zapasów do obozu. Uważaj na drapieżniki, ognisko to bezpieczna baza.`,
  arena: (n) => `Arena: ${n} fal wrogów. Skacz im na głowy!`,
  courier: (n) => `Zbierz ${n} paczek, potem wróć do bazy. Przyspieszacze skracają drogę.`,
  stealth: (n) => `Wykradnij ${n} dokumentów. Omijaj latarnie strażników!`,
  rescue: (n) => `Uwolnij ${n} uwięzionych. Ich cele otaczają kolce.`,
  relic: (n) => `Zdobądź ${n} relikwii. Przeskakuj wirujące belki!`,
  boss: (n) => `Pokonaj strażnika: skocz mu na głowę ${n} razy!`
};
