// Boot and main fixed-timestep game loop for Frostmere Curling Club.
// Supports ?seed=N for deterministic AI and ?shot=cover|aim|sweep|end for staged renders.
import { STEP, TEAM } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createInput, UI_ACTION } from './input.js';
import { drawEndSummaryCard, drawHud, drawMatchOverCard, drawPausedScreen, drawTitleScreen } from './hud.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import { createWorld, EVENT, PHASE } from './world.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');

const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function renderScene(screen, dragState) {
  renderer.beginFrame();
  renderer.drawSheet(world.state, dragState);
  renderer.drawMinimap(world.state);
  drawHud(renderer.ctx, world.state, screen, renderer.tartanPattern);

  if (screen === 'title') {
    drawTitleScreen(renderer.ctx, renderer.tartanPattern);
  } else if (screen === 'paused') {
    drawPausedScreen(renderer.ctx);
  } else if (world.state.phase === PHASE.END_SUMMARY) {
    drawEndSummaryCard(renderer.ctx, world.state);
  } else if (world.state.phase === PHASE.MATCH_OVER) {
    drawMatchOverCard(renderer.ctx, world.state);
  }
}

function runShot(name) {
  const staged = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderScene(staged.screen, null);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, renderer.clientToLogical);
  let screen = 'title';
  let accumulator = 0;
  let last = performance.now();

  function announce(msg) {
    statusEl.textContent = msg;
  }

  function handleUi() {
    const actions = input.takeUiActions();
    if (actions === UI_ACTION.NONE) return;
    audio.unlock();

    if (actions & UI_ACTION.PAUSE) {
      if (screen === 'play') {
        screen = 'paused';
        audio.stopContinuous();
        announce('Game paused.');
      } else if (screen === 'paused') {
        screen = 'play';
        announce('Game resumed.');
      }
      return;
    }

    if (actions & UI_ACTION.RESTART && screen === 'play' && world.state.phase === PHASE.MATCH_OVER) {
      world.resetMatch();
      accumulator = 0;
      announce('New match started. End 1 of 4.');
      return;
    }

    if (actions & UI_ACTION.CONFIRM) {
      if (screen === 'title') {
        world.resetMatch();
        screen = 'play';
        accumulator = 0;
        announce('Frostmere Curling Club. End 1 of 4.');
      } else if (screen === 'paused') {
        screen = 'play';
        announce('Game resumed.');
      } else if (screen === 'play' && world.state.phase === PHASE.END_SUMMARY) {
        world.advanceToNextEnd();
        announce(`End ${world.state.end} started.`);
      } else if (screen === 'play' && world.state.phase === PHASE.MATCH_OVER) {
        world.resetMatch();
        announce('New match started. End 1 of 4.');
      }
    }
  }

  function stepOnce() {
    const sample = input.sampleWorldInput(STEP);
    const events = world.step(STEP, sample);

    if (events & EVENT.CLACK) {
      audio.playClack(world.state.lastHitSpeed);
    }
    if (events & (EVENT.END_DONE | EVENT.MATCH_DONE)) {
      const pts = world.state.endResult ? world.state.endResult.points : 0;
      audio.playScoreChime(pts);
      audio.stopContinuous();
      announce(
        world.state.phase === PHASE.MATCH_OVER
          ? `Match complete. Embers ${world.state.scores[TEAM.EMBERS]}, Firth ${world.state.scores[TEAM.FIRTH]}.`
          : `End ${world.state.end} complete. Embers ${world.state.scores[TEAM.EMBERS]}, Firth ${world.state.scores[TEAM.FIRTH]}.`,
      );
    }
    if (events & EVENT.HOGGED) {
      announce('Stone hogged and removed.');
    }

    if (world.state.phase === PHASE.SLIDING) {
      const activeStone = world.state.stones.find((s) => s.id === world.state.deliveredStoneId && s.active);
      const speed = activeStone ? Math.hypot(activeStone.vx, activeStone.vy) : 0;
      audio.updateContinuous(speed, world.state.sweep.active, world.state.sweep.phase);
    } else {
      audio.stopContinuous();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    input.syncContext(screen, world.state.phase, world.state.weight);
    handleUi();

    if (screen === 'play') {
      while (accumulator >= STEP) {
        stepOnce();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      audio.stopContinuous();
    }

    renderScene(screen, input.dragState);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'play') {
      screen = 'paused';
      audio.stopContinuous();
      announce('Game paused.');
    }
  });

  announce('Frostmere Curling Club. Press Space or click to play.');
  requestAnimationFrame(frame);
}

if (shotName) runShot(shotName);
else runGame();
