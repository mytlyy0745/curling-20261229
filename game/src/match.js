// match.js — the match state machine: ends, hammer, turn order and scoring.
// Pure state transitions only; main.js owns input, timing and sound.
import { MATCH, SHEET } from './config.js';
import { scoreEnd } from './physics.js';

let nextStoneId = 1;

export function createMatch() {
  return {
    phase: 'title',            // title | aim | charge | slide | aiThink | endBreak | matchOver
    end: 1,
    totalEnds: MATCH.ends,
    hammer: MATCH.playerTeam,  // you open the match with last stone
    turnTeam: 1 - MATCH.playerTeam,
    stonesThrown: [0, 0],
    stones: [],
    score: [0, 0],
    endScores: [],
    aim: { angle: 0, turn: 1, power: 0, speed: 0 },
    preview: null,
    sweeping: false,
    sweepHeat: 0,
    message: 'Welcome to Aurora Ice Club',
    subMessage: 'Eight ends. Eight stones a side. Last stone wins arguments.',
    brushTrail: [],
    countingIds: [],
    lastEnd: null,
    lastAiKind: 'draw',
    time: 0,
    demo: false,
    frozen: false,
    aiTimer: 0,
    pendingAiShot: null,
    fastForward: false,
  };
}

export function makeStone(team, spin) {
  return {
    id: nextStoneId++, team,
    x: SHEET.releaseX, y: 0, vx: 0, vy: 0,
    spin, angle: 0, moving: false, inPlay: true,
    delivered: false, touched: false,
  };
}

export function startEnd(G) {
  G.stones = [];
  G.stonesThrown = [0, 0];
  G.brushTrail = [];
  G.countingIds = [];
  G.turnTeam = 1 - G.hammer;   // hammer team always throws last
  G.phase = G.turnTeam === MATCH.playerTeam ? 'aim' : 'aiThink';
  G.aiTimer = 0;
  G.pendingAiShot = null;
}

export function stonesLeftInEnd(G, team) {
  return MATCH.stonesPerEnd - G.stonesThrown[team];
}

export function endIsFinished(G) {
  return G.stonesThrown[0] >= MATCH.stonesPerEnd
      && G.stonesThrown[1] >= MATCH.stonesPerEnd;
}

// After a stone settles: hand the turn over, or close the end.
export function advanceAfterStone(G) {
  if (endIsFinished(G)) return closeEnd(G);
  G.turnTeam = 1 - G.turnTeam;
  // A team that has thrown all eight sits out (cannot happen with equal
  // stones, but keeps the machine honest if the format changes).
  if (stonesLeftInEnd(G, G.turnTeam) === 0) G.turnTeam = 1 - G.turnTeam;
  G.phase = G.turnTeam === MATCH.playerTeam && !G.demo ? 'aim' : 'aiThink';
  G.aiTimer = 0;
  G.pendingAiShot = null;
  return null;
}

// Score the house, move the hammer, and report what happened.
export function closeEnd(G) {
  const result = scoreEnd(G.stones);
  const row = [0, 0];
  if (result.scorer >= 0) {
    row[result.scorer] = result.points;
    G.score[result.scorer] += result.points;
    G.hammer = 1 - result.scorer;  // scored upon? you get last stone next
  }
  // Blank end: hammer stays where it is, exactly as the rulebook says.
  G.endScores.push(row);
  G.countingIds = result.counting;
  G.lastEnd = result;
  // Tied after the last end? Curling plays an extra end, hammer unchanged
  // in spirit: whoever was scored upon keeps last stone.
  if (G.end >= G.totalEnds && G.score[0] === G.score[1]) G.totalEnds += 1;
  G.phase = G.end >= G.totalEnds ? 'matchOver' : 'endBreak';
  return result;
}

export function nextEnd(G) {
  G.end += 1;
  G.lastEnd = null;
  startEnd(G);
}

export function matchWinner(G) {
  if (G.score[0] === G.score[1]) return -1;
  return G.score[0] > G.score[1] ? 0 : 1;
}
