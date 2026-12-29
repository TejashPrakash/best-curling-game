// Broadcast-style HUD, Frostmere club banner, scoreboard, hammer icon, end scorecard,
// curl & weight meters, sweeping stamina bar, HURRY HARD banner, and game cards.
import { CANVAS, FONT_DISPLAY, FONT_MONO, MATCH, PALETTE, PHYSICS, SHEET, TEAM, TEAM_INFO } from './config.js';
import { distanceToButton, scoreEnd } from './rules.js';
import { PHASE } from './world.js';

function drawHammerIcon(ctx, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.55);
  // Handle.
  ctx.fillStyle = '#d9b571';
  ctx.fillRect(-size * 0.09, -size * 0.1, size * 0.18, size * 0.68);
  // Mallet head.
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-size * 0.42, -size * 0.46, size * 0.84, size * 0.36, 3);
  ctx.fill();
  ctx.strokeStyle = '#f7f1e3';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.restore();
}

function drawClubCrest(ctx, x, y, radius, tartanPattern) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = tartanPattern || PALETTE.tartanBase;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = PALETTE.gold;
  ctx.stroke();

  // Miniature house & stone mark inside crest.
  ctx.fillStyle = PALETTE.houseMid;
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.56, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.houseInner;
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPanelBox(ctx, x, y, w, h, radius = 10) {
  ctx.fillStyle = PALETTE.arenaPanel;
  ctx.strokeStyle = PALETTE.arenaPanelBorder;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.stroke();
}

export function drawHud(ctx, state, screen, tartanPattern) {
  // ---------------- LEFT WING: CLUB BANNER, SCOREBOARD, SCORECARD, SHOT METERS ----------------
  const lx = 20;
  const lw = 424;

  // Club header banner.
  drawPanelBox(ctx, lx, 18, lw, 68, 10);
  if (tartanPattern) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(lx + 1, 19, 14, 66, [9, 0, 0, 9]);
    ctx.fillStyle = tartanPattern;
    ctx.fill();
    ctx.restore();
  }
  drawClubCrest(ctx, lx + 46, 52, 22, tartanPattern);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `800 18px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.textPrimary;
  ctx.fillText('FROSTMERE CURLING CLUB', lx + 80, 46);
  ctx.font = `600 12px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('TUESDAY NIGHT LEAGUE  •  SHEET 2', lx + 80, 66);

  // Match Scoreboard & End badge.
  drawPanelBox(ctx, lx, 96, lw, 166, 10);
  ctx.font = `800 14px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.gold;
  ctx.textAlign = 'left';
  ctx.fillText(
    state.isExtraEnd ? `EXTRA END ${state.end}` : `END ${state.end} OF ${MATCH.ends}`,
    lx + 16,
    120,
  );

  ctx.font = `800 16px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.textPrimary;
  ctx.textAlign = 'right';
  ctx.fillText(`EMBERS ${state.scores[TEAM.EMBERS]} — ${state.scores[TEAM.FIRTH]} FIRTH`, lx + lw - 16, 120);

  // Team rows with stone pips and hammer icon.
  const teams = [TEAM.EMBERS, TEAM.FIRTH];
  for (let idx = 0; idx < teams.length; idx += 1) {
    const team = teams[idx];
    const info = TEAM_INFO[team];
    const ry = 134 + idx * 58;
    const isTurn = state.turn === team && (state.phase === PHASE.AIM || state.phase === PHASE.AI_THINK || state.phase === PHASE.SLIDING);

    ctx.fillStyle = isTurn ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.14)';
    ctx.beginPath();
    ctx.roundRect(lx + 12, ry, lw - 24, 48, 7);
    ctx.fill();
    if (isTurn) {
      ctx.strokeStyle = info.stoneLight;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // Team stone icon.
    ctx.fillStyle = info.stone;
    ctx.beginPath();
    ctx.arc(lx + 34, ry + 24, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = info.stoneLight;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Name + active marker.
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `800 16px ${FONT_DISPLAY}`;
    ctx.fillStyle = PALETTE.textPrimary;
    ctx.fillText(info.name, lx + 54, ry + 18);

    // Stones remaining pips.
    const leftCount = state.stonesLeft[team];
    for (let s = 0; s < MATCH.stonesPerTeam; s += 1) {
      const px = lx + 56 + s * 16;
      const py = ry + 35;
      ctx.fillStyle = s < leftCount ? info.stoneLight : 'rgba(130, 145, 168, 0.25)';
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hammer icon next to hammer holder.
    if (state.hammer === team) {
      drawHammerIcon(ctx, lx + lw - 86, ry + 24, 20, PALETTE.gold);
      ctx.font = `700 10px ${FONT_DISPLAY}`;
      ctx.fillStyle = PALETTE.gold;
      ctx.textAlign = 'center';
      ctx.fillText('HAMMER', lx + lw - 86, ry + 41);
    }

    // Score number.
    ctx.font = `800 26px ${FONT_MONO}`;
    ctx.fillStyle = PALETTE.textPrimary;
    ctx.textAlign = 'right';
    ctx.fillText(String(state.scores[team]), lx + lw - 24, ry + 25);
  }

  // End-by-End Scorecard row.
  drawPanelBox(ctx, lx, 272, lw, 92, 10);
  const cols = Math.max(MATCH.ends, state.scorecard.length, state.end);
  const nameColW = 86;
  const totColW = 54;
  const endColW = (lw - 24 - nameColW - totColW) / cols;

  ctx.textBaseline = 'middle';
  ctx.font = `700 11px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.textSecondary;
  ctx.textAlign = 'left';
  ctx.fillText('SCORECARD', lx + 14, 290);

  for (let c = 0; c < cols; c += 1) {
    const cx = lx + 12 + nameColW + (c + 0.5) * endColW;
    ctx.textAlign = 'center';
    ctx.fillStyle = c + 1 === state.end ? PALETTE.gold : PALETTE.textSecondary;
    ctx.fillText(`E${c + 1}`, cx, 290);
  }
  ctx.fillStyle = PALETTE.textPrimary;
  ctx.fillText('TOT', lx + 12 + nameColW + cols * endColW + totColW * 0.5, 290);

  for (let idx = 0; idx < teams.length; idx += 1) {
    const team = teams[idx];
    const rowY = 315 + idx * 28;
    ctx.fillStyle = idx === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(lx + 12, rowY - 11, lw - 24, 22);

    ctx.font = `700 13px ${FONT_DISPLAY}`;
    ctx.fillStyle = TEAM_INFO[team].stoneLight;
    ctx.textAlign = 'left';
    ctx.fillText(TEAM_INFO[team].name, lx + 16, rowY);

    ctx.font = `700 14px ${FONT_MONO}`;
    for (let c = 0; c < cols; c += 1) {
      const cx = lx + 12 + nameColW + (c + 0.5) * endColW;
      const entry = state.scorecard[c];
      ctx.textAlign = 'center';
      if (entry) {
        ctx.fillStyle = entry[team] > 0 ? PALETTE.textPrimary : PALETTE.textMuted;
        ctx.fillText(String(entry[team]), cx, rowY);
      } else {
        ctx.fillStyle = PALETTE.textMuted;
        ctx.fillText(c + 1 === state.end ? '•' : '-', cx, rowY);
      }
    }
    ctx.fillStyle = PALETTE.textPrimary;
    ctx.fillText(String(state.scores[team]), lx + 12 + nameColW + cols * endColW + totColW * 0.5, rowY);
  }

  // Shot Controls: live "IN PLAY" panel while sliding, or "DELIVERY SETUP" when aiming/planning.
  drawPanelBox(ctx, lx, 374, lw, 296, 10);
  const activeStamRatio = state.sweep.stamina / state.sweep.maxStamina;

  if (state.phase === PHASE.SLIDING) {
    ctx.font = `800 13px ${FONT_DISPLAY}`;
    ctx.fillStyle = PALETTE.gold;
    ctx.textAlign = 'left';
    ctx.fillText('IN PLAY', lx + 16, 396);

    ctx.font = `700 12px ${FONT_DISPLAY}`;
    ctx.fillStyle = state.turn === TEAM.EMBERS ? TEAM_INFO.embers.stoneLight : TEAM_INFO.firth.stoneLight;
    ctx.textAlign = 'right';
    ctx.fillText(state.turn === TEAM.EMBERS ? "EMBERS' STONE" : "FIRTH'S STONE", lx + lw - 16, 396);

    // Shot telemetry cards: Curl & Weight of the delivered stone.
    const cardW = (lw - 42) / 2;
    const cardY = 416;
    const shotOut = state.shotSpin < 0;
    const shotZone = state.shotWeight < 0.42 ? 'GUARD' : state.shotWeight <= 0.62 ? 'DRAW' : 'TAKE-OUT';

    for (let c = 0; c < 2; c += 1) {
      const cx = lx + 16 + c * (cardW + 10);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
      ctx.strokeStyle = PALETTE.arenaPanelBorder;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(cx, cardY, cardW, 64, 8);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.font = `700 11px ${FONT_DISPLAY}`;
      ctx.fillStyle = PALETTE.textMuted;
      ctx.fillText(c === 0 ? 'SHOT CURL' : 'SHOT WEIGHT', cx + 12, cardY + 20);

      ctx.font = `800 15px ${FONT_DISPLAY}`;
      ctx.fillStyle = PALETTE.textPrimary;
      ctx.fillText(
        c === 0 ? (shotOut ? '↺ OUT-TURN' : '↻ IN-TURN') : `${shotZone}  ${Math.round(state.shotWeight * 100)}%`,
        cx + 12,
        cardY + 44,
      );
    }

    // Sweeping stamina meter inside IN PLAY block.
    const inBarX = lx + 16;
    const inBarY = 520;
    const inBarW = lw - 32;
    const inBarH = 26;

    ctx.textAlign = 'left';
    ctx.font = `700 12px ${FONT_DISPLAY}`;
    ctx.fillStyle = state.sweep.active ? PALETTE.gold : PALETTE.textSecondary;
    ctx.fillText(state.sweep.active ? 'SWEEPING — HURRY! HARD!' : 'SWEEPING STAMINA', inBarX, 504);

    ctx.textAlign = 'right';
    ctx.font = `700 13px ${FONT_MONO}`;
    ctx.fillStyle = state.sweep.active ? PALETTE.gold : PALETTE.textPrimary;
    ctx.fillText(`${state.sweep.stamina.toFixed(1)}s / ${state.sweep.maxStamina.toFixed(1)}s`, inBarX + inBarW, 504);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.roundRect(inBarX, inBarY, inBarW, inBarH, 6);
    ctx.fill();

    ctx.fillStyle = state.sweep.active ? PALETTE.gold : activeStamRatio > 0.25 ? PALETTE.emerald : PALETTE.warning;
    ctx.beginPath();
    ctx.roundRect(inBarX, inBarY, Math.max(0, inBarW * activeStamRatio), inBarH, 6);
    ctx.fill();

    ctx.strokeStyle = state.sweep.active ? PALETTE.gold : PALETTE.arenaPanelBorder;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(inBarX, inBarY, inBarW, inBarH, 6);
    ctx.stroke();

    // Sweep controls hint box.
    ctx.fillStyle = state.sweep.active ? 'rgba(230, 184, 92, 0.12)' : 'rgba(0, 0, 0, 0.22)';
    ctx.beginPath();
    ctx.roundRect(lx + 16, 566, lw - 32, 86, 8);
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.font = `800 14px ${FONT_DISPLAY}`;
    ctx.fillStyle = state.sweep.active ? PALETTE.gold : PALETTE.textPrimary;
    ctx.fillText(
      state.turn === TEAM.EMBERS ? 'Hold SPACE or Left Click to sweep' : 'Firth sweepers are guiding the stone',
      lx + 28,
      596,
    );
    ctx.font = `600 12px ${FONT_DISPLAY}`;
    ctx.fillStyle = PALETTE.textSecondary;
    ctx.fillText(
      state.sweep.active
        ? 'Brushes active: cutting ice friction & straightening curl'
        : 'Sweeping extends slide distance and holds the line',
      lx + 28,
      622,
    );
  } else {
    ctx.font = `800 13px ${FONT_DISPLAY}`;
    ctx.fillStyle = PALETTE.textSecondary;
    ctx.textAlign = 'left';
    ctx.fillText('DELIVERY SETUP', lx + 16, 396);

    ctx.font = `700 12px ${FONT_DISPLAY}`;
    ctx.fillStyle = state.turn === TEAM.EMBERS ? TEAM_INFO.embers.stoneLight : TEAM_INFO.firth.stoneLight;
    ctx.textAlign = 'right';
    ctx.fillText(state.turn === TEAM.EMBERS ? "EMBERS' SHOT" : "FIRTH'S SHOT", lx + lw - 16, 396);

    // Curl selector cards.
    const isOut = state.spin < 0;
    const curlY = 414;
    const halfBtnW = (lw - 42) / 2;

    for (let b = 0; b < 2; b += 1) {
      const active = b === 0 ? isOut : !isOut;
      const bx = lx + 16 + b * (halfBtnW + 10);
      ctx.fillStyle = active ? 'rgba(230, 184, 92, 0.16)' : 'rgba(0, 0, 0, 0.22)';
      ctx.strokeStyle = active ? PALETTE.gold : PALETTE.arenaPanelBorder;
      ctx.lineWidth = active ? 2 : 1;
      ctx.beginPath();
      ctx.roundRect(bx, curlY, halfBtnW, 56, 8);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.font = `800 14px ${FONT_DISPLAY}`;
      ctx.fillStyle = active ? PALETTE.gold : PALETTE.textSecondary;
      ctx.fillText(b === 0 ? '↺  OUT-TURN (LEFT)' : '↻  IN-TURN (RIGHT)', bx + halfBtnW / 2, curlY + 22);
      ctx.font = `600 11px ${FONT_MONO}`;
      ctx.fillStyle = active ? PALETTE.textPrimary : PALETTE.textMuted;
      ctx.fillText(b === 0 ? 'Press Q or ◄' : 'Press E or ►', bx + halfBtnW / 2, curlY + 41);
    }

    // Weight Meter with Guard / Draw / Take-out zones.
    const meterX = lx + 18;
    const meterY = 500;
    const meterW = lw - 36;
    const meterH = 26;

    ctx.textAlign = 'left';
    ctx.font = `700 12px ${FONT_DISPLAY}`;
    ctx.fillStyle = PALETTE.textSecondary;
    ctx.fillText('THROW WEIGHT', meterX, 486);

    ctx.font = `700 13px ${FONT_MONO}`;
    ctx.fillStyle = PALETTE.textPrimary;
    ctx.textAlign = 'right';
    const weightZone = state.weight < 0.42 ? 'GUARD' : state.weight <= 0.62 ? 'DRAW' : 'TAKE-OUT';
    ctx.fillText(`${weightZone}  ${Math.round(state.weight * 100)}%`, meterX + meterW, 486);

    // Zone backgrounds.
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(meterX, meterY, meterW, meterH, 6);
    ctx.clip();

    const guardEnd = meterX + meterW * 0.40;
    const drawEnd = meterX + meterW * 0.64;
    ctx.fillStyle = '#25394d';
    ctx.fillRect(meterX, meterY, guardEnd - meterX, meterH);
    ctx.fillStyle = '#23574a';
    ctx.fillRect(guardEnd, meterY, drawEnd - guardEnd, meterH);
    ctx.fillStyle = '#662b30';
    ctx.fillRect(drawEnd, meterY, meterX + meterW - drawEnd, meterH);

    // Active weight fill.
    const fillW = meterW * state.weight;
    ctx.fillStyle = 'rgba(247, 241, 227, 0.28)';
    ctx.fillRect(meterX, meterY, fillW, meterH);
    ctx.restore();

    ctx.strokeStyle = PALETTE.arenaPanelBorder;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(meterX, meterY, meterW, meterH, 6);
    ctx.stroke();

    // Button draw target tick.
    const buttonTickX = meterX + meterW * PHYSICS.drawWeightHint;
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(buttonTickX, meterY - 3);
    ctx.lineTo(buttonTickX, meterY + meterH + 3);
    ctx.stroke();

    // Weight needle.
    const needleX = meterX + meterW * state.weight;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(needleX - 3, meterY - 4, 6, meterH + 8, 3);
    ctx.fill();

    // Zone labels beneath meter.
    ctx.font = `700 10px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.textSecondary;
    ctx.fillText('GUARD', meterX + meterW * 0.20, meterY + 38);
    ctx.fillStyle = PALETTE.emerald;
    ctx.fillText('DRAW (TEE)', meterX + meterW * 0.51, meterY + 38);
    ctx.fillStyle = PALETTE.warning;
    ctx.fillText('TAKE-OUT', meterX + meterW * 0.82, meterY + 38);

    // Delivery cue box.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.beginPath();
    ctx.roundRect(lx + 16, 566, lw - 32, 86, 8);
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.font = `700 13px ${FONT_DISPLAY}`;
    ctx.fillStyle = PALETTE.textPrimary;
    if (state.phase === PHASE.AIM) {
      ctx.fillText('Drag DOWN on the ice & release to throw', lx + 28, 590);
      ctx.font = `600 12px ${FONT_DISPLAY}`;
      ctx.fillStyle = PALETTE.textSecondary;
      ctx.fillText('Move mouse or A/D to aim  •  W/S + Enter also throws', lx + 28, 612);
      ctx.fillText('Hold SPACE or Left Mouse while sliding to sweep', lx + 28, 632);
    } else {
      ctx.fillStyle = TEAM_INFO.firth.stoneLight;
      ctx.fillText('Firth skip is reading the house...', lx + 28, 600);
      ctx.font = `600 12px ${FONT_DISPLAY}`;
      ctx.fillStyle = PALETTE.textSecondary;
      ctx.fillText('Evaluating draws, guards, and take-out lines', lx + 28, 622);
    }
  }

  // ---------------- RIGHT WING: SWEEP STAMINA, HOUSE STATUS, MINIMAP ----------------
  const rx = 836;
  const rw = 246;

  // Sweeping stamina meter.
  drawPanelBox(ctx, rx, 18, rw, 134, 10);
  ctx.textAlign = 'left';
  ctx.font = `800 13px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.textSecondary;
  ctx.fillText('SWEEP STAMINA', rx + 14, 38);

  const stamRatio = state.sweep.stamina / state.sweep.maxStamina;
  ctx.font = `700 13px ${FONT_MONO}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = state.sweep.active ? PALETTE.gold : PALETTE.textPrimary;
  ctx.fillText(`${state.sweep.stamina.toFixed(1)}s`, rx + rw - 14, 38);

  const barX = rx + 14;
  const barY = 54;
  const barW = rw - 28;
  const barH = 22;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 6);
  ctx.fill();

  ctx.fillStyle = state.sweep.active ? PALETTE.gold : stamRatio > 0.25 ? PALETTE.emerald : PALETTE.warning;
  ctx.beginPath();
  ctx.roundRect(barX, barY, Math.max(0, barW * stamRatio), barH, 6);
  ctx.fill();

  ctx.strokeStyle = PALETTE.arenaPanelBorder;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 6);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = `700 12px ${FONT_DISPLAY}`;
  ctx.fillStyle = state.sweep.active ? PALETTE.gold : PALETTE.textSecondary;
  ctx.fillText(
    state.sweep.active
      ? 'SWEEPING — HURRY! HARD!'
      : state.phase === PHASE.SLIDING && state.turn === TEAM.EMBERS
        ? 'Hold SPACE / Click to sweep'
        : 'Refills each delivery',
    rx + 14,
    98,
  );
  ctx.font = `600 11px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.textMuted;
  ctx.fillText('Carries farther & straightens curl', rx + 14, 120);

  // Current House / Shot Telemetry panel.
  drawPanelBox(ctx, rx, 164, rw, 162, 10);
  ctx.font = `800 13px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.textSecondary;
  ctx.textAlign = 'left';
  ctx.fillText('HOUSE LIE', rx + 14, 186);

  const liveScore = scoreEnd(state.stones);
  if (liveScore.sortedInHouse.length === 0) {
    ctx.font = `700 15px ${FONT_DISPLAY}`;
    ctx.fillStyle = PALETTE.textMuted;
    ctx.fillText('House is empty', rx + 14, 214);
  } else {
    const lead = liveScore.sortedInHouse[0];
    const leadInfo = TEAM_INFO[lead.team];
    ctx.font = `800 16px ${FONT_DISPLAY}`;
    ctx.fillStyle = leadInfo.stoneLight;
    ctx.fillText(
      liveScore.points > 0 ? `${leadInfo.name} LYING ${liveScore.points}` : 'TIED FOR SHOT',
      rx + 14,
      214,
    );
    ctx.font = `600 12px ${FONT_MONO}`;
    ctx.fillStyle = PALETTE.textPrimary;
    ctx.fillText(`Closest: ${lead.dist.toFixed(2)} m from button`, rx + 14, 236);
    ctx.fillStyle = PALETTE.textSecondary;
    ctx.fillText(`In house: ${liveScore.sortedInHouse.length} stone${liveScore.sortedInHouse.length === 1 ? '' : 's'}`, rx + 14, 256);
  }

  // Active stone speed readout.
  const activeStone = state.stones.find((s) => s.id === state.deliveredStoneId && s.active);
  const activeSpeed = activeStone ? Math.hypot(activeStone.vx, activeStone.vy) : 0;
  ctx.font = `600 12px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.textSecondary;
  ctx.fillText(
    activeStone && activeSpeed > 0.05
      ? `Speed: ${activeSpeed.toFixed(2)} m/s  •  Y: ${activeStone.y.toFixed(1)} m`
      : `Hog line: ${SHEET.farHogY.toFixed(1)} m  •  Tee: ${SHEET.farTeeY.toFixed(1)} m`,
    rx + 14,
    294,
  );

  // Rules reminder card in right panel bottom.
  drawPanelBox(ctx, rx, 338, rw, 246, 10);
  ctx.font = `800 13px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.textSecondary;
  ctx.fillText('CLUB RULES', rx + 14, 360);
  const rulesLines = [
    '• 4 ends, 8 stones each per end',
    '• Closest to button scores all',
    '  stones closer than opponent',
    '• Stone must clear far hog line',
    '• Over far back line = out',
    '• Blank end (0-0) keeps hammer',
    '• Extra end played if tied',
  ];
  ctx.font = `600 12px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.textSecondary;
  for (let i = 0; i < rulesLines.length; i += 1) {
    ctx.fillText(rulesLines[i], rx + 14, 386 + i * 24);
  }

  // "HURRY! HARD!" shout banner above/alongside the sheet while sweeping.
  if (state.phase === PHASE.SLIDING && state.sweep.active && screen === 'play') {
    ctx.save();
    const pulse = 1 + Math.sin(state.sweep.phase * 0.7) * 0.03;
    ctx.translate(VIEW_CENTER_X, 44);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = 'rgba(143, 36, 54, 0.94)';
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-132, -22, 264, 44, 22);
    ctx.fill();
    ctx.stroke();

    ctx.font = `900 22px ${FONT_DISPLAY}`;
    ctx.fillStyle = '#fff9eb';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('HURRY! HARD!', 0, 1);
    ctx.restore();
  }

  // Bottom one-line controls hint bar.
  ctx.fillStyle = 'rgba(14, 18, 26, 0.90)';
  ctx.fillRect(0, CANVAS.height - 34, CANVAS.width, 34);
  ctx.strokeStyle = PALETTE.arenaPanelBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, CANVAS.height - 34);
  ctx.lineTo(CANVAS.width, CANVAS.height - 34);
  ctx.stroke();

  ctx.font = `600 13px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.textSecondary;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    'Aim: Mouse or A / D   •   Curl: Q / E or ◄ / ►   •   Throw: Drag Down & Release (or W / S + Enter)   •   Sweep: Hold SPACE or Click   •   Pause: P / Esc',
    CANVAS.width / 2,
    CANVAS.height - 17,
  );
}

const VIEW_CENTER_X = 640;

function drawModalCard(ctx, w, h, borderColor = PALETTE.gold) {
  ctx.fillStyle = 'rgba(10, 14, 22, 0.68)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);

  const x = (CANVAS.width - w) / 2;
  const y = (CANVAS.height - h) / 2;
  ctx.fillStyle = '#151b26';
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();
  return { x, y, w, h };
}

export function drawTitleScreen(ctx, tartanPattern) {
  const box = drawModalCard(ctx, 640, 450, PALETTE.gold);

  // Tartan top ribbon inside card.
  if (tartanPattern) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(box.x + 2, box.y + 2, box.w - 4, 22, [12, 12, 0, 0]);
    ctx.fillStyle = tartanPattern;
    ctx.fill();
    ctx.restore();
  }

  drawClubCrest(ctx, CANVAS.width / 2, box.y + 84, 38, tartanPattern);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `900 36px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.textPrimary;
  ctx.fillText('FROSTMERE CURLING CLUB', CANVAS.width / 2, box.y + 158);

  ctx.font = `700 15px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('TUESDAY NIGHT LEAGUE  •  EMBERS (RED) VS FIRTH (BLUE)', CANVAS.width / 2, box.y + 186);

  const lines = [
    '4 ends • 8 stones per team • Embers start with the hammer',
    'Aim: Move mouse (or A / D) • Curl: Q / E or ◄ / ►',
    'Throw: Click & drag DOWN on the ice, then release (or W / S + Enter)',
    'Sweep: Hold SPACE or Left Click while sliding to stretch distance & hold line',
  ];
  ctx.font = `600 15px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.textSecondary;
  for (let i = 0; i < lines.length; i += 1) {
    ctx.fillText(lines[i], CANVAS.width / 2, box.y + 234 + i * 32);
  }

  ctx.fillStyle = PALETTE.houseInner;
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(CANVAS.width / 2 - 190, box.y + 372, 380, 48, 24);
  ctx.fill();
  ctx.stroke();

  ctx.font = `800 18px ${FONT_DISPLAY}`;
  ctx.fillStyle = '#fff9eb';
  ctx.textBaseline = 'middle';
  ctx.fillText('Press SPACE or click to play', CANVAS.width / 2, box.y + 396);
}

export function drawPausedScreen(ctx) {
  const box = drawModalCard(ctx, 440, 210, PALETTE.textSecondary);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `900 34px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.textPrimary;
  ctx.fillText('PAUSED', CANVAS.width / 2, box.y + 82);

  ctx.font = `600 16px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.textSecondary;
  ctx.fillText('The ice is waiting for you.', CANVAS.width / 2, box.y + 122);

  ctx.font = `800 17px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('Press P, Esc, or click to resume', CANVAS.width / 2, box.y + 168);
}

export function drawEndSummaryCard(ctx, state) {
  const res = state.endResult || { team: null, points: 0 };
  const box = drawModalCard(ctx, 520, 300, PALETTE.gold);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  ctx.font = `700 14px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(state.isExtraEnd ? `EXTRA END ${state.end} COMPLETE` : `END ${state.end} OF ${MATCH.ends} COMPLETE`, CANVAS.width / 2, box.y + 46);

  ctx.font = `900 32px ${FONT_DISPLAY}`;
  if (res.team && res.points > 0) {
    const info = TEAM_INFO[res.team];
    const steal = res.team !== state.hammer ? ' (STEAL!)' : '';
    ctx.fillStyle = info.stoneLight;
    ctx.fillText(`${info.name} SCORE ${res.points}${steal}`, CANVAS.width / 2, box.y + 98);
  } else {
    ctx.fillStyle = PALETTE.textPrimary;
    ctx.fillText('BLANK END (0 — 0)', CANVAS.width / 2, box.y + 98);
  }

  ctx.font = `800 22px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.textPrimary;
  ctx.fillText(`EMBERS ${state.scores[TEAM.EMBERS]}  —  ${state.scores[TEAM.FIRTH]} FIRTH`, CANVAS.width / 2, box.y + 150);

  const nextHInfo = TEAM_INFO[state.nextHammerTeam];
  drawHammerIcon(ctx, CANVAS.width / 2 - 118, box.y + 190, 20, PALETTE.gold);
  ctx.font = `700 16px ${FONT_DISPLAY}`;
  ctx.fillStyle = nextHInfo.stoneLight;
  ctx.fillText(`Hammer next end: ${nextHInfo.name}`, CANVAS.width / 2 + 10, box.y + 196);

  ctx.fillStyle = PALETTE.houseOuter;
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(CANVAS.width / 2 - 175, box.y + 228, 350, 44, 22);
  ctx.fill();
  ctx.stroke();

  ctx.font = `800 16px ${FONT_DISPLAY}`;
  ctx.fillStyle = '#fff9eb';
  ctx.textBaseline = 'middle';
  const nextLabel = state.end >= MATCH.ends ? 'Press SPACE or click for Extra End' : `Press SPACE or click for End ${state.end + 1}`;
  ctx.fillText(nextLabel, CANVAS.width / 2, box.y + 250);
}

export function drawMatchOverCard(ctx, state) {
  const embersWon = state.scores[TEAM.EMBERS] > state.scores[TEAM.FIRTH];
  const winnerInfo = embersWon ? TEAM_INFO.embers : TEAM_INFO.firth;
  const box = drawModalCard(ctx, 560, 340, winnerInfo.stoneLight);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `700 14px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('FINAL CLUBHOUSE RESULT', CANVAS.width / 2, box.y + 46);

  ctx.font = `900 36px ${FONT_DISPLAY}`;
  ctx.fillStyle = winnerInfo.stoneLight;
  ctx.fillText(`${winnerInfo.name} WIN!`, CANVAS.width / 2, box.y + 98);

  ctx.font = `800 24px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.textPrimary;
  ctx.fillText(`EMBERS ${state.scores[TEAM.EMBERS]}  —  ${state.scores[TEAM.FIRTH]} FIRTH`, CANVAS.width / 2, box.y + 144);

  // Compact end-by-end breakdown.
  ctx.font = `600 14px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.textSecondary;
  const endsLine = state.scorecard.map((e) => `E${e.end}:${e.embers}-${e.firth}`).join('   ');
  ctx.fillText(endsLine, CANVAS.width / 2, box.y + 188);

  ctx.fillStyle = PALETTE.houseInner;
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(CANVAS.width / 2 - 150, box.y + 244, 300, 48, 24);
  ctx.fill();
  ctx.stroke();

  ctx.font = `800 18px ${FONT_DISPLAY}`;
  ctx.fillStyle = '#fff9eb';
  ctx.textBaseline = 'middle';
  ctx.fillText('Play again (SPACE / R / Click)', CANVAS.width / 2, box.y + 268);
}
