// Emberwood: every tuning number and colour in one place.
// The world is 2400x1500; the camera shows a 1280x720 window of it and follows the player,
// so danger has to walk into view before it can reach you.
export const WORLD = { width: 2400, height: 1500 };
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;

export const DAY_LENGTH = 75; // seconds of daylight per day
export const NIGHT_LENGTH = 60; // seconds of night per day
export const DAY_FRACTION = DAY_LENGTH / (DAY_LENGTH + NIGHT_LENGTH);

export const PLAYER = {
  radius: 20,
  speed: 270,
  reach: 105, // gather / swing range
  swingArc: 1.9, // radians, centred on the aim direction
  invulnerable: 0.9,
  swingTime: 0.4, // seconds between gathers / swings
  maxHealth: 100,
  maxHunger: 100,
  maxWarmth: 100,
};

export const NEEDS = {
  hungerDay: 0.55, // hunger lost per second in daylight
  hungerNight: 0.75,
  starveHealth: 4, // health lost per second while hunger is 0
  warmthNightDrain: 1.4, // warmth lost per second at night, away from fire
  warmthFireGain: 7, // warmth regained per second near a lit fire
  freezeHealth: 3, // health lost per second while warmth is 0
  wolfBite: 18,
};

// What a node gives, per hit, and how many hits it takes.
export const NODES = {
  tree: { hits: 3, yield: { wood: 1 }, respawn: 'dawn' },
  rock: { hits: 2, yield: { stone: 1 }, respawn: 'dawn' },
  bush: { hits: 1, yield: { berries: 2 }, respawn: 40 },
  grass: { hits: 1, yield: { fibre: 1 }, respawn: 25 },
};
export const NODE_COUNTS = { tree: 40, rock: 18, bush: 20, grass: 28 };

export const WOLF = {
  radius: 22,
  hp: 2,
  speed: 175,
  speedRain: 195,
  damage: 18,
  attackCooldown: 1.2,
  spawnInterval: 9,
  maxAtOnce: 6,
  fireRepel: 185, // wolves will not step inside this radius of a lit fire
  meatDrop: 1,
};

export const FIRE = {
  fuelMax: 60, // seconds a fresh campfire burns
  feedWood: 2, // wood spent per feed
  feedFuel: 30, // seconds gained per feed
  lightRadius: 270,
  warmthRadius: 230,
  rainBurn: 2, // fuel drains this many times faster in rain
};

export const LANTERN = { radius: 150, torchBonus: 95 };

// Recipes, in the order the HUD lists them. `nearFire` means the recipe only
// works while the player stands close to a lit campfire.
export const RECIPES = [
  { key: '1', id: 'campfire', name: 'Campfire', cost: { wood: 6, stone: 3 }, nearFire: false, once: false },
  { key: '2', id: 'torch', name: 'Torch', cost: { wood: 3, fibre: 2 }, nearFire: false, once: true },
  { key: '3', id: 'meal', name: 'Berry Meal', cost: { berries: 3 }, nearFire: false, once: false },
  { key: '4', id: 'cook', name: 'Cook Meat', cost: { meat: 1 }, nearFire: true, once: false },
  { key: '5', id: 'fence', name: 'Wood Fence', cost: { wood: 5 }, nearFire: false, once: false },
  { key: '6', id: 'spear', name: 'Wooden Spear', cost: { wood: 4, stone: 2 }, nearFire: false, once: true },
];
export const BERRY_SNACK = { berries: 1, hunger: 12 }; // Q: eat one berry raw

export const SCORE = { day: 500, gather: 10, craft: 25, wolf: 50, meal: 15 };

export const PALETTE = {
  grassDay: '#5d8a4a',
  grassNight: '#1d2f22',
  grassDusk: '#4a6b3f',
  dirt: '#6b543a',
  water: '#3f6d8e',
  tree: '#2e5d33',
  treeTrunk: '#5a3d24',
  rock: '#8d8d94',
  bush: '#3f7a3a',
  berry: '#c94f6d',
  grassTuft: '#a8b545',
  player: '#e8b64c',
  playerCoat: '#b4552d',
  wolf: '#5a5f6e',
  wolfEye: '#ff5a4e',
  fire: '#ff9a2e',
  fireCore: '#ffd23e',
  fence: '#8a6a42',
  panel: 'rgba(16, 20, 16, 0.82)',
  panelEdge: '#d8c08a',
  text: '#f2ead8',
  muted: '#b8ac8e',
  good: '#8fd07a',
  bad: '#ff6b5e',
  warn: '#ffc44d',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const BEST_KEY = 'emberwood.best';
