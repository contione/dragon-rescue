// 消除我最猛 · 28x28 Storybook Pixel Board & 4-Lane Top-First Car Queue Engine
import { ARTWORKS } from "./artworks.js?v=5";

export const PALETTE = {
  K: { id: "K", name: "曜石黑", roof: "#353c4b", body: "#212631", dark: "#10131a", light: "#67738c" },
  W: { id: "W", name: "奶油白", roof: "#ffffff", body: "#edf2fa", dark: "#b4c1d4", light: "#ffffff" },
  T: { id: "T", name: "暖杏米", roof: "#f7d2ab", body: "#e3b688", dark: "#ab7e52", light: "#ffead4" },
  O: { id: "O", name: "活力橙", roof: "#ff9b36", body: "#f27911", dark: "#b35102", light: "#ffc485" },
  D: { id: "D", name: "焦糖棕", roof: "#e06922", body: "#c45010", dark: "#8a3203", light: "#f79b63" },
  N: { id: "N", name: "可可棕", roof: "#9e491b", body: "#7d350e", dark: "#4f1d04", light: "#c77446" },
  Y: { id: "Y", name: "明媚黄", roof: "#ffe34d", body: "#f5c711", dark: "#ba8f02", light: "#fff39e" },
  R: { id: "R", name: "樱桃红", roof: "#ff4f52", body: "#e82529", dark: "#a60e12", light: "#ff9496" },
  P: { id: "P", name: "蜜桃粉", roof: "#ffb3d4", body: "#f285b5", dark: "#bd5382", light: "#ffd9ea" },
  M: { id: "M", name: "梦幻紫", roof: "#c97aff", body: "#ab4ceb", dark: "#7623b0", light: "#e5bdff" },
  L: { id: "L", name: "嫩草绿", roof: "#72f030", body: "#50cf11", dark: "#329104", light: "#aef984" },
  E: { id: "E", name: "松石青", roof: "#249da8", body: "#147d87", dark: "#095057", light: "#6bd1db" },
  C: { id: "C", name: "晴空蓝", roof: "#75e7fc", body: "#3ecdf0", dark: "#1797b8", light: "#b8f4ff" },
  B: { id: "B", name: "深海蓝", roof: "#4a90ff", body: "#1e6be0", dark: "#0e469e", light: "#96c0ff" }
};

export const LEVEL_CONFIGS = ARTWORKS.map((item, idx) => ({
  id: item.id,
  name: item.name,
  seed: 1000 + item.id * 137,
  swapJitter: Math.min(4, Math.floor(idx / 3)),
  art: item.art
}));

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Compute all currently exposed pixel coordinates {r, c, color, exitC} reachable from the bottom open plaza!
export function getExposedPixels(board) {
  const H = board.length;
  const W = board[0].length;
  const visitedEmpty = Array.from({ length: H }, () => Array(W).fill(false));
  const emptyExitCol = Array.from({ length: H }, () => Array(W).fill(-1));
  const queue = [];

  // Seed BFS from all empty cells on the bottom curb row (H - 1), tracking which curb column each path exits from!
  for (let c = 0; c < W; c++) {
    if (board[H - 1][c] === null) {
      visitedEmpty[H - 1][c] = true;
      emptyExitCol[H - 1][c] = c;
      queue.push([H - 1, c]);
    }
  }

  let head = 0;
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1]
  ];

  while (head < queue.length) {
    const [r, c] = queue[head++];
    const exC = emptyExitCol[r][c];
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < H && nc >= 0 && nc < W && !visitedEmpty[nr][nc] && board[nr][nc] === null) {
        visitedEmpty[nr][nc] = true;
        emptyExitCol[nr][nc] = exC;
        queue.push([nr, nc]);
      }
    }
  }

  // A remaining pixel (r, c) is exposed if r === H - 1 OR any 4-neighbor is in visitedEmpty!
  const exposed = [];
  for (let r = H - 1; r >= 0; r--) {
    for (let c = 0; c < W; c++) {
      const cell = board[r][c];
      if (cell === null) continue;
      let isExp = false;
      let exitC = c;
      if (r === H - 1) {
        isExp = true;
        exitC = c;
      } else {
        for (const [dr, dc] of dirs) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < H && nc >= 0 && nc < W && visitedEmpty[nr][nc]) {
            isExp = true;
            exitC = emptyExitCol[nr][nc];
            break;
          }
        }
      }
      if (isExp) {
        exposed.push({ r, c, color: cell.color || cell, exitC });
      }
    }
  }

  return exposed;
}

// Merge any tiny stray < 5 pixel color into a close color so no car has capacity < 5
function cleanTinyColors(artLines) {
  const H = artLines.length;
  const W = artLines[0].length;
  const grid = artLines.map((line) => line.split(""));
  const counts = {};
  for (let r = 0; r < H; r++) {
    for (let c = 0; c < W; c++) {
      const ch = grid[r][c];
      counts[ch] = (counts[ch] || 0) + 1;
    }
  }

  const fallbacks = {
    T: "O",
    D: "O",
    N: "K",
    M: "P",
    P: "R",
    R: "O",
    Y: "O",
    E: "L",
    B: "C",
    C: "W",
    W: "C"
  };

  for (const col of Object.keys(counts)) {
    if (counts[col] > 0 && counts[col] < 5) {
      let target = fallbacks[col] || "K";
      if (!counts[target] || counts[target] < 5) {
        target = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
      }
      for (let r = 0; r < H; r++) {
        for (let c = 0; c < W; c++) {
          if (grid[r][c] === col) {
            grid[r][c] = target;
            counts[target]++;
            counts[col]--;
          }
        }
      }
    }
  }

  return { grid, rows: H, cols: W, counts };
}

// Partition a color's total count into authentic 20 and 40 capacity cars (+ exact remainder car like 13, 23, 24)
function splitColorIntoCars(color, totalCount, rng) {
  const cars = [];
  let rem = totalCount;

  while (rem > 0) {
    if (rem >= 55) {
      const cap = rng() < 0.55 ? 40 : 20;
      cars.push({ color, seats: cap });
      rem -= cap;
    } else if (rem > 40) {
      // e.g. 43 -> 20 + 23 (never leaves a tiny 3-seat car!)
      cars.push({ color, seats: 20 });
      cars.push({ color, seats: rem - 20 });
      rem = 0;
    } else if (rem === 40) {
      if (rng() < 0.6) {
        cars.push({ color, seats: 40 });
      } else {
        cars.push({ color, seats: 20 });
        cars.push({ color, seats: 20 });
      }
      rem = 0;
    } else if (rem >= 28) {
      // e.g. 33 -> 20 + 13
      cars.push({ color, seats: 20 });
      cars.push({ color, seats: rem - 20 });
      rem = 0;
    } else {
      // 5..27 -> single car (e.g. 20, 23, 24, 13)
      cars.push({ color, seats: rem });
      rem = 0;
    }
  }

  return cars;
}

// Simulate bottom-up flood-fill clearing to derive causal car sequence
function deriveCausalCarSequence(rawGrid, carPool, rng) {
  const H = rawGrid.length;
  const W = rawGrid[0].length;
  const simBoard = rawGrid.map((row) => [...row]);
  const pool = [...carPool];
  const ordered = [];
  const dock = [];

  const pumpCascade = () => {
    let changed = true;
    while (changed) {
      changed = false;
      const exposed = getExposedPixels(simBoard);
      for (const px of exposed) {
        const car = dock.find((d) => d.color === px.color && d.seats > 0);
        if (car) {
          simBoard[px.r][px.c] = null;
          car.seats--;
          changed = true;
          if (car.seats === 0) {
            dock.splice(dock.indexOf(car), 1);
          }
        }
      }
    }
  };

  while (pool.length > 0) {
    pumpCascade();

    const exposed = getExposedPixels(simBoard);
    const expCounts = {};
    for (const px of exposed) {
      expCounts[px.color] = (expCounts[px.color] || 0) + 1;
    }

    // Count already-docked capacity per color
    const dockedSeats = {};
    for (const d of dock) {
      dockedSeats[d.color] = (dockedSeats[d.color] || 0) + d.seats;
    }

    // Pick best next car from pool: strongly prioritize colors currently exposed on the frontier!
    let bestIdx = 0;
    let bestScore = -Infinity;
    for (let i = 0; i < pool.length; i++) {
      const c = pool[i];
      const netExposed = (expCounts[c.color] || 0) - (dockedSeats[c.color] || 0);
      const isRoundCap = c.seats === 20 || c.seats === 40 ? 18 : 0;
      const fitBonus = netExposed >= c.seats ? 22 : netExposed > 0 ? netExposed * 1.4 : -30;
      const score = netExposed * 16 + fitBonus + isRoundCap + rng() * 1.5;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }

    const picked = pool.splice(bestIdx, 1)[0];
    ordered.push({ ...picked });
    dock.push({ color: picked.color, seats: picked.seats });
  }

  return ordered;
}

// Verify whether a 4-lane car queue is 100% winnable with 5 slots (only tapping lane[k][0]!)
export function canSolveQueuesWith5Slots(rawGrid, laneQueues) {
  const simBoard = rawGrid.map((row) => [...row]);
  const lanes = laneQueues.map((q) => q.map((car) => ({ ...car })));
  const dock = [];
  const MAX_SLOTS = 5;

  const pumpCascade = () => {
    let changed = true;
    while (changed) {
      changed = false;
      const exposed = getExposedPixels(simBoard);
      for (const px of exposed) {
        const car = dock.find((d) => d.color === px.color && d.seats > 0);
        if (car) {
          simBoard[px.r][px.c] = null;
          car.seats--;
          changed = true;
          if (car.seats === 0) {
            dock.splice(dock.indexOf(car), 1);
          }
        }
      }
    }
  };

  let guard = 0;
  while (lanes.some((l) => l.length > 0)) {
    if (++guard > 400) return false;
    pumpCascade();
    if (dock.length >= MAX_SLOTS) return false;

    const exposed = getExposedPixels(simBoard);
    const expCounts = {};
    for (const px of exposed) expCounts[px.color] = (expCounts[px.color] || 0) + 1;
    const dockedSeats = {};
    for (const d of dock) dockedSeats[d.color] = (dockedSeats[d.color] || 0) + d.seats;

    // Evaluate top car (index 0) of each non-empty lane
    let bestLane = -1;
    let bestVal = -Infinity;
    for (let k = 0; k < 4; k++) {
      if (lanes[k].length === 0) continue;
      const top = lanes[k][0];
      const next = lanes[k][1];
      const netExp = (expCounts[top.color] || 0) - (dockedSeats[top.color] || 0);
      const canClearImmediately = netExp >= top.seats ? 50 : 0;
      const nextUnlockVal = next ? Math.max(0, (expCounts[next.color] || 0) - (dockedSeats[next.color] || 0)) * 3.5 : 0;
      const dupPenalty = (dockedSeats[top.color] || 0) > (expCounts[top.color] || 0) ? -35 : 0;
      const val = netExp * 16 + canClearImmediately + nextUnlockVal + dupPenalty;
      if (val > bestVal) {
        bestVal = val;
        bestLane = k;
      }
    }

    if (bestLane === -1) return false;
    const deployed = lanes[bestLane].shift();
    dock.push({ color: deployed.color, seats: deployed.seats });
    pumpCascade();
  }

  pumpCascade();
  const remPixels = simBoard.reduce(
    (sum, row) => sum + row.filter((cell) => cell !== null).length,
    0
  );
  return remPixels === 0 && dock.length === 0;
}

export function buildLevel(levelNum) {
  const cfg = LEVEL_CONFIGS.find((l) => l.id === levelNum) || LEVEL_CONFIGS[0];
  const rng = mulberry32(cfg.seed);

  const { grid: rawGrid, rows, cols, counts } = cleanTinyColors(cfg.art);

  // Build car pool matching exact pixel counts
  const carPool = [];
  for (const col of Object.keys(counts)) {
    if (counts[col] <= 0) continue;
    carPool.push(...splitColorIntoCars(col, counts[col], rng));
  }

  const orderedCars = deriveCausalCarSequence(rawGrid, carPool, rng);

  // Deal cars into 4 vertical columns (lanes 0..3)
  let lanes = [[], [], [], []];
  orderedCars.forEach((car, idx) => {
    lanes[idx % 4].push({
      id: `car-${idx}`,
      color: car.color,
      seats: car.seats,
      maxSeats: car.seats
    });
  });

  // Apply gentle controlled swaps inside lanes ONLY if 5-slot solvability still holds!
  for (let s = 0; s < cfg.swapJitter; s++) {
    const laneIdx = Math.floor(rng() * 4);
    const lane = lanes[laneIdx];
    if (lane.length >= 3) {
      const i = Math.floor(rng() * (lane.length - 1));
      [lane[i], lane[i + 1]] = [lane[i + 1], lane[i]];
      if (!canSolveQueuesWith5Slots(rawGrid, lanes)) {
        // Revert swap if it breaks 0-powerup solvability!
        [lane[i], lane[i + 1]] = [lane[i + 1], lane[i]];
      }
    }
  }

  // Fallback check: if round-robin needed pure causal order without interleaving, verify!
  if (!canSolveQueuesWith5Slots(rawGrid, lanes)) {
    // Spread across lanes in waves of 2 so urgent sequences stay reachable at top
    lanes = [[], [], [], []];
    orderedCars.forEach((car, idx) => {
      const laneIdx = Math.floor(idx / 1) % 4;
      lanes[laneIdx].push({
        id: `car-${idx}`,
        color: car.color,
        seats: car.seats,
        maxSeats: car.seats
      });
    });
  }

  // Build rich board state objects
  let totalBlocks = 0;
  const board = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => {
      totalBlocks++;
      return {
        id: `b-${r}-${c}`,
        r,
        c,
        color: rawGrid[r][c],
        emoji: null,
        emojiTimer: 0
      };
    })
  );

  return {
    config: cfg,
    rawGrid,
    rows,
    cols,
    board,
    totalBlocks,
    lanes
  };
}
