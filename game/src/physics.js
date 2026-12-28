// physics.js — stone motion, curl, collisions and end scoring for Hammer & House.
// World units are metres: x runs hack -> house, y is across the sheet.
import { SHEET, STONE } from './config.js';

const MAX_STEP = 1 / 240; // substep cap so collisions never tunnel

export function stoneSpeed(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function distanceToTee(stone) {
  return Math.hypot(stone.x - SHEET.teeX, stone.y);
}

// Edge of the stone touching the 12-foot ring counts as in the house.
export function isStoneInHouse(stone) {
  return distanceToTee(stone) <= SHEET.houseRadius + STONE.radius;
}

// One integration step for a single stone. Shared by stepStones and
// predictPath so the aim preview matches the real slide exactly.
// frictionMul / curlMul are 1 normally, lower for the swept stone.
function integrateStone(s, dt, frictionMul, curlMul) {
  const speed = stoneSpeed(s);
  if (speed < STONE.stopSpeed) {
    s.vx = 0; s.vy = 0; s.moving = false;
    return;
  }
  const ux = s.vx / speed, uy = s.vy / speed;
  // Curl: lateral accel to the left of travel for spin=+1, right for -1.
  // It grows sharply as the stone slows, like real ice: a Draw-weight stone
  // bends about a metre, most of it late. Calibrated so 6.55 m/s from the
  // release point stops near the tee with ~1.0 m of curl.
  const curl = s.spin * STONE.curlAccel * 1.4 / (speed + 0.3) * curlMul;
  const friction = STONE.friction * frictionMul;
  s.vx += (-friction * ux - curl * uy) * dt;
  s.vy += (-friction * uy + curl * ux) * dt;
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.angle += s.spin * dt * (0.55 + 0.22 * speed); // visual rotation only
  // Out of bounds: flag it, but let it keep sliding out (main animates removal).
  if (Math.abs(s.y) > SHEET.halfWidth + STONE.radius ||
      s.x > SHEET.backLineX + STONE.radius) {
    s.inPlay = false;
  }
}

// Equal-mass elastic collision with positional separation. Returns a clack
// event when the impact is solid enough to hear, else null.
function collide(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const minDist = STONE.radius * 2;
  const distSq = dx * dx + dy * dy;
  if (distSq >= minDist * minDist || distSq === 0) return null;
  const dist = Math.sqrt(distSq);
  const nx = dx / dist, ny = dy / dist;
  const overlap = (minDist - dist) / 2;
  a.x -= nx * overlap; a.y -= ny * overlap;
  b.x += nx * overlap; b.y += ny * overlap;
  const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; // closing speed along n
  if (vn >= 0) return null; // already separating, separation was enough
  const impulse = -(1 + STONE.restitution) * vn / 2;
  a.vx -= impulse * nx; a.vy -= impulse * ny;
  b.vx += impulse * nx; b.vy += impulse * ny;
  a.moving = true; b.moving = true;
  a.touched = true; b.touched = true;
  if (-vn < 0.05) return null;
  return {
    type: 'clack',
    strength: Math.min(1, -vn / 5),
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
  };
}

// Advance every stone by dt. options: { sweeping, sweepTeam } — sweeping
// helps only that team's fastest moving stone: less friction, straighter line.
export function stepStones(stones, dt, options = {}) {
  const events = [];
  if (!(dt > 0)) return events;
  const steps = Math.max(1, Math.ceil(dt / MAX_STEP));
  const h = dt / steps;
  for (let step = 0; step < steps; step++) {
    let swept = null;
    if (options.sweeping) {
      for (const s of stones) {
        if (s.moving && s.team === options.sweepTeam &&
            (!swept || stoneSpeed(s) > stoneSpeed(swept))) swept = s;
      }
    }
    for (const s of stones) {
      if (!s.moving) continue;
      if (s === swept) {
        integrateStone(s, h, 1 - STONE.sweepFrictionCut, 1 - STONE.sweepCurlCut);
      } else {
        integrateStone(s, h, 1, 1);
      }
    }
    for (let i = 0; i < stones.length; i++) {
      for (let j = i + 1; j < stones.length; j++) {
        const a = stones[i], b = stones[j];
        if (!a.inPlay || !b.inPlay || (!a.moving && !b.moving)) continue;
        const event = collide(a, b);
        if (event) events.push(event);
      }
    }
  }
  for (const s of stones) {
    if (s.moving && stoneSpeed(s) < STONE.stopSpeed) {
      s.vx = 0; s.vy = 0; s.moving = false;
    }
  }
  return events;
}

// Aim-preview trajectory: same integrator, no sweeping. Points every ~0.12 s,
// truncated on contact with an in-play stone, at rest, out of bounds, or 12 s.
export function predictPath(x, y, angle, speed, turn, stones = []) {
  const ghost = {
    x, y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    spin: turn, angle: 0, moving: true, inPlay: true,
  };
  const points = [{ x, y }];
  const contact = STONE.radius * 2;
  let sincePoint = 0;
  for (let t = 0; t < 12 && ghost.moving; t += MAX_STEP) {
    integrateStone(ghost, MAX_STEP, 1, 1);
    sincePoint += MAX_STEP;
    let hit = false;
    for (const s of stones) {
      if (!s.inPlay) continue;
      if (Math.hypot(s.x - ghost.x, s.y - ghost.y) < contact) { hit = true; break; }
    }
    if (hit || !ghost.moving || !ghost.inPlay) {
      points.push({ x: ghost.x, y: ghost.y });
      break;
    }
    if (sincePoint >= 0.12) {
      points.push({ x: ghost.x, y: ghost.y });
      sincePoint = 0;
    }
  }
  return points;
}

// Score a finished end: closest stone's team counts every stone nearer the
// tee than the opponent's best. No stone in the house is a blank end.
export function scoreEnd(stones) {
  const inHouse = stones
    .filter((s) => s.inPlay && isStoneInHouse(s))
    .sort((a, b) => distanceToTee(a) - distanceToTee(b));
  if (inHouse.length === 0) return { scorer: -1, points: 0, counting: [] };
  const scorer = inHouse[0].team;
  const counting = [];
  for (const s of inHouse) {
    if (s.team !== scorer) break;
    counting.push(s.id);
  }
  return { scorer, points: counting.length, counting };
}

// After everything stops, pull stones that cannot stay: fully past the back
// line, fully out the side, or short of the hog line without touching a stone.
// Returns the removed stones (already flagged inPlay=false).
export function settleStones(stones) {
  const removed = [];
  for (const s of stones) {
    if (!s.delivered || s.moving) continue;
    const pastBack = s.x - STONE.radius > SHEET.backLineX;
    const outSide = Math.abs(s.y) - STONE.radius > SHEET.halfWidth;
    const shortOfHog = s.x + STONE.radius < SHEET.hogLineX && !s.touched;
    if (pastBack || outSide || shortOfHog) {
      s.inPlay = false;
      removed.push(s);
    }
  }
  return removed;
}
