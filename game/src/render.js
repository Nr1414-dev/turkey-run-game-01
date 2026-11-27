// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Every shape is drawn by hand in code — the turkey (brown body, fanned tail,
// red wattle), the farmer (straw hat, overalls, vision cone), the farm, the barn and the
// kitchen in one coherent autumn palette. No image is ever loaded. Shake uses a sine of
// elapsed time, never Math.random, so a staged screenshot is repeatable.

import { FARMER, FIELD, FONT, PALETTE } from './config.js';
import { FARMER_CHASE, FARMER_SEARCH } from './farmer.js';
import { KIND_CORN, KIND_GOLD, KIND_KNIFE_FALLING, KIND_KNIFE_THROWN } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const CLOUDS = [
  { x: 120, y: 90, s: 1.0 }, { x: 480, y: 60, s: 0.7 }, { x: 820, y: 110, s: 1.2 },
  { x: 1120, y: 70, s: 0.8 }, { x: 1560, y: 95, s: 1.0 }, { x: 1980, y: 65, s: 0.7 },
];
const TREES = [180, 520, 940, 1330, 1750, 2200];
const FENCES = [0, 260, 520, 780, 1040, 1300];

function skyColors(stage) {
  if (stage === 0) return PALETTE.skyFarm;
  if (stage === 1) return PALETTE.skyBarn;
  return PALETTE.skyKitchen;
}

function groundColor(stage) {
  if (stage === 0) return PALETTE.groundFarm;
  if (stage === 1) return PALETTE.groundBarn;
  return PALETTE.groundKitchen;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  function cameraX(state) {
    return Math.max(0, state.turkey.x - state.turkey.offset);
  }

  function drawSky(state) {
    const colors = skyColors(state.stage);
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    gradient.addColorStop(0, colors[0]);
    gradient.addColorStop(1, colors[1]);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // The sun and clouds only belong to the open farmyard; the barn and the kitchen
    // are interiors, lit by their own windows instead.
    const cam = cameraX(state);
    if (state.stage === 0) {
      context.fillStyle = '#ffd98a';
      context.beginPath();
      context.arc(1050 - cam * 0.05, 110, 42, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = 'rgba(255, 243, 224, 0.85)';
      for (const cloud of CLOUDS) {
        const cx = cloud.x - cam * 0.1 + state.elapsed * 6;
        const wrapped = ((cx % 2200) + 2200) % 2200 - 200;
        context.beginPath();
        context.ellipse(wrapped, cloud.y, 70 * cloud.s, 20 * cloud.s, 0, 0, Math.PI * 2);
        context.ellipse(wrapped + 45 * cloud.s, cloud.y + 6, 50 * cloud.s, 16 * cloud.s, 0, 0, Math.PI * 2);
        context.fill();
      }
    }
    // Distant barn silhouette in the farmyard, roof beams in the barn, a window in the kitchen.
    if (state.stage === 0) {
      const bx = 900 - cam * 0.25;
      context.fillStyle = '#6b3f22';
      context.fillRect(bx, 420, 260, 220);
      context.beginPath();
      context.moveTo(bx - 20, 420);
      context.lineTo(bx + 130, 330);
      context.lineTo(bx + 280, 420);
      context.closePath();
      context.fill();
      context.fillStyle = '#3a2418';
      context.fillRect(bx + 105, 520, 50, 120);
    } else if (state.stage === 1) {
      context.fillStyle = '#4a2c18';
      for (let i = 0; i < 5; i += 1) {
        const bx = i * 300 - (cam * 0.3 % 300);
        context.fillRect(bx, 0, 26, FIELD.groundY);
      }
      context.fillRect(0, 180, FIELD.width, 18);
      // A small hayloft window, warm light from outside.
      context.fillStyle = '#f7b267';
      context.beginPath();
      context.arc(1020 - cam * 0.15, 110, 34, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#4a2c18';
      context.fillRect(1018 - cam * 0.15, 76, 4, 68);
      context.fillRect(986 - cam * 0.15, 108, 68, 4);
    } else {
      context.fillStyle = '#33241a';
      context.fillRect(0, 0, FIELD.width, 300);
      context.fillStyle = '#f7b267';
      context.fillRect(90, 90, 150, 130);
      context.fillStyle = '#241610';
      context.fillRect(100, 100, 130, 110);
      context.strokeStyle = '#f7b267';
      context.lineWidth = 6;
      context.beginPath();
      context.moveTo(165, 100);
      context.lineTo(165, 210);
      context.moveTo(100, 155);
      context.lineTo(230, 155);
      context.stroke();
    }
  }

  function drawGround(state) {
    const cam = cameraX(state);
    context.fillStyle = groundColor(state.stage);
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.groundLine;
    context.fillRect(0, FIELD.groundY, FIELD.width, 4);
    // Fence posts and autumn trees scroll past in the farmyard.
    if (state.stage === 0) {
      context.fillStyle = '#5d3a24';
      for (const fx of FENCES) {
        const x = fx - (cam % 260);
        context.fillRect(x, FIELD.groundY - 46, 8, 46);
        context.fillRect(x + 130, FIELD.groundY - 46, 8, 46);
        context.fillRect(x - 20, FIELD.groundY - 40, 180, 6);
        context.fillRect(x - 20, FIELD.groundY - 24, 180, 6);
      }
      for (const tx of TREES) {
        const x = tx - (cam * 0.6 % 2600);
        context.fillStyle = '#6b3f22';
        context.fillRect(x - 5, FIELD.groundY - 110, 10, 110);
        context.fillStyle = '#c96a1e';
        context.beginPath();
        context.arc(x, FIELD.groundY - 140, 52, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#e8833a';
        context.beginPath();
        context.arc(x - 30, FIELD.groundY - 110, 34, 0, Math.PI * 2);
        context.arc(x + 32, FIELD.groundY - 112, 30, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawHideSpot(spot, cam) {
    const x = spot.x - cam;
    const y = FIELD.groundY - 78;
    if (spot.kind === 'hay') {
      context.fillStyle = PALETTE.hay;
      context.beginPath();
      context.ellipse(x + spot.width / 2, y + 40, spot.width / 2, 40, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = PALETTE.hayDark;
      context.lineWidth = 3;
      for (let i = -2; i <= 2; i += 1) {
        context.beginPath();
        context.arc(x + spot.width / 2, y + 40, 26 + Math.abs(i) * 8, -0.9 + i * 0.35, 0.9 + i * 0.35);
        context.stroke();
      }
    } else {
      context.fillStyle = PALETTE.crate;
      context.fillRect(x, y + 6, spot.width, 72);
      context.strokeStyle = PALETTE.crateDark;
      context.lineWidth = 4;
      context.strokeRect(x + 2, y + 8, spot.width - 4, 68);
      context.beginPath();
      context.moveTo(x, y + 6);
      context.lineTo(x + spot.width, y + 78);
      context.moveTo(x + spot.width, y + 6);
      context.lineTo(x, y + 78);
      context.stroke();
    }
  }

  function drawOven(oven, cam, elapsed) {
    const x = oven.x - cam;
    const y = FIELD.groundY - 190;
    context.fillStyle = PALETTE.ovenBody;
    context.fillRect(x, y, oven.width, 190);
    context.fillStyle = '#2a2a32';
    context.fillRect(x + 10, y + 10, oven.width - 20, 26);
    // The glowing door: a fire that breathes with elapsed time, never with Math.random.
    const flicker = 0.75 + 0.25 * Math.sin(elapsed * 6);
    const glow = context.createLinearGradient(0, y + 50, 0, y + 160);
    glow.addColorStop(0, PALETTE.ovenFire);
    glow.addColorStop(1, PALETTE.ovenGlow);
    context.globalAlpha = flicker;
    context.fillStyle = glow;
    context.fillRect(x + 14, y + 50, oven.width - 28, 110);
    context.globalAlpha = 1;
    context.fillStyle = '#7a2a12';
    context.beginPath();
    context.moveTo(x + 24, y + 160);
    context.lineTo(x + 44, y + 110);
    context.lineTo(x + 62, y + 160);
    context.moveTo(x + 66, y + 160);
    context.lineTo(x + 86, y + 100);
    context.lineTo(x + 106, y + 160);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.ovenGlow;
    context.globalAlpha = 0.25 + 0.1 * Math.sin(elapsed * 6);
    context.beginPath();
    context.ellipse(x + oven.width / 2, FIELD.groundY + 6, oven.width, 16, 0, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 1;
    text('HOT!', x + oven.width / 2, y - 8, 20, '#ffb347', 'center');
  }

  function drawCorn(corn, cam) {
    const x = corn.x - cam;
    const y = corn.y;
    if (corn.golden) {
      context.fillStyle = 'rgba(255, 215, 0, 0.25)';
      context.beginPath();
      context.arc(x + 13, y + 13, 24, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = corn.golden ? PALETTE.cornGold : PALETTE.corn;
    context.beginPath();
    context.ellipse(x + 13, y + 13, 9, 14, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#7bc96f';
    context.beginPath();
    context.moveTo(x + 13, y);
    context.lineTo(x + 4, y - 10);
    context.lineTo(x + 22, y - 10);
    context.closePath();
    context.fill();
  }

  function drawKnife(knife, cam) {
    const x = knife.x - cam;
    if (knife.kind === KIND_KNIFE_FALLING && knife.warn > 0) {
      // Telegraph: a warning shadow on the ground where the knife will land.
      context.fillStyle = 'rgba(229, 83, 75, 0.35)';
      context.beginPath();
      context.ellipse(knife.warnX - cam + 15, FIELD.groundY + 8, 34, 8, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#e5534b';
      text('!', knife.warnX - cam + 15, FIELD.groundY - 60, 34, '#e5534b', 'center');
      return;
    }
    if (knife.kind === KIND_KNIFE_THROWN) {
      context.fillStyle = PALETTE.knifeHandle;
      context.fillRect(x, knife.y + 3, 14, 10);
      context.fillStyle = PALETTE.knifeBlade;
      context.beginPath();
      context.moveTo(x + 14, knife.y);
      context.lineTo(x + knife.width, knife.y + 8);
      context.lineTo(x + 14, knife.y + 16);
      context.closePath();
      context.fill();
    } else {
      context.fillStyle = PALETTE.knifeHandle;
      context.fillRect(x + 9, knife.y, 12, 16);
      context.fillStyle = PALETTE.knifeBlade;
      context.beginPath();
      context.moveTo(x, knife.y + 16);
      context.lineTo(x + 30, knife.y + 16);
      context.lineTo(x + 15, knife.y + knife.height);
      context.closePath();
      context.fill();
    }
  }

  /** The farmer: straw hat, overalls, walking legs, and his vision cone. */
  function drawFarmer(state, cam) {
    const farmer = state.farmer;
    const x = farmer.x - cam;
    const base = FIELD.groundY;
    const walk = Math.sin(farmer.walkPhase) * 8;
    // Vision cone: a wedge of attention in front of him, redder while he chases.
    const chasing = farmer.state === FARMER_CHASE;
    context.fillStyle = chasing ? PALETTE.visionConeHot : PALETTE.visionCone;
    context.beginPath();
    context.moveTo(x + 20, base - 108);
    context.lineTo(x + 20 + FARMER.visionRange, base - 190);
    context.lineTo(x + 20 + FARMER.visionRange, base - 20);
    context.closePath();
    context.fill();
    // Legs.
    context.strokeStyle = PALETTE.farmerOveralls;
    context.lineWidth = 10;
    context.beginPath();
    context.moveTo(x + 8, base - 52);
    context.lineTo(x + 8 + walk, base);
    context.moveTo(x + 26, base - 52);
    context.lineTo(x + 26 - walk, base);
    context.stroke();
    context.fillStyle = PALETTE.farmerBoots;
    context.fillRect(x + 2 + walk, base - 8, 16, 8);
    context.fillRect(x + 20 - walk, base - 8, 16, 8);
    // Body: shirt and apron overalls.
    context.fillStyle = PALETTE.farmerShirt;
    context.fillRect(x, base - 104, 36, 54);
    context.fillStyle = PALETTE.farmerOveralls;
    context.fillRect(x + 4, base - 96, 28, 46);
    context.fillStyle = PALETTE.farmerSkin;
    context.fillRect(x + 4, base - 96, 28, 10);
    // Arm: raised with a knife while he telegraphs a throw, swinging while he walks.
    const armSwing = farmer.telegraph > 0 ? -1.2 : Math.sin(farmer.walkPhase) * 0.4;
    context.save();
    context.translate(x + 30, base - 96);
    context.rotate(armSwing);
    context.strokeStyle = PALETTE.farmerShirt;
    context.lineWidth = 9;
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(24, 10);
    context.stroke();
    if (farmer.telegraph > 0) {
      context.fillStyle = PALETTE.knifeBlade;
      context.beginPath();
      context.moveTo(24, 2);
      context.lineTo(52, 10);
      context.lineTo(24, 18);
      context.closePath();
      context.fill();
    }
    context.restore();
    // Head and straw hat.
    context.fillStyle = PALETTE.farmerSkin;
    context.beginPath();
    context.arc(x + 18, base - 118, 14, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.farmerHat;
    context.beginPath();
    context.ellipse(x + 18, base - 128, 26, 7, 0, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(x + 18, base - 130, 13, Math.PI, 0);
    context.fill();
    context.fillStyle = PALETTE.farmerHatBand;
    context.fillRect(x + 5, base - 132, 26, 5);
    // "!" when he spots the turkey, "?" while he searches.
    if (farmer.spottedFlash > 0) {
      text('!', x + 18, base - 158, 40, '#e5534b', 'center');
    } else if (farmer.state === FARMER_SEARCH) {
      text('?', x + 18, base - 158, 36, '#ffd98a', 'center');
    }
  }

  /** The turkey, drawn by hand in code: fanned tail, brown body, head, beak and wattle. */
  function drawTurkey(state, cam) {
    const turkey = state.turkey;
    const cx = turkey.x - cam + turkey.width / 2;
    const base = turkey.y + turkey.height;
    const runBob = turkey.grounded && !turkey.hidden ? Math.abs(Math.sin(state.elapsed * 14)) * 4 : 0;
    const bodyY = base - 26 - runBob;
    // Tail fan: five feathers behind the body.
    for (let i = 0; i < 5; i += 1) {
      const angle = -Math.PI / 2 + (i - 2) * 0.42;
      context.save();
      context.translate(cx - 18, bodyY + 6);
      context.rotate(angle + Math.PI / 2);
      context.fillStyle = PALETTE.turkeyTail[i];
      context.beginPath();
      context.ellipse(0, -30, 11, 30, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
    // Body.
    context.fillStyle = PALETTE.turkeyBody;
    context.beginPath();
    context.ellipse(cx, bodyY, 32, 24, 0, 0, Math.PI * 2);
    context.fill();
    // Wing.
    context.fillStyle = PALETTE.turkeyDark;
    context.beginPath();
    context.ellipse(cx - 4, bodyY + 2, 18, 12, -0.3, 0, Math.PI * 2);
    context.fill();
    // Legs (tucked while jumping).
    context.strokeStyle = PALETTE.turkeyLeg;
    context.lineWidth = 4;
    if (turkey.grounded) {
      const step = Math.sin(state.elapsed * 14) * 8;
      context.beginPath();
      context.moveTo(cx - 8, bodyY + 20);
      context.lineTo(cx - 8 + step, base);
      context.moveTo(cx + 8, bodyY + 20);
      context.lineTo(cx + 8 - step, base);
      context.stroke();
    }
    // Head: forward when running, turned back when the farmer is on his heels.
    const headX = turkey.faceBack ? cx - 26 : cx + 24;
    const headY = bodyY - 26;
    context.fillStyle = PALETTE.turkeyHead;
    context.beginPath();
    context.arc(headX, headY, 12, 0, Math.PI * 2);
    context.fill();
    const beakDir = turkey.faceBack ? -1 : 1;
    context.fillStyle = PALETTE.turkeyBeak;
    context.beginPath();
    context.moveTo(headX + 10 * beakDir, headY - 2);
    context.lineTo(headX + 24 * beakDir, headY + 3);
    context.lineTo(headX + 10 * beakDir, headY + 7);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.turkeyWattle;
    context.beginPath();
    context.ellipse(headX + 8 * beakDir, headY + 10, 4, 7, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#1a1a1a';
    context.beginPath();
    context.arc(headX + 4 * beakDir, headY - 3, 2.5, 0, Math.PI * 2);
    context.fill();
  }

  function drawFeathers(state, cam) {
    context.fillStyle = PALETTE.turkeyTail[0];
    for (const feather of state.feathers) {
      if (!feather.active) continue;
      context.save();
      context.translate(feather.x - cam, feather.y);
      context.rotate(feather.life * 6);
      context.fillRect(-4, -2, 8, 4);
      context.restore();
    }
  }

  /** Paint the world for one frame: sky, ground, spots, ovens, items, farmer, turkey. */
  function drawField(state) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    // Screen shake: a sine of elapsed time, never Math.random, so shots stay repeatable.
    const shake = state.shake > 0 ? Math.sin(state.elapsed * 90) * state.shake * 14 : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shake, view.y);
    drawSky(state);
    drawGround(state);
    const cam = cameraX(state);
    for (const oven of state.ovens) {
      if (state.stage === 2 && oven.x - cam > -200 && oven.x - cam < FIELD.width + 200) {
        drawOven(oven, cam, state.elapsed);
      }
    }
    for (const spot of state.hides) {
      if (spot.x - cam > -200 && spot.x - cam < FIELD.width + 200) drawHideSpot(spot, cam);
    }
    for (const corn of state.corns) {
      if (corn.active) drawCorn(corn, cam);
    }
    for (const knife of state.knives) {
      if (knife.active) drawKnife(knife, cam);
    }
    // The turkey hides BEHIND its bale: drawn first, the bale paints over it.
    const turkey = state.turkey;
    const hiddenSpot = turkey.hidden ? turkey.hideSpot : null;
    if (turkey.invuln === 0 || Math.floor(turkey.invuln * 10) % 2 === 1) {
      if (hiddenSpot !== null) {
        context.save();
        context.globalAlpha = 0.45;
        drawTurkey(state, cam);
        context.restore();
        drawHideSpot(hiddenSpot, cam);
      } else {
        drawTurkey(state, cam);
      }
    }
    drawFarmer(state, cam);
    drawFeathers(state, cam);
    // Hit flash.
    if (state.flash > 0) {
      context.fillStyle = `rgba(229, 83, 75, ${state.flash * 1.6})`;
      context.fillRect(0, 0, FIELD.width, FIELD.height);
    }
  }

  /** The renderer also paints the world for the title backdrop, behind the panel. */
  function drawBackdrop(state) {
    drawField(state);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw: drawField, drawBackdrop, text, view };
}
