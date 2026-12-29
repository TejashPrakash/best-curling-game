// Canvas 2D arena, sheet, Frostmere house, pebbled ice, granite stones, sweepers,
// brush trails, particles, projected aim curve, and full-sheet minimap renderer.
import { CANVAS, FONT_DISPLAY, FONT_MONO, PALETTE, SHEET, TEAM, TEAM_INFO, VIEW } from './config.js';
import { createRandom } from './random.js';
import { distanceToButton } from './rules.js';
import { MINIMAP_RECT, visibleHeightMetres, worldToMinimap, worldToScreen } from './sheet.js';
import { PHASE } from './world.js';

function createPebblePattern(ctx) {
  const tile = document.createElement('canvas');
  tile.width = 160;
  tile.height = 160;
  const g = tile.getContext('2d');
  const rand = createRandom(4242);

  g.fillStyle = PALETTE.iceBase;
  g.fillRect(0, 0, tile.width, tile.height);

  // Subtle pebble dots and tiny crystalline sheen.
  for (let i = 0; i < 420; i += 1) {
    const x = rand() * tile.width;
    const y = rand() * tile.height;
    const r = 0.6 + rand() * 1.1;
    g.fillStyle = rand() > 0.45 ? 'rgba(255,255,255,0.26)' : 'rgba(155,180,204,0.18)';
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }

  // Light longitudinal ice scratches.
  g.strokeStyle = 'rgba(255,255,255,0.16)';
  g.lineWidth = 0.8;
  for (let i = 0; i < 18; i += 1) {
    const x = rand() * tile.width;
    const y = rand() * tile.height;
    const len = 14 + rand() * 28;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (rand() - 0.5) * 3, y + len);
    g.stroke();
  }

  return ctx.createPattern(tile, 'repeat');
}

function createTartanPattern(ctx) {
  const tile = document.createElement('canvas');
  tile.width = 48;
  tile.height = 48;
  const g = tile.getContext('2d');

  g.fillStyle = PALETTE.tartanBase;
  g.fillRect(0, 0, 48, 48);

  g.fillStyle = 'rgba(125, 32, 48, 0.58)';
  g.fillRect(10, 0, 12, 48);
  g.fillRect(0, 10, 48, 12);

  g.fillStyle = 'rgba(214, 172, 86, 0.45)';
  g.fillRect(26, 0, 2, 48);
  g.fillRect(0, 26, 48, 2);
  g.fillRect(40, 0, 2, 48);
  g.fillRect(0, 40, 48, 2);

  return ctx.createPattern(tile, 'repeat');
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, ratio: 1 };
  const pebblePattern = createPebblePattern(ctx);
  const tartanPattern = createTartanPattern(ctx);

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.max(1, Math.round(window.innerWidth * ratio));
    const height = Math.max(1, Math.round(window.innerHeight * ratio));
    canvas.width = width;
    canvas.height = height;
    view.ratio = ratio;
    view.scale = Math.min(width / CANVAS.width, height / CANVAS.height);
    view.x = (width - CANVAS.width * view.scale) / 2;
    view.y = (height - CANVAS.height * view.scale) / 2;
  }

  function clientToLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const px = (clientX - rect.left) * view.ratio;
    const py = (clientY - rect.top) * view.ratio;
    return {
      x: (px - view.x) / view.scale,
      y: (py - view.y) / view.scale,
    };
  }

  function drawHouse(teeY, camTopY, sx, sy) {
    const center = worldToScreen(0, teeY, camTopY, sx, sy);
    const rings = [
      { r: SHEET.ring12 * VIEW.scale, fill: PALETTE.houseOuter },
      { r: SHEET.ring8 * VIEW.scale, fill: PALETTE.houseMid },
      { r: SHEET.ring4 * VIEW.scale, fill: PALETTE.houseInner },
      { r: SHEET.button * VIEW.scale, fill: PALETTE.houseButton },
    ];
    for (let i = 0; i < rings.length; i += 1) {
      ctx.fillStyle = rings[i].fill;
      ctx.beginPath();
      ctx.arc(center.x, center.y, rings[i].r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = i === 3 ? PALETTE.houseButtonRim : 'rgba(25, 38, 54, 0.28)';
      ctx.lineWidth = i === 3 ? 1.5 : 1;
      ctx.stroke();
    }
  }

  function drawStone(stone, camTopY, sx, sy, isShotStone) {
    const p = worldToScreen(stone.x, stone.y, camTopY, sx, sy);
    if (p.y < -40 || p.y > CANVAS.height + 40) return;

    const r = VIEW.stoneDrawRadius;
    const info = TEAM_INFO[stone.team];

    // Shot-stone golden highlight ring.
    if (isShotStone) {
      ctx.save();
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 4.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Soft offset shadow from overhead arena spotlight.
    ctx.fillStyle = 'rgba(12, 18, 28, 0.34)';
    ctx.beginPath();
    ctx.arc(p.x + 3.2, p.y + 4.2, r + 0.6, 0, Math.PI * 2);
    ctx.fill();

    // Granite body with subtle bevel gradient.
    const grad = ctx.createRadialGradient(p.x - r * 0.3, p.y - r * 0.35, r * 0.15, p.x, p.y, r);
    grad.addColorStop(0, PALETTE.graniteRim);
    grad.addColorStop(0.62, PALETTE.graniteBody);
    grad.addColorStop(1, PALETTE.graniteDark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(20, 26, 36, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Coloured striking band / collar.
    ctx.fillStyle = info.stone;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.64, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = info.stoneDark;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Rotating granite handle.
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(stone.angle);
    ctx.fillStyle = info.stoneDark;
    ctx.beginPath();
    ctx.roundRect(-2.8, -r * 0.56, 5.6, r * 0.88, 2.5);
    ctx.fill();

    ctx.fillStyle = info.stoneLight;
    ctx.beginPath();
    ctx.roundRect(-2.0, -r * 0.50, 4.0, r * 0.72, 2.0);
    ctx.fill();

    // Handle grip cap.
    ctx.fillStyle = '#f5f7fa';
    ctx.beginPath();
    ctx.arc(0, -r * 0.28, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Top-left specular gleam.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x - r * 0.32, p.y - r * 0.34, r * 0.28, r * 0.16, -Math.PI / 4, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawSweepers(stone, sweepPhase, camTopY, sx, sy) {
    if (!stone || !stone.active) return;
    const speed = Math.hypot(stone.vx, stone.vy);
    if (speed <= 0.05) return;

    const ux = stone.vx / speed;
    const uy = stone.vy / speed;
    const nx = uy;
    const ny = -ux;

    const pos = worldToScreen(stone.x, stone.y, camTopY, sx, sy);
    // Screen Y is inverted relative to world Y.
    const sux = ux;
    const suy = -uy;
    const snx = nx;
    const sny = -ny;

    const info = TEAM_INFO[stone.team];

    for (let side = -1; side <= 1; side += 2) {
      // Alternating strokes: left and right sweepers scrub in opposite phase.
      const stroke = Math.sin(sweepPhase + (side < 0 ? 0 : Math.PI));
      const aheadPx = 22 + (side < 0 ? 4 : -2);
      const brushLat = side * 6 + stroke * 7.5;
      const bx = pos.x + sux * aheadPx + snx * brushLat;
      const by = pos.y + suy * aheadPx + sny * brushLat;

      // Sweeper body flanking the sheet path outside the stone.
      const bodyLat = side * 34;
      const bodyBack = -4;
      const hx = pos.x + sux * bodyBack + snx * bodyLat;
      const hy = pos.y + suy * bodyBack + sny * bodyLat;
      const bodyAngle = Math.atan2(by - hy, bx - hx);

      // Soft ice scuff halo beneath the brush head.
      ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.beginPath();
      ctx.ellipse(bx, by, 13, 7, bodyAngle, 0, Math.PI * 2);
      ctx.fill();

      // Sweeper drop shadow.
      ctx.fillStyle = 'rgba(12, 18, 28, 0.30)';
      ctx.beginPath();
      ctx.ellipse(hx + 2.5, hy + 3.5, 11, 8, bodyAngle + Math.PI / 2, 0, Math.PI * 2);
      ctx.fill();

      // Arms reaching toward the broom shaft.
      ctx.strokeStyle = info.stoneDark;
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hx - snx * side * 3, hy - sny * side * 3);
      ctx.lineTo((hx + bx) * 0.5, (hy + by) * 0.5);
      ctx.stroke();

      // Curler shoulders/jacket.
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(bodyAngle + Math.PI / 2);
      ctx.fillStyle = info.stone;
      ctx.beginPath();
      ctx.ellipse(0, 0, 11, 7.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f2f4f7';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Head / club beanie.
      ctx.fillStyle = '#1b2230';
      ctx.beginPath();
      ctx.arc(0, -1, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = info.stoneLight;
      ctx.beginPath();
      ctx.arc(0, -1, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Broom shaft from curler's hands to brush head.
      ctx.strokeStyle = '#3a2b1d';
      ctx.lineWidth = 4.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hx + Math.cos(bodyAngle) * 4, hy + Math.sin(bodyAngle) * 4);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.strokeStyle = '#e2be76';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(hx + Math.cos(bodyAngle) * 4, hy + Math.sin(bodyAngle) * 4);
      ctx.lineTo(bx, by);
      ctx.stroke();

      // Wide brush head with visible bristle pad.
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(Math.atan2(sny, snx));
      ctx.fillStyle = '#19202b';
      ctx.beginPath();
      ctx.roundRect(-10, -4.5, 20, 9, 2.5);
      ctx.fill();
      ctx.fillStyle = info.stoneLight;
      ctx.fillRect(-8.5, -3, 17, 3.2);
      ctx.fillStyle = '#f6efe0';
      ctx.fillRect(-8.5, 0.8, 17, 2.4);
      ctx.restore();
    }
  }

  function drawAimGuide(state, camTopY, sx, sy, dragState) {
    const pts = state.previewPoints;
    if (!pts || pts.length < 2) return;

    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < pts.length; i += 1) {
      const p = worldToScreen(pts[i].x, pts[i].y, camTopY, sx, sy);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.strokeStyle = 'rgba(226, 74, 63, 0.58)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([7, 7]);
    ctx.stroke();
    ctx.setLineDash([]);

    const last = pts[pts.length - 1];
    const endP = worldToScreen(last.x, last.y, camTopY, sx, sy);

    // Target stopping ring at projected end of trajectory.
    ctx.strokeStyle = 'rgba(247, 241, 227, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(endP.x, endP.y, VIEW.stoneDrawRadius + 2, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(226, 74, 63, 0.25)';
    ctx.beginPath();
    ctx.arc(endP.x, endP.y, VIEW.stoneDrawRadius, 0, Math.PI * 2);
    ctx.fill();

    // Slingshot pullback visual cue when dragging down.
    if (dragState && dragState.active && dragState.pullPixels > 8) {
      const pullCap = Math.min(dragState.pullPixels, 225);
      ctx.strokeStyle = 'rgba(230, 184, 92, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(dragState.startX, dragState.startY);
      ctx.lineTo(dragState.startX, dragState.startY + pullCap);
      ctx.stroke();

      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.arc(dragState.startX, dragState.startY + pullCap, 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = `700 13px ${FONT_MONO}`;
      ctx.fillStyle = PALETTE.textPrimary;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`WEIGHT ${Math.round(state.weight * 100)}%`, dragState.startX + 14, dragState.startY + pullCap);
    }
    ctx.restore();
  }

  function drawSheet(state, dragState) {
    const camTopY = state.camTopY;
    const camBottomY = camTopY - visibleHeightMetres();
    const sx = state.fx.shakeX;
    const sy = state.fx.shakeY;

    const halfPx = SHEET.halfWidth * VIEW.scale;
    const sheetLeft = VIEW.sheetCenterX - halfPx + sx;
    const sheetWidth = halfPx * 2;
    const boardPad = 16;

    // Warm dark arena floor around the rink.
    ctx.fillStyle = PALETTE.arenaBg;
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);

    // Subtle timber walkway glow flanking the boards.
    const arenaGlow = ctx.createRadialGradient(
      VIEW.sheetCenterX + sx,
      CANVAS.height * 0.46 + sy,
      80,
      VIEW.sheetCenterX + sx,
      CANVAS.height * 0.46 + sy,
      430,
    );
    arenaGlow.addColorStop(0, 'rgba(34, 52, 74, 0.55)');
    arenaGlow.addColorStop(1, 'rgba(16, 20, 28, 0)');
    ctx.fillStyle = arenaGlow;
    ctx.fillRect(280, 0, 720, CANVAS.height);

    // Wooden clubhouse side boards & outer apron.
    ctx.fillStyle = PALETTE.woodDark;
    ctx.fillRect(sheetLeft - boardPad - 8, 0, sheetWidth + (boardPad + 8) * 2, CANVAS.height);
    ctx.fillStyle = PALETTE.woodMid;
    ctx.fillRect(sheetLeft - boardPad, 0, sheetWidth + boardPad * 2, CANVAS.height);
    ctx.fillStyle = PALETTE.woodTrim;
    ctx.fillRect(sheetLeft - 4, 0, 4, CANVAS.height);
    ctx.fillRect(sheetLeft + sheetWidth, 0, 4, CANVAS.height);

    // Clip ice interior to the sheet's bounds (from hack back board to far back board).
    const farBoardTop = worldToScreen(0, SHEET.length, camTopY, sx, sy).y;
    const nearBoardBottom = worldToScreen(0, 0, camTopY, sx, sy).y;
    const iceTop = Math.max(0, farBoardTop);
    const iceBottom = Math.min(CANVAS.height, nearBoardBottom);

    // Far back bumper board if visible.
    if (farBoardTop > 0) {
      ctx.fillStyle = PALETTE.woodMid;
      ctx.fillRect(sheetLeft - boardPad, Math.max(0, farBoardTop - 16), sheetWidth + boardPad * 2, 16);
      ctx.fillStyle = PALETTE.woodTrim;
      ctx.fillRect(sheetLeft, farBoardTop - 4, sheetWidth, 4);
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(sheetLeft, iceTop, sheetWidth, Math.max(0, iceBottom - iceTop));
    ctx.clip();

    // Pebbled ice fill.
    ctx.save();
    const patternOrigin = worldToScreen(-SHEET.halfWidth, SHEET.length, camTopY, sx, sy);
    ctx.translate(patternOrigin.x, patternOrigin.y);
    ctx.fillStyle = pebblePattern || PALETTE.iceBase;
    ctx.fillRect(0, 0, sheetWidth, SHEET.length * VIEW.scale);
    ctx.restore();

    // Subtle longitudinal edge shading along side boards.
    const edgeShadeL = ctx.createLinearGradient(sheetLeft, 0, sheetLeft + 18, 0);
    edgeShadeL.addColorStop(0, 'rgba(30, 48, 68, 0.22)');
    edgeShadeL.addColorStop(1, 'rgba(30, 48, 68, 0)');
    ctx.fillStyle = edgeShadeL;
    ctx.fillRect(sheetLeft, iceTop, 18, iceBottom - iceTop);

    const edgeShadeR = ctx.createLinearGradient(sheetLeft + sheetWidth - 18, 0, sheetLeft + sheetWidth, 0);
    edgeShadeR.addColorStop(0, 'rgba(30, 48, 68, 0)');
    edgeShadeR.addColorStop(1, 'rgba(30, 48, 68, 0.22)');
    ctx.fillStyle = edgeShadeR;
    ctx.fillRect(sheetLeft + sheetWidth - 18, iceTop, 18, iceBottom - iceTop);

    // Houses (far house and near house if camera shows it).
    if (SHEET.farTeeY + SHEET.ring12 >= camBottomY && SHEET.farTeeY - SHEET.ring12 <= camTopY) {
      drawHouse(SHEET.farTeeY, camTopY, sx, sy);
    }
    if (SHEET.nearTeeY + SHEET.ring12 >= camBottomY && SHEET.nearTeeY - SHEET.ring12 <= camTopY) {
      drawHouse(SHEET.nearTeeY, camTopY, sx, sy);
    }

    // Sheet markings: back lines, tee lines, hog lines, centre line, hacks.
    const lines = [
      { y: SHEET.farBackY, color: PALETTE.iceLine, width: 1.8 },
      { y: SHEET.farTeeY, color: PALETTE.iceLine, width: 1.6 },
      { y: SHEET.farHogY, color: PALETTE.hogLine, width: 5.5 },
      { y: SHEET.centreY, color: 'rgba(92, 114, 136, 0.45)', width: 1.5 },
      { y: SHEET.nearHogY, color: PALETTE.hogLine, width: 5.5 },
      { y: SHEET.nearTeeY, color: PALETTE.iceLine, width: 1.6 },
      { y: SHEET.nearBackY, color: PALETTE.iceLine, width: 1.8 },
    ];
    for (let i = 0; i < lines.length; i += 1) {
      const ly = worldToScreen(0, lines[i].y, camTopY, sx, sy).y;
      if (ly < -10 || ly > CANVAS.height + 10) continue;
      ctx.strokeStyle = lines[i].color;
      ctx.lineWidth = lines[i].width;
      ctx.beginPath();
      ctx.moveTo(sheetLeft, ly);
      ctx.lineTo(sheetLeft + sheetWidth, ly);
      ctx.stroke();
    }

    // Centre line along x = 0.
    const cx = worldToScreen(0, 0, camTopY, sx, sy).x;
    ctx.strokeStyle = 'rgba(72, 92, 112, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx, iceTop);
    ctx.lineTo(cx, iceBottom);
    ctx.stroke();

    // Delivering & far hacks.
    const hackPositions = [SHEET.hackY, SHEET.length];
    for (let i = 0; i < hackPositions.length; i += 1) {
      const hp = worldToScreen(0, hackPositions[i], camTopY, sx, sy);
      if (hp.y < -20 || hp.y > CANVAS.height + 20) continue;
      ctx.fillStyle = '#242b36';
      ctx.fillRect(hp.x - 16, hp.y - 6, 32, 12);
      ctx.fillStyle = '#485468';
      ctx.fillRect(hp.x - 12, hp.y - 3, 8, 6);
      ctx.fillRect(hp.x + 4, hp.y - 3, 8, 6);
    }

    // Lightly scratched ice arcs around the far house.
    const farTeeScreen = worldToScreen(0, SHEET.farTeeY, camTopY, sx, sy);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 1;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.arc(farTeeScreen.x + i * 22, farTeeScreen.y + 40, 125 + Math.abs(i) * 14, -1.9, -1.25);
      ctx.stroke();
    }

    // Broad swept brush band + parallel broom streaks & bristle texture left on the ice.
    const marks = state.fx.brushMarks;
    if (marks.length > 1) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 1; i < marks.length; i += 1) {
        const prev = marks[i - 1];
        const curr = marks[i];
        if (curr.shotId !== prev.shotId) continue;
        const gap = Math.hypot(curr.x - prev.x, curr.y - prev.y);
        if (gap > 0.6) continue;

        const life = Math.max(0, 1 - curr.age / curr.maxAge);
        const fade = Math.pow(life, 0.75);
        const p0 = worldToScreen(prev.x, prev.y, camTopY, sx, sy);
        const p1 = worldToScreen(curr.x, curr.y, camTopY, sx, sy);
        if (Math.max(p0.y, p1.y) < -30 || Math.min(p0.y, p1.y) > CANVAS.height + 30) continue;

        // 1) Broad polished ice band.
        ctx.strokeStyle = `rgba(116, 158, 192, ${(fade * 0.24).toFixed(3)})`;
        ctx.lineWidth = 34;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();

        ctx.strokeStyle = `rgba(246, 252, 255, ${(fade * 0.44).toFixed(3)})`;
        ctx.lineWidth = 26;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();

        // 2) Two parallel broom streaks flanking the stone line.
        const streakOffsetPx = 7.5;
        for (let side = -1; side <= 1; side += 2) {
          const ox0 = prev.nx * side * streakOffsetPx;
          const oy0 = -prev.ny * side * streakOffsetPx;
          const ox1 = curr.nx * side * streakOffsetPx;
          const oy1 = -curr.ny * side * streakOffsetPx;

          ctx.strokeStyle = `rgba(92, 136, 174, ${(fade * 0.36).toFixed(3)})`;
          ctx.lineWidth = 6.5;
          ctx.beginPath();
          ctx.moveTo(p0.x + ox0, p0.y + oy0);
          ctx.lineTo(p1.x + ox1, p1.y + oy1);
          ctx.stroke();

          ctx.strokeStyle = `rgba(255, 255, 255, ${(fade * 0.72).toFixed(3)})`;
          ctx.lineWidth = 3.6;
          ctx.beginPath();
          ctx.moveTo(p0.x + ox0, p0.y + oy0);
          ctx.lineTo(p1.x + ox1, p1.y + oy1);
          ctx.stroke();
        }

        // 3) Bristle cross-stroke texture from oscillating brooms.
        if (i % 2 === 0) {
          const wPx = (curr.wiggle || 0) * VIEW.scale;
          const cx0 = p1.x + curr.nx * wPx;
          const cy0 = p1.y - curr.ny * wPx;
          ctx.strokeStyle = `rgba(255, 255, 255, ${(fade * 0.52).toFixed(3)})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(cx0 - curr.nx * 11, cy0 + curr.ny * 11);
          ctx.lineTo(cx0 + curr.nx * 11, cy0 - curr.ny * 11);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Real trajectory ribbon behind the active stone.
    const trail = state.fx.pathTrail;
    if (trail.length > 1) {
      for (let i = 1; i < trail.length; i += 1) {
        const a = trail[i - 1];
        const b = trail[i];
        const alpha = Math.max(0, 1 - b.age / b.maxAge) * 0.42;
        const pa = worldToScreen(a.x, a.y, camTopY, sx, sy);
        const pb = worldToScreen(b.x, b.y, camTopY, sx, sy);
        const col = b.team === TEAM.EMBERS ? '230, 85, 72' : '66, 131, 204';
        ctx.strokeStyle = `rgba(${col}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();
      }
    }

    // Soft overhead spotlight radial overlay over the far house.
    const spot = ctx.createRadialGradient(farTeeScreen.x, farTeeScreen.y, 20, farTeeScreen.x, farTeeScreen.y, 280);
    spot.addColorStop(0, 'rgba(255, 252, 240, 0.14)');
    spot.addColorStop(0.6, 'rgba(255, 252, 240, 0.03)');
    spot.addColorStop(1, 'rgba(12, 18, 28, 0.20)');
    ctx.fillStyle = spot;
    ctx.fillRect(sheetLeft, iceTop, sheetWidth, iceBottom - iceTop);

    // Projected aim guide when player is aiming.
    if (state.phase === PHASE.AIM) {
      drawAimGuide(state, camTopY, sx, sy, dragState);
    }

    // Determine which stone currently holds shot (closest to button inside house).
    let shotStoneId = -1;
    let bestDist = SHEET.ring12 + SHEET.stoneRadius;
    for (let i = 0; i < state.stones.length; i += 1) {
      const st = state.stones[i];
      if (!st.active) continue;
      const d = distanceToButton(st);
      if (d <= bestDist) {
        bestDist = d;
        shotStoneId = st.id;
      }
    }

    // Stones.
    for (let i = 0; i < state.stones.length; i += 1) {
      const st = state.stones[i];
      if (!st.active) continue;
      drawStone(st, camTopY, sx, sy, st.id === shotStoneId);
    }

    // Active sweepers' brushes at the delivered stone.
    if (state.phase === PHASE.SLIDING && state.sweep.active) {
      const activeStone = state.stones.find((s) => s.id === state.deliveredStoneId);
      drawSweepers(activeStone, state.sweep.phase, camTopY, sx, sy);
    }

    // Impact shockwaves.
    for (let i = 0; i < state.fx.rings.length; i += 1) {
      const ring = state.fx.rings[i];
      const t = ring.age / ring.maxAge;
      const rp = worldToScreen(ring.x, ring.y, camTopY, sx, sy);
      ctx.strokeStyle = `rgba(255, 246, 214, ${(1 - t) * 0.8})`;
      ctx.lineWidth = 2.4 * (1 - t) + 0.8;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, (0.15 + t * ring.maxRadius) * VIEW.scale, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Ice-spray particles (halo + crisp frost fleck so spray reads on light ice and house).
    for (let i = 0; i < state.fx.particles.length; i += 1) {
      const pt = state.fx.particles[i];
      const alpha = Math.max(0, 1 - pt.age / pt.maxAge) * 0.94;
      const sp = worldToScreen(pt.x, pt.y, camTopY, sx, sy);
      ctx.fillStyle = `rgba(118, 172, 212, ${(alpha * 0.55).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, pt.size + 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore(); // end sheet ice clip

    // Impact flash overlay on hard take-out hits.
    if (state.fx.flashAlpha > 0.01) {
      ctx.fillStyle = `rgba(255, 248, 224, ${state.fx.flashAlpha.toFixed(3)})`;
      ctx.fillRect(sheetLeft, 0, sheetWidth, CANVAS.height);
    }

    // Floating labels (drawn unclipped over the sheet so they never truncate).
    for (let i = 0; i < state.fx.labels.length; i += 1) {
      const lbl = state.fx.labels[i];
      const t = lbl.age / lbl.maxAge;
      const alpha = t < 0.7 ? 1 : Math.max(0, (1 - t) / 0.3);
      const lp = worldToScreen(lbl.x, lbl.y, camTopY, sx, sy);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${Math.round(20 * lbl.scale)}px ${FONT_DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(10, 14, 22, 0.88)';
      ctx.strokeText(lbl.text, lp.x, lp.y);
      ctx.fillStyle = lbl.color;
      ctx.fillText(lbl.text, lp.x, lp.y);
      ctx.restore();
    }
  }

  function drawMinimap(state) {
    const r = MINIMAP_RECT;
    ctx.save();
    ctx.fillStyle = PALETTE.arenaPanel;
    ctx.strokeStyle = PALETTE.arenaPanelBorder;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, 10);
    ctx.fill();
    ctx.stroke();

    ctx.font = `700 11px ${FONT_DISPLAY}`;
    ctx.fillStyle = PALETTE.textSecondary;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('FULL SHEET', r.x + r.w / 2, r.y + 8);

    const sheetBox = { x: r.x, y: r.y + 18, w: r.w, h: r.h - 22 };
    const topLeft = worldToMinimap(-SHEET.halfWidth, SHEET.length, sheetBox);
    const botRight = worldToMinimap(SHEET.halfWidth, 0, sheetBox);
    const mw = botRight.x - topLeft.x;
    const mh = botRight.y - topLeft.y;

    ctx.fillStyle = '#cfdde8';
    ctx.fillRect(topLeft.x, topLeft.y, mw, mh);
    ctx.strokeStyle = PALETTE.woodTrim;
    ctx.lineWidth = 2;
    ctx.strokeRect(topLeft.x, topLeft.y, mw, mh);

    // Minimap houses.
    for (const teeY of [SHEET.farTeeY, SHEET.nearTeeY]) {
      const c = worldToMinimap(0, teeY, sheetBox);
      ctx.fillStyle = PALETTE.houseOuter;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, SHEET.ring12 * c.sx, SHEET.ring12 * c.sy, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.houseMid;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, SHEET.ring8 * c.sx, SHEET.ring8 * c.sy, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.houseInner;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, SHEET.ring4 * c.sx, SHEET.ring4 * c.sy, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Minimap lines.
    const markLines = [
      { y: SHEET.farBackY, c: PALETTE.iceLine, w: 1 },
      { y: SHEET.farHogY, c: PALETTE.hogLine, w: 1.8 },
      { y: SHEET.centreY, c: 'rgba(92, 114, 136, 0.5)', w: 1 },
      { y: SHEET.nearHogY, c: PALETTE.hogLine, w: 1.8 },
      { y: SHEET.nearBackY, c: PALETTE.iceLine, w: 1 },
    ];
    for (let i = 0; i < markLines.length; i += 1) {
      const mp = worldToMinimap(0, markLines[i].y, sheetBox);
      ctx.strokeStyle = markLines[i].c;
      ctx.lineWidth = markLines[i].w;
      ctx.beginPath();
      ctx.moveTo(topLeft.x, mp.y);
      ctx.lineTo(botRight.x, mp.y);
      ctx.stroke();
    }

    // Minimap viewport frame indicator.
    const viewTop = Math.min(SHEET.length, state.camTopY);
    const viewBot = Math.max(0, state.camTopY - visibleHeightMetres());
    const vt = worldToMinimap(-SHEET.halfWidth, viewTop, sheetBox);
    const vb = worldToMinimap(SHEET.halfWidth, viewBot, sheetBox);
    ctx.strokeStyle = 'rgba(230, 184, 92, 0.85)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(vt.x + 1, vt.y, mw - 2, Math.max(8, vb.y - vt.y));

    // Aim trajectory preview on minimap.
    if (state.phase === PHASE.AIM && state.previewPoints.length > 1) {
      ctx.strokeStyle = 'rgba(226, 74, 63, 0.72)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < state.previewPoints.length; i += 1) {
        const pt = worldToMinimap(state.previewPoints[i].x, state.previewPoints[i].y, sheetBox);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
    }

    // All active stones on the minimap.
    for (let i = 0; i < state.stones.length; i += 1) {
      const s = state.stones[i];
      if (!s.active) continue;
      const sp = worldToMinimap(s.x, s.y, sheetBox);
      ctx.fillStyle = TEAM_INFO[s.team].stoneLight;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#10141c';
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }

    ctx.restore();
  }

  function beginFrame() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.arenaBg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
  }

  resize();
  window.addEventListener('resize', resize);

  return {
    ctx,
    tartanPattern,
    beginFrame,
    drawSheet,
    drawMinimap,
    clientToLogical,
  };
}
