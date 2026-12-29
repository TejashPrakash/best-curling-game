// Sweeping state and per-shot stamina budget management.
import { SWEEP } from './config.js';

export function createSweepState() {
  return {
    stamina: SWEEP.maxStamina,
    maxStamina: SWEEP.maxStamina,
    active: false,
    phase: 0,
  };
}

export function resetSweep(sweep) {
  sweep.stamina = sweep.maxStamina;
  sweep.active = false;
  sweep.phase = 0;
}

/**
 * Update sweeping state for the current step.
 * Returns true if sweeping is actively reducing friction & curl this step.
 */
export function updateSweep(sweep, wantsSweep, stoneIsMoving, dt) {
  if (wantsSweep && stoneIsMoving && sweep.stamina > 0) {
    sweep.active = true;
    sweep.stamina = Math.max(0, sweep.stamina - dt);
    sweep.phase += dt * 22;
    return true;
  }
  sweep.active = false;
  return false;
}
