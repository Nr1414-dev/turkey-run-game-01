// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there, with the HUD over it. The game moves between four screens: title, play, paused
// and game over (escaped or caught). The best score lives only for this visit: no
// localStorage, no cookies, no network — the game runs offline from its own files.
//
// ?seed=N fixes the random pattern. ?shot=title|play|hide|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot.
import { LIVES_START, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CORN, EVENT_ESCAPED, EVENT_GOLD, EVENT_HIT, EVENT_OVER, EVENT_STAGE } from './world.js';
import { EVENT_SPOTTED } from './farmer.js';
import { ACTION_CONFIRM, ACTION_JUMP, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createHud } from './hud.js';
import { playCorn, playFanfare, playGold, playHit, playSpotted, playStageClear, unlockAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const hud = createHud(renderer);

// A small debug hook for play-testing (and for the finalist review): the live state.
// Set here so shot scenes expose it too; runGame adds the screen and best getters.
window.__game = { state: world.state };

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen);
    hud.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = 0;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(`Playing. ${LIVES_START} lives. Run 1400 metres to escape.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) best = world.state.score;
    if (world.state.over === 'escaped') {
      playFanfare();
      announce(`Escaped! Score ${world.state.score}. Best this session ${best}.`);
    } else {
      announce(`Caught for dinner. Score ${world.state.score}. Best this session ${best}.`);
    }
  }

  function handleActions(actions) {
    if (actions & ACTION_CONFIRM) unlockAudio();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step(actions) {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { steer: 0, jump: false, hide: false, sprint: false }, true);
      return;
    }
    const controls = {
      steer: input.steer(),
      jump: Boolean(actions & ACTION_JUMP),
      hide: input.hiding(),
      sprint: input.sprinting(),
    };
    const events = world.step(STEP, controls, false);
    if (events & EVENT_SPOTTED) playSpotted();
    if (events & EVENT_CORN) playCorn();
    if (events & EVENT_GOLD) playGold();
    if (events & EVENT_STAGE) playStageClear();
    if (events & EVENT_HIT) {
      playHit();
      announce(world.state.lives === 1 ? 'Hit. 1 life left.' : `Hit. ${world.state.lives} lives left.`);
    }
    if (events & EVENT_ESCAPED) playFanfare();
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    // One take of the queued presses per frame: handleActions reads them, step() jumps on them.
    const actions = input.takeActions();
    handleActions(actions);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(actions);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen);
    hud.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the farmer catch the turkey unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // A small debug hook for play-testing (and for the finalist review): the live state.
  window.__game = { state: world.state, screen: () => screen, best: () => best };

  announce('Gobble or Dinner. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
