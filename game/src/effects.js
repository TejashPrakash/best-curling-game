// Visual effects state (DOM-free): brush trails, real stone trajectory, ice spray,
// collision shockwaves, screen shake, and floating callout labels.

export function createEffects() {
  return {
    brushMarks: [],
    pathTrail: [],
    particles: [],
    rings: [],
    labels: [],
    shakeMag: 0,
    shakeX: 0,
    shakeY: 0,
    flashAlpha: 0,
    trailSampleTimer: 0,
    brushSampleTimer: 0,
  };
}

export function clearEndEffects(fx) {
  fx.brushMarks.length = 0;
  fx.pathTrail.length = 0;
  fx.particles.length = 0;
  fx.rings.length = 0;
  fx.labels.length = 0;
  fx.shakeMag = 0;
  fx.shakeX = 0;
  fx.shakeY = 0;
  fx.flashAlpha = 0;
  fx.trailSampleTimer = 0;
  fx.brushSampleTimer = 0;
}

export function addLabel(fx, text, x, y, color = '#f7f1e3', duration = 2.1, scale = 1) {
  fx.labels.push({
    text,
    x,
    y,
    vy: 0.42,
    age: 0,
    maxAge: duration,
    color,
    scale,
  });
}

export function addImpactEffects(fx, hit, isHardHit) {
  fx.rings.push({
    x: hit.x,
    y: hit.y,
    age: 0,
    maxAge: isHardHit ? 0.55 : 0.35,
    maxRadius: isHardHit ? 0.72 : 0.40,
  });

  const count = isHardHit ? 14 : 6;
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2 + (hit.x + hit.y) * 0.7;
    const spd = (isHardHit ? 1.5 : 0.7) + (i % 3) * 0.45;
    fx.particles.push({
      x: hit.x,
      y: hit.y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      size: isHardHit ? 3.2 : 2.1,
      age: 0,
      maxAge: 0.38 + (i % 4) * 0.06,
    });
  }

  if (isHardHit) {
    fx.shakeMag = Math.max(fx.shakeMag, Math.min(11, hit.speed * 1.9));
    fx.flashAlpha = Math.max(fx.flashAlpha, 0.14);
  }
}

export function recordMotionEffects(fx, stone, isSweeping, sweepPhase, dt, random) {
  if (!stone || !stone.active) return;
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < 0.08) return;

  fx.trailSampleTimer += dt;
  if (fx.trailSampleTimer >= 0.045) {
    fx.trailSampleTimer = 0;
    fx.pathTrail.push({
      x: stone.x,
      y: stone.y,
      team: stone.team,
      age: 0,
      maxAge: 7.5,
    });
    if (fx.pathTrail.length > 260) fx.pathTrail.shift();
  }

  if (isSweeping) {
    fx.brushSampleTimer += dt;
    const ux = stone.vx / speed;
    const uy = stone.vy / speed;
    const nx = uy;
    const ny = -ux;
    const ahead = 0.28;
    const wiggle = Math.sin(sweepPhase) * 0.14;

    if (fx.brushSampleTimer >= 0.02) {
      fx.brushSampleTimer = 0;
      fx.brushMarks.push({
        shotId: stone.id,
        x: stone.x + ux * ahead,
        y: stone.y + uy * ahead,
        nx,
        ny,
        ux,
        uy,
        wiggle,
        phase: sweepPhase,
        age: 0,
        maxAge: 36.0,
      });
      if (fx.brushMarks.length > 900) fx.brushMarks.shift();
    }

    // Puff of ice-spray particles kicked out from the active brush heads.
    const sprayCount = 4;
    for (let i = 0; i < sprayCount; i += 1) {
      const side = (i % 2 === 0 ? 1 : -1) * (0.12 + random() * 0.22);
      const bx = stone.x + ux * (ahead + (random() - 0.5) * 0.12) + nx * (side * 0.8 + wiggle * 0.4);
      const by = stone.y + uy * (ahead + (random() - 0.5) * 0.12) + ny * (side * 0.8 + wiggle * 0.4);
      fx.particles.push({
        x: bx,
        y: by,
        vx: nx * side * 2.9 + (random() - 0.5) * 0.7,
        vy: ny * side * 2.9 - uy * 0.55 + (random() - 0.5) * 0.7,
        size: 2.1 + random() * 2.6,
        age: 0,
        maxAge: 0.38 + random() * 0.26,
      });
    }
    if (fx.particles.length > 320) fx.particles.splice(0, fx.particles.length - 320);
  }
}

export function stepEffects(fx, dt, random) {
  for (let i = fx.brushMarks.length - 1; i >= 0; i -= 1) {
    fx.brushMarks[i].age += dt;
    if (fx.brushMarks[i].age >= fx.brushMarks[i].maxAge) fx.brushMarks.splice(i, 1);
  }
  for (let i = fx.pathTrail.length - 1; i >= 0; i -= 1) {
    fx.pathTrail[i].age += dt;
    if (fx.pathTrail[i].age >= fx.pathTrail[i].maxAge) fx.pathTrail.splice(i, 1);
  }
  for (let i = fx.particles.length - 1; i >= 0; i -= 1) {
    const p = fx.particles[i];
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.94;
    p.vy *= 0.94;
    if (p.age >= p.maxAge) fx.particles.splice(i, 1);
  }
  for (let i = fx.rings.length - 1; i >= 0; i -= 1) {
    fx.rings[i].age += dt;
    if (fx.rings[i].age >= fx.rings[i].maxAge) fx.rings.splice(i, 1);
  }
  for (let i = fx.labels.length - 1; i >= 0; i -= 1) {
    const lbl = fx.labels[i];
    lbl.age += dt;
    lbl.y += lbl.vy * dt;
    if (lbl.age >= lbl.maxAge) fx.labels.splice(i, 1);
  }

  if (fx.shakeMag > 0.1) {
    fx.shakeX = (random() - 0.5) * 2 * fx.shakeMag;
    fx.shakeY = (random() - 0.5) * 2 * fx.shakeMag;
    fx.shakeMag *= Math.pow(0.0015, dt);
  } else {
    fx.shakeMag = 0;
    fx.shakeX = 0;
    fx.shakeY = 0;
  }

  if (fx.flashAlpha > 0) {
    fx.flashAlpha = Math.max(0, fx.flashAlpha - dt * 1.4);
  }
}
