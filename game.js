import { sound } from "./audio.js?v=2";
import { COLORS, DIR_ARROWS, LEVEL_CONFIGS, buildLevel } from "./levels.js";
import { ArenaRenderer } from "./renderer.js";

const STORAGE_KEY = "dragon_rescue_progress_v1";

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { unlocked: 1, stars: {} };
}

function saveProgress(progress) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {}
}

class DragonRescueGame {
  constructor() {
    this.progress = loadProgress();
    this.canvas = document.getElementById("arena-canvas");
    this.renderer = new ArenaRenderer(this.canvas);

    // DOM refs
    this.elLevel = document.getElementById("hud-level");
    this.elSubtitle = document.getElementById("hud-subtitle");
    this.elScales = document.getElementById("hud-scales");
    this.elProgressFill = document.getElementById("hud-progress-fill");
    this.elNextSwatch = document.getElementById("next-swatch");
    this.elNextCount = document.getElementById("next-count");
    this.elComboBadge = document.getElementById("combo-badge");
    this.elComboText = document.getElementById("combo-text");
    this.elFreezeBanner = document.getElementById("freeze-banner");
    this.elFreezeTimer = document.getElementById("freeze-timer");
    this.elDangerVignette = document.getElementById("danger-vignette");
    this.elDockSlots = document.getElementById("dock-slots");
    this.elDockTip = document.getElementById("dock-tip");
    this.elBoardGrid = document.getElementById("board-grid");
    this.elFxLayer = document.getElementById("fx-layer");
    this.elToast = document.getElementById("toast");

    // Modals
    this.modalStart = document.getElementById("modal-start");
    this.modalResult = document.getElementById("modal-result");
    this.modalLevels = document.getElementById("modal-levels");

    // State
    this.currentLevelNum = Math.min(this.progress.unlocked, LEVEL_CONFIGS.length);
    this.state = null;
    this.lastFrame = 0;
    this.toastTimer = null;

    this.bindUI();
    this.loadLevel(this.currentLevelNum, true);

    window.addEventListener("resize", () => this.renderer.resize());
    requestAnimationFrame((ts) => this.loop(ts));
  }

  bindUI() {
    document.getElementById("btn-start-play").addEventListener("click", () => {
      sound.init();
      sound.playPowerup();
      this.modalStart.classList.add("hidden");
      this.state.status = "playing";
    });

    document.getElementById("btn-restart").addEventListener("click", () => {
      sound.playDeploy();
      this.loadLevel(this.currentLevelNum, false);
    });

    document.getElementById("btn-sound").addEventListener("click", () => {
      const muted = sound.toggleMute();
      document.getElementById("icon-sound-on").classList.toggle("hidden", muted);
      document.getElementById("icon-sound-off").classList.toggle("hidden", !muted);
      this.showToast(muted ? "已静音" : "音效已开启");
    });

    document.getElementById("btn-levels").addEventListener("click", () => {
      this.openLevelsModal();
    });

    document.getElementById("btn-close-levels").addEventListener("click", () => {
      this.modalLevels.classList.add("hidden");
    });

    document.getElementById("btn-result-retry").addEventListener("click", () => {
      this.modalResult.classList.add("hidden");
      this.loadLevel(this.currentLevelNum, false);
    });

    document.getElementById("btn-result-next").addEventListener("click", () => {
      this.modalResult.classList.add("hidden");
      const next = this.currentLevelNum < LEVEL_CONFIGS.length ? this.currentLevelNum + 1 : 1;
      this.loadLevel(next, false);
    });

    // Power-ups
    document.getElementById("pw-slot").addEventListener("click", () => this.useExtraSlot());
    document.getElementById("pw-airlift").addEventListener("click", () => this.toggleAirlift());
    document.getElementById("pw-freeze").addEventListener("click", () => this.useFreeze());
    document.getElementById("pw-shuffle").addEventListener("click", () => this.useShuffle());
  }

  loadLevel(levelNum, waitStart = false) {
    this.currentLevelNum = levelNum;
    const built = buildLevel(levelNum);

    this.state = {
      levelNum,
      config: built.config,
      rows: built.rows,
      cols: built.cols,
      grid: built.grid,
      segments: built.segments,
      totalSegments: built.totalSegments,
      destroyedSegments: 0,
      headProgress: 0.16,
      maxHeadProgress: 0.16,
      dockCapacity: 5,
      dockMaxCapacity: 6,
      dock: [null, null, null, null, null],
      projectiles: [],
      particles: [],
      floatingTexts: [],
      powerups: {
        slot: 1,
        airlift: 2,
        freeze: 2,
        shuffle: 1
      },
      airliftMode: false,
      freezeTimer: 0,
      jamTimer: 0,
      combo: 0,
      maxCombo: 0,
      comboTimer: 0,
      shake: 0,
      time: 0,
      status: waitStart ? "ready" : "playing"
    };

    this.elLevel.textContent = `第 ${built.config.id} 关`;
    this.elSubtitle.textContent = `${built.config.name} · ${built.config.tag}`;
    this.elComboBadge.classList.add("hidden");
    this.elFreezeBanner.classList.add("hidden");
    this.elDangerVignette.classList.add("hidden");

    this.renderDock();
    this.renderBoard();
    this.updateHUD();
    this.updatePowerupButtons();
    this.renderer.resize();
  }

  showToast(msg) {
    this.elToast.textContent = msg;
    this.elToast.classList.remove("hidden");
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.elToast.classList.add("hidden");
    }, 1800);
  }

  // Check if cell (r, c) has an unblocked path to the edge in its arrow direction
  getBlocker(r, c) {
    const cell = this.state.grid[r][c];
    if (!cell || cell.type !== "cannon") return null;
    const deltas = {
      up: [-1, 0],
      down: [1, 0],
      left: [0, -1],
      right: [0, 1]
    };
    const [dr, dc] = deltas[cell.dir];
    let nr = r + dr;
    let nc = c + dc;
    while (nr >= 0 && nr < this.state.rows && nc >= 0 && nc < this.state.cols) {
      if (this.state.grid[nr][nc]) {
        return { r: nr, c: nc };
      }
      nr += dr;
      nc += dc;
    }
    return null;
  }

  isCannonReady(r, c) {
    const cell = this.state.grid[r][c];
    if (!cell || cell.type !== "cannon") return false;
    if (cell.frozen > 0) return false;
    return this.getBlocker(r, c) === null;
  }

  renderDock() {
    this.elDockSlots.innerHTML = "";
    const cap = this.state.dockCapacity;

    for (let i = 0; i < this.state.dockMaxCapacity; i++) {
      const slotEl = document.createElement("div");
      slotEl.className = "dock-slot";
      slotEl.dataset.slotIndex = i;

      if (i >= cap) {
        slotEl.classList.add("locked");
        slotEl.title = "点击使用「扩槽位」解锁第 6 个阵地";
        slotEl.innerHTML = `<div class="slot-lock-icon"><span>🔒</span><span>+1</span></div>`;
        slotEl.addEventListener("click", () => this.useExtraSlot());
      } else {
        const cannon = this.state.dock[i];
        if (cannon) {
          slotEl.classList.add("occupied");
          if (cannon.firingPulse > 0) slotEl.classList.add("firing");
          const theme = COLORS[cannon.color];
          slotEl.innerHTML = `
            <div class="dock-cannon ${theme.cssClass}" id="dock-cannon-${i}">
              <div class="dock-cannon-barrel"></div>
              <span class="dock-cannon-emblem">${theme.emblem}</span>
              <span class="dock-cannon-ammo" id="dock-ammo-${i}">${cannon.ammo}</span>
            </div>
          `;
        }
      }
      this.elDockSlots.appendChild(slotEl);
    }
  }

  renderBoard() {
    const { rows, cols, grid, airliftMode } = this.state;
    this.elBoardGrid.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    this.elBoardGrid.style.gridTemplateRows = `repeat(${rows}, 1fr)`;
    this.elBoardGrid.innerHTML = "";

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const wrapper = document.createElement("div");
        wrapper.className = "grid-cell";
        wrapper.dataset.r = r;
        wrapper.dataset.c = c;

        const item = grid[r][c];
        if (item && item.type === "cannon") {
          const theme = COLORS[item.color];
          const ready = this.isCannonReady(r, c);
          const btn = document.createElement("button");
          btn.className = `cannon-tile ${theme.cssClass}`;
          if (item.mystery) btn.classList.add("mystery");
          if (item.frozen > 0) btn.classList.add("frozen");

          if (airliftMode) {
            btn.classList.add("airlift-target");
          } else if (ready) {
            btn.classList.add("ready");
          } else {
            btn.classList.add("blocked");
          }

          btn.innerHTML = `
            <span class="cannon-emblem">${item.mystery ? "?" : theme.emblem}</span>
            <span class="cannon-arrow">${DIR_ARROWS[item.dir]}</span>
            <span class="cannon-ammo">${item.mystery ? "?" : item.ammo}</span>
            ${item.frozen > 0 ? `<span class="frozen-badge">❄️${item.frozen}</span>` : ""}
          `;
          btn.addEventListener("click", (ev) => this.handleCannonClick(r, c, ev.currentTarget));
          wrapper.appendChild(btn);
        } else if (item && item.type === "tunnel") {
          const div = document.createElement("div");
          div.className = "tunnel-tile";
          div.title = `隧道产炮：剩余 ${item.queue.length} 门炮台`;
          div.innerHTML = `
            <span class="tunnel-arch">🕳️</span>
            <span class="tunnel-count">×${item.queue.length}</span>
          `;
          wrapper.appendChild(div);
        }

        this.elBoardGrid.appendChild(wrapper);
      }
    }
  }

  handleCannonClick(r, c, tileEl) {
    if (this.state.status !== "playing") return;
    sound.init();

    const item = this.state.grid[r][c];
    if (!item || item.type !== "cannon") return;

    const emptySlotIdx = this.state.dock.findIndex((s, idx) => idx < this.state.dockCapacity && s === null);
    if (emptySlotIdx === -1) {
      sound.playBlocked();
      this.showToast("炮台阵地已满！可使用「扩槽位」急救");
      return;
    }

    // Airlift mode bypasses blockers & ice!
    if (this.state.airliftMode) {
      this.state.powerups.airlift--;
      this.state.airliftMode = false;
      item.frozen = 0;
      item.mystery = false;
      this.updatePowerupButtons();
      this.deployCannon(r, c, emptySlotIdx, tileEl);
      return;
    }

    if (item.frozen > 0) {
      sound.playBlocked();
      tileEl.classList.add("shake-blocker");
      setTimeout(() => tileEl.classList.remove("shake-blocker"), 280);
      this.showToast(`冰封炮台！再出战 ${item.frozen} 门其他炮台即可解冻`);
      return;
    }

    const blocker = this.getBlocker(r, c);
    if (blocker) {
      sound.playBlocked();
      const bumpCls = `bump-${item.dir}`;
      tileEl.classList.add(bumpCls);
      setTimeout(() => tileEl.classList.remove(bumpCls), 240);

      const blockerCell = this.elBoardGrid.querySelector(
        `.grid-cell[data-r="${blocker.r}"][data-c="${blocker.c}"] > *`
      );
      if (blockerCell) {
        blockerCell.classList.add("shake-blocker");
        setTimeout(() => blockerCell.classList.remove("shake-blocker"), 280);
      }
      return;
    }

    this.deployCannon(r, c, emptySlotIdx, tileEl);
  }

  deployCannon(r, c, slotIdx, tileEl) {
    const item = this.state.grid[r][c];
    const fromRect = tileEl.getBoundingClientRect();
    const targetSlotEl = this.elDockSlots.querySelector(`.dock-slot[data-slot-index="${slotIdx}"]`);
    const toRect = targetSlotEl ? targetSlotEl.getBoundingClientRect() : null;

    // Remove from grid
    this.state.grid[r][c] = null;
    item.mystery = false;

    // Reveal orthogonally adjacent mystery cannons
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    let revealedAny = false;
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      const neighbor = this.state.grid[nr]?.[nc];
      if (neighbor && neighbor.type === "cannon" && neighbor.mystery) {
        neighbor.mystery = false;
        revealedAny = true;
      }
    }

    // Thaw all frozen cannons on board by 1
    for (let rr = 0; rr < this.state.rows; rr++) {
      for (let cc = 0; cc < this.state.cols; cc++) {
        const cell = this.state.grid[rr][cc];
        if (cell && cell.type === "cannon" && cell.frozen > 0) {
          cell.frozen--;
        }
      }
    }

    // Trigger tunnel spawn if cell above tunnel just emptied
    this.processTunnels();

    // Place cannon in dock slot
    this.state.dock[slotIdx] = {
      id: item.id,
      color: item.color,
      ammo: item.ammo,
      maxAmmo: item.maxAmmo,
      cooldown: 0.16,
      firingPulse: 0
    };
    this.state.jamTimer = 0;

    sound.playDeploy();
    if (revealedAny) sound.playReveal();

    // Visual flying animation
    if (toRect) {
      this.spawnFlyingCannon(item, fromRect, toRect);
    }

    this.renderBoard();
    this.renderDock();
  }

  processTunnels() {
    for (let r = 0; r < this.state.rows; r++) {
      for (let c = 0; c < this.state.cols; c++) {
        const cell = this.state.grid[r][c];
        if (cell && cell.type === "tunnel" && cell.queue.length > 0) {
          const targetR = r - 1;
          if (targetR >= 0 && this.state.grid[targetR][c] === null) {
            const spawned = cell.queue.shift();
            this.state.grid[targetR][c] = {
              type: "cannon",
              ...spawned,
              dir: "up",
              mystery: false,
              frozen: 0
            };
            if (cell.queue.length === 0) {
              this.state.grid[r][c] = null;
            }
          }
        }
      }
    }
  }

  spawnFlyingCannon(item, fromRect, toRect) {
    const theme = COLORS[item.color];
    const ghost = document.createElement("div");
    ghost.className = `flying-cannon ${theme.cssClass}`;
    ghost.style.left = `${fromRect.left}px`;
    ghost.style.top = `${fromRect.top}px`;
    ghost.style.width = `${fromRect.width}px`;
    ghost.style.height = `${fromRect.height}px`;
    ghost.innerHTML = `<span>${theme.emblem}</span><span>${item.ammo}</span>`;
    this.elFxLayer.appendChild(ghost);

    requestAnimationFrame(() => {
      const dx = toRect.left + toRect.width / 2 - (fromRect.left + fromRect.width / 2);
      const dy = toRect.top + toRect.height / 2 - (fromRect.top + fromRect.height / 2);
      ghost.style.transform = `translate(${dx}px, ${dy}px) scale(0.82)`;
      ghost.style.opacity = "0.2";
    });

    setTimeout(() => ghost.remove(), 250);
  }

  // Power-ups
  useExtraSlot() {
    if (this.state.status !== "playing") return;
    if (this.state.dockCapacity >= this.state.dockMaxCapacity) {
      this.showToast("已达到最大 6 个阵地槽位");
      return;
    }
    if (this.state.powerups.slot <= 0) {
      this.showToast("本关「扩槽位」次数已用完");
      return;
    }
    this.state.powerups.slot--;
    this.state.dockCapacity = this.state.dockMaxCapacity;
    this.state.dock.push(null);
    this.state.jamTimer = 0;
    sound.playPowerup();
    this.renderDock();
    this.updatePowerupButtons();
    this.showToast("✨ 成功解锁第 6 个炮台槽位！");
  }

  toggleAirlift() {
    if (this.state.status !== "playing") return;
    if (this.state.powerups.airlift <= 0) {
      this.showToast("本关「任意出炮」次数已用完");
      return;
    }
    this.state.airliftMode = !this.state.airliftMode;
    sound.playPowerup();
    this.renderBoard();
    this.updatePowerupButtons();
    if (this.state.airliftMode) {
      this.showToast("🧲 点击下方任意炮台，无视阻挡与冰封直接出战！");
    }
  }

  useFreeze() {
    if (this.state.status !== "playing") return;
    if (this.state.powerups.freeze <= 0) {
      this.showToast("本关「冰冻巨龙」次数已用完");
      return;
    }
    this.state.powerups.freeze--;
    this.state.freezeTimer = 6.0;
    sound.playFreeze();
    this.updatePowerupButtons();
    this.showToast("❄️ 巨龙已冻结 6 秒！");
  }

  useShuffle() {
    if (this.state.status !== "playing") return;
    if (this.state.powerups.shuffle <= 0) {
      this.showToast("本关「阵型洗牌」次数已用完");
      return;
    }
    const coords = [];
    const cannons = [];
    for (let r = 0; r < this.state.rows; r++) {
      for (let c = 0; c < this.state.cols; c++) {
        const cell = this.state.grid[r][c];
        if (cell && cell.type === "cannon") {
          coords.push({ r, c });
          cannons.push(cell);
        }
      }
    }
    if (cannons.length < 2) return;

    this.state.powerups.shuffle--;
    // Shuffle colors/ammo & reveal mystery cannons, putting a front-color cannon on top
    for (let i = cannons.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cannons[i], cannons[j]] = [cannons[j], cannons[i]];
    }
    const frontColor = this.state.segments[0]?.color;
    if (frontColor) {
      const idx = cannons.findIndex((x) => x.color === frontColor);
      if (idx > 0) [cannons[0], cannons[idx]] = [cannons[idx], cannons[0]];
    }

    coords.forEach((pos, idx) => {
      const item = cannons[idx];
      item.mystery = false;
      item.frozen = 0;
      if (pos.r === 0) item.dir = "up";
      this.state.grid[pos.r][pos.c] = item;
    });

    sound.playPowerup();
    this.renderBoard();
    this.updatePowerupButtons();
    this.showToast("🔀 阵型已洗牌并破除盲盒与冰封！");
  }

  updatePowerupButtons() {
    const pw = this.state.powerups;
    document.getElementById("pw-slot-count").textContent = pw.slot;
    document.getElementById("pw-airlift-count").textContent = pw.airlift;
    document.getElementById("pw-freeze-count").textContent = pw.freeze;
    document.getElementById("pw-shuffle-count").textContent = pw.shuffle;

    document.getElementById("pw-slot").disabled =
      pw.slot <= 0 || this.state.dockCapacity >= this.state.dockMaxCapacity;
    document.getElementById("pw-airlift").disabled = pw.airlift <= 0;
    document.getElementById("pw-airlift").classList.toggle("active", this.state.airliftMode);
    document.getElementById("pw-freeze").disabled = pw.freeze <= 0;
    document.getElementById("pw-shuffle").disabled = pw.shuffle <= 0;

    if (this.state.airliftMode) {
      this.elDockTip.textContent = "🧲 请选择任意炮台空降出战";
      this.elDockTip.className = "dock-tip airlift-active";
    } else {
      const occupied = this.state.dock.filter((x, i) => i < this.state.dockCapacity && x !== null).length;
      if (occupied >= this.state.dockCapacity) {
        this.elDockTip.textContent = "⚠️ 阵地已满，注意颜色匹配！";
        this.elDockTip.className = "dock-tip warn";
      } else {
        this.elDockTip.textContent = "点击下方无遮挡炮台出战";
        this.elDockTip.className = "dock-tip";
      }
    }
  }

  updateHUD() {
    const remain = this.state.segments.length;
    const total = this.state.totalSegments;
    this.elScales.textContent = `${remain} / ${total}`;
    const pct = total > 0 ? ((total - remain) / total) * 100 : 100;
    this.elProgressFill.style.width = `${pct.toFixed(1)}%`;

    if (remain > 0) {
      const frontColor = this.state.segments[0].color;
      let runHits = 0;
      for (const seg of this.state.segments) {
        if (seg.color !== frontColor) break;
        runHits += seg.hp;
      }
      const theme = COLORS[frontColor];
      this.elNextSwatch.style.background = theme.fill;
      this.elNextSwatch.style.color = theme.fill;
      this.elNextCount.textContent = `×${runHits}`;
    } else {
      this.elNextCount.textContent = "✓";
    }
  }

  loop(ts) {
    const dt = Math.min(0.05, this.lastFrame ? (ts - this.lastFrame) / 1000 : 0.016);
    this.lastFrame = ts;

    if (this.state) {
      this.update(dt);
      this.renderer.render(this.state);
    }

    requestAnimationFrame((t) => this.loop(t));
  }

  update(dt) {
    const st = this.state;
    st.time += dt;
    if (st.shake > 0) st.shake = Math.max(0, st.shake - dt * 22);

    // Update particles & floating texts even after game ends
    for (let i = st.particles.length - 1; i >= 0; i--) {
      const p = st.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 120 * dt;
      p.life -= dt;
      if (p.life <= 0) st.particles.splice(i, 1);
    }
    for (let i = st.floatingTexts.length - 1; i >= 0; i--) {
      const ft = st.floatingTexts[i];
      ft.y -= 32 * dt;
      ft.life -= dt;
      if (ft.life <= 0) st.floatingTexts.splice(i, 1);
    }

    // Segment hit flash decay
    for (const seg of st.segments) {
      if (seg.hitFlash > 0) seg.hitFlash = Math.max(0, seg.hitFlash - dt * 6);
    }

    if (st.status !== "playing") return;

    // Freeze timer
    if (st.freezeTimer > 0) {
      st.freezeTimer = Math.max(0, st.freezeTimer - dt);
      this.elFreezeBanner.classList.remove("hidden");
      this.elFreezeTimer.textContent = `${st.freezeTimer.toFixed(1)}s`;
    } else {
      this.elFreezeBanner.classList.add("hidden");
    }

    // Combo decay
    if (st.comboTimer > 0) {
      st.comboTimer -= dt;
      if (st.comboTimer <= 0) {
        st.combo = 0;
        this.elComboBadge.classList.add("hidden");
      }
    }

    // Advance Dragon along track
    if (st.segments.length > 0 && st.freezeTimer <= 0) {
      st.headProgress += st.config.dragonSpeed * dt;
      if (st.headProgress > st.maxHeadProgress) {
        st.maxHeadProgress = st.headProgress;
      }
    }

    // Danger vignette
    const inDanger = st.headProgress > 0.72;
    this.elDangerVignette.classList.toggle("hidden", !inDanger);

    // Check Defeat: Dragon reached Princess
    if (st.headProgress >= 0.985 && st.segments.length > 0) {
      this.endGame(false, "恶龙突破了防线，公主被抓走了！");
      return;
    }

    // Auto-fire from docked cannons
    this.updateDockFiring(dt);

    // Update projectiles
    this.updateProjectiles(dt);

    // Check Jam (all dock slots full and no matching cannon can fire)
    const activeSlots = st.dock.slice(0, st.dockCapacity);
    const isDockFull = activeSlots.every((c) => c !== null);
    const frontColor = st.segments[0]?.color;
    const hasMatch = activeSlots.some((c) => c && c.color === frontColor && c.ammo > 0);
    if (isDockFull && !hasMatch && st.projectiles.length === 0 && st.segments.length > 0) {
      st.jamTimer += dt;
      if (st.jamTimer >= 1.4 && st.powerups.slot <= 0) {
        this.endGame(false, "炮台阵地被无关颜色占满，无法继续集火！");
        return;
      }
    } else {
      st.jamTimer = 0;
    }

    // Check Victory
    if (st.segments.length === 0 && st.projectiles.length === 0) {
      this.endGame(true);
    }
  }

  updateDockFiring(dt) {
    const st = this.state;
    if (st.segments.length === 0) return;

    const frontColor = st.segments[0].color;

    // Count contiguous front color HP already targeted by in-flight projectiles
    const targetableIndices = [];
    for (let i = 0; i < st.segments.length; i++) {
      if (st.segments[i].color !== frontColor) break;
      const incoming = st.projectiles.filter((p) => p.targetSegId === st.segments[i].id).length;
      const remaining = st.segments[i].hp - incoming;
      for (let k = 0; k < remaining; k++) {
        targetableIndices.push(i);
      }
    }

    let targetCursor = 0;
    let dockChanged = false;

    for (let i = 0; i < st.dockCapacity; i++) {
      const cannon = st.dock[i];
      if (!cannon) continue;

      if (cannon.firingPulse > 0) cannon.firingPulse = Math.max(0, cannon.firingPulse - dt);
      if (cannon.cooldown > 0) cannon.cooldown -= dt;

      if (cannon.ammo <= 0) {
        st.dock[i] = null;
        sound.playCannonDone();
        dockChanged = true;
        continue;
      }

      if (cannon.color === frontColor && cannon.cooldown <= 0 && targetCursor < targetableIndices.length) {
        const segIdx = targetableIndices[targetCursor++];
        const seg = st.segments[segIdx];
        const targetPose =
          this.renderer.getSegmentPose(st.headProgress, segIdx) ||
          this.renderer.sampleTrack(st.headProgress);

        // Compute projectile start position at bottom edge of canvas aligned with dock slot
        const startX = ((i + 0.5) / st.dockCapacity) * this.renderer.w;
        const startY = this.renderer.h - 4;

        st.projectiles.push({
          x: startX,
          y: startY,
          prevX: startX,
          prevY: startY,
          targetSegId: seg.id,
          targetX: targetPose.x,
          targetY: targetPose.y,
          color: cannon.color,
          speed: 560
        });

        cannon.ammo--;
        cannon.cooldown = 0.2;
        cannon.firingPulse = 0.18;
        sound.playFire();

        // Update ammo text & trigger recoil DOM class smoothly
        const ammoEl = document.getElementById(`dock-ammo-${i}`);
        if (ammoEl) ammoEl.textContent = cannon.ammo;
        const cannonEl = document.getElementById(`dock-cannon-${i}`);
        if (cannonEl) {
          cannonEl.classList.remove("recoil");
          void cannonEl.offsetWidth;
          cannonEl.classList.add("recoil");
        }

        if (cannon.ammo <= 0) {
          // Small delay before clearing slot
          cannon.cooldown = 0.12;
        }
      }
    }

    if (dockChanged) {
      this.renderDock();
      this.updatePowerupButtons();
    }
  }

  updateProjectiles(dt) {
    const st = this.state;
    for (let i = st.projectiles.length - 1; i >= 0; i--) {
      const p = st.projectiles[i];
      const segIdx = st.segments.findIndex((s) => s.id === p.targetSegId);
      if (segIdx !== -1) {
        const pose = this.renderer.getSegmentPose(st.headProgress, segIdx);
        if (pose) {
          p.targetX = pose.x;
          p.targetY = pose.y;
        }
      }

      p.prevX = p.x;
      p.prevY = p.y;
      const dx = p.targetX - p.x;
      const dy = p.targetY - p.y;
      const dist = Math.hypot(dx, dy);
      const step = p.speed * dt;

      if (dist <= step + 8) {
        this.onProjectileHit(p, segIdx);
        st.projectiles.splice(i, 1);
      } else {
        p.x += (dx / dist) * step;
        p.y += (dy / dist) * step;
      }
    }
  }

  onProjectileHit(p, segIdx) {
    const st = this.state;
    const theme = COLORS[p.color];
    const targetIdx = segIdx !== -1 ? segIdx : 0;
    const seg = st.segments[targetIdx];

    // Spawn sparks
    for (let k = 0; k < 8; k++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 115;
      st.particles.push({
        x: p.targetX,
        y: p.targetY,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        r: 2 + Math.random() * 2.5,
        color: k % 2 === 0 ? theme.light : theme.fill,
        life: 0.35 + Math.random() * 0.2,
        maxLife: 0.55
      });
    }

    if (!seg) return;

    seg.hp--;
    seg.hitFlash = 1;

    if (seg.hp > 0) {
      // Armor cracked!
      sound.playHit(st.combo, true);
      st.floatingTexts.push({
        x: p.targetX,
        y: p.targetY - 10,
        text: "破甲!",
        color: "#e2e8f0",
        life: 0.65,
        maxLife: 0.65
      });
    } else {
      // Segment shattered!
      st.segments.splice(targetIdx, 1);
      st.destroyedSegments++;
      st.combo++;
      if (st.combo > st.maxCombo) st.maxCombo = st.combo;
      st.comboTimer = 2.0;

      // Juicy knockback along track!
      st.headProgress = Math.max(0.11, st.headProgress - 0.014);
      st.shake = Math.min(4.5, 1.5 + st.combo * 0.15);

      sound.playHit(st.combo, false);

      if (st.combo >= 3) {
        this.elComboBadge.classList.remove("hidden");
        this.elComboText.textContent = `COMBO ×${st.combo}`;
      }

      if (st.combo % 5 === 0) {
        st.floatingTexts.push({
          x: p.targetX,
          y: p.targetY - 12,
          text: `连击 ×${st.combo}!`,
          color: "#ffd166",
          life: 0.85,
          maxLife: 0.85
        });
      }
    }

    this.updateHUD();
  }

  endGame(won, loseReason = "") {
    const st = this.state;
    st.status = won ? "won" : "lost";

    const safetyPct = Math.max(0, Math.round((1 - st.maxHeadProgress) * 100));
    let stars = 0;
    if (won) {
      stars = safetyPct >= 42 ? 3 : safetyPct >= 22 ? 2 : 1;
      const prevStars = this.progress.stars[st.levelNum] || 0;
      this.progress.stars[st.levelNum] = Math.max(prevStars, stars);
      if (st.levelNum >= this.progress.unlocked && st.levelNum < LEVEL_CONFIGS.length) {
        this.progress.unlocked = st.levelNum + 1;
      }
      saveProgress(this.progress);
      sound.playVictory();
    } else {
      sound.playDefeat();
    }

    document.getElementById("result-badge").textContent = won ? "🎉" : "🐉";
    document.getElementById("result-title").textContent = won
      ? st.levelNum === LEVEL_CONFIGS.length
        ? "全关卡通关！勇者无敌！"
        : "成功救出公主！"
      : "营救失败";
    document.getElementById("result-desc").textContent = won
      ? `第 ${st.levelNum} 关「${st.config.name}」已击溃恶龙，公主平安无事！`
      : loseReason;

    const starEls = document.querySelectorAll("#result-stars .star");
    starEls.forEach((el, idx) => el.classList.toggle("lit", idx < stars));

    document.getElementById("stat-combo").textContent = `×${st.maxCombo}`;
    document.getElementById("stat-scales").textContent = `${st.destroyedSegments}/${st.totalSegments}`;
    document.getElementById("stat-safety").textContent = `${safetyPct}%`;

    const btnNext = document.getElementById("btn-result-next");
    if (won) {
      btnNext.classList.remove("hidden");
      btnNext.textContent = st.levelNum < LEVEL_CONFIGS.length ? "下一关" : "再战第 1 关";
    } else {
      btnNext.classList.add("hidden");
    }

    setTimeout(() => {
      this.modalResult.classList.remove("hidden");
    }, won ? 450 : 250);
  }

  openLevelsModal() {
    const grid = document.getElementById("levels-grid");
    grid.innerHTML = "";
    LEVEL_CONFIGS.forEach((cfg) => {
      const unlocked = cfg.id <= this.progress.unlocked;
      const stars = this.progress.stars[cfg.id] || 0;
      const btn = document.createElement("button");
      btn.className = "level-card";
      if (cfg.id === this.currentLevelNum) btn.classList.add("current");
      if (!unlocked) btn.classList.add("locked");
      btn.disabled = !unlocked;
      btn.innerHTML = `
        <span class="level-card-num">${unlocked ? `第 ${cfg.id} 关` : "🔒"}</span>
        <span class="level-card-name">${cfg.name}</span>
        <span class="level-card-stars">${"★".repeat(stars)}${"☆".repeat(3 - stars)}</span>
      `;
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

new DragonRescueGame();
