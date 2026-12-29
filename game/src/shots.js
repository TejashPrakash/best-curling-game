// Deterministic, DOM-free screenshot staging for ?shot=cover|aim|sweep|end.
// Simulates real deliveries through the physics, AI, and rules engine from a fresh world.
import { planAiShot } from './ai.js';
import { PHYSICS, STEP, TEAM } from './config.js';
import { createRandom } from './random.js';
import { PHASE } from './world.js';

function settleCurrentDelivery(world, sweepFromY = Infinity, maxSteps = 1200) {
  for (let i = 0; i < maxSteps; i += 1) {
    if (world.state.phase !== PHASE.SLIDING) break;
    const active = world.state.stones.find((s) => s.id === world.state.deliveredStoneId);
    const shouldSweep = Boolean(active && active.active && active.y >= sweepFromY);
    world.step(STEP, {
      aimDelta: 0,
      pointerAimX: null,
      spinToggle: 0,
      weightSet: null,
      throwRequested: false,
      sweeping: shouldSweep,
    });
  }
}

function playAiEnd(world, aiRandom) {
  for (let safety = 0; safety < 18; safety += 1) {
    if (world.state.phase === PHASE.END_SUMMARY || world.state.phase === PHASE.MATCH_OVER) break;
    if (world.state.phase === PHASE.AIM || world.state.phase === PHASE.AI_THINK) {
      const plan = planAiShot(world.state, aiRandom);
      world.deliverStone(plan.aimX, plan.weight, plan.spin, plan);
    }
    while (world.state.phase === PHASE.SLIDING) {
      world.step(STEP, null);
    }
  }
}

function deliverPair(world, shots) {
  for (let i = 0; i < shots.length; i += 1) {
    const s = shots[i];
    world.state.turn = s.team;
    world.deliverStone(s.aimX, s.weight, s.spin, null);
    settleCurrentDelivery(world, s.sweepFromY ?? Infinity);
  }
}

const MID_END_HOUSE = [
  { team: TEAM.FIRTH, aimX: -1.02, weight: 0.502, spin: 1 },
  { team: TEAM.EMBERS, aimX: 1.28, weight: 0.506, spin: -1 },
  { team: TEAM.FIRTH, aimX: -0.78, weight: 0.34, spin: 1 },
  { team: TEAM.EMBERS, aimX: -1.48, weight: 0.502, spin: 1 },
  { team: TEAM.FIRTH, aimX: 0.88, weight: 0.52, spin: -1 },
];

// End 4 cover layout: 2 red and 2 blue stones in the 12-foot house + 1 red and 1 blue wing guard,
// leaving a clean draw channel down the left-centre for the swept stone in play.
const COVER_END4_HOUSE = [
  { team: TEAM.FIRTH, aimX: -0.45, weight: 0.512, spin: 1 },   // Blue in right-centre 4/8-ft
  { team: TEAM.EMBERS, aimX: 0.52, weight: 0.502, spin: -1 },  // Red in left-centre 4-ft
  { team: TEAM.FIRTH, aimX: 1.65, weight: 0.495, spin: -1 },   // Blue in right 8-ft
  { team: TEAM.EMBERS, aimX: -1.62, weight: 0.508, spin: 1 },  // Red in left 8-ft
  { team: TEAM.FIRTH, aimX: 1.68, weight: 0.345, spin: -1 },   // Blue guard on right wing
  { team: TEAM.EMBERS, aimX: -2.05, weight: 0.34, spin: 1 },   // Red guard on left wing
];

function deliverUntilPosition(world, aimX, weight, spin, sweepStartY, stopAtY) {
  world.deliverStone(aimX, weight, spin, null);
  for (let i = 0; i < 900; i += 1) {
    if (world.state.phase !== PHASE.SLIDING) break;
    const stone = world.state.stones.find((s) => s.id === world.state.deliveredStoneId);
    if (!stone || !stone.active) break;
    const sweeping = stone.y >= sweepStartY;
    world.step(STEP, {
      aimDelta: 0,
      pointerAimX: null,
      spinToggle: 0,
      weightSet: null,
      throwRequested: false,
      sweeping,
    });
    if (stone.y >= stopAtY) break;
  }
}

/**
 * Stage one of the deterministic scenes (`cover`, `aim`, `sweep`, `end`) on `world`
 * and return `{ screen }` for the renderer. Completely DOM-free.
 */
export function stageShot(name, world) {
  const aiRandom = createRandom(11);
  world.resetMatch();

  if (name === 'end') {
    playAiEnd(world, aiRandom);
    return { screen: 'play' };
  }

  // Play End 1 naturally via real AI & physics.
  playAiEnd(world, aiRandom);
  if (world.state.phase === PHASE.END_SUMMARY) world.advanceToNextEnd();

  if (name === 'cover') {
    // Play Ends 2 and 3 to reach End 4 of 4 with a non-level score (Embers 5 — 3 Firth).
    playAiEnd(world, aiRandom);
    if (world.state.phase === PHASE.END_SUMMARY) world.advanceToNextEnd();
    playAiEnd(world, aiRandom);
    if (world.state.phase === PHASE.END_SUMMARY) world.advanceToNextEnd();

    // Build End 4 house with 2 red & 2 blue in the 12-foot + 1 red & 1 blue guard.
    deliverPair(world, COVER_END4_HOUSE);
    world.state.turn = TEAM.EMBERS;
    deliverUntilPosition(world, -0.82, 0.508, 1, 22.0, 36.8);
    return { screen: 'play' };
  }

  // End 2 for `aim` and `sweep`.
  deliverPair(world, MID_END_HOUSE);

  if (name === 'aim') {
    world.state.turn = TEAM.EMBERS;
    world.state.phase = PHASE.AIM;
    world.state.aimX = -1.32;
    world.state.spin = 1;
    world.state.weight = PHYSICS.drawWeightHint + 0.01;
    world.state.previewDirty = true;
    world.updatePreview();
    return { screen: 'play' };
  }

  // `sweep`: End 2 draw-weight stone mid-slide with sweeping active and long visible brush trail.
  world.state.turn = TEAM.EMBERS;
  deliverUntilPosition(world, -0.86, 0.508, 1, 23.5, 35.5);
  return { screen: 'play' };
}
