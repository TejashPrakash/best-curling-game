// Fixed-step curling stone dynamics: Coulomb ice friction, small velocity drag,
// speed-dependent curl perpendicular to motion, and visual handle rotation.
import { PHYSICS, SWEEP } from './config.js';

/**
 * Advance all active stones by `dt` seconds.
 * `sweptStoneId` identifies the moving stone currently receiving brush action (if any).
 * Returns true if any stone is still moving after the step.
 */
export function stepStones(stones, dt, sweptStoneId = -1) {
  let anyMoving = false;

  for (let i = 0; i < stones.length; i += 1) {
    const s = stones[i];
    if (!s.active) continue;

    const speed = Math.hypot(s.vx, s.vy);
    if (speed <= PHYSICS.stopSpeed) {
      s.vx = 0;
      s.vy = 0;
      continue;
    }

    const swept = s.id === sweptStoneId;
    const frictionMult = swept ? SWEEP.frictionFactor : 1;
    const curlMult = swept ? SWEEP.curlFactor : 1;

    // Deceleration along velocity vector: dry ice friction + subtle linear drag.
    const decel = PHYSICS.baseFriction * frictionMult + PHYSICS.dragCoeff * speed;
    const nextSpeed = Math.max(0, speed - decel * dt);

    if (nextSpeed <= PHYSICS.stopSpeed) {
      s.vx = 0;
      s.vy = 0;
      continue;
    }

    // Unit tangent along velocity and right-hand perpendicular normal for curl.
    const ux = s.vx / speed;
    const uy = s.vy / speed;
    const nx = uy;
    const ny = -ux;

    // Curl increases as speed drops, bounded smoothly near rest.
    const curlAccel = s.spin * curlMult * (PHYSICS.curlStrength / (speed + PHYSICS.curlSoftening));
    let nvx = ux * nextSpeed + nx * curlAccel * dt;
    let nvy = uy * nextSpeed + ny * curlAccel * dt;

    // Keep exact speed dictated by deceleration so perpendicular curl adds zero energy.
    const renorm = Math.hypot(nvx, nvy);
    if (renorm > 0) {
      nvx = (nvx / renorm) * nextSpeed;
      nvy = (nvy / renorm) * nextSpeed;
    }

    s.vx = nvx;
    s.vy = nvy;
    s.x += s.vx * dt;
    s.y += s.vy * dt;

    // Rotate handle visibly in the direction of spin while sliding.
    s.angle += s.spin * (0.9 + 0.35 * nextSpeed) * dt;

    anyMoving = true;
  }

  return anyMoving;
}
