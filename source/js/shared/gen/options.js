// Opcje kreatora: bohaterowie, kolory, pojazdy, przeciwnicy, pogoda, życia. Każda opcja ma etykietę, opis i klucz ilustracji.
export const HEROES = [
  { id: 'person', label: 'Podróżnik', hint: 'Zwykły bohater' }, { id: 'kid', label: 'Dzieciak', hint: 'Mały i zwinny' },
  { id: 'knight', label: 'Rycerz', hint: 'W zbroi, z mieczem' }, { id: 'astronaut', label: 'Astronauta', hint: 'W skafandrze' },
  { id: 'ninja', label: 'Ninja', hint: 'Cały na czarno' }, { id: 'pirate', label: 'Pirat', hint: 'Z opaską i kapeluszem' },
  { id: 'doctor', label: 'Lekarz', hint: 'W kitlu' }, { id: 'chef', label: 'Kucharz', hint: 'W czapie' },
  { id: 'policeman', label: 'Policjant', hint: 'W mundurze' }, { id: 'king', label: 'Król', hint: 'W koronie i płaszczu' },
  { id: 'wizard', label: 'Czarodziej', hint: 'W szacie i kapeluszu' }, { id: 'robot', label: 'Robot', hint: 'Metalowy' },
  { id: 'soldier', label: 'Żołnierz', hint: 'W hełmie i moro' }, { id: 'firefighter', label: 'Strażak', hint: 'Czerwony, z hełmem' },
  { id: 'scientist', label: 'Naukowiec', hint: 'W białym fartuchu' }, { id: 'vampire', label: 'Wampir', hint: 'Blady, w pelerynie' },
  { id: 'princess', label: 'Księżniczka', hint: 'W sukni i koronie' }, { id: 'cowboy', label: 'Kowboj', hint: 'W kapeluszu' },
  { id: 'mechanic', label: 'Mechanik', hint: 'W ogrodniczkach' }, { id: 'viking', label: 'Wiking', hint: 'Z brodą i hełmem' }
];
export const HERO_COLORS = [
  { id: '#3c6fd1', label: 'Niebieski' }, { id: '#d94a3a', label: 'Czerwony' }, { id: '#3d8b3d', label: 'Zielony' }, { id: '#f2c12e', label: 'Żółty' },
  { id: '#7a5fa8', label: 'Fioletowy' }, { id: '#ff8c1a', label: 'Pomarańczowy' }, { id: '#25252b', label: 'Czarny' }, { id: '#f4f4f4', label: 'Biały' }
];
export const VEHICLES = [
  { id: 'car', label: 'Samochód miejski', hint: 'Zwrotny i szybki' }, { id: 'sportcar', label: 'Sportowy', hint: 'Niski, z spoilerem' },
  { id: 'racecar', label: 'Bolid', hint: 'Ze skrzydłami' }, { id: 'suv', label: 'SUV', hint: 'Wysoki i duży' },
  { id: 'jeep', label: 'Jeep', hint: 'Terenowy' }, { id: 'pickup', label: 'Pickup', hint: 'Z paką' },
  { id: 'taxi', label: 'Taksówka', hint: 'Żółta, w szachownicę' }, { id: 'police', label: 'Radiowóz', hint: 'Z kogutami' },
  { id: 'monstertruck', label: 'Monster truck', hint: 'Wielkie koła' }, { id: 'scooter', label: 'Skuter', hint: 'Mały i zwinny' },
  { id: 'icecreamtruck', label: 'Wóz z lodami', hint: 'Śmieszny i wolny' }, { id: 'limo', label: 'Limuzyna', hint: 'Bardzo długa' }
];
export const ENEMIES = [
  { id: 'guard', label: 'Strażnicy', hint: 'Klasyczni' }, { id: 'zombie', label: 'Zombie', hint: 'Zielone i powolne' },
  { id: 'skeleton', label: 'Szkielety', hint: 'Białe kości' }, { id: 'robot', label: 'Roboty', hint: 'Z czerwoną anteną' },
  { id: 'ninja', label: 'Ninja', hint: 'Cisi i czarni' }, { id: 'knight', label: 'Rycerze', hint: 'W zbrojach' }, { id: 'pirate', label: 'Piraci', hint: 'Z opaskami' },
  { id: 'vampire', label: 'Wampiry', hint: 'Bladzi i szybcy' }, { id: 'viking', label: 'Wikingowie', hint: 'Z brodami' }, { id: 'soldier', label: 'Żołnierze', hint: 'W mundurach' }
];
export const WEATHER = [
  { id: 'clear', label: 'Słonecznie', hint: 'Daleki widok', fog: 0 }, { id: 'rain', label: 'Deszcz', hint: 'Krople i mokra aura', fog: 1.6, precip: 'rain' }, { id: 'snow', label: 'Śnieg', hint: 'Płatki w powietrzu', fog: 1.3, precip: 'snow' }, { id: 'storm', label: 'Burza', hint: 'Ulewa i ciemno', fog: 2.4, precip: 'storm' }, { id: 'haze', label: 'Lekka mgiełka', hint: 'Klimatyczna dal', fog: 2.2 }, { id: 'fog', label: 'Gęsta mgła', hint: 'Widać tylko blisko', fog: 5 }
];
export const LIVES_OPTIONS = [
  { id: 'auto', label: 'Dobierz automatycznie', hint: 'Zależnie od rodzaju i trudności' }, { id: 'inf', label: 'Bez limitu', hint: 'Giniesz bez kary' },
  { id: '3', label: '3 życia', hint: 'Wyzwanie' }, { id: '5', label: '5 żyć', hint: 'Zrównoważone' }, { id: '7', label: '7 żyć', hint: 'Wyrozumiałe' }
];
