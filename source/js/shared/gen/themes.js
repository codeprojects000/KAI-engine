// Motywy świata: jeden wybór ustawia teren, niebo, mgłę, dekoracje i kolory platform.
// ground: indeks palety terenu (null = automatyczny kolor zależny od wysokości). time: domyślna pora, gdy nie wybrano innej.
export const THEMES = {
  meadow: { label: 'Łąka', place: 'plains', ground: null, fog: { enabled: true, density: 0.005, color: '#b9d8ea' }, decor: ['tree', 'bush', 'flower', 'sunflower', 'rock'], rocks: ['rock', 'bush'], platform: ['#8aa0b8', '#6f8f5c'], wall: '#6f8f5c', buildings: ['hut', 'shop', 'windmill', 'farm'], sky: 0.4 },
  forest: { label: 'Las', place: 'hills', ground: null, fog: { enabled: true, density: 0.012, color: '#9fbfa0' }, decor: ['oak', 'birch', 'pine', 'mushroom', 'bush'], rocks: ['rock', 'mushroom'], platform: ['#7a5a3a', '#4f7a3a'], wall: '#3f6b35', buildings: ['hut', 'tent', 'campfire'], sky: 0.38 },
  desert: { label: 'Pustynia', place: 'plains', ground: 1, fog: { enabled: true, density: 0.006, color: '#f0d9a8' }, decor: ['cactus', 'palm', 'rock', 'hay'], rocks: ['rock', 'cactus'], platform: ['#d8c27a', '#b8955a'], wall: '#c9a96a', buildings: ['tent', 'well', 'hut'], sky: 0.55 },
  winter: { label: 'Zima', place: 'hills', ground: 3, fog: { enabled: true, density: 0.01, color: '#dfe9f2' }, decor: ['pine', 'snowman', 'rock', 'bush'], rocks: ['rock', 'pine'], platform: ['#cfe0ee', '#8fb4d4'], wall: '#b8d2e6', buildings: ['hut', 'tent', 'campfire'], sky: 0.45 },
  city: { label: 'Miasteczko', place: 'plains', ground: null, fog: { enabled: true, density: 0.004, color: '#c4d4e2' }, decor: ['lamp', 'bench', 'bins', 'mailbox', 'signpost', 'tree'], rocks: ['bins', 'crate', 'barrel'], platform: ['#8c8c8c', '#a8a39a'], wall: '#8c8c8c', buildings: ['shop', 'school', 'hut', 'gazebo'], sky: 0.5 }
};
export const THEME_ORDER = ['meadow', 'forest', 'desert', 'winter', 'city'];
export const themeOf = (id) => THEMES[id] || THEMES.meadow;
