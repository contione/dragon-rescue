import { sound } from "./audio.js?v=7";
import {
  PALETTE,
  LEVEL_CONFIGS,
  buildLevel,
  getExposedPixels
} from "./levels.js?v=7";
import { GameRenderer } from "./renderer.js?v=7";

const STORAGE_KEY = "xiaochu_pixel_cars_v7";

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const maxLevel = LEVEL_CONFIGS.length;
      const unlocked = Number.isFinite(Number(parsed?.unlocked))
        ? Math.min(maxLevel, Math.max(1, Math.floor(Number(parsed.unlocked))))
        : 1;
      const current = Number.isFinite(Number(parsed?.current))
        ? Math.min(maxLevel, Math.max(1, Math.floor(Number(parsed.current))))
        : 1;
      const stars = parsed?.stars && typeof parsed.stars === "object" ? parsed.stars : {};
      return { unlocked, current: Math.min(current, unlocked), stars };
    }
  } catch {}
  return { unlocked: 1, current: 1, stars: {} };
}

function saveProgress(p) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {}
}

function renderArtThumbnail(canvas, artLines) {
  const ctx = canvas.getContext("2d");
  const rows = artLines.length;
  const cols = artLines[0].length;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const cell = Math.min((w - 4) / cols, (h - 4) / rows);
  const ox = (w - cell * cols) / 2;
  const oy = (h - cell * rows) / 2;

  for (let r = 0; r < rows; r++) {
    const line = artLines[r];
    for (let c = 0; c < cols; c++) {
      const theme = PALETTE[line[c]] || PALETTE.W;
      ctx.fillStyle = theme.body;
      ctx.fillRect(
        Math.floor(ox + c * cell),
        Math.floor(oy + r * cell),
        Math.ceil(cell),
        Math.ceil(cell)
      );
    }
  }
}

class PixelCarPuzzleGame {
  constructor() {
    this.progress = loadProgress();
    this.canvas = document.getElementById("game-canvas");
    this.renderer = new GameRenderer(this.canvas);

    this.elLevel = document.getElementById("hud-level");
    this.elTier = document.getElementById("hud-tier");
    this.elJamWarn = document.getElementById("jam-warning");
    this.elToast = document.getElementById("toast");
    this.elSpeedBtn = document.getElementById("btn-speed");
    this.elSpeedLabel = document.getElementById("speed-label");

    this.modalResult = document.getElementById("modal-result");
    this.modalLevels = document.getElementById("modal-levels");

    this.speedMult = 1;
    this.currentLevelNum = Math.min(
      Math.max(1, this.progress.current || 1),
      LEVEL_CONFIGS.length
    );
    this.state = null;
    this.lastTs = 0;
    this.toastTimer = null;

    this.bindEvents();
    this.loadLevel(this.currentLevelNum);

    window.addEventListener("resize", () => {
      this.renderer.resize(this.state);
    });

    requestAnimationFrame((ts) => this.loop(ts));
  }

  bindEvents() {
    this.canvas.addEventListener("pointerdown", (ev) => {
      sound.init();
      if (!this.state || this.state.status !== "playing") return;

      const rect = this.canvas.getBoundingClientRect();
      const px = ev.clientX - rect.left;
      const py = ev.clientY - rect.top;
      const hit = this.renderer.hitTest(px, py, this.state);
      if (!hit) return;

      if (hit.type === "locked_slot") {
        this.unlockExtraSlot();
        return;
      }

      if (hit.type === "lane_car") {
        this.handleLaneCarTap(hit.laneIndex, hit.rowIndex);
      }
    });

    document.getElementById("btn-levels").addEventListener("click", () => {
      sound.init();
      this.openLevelsModal();
    });

    document.getElementById("btn-unlock-all").addEventListener("click", () => {
      this.progress.unlocked = LEVEL_CONFIGS.length;
      saveProgress(this.progress);
      this.openLevelsModal();
      this.showToast("已解锁全部 16 个关卡！");
    });

    document.getElementById("btn-close-levels").addEventListener("click", () => {
      this.closeLevelsModal();
    });

    document.getElementById("btn-sound").addEventListener("click", () => {
      const muted = sound.toggleMute();
      document.getElementById("icon-sound-on").classList.toggle("hidden", muted);
      document.getElementById("icon-sound-off").classList.toggle("hidden", !muted);
      this.showToast(muted ? "已静音" : "音乐与音效已开启");
    });

    document.getElementById("btn-restart").addEventListener("click", () => {
      sound.init();
      sound.playCarDeploy();
      this.loadLevel(this.currentLevelNum);
    });

    this.elSpeedBtn.addEventListener("click", () => {
      sound.init();
      this.speedMult = this.speedMult === 1 ? 2 : 1;
      this.elSpeedBtn.classList.toggle("fast", this.speedMult === 2);
      this.elSpeedLabel.textContent = `速度x${this.speedMult}`;
      this.showToast(this.speedMult === 2 ? "⏩ 已开启 2 倍速收集" : "已恢复 1 倍标准步速");
    });

    document.getElementById("pw-clear").addEventListener("click", () => this.useToolClear());
    document.getElementById("pw-refresh").addEventListener("click", () => this.useToolRefresh());
    document.getElementById("pw-moveout").addEventListener("click", () => this.useToolMoveOut());
    document.getElementById("pw-upgrade").addEventListener("click", () => this.useToolUpgrade());

    document.getElementById("btn-result-retry").addEventListener("click", () => {
      this.modalResult.classList.add("hidden");
      this.loadLevel(this.currentLevelNum);
    });

    document.getElementById("btn-result-revive").addEventListener("click", () => {
      this.modalResult.classList.add("hidden");
      this.emergencyRevive();
    });

    document.getElementById("btn-result-next").addEventListener("click", () => {
      this.modalResult.classList.add("hidden");
      const next = this.currentLevelNum < LEVEL_CONFIGS.length ? this.currentLevelNum + 1 : 1;
      this.loadLevel(next);
    });
  }

  loadLevel(levelNum) {
    this.currentLevelNum = levelNum;
    this.progress.current = levelNum;
    if (levelNum > (this.progress.unlocked || 1)) {
      this.progress.unlocked = levelNum;
    }
    saveProgress(this.progress);

    const built = buildLevel(levelNum);
    const pwCount = built.config.powerups || 2;

    this.state = {
      levelNum,
      config: built.config,
      rows: built.rows,
      cols: built.cols,
      board: built.board,
      totalBlocks: built.totalBlocks,
      remainingBlocks: built.totalBlocks,
      clearedBlocks: 0,
      laneCount: built.laneCount,
      lanes: built.lanes.map((lane) =>
        lane.map((car) => ({
          ...car,
          nudgeTimer: 0
        }))
      ),
      laneSlides: Array(built.laneCount).fill(0),
      unlockedSlots: 5,
      maxSlots: 6,
      dock: Array(6).fill(null),
      slotFlash: Array(6).fill(0),
      vipCars: [],
      leapingCars: [],
      runners: [],
      thumbsUps: [],
      particles: [],
      tools: {
        clear: pwCount,
        refresh: pwCount,
        moveout: pwCount,
        upgrade: pwCount
      },
      reviveUsed: false,
      catCheerTimer: 0,
      combo: 0,
      maxCombo: 0,
      comboTimer: 0,
      jamTimer: 0,
      elapsed: 0,
      time: 0,
      status: "playing"
    };

    this.elLevel.textContent = `第${built.config.id}关`;
    this.elTier.textContent = built.config.tier || "进阶";
    this.elTier.style.background = built.config.tierColor || "#3b82f6";
    this.elJamWarn.classList.add("hidden");

    this.renderer.computeLayout(this.state);
    this.updateToolUI();

    if (built.config.tip) {
      this.showToast(built.config.tip);
    }
  }

  showToast(msg) {
    this.elToast.textContent = msg;
    this.elToast.classList.remove("hidden");
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.elToast.classList.add("hidden");
    }, 2200);
  }

  handleLaneCarTap(laneIndex, rowIndex) {
    const st = this.state;
    const lane = st.lanes[laneIndex];
    if (!lane || lane.length === 0) return;

    if (rowIndex > 0) {
      sound.playBlocked();
      if (lane[rowIndex]) lane[rowIndex].nudgeTimer = 0.25;
      this.showToast("只能先移出每列最上方的车辆哦！");
      return;
    }

    const topCar = lane[0];
    if ((topCar.frozen || 0) > 0) {
      sound.playBlocked();
      topCar.nudgeTimer = 0.26;
      this.showToast(`❄️ 冰晶封锁中！请先从其他列驶出 ${topCar.frozen} 辆车破冰`);
      return;
    }

    // When a matching top-row car is available, make the visible frontier
    // color the meaningful decision. A mismatched car may still be staged
    // only when no currently exposed color is available at the lane fronts.
    const exposedColors = new Set(getExposedPixels(st.board).map((px) => px.color));
    const hasReadyTopCar = st.lanes.some(
      (otherLane) => otherLane[0] && exposedColors.has(otherLane[0].color)
    );
    if (hasReadyTopCar && !exposedColors.has(topCar.color)) {
      sound.playBlocked();
      topCar.nudgeTimer = 0.26;
      this.showToast("先发有需求颜色的车辆，别让车位被暂时占满哦！");
      return;
    }

    let slotIdx = -1;
    for (let i = 0; i < st.unlockedSlots; i++) {
      if (st.dock[i] === null) {
        slotIdx = i;
        break;
      }
    }

    if (slotIdx === -1) {
      sound.playBlocked();
      topCar.nudgeTimer = 0.24;
      this.showToast(
        st.unlockedSlots < 6
          ? "车位已满！可点击右侧「解锁」或下方道具疏通"
          : "车位已满！可使用「移出」或「消除」急救"
      );
      return;
    }

    const car = lane.shift();
    st.laneSlides[laneIndex] = 1.0;
    st.jamTimer = 0;

    // Unveil new Row 0 car if it was a Mystery '?' car!
    if (lane[0] && lane[0].mystery) {
      lane[0].mystery = false;
      const L = this.renderer.layout;
      this.spawnConfetti(L.laneXs[laneIndex], L.row0CenterY, PALETTE[lane[0].color].roof, 8);
    }

    // Thaw Row 0 frozen cars in OTHER columns by 1!
    const L = this.renderer.layout;
    for (let ok = 0; ok < st.laneCount; ok++) {
      if (ok === laneIndex || !st.lanes[ok].length) continue;
      const oTop = st.lanes[ok][0];
      if ((oTop.frozen || 0) > 0) {
        oTop.frozen = Math.max(0, oTop.frozen - 1);
        if (oTop.frozen === 0) {
          this.spawnConfetti(L.laneXs[ok], L.row0CenterY, "#aef2ff", 10);
        }
      }
    }

    st.dock[slotIdx] = {
      id: car.id,
      color: car.color,
      seats: car.seats,
      maxSeats: car.maxSeats,
      arrived: false,
      incoming: 0,
      bounce: 0,
      pullCooldown: 0
    };

    const sx = L.laneXs[laneIndex];
    const sy = L.row0CenterY;
    const targetSlot = L.slots[slotIdx];
    const tx = targetSlot.x;
    const ty = targetSlot.y;
    const dx = tx - sx;

    st.leapingCars.push({
      slotIdx,
      color: car.color,
      seats: car.seats,
      sx,
      sy,
      cx: (sx + tx) / 2,
      cy: Math.min(sy, ty) - 32,
      tx,
      ty,
      sw: L.carW,
      sh: L.carH,
      tw: targetSlot.w * 0.88,
      th: targetSlot.h * 0.92,
      maxTilt: Math.max(-0.38, Math.min(0.38, dx * 0.0026)),
      t: 0,
      duration: 0.34 / this.speedMult
    });

    sound.playCarDeploy();
    this.updateToolUI();
  }

  unlockExtraSlot() {
    const st = this.state;
    if (st.unlockedSlots >= 6) return;
    if (st.status !== "playing") return;
    if (st.tools.upgrade <= 0) {
      this.showToast("本关「升级」次数已用完");
      return;
    }
    st.tools.upgrade--;
    st.unlockedSlots = 6;
    st.slotFlash[5] = 1;
    st.jamTimer = 0;
    const sl = this.renderer.layout.slots[5];
    this.spawnConfetti(sl.x, sl.y, "#ffe042", 12);
    sound.playTool();
    this.updateToolUI();
    this.showToast("✨ 已解锁第 6 个停车位！");
  }

  useToolClear() {
    const st = this.state;
    if (st.status !== "playing") return;
    if (st.tools.clear <= 0) {
      this.showToast("本关「消除」次数已用完");
      return;
    }

    const activeCollectors = [
      ...st.dock.filter((c) => c && c.arrived && c.seats - c.incoming > 0),
      ...st.vipCars.filter((c) => c.seats - c.incoming > 0)
    ];

    let swept = 0;
    const L = this.renderer.layout;

    if (activeCollectors.length > 0) {
      for (const colCar of activeCollectors) {
        while (colCar.seats - colCar.incoming > 0 && swept < 25) {
          const pos = this.findAnyPixelOfColor(colCar.color);
          if (!pos) break;
          this.launchRunnerToCollector(pos.r, pos.c, colCar, pos.c, swept * 0.04);
          swept++;
        }
        if (swept >= 25) break;
      }
    } else {
      const exposed = getExposedPixels(st.board);
      for (const px of exposed.slice(0, 20)) {
        if (!this.deductOneSeatFromQueuedColor(px.color)) continue;
        const blk = st.board[px.r][px.c];
        if (!blk) continue;
        st.board[px.r][px.c] = null;
        st.remainingBlocks--;
        st.clearedBlocks++;
        this.spawnConfetti(
          L.boardLeft + (px.c + 0.5) * L.cell,
          L.boardTop + (px.r + 0.5) * L.cell,
          PALETTE[px.color].roof,
          4
        );
        swept++;
      }
    }

    if (swept === 0) {
      this.showToast("暂无可清扫的方块");
      return;
    }

    st.tools.clear--;
    st.jamTimer = 0;
    st.catCheerTimer = 0.8;
    sound.playTool();
    this.updateToolUI();
    this.showToast(`🧹 清扫消除了 ${swept} 个像素方块！`);
  }

  useToolRefresh() {
    const st = this.state;
    if (st.status !== "playing") return;
    if (st.tools.refresh <= 0) {
      this.showToast("本关「刷新」次数已用完");
      return;
    }

    const allQueued = [];
    for (const lane of st.lanes) {
      while (lane.length) {
        const c = lane.shift();
        c.frozen = 0;
        c.mystery = false;
        allQueued.push(c);
      }
    }
    if (allQueued.length <= 1) {
      this.showToast("待出车辆不足，无需刷新");
      return;
    }

    const exposed = getExposedPixels(st.board);
    const expScore = {};
    for (const px of exposed) expScore[px.color] = (expScore[px.color] || 0) + 10;

    allQueued.sort(
      (a, b) => (expScore[b.color] || 0) - (expScore[a.color] || 0) + (Math.random() - 0.5) * 5
    );

    allQueued.forEach((car, idx) => {
      st.lanes[idx % st.laneCount].push(car);
    });
    st.laneSlides = Array(st.laneCount).fill(0.45);

    st.tools.refresh--;
    sound.playTool();
    this.updateToolUI();
    this.showToast("🔄 已破冰揭秘并重排车流，所需颜色已排至最前！");
  }

  useToolMoveOut() {
    const st = this.state;
    if (st.status !== "playing") return;
    if (st.tools.moveout <= 0) {
      this.showToast("本关「移出」次数已用完");
      return;
    }

    const occupiedIndices = [];
    for (let i = 0; i < st.unlockedSlots; i++) {
      if (st.dock[i] && st.dock[i].arrived) occupiedIndices.push(i);
    }

    if (occupiedIndices.length === 0) {
      this.showToast("当前停车位为空，车位快满时使用可腾出车位！");
      return;
    }

    let moved = 0;
    const L = this.renderer.layout;
    for (const idx of occupiedIndices.slice(0, 2)) {
      const car = st.dock[idx];
      st.dock[idx] = null;

      const vipCar = {
        ...car,
        isVip: true,
        renderX: L.slots[idx].x,
        renderY: L.vipY,
        bounce: 1
      };
      st.vipCars.push(vipCar);

      for (const rb of st.runners) {
        if (rb.targetCar === car) {
          rb.targetCar = vipCar;
          rb.ty = L.vipY - L.slotH * 0.34;
        }
      }

      this.spawnConfetti(L.slots[idx].x, L.slots[idx].y, "#6ee2f7", 8);
      moved++;
    }

    st.tools.moveout--;
    st.jamTimer = 0;
    sound.playTool();
    this.updateToolUI();
    this.showToast(`🚗 已将 ${moved} 辆车移至上方临时区，腾出车位！`);
  }

  useToolUpgrade() {
    const st = this.state;
    if (st.status !== "playing") return;
    if (st.tools.upgrade <= 0) {
      this.showToast("本关「升级」次数已用完");
      return;
    }

    if (st.unlockedSlots < 6) {
      this.unlockExtraSlot();
      return;
    }

    const activeCollectors = [
      ...st.dock.filter((c) => c && c.arrived && c.seats - c.incoming > 0),
      ...st.vipCars.filter((c) => c.seats - c.incoming > 0)
    ];

    if (activeCollectors.length === 0) {
      this.showToast("请先让车辆进入停车位，再使用升级极速收集！");
      return;
    }

    let pulled = 0;
    for (const colCar of activeCollectors) {
      while (colCar.seats - colCar.incoming > 0 && pulled < 28) {
        const pos = this.findAnyPixelOfColor(colCar.color);
        if (!pos) break;
        this.launchRunnerToCollector(pos.r, pos.c, colCar, pos.c, pulled * 0.04);
        pulled++;
      }
      if (pulled >= 28) break;
    }

    if (pulled === 0) {
      this.showToast("暂无更多同色方块可升级吸附");
      return;
    }

    st.tools.upgrade--;
    st.jamTimer = 0;
    st.catCheerTimer = 0.9;
    sound.playTool();
    this.updateToolUI();
    this.showToast(`⚡ 升级超级吸附！瞬间收集 ${pulled} 个同色方块！`);
  }

  findAnyPixelOfColor(color) {
    const st = this.state;
    for (let r = st.rows - 1; r >= 0; r--) {
      for (let c = 0; c < st.cols; c++) {
        const blk = st.board[r][c];
        if (blk && blk.color === color) return { r, c };
      }
    }
    return null;
  }

  deductOneSeatFromQueuedColor(color) {
    const st = this.state;
    for (let k = st.laneCount - 1; k >= 0; k--) {
      const lane = st.lanes[k];
      for (let i = lane.length - 1; i >= 0; i--) {
        if (lane[i].color === color && lane[i].seats > 0) {
          lane[i].seats--;
          if (lane[i].seats <= 0) lane.splice(i, 1);
          return true;
        }
      }
    }
    return false;
  }

  emergencyRevive() {
    const st = this.state;
    st.reviveUsed = true;
    st.status = "playing";
    st.jamTimer = 0;
    if (st.unlockedSlots < 6) st.unlockedSlots = 6;

    const L = this.renderer.layout;
    let moved = 0;
    for (let i = 0; i < st.unlockedSlots && moved < 2; i++) {
      if (st.dock[i] && st.dock[i].arrived) {
        const car = st.dock[i];
        st.dock[i] = null;
        st.vipCars.push({
          ...car,
          isVip: true,
          renderX: L.slots[i].x,
          renderY: L.vipY,
          bounce: 1
        });
        moved++;
      }
    }

    sound.playTool();
    this.updateToolUI();
    this.showToast("✨ 已移出疏通并解锁第 6 车位，继续挑战！");
  }

  updateToolUI() {
    const t = this.state.tools;
    document.getElementById("pw-clear-count").textContent = t.clear;
    document.getElementById("pw-refresh-count").textContent = t.refresh;
    document.getElementById("pw-moveout-count").textContent = t.moveout;
    document.getElementById("pw-upgrade-count").textContent = t.upgrade;

    document.getElementById("pw-clear").disabled = t.clear <= 0;
    document.getElementById("pw-refresh").disabled = t.refresh <= 0;
    document.getElementById("pw-moveout").disabled = t.moveout <= 0;
    document.getElementById("pw-upgrade").disabled = t.upgrade <= 0;
  }

  spawnConfetti(x, y, baseColor, count = 7) {
    const extras = [baseColor, "#fce04b", "#fcb3d2", "#6ee82e", "#6ee2f7"];
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
      const spd = 45 + Math.random() * 100;
      this.state.particles.push({
        x: x + (Math.random() - 0.5) * 10,
        y,
        vx: Math.cos(ang) * spd + (Math.random() - 0.5) * 35,
        vy: Math.sin(ang) * spd - 18,
        r: 2.0 + Math.random() * 2.0,
        rot: Math.random() * Math.PI,
        confetti: true,
        color: extras[i % extras.length],
        life: 0.26 + Math.random() * 0.18,
        maxLife: 0.44
      });
    }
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
    if (st.catCheerTimer > 0) st.catCheerTimer = Math.max(0, st.catCheerTimer - dt);

    for (let k = 0; k < st.laneCount; k++) {
      if (st.laneSlides[k] > 0.001) {
        st.laneSlides[k] *= Math.exp(-15 * dt);
        if (st.laneSlides[k] < 0.004) st.laneSlides[k] = 0;
      }
      for (const car of st.lanes[k]) {
        if (car.nudgeTimer > 0) car.nudgeTimer = Math.max(0, car.nudgeTimer - dt);
      }
    }

    for (let i = 0; i < st.slotFlash.length; i++) {
      if (st.slotFlash[i] > 0) st.slotFlash[i] = Math.max(0, st.slotFlash[i] - dt * 3.2);
    }
    for (const c of st.dock) {
      if (c && c.bounce > 0) c.bounce = Math.max(0, c.bounce - dt * 7);
    }
    for (const vc of st.vipCars) {
      if (vc.bounce > 0) vc.bounce = Math.max(0, vc.bounce - dt * 7);
    }

    for (let i = st.thumbsUps.length - 1; i >= 0; i--) {
      st.thumbsUps[i].life -= dt;
      if (st.thumbsUps[i].life <= 0) st.thumbsUps.splice(i, 1);
    }
    for (let i = st.particles.length - 1; i >= 0; i--) {
      const pt = st.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 180 * dt;
      pt.rot = (pt.rot || 0) + 5 * dt;
      pt.life -= dt;
      if (pt.life <= 0) st.particles.splice(i, 1);
    }

    if (st.status !== "playing") return;
    st.elapsed += dt;

    if (st.comboTimer > 0) {
      st.comboTimer -= dt;
      if (st.comboTimer <= 0) st.combo = 0;
    }

    const simDt = dt * this.speedMult;
    this.updateLeapingCars(simDt);
    this.updateFrontierCollection(simDt);
    this.updateRunners(simDt);
    this.checkWinOrJam(dt);
  }

  updateLeapingCars(dt) {
    const st = this.state;
    for (let i = st.leapingCars.length - 1; i >= 0; i--) {
      const fc = st.leapingCars[i];
      fc.t += dt;
      if (fc.t >= fc.duration) {
        st.leapingCars.splice(i, 1);
        const slotCar = st.dock[fc.slotIdx];
        if (slotCar) {
          slotCar.arrived = true;
          slotCar.bounce = 1;
          st.slotFlash[fc.slotIdx] = 1;
          sound.playCarLand();
        }
      }
    }
  }

  launchRunnerToCollector(r, c, collectorCar, exitCol = c, extraDelay = 0) {
    const st = this.state;
    const L = this.renderer.layout;
    const blk = st.board[r][c];
    if (!blk) return;
    st.board[r][c] = null;
    collectorCar.incoming++;

    const sx = L.boardLeft + (c + 0.5) * L.cell;
    const sy = L.boardTop + (r + 0.5) * L.cell;

    const wx = L.boardLeft + (exitCol + 0.5) * L.cell + (Math.random() - 0.5) * 6;
    const wy = L.boardBottom + 7;

    let tx;
    let ty;
    if (collectorCar.isVip) {
      tx = collectorCar.renderX || L.w / 2;
      ty = (collectorCar.renderY || L.vipY) + L.slotH * 0.34;
    } else {
      const sIdx = st.dock.indexOf(collectorCar);
      const sl = L.slots[Math.max(0, sIdx)];
      tx = sl.x;
      ty = sl.y - sl.h * 0.38;
    }

    const d1 = Math.hypot(wx - sx, wy - sy);
    const d2 = Math.hypot(tx - wx, ty - wy);
    const totalDist = Math.max(30, d1 + d2);
    const duration = Math.max(0.58, Math.min(1.12, totalDist / 195)) + (Math.random() - 0.5) * 0.06;
    const splitU = Math.min(0.62, d1 / totalDist);

    st.runners.push({
      color: blk.color,
      targetCar: collectorCar,
      sx,
      sy,
      wx,
      wy,
      splitU,
      cx: (wx + tx) / 2 + (Math.random() - 0.5) * 14,
      cy: (wy + ty) / 2 + 4,
      tx,
      ty,
      phase: Math.random() * Math.PI * 2,
      t: -extraDelay,
      duration
    });
  }

  updateFrontierCollection(dt) {
    const st = this.state;

    const collectors = [
      ...st.vipCars.filter((c) => c.seats - c.incoming > 0),
      ...st.dock.filter((c) => c && c.arrived && c.seats - c.incoming > 0)
    ];
    if (collectors.length === 0) return;

    let anyReady = false;
    for (const car of collectors) {
      car.pullCooldown = (car.pullCooldown || 0) - dt;
      if (car.pullCooldown <= 0) anyReady = true;
    }
    if (!anyReady) return;

    const exposed = getExposedPixels(st.board);
    if (exposed.length === 0) return;

    exposed.sort((a, b) => b.r - a.r);

    for (const car of collectors) {
      if ((car.pullCooldown || 0) > 0 || car.seats - car.incoming <= 0) continue;

      const idx = exposed.findIndex((px) => px.color === car.color && st.board[px.r][px.c] !== null);
      if (idx !== -1) {
        const px = exposed.splice(idx, 1)[0];
        this.launchRunnerToCollector(px.r, px.c, car, px.exitC ?? px.c);
        car.pullCooldown = 0.105;
      }
    }
  }

  updateRunners(dt) {
    const st = this.state;
    const L = this.renderer.layout;

    for (let i = st.runners.length - 1; i >= 0; i--) {
      const rb = st.runners[i];
      rb.t += dt;
      if (rb.t < rb.duration) continue;

      st.runners.splice(i, 1);
      st.remainingBlocks = Math.max(0, st.remainingBlocks - 1);
      st.clearedBlocks++;

      st.combo++;
      if (st.combo > st.maxCombo) st.maxCombo = st.combo;
      st.comboTimer = 1.6;

      sound.playPixelPop(st.combo);

      const car = rb.targetCar;
      if (car) {
        car.incoming = Math.max(0, car.incoming - 1);
        car.seats = Math.max(0, car.seats - 1);
        car.bounce = 1;

        this.spawnConfetti(rb.tx, rb.ty, PALETTE[rb.color].roof, 3);

        if (car.seats <= 0 && car.incoming <= 0) {
          sound.playCarComplete();
          st.catCheerTimer = 0.65;

          if (car.isVip) {
            const vIdx = st.vipCars.indexOf(car);
            const vx = car.renderX || L.w / 2;
            const vy = car.renderY || L.vipY;
            if (vIdx !== -1) st.vipCars.splice(vIdx, 1);
            this.spawnConfetti(vx, vy, PALETTE[car.color].roof, 12);
            st.thumbsUps.push({ x: vx, y: vy, life: 0.65, maxLife: 0.65 });
          } else {
            const sIdx = st.dock.indexOf(car);
            if (sIdx !== -1) {
              const sl = L.slots[sIdx];
              st.dock[sIdx] = null;
              this.spawnConfetti(sl.x, sl.y, PALETTE[car.color].roof, 12);
              st.thumbsUps.push({ x: sl.x, y: sl.y, life: 0.65, maxLife: 0.65 });
            }
          }
        }
      }
    }
  }

  checkWinOrJam(dt) {
    const st = this.state;

    if (st.remainingBlocks <= 0 && st.runners.length === 0) {
      this.finishLevel(true);
      return;
    }

    const activeSlots = st.dock.slice(0, st.unlockedSlots);
    const allFull = activeSlots.every((c) => c !== null && c.arrived);
    if (!allFull || st.leapingCars.length > 0 || st.runners.length > 0) {
      st.jamTimer = 0;
      const nearlyFull =
        activeSlots.filter((c) => c !== null).length >= st.unlockedSlots - 1 &&
        st.remainingBlocks > 25;
      this.elJamWarn.classList.toggle("hidden", !nearlyFull);
      return;
    }

    const exposed = getExposedPixels(st.board);
    const activeColors = new Set(
      [...activeSlots, ...st.vipCars].filter((c) => c && c.seats > 0).map((c) => c.color)
    );
    const canCollect = exposed.some((px) => activeColors.has(px.color));
    if (canCollect) {
      st.jamTimer = 0;
      return;
    }

    this.elJamWarn.classList.remove("hidden");
    st.jamTimer += dt;
    if (st.jamTimer >= 1.35) {
      this.finishLevel(false);
    }
  }

  finishLevel(won) {
    const st = this.state;
    st.status = won ? "won" : "lost";
    this.elJamWarn.classList.add("hidden");

    renderArtThumbnail(document.getElementById("result-art-canvas"), st.config.art);

    let stars = 0;
    if (won) {
      const L = this.renderer.layout;
      for (let i = 0; i < 5; i++) {
        this.spawnConfetti(L.w * (0.2 + i * 0.15), L.h * 0.35, "#fce04b", 10);
      }
      stars = !st.reviveUsed && st.unlockedSlots === 5 ? 3 : !st.reviveUsed ? 2 : 1;
      const prev = this.progress.stars[st.levelNum] || 0;
      this.progress.stars[st.levelNum] = Math.max(prev, stars);
      if (st.levelNum >= (this.progress.unlocked || 1) && st.levelNum < LEVEL_CONFIGS.length) {
        this.progress.unlocked = st.levelNum + 1;
      }
      saveProgress(this.progress);
      sound.playVictory();
    } else {
      sound.playDefeat();
    }

    document.getElementById("result-title").textContent = won
      ? `「${st.config.name}」通关！`
      : "停车位已满！";
    document.getElementById("result-desc").textContent = won
      ? `完美消除全部 ${st.totalBlocks} 颗像素方块！`
      : "当前停靠车辆的颜色均被其他颜色方块遮挡";

    document.querySelectorAll("#result-stars .star-i").forEach((el, idx) => {
      el.classList.toggle("lit", idx < stars);
    });

    document.getElementById("stat-cleared").textContent = `${st.clearedBlocks}/${st.totalBlocks}`;
    document.getElementById("stat-combo").textContent = `×${st.maxCombo}`;
    document.getElementById("stat-time").textContent = `${Math.max(1, Math.round(st.elapsed))}s`;

    const btnRevive = document.getElementById("btn-result-revive");
    const btnNext = document.getElementById("btn-result-next");

    if (won) {
      btnRevive.classList.add("hidden");
      btnNext.classList.remove("hidden");
      btnNext.textContent = st.levelNum < LEVEL_CONFIGS.length ? "挑战下一关" : "回到第1关";
    } else {
      btnNext.classList.add("hidden");
      btnRevive.classList.toggle("hidden", st.reviveUsed);
    }

    setTimeout(() => {
      this.modalResult.classList.remove("hidden");
    }, won ? 420 : 220);
  }

  openLevelsModal() {
    if (this.state?.status === "playing") this.state.status = "paused";
    const grid = document.getElementById("levels-grid");
    grid.innerHTML = "";
    const maxUnlocked = this.progress.unlocked || 1;

    LEVEL_CONFIGS.forEach((cfg) => {
      const unlocked = cfg.id <= maxUnlocked;
      const stars = this.progress.stars[cfg.id] || 0;
      const card = document.createElement("button");
      card.className = "gal-card";
      if (cfg.id === this.currentLevelNum) card.classList.add("current");
      if (!unlocked) card.classList.add("locked");

      const tierTag = document.createElement("span");
      tierTag.className = "gal-tier-tag";
      tierTag.style.background = cfg.tierColor || "#3b82f6";
      tierTag.textContent = `${cfg.tier} · ${cfg.laneCount}列`;

      const thumb = document.createElement("div");
      thumb.className = "gal-thumb";
      if (unlocked) {
        const cvs = document.createElement("canvas");
        cvs.width = 50;
        cvs.height = 57;
        renderArtThumbnail(cvs, cfg.art);
        thumb.appendChild(cvs);
      } else {
        thumb.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#7d94b2" stroke-width="2.3" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="3" fill="#c7d6ea"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>`;
      }

      const num = document.createElement("span");
      num.className = "gal-num";
      num.textContent = `第 ${cfg.id} 关`;

      const name = document.createElement("span");
      name.className = "gal-name";
      name.textContent = unlocked ? cfg.name : "通关解锁";

      const starEl = document.createElement("span");
      starEl.className = "gal-stars";
      starEl.textContent = `${"★".repeat(stars)}${"☆".repeat(3 - stars)}`;

      card.append(tierTag, thumb, num, name, starEl);
      card.addEventListener("click", () => {
        if (!unlocked) {
          this.showToast(`请先通关第 ${maxUnlocked} 关（或点右上角「全部解锁」）`);
          return;
        }
        this.closeLevelsModal();
        this.loadLevel(cfg.id);
      });
      grid.appendChild(card);
    });

    this.modalLevels.classList.remove("hidden");
    document.getElementById("btn-levels").setAttribute("aria-expanded", "true");
  }

  closeLevelsModal() {
    this.modalLevels.classList.add("hidden");
    document.getElementById("btn-levels").setAttribute("aria-expanded", "false");
    if (this.state?.status === "paused") this.state.status = "playing";
  }
}

new PixelCarPuzzleGame();
