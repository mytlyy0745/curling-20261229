// main.js — Hammer & House: input, timing and orchestration. The rules live
// in match.js, the ice in physics.js, the skip's brain in ai.js, the picture
// in render.js and every sound is synthesised in audio.js.
import {
  MATCH, MAX_THROW_SPEED, MIN_THROW_SPEED, SHEET, TEAMS, WEIGHTS, stageToWorld,
} from './config.js';
import {
  advanceAfterStone, createMatch, makeStone, matchWinner, nextEnd, startEnd,
} from './match.js';
import { predictPath, settleStones, stepStones, stoneSpeed } from './physics.js';
import { aiShouldSweep, chooseAiShot } from './ai.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { SHOT_SCENES } from './scenarios.js';

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);
const audio = createAudio();
const G = createMatch();

const params = new URLSearchParams(location.search);
const shotScene = SHOT_SCENES[params.get('shot')];
if (shotScene) {
  shotScene(G);
  refreshPreview();
} else if (params.get('demo') === '1') {
  G.demo = true;
  startEnd(G);
  G.message = 'Club night exhibition — Gold vs Red';
  G.subMessage = 'Press any key to take the broom yourself';
}

const keys = new Set();
let mouseDown = false;
let chargeDirection = 1;
let settleTimer = 0;

function powerToSpeed(power) {
  return MIN_THROW_SPEED + power * (MAX_THROW_SPEED - MIN_THROW_SPEED);
}
function nearestWeightName(speed) {
  let best = WEIGHTS[0];
  for (const weight of WEIGHTS) {
    if (Math.abs(weight.speed - speed) < Math.abs(best.speed - speed)) best = weight;
  }
  return best.name;
}
function isPlayerTurn() {
  return !G.demo && G.turnTeam === MATCH.playerTeam;
}

function refreshPreview() {
  if (G.phase !== 'aim' && G.phase !== 'charge' && G.phase !== 'aiThink') {
    G.preview = null;
    return;
  }
  const speed = G.phase === 'aim' && G.aim.power === 0
    ? WEIGHTS[1].speed : powerToSpeed(G.aim.power);
  G.aim.speed = speed;
  G.preview = predictPath(
    SHEET.releaseX, 0, G.aim.angle, speed, G.aim.turn, G.stones,
  );
}

function throwStone(team, angle, speed, turn) {
  const stone = makeStone(team, turn);
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.moving = true;
  stone.delivered = true;
  G.stones.push(stone);
  G.stonesThrown[team] += 1;
  G.phase = 'slide';
  G.aim.power = (speed - MIN_THROW_SPEED) / (MAX_THROW_SPEED - MIN_THROW_SPEED);
  G.preview = null;
  G.sweeping = false;
  G.sweepHeat = 0;
  settleTimer = 0;
  audio.throwStone();
  const weight = nearestWeightName(speed);
  G.message = `${TEAMS[team].name} away — ${weight.toLowerCase()} weight`;
  G.subMessage = team === MATCH.playerTeam && !G.demo
    ? 'Hold SPACE or mouse to sweep: straighter and farther'
    : 'Watch the line…';
}

function beginPlayerCharge() {
  if (G.phase !== 'aim' || !isPlayerTurn()) return;
  G.phase = 'charge';
  G.aim.power = 0;
  chargeDirection = 1;
  audio.resume();
}

function releasePlayerThrow() {
  if (G.phase !== 'charge') return;
  throwStone(MATCH.playerTeam, G.aim.angle, powerToSpeed(G.aim.power), G.aim.turn);
  // Keep the weight meter filled during the slide so the shot can be read.
}

function planAiShot() {
  const shot = chooseAiShot(G);
  G.pendingAiShot = shot;
  G.lastAiKind = shot.kind;
  G.aim.angle = shot.angle;
  G.aim.turn = shot.turn;
  G.aim.power = (shot.speed - MIN_THROW_SPEED) / (MAX_THROW_SPEED - MIN_THROW_SPEED);
  G.message = shot.callout;
  G.subMessage = G.demo ? 'Exhibition stone' : 'Gold skip has called the shot';
  refreshPreview();
}

function finishStone() {
  const removed = settleStones(G.stones);
  G.stones = G.stones.filter((stone) => stone.inPlay);
  audio.stopSlide();
  G.sweeping = false;
  if (removed.length > 0) {
    const hogged = removed.some((s) => s.x + 0.3 < SHEET.hogLineX && !s.touched);
    G.subMessage = hogged
      ? 'Hogged — never crossed the hog line, stone comes off'
      : 'Stone through the house and out the back';
  }
  const endResult = advanceAfterStone(G);
  if (endResult) announceEnd(endResult);
  else if (G.phase === 'aim') {
    G.aim.power = 0;
    G.message = G.hammer === MATCH.playerTeam && G.stonesThrown[0] === MATCH.stonesPerEnd - 1
      ? 'Last stone — the hammer is yours'
      : 'Your stone, skip';
    G.subMessage = 'Mouse aims · Q/E turn · hold SPACE, release to throw';
    refreshPreview();
  }
}

function announceEnd(result) {
  if (result.scorer < 0) {
    G.message = 'Blank end';
    G.subMessage = `${TEAMS[G.hammer].name} keeps the hammer`;
    audio.uiClick();
  } else {
    const team = TEAMS[result.scorer];
    G.message = `${team.name} takes ${result.points}`;
    G.subMessage = G.phase === 'matchOver'
      ? 'That is the match'
      : `Hammer to ${TEAMS[G.hammer].name} for end ${G.end + 1}`;
    audio.scoreChime(result.points);
    audio.crowdCheer(result.points >= 3);
  }
  if (G.phase === 'matchOver') {
    const winner = matchWinner(G);
    G.message = winner < 0
      ? `Honours even, ${G.score[0]}–${G.score[1]}`
      : `${TEAMS[winner].name} wins ${G.score[winner]}–${G.score[1 - winner]}`;
    G.subMessage = 'Press R for a rematch at Aurora Ice Club';
    if (winner === MATCH.playerTeam) audio.crowdCheer(true);
  } else {
    G.subMessage += ' · SPACE for the next end';
  }
}

function updateSlide(dt) {
  const moving = G.stones.filter((stone) => stone.moving);
  const delivered = moving.reduce(
    (fastest, stone) => (!fastest || stoneSpeed(stone) > stoneSpeed(fastest) ? stone : fastest),
    null,
  );
  if (delivered) {
    const playerSweeps = isPlayerTurn() || G.turnTeam === MATCH.playerTeam
      ? (keys.has(' ') || mouseDown) && G.turnTeam === MATCH.playerTeam && !G.demo
      : false;
    const aiSweeps = (G.demo || G.turnTeam !== MATCH.playerTeam)
      ? aiShouldSweep(G, delivered) : false;
    G.sweeping = Boolean(playerSweeps || aiSweeps);
    G.sweepHeat = Math.min(1, Math.max(0, G.sweepHeat + (G.sweeping ? dt * 2.2 : -dt * 1.4)));
    if (G.sweeping) {
      G.brushTrail.push({ x: delivered.x + 0.45, y: delivered.y, age: 0 });
      if (G.brushTrail.length > 900) G.brushTrail.splice(0, G.brushTrail.length - 900);
    }
    audio.setSlide(Math.min(1, stoneSpeed(delivered) / MAX_THROW_SPEED), G.sweeping);
  }
  const events = stepStones(G.stones, dt, {
    sweeping: G.sweeping, sweepTeam: G.turnTeam,
  });
  for (const event of events) {
    if (event.type === 'clack') audio.clack(event.strength);
  }
  for (const point of G.brushTrail) point.age += dt;
  G.brushTrail = G.brushTrail.filter((point) => point.age < 14);
  if (!G.stones.some((stone) => stone.moving)) {
    settleTimer += dt;
    if (settleTimer > 0.55) finishStone();
  }
}

function update(dt) {
  G.time += dt;
  if (G.frozen) return;
  if (G.phase === 'charge') {
    const before = nearestWeightName(powerToSpeed(G.aim.power));
    G.aim.power += chargeDirection * dt / 1.7;
    if (G.aim.power >= 1) { G.aim.power = 1; chargeDirection = -1; }
    if (G.aim.power <= 0) { G.aim.power = 0; chargeDirection = 1; }
    const after = nearestWeightName(powerToSpeed(G.aim.power));
    if (after !== before) audio.turnTick();
    G.message = `${after} weight…`;
    G.subMessage = 'Release to throw — sweeping can add metres';
    refreshPreview();
  } else if (G.phase === 'aim' && isPlayerTurn()) {
    if (keys.has('a') || keys.has('arrowleft')) G.aim.angle += dt * 0.035;
    if (keys.has('d') || keys.has('arrowright')) G.aim.angle -= dt * 0.035;
    G.aim.angle = Math.max(-0.13, Math.min(0.13, G.aim.angle));
    refreshPreview();
  } else if (G.phase === 'aiThink') {
    if (!G.pendingAiShot) planAiShot();
    G.aiTimer += dt;
    if (G.aiTimer > 1.25) {
      const shot = G.pendingAiShot;
      G.pendingAiShot = null;
      throwStone(G.turnTeam, shot.angle, shot.speed, shot.turn);
    }
  } else if (G.phase === 'slide') {
    updateSlide(dt * (G.fastForward ? 2.4 : 1));
  }
}

function startMatch() {
  const fresh = createMatch();
  Object.assign(G, fresh);
  startEnd(G);
  G.message = 'End 1 — Gold throws first, you hold the hammer';
  G.subMessage = 'Draw, guard, take out: closest stone scores';
  audio.resume();
  audio.uiClick();
}

function primaryPress() {
  audio.resume();
  if (G.frozen) return;
  if (G.demo) { G.demo = false; G.phase = 'title'; return; }
  if (G.phase === 'title') startMatch();
  else if (G.phase === 'endBreak') {
    nextEnd(G);
    G.message = `End ${G.end} — ${TEAMS[G.hammer].name} has the hammer`;
    G.subMessage = G.phase === 'aim' ? 'Your stone, skip' : 'Gold to throw first';
    refreshPreview();
  } else if (G.phase === 'matchOver') startMatch();
  else beginPlayerCharge();
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * canvas.width / rect.width,
    y: (event.clientY - rect.top) * canvas.height / rect.height,
  };
}

canvas.addEventListener('pointermove', (event) => {
  if (G.phase !== 'aim' && G.phase !== 'charge') return;
  if (!isPlayerTurn()) return;
  const point = canvasPoint(event);
  const world = stageToWorld(point.x, point.y);
  const angle = Math.atan2(world.y - 0, Math.max(2, world.x - SHEET.releaseX));
  G.aim.angle = Math.max(-0.13, Math.min(0.13, angle));
  refreshPreview();
});
canvas.addEventListener('pointerdown', (event) => {
  mouseDown = true;
  canvas.setPointerCapture(event.pointerId);
  primaryPress();
});
canvas.addEventListener('pointerup', () => {
  mouseDown = false;
  releasePlayerThrow();
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if ([' ', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
  if (event.repeat) return;
  keys.add(key);
  audio.resume();
  if (G.demo && !shotScene) { G.demo = false; G.phase = 'title'; return; }
  if (key === 'm') audio.setMuted(!audio.muted);
  else if (key === 'r' && !G.frozen) startMatch();
  else if (key === 'f') G.fastForward = !G.fastForward;
  else if ((key === 'q' || key === 'e') && (G.phase === 'aim' || G.phase === 'charge')) {
    G.aim.turn = key === 'q' ? 1 : -1;
    audio.turnTick();
    refreshPreview();
  } else if (key === ' ' || key === 'enter') primaryPress();
});
window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  keys.delete(key);
  if (key === ' ') releasePlayerThrow();
});

let lastTimestamp = performance.now();
function frame(timestamp) {
  const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  update(dt);
  renderer.draw(G, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
