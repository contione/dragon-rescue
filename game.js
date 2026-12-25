import { sound } from "./audio.js?v=4";
import {
  PALETTE,
  LEVEL_CONFIGS,
  buildLevel,
  getVehicleCells,
  getExitRayCells
} from "./levels.js?v=4";
import { GameRenderer } from "./renderer.js?v=4";

const STORAGE_KEY = "xiaochu_bus_pattern_v2";
const BAY_PARK_ANGLE = -0.46 - Math.PI / 2;

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { unlocked: 1, stars: {} };
}

function saveProgress(p) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {}
}

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + diff * Math.min(1, t);
}

// Render crisp mini pixel-art thumbnail onto a small canvas
function renderArtThumbnail(canvas, artLines) {
  const ctx = canvas.getContext("2d");
  const rows = artLines.length;
  const cols = artLines[0].length;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const cell = Math.floor(Math.min((w - 6) / cols, (h - 6) / rows));
  const ox = Math.floor((w - cell * cols) / 2);
  const oy = Math.floor((h - cell * rows) / 2);

  for (let r = 0; r < rows; r++) {
    const line = artLines[r].trim();
    for (let c = 0; c < cols; c++) {
      const ch = line[c];
      const theme = PALETTE[ch] || PALETTE.W;
      ctx.fillStyle = theme.body;
      ctx.beginPath();
      ctx.roundRect(ox + c * cell, oy + r * cell, cell - 0.6, cell - 0.6, Math.max(1, cell * 0.22));
      ctx.fill();
    }
  }
}

class EliminatePatternGame {
  constructor() {
    this.progress = loadProgress();
    this.canvas = document.getElementById("game-canvas");
    this.renderer = new GameRenderer(this.canvas);

    // HUD & Overlay DOM elements
    this.elLevel = document.getElementById("hud-level");
    this.elArtName = document.getElementById("hud-art-name");
    this.elProgressFill = document.getElementById("hud-progress-fill");
    this.elProgressPct = document.getElementById("hud-progress-pct");
    this.elComboPill = document.getElementById("combo-pill");
    this.elModeBanner = document.getElementById("mode-banner");
    this.elJamWarning = document.getElementById("jam-warning");
    this.elToast = document.getElementById("toast");

    // Modals
    this.modalStart = document.getElementById("modal-start");
    this.modalResult = document.getElementById("modal-result");
    this.modalLevels = document.getElementById("modal-levels");

    this.currentLevelNum = Math.min(this.progress.unlocked, LEVEL_CONFIGS.length);
    this.state = null;
    this.lastTs = 0;
    this.toastTimer = null;

    this.bindEvents();
    this.loadLevel(this.currentLevelNum, true);

    window.addEventListener("resize", () => {
      this.renderer.resize(this.state);
    });

    requestAnimationFrame((ts) => this.loop(ts));
  }

  bindEvents() {
    // Canvas direct tap & swipe interaction
    let dragStart = null;

    this.canvas.addEventListener("pointerdown", (ev) => {
      sound.init();
      if (!this.state || this.state.status !== "playing") return;

      const rect = this.canvas.getBoundingClientRect();
      const px = ev.clientX - rect.left;
      const py = ev.clientY - rect.top;
      const hit = this.renderer.hitTest(px, py, this.state);

      if (!hit) {
        dragStart = null;
        return;
      }

      if (hit.type === "locked_bay") {
        this.useExtraBay();
        return;
      }

      if (hit.type === "vehicle") {
        dragStart = { px, py, vehicle: hit.vehicle, triggered: true };
        this.tryDeployVehicle(hit.vehicle);
      }
    });

    this.canvas.addEventListener("pointermove", (ev) => {
      if (!dragStart || dragStart.triggered) return;
      const rect = this.canvas.getBoundingClientRect();
      const dx = ev.clientX - rect.left - dragStart.px;
      const dy = ev.clientY - rect.top - dragStart.py;
      if (Math.hypot(dx, dy) > 10) {
        dragStart.triggered = true;
        this.tryDeployVehicle(dragStart.vehicle);
      }
    });

    window.addEventListener("pointerup", () => {
      dragStart = null;
    });

    // Top HUD buttons
    document.getElementById("btn-start-game").addEventListener("click", () => {
      sound.init();
      sound.playPowerup();
      this.modalStart.classList.add("hidden");
      this.state.status = "playing";
    });

    document.getElementById("btn-levels").addEventListener("click", () => this.openLevelsModal());
    document.getElementById("btn-stage-capsule").addEventListener("click", () => this.openLevelsModal());
    document.getElementById("btn-close-levels").addEventListener("click", () => {
      this.modalLevels.classList.add("hidden");
    });

    document.getElementById("btn-sound").addEventListener("click", () => {
      const muted = sound.toggleMute();
      document.getElementById("icon-sound-on").classList.toggle("hidden", muted);
      document.getElementById("icon-sound-off").classList.toggle("hidden", !muted);
      this.showToast(muted ? "音效已关闭" : "音效已开启");
    });

    document.getElementById("btn-restart").addEventListener("click", () => {
      sound.playCarMove();
      this.loadLevel(this.currentLevelNum, false);
    });

    document.getElementById("btn-cancel-airlift").addEventListener("click", () => {
      this.state.airliftMode = false;
      this.updateToolButtons();
    });

    // Power-up Dock
    document.getElementById("pw-bay").addEventListener("click", () => this.useExtraBay());
    document.getElementById("pw-airlift").addEventListener("click", () => this.toggleAirlift());
    document.getElementById("pw-summon").addEventListener("click", () => this.useSummon());
    document.getElementById("pw-shuffle").addEventListener("click", () => this.useShuffle());

    // Result Modal buttons
    document.getElementById("btn-result-retry").addEventListener("click", () => {
      this.modalResult.classList.add("hidden");
      this.loadLevel(this.currentLevelNum, false);
    });

    document.getElementById("btn-result-revive").addEventListener("click", () => {
      this.modalResult.classList.add("hidden");
      this.emergencyRevive();
    });

    document.getElementById("btn-result-next").addEventListener("click", () => {
      this.modalResult.classList.add("hidden");
      const next = this.currentLevelNum < LEVEL_CONFIGS.length ? this.currentLevelNum + 1 : 1;
      this.loadLevel(next, false);
    });
  }

  loadLevel(levelNum, waitStart = false) {
    this.currentLevelNum = levelNum;
    const built = buildLevel(levelNum);

    this.state = {
      levelNum,
      config: built.config,
      artGrid: built.artGrid,
      artRows: built.artRows,
      artCols: built.artCols,
      columns: built.columns,
      colSlides: Array(built.artCols).fill(0),
      totalPassengers: built.totalPassengers,
      remainingPassengers: built.totalPassengers,
      clearedPassengers: 0,
      lotRows: built.lotRows,
      lotCols: built.lotCols,
      vehicles: built.vehicles.map((v) => ({
        ...v,
        bumpTimer: 0,
        shakeTimer: 0,
        spawnAnim: 0
      })),
      garages: built.garages,
      unlockedBays: 5,
      maxBays: 7,
      bays: Array(7).fill(null),
      drivingVehicles: [],
      runners: [],
      particles: [],
      floatingTexts: [],
      powerups: {
        bay: 2,
        airlift: 2,
        summon: 2,
        shuffle: 2
      },
      airliftMode: false,
      reviveUsed: false,
      boardCooldown: 0,
      scanOffset: 0,
      combo: 0,
      maxCombo: 0,
      comboTimer: 0,
      jamTimer: 0,
      elapsed: 0,
      time: 0,
      shake: 0,
      status: waitStart ? "ready" : "playing"
    };

    this.elLevel.textContent = `第 ${built.config.id} 关`;
    this.elArtName.textContent = built.config.name;
    this.elComboPill.classList.add("hidden");
    this.elJamWarning.classList.add("hidden");

    this.renderer.computeLayout(this.state);
    this.updateHUD();
    this.updateToolButtons();
  }

  showToast(msg) {
    this.elToast.textContent = msg;
    this.elToast.classList.remove("hidden");
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.elToast.classList.add("hidden");
    }, 1800);
  }

  // Check if grid cell (r, c) is occupied by any parked vehicle or active garage
  getCellOccupant(r, c, ignoreVehId = null) {
    for (const g of this.state.garages) {
      if (g.queue.length > 0 && g.r === r && g.c === c) {
        return { type: "garage", target: g };
      }
    }
    for (const v of this.state.vehicles) {
      if (v.id === ignoreVehId) continue;
      const cells = getVehicleCells(v.r, v.c, v.len, v.dir);
      if (cells.some((bc) => bc.r === r && bc.c === c)) {
        return { type: "vehicle", target: v };
      }
    }
    return null;
  }

  findBlocker(v) {
    const ray = getExitRayCells(v.r, v.c, v.len, v.dir, this.state.lotRows, this.state.lotCols);
    for (const rc of ray) {
      const occ = this.getCellOccupant(rc.r, rc.c, v.id);
      if (occ) return { ...occ, cell: rc };
    }
    return null;
  }

  tryDeployVehicle(v) {
    const st = this.state;
    if (!st.vehicles.includes(v)) return;

    // Find first free unlocked station bay
    let freeBay = -1;
    for (let i = 0; i < st.unlockedBays; i++) {
      if (st.bays[i] === null) {
        freeBay = i;
        break;
      }
    }

    if (freeBay === -1) {
      sound.playBlocked();
      v.shakeTimer = 0.24;
      this.showToast(
        st.unlockedBays < st.maxBays
          ? "站台已满！可点击「扩车位」或锁位解锁"
          : "站台车位已满！请等待乘客上车"
      );
      return;
    }

    // Helicopter Airlift bypasses blockers & ice!
    if (st.airliftMode) {
      st.powerups.airlift--;
      st.airliftMode = false;
      v.frozen = 0;
      v.mystery = false;
      this.updateToolButtons();
      this.launchVehicleToBay(v, freeBay, true);
      return;
    }

    // Frozen check
    if (v.frozen > 0) {
      sound.playBlocked();
      v.shakeTimer = 0.26;
      this.showToast(`❄️ 车辆冰封中！再驶出 ${v.frozen} 辆其他车即可破冰`);
      return;
    }

    // Blocker check along exit direction
    const blocker = this.findBlocker(v);
    if (blocker) {
      sound.playBlocked();
      v.bumpTimer = 0.24;
      if (blocker.type === "vehicle") {
        blocker.target.shakeTimer = 0.26;
      }
      // Spawn subtle bump spark at contact point
      const L = this.renderer.layout;
      const bx = L.gridLeft + (blocker.cell.c + 0.5) * L.cellPx;
      const by = L.gridTop + (blocker.cell.r + 0.5) * L.cellPx;
      this.spawnBurst(bx, by, "#ffffff", 6);
      return;
    }

    this.launchVehicleToBay(v, freeBay, false);
  }

  launchVehicleToBay(v, bayIndex, isAirlift = false) {
    const st = this.state;
    const pose = this.renderer.getVehicleWorldPose(v);
    const vacatedCells = getVehicleCells(v.r, v.c, v.len, v.dir);

    // Remove vehicle from parking lot immediately so rapid tapping works seamlessly
    const idx = st.vehicles.indexOf(v);
    if (idx !== -1) st.vehicles.splice(idx, 1);

    v.mystery = false;
    st.jamTimer = 0;

    // Reserve station bay
    st.bays[bayIndex] = {
      id: v.id,
      color: v.color,
      seats: v.seats,
      maxSeats: v.maxSeats,
      len: v.len,
      arrived: false,
      incoming: 0,
      bounce: 0
    };

    // Reveal adjacent Mystery (?) vehicles
    let revealed = false;
    for (const other of st.vehicles) {
      if (!other.mystery) continue;
      const oCells = getVehicleCells(other.r, other.c, other.len, other.dir);
      const isAdj = oCells.some((oc) =>
        vacatedCells.some((vc) => Math.abs(oc.r - vc.r) + Math.abs(oc.c - vc.c) === 1)
      );
      if (isAdj) {
        other.mystery = false;
        revealed = true;
        const op = this.renderer.getVehicleWorldPose(other);
        this.spawnBurst(op.x, op.y, PALETTE[other.color].roof, 10);
      }
    }
    if (revealed) sound.playReveal();

    // Thaw Frozen vehicles by 1
    let shattered = false;
    for (const other of st.vehicles) {
      if (other.frozen > 0) {
        other.frozen--;
        if (other.frozen === 0) {
          shattered = true;
          const op = this.renderer.getVehicleWorldPose(other);
          this.spawnBurst(op.x, op.y, "#9beeff", 12);
        }
      }
    }
    if (shattered) sound.playIceShatter();

    // Roll out queued vehicles from Underground Garages if spawn cell is free
    this.pumpGarages();

    // Create driving animation along perimeter road (or direct flight if airlift)
    const bay = this.renderer.layout.bays[bayIndex];
    const waypoints = isAirlift
      ? [
          { x: pose.x, y: pose.y },
          { x: bay.x, y: bay.y }
        ]
      : this.renderer.buildDrivePath(v, bayIndex);

    st.drivingVehicles.push({
      mode: "to_bay",
      bayIndex,
      color: v.color,
      len: v.len,
      mystery: false,
      frozen: 0,
      x: pose.x,
      y: pose.y,
      angle: pose.angle,
      widthPx: pose.widthPx,
      lengthPx: pose.lengthPx,
      targetWidthPx: bay.w * 0.86,
      targetLengthPx: bay.l * 0.9,
      waypoints,
      wpIndex: 1,
      speed: isAirlift ? 1320 : 1080
    });

    sound.playCarMove();
    if (isAirlift) sound.playPowerup();
  }

  pumpGarages() {
    const st = this.state;
    for (const g of st.garages) {
      if (g.queue.length > 0 && !this.getCellOccupant(g.spawnR, g.spawnC)) {
        const next = g.queue.shift();
        st.vehicles.push({
          ...next,
          r: g.spawnR,
          c: g.spawnC,
          bumpTimer: 0,
          shakeTimer: 0,
          spawnAnim: 1
        });
      }
    }
  }

  spawnBurst(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const spd = 45 + Math.random() * 95;
      this.state.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 18,
        r: 2.2 + Math.random() * 2.4,
        color,
        life: 0.32 + Math.random() * 0.18,
        maxLife: 0.5
      });
    }
  }

  // Power-up 1: Unlock Extra Station Bay (up to 7)
  useExtraBay() {
    const st = this.state;
    if (st.status !== "playing") return;
    if (st.unlockedBays >= st.maxBays) {
      this.showToast("全部 7 个站台车位均已解锁！");
      return;
    }
    if (st.powerups.bay <= 0) {
      this.showToast("本关「扩车位」次数已用完");
      return;
    }
    const bayIdx = st.unlockedBays;
    st.powerups.bay--;
    st.unlockedBays++;
    st.jamTimer = 0;

    const bay = this.renderer.layout.bays[bayIdx];
    this.spawnBurst(bay.x, bay.y, "#ffe059", 14);
    sound.playPowerup();
    this.updateToolButtons();
    this.showToast(`🅿️ 已解锁第 ${st.unlockedBays} 个站台车位！`);
  }

  // Power-up 2: Helicopter Airlift any vehicle
  toggleAirlift() {
    const st = this.state;
    if (st.status !== "playing") return;
    if (st.powerups.airlift <= 0) {
      this.showToast("本关「直升挪车」次数已用完");
      return;
    }
    st.airliftMode = !st.airliftMode;
    sound.playPowerup();
    this.updateToolButtons();
  }

  // Power-up 3: Summon matching passengers from anywhere in the pattern directly onto parked buses!
  useSummon() {
    const st = this.state;
    if (st.status !== "playing") return;
    if (st.powerups.summon <= 0) {
      this.showToast("本关「乘客召集」次数已用完");
      return;
    }

    const activeBuses = st.bays
      .map((b, idx) => ({ b, idx }))
      .filter(({ b }) => b && b.arrived && b.seats - b.incoming > 0);

    if (activeBuses.length === 0) {
      this.showToast("请先让车辆驶入站台，再召集同色乘客上车！");
      return;
    }

    let summoned = 0;
    const maxSummon = 16;
    const L = this.renderer.layout;

    for (const { b, idx } of activeBuses) {
      while (b.seats - b.incoming > 0 && summoned < maxSummon) {
        // Search from bottom (front) to top across all columns for matching passenger
        let foundCol = -1;
        let foundRow = -1;
        for (let dist = 0; dist < st.artRows + 4 && foundCol === -1; dist++) {
          for (let c = 0; c < st.artCols; c++) {
            const stack = st.columns[c];
            const rIdx = stack.length - 1 - dist;
            if (rIdx >= 0 && stack[rIdx].color === b.color) {
              foundCol = c;
              foundRow = rIdx;
              break;
            }
          }
        }
        if (foundCol === -1) break;

        const stack = st.columns[foundCol];
        const distFromFront = stack.length - 1 - foundRow;
        const p = stack.splice(foundRow, 1)[0];
        if (distFromFront === 0) {
          st.colSlides[foundCol] = Math.min(2.5, (st.colSlides[foundCol] || 0) + 1);
        }

        const sx = L.artStartX + (foundCol + 0.5) * L.pCell;
        const sy = Math.max(14, L.curbY - (distFromFront + 0.5) * (L.pCell * 0.94));
        const bay = L.bays[idx];
        const tx = bay.x - 4;
        const ty = bay.y - bay.l * 0.25;

        b.incoming++;
        summoned++;
        st.runners.push({
          color: p.color,
          bayIndex: idx,
          sx,
          sy,
          cx: (sx + tx) / 2 + (Math.random() - 0.5) * 32,
          cy: Math.min(sy, ty) - 24,
          tx,
          ty,
          t: -summoned * 0.025,
          duration: 0.28
        });
      }
    }

    if (summoned === 0) {
      this.showToast("当前站台车辆暂无更多同色乘客可召集");
      return;
    }

    st.powerups.summon--;
    st.jamTimer = 0;
    sound.playPowerup();
    this.updateToolButtons();
    this.showToast(`📣 成功召集 ${summoned} 名同色乘客直奔站台！`);
  }

  // Power-up 4: Repaint & unfreeze lot vehicles prioritizing front-curb colors while preserving 100% seat balance
  useShuffle() {
    const st = this.state;
    if (st.status !== "playing") return;
    if (st.powerups.shuffle <= 0) {
      this.showToast("本关「车场洗牌」次数已用完");
      return;
    }
    if (st.vehicles.length === 0) {
      this.showToast("停车场已无车辆需要洗牌");
      return;
    }

    // Group remaining lot + garage vehicles by exact seat capacity so swapping colors NEVER breaks seat conservation!
    const allRefs = [];
    for (const v of st.vehicles) {
      v.mystery = false;
      v.frozen = 0;
      v.spawnAnim = 0.6;
      allRefs.push({ ref: v, unblocked: this.findBlocker(v) === null });
    }
    for (const g of st.garages) {
      for (const q of g.queue) {
        allRefs.push({ ref: q, unblocked: false });
      }
    }

    // Score colors currently exposed at the front curb
    const frontPriority = {};
    for (const col of st.columns) {
      if (col.length >= 1) {
        const c0 = col[col.length - 1].color;
        frontPriority[c0] = (frontPriority[c0] || 0) + 10;
      }
      if (col.length >= 2) {
        const c1 = col[col.length - 2].color;
        frontPriority[c1] = (frontPriority[c1] || 0) + 3;
      }
    }

    // Within each identical-seat-count bucket, put high-priority front-curb colors onto unblocked vehicles!
    const bySeats = new Map();
    for (const item of allRefs) {
      const s = item.ref.seats;
      if (!bySeats.has(s)) bySeats.set(s, []);
      bySeats.get(s).push(item);
    }

    for (const group of bySeats.values()) {
      const colors = group.map((g) => g.ref.color);
      // Sort colors descending by front-curb priority (with slight randomness)
      colors.sort(
        (a, b) =>
          (frontPriority[b] || 0) - (frontPriority[a] || 0) + (Math.random() - 0.5) * 3
      );
      // Sort vehicle slots so unblocked outer vehicles receive the highest-priority front colors!
      group.sort((a, b) => Number(b.unblocked) - Number(a.unblocked));
      group.forEach((item, i) => {
        item.ref.color = colors[i];
      });
    }

    st.powerups.shuffle--;
    st.jamTimer = 0;
    sound.playPowerup();
    for (const v of st.vehicles) {
      const pose = this.renderer.getVehicleWorldPose(v);
      this.spawnBurst(pose.x, pose.y, PALETTE[v.color].roof, 5);
    }
    this.updateToolButtons();
    this.showToast("🔀 车场已重新调配颜色并解除全部冰封与盲盒！");
  }

  // 1-chance Emergency Relief when bays jam
  emergencyRevive() {
    const st = this.state;
    st.reviveUsed = true;
    st.status = "playing";
    st.jamTimer = 0;

    if (st.unlockedBays < st.maxBays) {
      st.unlockedBays++;
    }

    // Force-fill & depart the leftmost occupied bay bus by pulling its matching passengers from anywhere in the pattern!
    const L = this.renderer.layout;
    for (let idx = 0; idx < st.unlockedBays; idx++) {
      const b = st.bays[idx];
      if (!b || !b.arrived) continue;
      while (b.seats - b.incoming > 0) {
        let foundCol = -1;
        let foundRow = -1;
        for (let c = 0; c < st.artCols && foundCol === -1; c++) {
          const stack = st.columns[c];
          for (let r = stack.length - 1; r >= 0; r--) {
            if (stack[r].color === b.color) {
              foundCol = c;
              foundRow = r;
              break;
            }
          }
        }
        if (foundCol === -1) break;
        const p = st.columns[foundCol].splice(foundRow, 1)[0];
        const sx = L.artStartX + (foundCol + 0.5) * L.pCell;
        const sy = L.curbY - 12;
        const bay = L.bays[idx];
        b.incoming++;
        st.runners.push({
          color: p.color,
          bayIndex: idx,
          sx,
          sy,
          cx: (sx + bay.x) / 2,
          cy: sy - 20,
          tx: bay.x - 4,
          ty: bay.y - bay.l * 0.25,
          t: 0,
          duration: 0.24
        });
      }
      break;
    }

    sound.playPowerup();
    this.updateToolButtons();
    this.showToast("✨ 已紧急疏通站台并扩容车位，继续闯关！");
  }

  updateToolButtons() {
    const st = this.state;
    const pw = st.powerups;
    document.getElementById("pw-bay-count").textContent = pw.bay;
    document.getElementById("pw-airlift-count").textContent = pw.airlift;
    document.getElementById("pw-summon-count").textContent = pw.summon;
    document.getElementById("pw-shuffle-count").textContent = pw.shuffle;

    document.getElementById("pw-bay").disabled =
      pw.bay <= 0 || st.unlockedBays >= st.maxBays;
    document.getElementById("pw-airlift").disabled =
      pw.airlift <= 0 || st.vehicles.length === 0;
    document.getElementById("pw-airlift").classList.toggle("active", st.airliftMode);
    document.getElementById("pw-summon").disabled = pw.summon <= 0;
    document.getElementById("pw-shuffle").disabled =
      pw.shuffle <= 0 || st.vehicles.length === 0;

    this.elModeBanner.classList.toggle("hidden", !st.airliftMode);
  }

  updateHUD() {
    const st = this.state;
    const pct =
      st.totalPassengers > 0
        ? Math.round((st.clearedPassengers / st.totalPassengers) * 100)
        : 100;
    this.elProgressFill.style.width = `${pct}%`;
    this.elProgressPct.textContent = `${pct}%`;
  }

  loop(ts) {
    const dt = Math.min(0.05, this.lastTs ? (ts - this.lastTs) / 1000 : 0.016);
    this.lastTs = ts;

    if (this.state) {
      this.update(dt);
      this.renderer.render(this.state);
    }

    requestAnimationFrame((t) => this.loop(t));
  }

  update(dt) {
    const st = this.state;
    st.time += dt;
    if (st.shake > 0) st.shake = Math.max(0, st.shake - dt * 18);

    // Smooth column forward-slide decay
    for (let c = 0; c < st.colSlides.length; c++) {
      if (st.colSlides[c] > 0.001) {
        st.colSlides[c] *= Math.exp(-15 * dt);
        if (st.colSlides[c] < 0.005) st.colSlides[c] = 0;
      }
    }

    // Vehicle timers
    for (const v of st.vehicles) {
      if (v.bumpTimer > 0) v.bumpTimer = Math.max(0, v.bumpTimer - dt);
      if (v.shakeTimer > 0) v.shakeTimer = Math.max(0, v.shakeTimer - dt);
      if (v.spawnAnim > 0) v.spawnAnim = Math.max(0, v.spawnAnim - dt * 5);
    }

    // Bay bounce decay
    for (const b of st.bays) {
      if (b && b.bounce > 0) {
        b.bounce = Math.max(0, b.bounce - dt * 6);
      }
    }

    // Particles & floating texts
    for (let i = st.particles.length - 1; i >= 0; i--) {
      const pt = st.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 150 * dt;
      pt.life -= dt;
      if (pt.life <= 0) st.particles.splice(i, 1);
    }
    for (let i = st.floatingTexts.length - 1; i >= 0; i--) {
      const ft = st.floatingTexts[i];
      ft.y -= 30 * dt;
      ft.life -= dt;
      if (ft.life <= 0) st.floatingTexts.splice(i, 1);
    }

    if (st.status !== "playing") return;
    st.elapsed += dt;

    // Combo decay
    if (st.comboTimer > 0) {
      st.comboTimer -= dt;
      if (st.comboTimer <= 0) {
        st.combo = 0;
        this.elComboPill.classList.add("hidden");
      }
    }

    this.updateDrivingVehicles(dt);
    this.updateBoarding(dt);
    this.updateRunners(dt);
    this.checkWinOrJam(dt);
  }

  updateDrivingVehicles(dt) {
    const st = this.state;
    for (let i = st.drivingVehicles.length - 1; i >= 0; i--) {
      const mv = st.drivingVehicles[i];
      let remStep = mv.speed * dt;

      while (remStep > 0 && mv.wpIndex < mv.waypoints.length) {
        const target = mv.waypoints[mv.wpIndex];
        const dx = target.x - mv.x;
        const dy = target.y - mv.y;
        const dist = Math.hypot(dx, dy);

        if (dist > 0.5) {
          const desiredAngle =
            mv.mode === "to_bay" && mv.wpIndex === mv.waypoints.length - 1 && dist < 24
              ? BAY_PARK_ANGLE
              : Math.atan2(dy, dx);
          mv.angle = lerpAngle(mv.angle, desiredAngle, dt * 26);
        }

        // Smoothly morph dimensions toward bay scale on final approach
        if (mv.mode === "to_bay" && mv.wpIndex === mv.waypoints.length - 1) {
          mv.widthPx += (mv.targetWidthPx - mv.widthPx) * Math.min(1, dt * 16);
          mv.lengthPx += (mv.targetLengthPx - mv.lengthPx) * Math.min(1, dt * 16);
        }

        if (dist <= remStep) {
          mv.x = target.x;
          mv.y = target.y;
          remStep -= dist;
          mv.wpIndex++;
        } else {
          mv.x += (dx / dist) * remStep;
          mv.y += (dy / dist) * remStep;
          remStep = 0;
        }
      }

      // Subtle white exhaust puff while driving
      if (Math.random() < 0.35) {
        st.particles.push({
          x: mv.x - Math.cos(mv.angle) * (mv.lengthPx * 0.45),
          y: mv.y - Math.sin(mv.angle) * (mv.lengthPx * 0.45),
          vx: (Math.random() - 0.5) * 18,
          vy: -12 - Math.random() * 14,
          r: 2.2 + Math.random() * 1.8,
          color: "rgba(255, 255, 255, 0.7)",
          life: 0.22,
          maxLife: 0.22
        });
      }

      if (mv.wpIndex >= mv.waypoints.length) {
        if (mv.mode === "to_bay") {
          const baySlot = st.bays[mv.bayIndex];
          if (baySlot) {
            baySlot.arrived = true;
            baySlot.bounce = 1;
            sound.playPark();
          }
          this.updateToolButtons();
        }
        st.drivingVehicles.splice(i, 1);
      }
    }
  }

  updateBoarding(dt) {
    const st = this.state;
    st.boardCooldown -= dt;
    if (st.boardCooldown > 0) return;

    const L = this.renderer.layout;
    let launchedThisTick = 0;

    // Round-robin scan across columns so front-row passengers run in naturally from all sides!
    for (let step = 0; step < st.artCols; step++) {
      const c = (st.scanOffset + step) % st.artCols;
      const stack = st.columns[c];
      if (stack.length === 0) continue;

      const frontPass = stack[stack.length - 1];

      // Find leftmost arrived bus matching frontPass.color with unreserved seats
      let matchBayIdx = -1;
      for (let b = 0; b < st.unlockedBays; b++) {
        const bus = st.bays[b];
        if (bus && bus.arrived && bus.color === frontPass.color && bus.seats - bus.incoming > 0) {
          matchBayIdx = b;
          break;
        }
      }

      if (matchBayIdx !== -1) {
        stack.pop();
        st.colSlides[c] = Math.min(2.5, (st.colSlides[c] || 0) + 1);
        const bus = st.bays[matchBayIdx];
        bus.incoming++;

        const sx = L.artStartX + (c + 0.5) * L.pCell;
        const sy = L.curbY - L.pCell * 0.3;
        const bay = L.bays[matchBayIdx];
        const tx = bay.x - 4;
        const ty = bay.y - bay.l * 0.25;

        st.runners.push({
          color: frontPass.color,
          bayIndex: matchBayIdx,
          sx,
          sy,
          cx: (sx + tx) / 2 + (sx < tx ? -10 : 10),
          cy: (sy + ty) / 2 - 12,
          tx,
          ty,
          t: 0,
          duration: 0.25
        });

        launchedThisTick++;
        if (launchedThisTick >= 2) {
          st.scanOffset = (c + 1) % st.artCols;
          break;
        }
      }
    }

    if (launchedThisTick > 0) {
      st.boardCooldown = 0.052;
    }
  }

  updateRunners(dt) {
    const st = this.state;
    const L = this.renderer.layout;

    for (let i = st.runners.length - 1; i >= 0; i--) {
      const r = st.runners[i];
      r.t += dt;
      if (r.t < r.duration) continue;

      st.runners.splice(i, 1);
      const bus = st.bays[r.bayIndex];
      st.remainingPassengers = Math.max(0, st.remainingPassengers - 1);
      st.clearedPassengers++;

      st.combo++;
      if (st.combo > st.maxCombo) st.maxCombo = st.combo;
      st.comboTimer = 1.9;
      if (st.combo >= 4) {
        this.elComboPill.textContent = `连消 ×${st.combo}`;
        this.elComboPill.classList.remove("hidden");
      }

      sound.playBoard(st.combo);
      this.spawnBurst(r.tx, r.ty, PALETTE[r.color].roof, 4);
      this.updateHUD();

      if (bus) {
        bus.incoming = Math.max(0, bus.incoming - 1);
        bus.seats = Math.max(0, bus.seats - 1);
        bus.bounce = 1;

        // Bus is completely full -> cheer & depart right along the highway!
        if (bus.seats <= 0 && bus.incoming <= 0) {
          const bay = L.bays[r.bayIndex];
          st.bays[r.bayIndex] = null;
          sound.playBusDepart();

          st.floatingTexts.push({
            x: bay.x,
            y: bay.y - 18,
            text: "满载出发!",
            color: "#ffe45e",
            life: 0.75,
            maxLife: 0.75
          });

          st.drivingVehicles.push({
            mode: "depart",
            bayIndex: -1,
            color: bus.color,
            len: bus.len,
            mystery: false,
            frozen: 0,
            x: bay.x,
            y: bay.y,
            angle: BAY_PARK_ANGLE,
            widthPx: bay.w * 0.86,
            lengthPx: bay.l * 0.9,
            waypoints: [
              { x: bay.x + 16, y: L.highwayY },
              { x: L.w + 90, y: L.highwayY }
            ],
            wpIndex: 0,
            speed: 740
          });
        }
      }
    }
  }

  checkWinOrJam(dt) {
    const st = this.state;

    // Victory: all passengers cleared and no runners left!
    if (st.remainingPassengers <= 0 && st.runners.length === 0) {
      this.finishGame(true);
      return;
    }

    // Check station jam
    const activeBays = st.bays.slice(0, st.unlockedBays);
    const allOccupiedAndArrived = activeBays.every((b) => b !== null && b.arrived);
    const toBayInFlight = st.drivingVehicles.some((mv) => mv.mode === "to_bay");

    if (!allOccupiedAndArrived || toBayInFlight || st.runners.length > 0) {
      st.jamTimer = 0;
      const nearlyFull =
        activeBays.filter((b) => b !== null).length >= st.unlockedBays - 1 &&
        st.remainingPassengers > 12;
      this.elJamWarning.classList.toggle("hidden", !nearlyFull);
      return;
    }

    // Check if any front-curb passenger can board any parked bus
    const activeColors = new Set(activeBays.filter((b) => b.seats > 0).map((b) => b.color));
    const canAnyBoard = st.columns.some(
      (col) => col.length > 0 && activeColors.has(col[col.length - 1].color)
    );

    if (canAnyBoard) {
      st.jamTimer = 0;
      return;
    }

    this.elJamWarning.classList.remove("hidden");
    st.jamTimer += dt;
    if (st.jamTimer >= 1.25) {
      this.finishGame(false);
    }
  }

  finishGame(won) {
    const st = this.state;
    st.status = won ? "won" : "lost";
    this.elJamWarning.classList.add("hidden");

    // Draw level artwork preview in Result Modal
    renderArtThumbnail(document.getElementById("result-art-canvas"), st.config.art);

    let stars = 0;
    if (won) {
      // Confetti celebration on canvas!
      const L = this.renderer.layout;
      const confettiColors = ["#ff4749", "#ffe042", "#24d658", "#4596ff", "#f55eeb"];
      for (let k = 0; k < 42; k++) {
        st.particles.push({
          x: L.w * (0.2 + Math.random() * 0.6),
          y: L.h * 0.28,
          vx: (Math.random() - 0.5) * 260,
          vy: -80 - Math.random() * 190,
          r: 3 + Math.random() * 3,
          color: confettiColors[k % confettiColors.length],
          life: 0.9 + Math.random() * 0.5,
          maxLife: 1.4
        });
      }

      stars = !st.reviveUsed && st.unlockedBays === 5 ? 3 : !st.reviveUsed ? 2 : 1;
      const prev = this.progress.stars[st.levelNum] || 0;
      this.progress.stars[st.levelNum] = Math.max(prev, stars);
      if (st.levelNum >= this.progress.unlocked && st.levelNum < LEVEL_CONFIGS.length) {
        this.progress.unlocked = st.levelNum + 1;
      }
      saveProgress(this.progress);
      sound.playVictory();
    } else {
      sound.playDefeat();
    }

    document.getElementById("result-title").textContent = won
      ? st.levelNum === LEVEL_CONFIGS.length
        ? "全图案大满贯！"
        : "图案消除成功！"
      : "站台车位已满！";
    document.getElementById("result-desc").textContent = won
      ? `成功清空第 ${st.levelNum} 关「${st.config.name}」全部 ${st.totalPassengers} 名小人乘客！`
      : "当前站台停满了与最前排乘客不同色的车辆";

    document.querySelectorAll("#result-stars .r-star").forEach((el, idx) => {
      el.classList.toggle("lit", idx < stars);
    });

    document.getElementById("stat-cleared").textContent = `${st.clearedPassengers}/${st.totalPassengers}`;
    document.getElementById("stat-combo").textContent = `×${st.maxCombo}`;
    document.getElementById("stat-time").textContent = `${Math.max(1, Math.round(st.elapsed))}s`;

    const btnRevive = document.getElementById("btn-result-revive");
    const btnNext = document.getElementById("btn-result-next");

    if (won) {
      btnRevive.classList.add("hidden");
      btnNext.classList.remove("hidden");
      btnNext.textContent = st.levelNum < LEVEL_CONFIGS.length ? "下一关" : "再玩第 1 关";
    } else {
      btnNext.classList.add("hidden");
      btnRevive.classList.toggle("hidden", st.reviveUsed);
    }

    setTimeout(() => {
      this.modalResult.classList.remove("hidden");
    }, won ? 420 : 220);
  }

  openLevelsModal() {
    const grid = document.getElementById("levels-grid");
    grid.innerHTML = "";

    LEVEL_CONFIGS.forEach((cfg) => {
      const unlocked = cfg.id <= this.progress.unlocked;
      const stars = this.progress.stars[cfg.id] || 0;

      const btn = document.createElement("button");
      btn.className = "lvl-tile";
      if (cfg.id === this.currentLevelNum) btn.classList.add("current");
      if (!unlocked) btn.classList.add("locked");
      btn.disabled = !unlocked;

      const thumbDiv = document.createElement("div");
      thumbDiv.className = "lvl-thumb";
      if (unlocked) {
        const cvs = document.createElement("canvas");
        cvs.width = 56;
        cvs.height = 56;
        renderArtThumbnail(cvs, cfg.art);
        thumbDiv.appendChild(cvs);
      } else {
        thumbDiv.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#8097b5" stroke-width="2.3" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="3" fill="#c7d6ea"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>`;
      }

      const numSpan = document.createElement("span");
      numSpan.className = "lvl-num";
      numSpan.textContent = `第 ${cfg.id} 关`;

      const nameSpan = document.createElement("span");
      nameSpan.className = "lvl-name";
      nameSpan.textContent = unlocked ? cfg.name : "待解锁";

      const starsSpan = document.createElement("span");
      starsSpan.className = "lvl-stars";
      starsSpan.textContent = `${"★".repeat(stars)}${"☆".repeat(3 - stars)}`;

      btn.append(thumbDiv, numSpan, nameSpan, starsSpan);
      btn.addEventListener("click", () => {
        this.modalLevels.classList.add("hidden");
        this.modalStart.classList.add("hidden");
        this.loadLevel(cfg.id, false);
      });
      grid.appendChild(btn);
    });

    this.modalLevels.classList.remove("hidden");
  }
}

new EliminatePatternGame();
