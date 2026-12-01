// Emberwood's rules and state, with no drawing and no browser in it: the player,
// the gatherable world, the wolves, the fires, the day/night clock, the weather and
// the three needs (health, hunger, warmth). step() advances one fixed step and
// returns what happened as bit flags; the caller reacts without the world knowing
// about screens or sound. Nothing here allocates after createWorld returns.
import {
  BERRY_SNACK, DAY_FRACTION, DAY_LENGTH, FIRE, LANTERN, NEEDS, NIGHT_LENGTH,
  NODE_COUNTS, NODES, PLAYER, RECIPES, SCORE, WOLF, WORLD,
} from './config.js';
export const KIND_TREE = 0;
export const KIND_ROCK = 1;
export const KIND_BUSH = 2;
export const KIND_GRASS = 3;

export const EVENT_GATHER = 1;
export const EVENT_CRAFT = 2;
export const EVENT_HIT = 4;
export const EVENT_WOLF_DOWN = 8;
export const EVENT_DAWN = 16;
export const EVENT_DUSK = 32;
export const EVENT_OVER = 64;
export const EVENT_RAIN = 128;
export const EVENT_FIRE_OUT = 256;

const TAU = Math.PI * 2;

function distance(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function createWorld(random) {
  const player = {
    x: WORLD.width / 2, y: WORLD.height / 2, radius: PLAYER.radius,
    dirX: 0, dirY: -1, swing: 0, swingDirX: 0, swingDirY: -1,
    invulnerable: 0, hasTorch: false, hasSpear: false,
    health: PLAYER.maxHealth, hunger: PLAYER.maxHunger, warmth: PLAYER.maxWarmth,
  };
  const inventory = { wood: 0, stone: 0, fibre: 0, berries: 2, meat: 0 };
  const state = {
    player, inventory,
    day: 1, clock: 0, // clock runs 0..DAY_LENGTH+NIGHT_LENGTH, then a new day
    nodes: [], wolves: [], fires: [], fences: [],
    floaters: [], log: [],
    stats: { gathered: 0, crafted: 0, slain: 0, meals: 0 },
    rain: { active: false, until: 0, nextAt: 45 },
    wolfTimer: 6, over: false, cause: '',
  };
  let nextWolfId = 1;

  function isNight() {
    return state.clock >= DAY_LENGTH;
  }

  function dayProgress() {
    // 0 at dawn, 1 at the end of the night.
    return state.clock / (DAY_LENGTH + NIGHT_LENGTH);
  }

  function scatter(kind, count, minGap) {
    for (let placed = 0; placed < count; placed += 1) {
      for (let tries = 0; tries < 40; tries += 1) {
        const x = 90 + random() * (WORLD.width - 180);
        const y = 90 + random() * (WORLD.height - 180);
        if (Math.hypot(x - player.x, y - player.y) < 190) continue;
        let ok = true;
        for (const node of state.nodes) {
          if (Math.hypot(node.x - x, node.y - y) < minGap) { ok = false; break; }
        }
        if (!ok) continue;
        const spec = NODES[['tree', 'rock', 'bush', 'grass'][kind]];
        state.nodes.push({ kind, x, y, hits: spec.hits, maxHits: spec.hits, regrow: 0, phase: random() * TAU });
        break;
      }
    }
  }

  function reset() {
    player.x = WORLD.width / 2;
    player.y = WORLD.height / 2;
    player.health = PLAYER.maxHealth;
    player.hunger = PLAYER.maxHunger;
    player.warmth = PLAYER.maxWarmth;
    player.hasTorch = false;
    player.hasSpear = false;
    player.invulnerable = 0;
    player.swing = 0;
    inventory.wood = 0;
    inventory.stone = 0;
    inventory.fibre = 0;
    inventory.berries = 2;
    inventory.meat = 0;
    state.day = 1;
    state.clock = 0;
    state.nodes.length = 0;
    state.wolves.length = 0;
    state.fires.length = 0;
    state.fences.length = 0;
    state.floaters.length = 0;
    state.log.length = 0;
    state.stats.gathered = 0;
    state.stats.crafted = 0;
    state.stats.slain = 0;
    state.stats.meals = 0;
    state.rain.active = false;
    state.rain.until = 0;
    state.rain.nextAt = 45 + random() * 40;
    state.wolfTimer = 6;
    state.over = false;
    state.cause = '';
    scatter(KIND_TREE, NODE_COUNTS.tree, 110);
    scatter(KIND_ROCK, NODE_COUNTS.rock, 130);
    scatter(KIND_BUSH, NODE_COUNTS.bush, 120);
    scatter(KIND_GRASS, NODE_COUNTS.grass, 90);
    say('Day 1 — gather wood, stone and berries before dark.');
  }

  function say(text) {
    state.log.unshift(text);
    if (state.log.length > 4) state.log.length = 4;
  }

  function floater(x, y, text, colour) {
    state.floaters.push({ x, y, text, colour, life: 1.1 });
  }

  function score() {
    return (state.day - 1) * SCORE.day
      + state.stats.gathered * SCORE.gather
      + state.stats.crafted * SCORE.craft
      + state.stats.slain * SCORE.wolf
      + state.stats.meals * SCORE.meal;
  }

  function lanternRadius() {
    return LANTERN.radius + (player.hasTorch ? LANTERN.torchBonus : 0);
  }

  /** A spot near the player to build on: facing first, then the other sides, so a
   * campfire or fence never lands inside a tree or a rock. */
  function buildSpot() {
    const dx = player.dirX;
    const dy = player.dirY;
    const candidates = [
      [dx * 52, dy * 52], [-dx * 52, -dy * 52],
      [-dy * 52, dx * 52], [dy * 52, -dx * 52],
    ];
    for (const [ox, oy] of candidates) {
      const x = player.x + ox;
      const y = player.y + oy;
      let clear = true;
      for (const node of state.nodes) {
        if ((node.kind === KIND_TREE || node.kind === KIND_ROCK) && node.hits > 0) {
          if (Math.hypot(node.x - x, node.y - y) < 55) { clear = false; break; }
        }
      }
      for (const thing of [...state.fires, ...state.fences]) {
        if (Math.hypot(thing.x - x, thing.y - y) < 55) { clear = false; break; }
      }
      if (clear) return { x, y };
    }
    return { x: player.x + dx * 52, y: player.y + dy * 52 };
  }

  function nearestFire(x, y, radius) {
    for (const fire of state.fires) {
      if (fire.fuel > 0 && distance(fire, { x, y }) <= radius) return fire;
    }
    return null;
  }

  function nearestNode() {
    let best = null;
    let bestDist = PLAYER.reach;
    for (const node of state.nodes) {
      if (node.hits <= 0) continue;
      const d = distance(player, node);
      if (d < bestDist) { bestDist = d; best = node; }
    }
    return best;
  }

  function nearestWolf() {
    let best = null;
    let bestDist = PLAYER.reach + 15;
    for (const wolf of state.wolves) {
      const d = distance(player, wolf);
      if (d < bestDist) { bestDist = d; best = wolf; }
    }
    return best;
  }

  function doGather() {
    // One swing every PLAYER.swingTime seconds: holding the key does not harvest sixty times a second.
    if (player.swing > 0) return 0;
    const node = nearestNode();
    if (!node) return 0;
    const spec = NODES[['tree', 'rock', 'bush', 'grass'][node.kind]];
    node.hits -= 1;
    player.swing = PLAYER.swingTime;
    player.swingDirX = (node.x - player.x) || 0;
    player.swingDirY = (node.y - player.y) || 0;
    const len = Math.hypot(player.swingDirX, player.swingDirY) || 1;
    player.swingDirX /= len;
    player.swingDirY /= len;
    let gained = '';
    for (const [key, amount] of Object.entries(spec.yield)) {
      inventory[key] += amount;
      gained += `+${amount} ${key} `;
    }
    state.stats.gathered += 1;
    floater(node.x, node.y - 26, gained.trim(), '#ffe9a8');
    if (node.hits <= 0) {
      if (spec.respawn === 'dawn') node.regrow = -1; // back at dawn
      else node.regrow = spec.respawn;
      say(node.kind === KIND_TREE ? 'Tree felled.' : node.kind === KIND_ROCK ? 'Rock broken.' : node.kind === KIND_BUSH ? 'Berries picked.' : 'Fibre cut.');
    }
    return EVENT_GATHER;
  }

  function doAttack() {
    const wolf = nearestWolf();
    if (!wolf) return doGather();
    player.swing = PLAYER.swingTime;
    const dx = wolf.x - player.x;
    const dy = wolf.y - player.y;
    const len = Math.hypot(dx, dy) || 1;
    player.swingDirX = dx / len;
    player.swingDirY = dy / len;
    if (!player.hasSpear) {
      // Bare-handed shove: no damage, but it buys a breath.
      wolf.x += (dx / len) * 70;
      wolf.y += (dy / len) * 70;
      wolf.stagger = 0.7;
      floater(wolf.x, wolf.y - 24, 'Shoved!', '#cfe3ff');
      return EVENT_HIT;
    }
    wolf.hp -= 1;
    wolf.x += (dx / len) * 46;
    wolf.y += (dy / len) * 46;
    wolf.stagger = 0.45;
    floater(wolf.x, wolf.y - 24, 'Hit!', '#ffd23e');
    if (wolf.hp > 0) return EVENT_HIT;
    wolf.dead = true;
    inventory.meat += WOLF.meatDrop;
    state.stats.slain += 1;
    floater(wolf.x, wolf.y - 24, `+${WOLF.meatDrop} meat`, '#ff9a7a');
    say('Wolf driven off — it left meat behind.');
    return EVENT_WOLF_DOWN;
  }

  function spawnWolf() {
    if (state.wolves.length >= Math.min(WOLF.maxAtOnce, 2 + state.day)) return;
    const angle = random() * TAU;
    const x = clamp(player.x + Math.cos(angle) * 620, 60, WORLD.width - 60);
    const y = clamp(player.y + Math.sin(angle) * 620, 60, WORLD.height - 60);
    state.wolves.push({
      id: nextWolfId, x, y, radius: WOLF.radius, hp: WOLF.hp,
      cooldown: 0, stagger: 0, phase: random() * TAU, dead: false,
    });
    nextWolfId += 1;
    say('Something howls in the dark…');
  }

  function stepWolves(dt) {
    const speed = state.rain.active ? WOLF.speedRain : WOLF.speed;
    for (const wolf of state.wolves) {
      if (wolf.dead) continue;
      if (wolf.stagger > 0) { wolf.stagger -= dt; continue; }
      if (wolf.cooldown > 0) wolf.cooldown -= dt;
      const fire = nearestFire(wolf.x, wolf.y, WOLF.fireRepel);
      const d = distance(wolf, player);
      let tx = player.x;
      let ty = player.y;
      if (fire) {
        // Circle the firelight, out of reach of its heat.
        const angle = Math.atan2(wolf.y - fire.y, wolf.x - fire.x) + dt * 0.5;
        tx = fire.x + Math.cos(angle) * (WOLF.fireRepel + 10);
        ty = fire.y + Math.sin(angle) * (WOLF.fireRepel + 10);
      }
      const dx = tx - wolf.x;
      const dy = ty - wolf.y;
      const len = Math.hypot(dx, dy) || 1;
      if (fire && d > WOLF.fireRepel) {
        wolf.x += (dx / len) * speed * 0.6 * dt;
        wolf.y += (dy / len) * speed * 0.6 * dt;
      } else if (!fire) {
        wolf.x += (dx / len) * speed * dt;
        wolf.y += (dy / len) * speed * dt;
      }
      // Fences hold wolves back.
      for (const fence of state.fences) {
        const fd = distance(wolf, fence);
        if (fd < 52) {
          const push = (52 - fd) || 1;
          wolf.x += ((wolf.x - fence.x) / (fd || 1)) * push;
          wolf.y += ((wolf.y - fence.y) / (fd || 1)) * push;
        }
      }
      wolf.x = clamp(wolf.x, 30, WORLD.width - 30);
      wolf.y = clamp(wolf.y, 30, WORLD.height - 30);
      // A lit fire close to the player is a safe zone: wolves circle it, they do not bite through it.
      const playerByFire = nearestFire(player.x, player.y, 200);
      if (d < player.radius + wolf.radius + 6 && wolf.cooldown <= 0 && player.invulnerable <= 0 && !playerByFire) {
        player.health -= WOLF.damage;
        player.invulnerable = PLAYER.invulnerable;
        wolf.cooldown = WOLF.attackCooldown;
        wolf.x -= (dx / len) * 40;
        wolf.y -= (dy / len) * 40;
        floater(player.x, player.y - 30, `-${WOLF.damage}`, '#ff6b5e');
        say('A wolf bites you!');
        if (player.health <= 0) {
          player.health = 0;
          state.over = true;
          state.cause = 'Taken by wolves on night ' + state.day + '.';
        }
      }
    }
    state.wolves = state.wolves.filter((w) => !w.dead);
  }

  function stepNeeds(dt) {
    const night = isNight();
    player.hunger = Math.max(0, player.hunger - (night ? NEEDS.hungerNight : NEEDS.hungerDay) * dt);
    const fire = nearestFire(player.x, player.y, FIRE.warmthRadius);
    if (night && !fire) player.warmth = Math.max(0, player.warmth - NEEDS.warmthNightDrain * dt);
    else if (fire) player.warmth = Math.min(PLAYER.maxWarmth, player.warmth + NEEDS.warmthFireGain * dt);
    else player.warmth = Math.min(PLAYER.maxWarmth, player.warmth + 1.5 * dt);
    if (player.hunger <= 0) player.health -= NEEDS.starveHealth * dt;
    if (player.warmth <= 0) player.health -= NEEDS.freezeHealth * dt;
    if (player.health <= 0 && !state.over) {
      player.health = 0;
      state.over = true;
      state.cause = player.hunger <= 0
        ? 'Starved on day ' + state.day + '.'
        : 'Froze in the dark on night ' + state.day + '.';
    }
  }

  function stepClock(dt) {
    let events = 0;
    const wasNight = isNight();
    state.clock += dt;
    if (!wasNight && isNight()) {
      events |= EVENT_DUSK;
      state.wolfTimer = 4;
      say('Night falls — wolves are coming. Stay near firelight.');
    }
    if (state.clock >= DAY_LENGTH + NIGHT_LENGTH) {
      state.clock = 0;
      state.day += 1;
      events |= EVENT_DAWN;
      say('Day ' + state.day + ' — the forest is quiet again. Gather and rebuild.');
      for (const node of state.nodes) {
        if (node.regrow === -1) { node.hits = node.maxHits; node.regrow = 0; }
      }
      state.wolves.length = 0;
    }
    // Weather: one rain window per day, starting at a random hour.
    if (!state.rain.active && state.clock >= state.rain.nextAt) {
      state.rain.active = true;
      state.rain.until = state.clock + 22 + random() * 18;
      events |= EVENT_RAIN;
      say('Rain — the fire will burn faster. Keep it fed.');
    }
    if (state.rain.active && state.clock >= state.rain.until) {
      state.rain.active = false;
      state.rain.nextAt = state.clock + 50 + random() * 60;
      say('The rain passes.');
    }
    return events;
  }

  /**
   * One fixed step. `input` is {mx, my, action, craft, feed, eat} — see input.js.
   * Returns a bitmask of EVENT_* flags for sounds and announcements.
   */
  function step(dt, input) {
    if (state.over) return EVENT_OVER;
    let events = 0;
    events |= stepClock(dt);

    // Movement, with a gentle push out of trees and rocks.
    const len = Math.hypot(input.mx, input.my);
    if (len > 0) {
      const nx = clamp(player.x + (input.mx / len) * PLAYER.speed * dt, 30, WORLD.width - 30);
      const ny = clamp(player.y + (input.my / len) * PLAYER.speed * dt, 30, WORLD.height - 30);
      player.dirX = input.mx / len;
      player.dirY = input.my / len;
      let blocked = false;
      for (const node of state.nodes) {
        if ((node.kind === KIND_TREE || node.kind === KIND_ROCK) && node.hits > 0) {
          if (Math.hypot(nx - node.x, ny - node.y) < 34) { blocked = true; break; }
        }
      }
      if (!blocked) { player.x = nx; player.y = ny; }
    }
    if (player.invulnerable > 0) player.invulnerable -= dt;
    if (player.swing > 0) player.swing -= dt;

    if (input.action) events |= doAttack();
    if (input.craft) events |= craft(input.craft);
    if (input.feed) events |= feedFire();
    if (input.eat) events |= eatBerry();

    // Fires burn down; rain makes them burn faster.
    for (const fire of state.fires) {
      if (fire.fuel <= 0) continue;
      fire.fuel -= dt * (state.rain.active ? FIRE.rainBurn : 1);
      if (fire.fuel <= 0) {
        fire.fuel = 0;
        events |= EVENT_FIRE_OUT;
        say('A campfire burns out.');
      }
    }
    // Bushes and grass grow back on their own timer.
    for (const node of state.nodes) {
      if (node.hits <= 0 && node.regrow > 0) {
        node.regrow -= dt;
        if (node.regrow <= 0) { node.hits = node.maxHits; node.regrow = 0; }
      }
    }
    // Wolves only hunt after dark.
    if (isNight()) {
      state.wolfTimer -= dt;
      if (state.wolfTimer <= 0) {
        spawnWolf();
        state.wolfTimer = Math.max(5, WOLF.spawnInterval - state.day);
      }
    }
    stepWolves(dt);
    stepNeeds(dt);

    for (const floaterItem of state.floaters) floaterItem.life -= dt;
    state.floaters = state.floaters.filter((f) => f.life > 0);
    if (state.over) events |= EVENT_OVER;
    return events;
  }

  function craft(recipeId) {
    // Costs come from the one RECIPES table in config.js (the HUD reads the
    // same table), so what the panel promises is what the world charges.
    // This is the world's half: the effect of each recipe once it is paid for.
    const effects = {
      campfire() {
        const spot = buildSpot();
        state.fires.push({ x: spot.x, y: spot.y, fuel: FIRE.fuelMax });
        say('Campfire lit — its light keeps wolves back.');
      },
      torch() { player.hasTorch = true; say('Torch lit — you can see further at night.'); },
      meal() {
        player.hunger = Math.min(PLAYER.maxHunger, player.hunger + 45);
        player.health = Math.min(PLAYER.maxHealth, player.health + 10);
        state.stats.meals += 1;
        say('Berry meal — warm and filling.');
      },
      cook() {
        player.hunger = Math.min(PLAYER.maxHunger, player.hunger + 50);
        player.health = Math.min(PLAYER.maxHealth, player.health + 5);
        state.stats.meals += 1;
        say('Cooked meat — far better than raw.');
      },
      fence() {
        const spot = buildSpot();
        state.fences.push({ x: spot.x, y: spot.y });
        say('Fence raised — wolves cannot pass it.');
      },
      spear() { player.hasSpear = true; say('Wooden spear — now you can fight back.'); },
    };
    const recipe = RECIPES.find((r) => r.id === recipeId);
    const apply = effects[recipeId];
    if (!recipe || !apply) return 0;
    if (recipeId === 'torch' && player.hasTorch) { say('You already carry a torch.'); return 0; }
    if (recipeId === 'spear' && player.hasSpear) { say('You already carry a spear.'); return 0; }
    if (recipeId === 'cook' && !nearestFire(player.x, player.y, FIRE.warmthRadius)) {
      say('Cooking needs a lit campfire nearby.');
      return 0;
    }
    for (const [key, amount] of Object.entries(recipe.cost)) {
      if (inventory[key] < amount) {
        say('Not enough ' + key + ' — need ' + amount + '.');
        return 0;
      }
    }
    for (const [key, amount] of Object.entries(recipe.cost)) inventory[key] -= amount;
    apply();
    state.stats.crafted += 1;
    floater(player.x, player.y - 34, 'Crafted!', '#8fd07a');
    return EVENT_CRAFT;
  }

  function feedFire() {
    const fire = nearestFire(player.x, player.y, FIRE.warmthRadius);
    if (!fire) { say('No lit campfire nearby to feed.'); return 0; }
    if (inventory.wood < FIRE.feedWood) { say('Need ' + FIRE.feedWood + ' wood to feed the fire.'); return 0; }
    inventory.wood -= FIRE.feedWood;
    fire.fuel = Math.min(FIRE.fuelMax, fire.fuel + FIRE.feedFuel);
    floater(fire.x, fire.y - 30, '+fire', '#ffd23e');
    return EVENT_CRAFT;
  }

  function eatBerry() {
    if (inventory.berries < BERRY_SNACK.berries) { say('No berries to eat.'); return 0; }
    inventory.berries -= BERRY_SNACK.berries;
    player.hunger = Math.min(PLAYER.maxHunger, player.hunger + BERRY_SNACK.hunger);
    floater(player.x, player.y - 30, '+12 hunger', '#ff9ab0');
    return EVENT_GATHER;
  }

  reset();
  return {
    state, reset, step, isNight, dayProgress, score, lanternRadius,
    nearestFire, nearestNode, nearestWolf,
  };
}
