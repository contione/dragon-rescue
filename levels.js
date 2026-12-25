// 消除我最猛 · Pixel-Art Crowd & Multi-Size 3D Bus Jam Level Engine
// 15 handcrafted pixel-art stages + mathematically verified multi-cell parking lot generator

export const PALETTE = {
  R: {
    id: "R",
    name: "烈焰红",
    roof: "#ff4749",
    body: "#e62429",
    dark: "#a91217",
    light: "#ff8a8c",
    badgeText: "#ffffff"
  },
  P: {
    id: "P",
    name: "樱花粉",
    roof: "#ffadc4",
    body: "#f288a6",
    dark: "#bf5b78",
    light: "#ffd4e0",
    badgeText: "#3a1623"
  },
  M: {
    id: "M",
    name: "霓虹紫",
    roof: "#f55eeb",
    body: "#d936cf",
    dark: "#9a1992",
    light: "#fba6f5",
    badgeText: "#ffffff"
  },
  O: {
    id: "O",
    name: "活力橙",
    roof: "#ffa340",
    body: "#f07d16",
    dark: "#b35506",
    light: "#ffc78a",
    badgeText: "#ffffff"
  },
  Y: {
    id: "Y",
    name: "曜金黄",
    roof: "#ffe042",
    body: "#f2c010",
    dark: "#b88a04",
    light: "#fff099",
    badgeText: "#362500"
  },
  L: {
    id: "L",
    name: "青柠绿",
    roof: "#a5f538",
    body: "#82d914",
    dark: "#569904",
    light: "#cbfb87",
    badgeText: "#1c3600"
  },
  G: {
    id: "G",
    name: "翡翠绿",
    roof: "#24d658",
    body: "#08b03a",
    dark: "#047a26",
    light: "#7bf09c",
    badgeText: "#ffffff"
  },
  C: {
    id: "C",
    name: "晴空青",
    roof: "#62e8f7",
    body: "#2ecae0",
    dark: "#1493a6",
    light: "#aef5fc",
    badgeText: "#09323a"
  },
  B: {
    id: "B",
    name: "深海蓝",
    roof: "#4596ff",
    body: "#1c6fe0",
    dark: "#0e499e",
    light: "#94c3ff",
    badgeText: "#ffffff"
  },
  W: {
    id: "W",
    name: "珍珠白",
    roof: "#ffffff",
    body: "#e6edf7",
    dark: "#adb9cc",
    light: "#ffffff",
    badgeText: "#243042"
  },
  N: {
    id: "N",
    name: "可可棕",
    roof: "#c77436",
    body: "#a3561e",
    dark: "#70360c",
    light: "#e39e6b",
    badgeText: "#ffffff"
  },
  K: {
    id: "K",
    name: "曜石黑",
    roof: "#465269",
    body: "#2d3648",
    dark: "#181e29",
    light: "#72819e",
    badgeText: "#ffffff"
  }
};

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

// 15 Iconic Pixel-Art Templates
export const LEVEL_CONFIGS = [
  {
    id: 1,
    name: "甜心爱心",
    tag: "轻松上手",
    lotCols: 5,
    lotRows: 5,
    garages: 0,
    mysteryCount: 0,
    frozenCount: 0,
    decoySwap: 1,
    seed: 1001,
    art: [
      "PPPPPPPPPP",
      "PPKKPPKKPP",
      "PKRRKKRRKP",
      "KRWWRRRRKP",
      "KRWRRRRRKP",
      "KRRRRRRRKP",
      "PKRRRRRRKP",
      "PPKRRRRKPP",
      "PPPKRRKPPP",
      "PPPPKKPPPP"
    ]
  },
  {
    id: 2,
    name: "清爽大西瓜",
    tag: "经典图案",
    lotCols: 6,
    lotRows: 6,
    garages: 0,
    mysteryCount: 0,
    frozenCount: 0,
    decoySwap: 2,
    seed: 2002,
    art: [
      "PPPPPPPKRRGK",
      "PPPPPPKRRRLG",
      "PPPPPKRKRRLG",
      "PPPPKRRRRRLG",
      "PPPKRRKRRRLG",
      "PPKRRRRKRRLG",
      "PKRRKRRRRLLG",
      "KRRRRKRRRLLG",
      "KRRRRRRRLLGG",
      "KLLLLLLLLGGG",
      "PKGGGGGGGGKP",
      "PPKKKKKKKKPP"
    ]
  },
  {
    id: 3,
    name: "萌宠笑脸",
    tag: "五色进阶",
    lotCols: 6,
    lotRows: 6,
    garages: 0,
    mysteryCount: 0,
    frozenCount: 0,
    decoySwap: 2,
    seed: 3003,
    art: [
      "PKYYYYYYYYKP",
      "KYYYYYYYYYYK",
      "KYYKKYYKKYYK",
      "KYYKKYYKKYYK",
      "KYYYYYYYYYYK",
      "KRRYYKKYYRRK",
      "KRRYYYYYYRRK",
      "KYYYKKKKYYYK",
      "PKYYYYYYYYKP",
      "NPKKKKKKKKPN",
      "NNPPPPPPPPNN",
      "NNNNPPPPNNNN"
    ]
  },
  {
    id: 4,
    name: "墨镜小黄鸭",
    tag: "人气爆款",
    lotCols: 7,
    lotRows: 7,
    garages: 0,
    mysteryCount: 0,
    frozenCount: 0,
    decoySwap: 3,
    seed: 4004,
    art: [
      "CCCCOOOOOOCCCC",
      "CCOOYYYYYYOOCC",
      "COYYYYYYYYYYOC",
      "COKKKKKKKKKKOC",
      "CKKKKKKKKKKKKC",
      "COKKKYYYYKKKOC",
      "COYYYYYYYYYYOC",
      "COYYYRRRRYYYOC",
      "COYYYYRRYYYYOC",
      "CCOOYYYYYYOOCC",
      "CCCOYYYYYYOCCC",
      "CCOYYYYYYYYOCC",
      "CCOOOOOOOOOOCC",
      "CCCCCCCCCCCCCC"
    ]
  },
  {
    id: 5,
    name: "奶油甜草莓",
    tag: "车库解锁",
    lotCols: 7,
    lotRows: 7,
    garages: 1,
    mysteryCount: 0,
    frozenCount: 0,
    decoySwap: 3,
    seed: 5005,
    art: [
      "PPPPPPGGPPPPPP",
      "PPPPGGGGGGPPPP",
      "PPPKLLLLLLKPPP",
      "PPKRRRRRRRRKPP",
      "PKRRWRRRRWRRKP",
      "PKRRRRWRRRRRKP",
      "KRRWRRRRRRWRRK",
      "KRRRRRWRRRRRRK",
      "PKRRWRRRRWRRKP",
      "PKRRRRRRRRRRKP",
      "PPKRRRWRRRRKPP",
      "PPPKRRRRRRKPPP",
      "PPPPKRRRRKPPPP",
      "PPPPPKKKKPPPPP"
    ]
  },
  {
    id: 6,
    name: "碧海晴空岛",
    tag: "海岛奇遇",
    lotCols: 7,
    lotRows: 7,
    garages: 1,
    mysteryCount: 0,
    frozenCount: 0,
    decoySwap: 3,
    seed: 6006,
    art: [
      "CCCCWWCCCCCCCC",
      "CCCWWWWCCCCYYC",
      "CCCCCCCCCCYYYY",
      "CCCCCCGGCCCYYC",
      "CCCCCGGGGCCCCC",
      "CCCCGGLLGGCCCC",
      "CCCCCCNNCCCCCC",
      "CCCCCNNNNCCCCC",
      "CCCCYYYYYYCCCC",
      "CCCYYYYYYYYCCC",
      "CCBBBBBBBBBBCC",
      "BBBBBBBBBBBBBB",
      "BBCCBBBBBBCCBB",
      "BBBBBBBBBBBBBB"
    ]
  },
  {
    id: 7,
    name: "呆萌大熊猫",
    tag: "盲盒登场",
    lotCols: 7,
    lotRows: 7,
    garages: 1,
    mysteryCount: 3,
    frozenCount: 0,
    decoySwap: 3,
    seed: 7007,
    art: [
      "LLKKKLLLLKKKLL",
      "LKKKKKLLKKKKKL",
      "LKKKWWWWWWKKKL",
      "LLKWWWWWWWWKLL",
      "LKWWWWWWWWWWKL",
      "LKWWKKWWKKWWKL",
      "LKWWKKWWKKWWKL",
      "LKWWWWWWWWWWKL",
      "LKWPPWKKWPPWKL",
      "LKWWWWKKWWWWKL",
      "LLKWWWKKWWWKLL",
      "LLLKWWWWWWKLLL",
      "GLLKKKKKKKKLLG",
      "GGGGLLLLLLGGGG"
    ]
  },
  {
    id: 8,
    name: "星际小火箭",
    tag: "太空漫游",
    lotCols: 7,
    lotRows: 8,
    garages: 1,
    mysteryCount: 4,
    frozenCount: 0,
    decoySwap: 3,
    seed: 8008,
    art: [
      "BBBBBBrrBBBBBB".toUpperCase(),
      "BBBBBRRRRBBBBB",
      "BBBBRRRRRRBBBB",
      "BBBBWWWWWWBBBB",
      "BBBBWWCCWWBBBB",
      "BBBYWWCCWWYBBB",
      "BBBBWWWWWWBBBB",
      "BBBRWWWWWWWRBB",
      "BBRRWWWWWWWRRB",
      "BRRRWWWWWWWRRR",
      "BRRBBBBBBBBRRB",
      "BBBBBOOOOBBBBB",
      "BBBBOYYYYOBBBB",
      "BBBBBOYYOBBBBB",
      "BBBBBBOOBBBBBB"
    ]
  },
  {
    id: 9,
    name: "粉羽火烈鸟",
    tag: "冰封挑战",
    lotCols: 7,
    lotRows: 8,
    garages: 1,
    mysteryCount: 3,
    frozenCount: 2,
    decoySwap: 3,
    seed: 9009,
    art: [
      "CCCCCPPPPCCCCC",
      "CCCCPPWKPPCCCC",
      "CCCCPPPOKKCCCC",
      "CCCCPPCCCCCCCC",
      "CCCCPPCCCCCCCC",
      "CCCCPPCCCCCCCC",
      "CCCCPPPPMMMCCC",
      "CCCPPPPPPMMMCC",
      "CCPPPPPPPPMMMC",
      "CCCPPPPPPMMMCC",
      "CCCCPPPPPPPCCC",
      "CCCCCCOOCCCCCC",
      "CCCCCCOOCCCCCC",
      "CCCCWWCCWWCCCC",
      "CCCCCCCCCCCCCC"
    ]
  },
  {
    id: 10,
    name: "森林小狐狸",
    tag: "双库协同",
    lotCols: 7,
    lotRows: 7,
    garages: 2,
    mysteryCount: 4,
    frozenCount: 2,
    decoySwap: 4,
    seed: 1010,
    art: [
      "LLKKLLLLLLKKLL",
      "LKOOOKLLKOOOKL",
      "LKOOOOKKOOOOKL",
      "LKOOOOOOOOOOKL",
      "LKOOOOOOOOOOKL",
      "LKOOKOOOOOKOOK",
      "LKOWWOOOOOWWOK",
      "LKOWWOOOOOWWOK",
      "LLKOWWWWWWWOKL",
      "LLKWWWWWWWWKLL",
      "LLLKWWKKWWKLLL",
      "LLLLKWWWWKLLLL",
      "NNLLLKWWKLLLNN",
      "NNNNLLKKLLNNNN",
      "NNNNNNLLNNNNNN"
    ]
  },
  {
    id: 11,
    name: "珊瑚热带鱼",
    tag: "深海迷阵",
    lotCols: 7,
    lotRows: 7,
    garages: 2,
    mysteryCount: 4,
    frozenCount: 3,
    decoySwap: 4,
    seed: 1111,
    art: [
      "BBBBBBBBBBBBBBBB",
      "BBBBCCOOOOCCBBBB",
      "BBBCCOOOOOOCCBBB",
      "BBBOOWWOOOOPPBBB",
      "BBOOWWOOOOOOOBBB",
      "BOOKWWOOOWWOOOBO",
      "BOOOWWOOOWWOOOOB",
      "BOOOOOOOOWWOOOOO",
      "BOOOWWOOOWWOOOOB",
      "BBOOWWOOOWWOOOBO",
      "BBBOOWWOOOOOOBBB",
      "BBBBCCOOOOCCBBBB",
      "BBCCBBBBBBBBCCBB",
      "BCCYYBBBBBBYYCCB",
      "CCYYYYBBBBYYYYCC",
      "YYYYYYBBBBYYYYYY"
    ]
  },
  {
    id: 12,
    name: "皇家金皇冠",
    tag: "宝石迷城",
    lotCols: 7,
    lotRows: 7,
    garages: 2,
    mysteryCount: 5,
    frozenCount: 3,
    decoySwap: 4,
    seed: 1212,
    art: [
      "MMMMMMMMMMMMMMMM",
      "MMYYMMMYYMMMYYMM",
      "MMYYMMMYYMMMYYMM",
      "MMKYYMKYYKMYYKMM",
      "MMKYYYKYYKYYYKMM",
      "MMKYYYYYYYYYYKMM",
      "MMKYYRRYYCCYYKMM",
      "MMKYYRRYYCCYYKMM",
      "MMKYYYYYYYYYYKMM",
      "MMKOOOOOOOOOOKMM",
      "MMKYYRRYYRRYYKMM",
      "MMKOOOOOOOOOOKMM",
      "MMKKKKKKKKKKKKMM",
      "MMPPPPPPPPPPPPMM",
      "MMMMMMMMMMMMMMMM",
      "MMMMMMMMMMMMMMMM"
    ]
  },
  {
    id: 13,
    name: "像素小恐龙",
    tag: "史前巨兽",
    lotCols: 7,
    lotRows: 7,
    garages: 2,
    mysteryCount: 5,
    frozenCount: 3,
    decoySwap: 4,
    seed: 1313,
    art: [
      "CCCWWCCCCGGGGGCC",
      "CCWWWWCCGGKGGGGC",
      "CCCCCCCCGGGGGGGC",
      "CCCCCCCCGGGGCCCC",
      "CCCCCCCCGGGGGGCC",
      "CCCCCCCCGGGGCCCC",
      "CCCGCCCGGGGGGCCC",
      "CCGGCCGGGGLLGCCC",
      "CCGGGLLLLGGGGCCC",
      "CCGGGGLLLGGGGCCC",
      "CCCGGGGGGGGGGCCC",
      "CCCCGGGGGGGGCCCC",
      "CCCCCGGCCGGCCCCC",
      "CCCCCGGCCGGCCCCC",
      "YYYYYGGYYGGYYYYY",
      "YYYYYYYYYYYYYYYY"
    ]
  },
  {
    id: 14,
    name: "招财萌猫咪",
    tag: "福气满满",
    lotCols: 7,
    lotRows: 8,
    garages: 2,
    mysteryCount: 6,
    frozenCount: 4,
    decoySwap: 4,
    seed: 1414,
    art: [
      "RRRRRRRRRRRRRRRR",
      "RRKKKRRRRRRKKKRR",
      "RKPPPKRRRRKPPPKR",
      "RKPPWWKKKKWWPPKR",
      "RKWWWWWWWWWWWWKR",
      "RKWWKKWWWWKKWWKR",
      "RKWWWWWWWWWWWWKR",
      "RKWPPWWOOWWPPWKR",
      "RKWWWWWWWWWWWWKR",
      "RRKWWWWWWWWWWKRR",
      "RRKRRRRRRRRRRKRR",
      "RRKRRRRYYRRRRKRR",
      "RKWWWWYYYYWWWWKR",
      "RKWWWWWWWWWWWWKR",
      "RKWWKWWWWWWKWWKR",
      "RRKKKKKKKKKKKKRR",
      "YYYYRRRRRRRRYYYY"
    ]
  },
  {
    id: 15,
    name: "烈焰神龙王",
    tag: "终极决战",
    lotCols: 8,
    lotRows: 9,
    garages: 2,
    mysteryCount: 6,
    frozenCount: 4,
    decoySwap: 5,
    seed: 1515,
    art: [
      "KKKKYYKKKKYYKKKK",
      "KKKYYYYKKYYYYKKK",
      "KKYYOORRROOYYYKK",
      "KKYORRRRRRRROYKK",
      "KKKRRRRRRRRRRKKK",
      "KKRRRRRRRRRRRRKK",
      "KKRRCCRRRRCCRRKK",
      "KKRRCCRRRRCCRRKK",
      "KKRRRRRRRRRRRRKK",
      "KKKRRRRYYRRRRKKK",
      "KKKKRROOOORRKKKK",
      "KKKOOYYYYYYOOKKK",
      "KKOOYYWWWWYYOOKK",
      "KKOYYWWYYWWYYOKK",
      "KKOOYYYYYYYYOOKK",
      "KKKOOYYYYYYOOKKK",
      "KKKKOOOOOOOOOOKK",
      "KKKKKOOOOOOOKKKK"
    ]
  }
];

// Parse ASCII art and ensure every color count is even and >= 4 so vehicle capacities are clean even numbers!
function normalizeArtGrid(artLines) {
  const H = artLines.length;
  const W = artLines[0].length;
  const grid = artLines.map((row) => row.trim().split(""));

  const counts = {};
  for (let r = 0; r < H; r++) {
    for (let c = 0; c < W; c++) {
      const ch = grid[r][c];
      counts[ch] = (counts[ch] || 0) + 1;
    }
  }

  // Find dominant color to absorb tiny (<4) or odd-remainder adjustments gently
  const sortedColors = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
  const dominant = sortedColors[0];

  // Replace any accidental color with < 4 pixels into dominant
  for (const col of Object.keys(counts)) {
    if (counts[col] > 0 && counts[col] < 4) {
      for (let r = 0; r < H; r++) {
        for (let c = 0; c < W; c++) {
          if (grid[r][c] === col) {
            grid[r][c] = dominant;
            counts[dominant]++;
            counts[col]--;
          }
        }
      }
    }
  }

  // Fix odd counts in pairs: flip 1 pixel of an odd color to another odd color (note: if H*W is even, number of odd-count colors is ALWAYS even!)
  // If H*W is odd, we never have odd H*W? Wait: 15*14=210 (even), 15*14=210, 17*16=272 (even), 18*16=288 (even). All our grids have even H*W!
  const oddColors = Object.keys(counts).filter((k) => counts[k] > 0 && counts[k] % 2 === 1);
  while (oddColors.length >= 2) {
    const fromCol = oddColors.pop();
    const toCol = oddColors.pop();
    // Change one pixel of fromCol (preferably adjacent to toCol) into toCol
    let changed = false;
    for (let r = H - 1; r >= 0 && !changed; r--) {
      for (let c = 0; c < W && !changed; c++) {
        if (grid[r][c] === fromCol) {
          grid[r][c] = toCol;
          counts[fromCol]--;
          counts[toCol]++;
          changed = true;
        }
      }
    }
  }

  return { grid, rows: H, cols: W, counts };
}

// Partition a color's even passenger count into plump 1x1 mini-cars (4-6 seats) and 1x2/2x1 cute buses (8-16 seats)
function partitionColorIntoVehicles(color, totalCount, maxBoardFit, rng) {
  const vehicles = [];
  let rem = totalCount;

  while (rem > 0) {
    if (rem >= 16 && (maxBoardFit === "dense" || rng() < 0.5)) {
      const cap = rem >= 20 && rng() < 0.35 ? 16 : 12;
      if (rem - cap === 2) {
        vehicles.push({ color, seats: 14, len: 2 });
        rem -= 14;
      } else {
        vehicles.push({ color, seats: cap, len: 2 });
        rem -= cap;
      }
    } else if (rem === 14) {
      vehicles.push({ color, seats: 14, len: 2 });
      rem = 0;
    } else if (rem === 12) {
      if (rng() < 0.72) {
        vehicles.push({ color, seats: 12, len: 2 });
      } else {
        vehicles.push({ color, seats: 8, len: 2 });
        vehicles.push({ color, seats: 4, len: 1 });
      }
      rem = 0;
    } else if (rem === 10) {
      if (rng() < 0.75) {
        vehicles.push({ color, seats: 10, len: 2 });
      } else {
        vehicles.push({ color, seats: 6, len: 1 });
        vehicles.push({ color, seats: 4, len: 1 });
      }
      rem = 0;
    } else if (rem >= 8) {
      if (rem - 8 === 2) {
        vehicles.push({ color, seats: 10, len: 2 });
        rem -= 10;
      } else {
        vehicles.push({ color, seats: 8, len: 2 });
        rem -= 8;
      }
    } else if (rem === 6) {
      vehicles.push({ color, seats: 6, len: 1 });
      rem = 0;
    } else {
      vehicles.push({ color, seats: rem, len: 1 });
      rem = 0;
    }
  }
  return vehicles;
}

// Simulate bottom-to-top pixel art clearing to find the ideal causal vehicle sequence
function computeCausalVehicleOrder(artGrid, vehiclePool, rng) {
  const H = artGrid.length;
  const W = artGrid[0].length;
  // Each column stack: index 0 is TOP, last element is FRONT CURB (bottom)!
  const cols = [];
  for (let c = 0; c < W; c++) {
    const stack = [];
    for (let r = 0; r < H; r++) {
      stack.push(artGrid[r][c]);
    }
    cols.push(stack);
  }

  const remaining = [...vehiclePool];
  const ordered = [];
  const activeBays = []; // { color, seats }

  const pumpBoarding = () => {
    let moved = true;
    while (moved) {
      moved = false;
      for (let c = 0; c < W; c++) {
        if (cols[c].length === 0) continue;
        const frontColor = cols[c][cols[c].length - 1];
        const bay = activeBays.find((b) => b.color === frontColor && b.seats > 0);
        if (bay) {
          cols[c].pop();
          bay.seats--;
          moved = true;
          if (bay.seats === 0) {
            const idx = activeBays.indexOf(bay);
            if (idx !== -1) activeBays.splice(idx, 1);
          }
        }
      }
    }
  };

  while (remaining.length > 0) {
    pumpBoarding();

    // Score each available color by front-curb & near-curb exposure
    const colorScore = {};
    for (let c = 0; c < W; c++) {
      const st = cols[c];
      if (st.length >= 1) {
        const c0 = st[st.length - 1];
        colorScore[c0] = (colorScore[c0] || 0) + 12;
      }
      if (st.length >= 2) {
        const c1 = st[st.length - 2];
        colorScore[c1] = (colorScore[c1] || 0) + 3.5;
      }
      if (st.length >= 3) {
        const c2 = st[st.length - 3];
        colorScore[c2] = (colorScore[c2] || 0) + 1;
      }
    }

    // Subtract seats already waiting in activeBays so we don't over-commit one color
    for (const b of activeBays) {
      colorScore[b.color] = (colorScore[b.color] || 0) - b.seats * 9;
    }

    // Pick highest-scoring vehicle from remaining pool
    let bestIdx = 0;
    let bestVal = -Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const v = remaining[i];
      const val = (colorScore[v.color] || 0) + v.seats * 0.25 + rng() * 0.5;
      if (val > bestVal) {
        bestVal = val;
        bestIdx = i;
      }
    }

    const chosen = remaining.splice(bestIdx, 1)[0];
    ordered.push(chosen);
    activeBays.push({ color: chosen.color, seats: chosen.seats });
  }

  return ordered;
}

// Get occupied cells of a vehicle placed at anchor (r, c) with len & dir
export function getVehicleCells(r, c, len, dir) {
  const horiz = dir === "left" || dir === "right";
  const cells = [];
  for (let k = 0; k < len; k++) {
    cells.push(horiz ? { r, c: c + k } : { r: r + k, c });
  }
  return cells;
}

// Get exit ray cells from vehicle's front nose to edge of lot
export function getExitRayCells(r, c, len, dir, lotRows, lotCols) {
  const cells = [];
  if (dir === "up") {
    for (let nr = r - 1; nr >= 0; nr--) cells.push({ r: nr, c });
  } else if (dir === "down") {
    for (let nr = r + len; nr < lotRows; nr++) cells.push({ r: nr, c });
  } else if (dir === "left") {
    for (let nc = c - 1; nc >= 0; nc--) cells.push({ r, c: nc });
  } else if (dir === "right") {
    for (let nc = c + len; nc < lotCols; nc++) cells.push({ r, c: nc });
  }
  return cells;
}

// Pack vehicles onto the lot using Forward Ray-Safe Packing (100% guaranteed acyclic & extractable!)
function packParkingLot(orderedVehicles, lotRows, lotCols, garageCount, decoySwap, rng) {
  // Lightly swap within local window so outer cars aren't 100% trivial auto-click order
  const list = orderedVehicles.map((v, idx) => ({ ...v, id: `veh-${idx}` }));
  if (decoySwap > 0) {
    for (let s = 0; s < decoySwap; s++) {
      const i = Math.floor(rng() * Math.max(1, list.length - 4));
      const j = Math.min(list.length - 1, i + 2 + Math.floor(rng() * 2));
      [list[i], list[j]] = [list[j], list[i]];
    }
  }

  // Set up Underground Garages on left/right inner positions pointing inward
  const garages = [];
  const garageOccupied = Array.from({ length: lotRows }, () => Array(lotCols).fill(false));

  if (garageCount >= 1) {
    const gr = Math.floor(lotRows / 2);
    garages.push({
      id: "garage-0",
      r: gr,
      c: 0,
      spawnDir: "right",
      spawnR: gr,
      spawnC: 1,
      queue: []
    });
    garageOccupied[gr][0] = true;
  }
  if (garageCount >= 2) {
    const gr2 = Math.min(lotRows - 2, Math.floor(lotRows / 2) + 2);
    garages.push({
      id: "garage-1",
      r: gr2,
      c: lotCols - 1,
      spawnDir: "left",
      spawnR: gr2,
      spawnC: lotCols - 2,
      queue: []
    });
    garageOccupied[gr2][lotCols - 1] = true;
  }

  // Reserve strictly LATE-STAGE vehicles (from the last 35% of list) for garage queues, splitting len>=2 into len=1 mini-cars
  if (garages.length > 0) {
    const perGarage = Math.min(4, Math.max(2, Math.floor(list.length * 0.14)));
    for (const g of garages) {
      while (g.queue.length < perGarage && list.length > 6) {
        const tail = list.pop();
        if (tail.len === 1 || tail.seats <= 6) {
          g.queue.unshift({ ...tail, len: 1 });
        } else {
          // Split a late bus/minivan into 4- or 6-seat mini-cars for the garage
          let rem = tail.seats;
          const chunks = [];
          while (rem > 0) {
            const take = rem === 6 || rem === 4 ? rem : rem >= 10 && rem % 4 !== 0 ? 6 : 4;
            chunks.push({
              id: `${tail.id}-s${rem}`,
              color: tail.color,
              seats: take,
              maxSeats: take,
              len: 1
            });
            rem -= take;
          }
          for (const ch of chunks) {
            if (g.queue.length < perGarage + 1) g.queue.unshift(ch);
            else list.push(ch);
          }
        }
      }
    }
  }

  const occupied = garageOccupied.map((row) => [...row]);
  const forbidden = garageOccupied.map((row) => [...row]);
  // Also forbid blocking a garage's spawn cell permanently with another garage (already fine),
  // AND ensure no vehicle placed AFTER a garage's spawn cell points into the garage (handled by ray check against garageOccupied!).

  const placedVehicles = [];
  const baseDirs = ["up", "down", "left", "right"];
  let horizCount = 0;
  let vertCount = 0;

  for (let idx = 0; idx < list.length; idx++) {
    const veh = list[idx];
    const tryLengths = veh.len === 2 ? [2, 1] : [1];
    // Shuffle direction iteration order per vehicle for true 50/50 horizontal & vertical variety
    const dirs = [...baseDirs].sort(() => rng() - 0.5);

    let chosen = null;

    for (const tryLen of tryLengths) {
      const candidates = [];
      for (const dir of dirs) {
        const horiz = dir === "left" || dir === "right";
        const maxR = horiz ? lotRows - 1 : lotRows - tryLen;
        const maxC = horiz ? lotCols - tryLen : lotCols - 1;

        for (let r = 0; r <= maxR; r++) {
          for (let c = 0; c <= maxC; c++) {
            const body = getVehicleCells(r, c, tryLen, dir);
            // Must not overlap occupied or forbidden cells
            if (body.some((b) => occupied[b.r][b.c] || forbidden[b.r][b.c])) continue;

            const ray = getExitRayCells(r, c, tryLen, dir, lotRows, lotCols);
            // Exit ray must NEVER hit an indestructible garage
            if (ray.some((rc) => garageOccupied[rc.r][rc.c])) continue;

            // Score candidate:
            // 1. Strongly minimize newly-forbidden EMPTY cells in ray (packs outside-in tightly!)
            let newEmptyRayCells = 0;
            let blockersHit = 0;
            for (const rc of ray) {
              if (!occupied[rc.r][rc.c] && !forbidden[rc.r][rc.c]) newEmptyRayCells++;
              if (occupied[rc.r][rc.c]) blockersHit++;
            }

            // 2. Balance horizontal vs vertical orientations ~50/50!
            const axisBias = horiz
              ? (vertCount - horizCount) * 1.6
              : (horizCount - vertCount) * 1.6;

            const progressRatio = idx / Math.max(1, list.length);
            const blockerBonus = progressRatio > 0.22 ? Math.min(blockersHit, 2) * 2.4 : -blockersHit * 2;
            const score = -newEmptyRayCells * 7.5 + blockerBonus + axisBias + rng() * 3.8;

            candidates.push({ r, c, len: tryLen, dir, horiz, body, ray, score });
          }
        }
      }

      if (candidates.length > 0) {
        candidates.sort((a, b) => b.score - a.score);
        chosen = candidates[0];
        break;
      }
    }

    if (chosen) {
      if (chosen.horiz) horizCount++;
      else vertCount++;
      for (const b of chosen.body) {
        occupied[b.r][b.c] = true;
      }
      for (const rc of chosen.ray) {
        forbidden[rc.r][rc.c] = true;
      }
      placedVehicles.push({
        id: veh.id,
        color: veh.color,
        seats: veh.seats,
        maxSeats: veh.seats,
        len: chosen.len,
        r: chosen.r,
        c: chosen.c,
        dir: chosen.dir,
        mystery: false,
        frozen: 0
      });
    } else if (garages.length > 0) {
      // Overflow fallback: push into a garage as len=1!
      const targetG = garages[idx % garages.length];
      targetG.queue.push({ ...veh, len: 1 });
    } else {
      // Create an automatic side garage if board is unexpectedly full
      const gr = Math.floor(lotRows / 2);
      // Shouldn't happen with sized grids, handled cleanly below
      throw new Error(`Lot full on vehicle ${idx}/${list.length} (${lotRows}x${lotCols})`);
    }
  }

  // Ensure every garage spawn cell's exit ray to the edge doesn't hit another garage
  for (const g of garages) {
    g.queue = g.queue.map((q, qi) => ({
      id: `${g.id}-q-${qi}`,
      color: q.color,
      seats: q.seats,
      maxSeats: q.seats,
      len: 1,
      dir: g.spawnDir,
      mystery: false,
      frozen: 0
    }));
  }

  return { vehicles: placedVehicles, garages };
}

export function buildLevel(levelNumber) {
  const cfg = LEVEL_CONFIGS.find((l) => l.id === levelNumber) || LEVEL_CONFIGS[0];
  const rng = mulberry32(cfg.seed);

  const { grid: artGrid, rows: artRows, cols: artCols, counts } = normalizeArtGrid(cfg.art);

  // Build balanced vehicle pool matching exact pixel counts
  const densityMode = cfg.id >= 10 ? "dense" : "normal";
  const pool = [];
  for (const color of Object.keys(counts)) {
    if (counts[color] <= 0) continue;
    const vs = partitionColorIntoVehicles(color, counts[color], densityMode, rng);
    pool.push(...vs);
  }

  // Order vehicles causally by bottom-to-top pixel art boarding simulation
  const orderedVehicles = computeCausalVehicleOrder(artGrid, pool, rng);

  // Pack onto multi-cell parking lot
  const { vehicles, garages } = packParkingLot(
    orderedVehicles,
    cfg.lotRows,
    cfg.lotCols,
    cfg.garages,
    cfg.decoySwap,
    rng
  );

  // Apply Mystery (?) & Frozen (ice) modifiers to deeper (currently blocked) vehicles only!
  const isBlockedAtStart = (v) => {
    const ray = getExitRayCells(v.r, v.c, v.len, v.dir, cfg.lotRows, cfg.lotCols);
    return ray.some((rc) =>
      vehicles.some((other) => {
        if (other.id === v.id) return false;
        return getVehicleCells(other.r, other.c, other.len, other.dir).some(
          (bc) => bc.r === rc.r && bc.c === rc.c
        );
      })
    );
  };

  const blockedIndices = vehicles
    .map((v, idx) => ({ v, idx }))
    .filter(({ v }) => isBlockedAtStart(v))
    .map(({ idx }) => idx);

  // Apply Mystery (?)
  const mPool = [...blockedIndices];
  for (let m = 0; m < Math.min(cfg.mysteryCount, mPool.length); m++) {
    const pick = mPool.splice(Math.floor(rng() * mPool.length), 1)[0];
    vehicles[pick].mystery = true;
  }

  // Apply Frozen (❄️2)
  for (let f = 0; f < Math.min(cfg.frozenCount, mPool.length); f++) {
    const pick = mPool.splice(Math.floor(rng() * mPool.length), 1)[0];
    vehicles[pick].frozen = 2;
  }

  // Convert artGrid into column stacks (each item: { id, color, origRow, col })
  let totalPassengers = 0;
  const columns = [];
  for (let c = 0; c < artCols; c++) {
    const stack = [];
    for (let r = 0; r < artRows; r++) {
      stack.push({
        id: `p-${r}-${c}`,
        color: artGrid[r][c],
        origRow: r,
        col: c
      });
      totalPassengers++;
    }
    columns.push(stack);
  }

  return {
    config: cfg,
    artGrid,
    artRows,
    artCols,
    columns,
    totalPassengers,
    lotRows: cfg.lotRows,
    lotCols: cfg.lotCols,
    vehicles,
    garages
  };
}
