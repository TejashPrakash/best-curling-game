// Mouse and keyboard controller: pointer aim, slingshot drag-down weight & throw,
// curl switching (Q/E or Left/Right), sweeping (Space or Left Click), pause, and restart.
import { CANVAS, PHYSICS } from './config.js';
import { clamp, screenToWorldX } from './sheet.js';
import { PHASE } from './world.js';

export const UI_ACTION = {
  NONE: 0,
  CONFIRM: 1,
  PAUSE: 2,
  RESTART: 4,
};

const AIM_LEFT = new Set(['KeyA']);
const AIM_RIGHT = new Set(['KeyD']);
const CURL_OUT = new Set(['KeyQ', 'ArrowLeft']);
const CURL_IN = new Set(['KeyE', 'ArrowRight']);
const WEIGHT_UP = new Set(['KeyW', 'ArrowUp']);
const WEIGHT_DOWN = new Set(['KeyS', 'ArrowDown']);
const THROW_KEYS = new Set(['Enter']);
const CONFIRM_KEYS = new Set(['Space', 'Enter']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);
const SWEEP_KEYS = new Set(['Space']);

export function createInput(canvas, clientToLogical) {
  let aimLeft = false;
  let aimRight = false;
  let weightUp = false;
  let weightDown = false;
  let keySweep = false;
  let pointerSweep = false;
  let pointerDown = false;
  let draggingShot = false;
  let dragStartY = 0;
  let dragCurrentY = 0;
  let pendingPointerAimX = null;
  let pendingSpin = 0;
  let pendingThrow = false;
  let uiActions = UI_ACTION.NONE;

  // Exposed state for rendering live pullback cue on screen.
  const dragState = {
    active: false,
    startX: 0,
    startY: 0,
    currentY: 0,
    pullPixels: 0,
  };

  let currentPhase = PHASE.AIM;
  let currentScreen = 'title';
  let currentWeight = PHYSICS.drawWeightHint;

  function syncContext(screen, phase, weight) {
    currentScreen = screen;
    currentPhase = phase;
    currentWeight = weight;
  }

  function toLogical(event) {
    return clientToLogical(event.clientX, event.clientY);
  }

  window.addEventListener('keydown', (event) => {
    if (PAUSE_KEYS.has(event.code)) {
      if (!event.repeat) uiActions |= UI_ACTION.PAUSE;
      event.preventDefault();
      return;
    }

    if (event.code === 'KeyR' && !event.repeat && currentPhase === PHASE.MATCH_OVER && currentScreen === 'play') {
      uiActions |= UI_ACTION.RESTART;
      event.preventDefault();
      return;
    }

    if (currentScreen !== 'play') {
      if (CONFIRM_KEYS.has(event.code) && !event.repeat) {
        uiActions |= UI_ACTION.CONFIRM;
        event.preventDefault();
      }
      return;
    }

    if (currentPhase === PHASE.END_SUMMARY || currentPhase === PHASE.MATCH_OVER) {
      if (CONFIRM_KEYS.has(event.code) && !event.repeat) {
        uiActions |= UI_ACTION.CONFIRM;
        event.preventDefault();
      }
      return;
    }

    if (AIM_LEFT.has(event.code)) {
      aimLeft = true;
      event.preventDefault();
    } else if (AIM_RIGHT.has(event.code)) {
      aimRight = true;
      event.preventDefault();
    } else if (CURL_OUT.has(event.code)) {
      if (!event.repeat && currentPhase === PHASE.AIM) pendingSpin = -1;
      event.preventDefault();
    } else if (CURL_IN.has(event.code)) {
      if (!event.repeat && currentPhase === PHASE.AIM) pendingSpin = 1;
      event.preventDefault();
    } else if (WEIGHT_UP.has(event.code)) {
      weightUp = true;
      event.preventDefault();
    } else if (WEIGHT_DOWN.has(event.code)) {
      weightDown = true;
      event.preventDefault();
    } else if (THROW_KEYS.has(event.code)) {
      if (!event.repeat && currentPhase === PHASE.AIM) pendingThrow = true;
      event.preventDefault();
    } else if (SWEEP_KEYS.has(event.code)) {
      keySweep = true;
      event.preventDefault();
    }
  });

  window.addEventListener('keyup', (event) => {
    if (AIM_LEFT.has(event.code)) aimLeft = false;
    else if (AIM_RIGHT.has(event.code)) aimRight = false;
    else if (WEIGHT_UP.has(event.code)) weightUp = false;
    else if (WEIGHT_DOWN.has(event.code)) weightDown = false;
    else if (SWEEP_KEYS.has(event.code)) keySweep = false;
  });

  window.addEventListener('blur', () => {
    aimLeft = false;
    aimRight = false;
    weightUp = false;
    weightDown = false;
    keySweep = false;
    pointerSweep = false;
    pointerDown = false;
    draggingShot = false;
    dragState.active = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    const pos = toLogical(event);
    pointerDown = true;

    if (currentScreen !== 'play') {
      uiActions |= UI_ACTION.CONFIRM;
      return;
    }

    if (currentPhase === PHASE.END_SUMMARY || currentPhase === PHASE.MATCH_OVER) {
      uiActions |= UI_ACTION.CONFIRM;
      return;
    }

    if (currentPhase === PHASE.AIM) {
      // Clicking the curl toggle zone in the left panel toggles spin cleanly.
      if (pos.x >= 28 && pos.x <= 426 && pos.y >= 468 && pos.y <= 536) {
        pendingSpin = pos.x < 227 ? -1 : 1;
        return;
      }
      // Lock aim laterally where clicked on the ice and start slingshot pullback.
      if (pos.x >= 440 && pos.x <= 840) {
        pendingPointerAimX = clamp(screenToWorldX(pos.x), -PHYSICS.maxAimX, PHYSICS.maxAimX);
      }
      draggingShot = true;
      dragStartY = pos.y;
      dragCurrentY = pos.y;
      dragState.active = true;
      dragState.startX = pos.x;
      dragState.startY = pos.y;
      dragState.currentY = pos.y;
      dragState.pullPixels = 0;
      canvas.setPointerCapture?.(event.pointerId);
    } else if (currentPhase === PHASE.SLIDING) {
      pointerSweep = true;
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    const pos = toLogical(event);
    if (currentScreen !== 'play' || currentPhase !== PHASE.AIM) return;

    if (draggingShot) {
      dragCurrentY = pos.y;
      dragState.currentY = pos.y;
      dragState.pullPixels = Math.max(0, dragCurrentY - dragStartY);
    } else if (pos.x >= 440 && pos.x <= 840 && pos.y <= CANVAS.height - 42) {
      pendingPointerAimX = clamp(screenToWorldX(pos.x), -PHYSICS.maxAimX, PHYSICS.maxAimX);
    }
  });

  function endPointer() {
    if (draggingShot) {
      const pull = dragCurrentY - dragStartY;
      if (pull >= 22 && currentPhase === PHASE.AIM) {
        pendingThrow = true;
      }
      draggingShot = false;
      dragState.active = false;
      dragState.pullPixels = 0;
    }
    pointerDown = false;
    pointerSweep = false;
  }

  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  function takeUiActions() {
    const taken = uiActions;
    uiActions = UI_ACTION.NONE;
    return taken;
  }

  function sampleWorldInput(dt) {
    let weightSet = null;
    if (draggingShot) {
      const pull = Math.max(0, dragCurrentY - dragStartY);
      if (pull >= 10) {
        weightSet = clamp((pull - 10) / 215, 0.02, 1.0);
      }
    } else if (weightUp || weightDown) {
      const delta = ((weightUp ? 1 : 0) - (weightDown ? 1 : 0)) * dt * 0.45;
      weightSet = clamp(currentWeight + delta, 0.02, 1.0);
    }

    const sampled = {
      aimDelta: (aimRight ? 1 : 0) - (aimLeft ? 1 : 0),
      pointerAimX: pendingPointerAimX,
      spinToggle: pendingSpin,
      weightSet,
      throwRequested: pendingThrow,
      sweeping: keySweep || pointerSweep || (pointerDown && currentPhase === PHASE.SLIDING),
    };

    pendingPointerAimX = null;
    pendingSpin = 0;
    pendingThrow = false;

    return sampled;
  }

  return {
    dragState,
    syncContext,
    takeUiActions,
    sampleWorldInput,
  };
}
