// Iterative circle-circle stone collision solver with restitution and light tangential grip.
import { PHYSICS, SHEET } from './config.js';

/**
 * Resolve pairwise collisions among active stones over multiple solver iterations.
 * Returns an array of collision records: `{ ax, ay, bx, by, x, y, speed, idA, idB }`.
 */
export function resolveCollisions(stones) {
  const minDist = SHEET.stoneRadius * 2;
  const minDistSq = minDist * minDist;
  const hits = [];

  for (let iter = 0; iter < PHYSICS.collisionIterations; iter += 1) {
    for (let i = 0; i < stones.length; i += 1) {
      const a = stones[i];
      if (!a.active) continue;

      for (let j = i + 1; j < stones.length; j += 1) {
        const b = stones[j];
        if (!b.active) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distSq = dx * dx + dy * dy;
        if (distSq >= minDistSq) continue;

        let dist = Math.sqrt(distSq);
        let nx = 0;
        let ny = 1;
        if (dist > 1e-6) {
          nx = dx / dist;
          ny = dy / dist;
        } else {
          dist = 0;
        }

        // Separate overlap equally between equal-mass granite stones.
        const overlap = minDist - dist;
        const push = overlap * 0.5;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;

        // Relative velocity along contact normal.
        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const vn = rvx * nx + rvy * ny;
        if (vn >= 0) continue;

        const jn = -(1 + PHYSICS.collisionRestitution) * vn * 0.5;
        a.vx -= jn * nx;
        a.vy -= jn * ny;
        b.vx += jn * nx;
        b.vy += jn * ny;

        // Small tangential impulse models stone-on-stone contact grip.
        const tx = -ny;
        const ty = nx;
        const vt = rvx * tx + rvy * ty;
        const maxJt = Math.abs(jn) * 0.15;
        const jt = Math.max(-maxJt, Math.min(maxJt, -PHYSICS.tangentialFriction * vt * 0.5));
        a.vx -= jt * tx;
        a.vy -= jt * ty;
        b.vx += jt * tx;
        b.vy += jt * ty;

        // Damp residual spin on impact so struck stones curl gently or run straighter.
        a.spin *= PHYSICS.collisionSpinKeep;
        b.spin *= PHYSICS.collisionSpinKeep;
        a.hitCount += 1;
        b.hitCount += 1;

        hits.push({
          idA: a.id,
          idB: b.id,
          x: (a.x + b.x) * 0.5,
          y: (a.y + b.y) * 0.5,
          speed: -vn,
        });
      }
    }
  }

  return hits;
}
