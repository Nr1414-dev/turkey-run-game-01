// The HUD and the screens: score, distance, lives, stage and stamina while playing; the
// title panel, the pause panel and the two end screens (escaped and caught) with a restart
// prompt. Everything is drawn in the 1280x720 logical space, over the field the renderer
// already painted. Text that holds a number is rebuilt only when the number changes.

import { FIELD, FONT, LIVES_MAX, PALETTE } from './config.js';
import { stageName } from './stages.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const PANEL = { width: 640, top: 140, line: 36, bottom: 76 };
const HEART_SIZE = 22;
const HEART_GAP = 8;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createHud(renderer) {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const fonts = new Map();
  const scoreLabel = cachedLabel('SCORE ');
  const distanceLabel = cachedLabel('DIST ');
  const finalLabel = cachedLabel('SCORE ');
  const bestLabel = cachedLabel('BEST THIS SESSION ');

  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    ctx.font = fonts.get(size);
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.fillText(value, x, y);
  }

  function screenSpace() {
    const view = renderer.view;
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
  }

  function drawHeart(x, y, filled) {
    ctx.fillStyle = filled ? PALETTE.heart : PALETTE.heartEmpty;
    ctx.beginPath();
    ctx.moveTo(x + 11, y + 19);
    ctx.bezierCurveTo(x - 4, y + 8, x + 2, y - 2, x + 11, y + 5);
    ctx.bezierCurveTo(x + 20, y - 2, x + 26, y + 8, x + 11, y + 19);
    ctx.fill();
  }

  function drawHud(state) {
    ctx.textBaseline = 'top';
    text(scoreLabel(state.score), 24, 18, 28, PALETTE.text, 'left');
    text(distanceLabel(state.distance) + ' m', 24, 52, 22, PALETTE.muted, 'left');
    text(stageName(state.stage), FIELD.width / 2, 18, 26, PALETTE.text, 'center');
    // Stamina bar under the stage name.
    const barW = 180;
    const barX = FIELD.width / 2 - barW / 2;
    ctx.fillStyle = PALETTE.staminaBack;
    ctx.fillRect(barX, 52, barW, 12);
    ctx.fillStyle = PALETTE.stamina;
    ctx.fillRect(barX, 52, barW * (state.turkey.stamina / 100), 12);
    text('SPRINT', FIELD.width / 2, 68, 13, PALETTE.muted, 'center');
    // Lives as hearts, top right.
    const firstHeart = FIELD.width - 24 - LIVES_MAX * (HEART_SIZE + HEART_GAP) + HEART_GAP;
    text('LIVES', firstHeart - 12, 18, 22, PALETTE.text, 'right');
    for (let life = 0; life < LIVES_MAX; life += 1) {
      drawHeart(firstHeart + life * (HEART_SIZE + HEART_GAP), 16, life < state.lives);
    }
    // Stage toast in the middle of the screen.
    if (state.toastT > 0) {
      ctx.textBaseline = 'alphabetic';
      text(state.toast, FIELD.width / 2, 150, 34, '#ffd98a', 'center');
    }
    // "HIDDEN" hint while the turkey hides.
    if (state.turkey.hidden) {
      ctx.textBaseline = 'alphabetic';
      text('HIDDEN — the farmer lost your trail…', FIELD.width / 2, FIELD.height - 24, 22, PALETTE.muted, 'center');
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, y, PANEL.width, height);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, PANEL.width, height);
    ctx.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 82, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 24, PALETTE.corn, 'center');
  }

  /** Paint the HUD and, for title / pause / over, the panel for the screen the game is on. */
  function draw(state, screen, best) {
    screenSpace();
    if (screen === SCREEN_TITLE) {
      drawPanel('GOBBLE OR DINNER', [
        'You are the Thanksgiving turkey. Run for it!',
        'Farmyard → Barn → Kitchen: 1400 m to freedom.',
        '← → steer   SPACE jump   ↓ hide in hay   SHIFT sprint',
        'Dodge the knives. Don\'t let the farmer catch you.',
        bestLabel(best),
      ], 'Press ENTER or SPACE to start');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The farmer waits for no turkey.', ''], 'Press P to keep running');
    } else if (screen === SCREEN_OVER) {
      if (state.over === 'escaped') {
        drawPanel('YOU ESCAPED!', [
          'You made it out of the oven\'s reach!',
          finalLabel(state.score) + '   •   ' + distanceLabel(state.distance) + ' m',
          bestLabel(best),
        ], 'Press ENTER or SPACE to run again');
      } else {
        drawPanel('CAUGHT FOR DINNER', [
          'The farmer got you...',
          finalLabel(state.score) + '   •   ' + distanceLabel(state.distance) + ' m',
          bestLabel(best),
        ], 'Press ENTER or SPACE to try again');
      }
    }
  }

  return { draw };
}
