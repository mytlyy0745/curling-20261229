// ai.js — shot selection for the Gold skip. Tactics pick a target and kind,
// then the throw is calibrated by simulating it with the real physics
// (predictPath) and nudging angle/speed until it lands on target. A little
// Gaussian error on top makes it a good club player, not a robot.
import { SHEET, STONE, MATCH, WEIGHTS, MIN_THROW_SPEED, MAX_THROW_SPEED } from './config.js';
import { predictPath, scoreEnd, isStoneInHouse, distanceToTee, stoneSpeed } from './physics.js';

const RELEASE = { x: SHEET.releaseX, y: 0 };
const weight = (name) => WEIGHTS.find((w) => w.name === name).speed;

const CALLOUTS = {
  draw: ['Draw weight — right to the button!', 'Nice and easy, draw it in!', 'Soft weight, curl it home!'],
  guard: ['Guard up front, nice and high!', 'Cover it up — guard out front!', 'High guard, keep it tight!'],
  takeout: ['Hit and stay — clean it out!', 'Take it out, roll to the middle!', 'Firm hit, right on the nose!'],
  freeze: ['Freeze right onto it!', 'Dead weight, snuggle up close!', 'Freeze it — no room to move!'],
  peel: ['Peel it — clear the house!', 'Big weight, peel everything!', 'Run it back and out!'],
};

function gauss() {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

const clampSpeed = (v) => Math.min(MAX_THROW_SPEED, Math.max(MIN_THROW_SPEED, v));

// Speed that stops near a point `dist` metres away, before calibration.
function drawSpeedFor(dist) {
  return Math.sqrt(2 * STONE.friction * dist) + 0.12;
}

// Closest approach of a predicted path to a point, with signed lateral miss
// (positive = path passes left of the point, i.e. toward +y).
function closestApproach(path, tx, ty) {
  let best = null;
  for (const p of path) {
    const d = Math.hypot(p.x - tx, p.y - ty);
    if (!best || d < best.d) best = { d, x: p.x, y: p.y };
  }
  return { ...best, lateral: best.y - ty };
}

// Calibrate a throw at a target point by iterative simulation.
// mode 'land': stop on the target (draw/guard/freeze).
// mode 'hit': pass through the target centre at the given fixed speed.
function calibrate(tx, ty, turn, stones, mode, fixedSpeed) {
  const dist = Math.hypot(tx - RELEASE.x, ty - RELEASE.y);
  let angle = Math.atan2(ty - RELEASE.y, tx - RELEASE.x);
  let speed = fixedSpeed ?? drawSpeedFor(dist);
  let path = null;
  for (let i = 0; i < 8; i++) {
    path = predictPath(RELEASE.x, RELEASE.y, angle, speed, turn,
      mode === 'hit' ? stones : []);
    if (mode === 'hit') {
      const miss = closestApproach(path, tx, ty);
      if (Math.abs(miss.lateral) < 0.01) break;
      angle -= miss.lateral / dist; // steer the path onto the centre
    } else {
      const land = path[path.length - 1];
      const errX = tx - land.x, errY = ty - land.y;
      if (Math.hypot(errX, errY) < 0.02) break;
      // Along-track error -> speed (dDist/dv = v/friction), across -> angle.
      const along = errX * Math.cos(angle) + errY * Math.sin(angle);
      const across = -errX * Math.sin(angle) + errY * Math.cos(angle);
      speed = clampSpeed(speed + along * STONE.friction / speed);
      angle += across / dist;
    }
  }
  const land = path[path.length - 1];
  const error = mode === 'hit'
    ? closestApproach(path, tx, ty).d
    : Math.hypot(tx - land.x, ty - land.y);
  // Prefer the turn whose line stays clear of stones that are not the target.
  let clearance = 0;
  for (const s of stones) {
    if (Math.hypot(s.x - tx, s.y - ty) < 0.01) continue;
    const near = closestApproach(path, s.x, s.y).d;
    if (near < STONE.radius * 2) clearance += STONE.radius * 2 - near;
  }
  return { angle, speed, turn, error: error + clearance * 2 };
}

// Try both turns, keep the cleaner calibrated throw, then add human error.
function throwAt(tx, ty, stones, mode, fixedSpeed) {
  const a = calibrate(tx, ty, 1, stones, mode, fixedSpeed);
  const b = calibrate(tx, ty, -1, stones, mode, fixedSpeed);
  const best = a.error <= b.error ? a : b;
  return {
    angle: best.angle + gauss() * 0.0045,
    speed: clampSpeed(best.speed * (1 + gauss() * 0.012)),
    turn: best.turn,
  };
}

function shot(kind, tx, ty, stones, mode = 'land', fixedSpeed = null) {
  const t = throwAt(tx, ty, stones, mode, fixedSpeed);
  const lines = CALLOUTS[kind];
  return { ...t, kind, callout: lines[Math.floor(Math.random() * lines.length)] };
}

// A draw target near the tee that is not already occupied.
function openDrawTarget(stones, preferY = 0) {
  const spots = [
    [SHEET.teeX, 0], [SHEET.teeX - 0.55, 0.55], [SHEET.teeX - 0.55, -0.55],
    [SHEET.teeX + 0.45, 0.6], [SHEET.teeX + 0.45, -0.6],
    [SHEET.teeX - 1.0, 0], [SHEET.teeX, 1.05], [SHEET.teeX, -1.05],
  ].sort((p, q) => Math.abs(p[1] - preferY) - Math.abs(q[1] - preferY));
  for (const [x, y] of spots) {
    if (stones.every((s) => Math.hypot(s.x - x, s.y - y) > 0.68)) return { x, y };
  }
  return { x: SHEET.teeX, y: preferY };
}

// Is there already a guard of `team` covering the line to (tx, ty)?
function hasGuard(stones, team, ty) {
  return stones.some((s) => s.team === team &&
    s.x > SHEET.hogLineX && s.x < SHEET.teeX - SHEET.houseRadius &&
    Math.abs(s.y - ty) < 0.75);
}

// Is the straight corridor from release to (tx, ty) free of other stones?
// (The path curls, but a stone sitting on the line will be hit either way.)
function corridorClear(stones, tx, ty, ignoreId = null) {
  const dx = tx - RELEASE.x, dy = ty - RELEASE.y;
  const len = Math.hypot(dx, dy);
  return stones.every((s) => {
    if (s.id === ignoreId) return true;
    const t = ((s.x - RELEASE.x) * dx + (s.y - RELEASE.y) * dy) / len;
    if (t < 0 || t > len) return true;
    const lateral = Math.abs((s.x - RELEASE.x) * dy - (s.y - RELEASE.y) * dx) / len;
    return lateral > STONE.radius * 2 + 0.05;
  });
}

// G: { stones, end, hammer, stonesThrown:[n,n], score:[r,g], turnTeam }
export function chooseAiShot(G) {
  const me = G.turnTeam ?? 1;
  const opp = 1 - me;
  const stones = (G.stones ?? []).filter((s) => s.inPlay && s.delivered);
  const thrown = G.stonesThrown ?? [0, 0];
  const score = G.score ?? [0, 0];
  const myLeft = MATCH.stonesPerEnd - thrown[me]; // including this throw
  const oppLeft = MATCH.stonesPerEnd - thrown[opp];
  const lastStone = myLeft <= 1;
  const haveHammer = G.hammer === me;
  const behind = score[opp] - score[me];

  const house = stones.filter(isStoneInHouse)
    .sort((a, b) => distanceToTee(a) - distanceToTee(b));
  const { scorer, points } = scoreEnd(stones);
  const bestMine = house.find((s) => s.team === me);
  const bestOpp = house.find((s) => s.team === opp);

  if (scorer === opp && bestOpp) {
    // Opponent counting: remove their shot stone.
    const guarded = hasGuard(stones, opp, bestOpp.y);
    if (lastStone && haveHammer && points === 1 && guarded) {
      // Buried behind a guard with the hammer: draw around it to score.
      const t = openDrawTarget(stones, bestOpp.y >= 0 ? -0.6 : 0.6);
      return shot('draw', t.x, t.y, stones);
    }
    if (behind >= 3 || points >= 2 || bestOpp.x > SHEET.teeX + 0.9) {
      return shot('peel', bestOpp.x, bestOpp.y, stones, 'hit', weight('Peel'));
    }
    return shot('takeout', bestOpp.x, bestOpp.y, stones, 'hit', weight('Hit'));
  }

  if (scorer === me && bestMine) {
    // We are counting: protect it, then build.
    if (!lastStone && oppLeft > 0 && !hasGuard(stones, me, bestMine.y)) {
      const gx = Math.max(15.6, Math.min(16.9, bestMine.x - 3.6));
      return shot('guard', gx, bestMine.y, stones);
    }
    if (!lastStone && distanceToTee(bestMine) < 0.9 && myLeft > 2 &&
        corridorClear(stones, bestMine.x - 0.64, bestMine.y, bestMine.id)) {
      // Freeze onto our shot stone to make it unmovable.
      return shot('freeze', bestMine.x - 0.64, bestMine.y, stones);
    }
    const t = openDrawTarget(stones, bestMine.y >= 0 ? -0.55 : 0.55);
    return shot('draw', t.x, t.y, stones);
  }

  // Blank house so far.
  const earlyEnd = thrown[me] + thrown[opp] < 4;
  if (earlyEnd && haveHammer && !lastStone) {
    // With hammer, open with a centre guard and build the end around it.
    return shot('guard', 16.6, 0, stones);
  }
  const t = openDrawTarget(stones);
  return shot('draw', t.x, t.y, stones);
}

// Sweep call while the AI stone is sliding. Draws/guards get swept when the
// predicted stop falls short of the target; hits get swept to hold the line
// when the stone starts drifting sideways before the house.
export function aiShouldSweep(G, stone) {
  if (!stone || !stone.moving || stone.team !== (G.turnTeam ?? 1)) return false;
  const kind = G.lastAiKind ?? 'draw';
  const speed = stoneSpeed(stone);
  if (speed < STONE.stopSpeed) return false;
  if (kind === 'takeout' || kind === 'peel') {
    return stone.x < SHEET.teeX - 1 && Math.abs(stone.vy) > 0.14;
  }
  const targetX = kind === 'guard' ? 16.5 : SHEET.teeX - 0.2;
  if (stone.x >= targetX) return false;
  const path = predictPath(stone.x, stone.y,
    Math.atan2(stone.vy, stone.vx), speed, stone.spin, []);
  const stop = path[path.length - 1];
  return stop.x < targetX - 0.25;
}
