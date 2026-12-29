// Firth skip shot planner: evaluates candidate deliveries via fast forward physics
// simulations on a cloned stone array, scoring tactical outcomes with seeded noise.
import { PHYSICS, SHEET, STEP, SWEEP, TEAM } from './config.js';
import { resolveCollisions } from './collisions.js';
import { stepStones } from './physics.js';
import { distanceToButton, enforceSheetRules, otherTeam, scoreEnd } from './rules.js';
import { deliveryVelocity, weightToSpeed } from './sheet.js';
import { createSweepState, updateSweep } from './sweep.js';

const MAX_SIM_STEPS = 960;

function cloneStones(stones) {
  const out = [];
  for (let i = 0; i < stones.length; i += 1) {
    const s = stones[i];
    if (!s.active) continue;
    out.push({
      id: s.id,
      team: s.team,
      x: s.x,
      y: s.y,
      vx: s.vx,
      vy: s.vy,
      spin: s.spin,
      angle: s.angle,
      active: s.active,
      crossedFarHog: s.crossedFarHog,
      hitCount: s.hitCount,
    });
  }
  return out;
}

/** Decide whether a candidate should sweep at the current simulated step. */
export function shouldAiSweep(stone, targetY, enableSweep) {
  if (!enableSweep || !stone || !stone.active) return false;
  if (stone.hitCount > 0) return false;
  if (stone.y < 24) return false;
  const speed = Math.hypot(stone.vx, stone.vy);
  // Estimate remaining stopping distance under normal friction to see if stone needs stretching.
  const estStopDist = (speed * speed) / (2 * (PHYSICS.baseFriction + PHYSICS.dragCoeff * speed * 0.5));
  return stone.y + estStopDist < targetY - 0.15;
}

function simulateCandidate(stones, team, cand) {
  const simStones = cloneStones(stones);
  const speed = weightToSpeed(cand.weight);
  const vel = deliveryVelocity(cand.aimX, speed);
  const delivered = {
    id: 999,
    team,
    x: SHEET.hackX,
    y: SHEET.hackY,
    vx: vel.vx,
    vy: vel.vy,
    spin: cand.spin,
    angle: 0,
    active: true,
    crossedFarHog: false,
    hitCount: 0,
  };
  simStones.push(delivered);

  const sweep = createSweepState();
  for (let step = 0; step < MAX_SIM_STEPS; step += 1) {
    const wantsSweep = shouldAiSweep(delivered, cand.targetY, cand.allowSweep);
    const moving = delivered.active && Math.hypot(delivered.vx, delivered.vy) > PHYSICS.stopSpeed;
    const isSweeping = updateSweep(sweep, wantsSweep, moving, STEP);
    const anyMoving = stepStones(simStones, STEP, isSweeping ? delivered.id : -1);
    resolveCollisions(simStones);
    enforceSheetRules(simStones, delivered.id, !anyMoving);
    if (!anyMoving) break;
  }

  return { simStones, delivered };
}

function evaluateBoard(simStones, delivered, team, hammer, stonesRemainingTotal) {
  const opp = otherTeam(team);
  const result = scoreEnd(simStones);
  let score = 0;

  if (result.team === team) score += result.points * 20;
  else if (result.team === opp) score -= result.points * 22;
  else if (hammer === team) score += 2.5; // Blank preserves hammer.

  // Positional value inside and around the house.
  for (let i = 0; i < simStones.length; i += 1) {
    const s = simStones[i];
    if (!s.active) continue;
    const d = distanceToButton(s);
    const sign = s.team === team ? 1 : -1;
    if (d <= SHEET.ring4) score += sign * 6.5;
    else if (d <= SHEET.ring8) score += sign * 3.8;
    else if (d <= SHEET.ring12 + SHEET.stoneRadius) score += sign * 1.8;
    else if (s.y > SHEET.farHogY && s.y < SHEET.farTeeY - SHEET.ring12) {
      // Guards are helpful when holding shot without hammer, mildly risky otherwise.
      if (result.team === team) score += sign * 1.2;
      else score += sign * 0.3;
    }
  }

  // Penalize throwing away a stone via hog or sailing out the back unused.
  if (!delivered.active) {
    if (!delivered.crossedFarHog) score -= 55;
    else if (delivered.hitCount === 0) score -= 12;
  }

  // Slight preference for preserving hammer or stealing late in the end.
  if (stonesRemainingTotal <= 3 && result.team === team && hammer !== team) {
    score += 4;
  }

  return score;
}

export function planAiShot(state, random) {
  const team = state.turn;
  const opp = otherTeam(team);
  const hammer = state.hammer;
  const stonesLeft = state.stonesLeft[TEAM.EMBERS] + state.stonesLeft[TEAM.FIRTH];

  // Collect opponent stones sorted closest to the button for take-out / tap candidates.
  const oppStones = [];
  for (let i = 0; i < state.stones.length; i += 1) {
    const s = state.stones[i];
    if (!s.active || s.team !== opp) continue;
    oppStones.push({ stone: s, dist: distanceToButton(s) });
  }
  oppStones.sort((a, b) => a.dist - b.dist);

  const candidates = [
    // Draws to the button (with natural curl compensation: ~0.95m).
    { aimX: -0.95, weight: 0.50, spin: 1, targetY: SHEET.farTeeY, allowSweep: true },
    { aimX: 0.95, weight: 0.50, spin: -1, targetY: SHEET.farTeeY, allowSweep: true },
    // Draws around guards to left and right 4-foot.
    { aimX: -1.45, weight: 0.495, spin: 1, targetY: SHEET.farTeeY - 0.25, allowSweep: true },
    { aimX: 1.45, weight: 0.495, spin: -1, targetY: SHEET.farTeeY - 0.25, allowSweep: true },
    // Deeper back-4-foot draw.
    { aimX: -0.88, weight: 0.53, spin: 1, targetY: SHEET.farTeeY + 0.5, allowSweep: true },
    // Front guards (centre & wing).
    { aimX: -0.92, weight: 0.34, spin: 1, targetY: 36.2, allowSweep: true },
    { aimX: 0.92, weight: 0.34, spin: -1, targetY: 36.2, allowSweep: true },
  ];

  // Add take-out and tap candidates against the top two opponent stones.
  const targetCount = Math.min(2, oppStones.length);
  for (let i = 0; i < targetCount; i += 1) {
    const target = oppStones[i].stone;
    // High-speed take-out curls only ~0.18m.
    candidates.push({ aimX: target.x - 0.18, weight: 0.84, spin: 1, targetY: target.y, allowSweep: false });
    candidates.push({ aimX: target.x + 0.18, weight: 0.84, spin: -1, targetY: target.y, allowSweep: false });
    // Gentle freeze / tap onto shot stone.
    candidates.push({ aimX: target.x - 0.95, weight: 0.52, spin: 1, targetY: target.y - 0.25, allowSweep: true });
  }

  let bestCand = candidates[0];
  let bestScore = -Infinity;

  for (let i = 0; i < candidates.length; i += 1) {
    const cand = candidates[i];
    if (Math.abs(cand.aimX) > PHYSICS.maxAimX) continue;
    const sim = simulateCandidate(state.stones, team, cand);
    const baseScore = evaluateBoard(sim.simStones, sim.delivered, team, hammer, stonesLeft);
    // Small seeded noise keeps club play competitive yet beatable.
    const noisyScore = baseScore + (random() - 0.5) * 3.8;
    if (noisyScore > bestScore) {
      bestScore = noisyScore;
      bestCand = cand;
    }
  }

  return bestCand;
}
