// Maze generation (recursive backtracker + braiding) and pathfinding.
import { shuffle } from './random.js';

export const DIRS = [
  { name: 'north', dx: 0, dy: -1, wall: 1, opposite: 4 },
  { name: 'east',  dx: 1, dy: 0,  wall: 2, opposite: 8 },
  { name: 'south', dx: 0, dy: 1,  wall: 4, opposite: 1 },
  { name: 'west',  dx: -1, dy: 0, wall: 8, opposite: 2 },
];

export function generateMaze(rng, cols, rows, braid) {
  const walls = new Uint8Array(cols * rows).fill(15);
  const seen = new Uint8Array(cols * rows);
  const stack = [[0, rows - 1]];
  seen[(rows - 1) * cols] = 1;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = x + d.dx, ny = y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[ny * cols + nx];
    });
    if (!options.length) { stack.pop(); continue; }
    const d = shuffle(rng, options)[0];
    const nx = x + d.dx, ny = y + d.dy;
    walls[y * cols + x] &= ~d.wall;
    walls[ny * cols + nx] &= ~d.opposite;
    seen[ny * cols + nx] = 1;
    stack.push([nx, ny]);
  }
  // Braiding knocks out extra walls so wrong turns loop back instead of
  // always dead-ending: routes become a choice, not a coin flip.
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (rng() > braid) continue;
    const closed = DIRS.filter((d) => {
      const nx = x + d.dx, ny = y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && (walls[y * cols + x] & d.wall);
    });
    if (!closed.length) continue;
    const d = shuffle(rng, closed)[0];
    walls[y * cols + x] &= ~d.wall;
    walls[(y + d.dy) * cols + (x + d.dx)] &= ~d.opposite;
  }
  return { cols, rows, walls };
}

export function openNeighbours(maze, x, y) {
  const out = [];
  for (const d of DIRS) {
    if (maze.walls[y * maze.cols + x] & d.wall) continue;
    const nx = x + d.dx, ny = y + d.dy;
    if (nx >= 0 && ny >= 0 && nx < maze.cols && ny < maze.rows) out.push([nx, ny]);
  }
  return out;
}

// Breadth-first distances from one cell; -1 where unreachable.
export function distanceField(maze, sx, sy) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [[sx, sy]];
  dist[sy * maze.cols + sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const [nx, ny] of openNeighbours(maze, x, y)) {
      if (dist[ny * maze.cols + nx] !== -1) continue;
      dist[ny * maze.cols + nx] = dist[y * maze.cols + x] + 1;
      queue.push([nx, ny]);
    }
  }
  return dist;
}

// Shortest cell path from start to goal, both ends included.
export function findPath(maze, sx, sy, gx, gy) {
  const prev = new Int32Array(maze.cols * maze.rows).fill(-2);
  const queue = [[sx, sy]];
  prev[sy * maze.cols + sx] = -1;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    if (x === gx && y === gy) break;
    for (const [nx, ny] of openNeighbours(maze, x, y)) {
      if (prev[ny * maze.cols + nx] !== -2) continue;
      prev[ny * maze.cols + nx] = y * maze.cols + x;
      queue.push([nx, ny]);
    }
  }
  if (prev[gy * maze.cols + gx] === -2) return [];
  const path = [];
  let at = gy * maze.cols + gx;
  while (at !== -1) { path.push([at % maze.cols, Math.floor(at / maze.cols)]); at = prev[at]; }
  return path.reverse();
}

// Cells far from the start and spread apart: good homes for shards and oil.
export function scatterCells(rng, maze, dist, count, minDist, taken) {
  const candidates = [];
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const key = y * maze.cols + x;
    if (dist[key] >= minDist && !taken.has(key)) candidates.push([x, y, dist[key]]);
  }
  const chosen = [];
  const pool = shuffle(rng, candidates).sort((a, b) => b[2] - a[2]);
  for (const cell of pool) {
    if (chosen.length >= count) break;
    if (chosen.some(([cx, cy]) => Math.abs(cx - cell[0]) + Math.abs(cy - cell[1]) < 5)) continue;
    chosen.push([cell[0], cell[1]]);
    taken.add(cell[1] * maze.cols + cell[0]);
  }
  return chosen;
}
