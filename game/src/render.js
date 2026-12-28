// render.js — the picture: Aurora Ice Club from above. A cached static layer
// (arena, crowd, boards, pebbled ice, painted house) under dynamic stones,
// sweepers, brush trails, aim preview, scoreboard and control deck.
import {
  MATCH, MAX_THROW_SPEED, MIN_THROW_SPEED, SHEET, STAGE, STONE, TEAMS, VIEW, WEIGHTS,
  worldToStage,
} from './config.js';

const INK = '#eaf6ff';
const DIM = '#9fc3dd';
const PANEL = 'rgba(8, 30, 54, 0.92)';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function label(ctx, text, x, y, size, color, align = 'left', weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Segoe UI", "Helvetica Neue", Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

// ---------------------------------------------------------------- static ice
function paintArena(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, STAGE.height);
  sky.addColorStop(0, '#0a2242');
  sky.addColorStop(0.45, '#0d2f57');
  sky.addColorStop(1, '#061830');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  // Aurora ribbons over the club roofline.
  const rand = mulberry32(77);
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = 0; x <= STAGE.width; x += 32) {
      const y = 96 + band * 16 + Math.sin(x / 210 + band * 1.7) * 13;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = ['rgba(64,255,190,0.20)', 'rgba(120,140,255,0.16)', 'rgba(255,120,220,0.10)'][band];
    ctx.lineWidth = 9 - band * 2;
    ctx.stroke();
  }
  // Crowd: four rows of club members behind the top boards.
  const coats = ['#8a4a52', '#a67c3a', '#46698c', '#b9c4cc', '#5f5580', '#3f7a66', '#96506e', '#5a6b7a'];
  for (let row = 0; row < 4; row++) {
    for (let x = 16; x < STAGE.width - 10; x += 15) {
      const jx = x + (rand() - 0.5) * 6;
      const jy = 103 + row * 12 + (rand() - 0.5) * 3;
      ctx.fillStyle = coats[Math.floor(rand() * coats.length)];
      ctx.beginPath(); ctx.arc(jx, jy + 3, 4.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = ['#f2c79b', '#c98d5e', '#8a5a3b', '#f7d7b5'][Math.floor(rand() * 4)];
      ctx.beginPath(); ctx.arc(jx, jy - 1.5, 2.8, 0, Math.PI * 2); ctx.fill();
    }
  }
  label(ctx, 'AURORA ICE CLUB · EST. 1962 · CLUB NIGHT', 640, 94, 13, 'rgba(190,230,255,0.75)', 'center', 600);
}

function paintBoards(ctx) {
  const ads = ['AURORA ICE CLUB', 'NORTH PEBBLE', 'HAMMER & HOUSE', 'FROSTLINE', 'CLUB NIGHT FRIDAYS', 'SWEEP HARD'];
  for (const top of [152, 518]) {
    for (let i = 0; i < 6; i++) {
      const x = 24 + i * 206;
      ctx.fillStyle = i % 2 ? '#f4f8fc' : '#0e3a68';
      roundedRect(ctx, x, top, 198, 42, 6); ctx.fill();
      ctx.strokeStyle = 'rgba(20,60,100,0.35)'; ctx.lineWidth = 1; ctx.stroke();
      label(ctx, ads[(i + (top > 300 ? 3 : 0)) % ads.length], x + 99, top + 22,
        ads[(i + (top > 300 ? 3 : 0)) % ads.length].length > 16 ? 15 : ads[(i + (top > 300 ? 3 : 0)) % ads.length].length > 13 ? 17 : 20, i % 2 ? '#0e3a68' : '#ffffff', 'center', 800);
    }
  }
  // Aprons: dark walkway ice either side of the sheet.
  for (const [y, h] of [[196, 47], [469, 49]]) {
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, '#274b6e'); g.addColorStop(1, '#18344f');
    ctx.fillStyle = g;
    ctx.fillRect(24, y, 1232, h);
  }
  // Spare-stone rack on the top apron, team bench on the bottom one.
  label(ctx, 'SPARE STONES', 52, 219, 12, DIM, 'left', 800);
  for (let i = 0; i < 8; i++) {
    const x = 168 + i * 34;
    ctx.beginPath(); ctx.arc(x, 219, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#aeb9c2'; ctx.fill();
    ctx.strokeStyle = 'rgba(20,40,60,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = i % 2 ? TEAMS[1].color : TEAMS[0].color;
    roundedRect(ctx, x - 8, 216, 16, 6, 3); ctx.fill();
  }
  label(ctx, 'TIMING', 1090, 219, 12, DIM, 'left', 800);
  ctx.fillStyle = '#0a2038'; roundedRect(ctx, 1152, 204, 84, 30, 5); ctx.fill();
  label(ctx, '04:12', 1194, 220, 19, '#7df9ff', 'center', 800);
  ctx.fillStyle = '#122c49'; roundedRect(ctx, 300, 494, 300, 14, 6); ctx.fill();
  for (let i = 0; i < 6; i++) {
    const x = 330 + i * 48;
    ctx.beginPath(); ctx.arc(x, 489, 8, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 ? TEAMS[1].dark : TEAMS[0].dark; ctx.fill();
    ctx.beginPath(); ctx.arc(x, 481, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#e8bd93'; ctx.fill();
  }
  label(ctx, 'TEAM BENCH', 640, 494, 12, DIM, 'left', 800);
}

function paintSheet(ctx) {
  const left = 24, right = 1256;
  const topEdge = worldToStage(0, SHEET.halfWidth).y;
  const bottomEdge = worldToStage(0, -SHEET.halfWidth).y;
  // Sheet surround and ice body.
  ctx.fillStyle = '#dfeefb';
  roundedRect(ctx, left - 4, topEdge - 5, right - left + 8, bottomEdge - topEdge + 10, 10);
  ctx.fill();
  const ice = ctx.createLinearGradient(0, topEdge, 0, bottomEdge);
  ice.addColorStop(0, '#eaf6ff');
  ice.addColorStop(0.5, '#f7fcff');
  ice.addColorStop(1, '#dceffb');
  ctx.fillStyle = ice;
  ctx.fillRect(left, topEdge, right - left, bottomEdge - topEdge);
  // Pebbled texture: thousands of frozen droplets catching the light.
  const rand = mulberry32(20261229);
  for (let i = 0; i < 5200; i++) {
    const x = left + rand() * (right - left);
    const y = topEdge + rand() * (bottomEdge - topEdge);
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.55)' : 'rgba(140,190,230,0.28)';
    ctx.fillRect(x, y, 1.6, 1.6);
  }
  // Old slide tracks and skate scratches.
  ctx.lineWidth = 1;
  for (let i = 0; i < 46; i++) {
    const y = topEdge + 12 + rand() * (bottomEdge - topEdge - 24);
    const x = left + rand() * 700;
    ctx.strokeStyle = `rgba(120,175,220,${0.10 + rand() * 0.16})`;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 130, y + (rand() - 0.5) * 26, x + 260 + rand() * 220, y + (rand() - 0.5) * 14);
    ctx.stroke();
  }
  // Floodlight sheen sweeping diagonally across the sheet.
  const sheen = ctx.createLinearGradient(120, topEdge, 900, bottomEdge);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.42, 'rgba(255,255,255,0.20)');
  sheen.addColorStop(0.58, 'rgba(255,255,255,0.05)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(left, topEdge, right - left, bottomEdge - topEdge);
  // Painted club name under the ice.
  ctx.save();
  ctx.globalAlpha = 0.13;
  label(ctx, 'A U R O R A', 392, bottomEdge - 26, 34, '#1d6fd1', 'center', 900);
  ctx.restore();
  paintHouseAndLines(ctx, topEdge, bottomEdge);
}

function paintHouseAndLines(ctx, topEdge, bottomEdge) {
  const tee = worldToStage(SHEET.teeX, 0);
  const scale = VIEW.scale;
  // Centre line and side lines.
  ctx.strokeStyle = 'rgba(29,111,209,0.45)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath(); ctx.moveTo(24, tee.y); ctx.lineTo(1256, tee.y); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#1d6fd1'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(24, topEdge + 2); ctx.lineTo(1256, topEdge + 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(24, bottomEdge - 2); ctx.lineTo(1256, bottomEdge - 2); ctx.stroke();
  // Hog line (red), back line and tee line.
  const hogX = worldToStage(SHEET.hogLineX, 0).x;
  ctx.fillStyle = 'rgba(215,38,61,0.85)';
  ctx.fillRect(hogX - 3, topEdge, 6, bottomEdge - topEdge);
  label(ctx, 'HOG LINE', hogX, topEdge - 14, 13, '#ff8fa0', 'center', 800);
  const backX = worldToStage(SHEET.backLineX, 0).x;
  ctx.fillStyle = 'rgba(20,60,110,0.75)';
  ctx.fillRect(backX - 2, topEdge, 4, bottomEdge - topEdge);
  label(ctx, 'BACK LINE', backX, bottomEdge + 16, 13, DIM, 'center', 800);
  ctx.fillRect(tee.x - 2, topEdge, 4, bottomEdge - topEdge);
  // The house: blue twelve-foot, white, red four-foot, button.
  const rings = [
    [SHEET.ringRadii[0], '#1d6fd1'],
    [SHEET.ringRadii[1], '#f7fcff'],
    [SHEET.ringRadii[2], '#d7263d'],
    [SHEET.ringRadii[3], '#ffffff'],
  ];
  for (const [radius, color] of rings) {
    ctx.beginPath();
    ctx.arc(tee.x, tee.y, radius * scale, 0, Math.PI * 2);
    ctx.fillStyle = color; ctx.fill();
    ctx.strokeStyle = 'rgba(10,40,80,0.25)'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  // Tee cross.
  ctx.strokeStyle = '#0e3a68'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(tee.x - 13, tee.y); ctx.lineTo(tee.x + 13, tee.y);
  ctx.moveTo(tee.x, tee.y - 13); ctx.lineTo(tee.x, tee.y + 13);
  ctx.stroke();
  label(ctx, 'THE HOUSE', tee.x, topEdge - 14, 14, '#bfe2ff', 'center', 800);
  // Hack: two rubber footholds at the delivery end.
  const hack = worldToStage(SHEET.hackX, 0);
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#233140';
    roundedRect(ctx, hack.x - 16, tee.y + side * 20 - 8, 34, 16, 5); ctx.fill();
    ctx.fillStyle = '#3d5468';
    roundedRect(ctx, hack.x - 12, tee.y + side * 20 - 5, 26, 10, 4); ctx.fill();
  }
  label(ctx, 'HACK', hack.x, bottomEdge + 16, 13, DIM, 'center', 800);
}

function paintPanels(ctx) {
  ctx.fillStyle = PANEL;
  ctx.fillRect(0, 0, STAGE.width, 88);
  ctx.fillRect(0, 562, STAGE.width, 158);
  ctx.fillStyle = 'rgba(94,200,255,0.5)';
  ctx.fillRect(0, 87, STAGE.width, 2);
  ctx.fillRect(0, 562, STAGE.width, 2);
}

function buildStaticLayer() {
  const layer = document.createElement('canvas');
  layer.width = STAGE.width;
  layer.height = STAGE.height;
  const ctx = layer.getContext('2d');
  paintArena(ctx);
  paintBoards(ctx);
  paintSheet(ctx);
  paintPanels(ctx);
  return layer;
}

// ------------------------------------------------------------------- stones
function drawStone(ctx, stone, time, counting) {
  const p = worldToStage(stone.x, stone.y);
  const r = STONE.radius * VIEW.scale * 1.16;
  if (counting) {
    const pulse = 3 + Math.sin(time * 5) * 1.6;
    ctx.beginPath(); ctx.arc(p.x, p.y, r + 6 + pulse, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,196,0,0.95)'; ctx.lineWidth = 4; ctx.stroke();
  }
  // Soft shadow on the ice.
  ctx.beginPath(); ctx.ellipse(p.x + 4, p.y + 6, r * 1.02, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15,45,80,0.30)'; ctx.fill();
  // Granite body.
  const body = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, r * 0.15, p.x, p.y, r);
  body.addColorStop(0, '#f2f5f8');
  body.addColorStop(0.55, '#c3ccd4');
  body.addColorStop(0.85, '#8b97a3');
  body.addColorStop(1, '#66727e');
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = 'rgba(30,45,60,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
  // Running band and granite speckle (stable per stone).
  ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.78, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  const rand = mulberry32(stone.id * 7919);
  ctx.fillStyle = 'rgba(70,85,100,0.5)';
  for (let i = 0; i < 14; i++) {
    const a = rand() * Math.PI * 2, d = rand() * r * 0.72;
    ctx.fillRect(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 1.7, 1.7);
  }
  // Team handle, turning with the stone's rotation.
  const team = TEAMS[stone.team];
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(-stone.angle);
  ctx.fillStyle = team.dark;
  roundedRect(ctx, -r * 0.62, -r * 0.24, r * 1.24, r * 0.48, r * 0.24); ctx.fill();
  const grip = ctx.createLinearGradient(0, -r * 0.3, 0, r * 0.3);
  grip.addColorStop(0, team.light); grip.addColorStop(0.5, team.color); grip.addColorStop(1, team.dark);
  ctx.fillStyle = grip;
  roundedRect(ctx, -r * 0.57, -r * 0.20, r * 1.14, r * 0.40, r * 0.20); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  roundedRect(ctx, -r * 0.48, -r * 0.14, r * 0.78, r * 0.11, r * 0.06); ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.16, 0, Math.PI * 2);
  ctx.fillStyle = '#e8edf2'; ctx.fill();
  ctx.strokeStyle = 'rgba(30,45,60,0.4)'; ctx.lineWidth = 1; ctx.stroke();
}

function drawBrushTrail(ctx, G) {
  if (!G.brushTrail || G.brushTrail.length < 2) return;
  const points = G.brushTrail.map((point) => worldToStage(point.x, point.y));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const layers = [
    [34, 'rgba(105,185,240,0.38)'],
    [23, 'rgba(255,255,255,0.62)'],
    [10, 'rgba(170,225,255,0.75)'],
  ];
  for (const [width, color] of layers) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.stroke();
  }
}

function drawPreview(ctx, G) {
  if (!G.preview || G.preview.length < 2) return;
  const team = TEAMS[G.turnTeam];
  for (let i = 0; i < G.preview.length; i += 1) {
    const point = G.preview[i];
    const p = worldToStage(point.x, point.y);
    const t = i / G.preview.length;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.6 - t * 1.8, 0, Math.PI * 2);
    ctx.fillStyle = team.color;
    ctx.globalAlpha = 0.92 - t * 0.45;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.2; ctx.stroke();
  }
  const end = G.preview[G.preview.length - 1];
  const p = worldToStage(end.x, end.y);
  ctx.beginPath(); ctx.arc(p.x, p.y, STONE.radius * VIEW.scale * 1.16, 0, Math.PI * 2);
  ctx.strokeStyle = team.color; ctx.lineWidth = 3; ctx.setLineDash([6, 5]); ctx.stroke();
  ctx.setLineDash([]);
}

// ------------------------------------------------------------------- people
function drawPerson(ctx, x, y, team, facing, options = {}) {
  const { broom = 0, scrub = 0, point = false } = options;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(facing);
  ctx.beginPath(); ctx.ellipse(3, 6, 19, 14, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15,45,80,0.28)'; ctx.fill();
  // Broom first, under the body: shaft to a wide brush head.
  if (broom !== 0) {
    const headX = 34, headY = broom * 17 + scrub;
    ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(6, broom * 5); ctx.lineTo(headX, headY); ctx.stroke();
    ctx.save();
    ctx.translate(headX, headY); ctx.rotate(0.5);
    ctx.fillStyle = team.color;
    roundedRect(ctx, -3.5, -13, 7, 26, 3); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = -10; i <= 10; i += 4) ctx.fillRect(2.5, i, 3, 2);
    ctx.restore();
  }
  if (point) {
    ctx.strokeStyle = team.dark; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(4, -6); ctx.lineTo(24, -13); ctx.stroke();
  }
  // Skating legs trailing behind the jacket.
  ctx.fillStyle = '#1c2b3a';
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(-17, side * 7, 9, 4.2, side * 0.35, 0, Math.PI * 2); ctx.fill();
  }
  // Jacket, shoulders and head from above.
  const jacket = ctx.createRadialGradient(-4, -5, 3, 0, 0, 16);
  jacket.addColorStop(0, team.light); jacket.addColorStop(1, team.dark);
  ctx.beginPath(); ctx.ellipse(0, 0, 19, 14.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = jacket; ctx.fill();
  ctx.strokeStyle = 'rgba(10,25,45,0.45)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.beginPath(); ctx.arc(3, 0, 8.5, 0, Math.PI * 2);
  ctx.fillStyle = '#f2c79b'; ctx.fill();
  ctx.beginPath(); ctx.arc(2, 0, 8.5, Math.PI * 0.55, Math.PI * 1.55);
  ctx.fillStyle = team.color; ctx.fill();
  ctx.restore();
}

function drawPlayers(ctx, G) {
  const tee = worldToStage(SHEET.teeX, 0);
  // The skip stands behind the house, broom on the target line.
  drawPerson(ctx, tee.x + 142, tee.y - 64, TEAMS[G.turnTeam], Math.PI * 0.95, { point: true, broom: 1 });
  const moving = G.stones.filter((s) => s.moving && s.inPlay);
  if (G.phase === 'slide' && moving.length > 0) {
    const stone = moving.reduce((a, b) =>
      (Math.hypot(b.vx, b.vy) > Math.hypot(a.vx, a.vy) ? b : a));
    const p = worldToStage(stone.x, stone.y);
    const facing = Math.atan2(-stone.vy, stone.vx);
    const scrub = G.sweeping ? Math.sin(G.time * 17) * 9 : 0;
    for (const side of [-1, 1]) {
      const ahead = G.sweeping ? 42 : 10;
      const lateral = side * (G.sweeping ? 37 : 40);
      const x = p.x + Math.cos(facing) * ahead - Math.sin(facing) * lateral;
      const y = p.y + Math.sin(facing) * ahead + Math.cos(facing) * lateral;
      drawPerson(ctx, x, y, TEAMS[stone.team], facing,
        { broom: side, scrub: side * scrub });
    }
  }
  if (['aim', 'charge', 'aiThink'].includes(G.phase)) {
    const release = worldToStage(SHEET.releaseX, 0);
    drawPerson(ctx, release.x - 46, release.y + 38, TEAMS[G.turnTeam], -0.5, {});
    drawStone(ctx, {
      id: 4242, team: G.turnTeam, x: SHEET.releaseX, y: 0, angle: 0,
    }, G.time, false);
  }
}

// ---------------------------------------------------------------------- HUD
function drawHammerIcon(ctx, x, y, color) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(-0.6);
  ctx.fillStyle = '#c98d5e';
  roundedRect(ctx, -2.4, -2, 4.8, 17, 2); ctx.fill();
  ctx.fillStyle = color;
  roundedRect(ctx, -9, -10, 18, 9, 2.5); ctx.fill();
  ctx.restore();
}

function drawScoreboard(ctx, G) {
  label(ctx, 'HAMMER & HOUSE', 28, 32, 31, INK, 'left', 900);
  label(ctx, 'AURORA ICE CLUB CURLING', 29, 62, 14, '#7fd4ff', 'left', 700);
  // End and hammer, centre stage.
  label(ctx, `END ${G.end} OF ${G.totalEnds}`, 640, 30, 30, INK, 'center', 900);
  const hammerTeam = TEAMS[G.hammer];
  ctx.fillStyle = 'rgba(255,196,0,0.16)';
  roundedRect(ctx, 548, 50, 184, 30, 15); ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,0,0.75)'; ctx.lineWidth = 1.6; ctx.stroke();
  drawHammerIcon(ctx, 578, 66, '#ffc400');
  label(ctx, `${hammerTeam.name} HAMMER`, 652, 66, 17, '#ffd94d', 'center', 900);
  // Big score, right.
  ctx.textBaseline = 'middle';
  label(ctx, 'RED', 872, 34, 26, TEAMS[0].light, 'right', 900);
  label(ctx, String(G.score[0]), 928, 34, 46, INK, 'center', 900);
  label(ctx, '—', 968, 34, 34, DIM, 'center', 700);
  label(ctx, String(G.score[1]), 1008, 34, 46, INK, 'center', 900);
  label(ctx, 'GOLD', 1064, 34, 26, TEAMS[1].light, 'left', 900);
  // Stones remaining this end, as handle-coloured dots.
  for (let team = 0; team < 2; team++) {
    const y = 68;
    const x0 = team === 0 ? 796 : 982;
    label(ctx, TEAMS[team].name, x0 - 8, y, 12, DIM, 'right', 800);
    for (let i = 0; i < MATCH.stonesPerEnd; i++) {
      const left = i < MATCH.stonesPerEnd - G.stonesThrown[team];
      ctx.beginPath(); ctx.arc(x0 + 10 + i * 17, y, 6, 0, Math.PI * 2);
      if (left) { ctx.fillStyle = TEAMS[team].color; ctx.fill(); }
      else { ctx.strokeStyle = 'rgba(160,195,220,0.5)'; ctx.lineWidth = 1.4; ctx.stroke(); }
    }
  }
  // Whose stone is live.
  if (['aim', 'charge', 'slide', 'aiThink'].includes(G.phase)) {
    const team = TEAMS[G.turnTeam];
    ctx.beginPath(); ctx.arc(1236, 34, 10, 0, Math.PI * 2);
    ctx.fillStyle = team.color; ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
  }
}

function drawControlDeck(ctx, G) {
  label(ctx, G.message, 28, 600, G.message.length > 36 ? 23 : 27, INK, 'left', 800);
  label(ctx, G.subMessage, 28, 634, 16.5, DIM, 'left', 600);
  label(ctx, G.demo ? 'EXHIBITION — ANY KEY TO PLAY'
    : 'MOUSE aim · A/D fine · Q/E turn · SPACE weight + sweep · F fast · M mute',
    28, 690, 14.5, '#7fa8c4', 'left', 600);
  // Weight meter with the skip's calls marked along it.
  const meterX = 520, meterW = 430, meterY = 622;
  label(ctx, 'WEIGHT', meterX, 592, 15, DIM, 'left', 800);
  const speed = MIN_THROW_SPEED + G.aim.power * (MAX_THROW_SPEED - MIN_THROW_SPEED);
  let nearest = WEIGHTS[0];
  for (const w of WEIGHTS) {
    if (Math.abs(w.speed - speed) < Math.abs(nearest.speed - speed)) nearest = w;
  }
  if (['aim', 'charge', 'aiThink', 'slide'].includes(G.phase)) {
    label(ctx, nearest.name.toUpperCase(), meterX + meterW, 592, 19,
      TEAMS[G.turnTeam].light, 'right', 900);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.13)';
  roundedRect(ctx, meterX, meterY, meterW, 20, 10); ctx.fill();
  const fill = ctx.createLinearGradient(meterX, 0, meterX + meterW, 0);
  fill.addColorStop(0, '#39d98a'); fill.addColorStop(0.55, '#ffc400'); fill.addColorStop(1, '#ff4757');
  ctx.fillStyle = fill;
  if (G.aim.power > 0.005) {
    roundedRect(ctx, meterX, meterY, Math.max(18, meterW * G.aim.power), 20, 10); ctx.fill();
  }
  for (const w of WEIGHTS) {
    const t = (w.speed - MIN_THROW_SPEED) / (MAX_THROW_SPEED - MIN_THROW_SPEED);
    const x = meterX + t * meterW;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(x - 1, meterY - 5, 2, 30);
    label(ctx, w.name, x, meterY + 42, 14, DIM, 'center', 700);
  }
  // Curl direction indicator.
  const curlX = 1010, curlY = 622;
  label(ctx, 'TURN', curlX, 592, 15, DIM, 'left', 800);
  ctx.strokeStyle = TEAMS[G.turnTeam].light; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(curlX + 34, curlY + 12, 24, Math.PI * 0.15, Math.PI * 1.25, G.aim.turn < 0);
  ctx.stroke();
  const tipAngle = G.aim.turn > 0 ? Math.PI * 1.25 : Math.PI * 0.15;
  const tipX = curlX + 34 + Math.cos(tipAngle) * 24;
  const tipY = curlY + 12 + Math.sin(tipAngle) * 24;
  ctx.fillStyle = TEAMS[G.turnTeam].light;
  ctx.beginPath();
  ctx.moveTo(tipX, tipY - 8); ctx.lineTo(tipX + (G.aim.turn > 0 ? -11 : 11), tipY + 4);
  ctx.lineTo(tipX + (G.aim.turn > 0 ? 4 : -4), tipY + 8);
  ctx.closePath(); ctx.fill();
  label(ctx, G.aim.turn > 0 ? 'CURLS LEFT' : 'CURLS RIGHT', curlX + 74, curlY + 12, 16, INK, 'left', 800);
  label(ctx, 'Q / E', curlX + 74, curlY + 36, 13, DIM, 'left', 600);
  // Sweep heat.
  const sweepX = 566, sweepY = 696;
  label(ctx, G.sweeping ? 'SWEEPING!' : 'SWEEP', sweepX, sweepY, 15,
    G.sweeping ? '#7df9ff' : DIM, 'left', 900);
  ctx.fillStyle = 'rgba(255,255,255,0.13)';
  roundedRect(ctx, sweepX + 118, sweepY - 8, 266, 16, 8); ctx.fill();
  if (G.sweepHeat > 0.01) {
    ctx.fillStyle = '#29c7e8';
    roundedRect(ctx, sweepX + 118, sweepY - 8, Math.max(14, 266 * G.sweepHeat), 16, 8); ctx.fill();
  }
}

// ----------------------------------------------------------------- overlays
function drawScoreTable(ctx, G, x, y) {
  const cellW = 44, rowH = 34;
  label(ctx, 'END', x + 8, y, 14, DIM, 'left', 800);
  for (let e = 0; e < G.totalEnds; e++) {
    label(ctx, String(e + 1), x + 86 + e * cellW, y, 15, DIM, 'center', 800);
  }
  label(ctx, 'TOT', x + 86 + G.totalEnds * cellW + 8, y, 14, '#ffd94d', 'center', 900);
  for (let team = 0; team < 2; team++) {
    const rowY = y + 38 + team * rowH;
    ctx.fillStyle = team === 0 ? 'rgba(215,38,61,0.20)' : 'rgba(242,160,7,0.20)';
    roundedRect(ctx, x, rowY - 15, 86 + G.totalEnds * cellW + 44, 30, 6); ctx.fill();
    label(ctx, TEAMS[team].name, x + 8, rowY, 17, TEAMS[team].light, 'left', 900);
    for (let e = 0; e < G.totalEnds; e++) {
      const row = G.endScores[e];
      label(ctx, row ? String(row[team]) : '·', x + 86 + e * cellW, rowY, 18,
        row && row[team] > 0 ? INK : DIM, 'center', 800);
    }
    label(ctx, String(G.score[team]), x + 86 + G.totalEnds * cellW + 8, rowY, 20, '#ffd94d', 'center', 900);
  }
}

function drawEndOverlay(ctx, G) {
  ctx.fillStyle = 'rgba(5,22,42,0.88)';
  roundedRect(ctx, 36, 118, 560, 420, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(127,212,255,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  const title = G.phase === 'matchOver' ? 'FULL TIME' : `END ${G.end} COMPLETE`;
  label(ctx, title, 64, 158, 20, '#7fd4ff', 'left', 900);
  label(ctx, G.message, 64, 202, 40, INK, 'left', 900);
  drawScoreTable(ctx, G, 64, 258);
  label(ctx, G.subMessage, 64, 428, 17, DIM, 'left', 600);
  label(ctx, `Counting stones are ringed in gold on the ice.`, 64, 458, 15, '#7fa8c4', 'left', 600);
  label(ctx, G.phase === 'matchOver' ? 'PRESS R FOR A REMATCH' : 'PRESS SPACE FOR THE NEXT END',
    64, 500, 18, '#ffd94d', 'left', 900);
}

function drawTitleOverlay(ctx, G) {
  ctx.fillStyle = 'rgba(5,22,42,0.82)';
  roundedRect(ctx, 240, 132, 800, 448, 22); ctx.fill();
  ctx.strokeStyle = 'rgba(127,212,255,0.6)'; ctx.lineWidth = 2; ctx.stroke();
  label(ctx, 'HAMMER & HOUSE', 640, 196, 58, INK, 'center', 900);
  label(ctx, 'AURORA ICE CLUB · EIGHT ENDS · EIGHT STONES A SIDE', 640, 240, 17, '#7fd4ff', 'center', 800);
  const lines = [
    'You skip the REDS. The Golds have the last stone some ends — that is the hammer.',
    'MOUSE aims the line · Q/E picks the turn · hold SPACE to set the weight.',
    'While your stone slides, hold SPACE to sweep: straighter, and metres farther.',
    'Guard the house, draw to the button, or take their shot stone clean out.',
    'Closest stone scores. Blank ends keep the hammer. Good curling.',
  ];
  lines.forEach((line, i) => label(ctx, line, 640, 292 + i * 34, 18.5, '#d7ecfa', 'center', 600));
  const pulse = 0.72 + Math.sin(G.time * 3.2) * 0.28;
  ctx.globalAlpha = pulse;
  label(ctx, 'CLICK OR PRESS SPACE TO PLAY', 640, 512, 24, '#ffd94d', 'center', 900);
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------- public
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const staticLayer = buildStaticLayer();
  return {
    draw(G) {
      ctx.drawImage(staticLayer, 0, 0);
      drawBrushTrail(ctx, G);
      drawPreview(ctx, G);
      const counting = new Set(G.countingIds || []);
      for (const stone of G.stones) {
        if (stone.inPlay || stone.moving) drawStone(ctx, stone, G.time, counting.has(stone.id));
      }
      drawPlayers(ctx, G);
      drawScoreboard(ctx, G);
      drawControlDeck(ctx, G);
      if (G.phase === 'title') drawTitleOverlay(ctx, G);
      if (G.phase === 'endBreak' || G.phase === 'matchOver') drawEndOverlay(ctx, G);
    },
  };
}
