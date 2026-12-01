// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 window is a camera over the 2400x1500 world, centred on the player.
// Day is warm and bright; night is dark except for the lantern and the fires,
// drawn as holes cut in a darkness overlay. Rain falls as streaks. The HUD is
// drawn in the same wood-and-lantern art as the world: bars, a sun/moon dial,
// an inventory strip and the recipe list.
import {
  DAY_FRACTION, DAY_LENGTH, FIRE, FONT, LANTERN, NIGHT_LENGTH, PALETTE, VIEW, WORLD,
} from './config.js';
import { KIND_BUSH, KIND_GRASS, KIND_ROCK, KIND_TREE } from './world.js';
import { listRecipes, canAfford, costText } from './craft.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mixColour(c1, c2, t) {
  const p = (hex, i) => parseInt(hex.slice(i, i + 2), 16);
  const r = Math.round(lerp(p(c1, 1), p(c2, 1), t));
  const g = Math.round(lerp(p(c1, 3), p(c2, 3), t));
  const b = Math.round(lerp(p(c1, 5), p(c2, 5), t));
  return `rgb(${r},${g},${b})`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    view.x = (canvas.width - VIEW.width * view.scale) / 2;
    view.y = (canvas.height - VIEW.height * view.scale) / 2;
  }

  function text(value, x, y, size, colour, align = 'left', bold = false) {
    const key = `${size}${bold ? 'b' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = colour;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function bar(x, y, width, height, fraction, fill, label) {
    context.fillStyle = 'rgba(0,0,0,0.55)';
    context.fillRect(x - 2, y - 2, width + 4, height + 4);
    context.fillStyle = '#2a2118';
    context.fillRect(x, y, width, height);
    context.fillStyle = fill;
    context.fillRect(x, y, width * clamp(fraction, 0, 1), height);
    // The value sits inside the bar, so it can never collide with the next row.
    text(label, x + width / 2, y + height - 3, 13, '#ffffff', 'center', true);
  }

  function nightFactor(state) {
    // 0 in full daylight, 1 in the deep night, with a dusk ramp either side.
    const t = state.clock / (DAY_LENGTH + NIGHT_LENGTH);
    if (t < 0.42) return 0;
    if (t < 0.55) return (t - 0.42) / 0.13;
    if (t < 0.92) return 1;
    return 1 - (t - 0.92) / 0.08;
  }

  function drawGround(state, cam) {
    const night = nightFactor(state);
    const grass = mixColour(PALETTE.grassDay, PALETTE.grassNight, night);
    context.fillStyle = grass;
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    // Soft patches of darker grass, fixed by each node's phase so they never move.
    context.fillStyle = 'rgba(20,50,20,0.10)';
    for (const node of state.nodes) {
      const sx = node.x - cam.x;
      const sy = node.y - cam.y;
      if (sx < -80 || sx > VIEW.width + 80 || sy < -80 || sy > VIEW.height + 80) continue;
      context.beginPath();
      context.ellipse(sx, sy + 26, 46 + (node.phase % 20), 14, 0, 0, TAU);
      context.fill();
    }
    // The world's edge: a ring of dark pines hems the clearing in.
    context.strokeStyle = mixColour('#2e5d33', '#0e1a12', night);
    context.lineWidth = 26;
    context.strokeRect(13 - cam.x, 13 - cam.y, WORLD.width, WORLD.height);
    // A pond in the north-west corner, for the map to read at a glance.
    context.fillStyle = mixColour(PALETTE.water, '#16283a', night * 0.7);
    context.beginPath();
    context.ellipse(330 - cam.x, 260 - cam.y, 150, 90, 0.3, 0, TAU);
    context.fill();
  }

  function drawNode(state, node, cam) {
    const sx = node.x - cam.x;
    const sy = node.y - cam.y;
    if (sx < -90 || sx > VIEW.width + 90 || sy < -90 || sy > VIEW.height + 90) return;
    const night = nightFactor(state);
    if (node.kind === KIND_TREE) {
      if (node.hits <= 0) {
        context.fillStyle = PALETTE.treeTrunk;
        context.fillRect(sx - 12, sy - 6, 24, 12);
        return;
      }
      context.fillStyle = PALETTE.treeTrunk;
      context.fillRect(sx - 6, sy - 4, 12, 26);
      context.fillStyle = mixColour(PALETTE.tree, '#12240f', night);
      context.beginPath();
      context.arc(sx, sy - 22, 30, 0, TAU);
      context.fill();
      context.fillStyle = mixColour('#3a7a44', '#1a3018', night);
      context.beginPath();
      context.arc(sx - 12, sy - 30, 16, 0, TAU);
      context.arc(sx + 12, sy - 30, 16, 0, TAU);
      context.fill();
    } else if (node.kind === KIND_ROCK) {
      if (node.hits <= 0) {
        context.fillStyle = '#5c5c62';
        context.beginPath();
        context.ellipse(sx, sy + 8, 26, 9, 0, 0, TAU);
        context.fill();
        return;
      }
      context.fillStyle = mixColour(PALETTE.rock, '#3c3c44', night);
      context.beginPath();
      context.moveTo(sx - 26, sy + 12);
      context.lineTo(sx - 14, sy - 18);
      context.lineTo(sx + 10, sy - 22);
      context.lineTo(sx + 26, sy + 12);
      context.closePath();
      context.fill();
      context.fillStyle = 'rgba(255,255,255,0.18)';
      context.beginPath();
      context.moveTo(sx - 14, sy - 18);
      context.lineTo(sx + 10, sy - 22);
      context.lineTo(sx + 2, sy - 4);
      context.closePath();
      context.fill();
    } else if (node.kind === KIND_BUSH) {
      if (node.hits <= 0) {
        context.fillStyle = mixColour('#2c4a2a', '#101d0e', night);
        context.beginPath();
        context.arc(sx, sy, 20, 0, TAU);
        context.fill();
        return;
      }
      context.fillStyle = mixColour(PALETTE.bush, '#14280f', night);
      context.beginPath();
      context.arc(sx - 12, sy, 18, 0, TAU);
      context.arc(sx + 12, sy, 18, 0, TAU);
      context.arc(sx, sy - 10, 18, 0, TAU);
      context.fill();
      context.fillStyle = PALETTE.berry;
      for (let i = 0; i < 5; i += 1) {
        const a = node.phase + (i * TAU) / 5;
        context.beginPath();
        context.arc(sx + Math.cos(a) * 14, sy - 4 + Math.sin(a) * 9, 3.5, 0, TAU);
        context.fill();
      }
    } else if (node.kind === KIND_GRASS) {
      if (node.hits <= 0) return;
      context.strokeStyle = mixColour(PALETTE.grassTuft, '#5a6420', night);
      context.lineWidth = 3;
      for (let i = -2; i <= 2; i += 1) {
        context.beginPath();
        context.moveTo(sx + i * 7, sy + 10);
        context.quadraticCurveTo(sx + i * 7 + 4, sy - 8, sx + i * 9, sy - 18);
        context.stroke();
      }
    }
    if (node.hits > 0 && node.hits < node.maxHits) {
      text('·'.repeat(node.maxHits - node.hits), sx, sy - 44, 20, '#ffffff', 'center', true);
    }
  }

  function drawFence(fence, cam) {
    const sx = fence.x - cam.x;
    const sy = fence.y - cam.y;
    context.fillStyle = PALETTE.fence;
    context.fillRect(sx - 36, sy - 8, 72, 10);
    context.fillRect(sx - 36, sy + 4, 72, 6);
    context.fillStyle = '#6b4e2e';
    context.fillRect(sx - 32, sy - 14, 8, 28);
    context.fillRect(sx + 24, sy - 14, 8, 28);
  }

  function drawFire(fire, cam, time) {
    const sx = fire.x - cam.x;
    const sy = fire.y - cam.y;
    if (fire.fuel <= 0) {
      context.fillStyle = '#3a3a3a';
      context.beginPath();
      context.ellipse(sx, sy, 20, 8, 0, 0, TAU);
      context.fill();
      return;
    }
    const flicker = 1 + Math.sin(time * 9 + fire.x) * 0.12 + Math.sin(time * 23) * 0.06;
    context.fillStyle = '#4a3a30';
    context.beginPath();
    context.ellipse(sx, sy + 6, 26, 10, 0, 0, TAU);
    context.fill();
    context.fillStyle = PALETTE.fire;
    context.beginPath();
    context.moveTo(sx - 16 * flicker, sy + 4);
    context.quadraticCurveTo(sx - 8, sy - 34 * flicker, sx, sy - 44 * flicker);
    context.quadraticCurveTo(sx + 8, sy - 34 * flicker, sx + 16 * flicker, sy + 4);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.fireCore;
    context.beginPath();
    context.moveTo(sx - 8 * flicker, sy + 4);
    context.quadraticCurveTo(sx - 4, sy - 18 * flicker, sx, sy - 26 * flicker);
    context.quadraticCurveTo(sx + 4, sy - 18 * flicker, sx + 8 * flicker, sy + 4);
    context.closePath();
    context.fill();
    // Fuel as a thin ring of embers under the fire.
    context.fillStyle = 'rgba(0,0,0,0.5)';
    context.fillRect(sx - 24, sy + 16, 48, 5);
    context.fillStyle = PALETTE.fireCore;
    context.fillRect(sx - 24, sy + 16, 48 * clamp(fire.fuel / FIRE.fuelMax, 0, 1), 5);
  }

  function drawWolf(wolf, cam, time) {
    const sx = wolf.x - cam.x;
    const sy = wolf.y - cam.y;
    const bob = Math.sin(time * 8 + wolf.phase) * 2;
    context.fillStyle = PALETTE.wolf;
    context.beginPath();
    context.ellipse(sx, sy + bob, 26, 14, 0, 0, TAU);
    context.fill();
    context.beginPath();
    context.arc(sx + 22, sy - 8 + bob, 11, 0, TAU);
    context.fill();
    context.beginPath();
    context.moveTo(sx + 16, sy - 16 + bob);
    context.lineTo(sx + 20, sy - 26 + bob);
    context.lineTo(sx + 24, sy - 16 + bob);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(sx + 26, sy - 16 + bob);
    context.lineTo(sx + 30, sy - 26 + bob);
    context.lineTo(sx + 33, sy - 15 + bob);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.wolfEye;
    context.beginPath();
    context.arc(sx + 25, sy - 9 + bob, 2.5, 0, TAU);
    context.fill();
    // Health pips above a hurt wolf.
    if (wolf.hp < 2) {
      context.fillStyle = '#ff6b5e';
      context.fillRect(sx - 12, sy - 34, 24 * (wolf.hp / 2), 4);
    }
  }

  function drawPlayer(state, cam, time) {
    const p = state.player;
    const sx = p.x - cam.x;
    const sy = p.y - cam.y;
    const walking = Math.sin(time * 10) * 2;
    if (p.invulnerable > 0 && Math.floor(time * 12) % 2 === 0) return; // blink while hurt
    // Shadow.
    context.fillStyle = 'rgba(0,0,0,0.3)';
    context.beginPath();
    context.ellipse(sx, sy + 18, 18, 7, 0, 0, TAU);
    context.fill();
    // Cloak, head, lantern.
    context.fillStyle = PALETTE.playerCoat;
    context.beginPath();
    context.arc(sx, sy + 4, 17, 0, TAU);
    context.fill();
    context.fillStyle = '#f0c98a';
    context.beginPath();
    context.arc(sx, sy - 12, 10, 0, TAU);
    context.fill();
    context.fillStyle = '#7a4a21';
    context.beginPath();
    context.arc(sx, sy - 16, 10, Math.PI, TAU);
    context.fill();
    const lx = sx + p.dirX * 26;
    const ly = sy + p.dirY * 26 + 4;
    context.strokeStyle = '#3a2a18';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(sx + p.dirX * 12, sy + 4);
    context.lineTo(lx, ly);
    context.stroke();
    context.fillStyle = '#ffd23e';
    context.beginPath();
    context.arc(lx, ly, 6, 0, TAU);
    context.fill();
    context.fillStyle = 'rgba(255,210,62,0.35)';
    context.beginPath();
    context.arc(lx, ly, 11, 0, TAU);
    context.fill();
    // Spear, when carried, points where the player faces.
    if (p.hasSpear) {
      context.strokeStyle = '#8a6a42';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(sx - p.dirX * 16, sy - p.dirY * 16);
      context.lineTo(sx + p.dirX * 30, sy + p.dirY * 30);
      context.stroke();
      context.fillStyle = '#cfd6dd';
      context.beginPath();
      context.moveTo(sx + p.dirX * 30, sy + p.dirY * 30);
      context.lineTo(sx + p.dirX * 40, sy + p.dirY * 40);
      context.lineTo(sx + p.dirX * 34 - p.dirY * 5, sy + p.dirY * 34 + p.dirX * 5);
      context.closePath();
      context.fill();
    }
    // Swing arc while gathering or attacking.
    if (p.swing > 0) {
      context.strokeStyle = 'rgba(255,255,255,0.85)';
      context.lineWidth = 5;
      context.beginPath();
      const base = Math.atan2(p.swingDirY, p.swingDirX);
      context.arc(sx, sy, 52, base - 0.9, base + 0.9);
      context.stroke();
    }
  }

  function drawDarkness(state, cam, lanternRadius) {
    const night = nightFactor(state);
    if (night <= 0.02) return;
    const off = document.createElement('canvas');
    off.width = VIEW.width;
    off.height = VIEW.height;
    const octx = off.getContext('2d');
    octx.fillStyle = `rgba(6, 10, 24, ${0.62 * night})`;
    octx.fillRect(0, 0, VIEW.width, VIEW.height);
    octx.globalCompositeOperation = 'destination-out';
    const p = state.player;
    const holes = [{ x: p.x - cam.x, y: p.y - cam.y, r: lanternRadius }];
    for (const fire of state.fires) {
      if (fire.fuel > 0) holes.push({ x: fire.x - cam.x, y: fire.y - cam.y, r: FIRE.lightRadius });
    }
    for (const hole of holes) {
      const grad = octx.createRadialGradient(hole.x, hole.y, hole.r * 0.15, hole.x, hole.y, hole.r);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(0.7, 'rgba(0,0,0,0.85)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      octx.fillStyle = grad;
      octx.beginPath();
      octx.arc(hole.x, hole.y, hole.r, 0, TAU);
      octx.fill();
    }
    context.drawImage(off, 0, 0, VIEW.width, VIEW.height);
  }

  function drawRain(state, time) {
    if (!state.rain.active) return;
    context.strokeStyle = 'rgba(174, 194, 224, 0.45)';
    context.lineWidth = 2;
    for (let i = 0; i < 70; i += 1) {
      const x = ((i * 173 + time * 420) % (VIEW.width + 60)) - 30;
      const y = ((i * 97 + time * 640) % (VIEW.height + 40)) - 20;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x - 6, y + 18);
      context.stroke();
    }
    text('Rain — the fire burns faster', VIEW.width / 2, 108, 18, '#cfe0f5', 'center', true);
  }

  function drawFloaters(state, cam) {
    for (const f of state.floaters) {
      context.globalAlpha = clamp(f.life, 0, 1);
      text(f.text, f.x - cam.x, f.y - cam.y - (1.1 - f.life) * 34, 19, f.colour, 'center', true);
    }
    context.globalAlpha = 1;
  }

  function drawHud(state, score, screen) {
    const p = state.player;
    // Top bar, 84 tall: three need bars on the left, day and score beside them,
    // the sun/moon dial in the middle, the inventory on the right.
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, 0, VIEW.width, 84);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(0, 84);
    context.lineTo(VIEW.width, 84);
    context.stroke();
    bar(18, 14, 150, 15, p.health / 100, '#d94f3d', `HP ${Math.ceil(p.health)}`);
    bar(18, 36, 150, 15, p.hunger / 100, '#e8a13c', `Food ${Math.ceil(p.hunger)}`);
    bar(18, 58, 150, 15, p.warmth / 100, '#e86a2e', `Warm ${Math.ceil(p.warmth)}`);
    text(`Day ${state.day}`, 192, 30, 18, PALETTE.text, 'left', true);
    text(`Score ${score}`, 192, 56, 16, PALETTE.text, 'left', true);
    // Sun / moon dial.
    const cx = 640;
    const cy = 34;
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(cx, cy, 22, 0, TAU);
    context.stroke();
    const t = state.clock / (DAY_LENGTH + NIGHT_LENGTH);
    const angle = -Math.PI / 2 + t * TAU;
    const bx = cx + Math.cos(angle) * 22;
    const by = cy + Math.sin(angle) * 22;
    context.fillStyle = t < DAY_FRACTION ? '#ffd23e' : '#dfe8ff';
    context.beginPath();
    context.arc(bx, by, 8, 0, TAU);
    context.fill();
    text(t < DAY_FRACTION ? 'Day' : 'Night', cx, 76, 14, PALETTE.muted, 'center');
    // Inventory strip, right.
    const inv = state.inventory;
    const items = [`Wood ${inv.wood}`, `Stone ${inv.stone}`, `Fibre ${inv.fibre}`, `Berries ${inv.berries}`, `Meat ${inv.meat}`];
    text(items.join('   '), VIEW.width - 18, 30, 19, PALETTE.text, 'right', true);
    text(p.hasSpear ? 'Spear ready — Space to swing' : 'No spear yet — craft one (6)', VIEW.width - 18, 56, 14, PALETTE.muted, 'right');
    // Recipe list, bottom left.
    if (screen === SCREEN_PLAY) {
      let y = VIEW.height - 26 - 6 * 24;
      context.fillStyle = PALETTE.panel;
      context.fillRect(12, y - 22, 300, 6 * 24 + 30);
      context.strokeStyle = PALETTE.panelEdge;
      context.strokeRect(12, y - 22, 300, 6 * 24 + 30);
      text('Craft — press a number', 24, y - 2, 15, PALETTE.text, 'left', true);
      for (const recipe of listRecipes()) {
        y += 24;
        const ok = canAfford(inv, recipe);
        const owned = (recipe.id === 'torch' && p.hasTorch) || (recipe.id === 'spear' && p.hasSpear);
        const label = `${recipe.key} ${recipe.name} — ${costText(recipe)}${recipe.nearFire ? ' (near fire)' : ''}${owned ? ' ✓' : ''}`;
        text(label, 24, y, 15, owned ? PALETTE.good : ok ? PALETTE.text : PALETTE.muted);
      }
      text('WASD move · Space/E gather & attack · F feed fire · Q eat berry · P pause', VIEW.width / 2, VIEW.height - 12, 14, PALETTE.muted, 'center');
    }
    // Recent messages, bottom right.
    let my = VIEW.height - 16;
    for (const line of state.log) {
      text(line, VIEW.width - 18, my, 15, PALETTE.text, 'right');
      my -= 22;
    }
  }

  function panel(title, lines, prompt) {
    const width = 640;
    const height = 120 + lines.length * 30 + 56;
    const x = (VIEW.width - width) / 2;
    const y = (VIEW.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.strokeRect(x, y, width, height);
    text(title, VIEW.width / 2, y + 52, 40, '#ffd23e', 'center', true);
    let ly = y + 96;
    for (const line of lines) {
      text(line, VIEW.width / 2, ly, 19, PALETTE.text, 'center');
      ly += 30;
    }
    text(prompt, VIEW.width / 2, y + height - 22, 17, PALETTE.muted, 'center');
  }

  function draw(state, screen, best, score, lanternRadius, time) {
    resize();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#0c0f0c';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    const cam = {
      x: clamp(state.player.x - VIEW.width / 2, 0, WORLD.width - VIEW.width),
      y: clamp(state.player.y - VIEW.height / 2, 0, WORLD.height - VIEW.height),
    };
    drawGround(state, cam);
    const drawables = [];
    for (const node of state.nodes) drawables.push({ y: node.y, draw: () => drawNode(state, node, cam) });
    for (const fence of state.fences) drawables.push({ y: fence.y, draw: () => drawFence(fence, cam) });
    for (const fire of state.fires) drawables.push({ y: fire.y, draw: () => drawFire(fire, cam, time) });
    for (const wolf of state.wolves) drawables.push({ y: wolf.y, draw: () => drawWolf(wolf, cam, time) });
    drawables.push({ y: state.player.y, draw: () => drawPlayer(state, cam, time) });
    drawables.sort((a, b) => a.y - b.y);
    for (const item of drawables) item.draw();
    drawDarkness(state, cam, lanternRadius);
    drawRain(state, time);
    drawFloaters(state, cam);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, score, screen);
    if (screen === SCREEN_TITLE) {
      panel('EMBERWOOD', [
        'A forager, a lantern, and one long night.',
        'Gather by day. Build a fire. Survive the wolves.',
        'Days survived score 500 each — how many can you last?',
      ], 'Press Space or click to begin  •  WASD to move');
    } else if (screen === SCREEN_PAUSED) {
      panel('Paused', ['The forest waits for you.'], 'Press P or Space to carry on');
    } else if (screen === SCREEN_OVER) {
      panel('The forest keeps you', [
        state.cause,
        `You survived ${state.day - 1} day${state.day - 1 === 1 ? '' : 's'}  •  Score ${score}  •  Best ${best}`,
        `Gathered ${state.stats.gathered} times  •  Crafted ${state.stats.crafted} things  •  Wolves slain ${state.stats.slain}`,
      ], 'Press Space or click to try again');
    }
  }

  return { draw, resize };
}
