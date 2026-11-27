// The farmer's brain: a three-state chase AI — patrol, chase, search — plus the kitchen
// corner. He patrols the left edge, spots the turkey inside his vision cone (never while
// it hides), chases it down, and when he loses the trail he searches the last place he saw
// it before giving up. In the kitchen he corners: faster, and he throws more often. The
// telegraph before each throw is the fair warning: arm up, "!", then the knife flies.

import { FARMER } from './config.js';

export const FARMER_PATROL = 'patrol';
export const FARMER_CHASE = 'chase';
export const FARMER_SEARCH = 'search';

export const EVENT_SPOTTED = 64;

export function createFarmer() {
  return {
    x: -300,
    state: FARMER_PATROL,
    stateT: 0,
    lastSeenX: 0,
    loseT: 0,
    throwTimer: 2,
    telegraph: 0,
    lookT: 0,
    walkPhase: 0,
    cornering: false,
    spottedFlash: 0,
  };
}

/** True when the farmer can see the turkey right now: ahead of him, in range, not hidden. */
export function farmerSeesTurkey(state) {
  const turkey = state.turkey;
  const farmer = state.farmer;
  if (turkey.hidden) return false;
  const gap = turkey.x - farmer.x;
  return gap > 0 && gap < FARMER.visionRange;
}

/**
 * One step of the farmer. `spawnThrownKnife(x, y)` is the world's knife pool hook; the
 * farmer only decides when to throw, the world owns the knives. Returns EVENT_SPOTTED
 * on the step the farmer first spots the turkey.
 */
export function updateFarmer(state, dt, spawnThrownKnife) {
  const farmer = state.farmer;
  const turkey = state.turkey;
  const stage = state.stage;
  let events = 0;
  farmer.stateT += dt;
  farmer.walkPhase += dt * 8;
  if (farmer.spottedFlash > 0) farmer.spottedFlash -= dt;

  const sees = farmerSeesTurkey(state);
  const gap = turkey.x - farmer.x;
  farmer.cornering = stage === 2 && farmer.state === FARMER_CHASE && gap < 260;

  if (farmer.state === FARMER_PATROL) {
    // Stalk: close in on a point 380 px behind the turkey, from either side, so the
    // turkey is in his vision cone again and the chase resumes. He never outruns the
    // turkey's sprint, but he never falls behind for good either.
    const target = turkey.x - 380;
    const dx = target - farmer.x;
    if (Math.abs(dx) > 8) farmer.x += Math.sign(dx) * FARMER.patrolSpeed * dt;
    if (sees) {
      farmer.state = FARMER_CHASE;
      farmer.stateT = 0;
      farmer.loseT = 0;
      farmer.throwTimer = FARMER.throwInterval[stage];
      farmer.spottedFlash = 0.7;
      events |= EVENT_SPOTTED;
    }
    return events;
  }

  if (farmer.state === FARMER_CHASE) {
    const speed = farmer.cornering ? FARMER.cornerSpeed : FARMER.chaseSpeed;
    farmer.x += speed * dt;
    if (sees) {
      farmer.lastSeenX = turkey.x;
      farmer.loseT = 0;
    } else {
      farmer.loseT += dt;
      if (farmer.loseT > 1.0) {
        farmer.state = FARMER_SEARCH;
        farmer.stateT = 0;
        farmer.lookT = 0;
        return events;
      }
    }
    // Throw: telegraph first (arm up, "!"), then the knife flies at the turkey's height.
    if (farmer.telegraph > 0) {
      farmer.telegraph -= dt;
      if (farmer.telegraph <= 0) {
        spawnThrownKnife(farmer.x + 70, turkey.y + 24);
        farmer.throwTimer = FARMER.throwInterval[stage];
      }
    } else {
      farmer.throwTimer -= dt;
      if (farmer.throwTimer <= 0) farmer.telegraph = FARMER.telegraph;
    }
    return events;
  }

  // SEARCH: walk to the last place he saw the turkey, look around ("?"), then give up.
  const target = farmer.lastSeenX;
  const dx = target - farmer.x;
  if (Math.abs(dx) > 12) {
    farmer.x += Math.sign(dx) * FARMER.searchSpeed * dt;
  } else if (farmer.lookT <= 0) {
    farmer.lookT = FARMER.searchLook;
  } else {
    farmer.lookT -= dt;
    if (sees) {
      farmer.state = FARMER_CHASE;
      farmer.stateT = 0;
      farmer.loseT = 0;
      farmer.throwTimer = FARMER.throwInterval[stage];
      farmer.spottedFlash = 0.7;
      events |= EVENT_SPOTTED;
    } else if (farmer.lookT <= 0) {
      farmer.state = FARMER_PATROL;
      farmer.stateT = 0;
    }
  }
  return events;
}
