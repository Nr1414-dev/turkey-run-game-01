// The screenshot scenes behind ?shot=title|play|hide|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot
// (jump the knives it can see coming, hide when the farmer is close and a bale is near,
// sprint when the farmer closes in), so the frame is what a short game really looks like
// and the same seed always gives the same frame. The cover scene waits for a kitchen
// frame where the turkey is mid-jump over a knife with the farmer behind it.

import { FIELD, PLAYER, STEP } from './config.js';
import { EVENT_OVER, KIND_KNIFE_FALLING } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 5;
const MAX_SECONDS = 150;
const END_LIMIT_SECONDS = 400;

/** Seconds the autopilot looks ahead when it decides whether to jump or hide. */
const LOOKAHEAD = 0.8;

/** Will a knife hit the turkey within `seconds` if it keeps running as it is? */
function knifeThreat(state, seconds) {
  const turkey = state.turkey;
  for (const knife of state.knives) {
    if (!knife.active) continue;
    if (knife.kind === KIND_KNIFE_FALLING && knife.warn > 0) {
      // A falling knife warns first: move away from its shadow.
      if (Math.abs(knife.warnX + 15 - (turkey.x + turkey.width / 2)) < 90) return { kind: 'falling', x: knife.warnX };
      continue;
    }
    const futureX = knife.x + knife.vx * seconds;
    const futureY = knife.kind === KIND_KNIFE_FALLING ? knife.y + 700 * seconds : knife.y;
    if (
      futureY + knife.height > turkey.y && futureY < turkey.y + turkey.height &&
      futureX < turkey.x + turkey.width + 30 && futureX + knife.width > turkey.x - 30
    ) {
      return { kind: 'thrown', x: knife.x };
    }
  }
  return null;
}

function nearestHideSpot(state) {
  const turkey = state.turkey;
  let bestSpot = null;
  let bestDist = Infinity;
  for (const spot of state.hides) {
    const d = spot.x + spot.width / 2 - (turkey.x + turkey.width / 2);
    if (d >= -20 && d < bestDist) {
      bestDist = d;
      bestSpot = spot;
    }
  }
  return bestSpot === null ? null : { spot: bestSpot, dist: bestDist };
}

/** The autopilot's controls for one step: steer, jump, hide, sprint. */
export function autopilot(state) {
  const turkey = state.turkey;
  const farmer = state.farmer;
  const controls = { steer: 0, jump: false, hide: false, sprint: false };
  if (turkey.hidden) {
    // Stay hidden while the farmer searches nearby; slip out once he gives up.
    if (farmer.state !== 'search' || turkey.hideT > 2.5) {
      controls.hide = false;
      return controls;
    }
    controls.hide = true;
    return controls;
  }
  const threat = knifeThreat(state, LOOKAHEAD);
  if (threat !== null) {
    if (threat.kind === 'falling') {
      controls.steer = threat.x > turkey.x ? -1 : 1;
      return controls;
    }
    if (turkey.grounded) {
      controls.jump = true;
      return controls;
    }
  }
  const gap = turkey.x - farmer.x;
  if (gap < 350 && farmer.state !== 'patrol') {
    const near = nearestHideSpot(state);
    if (near !== null && near.dist < 250) {
      controls.steer = near.dist > 10 ? 1 : 0;
      controls.hide = true;
      return controls;
    }
    if (turkey.stamina > 40) controls.sprint = true;
  }
  return controls;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best
 * score to show. Scenes: title (the title screen), play (the kitchen cover), hide (the
 * barn hide), end (the escaped end screen). Any other name is the title.
 */
export function stageShot(name, world) {
  const state = world.state;
  if (name !== 'play' && name !== 'hide' && name !== 'end') {
    world.reset();
    for (let index = 0; index < TITLE_SECONDS / STEP; index += 1) {
      world.step(STEP, { steer: 0, jump: false, hide: false, sprint: false }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  world.reset();
  const limit = name === 'end' ? END_LIMIT_SECONDS : MAX_SECONDS;
  for (let step = 0; step < limit / STEP; step += 1) {
    const events = world.step(STEP, autopilot(state), false);
    if (events & EVENT_OVER) break;
    if (name === 'play' && state.stage === 2 && !state.turkey.grounded) {
      // The cover: mid-jump in the kitchen, a knife ahead, the farmer behind, an oven near.
      const turkey = state.turkey;
      let knifeNear = false;
      for (const knife of state.knives) {
        if (knife.active && knife.x > turkey.x && knife.x - turkey.x < 350) knifeNear = true;
      }
      const farmerNear = turkey.x - state.farmer.x < 800 && turkey.x - state.farmer.x > 0;
      let ovenNear = false;
      for (const oven of state.ovens) {
        if (oven.x > turkey.x - 300 && oven.x - turkey.x < 1000) ovenNear = true;
      }
      if (knifeNear && farmerNear && ovenNear) break;
    }
    if (name === 'hide' && state.stage === 1 && state.turkey.hidden) {
      // Hold the hide while the farmer arrives and starts searching ("?").
      for (let extra = 0; extra < 90; extra += 1) {
        world.step(STEP, { steer: 0, jump: false, hide: true, sprint: false }, false);
        if (state.farmer.state === 'search') break;
      }
      break;
    }
  }
  const over = state.over !== null;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
}
