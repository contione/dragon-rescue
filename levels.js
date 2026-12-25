// 消除我最猛 · Pre-verified 16-Level Progressive Difficulty & Frontier Engine
import { LEVELS_DATA } from "./levels_data.js?v=7";

export const PALETTE = {
  K: { id: "K", name: "曜石黑", roof: "#343b4a", body: "#232834", dark: "#12151c" },
  W: { id: "W", name: "奶油白", roof: "#ffffff", body: "#eef2f8", dark: "#bcc7d8" },
  T: { id: "T", name: "暖杏肤", roof: "#f6d4af", body: "#ecc196", dark: "#ba8f65" },
  O: { id: "O", name: "活力橙", roof: "#fc9735", body: "#ee7b15", dark: "#b55404" },
  D: { id: "D", name: "焦糖棕", roof: "#db6a25", body: "#c25314", dark: "#8c3505" },
  N: { id: "N", name: "可可棕", roof: "#9c4b1e", body: "#803811", dark: "#542005" },
  Y: { id: "Y", name: "明媚黄", roof: "#fce04b", body: "#f0c414", dark: "#b89004" },
  R: { id: "R", name: "樱桃红", roof: "#fa4d50", body: "#e3292d", dark: "#a31115" },
  P: { id: "P", name: "蜜桃粉", roof: "#fcb3d2", body: "#f089b5", dark: "#bd5984" },
  M: { id: "M", name: "梦幻紫", roof: "#ba63f7", body: "#9c3ee0", dark: "#6c1da8" },
  L: { id: "L", name: "嫩草绿", roof: "#6ee82e", body: "#4fc914", dark: "#338f05" },
  E: { id: "E", name: "松石青", roof: "#269ba6", body: "#167d87", dark: "#0a5159" },
  C: { id: "C", name: "晴空蓝", roof: "#6ee2f7", body: "#3bc6e6", dark: "#1892b0" },
  B: { id: "B", name: "深海蓝", roof: "#498ef7", body: "#216be0", dark: "#1047a1" }
};

export const LEVEL_CONFIGS = LEVELS_DATA;

// Compute all currently exposed pixel coordinates {r, c, color, exitC} reachable from the bottom open plaza!
export function getExposedPixels(board) {
  const H = board.length;
  const W = board[0].length;
  const visitedEmpty = Array.from({ length: H }, () => Array(W).fill(false));
  const emptyExitCol = Array.from({ length: H }, () => Array(W).fill(-1));
  const queue = [];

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

export function buildLevel(levelNum) {
  const cfg = LEVEL_CONFIGS.find((l) => l.id === levelNum) || LEVEL_CONFIGS[0];
  const rows = cfg.art.length;
  const cols = cfg.art[0].length;

  let totalBlocks = 0;
  const board = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => {
      totalBlocks++;
      return {
        id: `b-${r}-${c}`,
        r,
        c,
        color: cfg.art[r][c]
      };
    })
  );

  const lanes = cfg.lanes.map((lane) =>
    lane.map((car) => ({
      ...car,
      maxSeats: car.seats
    }))
  );

  // Ensure Row 0 never starts hidden as '?'
  for (const lane of lanes) {
    if (lane[0]) lane[0].mystery = false;
  }

  return {
    config: cfg,
    rows,
    cols,
    board,
    totalBlocks,
    laneCount: cfg.laneCount || lanes.length,
    lanes
  };
}
