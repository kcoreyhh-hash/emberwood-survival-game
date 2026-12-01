// The screenshot scenes behind ?shot=day|night|craft|over. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by a
// simple scripted player (walk to the nearest node, gather it, craft, stand by
// the fire), so the frame is what a short game really looks like and the same
// seed always gives the same frame.
import { DAY_LENGTH, NIGHT_LENGTH, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = STEP;

/** Walk toward (tx, ty) for one step; returns the input for that step. */
function walkTo(state, tx, ty) {
  const dx = tx - state.player.x;
  const dy = ty - state.player.y;
  const len = Math.hypot(dx, dy) || 1;
  if (len < 12) return { mx: 0, my: 0, action: false, craft: null, feed: false, eat: false };
  return { mx: dx / len, my: dy / len, action: false, craft: null, feed: false, eat: false };
}

function nearestGatherable(world) {
  const state = world.state;
  let best = null;
  let bestDist = Infinity;
  for (const node of state.nodes) {
    if (node.hits <= 0) continue;
    const d = Math.hypot(node.x - state.player.x, node.y - state.player.y);
    if (d < bestDist) { bestDist = d; best = node; }
  }
  return best;
}

function idle() {
  return { mx: 0, my: 0, action: false, craft: null, feed: false, eat: false };
}

/** Gather from the nearest node until it is spent, then move to the next one. */
function gatherFor(world, seconds) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const node = nearestGatherable(world);
    if (!node) break;
    const d = Math.hypot(node.x - world.state.player.x, node.y - world.state.player.y);
    const input = d > 70 ? walkTo(world.state, node.x, node.y) : { mx: 0, my: 0, action: true, craft: null, feed: false, eat: false };
    world.step(SAMPLE, input);
    if (world.state.over) break;
  }
}

function craftOnce(world, recipeId) {
  world.step(SAMPLE, { mx: 0, my: 0, action: false, craft: recipeId, feed: false, eat: false });
}

function waitFor(world, seconds) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    world.step(SAMPLE, idle());
    if (world.state.over) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the
 * best score to show. Unknown names stage the title scene.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'day') {
    // Morning of day 1: the player has gathered wood, stone and berries and
    // stands in a sunlit clearing with a full-looking inventory.
    gatherFor(world, 22);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'craft') {
    // Midday: campfire and fence built, spear in hand, recipe panel on screen.
    gatherFor(world, 32);
    craftOnce(world, 'campfire');
    craftOnce(world, 'fence');
    craftOnce(world, 'spear');
    // Step south a little: the frame should show the fire and the fence just
    // built, not the tree the player was standing against.
    for (let i = 0; i < Math.floor(0.7 / SAMPLE); i += 1) {
      world.step(SAMPLE, { mx: 0, my: 1, action: false, craft: null, feed: false, eat: false });
    }
    return { screen: SCREEN_PLAY, best: world.score() };
  }
  if (name === 'night') {
    // First night: fire lit, torch carried, wolves circling the firelight.
    // The fire is fed as the night goes on, so it is still burning in the frame.
    gatherFor(world, 30);
    craftOnce(world, 'campfire');
    craftOnce(world, 'torch');
    craftOnce(world, 'spear');
    const target = DAY_LENGTH + 8;
    while (world.state.clock < target && !world.state.over) {
      const fire = world.state.fires[0];
      if (fire && fire.fuel < 30 && world.state.inventory.wood >= 2) {
        world.step(SAMPLE, { mx: 0, my: 0, action: false, craft: null, feed: true, eat: false });
      } else {
        world.step(SAMPLE, idle());
      }
    }
    return { screen: SCREEN_PLAY, best: world.score() };
  }
  if (name === 'over') {
    // The end of a run: the player stops tending the fire and the nights catch up.
    gatherFor(world, 26);
    craftOnce(world, 'campfire');
    waitFor(world, DAY_LENGTH + NIGHT_LENGTH);
    gatherFor(world, 10);
    // Keep waiting, ten seconds at a time, until the run really ends.
    for (let i = 0; i < 24 && !state.over; i += 1) waitFor(world, 10);
    return { screen: state.over ? SCREEN_OVER : SCREEN_PLAY, best: 1180 };
  }
  // Title: a few seconds of the world drifting behind the title panel.
  waitFor(world, 4);
  return { screen: SCREEN_TITLE, best: 0 };
}
