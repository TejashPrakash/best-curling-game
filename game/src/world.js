// Match & end state machine, delivery lifecycle, trajectory preview, and fixed-step updates.
import { MATCH, PHYSICS, SHEET, STEP, TEAM, TEAM_INFO } from './config.js';
import { planAiShot, shouldAiSweep } from './ai.js';
import { resolveCollisions } from './collisions.js';
import { addImpactEffects, addLabel, clearEndEffects, createEffects, recordMotionEffects, stepEffects } from './effects.js';
import { stepStones } from './physics.js';
import { distanceToButton, enforceSheetRules, isMatchComplete, nextHammer, otherTeam, scoreEnd } from './rules.js';
import { clamp, computeCameraTopY, deliveryVelocity, weightToSpeed } from './sheet.js';
import { createSweepState, resetSweep, updateSweep } from './sweep.js';

export const PHASE = {
  AIM: 'aim',
  AI_THINK: 'aiThink',
  SLIDING: 'sliding',
  END_SUMMARY: 'endSummary',
  MATCH_OVER: 'matchOver',
};

export const EVENT = {
  NONE: 0,
  CLACK: 1,
  HARD_HIT: 2,
  HOGGED: 4,
  END_DONE: 8,
  MATCH_DONE: 16,
  SWEEPING: 32,
};

export function createWorld(random) {
  const fx = createEffects();
  const sweep = createSweepState();

  const state = {
    end: 1,
    isExtraEnd: false,
    hammer: MATCH.initialHammer,
    turn: otherTeam(MATCH.initialHammer),
    phase: PHASE.AIM,
    stonesLeft: { [TEAM.EMBERS]: MATCH.stonesPerTeam, [TEAM.FIRTH]: MATCH.stonesPerTeam },
    scores: { [TEAM.EMBERS]: 0, [TEAM.FIRTH]: 0 },
    scorecard: [],
    stones: [],
    nextStoneId: 1,
    deliveredStoneId: -1,
    camTopY: 46.55,
    aimX: 0,
    spin: 1, // +1 = in-turn (curls right), -1 = out-turn (curls left)
    weight: PHYSICS.drawWeightHint,
    shotSpin: 1,
    shotWeight: PHYSICS.drawWeightHint,
    aiThinkTimer: 0,
    aiPlan: null,
    endResult: null,
    nextHammerTeam: MATCH.initialHammer,
    lastHitSpeed: 0,
    sweep,
    fx,
    previewPoints: [],
    previewDirty: true,
    shotCounter: 0,
  };

  function resetMatch() {
    state.end = 1;
    state.isExtraEnd = false;
    state.hammer = MATCH.initialHammer;
    state.scores[TEAM.EMBERS] = 0;
    state.scores[TEAM.FIRTH] = 0;
    state.scorecard.length = 0;
    state.shotCounter = 0;
    startEnd(1, MATCH.initialHammer, false);
  }

  function startEnd(endNumber, hammerTeam, isExtra) {
    state.end = endNumber;
    state.isExtraEnd = isExtra;
    state.hammer = hammerTeam;
    state.turn = otherTeam(hammerTeam);
    state.stonesLeft[TEAM.EMBERS] = MATCH.stonesPerTeam;
    state.stonesLeft[TEAM.FIRTH] = MATCH.stonesPerTeam;
    state.stones.length = 0;
    state.nextStoneId = 1;
    state.deliveredStoneId = -1;
    state.camTopY = computeCameraTopY(null);
    state.aimX = -0.95;
    state.spin = 1;
    state.weight = PHYSICS.drawWeightHint;
    state.endResult = null;
    state.aiPlan = null;
    state.previewDirty = true;
    resetSweep(sweep);
    clearEndEffects(fx);
    beginTurn();
  }

  function beginTurn() {
    resetSweep(sweep);
    state.deliveredStoneId = -1;
    state.aiPlan = null;
    state.previewDirty = true;
    if (state.turn === TEAM.EMBERS) {
      state.phase = PHASE.AIM;
      state.camTopY = computeCameraTopY(null);
    } else {
      state.phase = PHASE.AI_THINK;
      state.aiThinkTimer = 0.55;
      state.camTopY = computeCameraTopY(null);
    }
  }

  function findStone(id) {
    for (let i = 0; i < state.stones.length; i += 1) {
      if (state.stones[i].id === id) return state.stones[i];
    }
    return null;
  }

  function deliverStone(aimX, weight, spin, aiPlan = null) {
    const team = state.turn;
    if (state.stonesLeft[team] <= 0) return null;

    state.stonesLeft[team] -= 1;
    state.shotCounter += 1;
    const clampedWeight = clamp(weight, 0, 1);
    const resolvedSpin = spin >= 0 ? 1 : -1;
    state.shotWeight = clampedWeight;
    state.shotSpin = resolvedSpin;
    const speed = weightToSpeed(clampedWeight);
    const vel = deliveryVelocity(clamp(aimX, -PHYSICS.maxAimX, PHYSICS.maxAimX), speed);
    const stone = {
      id: state.nextStoneId,
      team,
      x: SHEET.hackX,
      y: SHEET.hackY,
      vx: vel.vx,
      vy: vel.vy,
      spin: resolvedSpin,
      angle: 0,
      active: true,
      crossedFarHog: false,
      hitCount: 0,
    };
    state.nextStoneId += 1;
    state.deliveredStoneId = stone.id;
    state.stones.push(stone);
    state.aiPlan = aiPlan;
    state.phase = PHASE.SLIDING;
    resetSweep(sweep);
    return stone;
  }

  /** Recompute projected trajectory preview while player aims. */
  function updatePreview() {
    if (!state.previewDirty) return;
    state.previewDirty = false;
    const pts = [];
    const vel = deliveryVelocity(clamp(state.aimX, -PHYSICS.maxAimX, PHYSICS.maxAimX), weightToSpeed(state.weight));
    const ghost = [{
      id: 0,
      team: TEAM.EMBERS,
      x: SHEET.hackX,
      y: SHEET.hackY,
      vx: vel.vx,
      vy: vel.vy,
      spin: state.spin,
      angle: 0,
      active: true,
      crossedFarHog: false,
      hitCount: 0,
    }];

    for (let i = 0; i < 820; i += 1) {
      const moving = stepStones(ghost, STEP, -1);
      if (i % 6 === 0 || !moving) {
        pts.push({ x: ghost[0].x, y: ghost[0].y });
      }
      if (!moving || ghost[0].y > SHEET.farBackY + 0.6 || Math.abs(ghost[0].x) > SHEET.halfWidth) break;
    }
    state.previewPoints = pts;
  }

  function finishDelivery(removedThisStep) {
    const delivered = findStone(state.deliveredStoneId);
    const wasHogged = removedThisStep.some((r) => r.reason === 'hogged');

    // Callout for draw to the button when no hog/out occurred.
    if (!wasHogged && delivered && delivered.active) {
      const dist = distanceToButton(delivered);
      const color = TEAM_INFO[delivered.team].stoneLight;
      if (dist <= SHEET.button + 0.14) {
        addLabel(fx, 'DRAW TO THE BUTTON!', delivered.x, delivered.y + 0.45, '#f7e08b', 2.2, 1.05);
      }
    }

    const totalRemaining = state.stonesLeft[TEAM.EMBERS] + state.stonesLeft[TEAM.FIRTH];
    if (totalRemaining === 0) {
      const res = scoreEnd(state.stones);
      if (res.team && res.points > 0) {
        state.scores[res.team] += res.points;
      }
      state.scorecard.push({
        end: state.end,
        embers: res.team === TEAM.EMBERS ? res.points : 0,
        firth: res.team === TEAM.FIRTH ? res.points : 0,
      });
      state.endResult = res;
      state.nextHammerTeam = nextHammer(state.hammer, res);

      if (res.team && res.points > 0) {
        const isSteal = res.team !== state.hammer;
        const ptsText = `+${res.points} ${TEAM_INFO[res.team].name}`;
        addLabel(
          fx,
          isSteal ? `STEAL! ${ptsText}` : ptsText,
          0,
          SHEET.farTeeY,
          TEAM_INFO[res.team].stoneLight,
          2.6,
          1.2,
        );
      } else {
        addLabel(fx, 'BLANK END', 0, SHEET.farTeeY, '#d8e0eb', 2.2, 1.05);
      }

      if (isMatchComplete(state.end, state.scores)) {
        state.phase = PHASE.MATCH_OVER;
        return EVENT.MATCH_DONE;
      }
      state.phase = PHASE.END_SUMMARY;
      return EVENT.END_DONE;
    }

    state.turn = otherTeam(state.turn);
    beginTurn();
    return EVENT.NONE;
  }

  function advanceToNextEnd() {
    if (state.phase !== PHASE.END_SUMMARY) return;
    const nextEnd = state.end + 1;
    startEnd(nextEnd, state.nextHammerTeam, nextEnd > MATCH.ends);
  }

  function step(dt, inputState) {
    let events = EVENT.NONE;
    state.lastHitSpeed = 0;

    if (state.phase === PHASE.AIM) {
      if (inputState) {
        if (inputState.aimDelta !== 0) {
          state.aimX = clamp(state.aimX + inputState.aimDelta * dt * 1.9, -PHYSICS.maxAimX, PHYSICS.maxAimX);
          state.previewDirty = true;
        }
        if (inputState.pointerAimX !== null) {
          state.aimX = clamp(inputState.pointerAimX, -PHYSICS.maxAimX, PHYSICS.maxAimX);
          state.previewDirty = true;
        }
        if (inputState.spinToggle !== 0) {
          state.spin = inputState.spinToggle;
          state.previewDirty = true;
        }
        if (inputState.weightSet !== null) {
          state.weight = clamp(inputState.weightSet, 0, 1);
          state.previewDirty = true;
        }
        if (inputState.throwRequested) {
          deliverStone(state.aimX, state.weight, state.spin, null);
        }
      }
      updatePreview();
      stepEffects(fx, dt, random);
      return events;
    }

    if (state.phase === PHASE.AI_THINK) {
      state.aiThinkTimer -= dt;
      stepEffects(fx, dt, random);
      if (state.aiThinkTimer <= 0) {
        const plan = planAiShot(state, random);
        deliverStone(plan.aimX, plan.weight, plan.spin, plan);
      }
      return events;
    }

    if (state.phase === PHASE.SLIDING) {
      const delivered = findStone(state.deliveredStoneId);
      const deliveredMoving = Boolean(delivered && delivered.active && Math.hypot(delivered.vx, delivered.vy) > PHYSICS.stopSpeed);

      let wantsSweep = false;
      if (deliveredMoving && delivered.hitCount === 0) {
        if (delivered.team === TEAM.EMBERS) {
          wantsSweep = Boolean(inputState && inputState.sweeping);
        } else if (state.aiPlan) {
          wantsSweep = shouldAiSweep(delivered, state.aiPlan.targetY, state.aiPlan.allowSweep);
        }
      }

      const isSweeping = updateSweep(sweep, wantsSweep, deliveredMoving, dt);
      if (isSweeping) events |= EVENT.SWEEPING;

      const anyMoving = stepStones(state.stones, dt, isSweeping ? state.deliveredStoneId : -1);
      const hits = resolveCollisions(state.stones);

      for (let i = 0; i < hits.length; i += 1) {
        const h = hits[i];
        const hard = h.speed >= PHYSICS.hardHitSpeed;
        state.lastHitSpeed = Math.max(state.lastHitSpeed, h.speed);
        addImpactEffects(fx, h, hard);
        events |= EVENT.CLACK;
        if (hard) events |= EVENT.HARD_HIT;
      }

      const removed = enforceSheetRules(state.stones, state.deliveredStoneId, !anyMoving);
      for (let i = 0; i < removed.length; i += 1) {
        const r = removed[i];
        if (r.reason === 'hogged') {
          addLabel(fx, 'HOGGED', r.stone.x, Math.min(r.stone.y, SHEET.farHogY - 0.3), '#f07167', 2.2, 1.05);
          events |= EVENT.HOGGED;
        } else if (r.stone.id !== state.deliveredStoneId) {
          addLabel(fx, 'TAKE-OUT!', r.stone.x, Math.min(r.stone.y, SHEET.farBackY - 0.3), '#f7d56b', 1.9, 1.0);
        }
      }

      recordMotionEffects(fx, delivered, isSweeping, sweep.phase, dt, random);
      stepEffects(fx, dt, random);

      state.camTopY = computeCameraTopY(delivered && delivered.active ? delivered : null);

      if (!anyMoving) {
        events |= finishDelivery(removed);
      }
      return events;
    }

    // End summary or match over: just animate lingering particles/labels.
    stepEffects(fx, dt, random);
    return events;
  }

  resetMatch();

  return {
    state,
    resetMatch,
    startEnd,
    deliverStone,
    advanceToNextEnd,
    updatePreview,
    step,
  };
}
