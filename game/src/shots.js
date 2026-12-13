// Deterministic screenshot scenes (?shot=play&seed=1): real game states,
// staged by walking the true solution path so fog, map and HUD are honest.
export function applyShot(state, name, { buildLevel, reveal, findPath }) {
  const stage = (levelIndex, fraction, opts = {}) => {
    state.score = opts.score ?? 0;
    state.hearts = opts.hearts ?? 3;
    buildLevel(state, levelIndex);
    const start = { x: 0, y: state.maze.rows - 1 };
    const path = findPath(state.maze, start.x, start.y, state.exit.x, state.exit.y);
    const at = Math.min(path.length - 1, Math.floor(path.length * fraction));
    // explore honestly: lantern radius along every cell walked so far
    for (let i = 0; i <= at; i++) {
      state.player.x = path[i][0]; state.player.y = path[i][1];
      reveal(state);
    }
    const [px, py] = path[at];
    Object.assign(state.player, { x: px, y: py, px, py, tx: px, ty: py, facing: 'east', moving: false });
    state.steps = at + (opts.extraSteps ?? 9);
    state.totalSteps = state.steps + levelIndex * 140;
    state.levelTime = opts.time ?? 74;
    state.totalTime = state.levelTime + levelIndex * 130;
    state.score = opts.score ?? 0;
    if (opts.shardsTaken) state.shards.slice(0, opts.shardsTaken).forEach((s) => { s.taken = true; });
    state.gateOpen = state.shards.every((s) => s.taken);
    if (opts.hint) {
      const goal = state.shards.find((s) => !s.taken) || state.exit;
      state.hintPath = findPath(state.maze, px, py, goal.x, goal.y);
      state.hintUntil = 1e9;
    }
    if (opts.chalk) [0.25, 0.45, 0.62].forEach((f) => {
      const [cx, cy] = path[Math.floor(path.length * f)];
      state.chalkMarks.add(cy * state.maze.cols + cx);
    });
    state.chalkLeft = 6 - state.chalkMarks.size;
    state.screen = opts.screen ?? 'playing';
    state.message = opts.message ?? '';
    state.messageUntil = 1e9;
    state.now = 10;
  };
  if (name === 'play') {
    stage(2, 0.58, { score: 1450, shardsTaken: 2, hint: true, chalk: true, time: 96,
      message: 'Sun shard found — 1 to go' });
  } else if (name === 'title') {
    stage(0, 0.3, { screen: 'title', time: 0 });
    state.steps = 0;
  } else if (name === 'deep') {
    stage(4, 0.93, { score: 3980, hearts: 2, shardsTaken: 4, hint: true, chalk: true, time: 168,
      message: 'Every shard gathered — the EXIT gate is open!' });
    state.oilLeft = 9; state.viewRadius = 5.0;
    reveal(state);
  } else if (name === 'win') {
    stage(4, 0.97, { score: 5120, shardsTaken: 4, screen: 'win', time: 181 });
    state.totalTime = 642;
  } else {
    stage(0, 0.2, {});
  }
}
