// Sheet geometry helpers and metres-to-pixels transforms for both main camera and minimap.
import { CANVAS, PHYSICS, SHEET, VIEW } from './config.js';

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/** Map normalized weight [0, 1] to initial stone speed in m/s from the hack. */
export function weightToSpeed(weight) {
  const w = clamp(weight, 0, 1);
  if (w <= PHYSICS.weightPivot) {
    const t = w / PHYSICS.weightPivot;
    return PHYSICS.speedMin + t * (PHYSICS.speedPivot - PHYSICS.speedMin);
  }
  const t = (w - PHYSICS.weightPivot) / (1 - PHYSICS.weightPivot);
  return PHYSICS.speedPivot + t * (PHYSICS.speedMax - PHYSICS.speedPivot);
}

/** Compute initial velocity vector from the hack toward (aimX, FAR_TEE_Y) at the given speed. */
export function deliveryVelocity(aimX, speed) {
  const dx = aimX - SHEET.hackX;
  const dy = SHEET.farTeeY - SHEET.hackY;
  const len = Math.hypot(dx, dy);
  return {
    vx: (dx / len) * speed,
    vy: (dy / len) * speed,
  };
}

/** Compute the camera's top Y boundary (in sheet metres) for the current frame. */
export function computeCameraTopY(activeStone) {
  if (!activeStone || !activeStone.active) return VIEW.settledTopY;
  return clamp(activeStone.y + VIEW.followLeadY, VIEW.minTopY, VIEW.settledTopY);
}

export function worldToScreen(wx, wy, camTopY, shakeX = 0, shakeY = 0) {
  return {
    x: VIEW.sheetCenterX + wx * VIEW.scale + shakeX,
    y: (camTopY - wy) * VIEW.scale + shakeY,
  };
}

export function screenToWorldX(sx) {
  return (sx - VIEW.sheetCenterX) / VIEW.scale;
}

export function screenToWorldY(sy, camTopY) {
  return camTopY - sy / VIEW.scale;
}

/** Minimap rectangle in logical 1280x720 coordinates (right arena wing). */
export const MINIMAP_RECT = {
  x: 1094,
  y: 18,
  w: 166,
  h: 566,
};

export function worldToMinimap(wx, wy, rect = MINIMAP_RECT) {
  const padX = 24;
  const padY = 14;
  const innerW = rect.w - padX * 2;
  const innerH = rect.h - padY * 2;
  const sx = innerW / SHEET.width;
  const sy = innerH / SHEET.length;
  return {
    x: rect.x + rect.w / 2 + wx * sx,
    y: rect.y + padY + (SHEET.length - wy) * sy,
    sx,
    sy,
  };
}

export function visibleHeightMetres() {
  return CANVAS.height / VIEW.scale;
}
