// Emberwood boot and the one loop: input is read every frame, the world advances
// in fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and game over.
//
// ?seed=N fixes the world's layout. ?shot=day|night|craft|over (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CRAFT, EVENT_DUSK, EVENT_GATHER, EVENT_HIT, EVENT_OVER, EVENT_RAIN, EVENT_WOLF_DOWN } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { recipeForKey } from './craft.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function playSound(events) {
  if (events & EVENT_GATHER) audio.pickup();
  if (events & EVENT_CRAFT) audio.craft();
  if (events & EVENT_HIT) audio.hurt();
  if (events & EVENT_WOLF_DOWN) audio.wolfDown();
  if (events & EVENT_DUSK) audio.dusk();
  if (events & EVENT_RAIN) audio.howl();
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world.score(), world.lanternRadius(), performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather before dark.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.score() > best) {
      best = world.score();
      saveBest(best);
    }
    announce(`Game over. Score ${world.score()}. Best ${best}.`);
  }

  function handleActions() {
    const taken = input.take();
    if (taken.actions & 4) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (taken.actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      audio.unlock();
      startGame();
    } else if (taken.actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (taken.actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    return taken;
  }

  function stepGame(taken) {
    const dir = input.direction();
    const recipe = taken.craft ? recipeForKey(taken.craft) : null;
    const events = world.step(STEP, {
      mx: dir.x, my: dir.y,
      action: Boolean(taken.actions & ACTION_CONFIRM) || taken.click,
      craft: recipe ? recipe.id : null,
      feed: taken.feed, eat: taken.eat,
    });
    // One-shot inputs fire once per frame, not once per fixed sub-step.
    taken.actions = 0;
    taken.click = false;
    taken.craft = null;
    taken.feed = false;
    taken.eat = false;
    playSound(events);
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const taken = handleActions();
    if (screen === SCREEN_TITLE) {
      // The title screen's backdrop: the world drifts on its own.
      while (accumulator >= STEP) {
        world.step(STEP, { mx: 0, my: 0, action: false, craft: null, feed: false, eat: false });
        accumulator -= STEP;
      }
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        stepGame(taken);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, world.score(), world.lanternRadius(), now / 1000);
  }

  // Leaving the tab pauses a running game rather than letting wolves hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberwood. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
