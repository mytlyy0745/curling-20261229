// config.js — every shared number for Hammer & House curling: sheet geometry,
// stone physics, teams, match length and the canvas layout. One place to tune.
export const SHEET = {
  minX: -2.4,          // world metres, hack end (left)
  maxX: 25.6,          // back boards (right)
  halfWidth: 2.375,    // sheet is 4.75 m wide, like a real curling sheet
  hackX: 0.2,          // delivery hack
  releaseX: 1.1,       // where the stone leaves the hand
  hogLineX: 13.4,      // far hog line: a stone must fully cross it to stay
  teeX: 20.6,          // centre of the house (the button / tee)
  backLineX: 22.43,    // stones fully past this are removed
  houseRadius: 1.83,   // 12-foot ring
  ringRadii: [1.83, 1.22, 0.61, 0.16],
};

export const STONE = {
  radius: 0.30,        // exaggerated from 0.145 m so stones read from above
  friction: 1.05,      // m/s^2 of ice friction at full pebble
  curlAccel: 0.30,     // lateral m/s^2 from rotation, grows as speed drops
  restitution: 0.92,   // stone-on-stone bounce
  stopSpeed: 0.045,    // below this a stone is at rest
  sweepFrictionCut: 0.17, // sweeping removes this share of friction
  sweepCurlCut: 0.58,     // and this share of curl: sweeping straightens
};

export const TEAMS = [
  { id: 0, key: 'red', name: 'RED', club: 'Aurora Reds', color: '#d7263d', dark: '#8f1626', light: '#ff7a8a' },
  { id: 1, key: 'gold', name: 'GOLD', club: 'Aurora Golds', color: '#f2a007', dark: '#9a6400', light: '#ffd166' },
];

export const MATCH = {
  ends: 8,
  stonesPerEnd: 8,     // per team, alternating, hammer team throws last
  playerTeam: 0,       // you skip the Reds; the Golds are the AI
};

// Canvas is a fixed 1280x720 stage, scaled by CSS to fit the window.
export const STAGE = { width: 1280, height: 720 };

// World -> stage mapping for the sheet. Isotropic: one scale for both axes.
export const VIEW = (() => {
  const scale = 43.5;                       // px per metre
  const originX = 92;                       // stage x of world x = 0
  const centreY = 356;                      // stage y of world y = 0
  return { scale, originX, centreY };
})();

export function worldToStage(x, y) {
  return { x: VIEW.originX + x * VIEW.scale, y: VIEW.centreY - y * VIEW.scale };
}
export function stageToWorld(px, py) {
  return { x: (px - VIEW.originX) / VIEW.scale, y: (VIEW.centreY - py) / VIEW.scale };
}

// Delivery weights, named the way skips call them. Speed is m/s at release.
export const WEIGHTS = [
  { name: 'Guard', speed: 5.75 },
  { name: 'Draw', speed: 6.42 },
  { name: 'Hack', speed: 7.00 },
  { name: 'Hit', speed: 7.80 },
  { name: 'Peel', speed: 8.70 },
];
export const MIN_THROW_SPEED = 4.6;
export const MAX_THROW_SPEED = 9.4;
