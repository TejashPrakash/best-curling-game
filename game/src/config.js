// Central configuration for Frostmere Curling Club: logical canvas dimensions,
// fixed timestep, physical sheet constants, tuned ice dynamics, and Frostmere palette.

export const CANVAS = {
  width: 1280,
  height: 720,
};

export const STEP = 1 / 60;

export const TEAM = {
  EMBERS: 'embers',
  FIRTH: 'firth',
};

export const TEAM_INFO = {
  embers: {
    name: 'EMBERS',
    short: 'EMB',
    stone: '#c7342b',
    stoneLight: '#e65548',
    stoneDark: '#8c1e18',
    handle: '#df3f35',
    badge: '#b8322a',
  },
  firth: {
    name: 'FIRTH',
    short: 'FIR',
    stone: '#245ea3',
    stoneLight: '#4283cc',
    stoneDark: '#163d6e',
    handle: '#2e72c2',
    badge: '#23599c',
  },
};

export const MATCH = {
  ends: 4,
  stonesPerTeam: 8,
  initialHammer: TEAM.EMBERS,
};

// Real curling sheet geometry in metres (origin at centre of delivering back board).
export const SHEET = {
  length: 45.72,
  width: 5.0,
  halfWidth: 2.5,
  backLineOffset: 1.83,
  teeFromBackLine: 3.66,
  hogFromTee: 6.40,
  nearBackY: 1.83,
  nearTeeY: 5.49,
  nearHogY: 11.89,
  centreY: 22.86,
  farHogY: 33.83,
  farTeeY: 40.23,
  farBackY: 43.89,
  hackX: 0,
  hackY: 0,
  ring12: 1.83,
  ring8: 1.22,
  ring4: 0.61,
  button: 0.15,
  stoneRadius: 0.145,
};

export const PHYSICS = {
  baseFriction: 0.38,
  dragCoeff: 0.012,
  stopSpeed: 0.03,
  curlStrength: 0.098,
  curlSoftening: 1.55,
  collisionRestitution: 0.90,
  tangentialFriction: 0.08,
  collisionSpinKeep: 0.30,
  collisionIterations: 4,
  hardHitSpeed: 1.9,
  speedMin: 4.80,
  speedPivot: 6.10,
  speedMax: 8.55,
  weightPivot: 0.60,
  drawWeightHint: 0.50,
  guardWeightHint: 0.32,
  takeoutWeightHint: 0.82,
  maxAimX: 2.25,
};

export const SWEEP = {
  maxStamina: 5.5,
  frictionFactor: 0.70,
  curlFactor: 0.42,
};

export const VIEW = {
  // Target-end view: ~52.5 px/m shows from just below far hog line to behind far back board.
  scale: 52.5,
  sheetCenterX: 640,
  settledTopY: 46.55,
  minTopY: 12.6,
  followLeadY: 11.75,
  stoneDrawRadius: 13.5,
};

export const PALETTE = {
  arenaBg: '#10141c',
  arenaPanel: '#171d28',
  arenaPanelBorder: '#2a3446',
  woodDark: '#3f281b',
  woodMid: '#68432c',
  woodTrim: '#8b5e3c',
  iceBase: '#dce7ef',
  iceEdge: '#c8d7e4',
  iceLine: '#5c7288',
  hogLine: '#8f2436',
  houseOuter: '#1b6d7c',
  houseMid: '#f3ebd8',
  houseInner: '#8f2436',
  houseButton: '#f7f1e3',
  houseButtonRim: '#c99b43',
  graniteBody: '#757d87',
  graniteRim: '#9aa2ac',
  graniteDark: '#4a515a',
  tartanBase: '#1d4d58',
  tartanStripe: '#7d2030',
  tartanGold: '#d6ac56',
  textPrimary: '#f2f4f7',
  textSecondary: '#a3b0c4',
  textMuted: '#6d7a8f',
  gold: '#e6b85c',
  emerald: '#48b884',
  warning: '#eb6f5b',
};

export const FONT_DISPLAY = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
export const FONT_MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
