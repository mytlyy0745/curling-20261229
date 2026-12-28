// scenarios.js — staged-but-real positions for screenshots and the attract
// demo. Every stone here is placed through the same state the game plays
// with and drawn by the same renderer; ?shot=cover|aim|sweep|end picks one.
import { SHEET } from './config.js';
import { scoreEnd } from './physics.js';

let scenarioId = 9000;
function placedStone(team, x, y, spin = 1) {
  return {
    id: scenarioId++, team, x, y, vx: 0, vy: 0, spin,
    angle: spin * 0.7, moving: false, inPlay: true,
    delivered: true, touched: true,
  };
}

// A polished brush streak curving behind a travelling stone.
function brushStreak(fromX, fromY, toX, toY, bend) {
  const points = [];
  for (let i = 0; i <= 42; i++) {
    const t = i / 42;
    points.push({
      x: fromX + (toX - fromX) * t,
      y: fromY + (toY - fromY) * t + Math.sin(t * Math.PI) * bend,
      age: (1 - t) * 2.6,
    });
  }
  return points;
}

function houseBattle(G) {
  const tee = SHEET.teeX;
  G.stones = [
    placedStone(0, tee - 0.35, 0.42),          // red shot stone, near the button
    placedStone(1, tee + 0.55, -0.62),         // gold counting second
    placedStone(0, tee + 1.05, 0.85),          // red in the twelve-foot
    placedStone(1, tee - 1.35, -0.95),         // gold on the edge of the house
    placedStone(0, tee - 3.1, 0.30),           // red centre guard
    placedStone(1, tee - 4.4, -0.75),          // gold corner guard
    placedStone(1, tee + 0.15, 1.55),          // gold deep in the house
  ];
}

// Cover: fifth end, gold has hammer, a red draw is curling in behind the
// guard with both sweepers on it and the brush trail shining on the ice.
export function setupCoverScene(G) {
  G.end = 5; G.hammer = 1; G.turnTeam = 0;
  G.score = [4, 3];
  G.endScores = [[2, 0], [0, 1], [1, 0], [1, 2]];
  G.stonesThrown = [6, 5];
  houseBattle(G);
  const travelling = placedStone(0, 15.2, -0.85, 1);
  travelling.moving = true; travelling.vx = 3.1; travelling.vy = 0.35;
  G.stones.push(travelling);
  G.brushTrail = brushStreak(5.5, -1.9, 15.05, -0.92, 0.4);
  G.phase = 'slide';
  G.aim.power = 0.38;
  G.sweeping = true; G.sweepHeat = 0.85;
  G.message = 'Red draw curling behind the guard';
  G.subMessage = 'Sweepers on it — Gold holds the hammer';
  G.countingIds = scoreEnd(G.stones).counting;
  G.frozen = true;
}

// Aiming: the skip's view — dotted curl preview bending into the house,
// weight meter at Draw, take-out and guard both on the table.
export function setupAimScene(G) {
  G.end = 3; G.hammer = 0; G.turnTeam = 0;
  G.score = [2, 2];
  G.endScores = [[1, 0], [1, 2]];
  G.stonesThrown = [4, 5];
  const tee = SHEET.teeX;
  G.stones = [
    placedStone(1, tee - 0.55, 0.78),   // gold shot stone to beat
    placedStone(0, tee + 0.95, -0.85),  // red second
    placedStone(1, tee + 1.45, 0.55),
    placedStone(0, tee - 3.4, 1.25),    // corner guards, lane open
    placedStone(1, tee - 4.6, -1.30),
  ];
  G.phase = 'aim';
  G.aim = { angle: -0.05, turn: 1, power: 0.38, speed: 6.42 };
  G.message = 'Your stone — draw to the button';
  G.subMessage = 'Mouse aims · Q/E turn · hold SPACE for weight';
  G.countingIds = scoreEnd(G.stones).counting;
  G.frozen = true;
}

// Sweeping: a heavy take-out being held straight by two brooms.
export function setupSweepScene(G) {
  G.end = 7; G.hammer = 0; G.turnTeam = 1;
  G.score = [5, 4];
  G.endScores = [[2, 0], [0, 1], [1, 0], [1, 2], [0, 1], [1, 0]];
  G.stonesThrown = [7, 7];
  houseBattle(G);
  const travelling = placedStone(1, 12.6, 0.95, -1);
  travelling.moving = true; travelling.vx = 5.4; travelling.vy = -0.2;
  G.stones.push(travelling);
  G.brushTrail = brushStreak(5.2, 1.7, 12.45, 1.0, -0.3);
  G.phase = 'slide';
  G.aim.power = 0.67;
  G.sweeping = true; G.sweepHeat = 1;
  G.message = 'Gold take-out — sweepers on the line';
  G.subMessage = 'Sweeping straightens the curl and carries the stone';
  G.countingIds = scoreEnd(G.stones).counting;
  G.frozen = true;
}

// End break: the measuring sticks are out, counting stones ringed in gold,
// the per-end scoreboard telling the story of the match so far.
export function setupEndScene(G) {
  G.end = 6; G.hammer = 1; G.turnTeam = 1;
  G.score = [6, 4];
  G.endScores = [[2, 0], [0, 1], [1, 0], [1, 2], [0, 1], [2, 0]];
  G.stonesThrown = [8, 8];
  const tee = SHEET.teeX;
  G.stones = [
    placedStone(0, tee - 0.28, 0.30),
    placedStone(0, tee + 0.62, -0.48),
    placedStone(1, tee + 1.28, 0.72),
    placedStone(1, tee - 1.55, -0.80),
    placedStone(0, tee - 2.9, -0.25),
    placedStone(1, tee + 0.30, 1.62),
  ];
  G.phase = 'endBreak';
  G.lastEnd = scoreEnd(G.stones);
  G.countingIds = G.lastEnd.counting;
  G.message = 'Red takes two';
  G.subMessage = 'Hammer passes to Gold for the seventh end';
  G.frozen = true;
}

export const SHOT_SCENES = {
  cover: setupCoverScene,
  aim: setupAimScene,
  sweep: setupSweepScene,
  end: setupEndScene,
};
