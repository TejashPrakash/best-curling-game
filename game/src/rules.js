// Curling rules: hog/back/side-board stone removal, house scoring, hammer handoff, and ends.
import { MATCH, SHEET, TEAM } from './config.js';

/** Check if a stone lies out of bounds (crossed far back line or left side boards). */
export function isOutOfBounds(stone) {
  if (Math.abs(stone.x) > SHEET.halfWidth) return true;
  if (stone.y > SHEET.farBackY) return true;
  if (stone.y < -SHEET.stoneRadius) return true;
  return false;
}

/** Update hog-line crossing flag while a delivered stone is moving. */
export function updateHogStatus(stone) {
  if (!stone || !stone.active || stone.crossedFarHog) return;
  if (stone.y - SHEET.stoneRadius > SHEET.farHogY) {
    stone.crossedFarHog = true;
  }
}

/**
 * Remove any stones that crossed the far back line or left the side boards.
 * If `settled` is true and the delivered stone never fully crossed the far hog line,
 * remove it as hogged. Returns array of `{ stone, reason }` removals.
 */
export function enforceSheetRules(stones, deliveredStoneId, settled) {
  const removed = [];

  for (let i = 0; i < stones.length; i += 1) {
    const s = stones[i];
    if (!s.active) continue;

    if (s.id === deliveredStoneId) updateHogStatus(s);

    if (isOutOfBounds(s)) {
      s.active = false;
      s.vx = 0;
      s.vy = 0;
      const reason = s.y > SHEET.farBackY ? 'back' : 'side';
      removed.push({ stone: s, reason });
      continue;
    }

    if (settled && s.id === deliveredStoneId && !s.crossedFarHog) {
      s.active = false;
      s.vx = 0;
      s.vy = 0;
      removed.push({ stone: s, reason: 'hogged' });
    }
  }

  return removed;
}

/** Distance from stone centre to the far tee (button). */
export function distanceToButton(stone) {
  return Math.hypot(stone.x - SHEET.hackX, stone.y - SHEET.farTeeY);
}

/**
 * Score the current end from active stones on the sheet.
 * Only stones touching or inside the 12-foot ring count.
 * Returns `{ team, points, sortedInHouse }`.
 */
export function scoreEnd(stones) {
  const maxCountingDist = SHEET.ring12 + SHEET.stoneRadius;
  const inHouse = [];

  for (let i = 0; i < stones.length; i += 1) {
    const s = stones[i];
    if (!s.active) continue;
    const dist = distanceToButton(s);
    if (dist <= maxCountingDist) {
      inHouse.push({ stone: s, team: s.team, dist });
    }
  }

  if (inHouse.length === 0) {
    return { team: null, points: 0, sortedInHouse: inHouse };
  }

  inHouse.sort((a, b) => a.dist - b.dist);

  const first = inHouse[0];
  let closestOpp = Infinity;
  for (let i = 1; i < inHouse.length; i += 1) {
    if (inHouse[i].team !== first.team) {
      closestOpp = inHouse[i].dist;
      break;
    }
  }

  // Exact tie at closest distance awards zero points (blank).
  if (Math.abs(first.dist - closestOpp) < 1e-9) {
    return { team: null, points: 0, sortedInHouse: inHouse };
  }

  let points = 0;
  for (let i = 0; i < inHouse.length; i += 1) {
    if (inHouse[i].team === first.team && inHouse[i].dist < closestOpp) {
      points += 1;
    } else {
      break;
    }
  }

  return { team: first.team, points, sortedInHouse: inHouse };
}

export function otherTeam(team) {
  return team === TEAM.EMBERS ? TEAM.FIRTH : TEAM.EMBERS;
}

/** Determine who holds hammer for the next end after `endResult`. */
export function nextHammer(currentHammer, endResult) {
  if (!endResult || endResult.points === 0 || !endResult.team) {
    return currentHammer;
  }
  return otherTeam(endResult.team);
}

/** Determine whether the match is finished after `endNumber` given current totals. */
export function isMatchComplete(endNumber, scores) {
  return endNumber >= MATCH.ends && scores[TEAM.EMBERS] !== scores[TEAM.FIRTH];
}
