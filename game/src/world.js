// The game's rules and state, with no drawing and no browser in it: the turkey's run,
// jump, hide and sprint; the farmer (see farmer.js); thrown and falling knives; corn;
// hide spots and the kitchen ovens; score, lives, distance and the three stages. step()
// advances one fixed step and returns what happened as bit flags, so the caller can react
// without the world knowing about screens or sound. Nothing here allocates after
// createWorld returns, and every random draw comes from the seeded generator.

import {
  CORN, ESCAPE_M, FARMER, FIELD, HIDE, KNIFE, LIVES_MAX, LIVES_START,
  OVEN, PLAYER, PX_PER_M,
} from './config.js';
import { createFarmer, FARMER_CHASE, updateFarmer, EVENT_SPOTTED } from './farmer.js';
import { stageClearBonus, stageFor } from './stages.js';

export const KIND_KNIFE_THROWN = 0;
export const KIND_KNIFE_FALLING = 1;
export const KIND_CORN = 2;
export const KIND_GOLD = 3;

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_OVER = 4;
export const EVENT_STAGE = 8;
export const EVENT_ESCAPED = 16;
export const EVENT_GOLD = 32;

const POOL_KNIVES = 24;
const POOL_CORN = 24;
const WORLD_END_X = ESCAPE_M * PX_PER_M;

/** The camera's left edge in world coordinates: the turkey sits `offset` px into the screen. */
export function cameraXOf(state) {
  return Math.max(0, state.turkey.x - state.turkey.offset);
}

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const turkey = {
    x: 200, y: FIELD.groundY - PLAYER.height, vy: 0, grounded: true,
    width: PLAYER.width, height: PLAYER.height, offset: 420,
    hidden: false, hideSpot: null, hideT: 0, invuln: 0,
    stamina: PLAYER.staminaMax, sprinting: false, faceBack: false,
  };
  const farmer = createFarmer();
  const knives = [];
  for (let i = 0; i < POOL_KNIVES; i += 1) {
    knives.push({ active: false, kind: KIND_KNIFE_THROWN, x: 0, y: 0, vx: 0, vy: 0, width: 0, height: 0, warn: 0, warnX: 0 });
  }
  const corns = [];
  for (let i = 0; i < POOL_CORN; i += 1) {
    corns.push({ active: false, golden: false, x: 0, y: 0, width: CORN.size, height: CORN.size });
  }
  // Hide spots are laid out once per run from the seeded generator: hay bales in the
  // farmyard and barn, crates in the kitchen. Ovens sit at fixed kitchen positions.
  const hides = [];
  {
    let x = 900;
    while (x < WORLD_END_X - 400) {
      const kind = x < 9000 ? 'hay' : 'crate';
      hides.push({ x, kind, width: 110 });
      x += HIDE.gapMin + random() * (HIDE.gapMax - HIDE.gapMin);
    }
  }
  const ovens = OVEN.zones.map((x) => ({ x, width: OVEN.width }));
  const feathers = [];
  for (let i = 0; i < 40; i += 1) feathers.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0 });

  const state = {
    turkey, farmer, knives, corns, hides, ovens, feathers,
    score: 0, lives: LIVES_START, distance: 0, stage: 0,
    elapsed: 0, over: null, shake: 0, flash: 0, toast: '', toastT: 0,
    cornTimer: 1.2, goldTimer: CORN.goldInterval, fallTimer: 2,
    ovenBurn: 0, best: 0,
  };

  function reset() {
    turkey.x = 200;
    turkey.offset = 420;
    turkey.y = FIELD.groundY - PLAYER.height;
    turkey.vy = 0;
    turkey.grounded = true;
    turkey.hidden = false;
    turkey.hideSpot = null;
    turkey.hideT = 0;
    turkey.invuln = 0;
    turkey.stamina = PLAYER.staminaMax;
    turkey.sprinting = false;
    turkey.faceBack = false;
    farmer.x = -300;
    farmer.state = 'patrol';
    farmer.stateT = 0;
    farmer.throwTimer = 2;
    farmer.telegraph = 0;
    farmer.lookT = 0;
    farmer.cornering = false;
    farmer.spottedFlash = 0;
    for (const knife of knives) knife.active = false;
    for (const corn of corns) corn.active = false;
    for (const feather of feathers) feather.active = false;
    state.score = 0;
    state.lives = LIVES_START;
    state.distance = 0;
    state.stage = 0;
    state.elapsed = 0;
    state.over = null;
    state.shake = 0;
    state.flash = 0;
    state.toast = '';
    state.toastT = 0;
    state.cornTimer = 1.2;
    state.goldTimer = CORN.goldInterval;
    state.fallTimer = 2;
    state.ovenBurn = 0;
  }

  function freeKnife() {
    for (const knife of knives) if (!knife.active) return knife;
    return null;
  }

  function freeCorn() {
    for (const corn of corns) if (!corn.active) return corn;
    return null;
  }

  function burstFeathers(x, y) {
    let made = 0;
    for (const feather of feathers) {
      if (feather.active) continue;
      feather.active = true;
      feather.x = x;
      feather.y = y;
      feather.vx = (random() - 0.5) * 360;
      feather.vy = -120 - random() * 200;
      feather.life = 0.7 + random() * 0.4;
      made += 1;
      if (made >= 10) break;
    }
  }

  function spawnThrownKnife(x, y) {
    const knife = freeKnife();
    if (knife === null) return;
    knife.active = true;
    knife.kind = KIND_KNIFE_THROWN;
    knife.width = KNIFE.thrownWidth;
    knife.height = KNIFE.thrownHeight;
    knife.x = x;
    knife.y = y;
    knife.vx = KNIFE.thrownSpeed;
    knife.vy = 0;
    knife.warn = 0;
  }

  function spawnFallingKnife() {
    const knife = freeKnife();
    if (knife === null) return;
    const cameraX = cameraXOf(state);
    knife.active = true;
    knife.kind = KIND_KNIFE_FALLING;
    knife.width = KNIFE.fallWidth;
    knife.height = KNIFE.fallHeight;
    knife.x = cameraX + 200 + random() * 900;
    knife.y = -knife.height;
    knife.vx = 0;
    knife.vy = 0;
    knife.warn = KNIFE.fallWarn;
    knife.warnX = knife.x;
  }

  function spawnCorn(golden) {
    const corn = freeCorn();
    if (corn === null) return;
    const cameraX = cameraXOf(state);
    corn.active = true;
    corn.golden = golden;
    corn.x = cameraX + 900 + random() * 340;
    corn.y = FIELD.groundY - CORN.size;
  }

  function nearestHideSpot() {
    let bestSpot = null;
    let bestDist = Infinity;
    for (const spot of hides) {
      const d = Math.abs(spot.x + spot.width / 2 - (turkey.x + turkey.width / 2));
      if (d < bestDist) {
        bestDist = d;
        bestSpot = spot;
      }
    }
    return bestDist < HIDE.radius + 40 ? bestSpot : null;
  }

  function hurtTurkey(events, fromX) {
    if (turkey.invuln > 0 || state.over !== null) return events;
    state.lives -= 1;
    turkey.invuln = PLAYER.invulnerable;
    state.shake = 0.45;
    state.flash = 0.25;
    burstFeathers(turkey.x + turkey.width / 2, turkey.y + 20);
    turkey.x = Math.min(WORLD_END_X, turkey.x + 180);
    farmer.x = Math.max(0, farmer.x - 220);
    events |= EVENT_HIT;
    if (state.lives <= 0) {
      state.over = 'caught';
      events |= EVENT_OVER;
    }
    return events;
  }

  /**
   * One fixed step. `controls` is { steer: -1|0|1, jump: bool, hide: bool, sprint: bool }.
   * With `harmless` set (the title screen's backdrop) things move but nothing touches the
   * turkey and nothing scores.
   */
  function step(dt, controls, harmless) {
    let events = 0;
    if (state.over !== null) return events;
    state.elapsed += dt;
    if (state.shake > 0) state.shake -= dt;
    if (state.flash > 0) state.flash -= dt;
    if (state.toastT > 0) state.toastT -= dt;
    if (turkey.invuln > 0) turkey.invuln = Math.max(0, turkey.invuln - dt);
    for (const feather of feathers) {
      if (!feather.active) continue;
      feather.life -= dt;
      feather.x += feather.vx * dt;
      feather.y += feather.vy * dt;
      feather.vy += 900 * dt;
      if (feather.life <= 0 || feather.y > FIELD.groundY + 30) feather.active = false;
    }

    // --- the turkey: run, steer, sprint, jump, hide ---
    const wasHidden = turkey.hidden;
    if (controls.hide && turkey.grounded && !wasHidden) {
      const spot = nearestHideSpot();
      if (spot !== null) {
        turkey.hidden = true;
        turkey.hideSpot = spot;
        turkey.hideT = 0;
      }
    }
    if (turkey.hidden) {
      turkey.hideT += dt;
      if (!controls.hide || turkey.hideT > HIDE.maxStay || controls.jump || controls.steer !== 0) {
        turkey.hidden = false;
        turkey.hideSpot = null;
      }
    }
    if (!turkey.hidden) {
      const sprint = controls.sprint && turkey.stamina > 1;
      turkey.sprinting = sprint;
      if (sprint) turkey.stamina = Math.max(0, turkey.stamina - PLAYER.staminaDrain * dt);
      else turkey.stamina = Math.min(PLAYER.staminaMax, turkey.stamina + PLAYER.staminaRegen * dt);
      // The world scrolls at the run speed; steering moves the turkey across the screen,
      // so holding right can never outrun the farmer for good — only sprinting and
      // hiding break his chase.
      const speed = PLAYER.runSpeed * (sprint ? PLAYER.sprintMult : 1);
      turkey.x += speed * dt;
      turkey.offset = Math.max(120, Math.min(1120, turkey.offset + controls.steer * PLAYER.steerSpeed * dt));
      turkey.x = Math.min(turkey.x, WORLD_END_X);
      if (controls.jump && turkey.grounded) {
        turkey.vy = PLAYER.jumpVelocity;
        turkey.grounded = false;
      }
    } else {
      turkey.sprinting = false;
      turkey.stamina = Math.min(PLAYER.staminaMax, turkey.stamina + PLAYER.staminaRegen * dt);
    }
    if (!turkey.grounded) {
      turkey.vy += PLAYER.gravity * dt;
      turkey.y += turkey.vy * dt;
      if (turkey.y >= FIELD.groundY - PLAYER.height) {
        turkey.y = FIELD.groundY - PLAYER.height;
        turkey.vy = 0;
        turkey.grounded = true;
      }
    }
    turkey.faceBack = farmer.state === FARMER_CHASE && farmer.x < turkey.x && turkey.x - farmer.x < 500;

    // --- distance, score, stage (skipped for the harmless title backdrop) ---
    const distanceM = Math.floor(turkey.x / PX_PER_M);
    if (!harmless) {
      if (distanceM > state.distance) {
        state.score += distanceM - state.distance;
        state.distance = distanceM;
      }
      const stage = stageFor(state.distance);
      if (stage !== state.stage) {
        state.stage = stage;
        state.score += stageClearBonus(stage);
        state.toast = stage === 1 ? 'STAGE 2 — THE BARN!' : 'STAGE 3 — THE KITCHEN!';
        state.toastT = 2.2;
        events |= EVENT_STAGE;
      }
    }
    if (state.distance >= ESCAPE_M) {
      state.over = 'escaped';
      state.score += 500;
      events |= EVENT_ESCAPED | EVENT_OVER;
      return events;
    }

    // --- the farmer ---
    events |= updateFarmer(state, dt, spawnThrownKnife);
    if (events & EVENT_SPOTTED) state.toast = 'SPOTTED! RUN!';
    if (events & EVENT_SPOTTED) state.toastT = 1.0;

    // --- corn spawns ---
    state.cornTimer -= dt;
    if (state.cornTimer <= 0) {
      spawnCorn(false);
      state.cornTimer = CORN.interval;
    }
    state.goldTimer -= dt;
    if (state.goldTimer <= 0) {
      spawnCorn(true);
      state.goldTimer = CORN.goldInterval;
    }

    // --- falling knives, kitchen only ---
    if (state.stage === 2) {
      state.fallTimer -= dt;
      if (state.fallTimer <= 0) {
        spawnFallingKnife();
        state.fallTimer = KNIFE.fallInterval;
      }
    }

    // --- knives move and hit ---
    for (const knife of knives) {
      if (!knife.active) continue;
      if (knife.kind === KIND_KNIFE_FALLING && knife.warn > 0) {
        knife.warn -= dt;
        continue;
      }
      knife.x += knife.vx * dt;
      knife.y += knife.vy * dt;
      if (knife.kind === KIND_KNIFE_FALLING) knife.vy = KNIFE.fallSpeed;
      const cameraX = cameraXOf(state);
      if (knife.x < cameraX - 200 || knife.x > cameraX + 1500 || knife.y > FIELD.groundY + 40) {
        knife.active = false;
        continue;
      }
      if (harmless) continue;
      if (turkey.hidden) {
        // A hay bale or crate stops a thrown knife with a clink.
        if (knife.kind === KIND_KNIFE_THROWN && overlaps(knife, { x: turkey.hideSpot.x, y: FIELD.groundY - 70, width: turkey.hideSpot.width, height: 70 })) {
          knife.active = false;
        }
        continue;
      }
      if (overlaps(knife, turkey)) {
        knife.active = false;
        events = hurtTurkey(events, knife.x);
        if (state.over !== null) return events;
      }
    }

    // --- corn pickups ---
    for (const corn of corns) {
      if (!corn.active) continue;
      const cameraX = cameraXOf(state);
      if (corn.x < cameraX - 100) {
        corn.active = false;
        continue;
      }
      if (harmless) continue;
      if (!turkey.hidden && overlaps(corn, turkey)) {
        corn.active = false;
        if (corn.golden) {
          state.score += CORN.goldPoints;
          if (state.lives < LIVES_MAX) state.lives += 1;
          events |= EVENT_GOLD;
        } else {
          state.score += CORN.points;
          events |= EVENT_CORN;
        }
      }
    }

    // --- the oven's glow burns a turkey that lingers in it ---
    if (state.stage === 2 && !turkey.hidden && turkey.grounded && !harmless) {
      let inOven = false;
      for (const oven of ovens) {
        if (turkey.x + turkey.width > oven.x && turkey.x < oven.x + oven.width) {
          inOven = true;
          break;
        }
      }
      if (inOven) {
        state.ovenBurn += dt;
        if (state.ovenBurn > OVEN.burnTime) {
          state.ovenBurn = 0;
          events = hurtTurkey(events, turkey.x);
          if (state.over !== null) return events;
        }
      } else {
        state.ovenBurn = 0;
      }
    }

    // --- the farmer catches the turkey with his hands ---
    if (!harmless && !turkey.hidden && turkey.invuln === 0) {
      const gap = turkey.x - farmer.x;
      if (gap > 0 && gap < FARMER.catchRange && turkey.grounded) {
        events = hurtTurkey(events, farmer.x);
      }
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
