// Lantern Deep — game state, movement, wraiths, scoring and screens.
import { LEVELS, TUNING } from './config.js';
import { hashSeed, mulberry32 } from './random.js';
import { generateMaze, distanceField, findPath, scatterCells, DIRS } from './maze.js';
import { createInput } from './input.js';
import { ensureAudio, toggleMute, sfx } from './audio.js';
import { drawGame, pixelToCell, cellGeometry } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seedLabel = params.get('seed') || String(Math.floor(Math.random() * 1e9));

function fitCanvas() {
  const scale = Math.min(innerWidth / canvas.width, innerHeight / canvas.height);
  canvas.style.width = `${Math.floor(canvas.width * scale)}px`;
  canvas.style.height = `${Math.floor(canvas.height * scale)}px`;
}
addEventListener('resize', fitCanvas); fitCanvas();

export function buildLevel(state, levelIndex) {
  const level = LEVELS[levelIndex];
  const rng = mulberry32(hashSeed(`${seedLabel}:level:${levelIndex}`));
  const maze = generateMaze(rng, level.cols, level.rows, level.braid);
  const start = { x: 0, y: level.rows - 1 };
  const dist = distanceField(maze, start.x, start.y);
  let exit = { x: level.cols - 1, y: 0 }, best = -1;
  for (let y = 0; y < level.rows; y++) for (let x = 0; x < level.cols; x++) {
    if (dist[y * level.cols + x] > best) { best = dist[y * level.cols + x]; exit = { x, y }; }
  }
  const taken = new Set([start.y * level.cols + start.x, exit.y * level.cols + exit.x]);
  const shardCells = scatterCells(rng, maze, dist, level.shards, Math.floor(best * 0.35), taken);
  const oilCells = scatterCells(rng, maze, dist, 2, 6, taken);
  const wraithCells = scatterCells(rng, maze, dist, level.wraiths, Math.floor(best * 0.55), taken);
  Object.assign(state, {
    levelIndex, level, maze, exit,
    player: { x: start.x, y: start.y, px: start.x, py: start.y, tx: start.x, ty: start.y, facing: 'east', moving: false },
    shards: shardCells.map(([x, y]) => ({ x, y, taken: false })),
    oils: oilCells.map(([x, y]) => ({ x, y, taken: false })),
    wraiths: wraithCells.map(([x, y], i) => ({ x, y, px: x, py: y, tx: x, ty: y, phase: i * 1.7, wait: 1.2 + i })),
    explored: new Uint8Array(level.cols * level.rows),
    chalkMarks: new Set(), chalkLeft: TUNING.chalk,
    steps: 0, levelTime: 0, oilLeft: 0, hintPath: [], hintUntil: 0,
    gateOpen: false, clickPath: [], invulnUntil: 0, scoreAtLevelStart: state.score,
    parSeconds: Math.round(best * TUNING.parSecondsPerCell + level.shards * 18),
  });
  reveal(state);
  say(state, `${level.name} — find ${level.shards} sun shards`);
}

export function reveal(state) {
  const { maze, player } = state, r = Math.ceil(state.viewRadius);
  for (let y = Math.max(0, player.y - r); y <= Math.min(maze.rows - 1, player.y + r); y++)
    for (let x = Math.max(0, player.x - r); x <= Math.min(maze.cols - 1, player.x + r); x++)
      if (Math.hypot(x - player.x, y - player.y) <= state.viewRadius) state.explored[y * maze.cols + x] = 1;
}
function say(state, message) { state.message = message; state.messageUntil = state.now + 4.5; }
function burst(state, cellX, cellY, colour, n = 16) {
  const { cell, ox, oy } = cellGeometry(state.maze);
  const cx = ox + (cellX + 0.5) * cell, cy = oy + (cellY + 0.5) * cell;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    state.particles.push({ x: cx, y: cy, vx: Math.cos(a) * (40 + Math.random() * 70),
      vy: Math.sin(a) * (40 + Math.random() * 70) - 30, r: 2 + Math.random() * 2.6, life: 1, colour });
  }
}
function floatText(state, cellX, cellY, str, colour = '#ffe98a') {
  const { cell, ox, oy } = cellGeometry(state.maze);
  state.floaters.push({ x: ox + (cellX + 0.5) * cell, y: oy + cellY * cell, str, colour, life: 1.4 });
}

const state = {
  screen: 'title', now: 0, score: 0, hearts: TUNING.hearts, totalTime: 0, totalSteps: 0,
  viewRadius: TUNING.viewRadius, particles: [], floaters: [], message: '', messageUntil: 0,
  lastBonus: 0, seedLabel,
};
buildLevel(state, 0);
const input = createInput(canvas, (px, py) => pixelToCell(state.maze, px, py));
window.__lantern = state;

function resetRun() {
  state.score = 0; state.hearts = TUNING.hearts; state.totalTime = 0; state.totalSteps = 0;
  buildLevel(state, 0); state.screen = 'playing';
}
function tryStep(state, dirName) {
  const p = state.player;
  if (p.moving) return false;
  const d = DIRS.find((v) => v.name === dirName);
  p.facing = dirName;
  if (state.maze.walls[p.y * state.maze.cols + p.x] & d.wall) { sfx.bump(); return false; }
  p.tx = p.x + d.dx; p.ty = p.y + d.dy; p.moving = true;
  return true;
}
function enterCell(state) {
  const p = state.player;
  state.steps++; state.totalSteps++;
  reveal(state);
  for (const shard of state.shards) {
    if (!shard.taken && shard.x === p.x && shard.y === p.y) {
      shard.taken = true; state.score += TUNING.shardScore;
      burst(state, p.x, p.y, '#ffd94d', 22); floatText(state, p.x, p.y, `+${TUNING.shardScore} shard`);
      sfx.shard();
      const left = state.shards.filter((s) => !s.taken).length;
      if (left === 0) { state.gateOpen = true; say(state, 'Every shard gathered — the EXIT gate is open!'); sfx.gateOpen(); }
      else say(state, `Sun shard found — ${left} to go`);
    }
  }
  for (const oil of state.oils) {
    if (!oil.taken && oil.x === p.x && oil.y === p.y) {
      oil.taken = true; state.oilLeft = TUNING.oilSeconds; state.score += TUNING.oilScore;
      burst(state, p.x, p.y, '#ffb36b', 14); floatText(state, p.x, p.y, 'lantern oil!', '#ffb36b'); sfx.oil();
    }
  }
  if (p.x === state.exit.x && p.y === state.exit.y) {
    if (state.gateOpen) finishLevel(state);
    else say(state, 'Sealed. The gate wants every sun shard first.');
  }
}
function finishLevel(state) {
  const timeBonus = Math.max(0, Math.round((state.parSeconds - state.levelTime) * TUNING.timeBonusPerSecond));
  state.lastBonus = TUNING.levelBonus + timeBonus;
  state.score += state.lastBonus;
  burst(state, state.exit.x, state.exit.y, '#ffe98a', 36);
  if (state.levelIndex >= LEVELS.length - 1) { state.screen = 'win'; sfx.win(); }
  else { state.screen = 'levelclear'; sfx.levelClear(); }
}
function hurt(state) {
  if (state.now < state.invulnUntil || state.screen !== 'playing') return;
  state.hearts--; sfx.hurt();
  burst(state, state.player.x, state.player.y, '#9fd0ff', 24);
  if (state.hearts <= 0) { state.screen = 'lose'; sfx.lose(); return; }
  say(state, `A wraith touched you — ${state.hearts} heart${state.hearts === 1 ? '' : 's'} left. Back to the entrance.`);
  const p = state.player;
  p.x = 0; p.y = state.maze.rows - 1; p.px = p.x; p.py = p.y; p.tx = p.x; p.ty = p.y; p.moving = false;
  state.clickPath = []; state.invulnUntil = state.now + 2.5;
  reveal(state);
}
function useHint(state) {
  const p = state.player;
  const targets = state.shards.filter((s) => !s.taken);
  const goal = targets.length
    ? targets.sort((a, b) => (Math.abs(a.x - p.x) + Math.abs(a.y - p.y)) - (Math.abs(b.x - p.x) + Math.abs(b.y - p.y)))[0]
    : state.exit;
  state.hintPath = findPath(state.maze, p.x, p.y, goal.x, goal.y);
  state.hintUntil = state.now + 4;
  state.levelTime += TUNING.hintCostSeconds; state.totalTime += TUNING.hintCostSeconds;
  say(state, `Hint thread shown (+${TUNING.hintCostSeconds}s)`);
  sfx.hint();
}

function update(state, dt) {
  state.now += dt;
  for (const p of state.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 130 * dt; p.life -= dt * 1.4; }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const f of state.floaters) { f.y -= 34 * dt; f.life -= dt; }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  if (state.screen !== 'playing') return;
  state.levelTime += dt; state.totalTime += dt;
  state.oilLeft = Math.max(0, state.oilLeft - dt);
  state.viewRadius = TUNING.viewRadius + (state.oilLeft > 0 ? TUNING.oilRadiusBonus : 0);

  const p = state.player;
  if (!p.moving) {
    const swipe = input.takeSwipe();
    const heldDir = ['north', 'south', 'west', 'east'].find((d) => input.held.has(d));
    if (swipe) { state.clickPath = []; tryStep(state, swipe); }
    else if (heldDir) { state.clickPath = []; tryStep(state, heldDir); }
    else if (state.clickPath.length) {
      const [nx, ny] = state.clickPath[0];
      const dir = DIRS.find((d) => p.x + d.dx === nx && p.y + d.dy === ny);
      if (dir && tryStep(state, dir.name)) state.clickPath.shift(); else state.clickPath = [];
    }
  }
  if (p.moving) {
    const speed = input.held.has('sprint') ? TUNING.sprintSpeed : TUNING.playerSpeed;
    const dx = p.tx - p.px, dy = p.ty - p.py, dist = Math.hypot(dx, dy), step = speed * dt;
    if (step >= dist) {
      p.px = p.tx; p.py = p.ty; p.x = p.tx; p.y = p.ty; p.moving = false;
      sfx.step(); enterCell(state);
    } else { p.px += (dx / dist) * step; p.py += (dy / dist) * step; }
  }
  // wraiths hunt along corridors, a touch slower than a walking keeper
  for (const w of state.wraiths) {
    if (w.wait > 0) { w.wait -= dt; continue; }
    if (w.px === w.tx && w.py === w.ty) {
      w.x = w.tx; w.y = w.ty;
      const path = findPath(state.maze, w.x, w.y, p.x, p.y);
      if (path.length > 1) [w.tx, w.ty] = path[1];
    }
    const dx = w.tx - w.px, dy = w.ty - w.py, dist = Math.hypot(dx, dy);
    if (dist > 0) {
      const step = Math.min(dist, TUNING.wraithSpeed * dt);
      w.px += (dx / dist) * step; w.py += (dy / dist) * step;
    }
    if (Math.hypot(w.px - p.px, w.py - p.py) < 0.45) hurt(state);
  }
}

function handleTaps() {
  for (const tap of input.takeTaps()) {
    ensureAudio();
    if (tap === 'KeyM') { say(state, toggleMute() ? 'Sound off' : 'Sound on'); continue; }
    if (state.screen === 'title' && (tap === 'Enter' || tap === 'Pointer' || tap === 'Space')) { resetRun(); continue; }
    if ((state.screen === 'win' || state.screen === 'lose') && (tap === 'Enter' || tap === 'Pointer')) { state.screen = 'title'; buildLevel(state, 0); continue; }
    if (state.screen === 'levelclear' && (tap === 'Enter' || tap === 'Pointer')) {
      buildLevel(state, state.levelIndex + 1); state.screen = 'playing'; continue;
    }
    if (tap === 'KeyP' || (state.screen === 'paused' && tap === 'Enter')) {
      state.screen = state.screen === 'paused' ? 'playing' : 'paused'; continue;
    }
    if (state.screen !== 'playing') continue;
    if (tap === 'Space') {
      const key = state.player.y * state.maze.cols + state.player.x;
      if (state.chalkMarks.has(key)) state.chalkMarks.delete(key);
      else if (state.chalkLeft > 0) { state.chalkMarks.add(key); state.chalkLeft--; sfx.chalk(); say(state, 'Chalk mark dropped'); }
      else say(state, 'No chalk left');
    }
    if (tap === 'KeyH') useHint(state);
    if (tap === 'KeyR') { state.score = state.scoreAtLevelStart; buildLevel(state, state.levelIndex); say(state, 'Level restarted'); }
    if (tap === 'Pointer') {
      const cell = input.takeClick();
      if (cell) state.clickPath = findPath(state.maze, state.player.x, state.player.y, cell[0], cell[1]).slice(1);
    }
  }
}

const shot = params.get('shot');
if (shot) applyShot(state, shot, { buildLevel, reveal, findPath });
let last = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  handleTaps();
  if (!shot) update(state, dt); else { state.now += dt; }
  drawGame(ctx, state, nowMs / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
