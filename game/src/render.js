// All drawing: the flooded maze, lantern fog, HUD, minimap and screens.
import { VIEW, BOARD, PANEL, INK } from './config.js';

export function cellGeometry(maze) {
  const cell = Math.floor(Math.min(BOARD.w / maze.cols, BOARD.h / maze.rows));
  return {
    cell,
    ox: BOARD.x + Math.floor((BOARD.w - cell * maze.cols) / 2),
    oy: BOARD.y + Math.floor((BOARD.h - cell * maze.rows) / 2),
  };
}
export function pixelToCell(maze, px, py) {
  const { cell, ox, oy } = cellGeometry(maze);
  const x = Math.floor((px - ox) / cell), y = Math.floor((py - oy) / cell);
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows ? [x, y] : null;
}
export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function panel(ctx, x, y, w, h) {
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = INK.panel; ctx.fill();
  ctx.strokeStyle = INK.panelEdge; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, str, x, y, size, colour = INK.text, align = 'left', weight = 600) {
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.fillStyle = colour; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function drawFloor(ctx, g, state, t) {
  const { maze, level } = state, { cell, ox, oy } = g;
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    ctx.fillStyle = (x + y) % 2 ? level.floor : level.floorAlt;
    ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
    // faint water shimmer on a few deterministic tiles
    if ((x * 31 + y * 17) % 11 === 0) {
      ctx.fillStyle = `rgba(160,225,255,${0.05 + 0.035 * Math.sin(t * 1.6 + x + y)})`;
      ctx.fillRect(ox + x * cell + 4, oy + y * cell + cell * 0.62, cell - 8, 3);
    }
  }
  // chalk marks the player dropped to remember a junction
  ctx.strokeStyle = 'rgba(255,246,220,0.85)'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
  for (const key of state.chalkMarks) {
    const x = key % maze.cols, y = Math.floor(key / maze.cols);
    const cx = ox + (x + 0.5) * cell, cy = oy + (y + 0.5) * cell, r = cell * 0.2;
    ctx.beginPath();
    ctx.moveTo(cx - r, cy - r); ctx.lineTo(cx + r, cy + r);
    ctx.moveTo(cx + r, cy - r); ctx.lineTo(cx - r, cy + r);
    ctx.stroke();
  }
  // hint thread: a short-lived golden route toward the next goal
  if (state.hintPath.length > 1 && state.now < state.hintUntil) {
    ctx.strokeStyle = 'rgba(255,214,140,0.9)'; ctx.lineWidth = 4; ctx.setLineDash([2, 9]);
    ctx.lineCap = 'round'; ctx.beginPath();
    state.hintPath.forEach(([x, y], i) => {
      const cx = ox + (x + 0.5) * cell, cy = oy + (y + 0.5) * cell;
      i ? ctx.lineTo(cx, cy) : ctx.moveTo(cx, cy);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }
}

function drawWalls(ctx, g, state) {
  const { maze, level } = state, { cell, ox, oy } = g;
  ctx.lineCap = 'round';
  for (const [width, colour, lift] of [[cell * 0.34, 'rgba(0,0,0,0.45)', 3], [cell * 0.3, level.wall, 0], [cell * 0.13, level.wallTop, -cell * 0.05]]) {
    ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.beginPath();
    for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
      const w = maze.walls[y * maze.cols + x];
      const x0 = ox + x * cell, y0 = oy + y * cell;
      if (w & 1) { ctx.moveTo(x0, y0 + lift); ctx.lineTo(x0 + cell, y0 + lift); }
      if (w & 8) { ctx.moveTo(x0, y0 + lift); ctx.lineTo(x0, y0 + cell + lift); }
      if (y === maze.rows - 1 && (w & 4)) { ctx.moveTo(x0, y0 + cell + lift); ctx.lineTo(x0 + cell, y0 + cell + lift); }
      if (x === maze.cols - 1 && (w & 2)) { ctx.moveTo(x0 + cell, y0 + lift); ctx.lineTo(x0 + cell, y0 + cell + lift); }
    }
    ctx.stroke();
  }
}

function drawGate(ctx, g, state, t) {
  const { cell, ox, oy } = g;
  const cx = ox + (state.exit.x + 0.5) * cell, cy = oy + (state.exit.y + 0.5) * cell;
  const glow = state.gateOpen ? 0.55 + 0.2 * Math.sin(t * 4) : 0.14;
  const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, cell * 1.5);
  grad.addColorStop(0, `rgba(255,220,130,${glow})`); grad.addColorStop(1, 'rgba(255,220,130,0)');
  ctx.fillStyle = grad; ctx.fillRect(cx - cell * 1.5, cy - cell * 1.5, cell * 3, cell * 3);
  // stone arch + sun disc
  ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = Math.max(3, cell * 0.1); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(cx, cy + cell * 0.28, cell * 0.34, Math.PI, 0); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - cell * 0.34, cy + cell * 0.28); ctx.lineTo(cx - cell * 0.34, cy + cell * 0.42);
  ctx.moveTo(cx + cell * 0.34, cy + cell * 0.28); ctx.lineTo(cx + cell * 0.34, cy + cell * 0.42);
  ctx.stroke();
  ctx.fillStyle = state.gateOpen ? '#ffe98a' : '#8d8574';
  ctx.beginPath(); ctx.arc(cx, cy + cell * 0.05, cell * 0.17, 0, Math.PI * 2); ctx.fill();
  if (!state.gateOpen) {
    ctx.strokeStyle = 'rgba(20,16,10,0.8)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx - cell * 0.3, cy - cell * 0.12); ctx.lineTo(cx + cell * 0.3, cy + cell * 0.3);
    ctx.moveTo(cx + cell * 0.3, cy - cell * 0.12); ctx.lineTo(cx - cell * 0.3, cy + cell * 0.3); ctx.stroke();
  }
  text(ctx, 'EXIT', cx, cy - cell * 0.52, Math.max(11, cell * 0.3), state.gateOpen ? '#ffe98a' : '#cfc6ab', 'center', 800);
}

function drawPickups(ctx, g, state, t) {
  const { cell, ox, oy } = g;
  for (const shard of state.shards) {
    if (shard.taken) continue;
    const cx = ox + (shard.x + 0.5) * cell, cy = oy + (shard.y + 0.5) * cell + Math.sin(t * 3 + shard.x) * 2.5;
    const r = cell * 0.24;
    const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, r * 2.4);
    grad.addColorStop(0, 'rgba(255,230,150,0.75)'); grad.addColorStop(1, 'rgba(255,230,150,0)');
    ctx.fillStyle = grad; ctx.fillRect(cx - r * 2.4, cy - r * 2.4, r * 4.8, r * 4.8);
    ctx.fillStyle = '#ffd94d'; ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.62, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.62, cy);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  for (const oil of state.oils) {
    if (oil.taken) continue;
    const cx = ox + (oil.x + 0.5) * cell, cy = oy + (oil.y + 0.5) * cell;
    ctx.fillStyle = '#ff9d45'; roundRect(ctx, cx - cell * 0.14, cy - cell * 0.05, cell * 0.28, cell * 0.34, 5); ctx.fill();
    ctx.fillStyle = '#ffe2b0'; ctx.fillRect(cx - cell * 0.07, cy - cell * 0.2, cell * 0.14, cell * 0.16);
    ctx.fillStyle = '#fff7dd'; ctx.beginPath(); ctx.arc(cx, cy + cell * 0.12, cell * 0.07, 0, Math.PI * 2); ctx.fill();
  }
}

function drawKeeper(ctx, g, state, t) {
  const { cell, ox, oy } = g, p = state.player;
  const cx = ox + (p.px + 0.5) * cell, cy = oy + (p.py + 0.5) * cell + (p.moving ? Math.sin(t * 14) * 1.6 : Math.sin(t * 2.2) * 1.1);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(cx, cy + cell * 0.34, cell * 0.26, cell * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  // hooded cloak
  ctx.fillStyle = '#d95436';
  ctx.beginPath();
  ctx.moveTo(cx, cy - cell * 0.42);
  ctx.quadraticCurveTo(cx + cell * 0.34, cy - cell * 0.1, cx + cell * 0.3, cy + cell * 0.36);
  ctx.quadraticCurveTo(cx, cy + cell * 0.24, cx - cell * 0.3, cy + cell * 0.36);
  ctx.quadraticCurveTo(cx - cell * 0.34, cy - cell * 0.1, cx, cy - cell * 0.42);
  ctx.fill();
  ctx.fillStyle = '#f6c99b'; ctx.beginPath(); ctx.arc(cx, cy - cell * 0.18, cell * 0.17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b1c14';
  const look = { north: [0, -2], south: [0, 2], east: [2.5, 0], west: [-2.5, 0] }[p.facing] || [0, 0];
  ctx.beginPath(); ctx.arc(cx - cell * 0.06 + look[0], cy - cell * 0.18 + look[1], 2.1, 0, Math.PI * 2);
  ctx.arc(cx + cell * 0.06 + look[0], cy - cell * 0.18 + look[1], 2.1, 0, Math.PI * 2); ctx.fill();
  // lantern in hand
  const lx = cx + cell * 0.36, ly = cy + cell * 0.12 + Math.sin(t * 5) * 1.5;
  ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(cx + cell * 0.18, cy + cell * 0.05); ctx.lineTo(lx, ly - cell * 0.14); ctx.stroke();
  ctx.fillStyle = '#3a2a18'; roundRect(ctx, lx - cell * 0.11, ly - cell * 0.14, cell * 0.22, cell * 0.3, 4); ctx.fill();
  ctx.fillStyle = '#ffe98a'; roundRect(ctx, lx - cell * 0.07, ly - cell * 0.08, cell * 0.14, cell * 0.18, 3); ctx.fill();
}

function drawWraiths(ctx, g, state, t) {
  const { cell, ox, oy } = g;
  for (const w of state.wraiths) {
    const cx = ox + (w.px + 0.5) * cell, cy = oy + (w.py + 0.5) * cell + Math.sin(t * 3.4 + w.phase) * 3;
    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, cell * 0.85);
    grad.addColorStop(0, 'rgba(150,200,255,0.4)'); grad.addColorStop(1, 'rgba(150,200,255,0)');
    ctx.fillStyle = grad; ctx.fillRect(cx - cell, cy - cell, cell * 2, cell * 2);
    ctx.fillStyle = 'rgba(205,232,255,0.92)';
    ctx.beginPath();
    ctx.arc(cx, cy - cell * 0.08, cell * 0.27, Math.PI, 0);
    ctx.lineTo(cx + cell * 0.27, cy + cell * 0.3);
    for (let i = 0; i < 4; i++) ctx.lineTo(cx + cell * (0.27 - (i + 0.5) * 0.135), cy + cell * 0.18), ctx.lineTo(cx + cell * (0.27 - (i + 1) * 0.135), cy + cell * 0.3);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#10283e';
    ctx.beginPath(); ctx.ellipse(cx - cell * 0.1, cy - cell * 0.1, cell * 0.05, cell * 0.09, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + cell * 0.1, cy - cell * 0.1, cell * 0.05, cell * 0.09, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function drawFog(ctx, g, state, radius) {
  const { maze } = state, { cell, ox, oy } = g, p = state.player;
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const d = Math.hypot(x - p.px, y - p.py);
    let alpha;
    if (d <= radius - 0.6) alpha = 0;
    else if (d <= radius + 0.8) alpha = 0.45 * ((d - (radius - 0.6)) / 1.4);
    else alpha = state.explored[y * maze.cols + x] ? 0.36 : 0.76;
    if (alpha > 0.01) { ctx.fillStyle = `rgba(3,10,16,${alpha})`; ctx.fillRect(ox + x * cell - 1, oy + y * cell - 1, cell + 2, cell + 2); }
  }
  const cx = ox + (p.px + 0.5) * cell, cy = oy + (p.py + 0.5) * cell;
  const grad = ctx.createRadialGradient(cx, cy, cell * 0.4, cx, cy, cell * radius);
  grad.addColorStop(0, 'rgba(255,205,110,0.20)'); grad.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = grad; ctx.fillRect(ox, oy, cell * maze.cols, cell * maze.rows);
}

function drawMinimap(ctx, state) {
  const { maze } = state;
  const mx = PANEL.x + 22, my = PANEL.y + 284, mw = PANEL.w - 44, mh = 180;
  text(ctx, 'MAP — fills as you explore', mx, my - 16, 15, INK.gold, 'left', 800);
  roundRect(ctx, mx - 6, my - 6, mw + 12, mh + 12, 10);
  ctx.fillStyle = 'rgba(4,14,20,0.92)'; ctx.fill();
  ctx.strokeStyle = INK.panelEdge; ctx.lineWidth = 1.2; ctx.stroke();
  const cw = mw / maze.cols, ch = mh / maze.rows;
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    if (!state.explored[y * maze.cols + x]) continue;
    ctx.fillStyle = 'rgba(126,196,178,0.30)';
    ctx.fillRect(mx + x * cw, my + y * ch, cw, ch);
  }
  ctx.strokeStyle = 'rgba(230,255,244,0.85)'; ctx.lineWidth = Math.max(1.4, cw * 0.16); ctx.lineCap = 'round';
  ctx.beginPath();
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    if (!state.explored[y * maze.cols + x]) continue;
    const w = maze.walls[y * maze.cols + x], x0 = mx + x * cw, y0 = my + y * ch;
    if (w & 1) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + cw, y0); }
    if (w & 8) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + ch); }
    if (y === maze.rows - 1 && (w & 4)) { ctx.moveTo(x0, y0 + ch); ctx.lineTo(x0 + cw, y0 + ch); }
    if (x === maze.cols - 1 && (w & 2)) { ctx.moveTo(x0 + cw, y0); ctx.lineTo(x0 + cw, y0 + ch); }
  }
  ctx.stroke();
  const dot = (x, y, colour, r) => {
    ctx.fillStyle = colour; ctx.beginPath();
    ctx.arc(mx + (x + 0.5) * cw, my + (y + 0.5) * ch, r, 0, Math.PI * 2); ctx.fill();
  };
  for (const s of state.shards) if (!s.taken && state.explored[s.y * maze.cols + s.x]) dot(s.x, s.y, '#ffd94d', 4);
  if (state.explored[state.exit.y * maze.cols + state.exit.x] || state.gateOpen) dot(state.exit.x, state.exit.y, '#ffe98a', 5.5);
  for (const w of state.wraiths) if (state.explored[Math.round(w.py) * maze.cols + Math.round(w.px)]) dot(w.px, w.py, '#9fd0ff', 4);
  dot(state.player.px, state.player.py, '#ff6b4a', 5.5);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(mx + (state.player.px + 0.5) * cw, my + (state.player.py + 0.5) * ch, 5.5, 0, Math.PI * 2); ctx.stroke();
}

function drawHud(ctx, state) {
  panel(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h);
  const x = PANEL.x + 22;
  text(ctx, `LEVEL ${state.levelIndex + 1} / 5`, x, PANEL.y + 30, 15, INK.dim, 'left', 800);
  text(ctx, state.level.name, x, PANEL.y + 60, 27, INK.text, 'left', 800);
  // hearts
  for (let i = 0; i < 3; i++) {
    const hx = x + 14 + i * 34, hy = PANEL.y + 98;
    ctx.fillStyle = i < state.hearts ? '#ff6b5e' : 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.moveTo(hx, hy + 10);
    ctx.bezierCurveTo(hx - 15, hy - 4, hx - 7, hy - 15, hx, hy - 6);
    ctx.bezierCurveTo(hx + 7, hy - 15, hx + 15, hy - 4, hx, hy + 10);
    ctx.fill();
  }
  const got = state.shards.filter((s) => s.taken).length;
  text(ctx, `Sun shards  ${got} / ${state.shards.length}`, x + 118, PANEL.y + 98, 19,
    state.gateOpen ? '#ffe98a' : INK.text, 'left', 800);
  const rows = [
    ['Time', formatTime(state.levelTime)], ['Steps', String(state.steps)],
    ['Score', String(state.score)], ['Chalk left', String(state.chalkLeft)],
  ];
  rows.forEach(([label, value], i) => {
    const ry = PANEL.y + 136 + i * 30;
    text(ctx, label, x, ry, 17, INK.dim);
    text(ctx, value, PANEL.x + PANEL.w - 22, ry, 19, INK.text, 'right', 800);
  });
  if (state.oilLeft > 0) {
    text(ctx, 'Lantern oil', x, PANEL.y + 240, 15, '#ffb36b', 'left', 800);
    roundRect(ctx, x + 104, PANEL.y + 233, 140, 12, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill();
    roundRect(ctx, x + 104, PANEL.y + 233, 140 * Math.min(1, state.oilLeft / 14), 12, 6);
    ctx.fillStyle = '#ffb36b'; ctx.fill();
  }
  drawMinimap(ctx, state);
  const help = [
    'WASD / arrows — walk      Shift — hurry',
    'Click a corridor — walk there',
    'Space — chalk mark    H — hint (+5s)',
    'R — restart level     P — pause   M — mute',
  ];
  help.forEach((line, i) => text(ctx, line, x, PANEL.y + 512 + i * 21, 14.5, INK.dim));
}

function drawHeader(ctx, state) {
  text(ctx, 'LANTERN DEEP', 38, 42, 30, INK.gold, 'left', 900);
  text(ctx, state.gateOpen
    ? 'The gate is open — reach the EXIT arch!'
    : `Gather every sun shard to unseal the EXIT gate · ${state.shards.filter((s) => s.taken).length}/${state.shards.length} found`,
    330, 44, 18, state.gateOpen ? '#ffe98a' : INK.text, 'left', 700);
  if (state.message && state.now < state.messageUntil) {
    text(ctx, state.message, VIEW.w / 2, BOARD.y + BOARD.h + 22, 19, '#ffe9b8', 'center', 800);
  }
}

function overlay(ctx, title, lines, footer) {
  ctx.fillStyle = 'rgba(3,10,16,0.72)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, VIEW.w / 2 - 360, 128, 720, 452);
  text(ctx, title, VIEW.w / 2, 196, 52, INK.gold, 'center', 900);
  const spacing = Math.min(36, 228 / Math.max(1, lines.length - 1));
  lines.forEach((line, i) => text(ctx, line, VIEW.w / 2, 258 + i * spacing, 21, INK.text, 'center', 600));
  text(ctx, footer, VIEW.w / 2, 528, 20, '#ffe98a', 'center', 800);
}

export function drawGame(ctx, state, t) {
  const g = cellGeometry(state.maze);
  ctx.fillStyle = '#071018'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, BOARD.x - 14, BOARD.y - 14, BOARD.w + 28, BOARD.h + 28);
  drawFloor(ctx, g, state, t);
  drawGate(ctx, g, state, t);
  drawPickups(ctx, g, state, t);
  drawWalls(ctx, g, state);
  drawWraiths(ctx, g, state, t);
  drawKeeper(ctx, g, state, t);
  const radius = state.viewRadius;
  if (state.screen !== 'title') drawFog(ctx, g, state, radius);
  else drawFog(ctx, g, state, radius + 2.2);
  // particles + floating score text
  for (const p of state.particles) {
    ctx.fillStyle = p.colour; ctx.globalAlpha = Math.max(0, p.life);
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of state.floaters) text(ctx, f.str, f.x, f.y, 20, f.colour, 'center', 900);
  drawHeader(ctx, state);
  drawHud(ctx, state);
  if (state.screen === 'title') {
    overlay(ctx, 'LANTERN DEEP', [
      'Five flooded mazes hide the sunken sun. Carry your lantern',
      'through the dark, gather every sun shard to unseal the',
      'EXIT gate, and mind the wraiths — a touch costs a heart.',
      '',
      'Walk: WASD / arrows / click a corridor / swipe',
      'Space chalk-marks a junction · H shows a hint thread (+5s)',
      'Oil flasks widen your lantern light. Wrong turns cost time,',
      'steps and score — the map fills only where you have been.',
    ], 'Press ENTER or click to begin Level 1');
  } else if (state.screen === 'levelclear') {
    overlay(ctx, 'LEVEL CLEAR', [
      `${state.level.name} is behind you.`,
      `Time ${formatTime(state.levelTime)} · Steps ${state.steps} · Hearts ${state.hearts}`,
      `Level bonus +${state.lastBonus} · Score ${state.score}`,
      '', 'The water rises. The next maze is larger,',
      'and something pale is already moving in it.',
    ], 'Press ENTER for the next level');
  } else if (state.screen === 'win') {
    overlay(ctx, 'THE SUN RISES', [
      'You carried every shard out of the deep.',
      `Final time ${formatTime(state.totalTime)} · Total steps ${state.totalSteps}`,
      `Final score ${state.score}`,
      '', 'The gate stands open behind you,',
      'and the flooded halls go quiet at last.',
    ], 'Press ENTER to play again');
  } else if (state.screen === 'lose') {
    overlay(ctx, 'THE LANTERN GOES OUT', [
      'The wraiths took the last of your light.',
      `Reached level ${state.levelIndex + 1} · Score ${state.score}`,
      `Time ${formatTime(state.totalTime)} · Steps ${state.totalSteps}`,
      '', 'Chalk your junctions, spend hints wisely,',
      'and never let a wraith corner you.',
    ], 'Press ENTER to try again');
  } else if (state.screen === 'paused') {
    overlay(ctx, 'PAUSED', ['The water waits with you.'], 'Press P or ENTER to continue');
  }
}
