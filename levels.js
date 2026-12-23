// Color definitions & 12 progressive, guaranteed-solvable levels

export const COLORS = {
  red: {
    id: "red",
    name: "烈焰红",
    emblem: "🔥",
    fill: "#ff5a5f",
    dark: "#c92a2a",
    light: "#ffa8a8",
    cssClass: "c-red"
  },
  blue: {
    id: "blue",
    name: "沧澜蓝",
    emblem: "💧",
    fill: "#339af0",
    dark: "#1864ab",
    light: "#a5d8ff",
    cssClass: "c-blue"
  },
  green: {
    id: "green",
    name: "翡翠绿",
    emblem: "🍃",
    fill: "#20c997",
    dark: "#087f5b",
    light: "#96f2d7",
    cssClass: "c-green"
  },
  yellow: {
    id: "yellow",
    name: "曜金黄",
    emblem: "⚡",
    fill: "#fcc419",
    dark: "#d97706",
    light: "#ffec99",
    cssClass: "c-yellow"
  },
  purple: {
    id: "purple",
    name: "星辉紫",
    emblem: "💎",
    fill: "#9775fa",
    dark: "#5f3dc4",
    light: "#d0bfff",
    cssClass: "c-purple"
  },
  pink: {
    id: "pink",
    name: "樱霞粉",
    emblem: "🌸",
    fill: "#f06595",
    dark: "#a61e4d",
    light: "#fcc2d7",
    cssClass: "c-pink"
  }
};

export const DIR_ARROWS = {
  up: "↑",
  down: "↓",
  left: "←",
  right: "→"
};

// Seeded PRNG so every level layout is consistent across retries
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

export const LEVEL_CONFIGS = [
  {
    id: 1,
    name: "初入龙谷",
    tag: "新手教学",
    colors: ["red", "blue", "green"],
    rows: 3,
    cols: 4,
    cannonAmmo: [4, 4, 6],
    dragonSpeed: 0.0155,
    dirMode: "up_only",
    mysteryRatio: 0,
    frozenCount: 0,
    tunnelCount: 0,
    armorRatio: 0,
    runRange: [3, 5],
    seed: 101
  },
  {
    id: 2,
    name: "四色防线",
    tag: "轻松热身",
    colors: ["red", "blue", "green", "yellow"],
    rows: 4,
    cols: 4,
    cannonAmmo: [4, 6, 6],
    dragonSpeed: 0.017,
    dirMode: "up_side",
    mysteryRatio: 0,
    frozenCount: 0,
    tunnelCount: 0,
    armorRatio: 0,
    runRange: [3, 5],
    seed: 202
  },
  {
    id: 3,
    name: "交叉炮阵",
    tag: "方向解谜",
    colors: ["red", "blue", "green", "yellow"],
    rows: 4,
    cols: 4,
    cannonAmmo: [4, 6, 6],
    dragonSpeed: 0.0185,
    dirMode: "four_way",
    mysteryRatio: 0,
    frozenCount: 0,
    tunnelCount: 0,
    armorRatio: 0,
    runRange: [3, 6],
    seed: 303
  },
  {
    id: 4,
    name: "五彩巨龙",
    tag: "五色进阶",
    colors: ["red", "blue", "green", "yellow", "purple"],
    rows: 4,
    cols: 5,
    cannonAmmo: [4, 6, 6],
    dragonSpeed: 0.0195,
    dirMode: "four_way",
    mysteryRatio: 0,
    frozenCount: 0,
    tunnelCount: 0,
    armorRatio: 0,
    runRange: [3, 6],
    seed: 404
  },
  {
    id: 5,
    name: "迷雾炮台",
    tag: "盲盒解锁",
    colors: ["red", "blue", "green", "yellow", "purple"],
    rows: 4,
    cols: 5,
    cannonAmmo: [4, 6, 8],
    dragonSpeed: 0.0205,
    dirMode: "four_way",
    mysteryRatio: 0.25,
    frozenCount: 0,
    tunnelCount: 0,
    armorRatio: 0,
    runRange: [4, 6],
    seed: 505
  },
  {
    id: 6,
    name: "重甲来袭",
    tag: "双层龙鳞",
    colors: ["red", "blue", "green", "yellow", "purple"],
    rows: 4,
    cols: 5,
    cannonAmmo: [6, 6, 8],
    dragonSpeed: 0.021,
    dirMode: "four_way",
    mysteryRatio: 0.22,
    frozenCount: 0,
    tunnelCount: 0,
    armorRatio: 0.22,
    runRange: [4, 7],
    seed: 606
  },
  {
    id: 7,
    name: "暗道伏兵",
    tag: "隧道产炮",
    colors: ["red", "blue", "green", "yellow", "purple"],
    rows: 4,
    cols: 5,
    cannonAmmo: [6, 6, 8],
    dragonSpeed: 0.022,
    dirMode: "four_way",
    mysteryRatio: 0.2,
    frozenCount: 0,
    tunnelCount: 1,
    armorRatio: 0.18,
    runRange: [4, 7],
    seed: 707
  },
  {
    id: 8,
    name: "霜火交锋",
    tag: "冰封炮台",
    colors: ["red", "blue", "green", "yellow", "purple", "pink"],
    rows: 4,
    cols: 5,
    cannonAmmo: [6, 6, 8],
    dragonSpeed: 0.0225,
    dirMode: "four_way",
    mysteryRatio: 0.2,
    frozenCount: 2,
    tunnelCount: 1,
    armorRatio: 0.2,
    runRange: [4, 7],
    seed: 808
  },
  {
    id: 9,
    name: "双洞齐发",
    tag: "高能挑战",
    colors: ["red", "blue", "green", "yellow", "purple", "pink"],
    rows: 4,
    cols: 5,
    cannonAmmo: [6, 8, 8],
    dragonSpeed: 0.0235,
    dirMode: "four_way",
    mysteryRatio: 0.25,
    frozenCount: 2,
    tunnelCount: 2,
    armorRatio: 0.24,
    runRange: [4, 8],
    seed: 909
  },
  {
    id: 10,
    name: "冰封要塞",
    tag: "烧脑策略",
    colors: ["red", "blue", "green", "yellow", "purple", "pink"],
    rows: 5,
    cols: 5,
    cannonAmmo: [6, 8, 8],
    dragonSpeed: 0.024,
    dirMode: "four_way",
    mysteryRatio: 0.28,
    frozenCount: 3,
    tunnelCount: 2,
    armorRatio: 0.28,
    runRange: [4, 8],
    seed: 1010
  },
  {
    id: 11,
    name: "深渊红龙",
    tag: "极速压迫",
    colors: ["red", "blue", "green", "yellow", "purple", "pink"],
    rows: 5,
    cols: 5,
    cannonAmmo: [6, 8, 10],
    dragonSpeed: 0.0255,
    dirMode: "four_way",
    mysteryRatio: 0.3,
    frozenCount: 3,
    tunnelCount: 2,
    armorRatio: 0.32,
    runRange: [5, 8],
    seed: 1111
  },
  {
    id: 12,
    name: "终极龙王",
    tag: "BOSS 决战",
    colors: ["red", "blue", "green", "yellow", "purple", "pink"],
    rows: 5,
    cols: 5,
    cannonAmmo: [8, 8, 10],
    dragonSpeed: 0.0268,
    dirMode: "four_way",
    mysteryRatio: 0.32,
    frozenCount: 4,
    tunnelCount: 2,
    armorRatio: 0.38,
    runRange: [5, 9],
    seed: 1212
  }
];

// Assign guaranteed-acyclic exit directions so no deadlock cycle can ever happen
function assignAcyclicDirection(r, c, rows, cols, mode, rng) {
  if (mode === "up_only") return "up";
  if (mode === "up_side") {
    if (r === 0) return "up";
    if (c === 0) return rng() < 0.65 ? "left" : "up";
    if (c === cols - 1) return rng() < 0.65 ? "right" : "up";
    return "up";
  }

  // Four-way guaranteed-acyclic quadrants:
  // Top half prefers up / left / right; bottom half prefers down / left / right
  // By strictly pointing away from the center cross, no cycle can form!
  const midR = (rows - 1) / 2;
  const midC = (cols - 1) / 2;
  const choices = [];
  if (r <= midR) choices.push("up");
  if (r > midR) choices.push("down");
  if (c < midC) choices.push("left");
  if (c > midC) choices.push("right");
  if (choices.length === 0) choices.push("up");
  return choices[Math.floor(rng() * choices.length)];
}

export function buildLevel(levelNumber) {
  const cfg = LEVEL_CONFIGS.find((l) => l.id === levelNumber) || LEVEL_CONFIGS[0];
  const rng = mulberry32(cfg.seed);

  const totalCells = cfg.rows * cfg.cols;
  const tunnelSlots = cfg.tunnelCount;
  const boardCannonSlots = totalCells - tunnelSlots;

  // Reserve 2 extra cannons per tunnel
  const tunnelExtra = tunnelSlots * 2;
  const totalCannons = boardCannonSlots + tunnelExtra;

  // 1. Create cannon list with balanced colors and ammo
  const cannons = [];
  const colorTotals = {};
  cfg.colors.forEach((c) => (colorTotals[c] = 0));

  for (let i = 0; i < totalCannons; i++) {
    const color = cfg.colors[i % cfg.colors.length];
    const ammo = cfg.cannonAmmo[Math.floor(rng() * cfg.cannonAmmo.length)];
    cannons.push({
      id: `c-${i}`,
      color,
      ammo,
      maxAmmo: ammo,
      dir: "up",
      mystery: false,
      frozen: 0
    });
    colorTotals[color] += ammo;
  }

  // Shuffle cannon order slightly while keeping early colors accessible
  for (let i = cannons.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [cannons[i], cannons[j]] = [cannons[j], cannons[i]];
  }

  // 2. Build Dragon Segments whose total HP per color matches colorTotals EXACTLY
  const segments = [];
  const remainingHits = { ...colorTotals };
  let lastColor = null;

  while (true) {
    const available = cfg.colors.filter((c) => remainingHits[c] > 0);
    if (available.length === 0) break;

    let candidates = available.filter((c) => c !== lastColor);
    if (candidates.length === 0) candidates = available;

    // Slightly favor colors with more remaining hits for smooth pacing
    candidates.sort((a, b) => remainingHits[b] - remainingHits[a]);
    const pickPool = candidates.slice(0, Math.min(3, candidates.length));
    const color = pickPool[Math.floor(rng() * pickPool.length)];
    lastColor = color;

    const minRun = cfg.runRange[0];
    const maxRun = cfg.runRange[1];
    const targetHits = Math.min(
      remainingHits[color],
      minRun + Math.floor(rng() * (maxRun - minRun + 1))
    );

    let hitsLeft = targetHits;
    while (hitsLeft > 0) {
      const canArmor = hitsLeft >= 2 && cfg.armorRatio > 0 && rng() < cfg.armorRatio;
      const hp = canArmor ? 2 : 1;
      segments.push({
        id: `seg-${segments.length}`,
        color,
        hp,
        maxHp: hp,
        hitFlash: 0
      });
      hitsLeft -= hp;
      remainingHits[color] -= hp;
    }
  }

  // 3. Place tunnels on interior bottom/middle cells (so they spawn upward into a cell)
  const grid = Array.from({ length: cfg.rows }, () => Array(cfg.cols).fill(null));
  const tunnelCoords = [];

  if (tunnelSlots >= 1) {
    tunnelCoords.push({ r: cfg.rows - 1, c: Math.floor(cfg.cols / 2) });
  }
  if (tunnelSlots >= 2) {
    tunnelCoords.push({ r: cfg.rows - 1, c: 0 });
  }

  let cannonCursor = 0;
  for (const tc of tunnelCoords) {
    const queue = [];
    for (let k = 0; k < 2; k++) {
      const item = cannons[cannonCursor++];
      item.dir = "up";
      queue.push(item);
    }
    grid[tc.r][tc.c] = {
      type: "tunnel",
      id: `tunnel-${tc.r}-${tc.c}`,
      spawnDir: "up",
      queue
    };
  }

  // 4. Prioritize placing the dragon's first 2 colors on the outer edge (immediately clickable!)
  const frontColors = [];
  for (const seg of segments) {
    if (!frontColors.includes(seg.color)) frontColors.push(seg.color);
    if (frontColors.length >= 2) break;
  }

  const remainingCannons = cannons.slice(cannonCursor);

  // Pull one cannon of each frontColor to the top row
  const priorityCannons = [];
  for (const fc of frontColors) {
    const idx = remainingCannons.findIndex((c) => c.color === fc);
    if (idx !== -1) {
      priorityCannons.push(remainingCannons.splice(idx, 1)[0]);
    }
  }

  const cells = [];
  for (let r = 0; r < cfg.rows; r++) {
    for (let c = 0; c < cfg.cols; c++) {
      if (!grid[r][c]) cells.push({ r, c });
    }
  }

  // Place priority cannons in row 0 (facing up, unblocked!)
  let placedIdx = 0;
  for (const pc of priorityCannons) {
    const cell = cells[placedIdx++];
    pc.dir = "up";
    grid[cell.r][cell.c] = { type: "cannon", ...pc };
  }

  // Place remaining cannons
  for (let i = placedIdx; i < cells.length; i++) {
    const { r, c } = cells[i];
    const item = remainingCannons[i - placedIdx];
    if (!item) continue;
    item.dir = assignAcyclicDirection(r, c, cfg.rows, cfg.cols, cfg.dirMode, rng);
    // Avoid pointing directly into a tunnel cell on the same row/col
    const blockedByTunnel = tunnelCoords.some((t) => {
      if (item.dir === "down" && t.c === c && t.r > r) return true;
      if (item.dir === "up" && t.c === c && t.r < r) return true;
      if (item.dir === "left" && t.r === r && t.c < c) return true;
      if (item.dir === "right" && t.r === r && t.c > c) return true;
      return false;
    });
    if (blockedByTunnel) {
      item.dir = r <= (cfg.rows - 1) / 2 ? "up" : c < cfg.cols / 2 ? "left" : "right";
    }
    grid[r][c] = { type: "cannon", ...item };
  }

  // 5. Apply Mystery (?) to inner/lower cannons (never on row 0 priority cannons)
  if (cfg.mysteryRatio > 0) {
    for (let r = 1; r < cfg.rows; r++) {
      for (let c = 0; c < cfg.cols; c++) {
        const cell = grid[r][c];
        if (cell && cell.type === "cannon" && rng() < cfg.mysteryRatio) {
          cell.mystery = true;
        }
      }
    }
  }

  // 6. Apply Frozen ice locks to non-row-0 cannons
  if (cfg.frozenCount > 0) {
    const candidates = [];
    for (let r = 1; r < cfg.rows; r++) {
      for (let c = 0; c < cfg.cols; c++) {
        const cell = grid[r][c];
        if (cell && cell.type === "cannon") candidates.push(cell);
      }
    }
    for (let i = 0; i < Math.min(cfg.frozenCount, candidates.length); i++) {
      const pick = candidates.splice(Math.floor(rng() * candidates.length), 1)[0];
      pick.frozen = 2; // Melts after 2 other cannons deploy
    }
  }

  return {
    config: cfg,
    rows: cfg.rows,
    cols: cfg.cols,
    grid,
    segments,
    totalHits: segments.reduce((sum, s) => sum + s.hp, 0),
    totalSegments: segments.length
  };
}
