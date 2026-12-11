// Domyślne kolizje (1.09b): auta, budynki, drzewa i rekwizyty nie przenikają się, a drobne rzeczy da się przewrócić.
const list = (s) => new Set(s.split(' '));
const FULL = list('statuehorse obelisk2 clocktower archway gatehouse subway busshelter dumpster2 forklift scaffolding concretemixer portaloo cranehook cinemasign foodtruck kebabstand icecreamcart flowerkiosk bookstall kioskmini oak2 baobab giantmushroom boulder2 cliff dune haystack waterfall wardrobe fridge stove bathtub piano forge workbench kayak catapult campingtent bridgearch roundabout house hut shop school farm castle castle2 tower church firestation cafe garage gasstation hospital warehouse apartment kiosk windmill lighthouse container pool billboard statue fountain well gazebo pillar wall fence hedge bench phonebooth busstop vending arcade dumpster boulder rock pyramid obelisk totem crane carousel ferriswheel watchtower radiotower igloo volcano treehouse mushroomhouse throne anvil piano sofa table bookshelf bed marketstall haycart foodtruck newsstand atm tvtower fountain2 greenhouse beehive compost hotdogstand speaker picnictable radarstation chest2 parkbin hay vendingcart barrier satellite solarpanel windturbine ufo tent hut cannon rocket coffin tombstone');
const VEH = list('motorboat submarine car sportcar truck police bus taxi suv pickup van ambulance firetruck tractor jeep racecar monstertruck limo icecreamtruck tram scooter motorcycle bike boat sailboat');
const THIN = list('birch2 willow2 cypress2 palm2 bamboo autumntree frozenpine neonbar pizzasign hotelsign solarlamp bollard parkingmeter streetmirror bannerpole stoplightpole flagpole lighthouselamp taxistand newsbox postbox cafechair2 cafetable parasol2 floorlamp rosebush sunflower2 lantern2 cityplanter crosswalksign trashcan2 tree oak birch pine palm willow cypress pinesnow cactus lamp lamppost2 trafficlight signpost sign stump log');
const KNOCK = list('barrelwood cratestack2 cratestack sacks logpile haybale rainbarrel wheelbarrow tirewall bikeshare mailboxrow pallet walllamp birdhouse2 phonebox2 portaloo2 plantpot trafficcone barrel barrelstack bins crate hydrant tires scarecrow mailbox beachball flowerbed');

// Zwraca { mode, shrink } albo null, gdy obiekt nie ma być twardy.
export function solidMode(type) {
  if (KNOCK.has(type)) return { mode: 'knock', shrink: 0.9 };
  if (VEH.has(type)) return { mode: 'solid', shrink: 0.92 };
  if (THIN.has(type)) return { mode: 'solid', shrink: 0.18 };
  if (FULL.has(type)) return { mode: 'solid', shrink: 0.95 };
  return null;
}
export function shrinkBox(b, k) {
  const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2, hx = (b.maxX - b.minX) / 2 * k, hz = (b.maxZ - b.minZ) / 2 * k;
  return { minX: cx - hx, maxX: cx + hx, minY: b.minY, maxY: b.maxY, minZ: cz - hz, maxZ: cz + hz };
}
