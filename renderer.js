import { PALETTE } from "./levels.js?v=6";

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, rad);
}

export class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.w = 393;
    this.h = 852;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.layout = null;
    this.resize();
  }

  resize(state = null) {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this.w = rect.width;
    this.h = rect.height;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.computeLayout(state);
  }

  computeLayout(state) {
    const w = this.w;
    const h = this.h;

    // Exact vertical proportions from the gameplay video:
    // 0% .. 10%: Cute Peeking White Cat Header
    // 10% .. 51%: 28x28 Framed Glossy Jelly-Cube Pixel Board
    // 51% .. 68%: Light Steel-Blue Station Plaza + 6 Upright White-Dashed Slots (5 + 1 解锁)
    // 68% .. 100%: Slate-Blue 4-Column Top-Down Car Queue (Row 0, Row 1 + Row 2 peeking above bottom bar)
    const catHeaderH = Math.max(66, Math.round(h * 0.095));
    const boardMaxH = Math.round(h * 0.415);
    const sideRailW = Math.max(16, Math.round(w * 0.055));
    const boardMaxW = w - sideRailW * 2 - 8;

    const rows = state ? state.rows : 28;
    const cols = state ? state.cols : 28;
    const cell = Math.max(8, Math.min(14, Math.min(boardMaxW / cols, boardMaxH / rows)));
    const boardW = cell * cols;
    const boardH = cell * rows;
    const boardLeft = Math.round((w - boardW) / 2);
    const boardTop = catHeaderH;
    const boardBottom = Math.round(boardTop + boardH);

    // Middle Plaza & 6 Upright Parking Slots
    const trayTop = Math.round(Math.max(boardBottom + 104, h * 0.672));
    const plazaCenterY = Math.round((boardBottom + trayTop) / 2) + 4;

    const totalSlots = 6;
    const slotPadX = Math.max(16, Math.round(w * 0.055));
    const slotSpanW = w - slotPadX * 2;
    const slotGap = 8;
    const slotW = Math.min(54, (slotSpanW - slotGap * (totalSlots - 1)) / totalSlots);
    const slotH = Math.min(76, Math.max(58, (trayTop - boardBottom) * 0.56));
    const slotsStartX = Math.round((w - (slotW * totalSlots + slotGap * (totalSlots - 1))) / 2);

    const slots = [];
    for (let i = 0; i < totalSlots; i++) {
      slots.push({
        index: i,
        x: slotsStartX + i * (slotW + slotGap) + slotW / 2,
        y: plazaCenterY,
        w: slotW,
        h: slotH
      });
    }

    // VIP Temporary Buffer Positions (right above slots when player uses 移出 tool!)
    const vipY = Math.round(boardBottom + (plazaCenterY - slotH / 2 - boardBottom) * 0.52);

    // Bottom 4-Column Car Queue Tray (above bottom tool buttons ~68px)
    const bottomBarH = 68;
    const availTrayH = h - trayTop - bottomBarH;
    const laneCount = 4;
    const carW = Math.min(60, Math.max(46, Math.round(w * 0.142)));
    const carH = Math.min(92, Math.max(70, Math.round(Math.min(carW * 1.56, availTrayH * 0.46))));
    const laneGap = Math.min(22, Math.max(12, Math.round((w - carW * laneCount) / (laneCount + 1.4))));
    const lanesTotalW = carW * laneCount + laneGap * (laneCount - 1);
    const lanesStartX = Math.round((w - lanesTotalW) / 2);
    const row0CenterY = trayTop + 16 + carH / 2;
    const rowStepY = carH + 14;

    const laneXs = [];
    for (let k = 0; k < laneCount; k++) {
      laneXs.push(lanesStartX + k * (carW + laneGap) + carW / 2);
    }

    this.layout = {
      w,
      h,
      catHeaderH,
      sideRailW,
      cell,
      boardW,
      boardH,
      boardLeft,
      boardTop,
      boardBottom,
      trayTop,
      slots,
      slotW,
      slotH,
      vipY,
      carW,
      carH,
      laneXs,
      row0CenterY,
      rowStepY
    };
    return this.layout;
  }

  // Hit-test canvas tap: returns { type: 'lane_car', laneIndex, rowIndex } | { type: 'locked_slot' } | null
  hitTest(px, py, state) {
    if (!this.layout) return null;
    const L = this.layout;

    // 1. Check locked 6th slot ("解锁")
    if (state.unlockedSlots < 6) {
      const s6 = L.slots[5];
      if (
        px >= s6.x - s6.w / 2 - 4 &&
        px <= s6.x + s6.w / 2 + 4 &&
        py >= s6.y - s6.h / 2 - 4 &&
        py <= s6.y + s6.h / 2 + 4
      ) {
        return { type: "locked_slot" };
      }
    }

    // 2. Check 4 vertical car lanes
    if (py >= L.trayTop - 6) {
      for (let k = 0; k < 4; k++) {
        const lx = L.laneXs[k];
        if (Math.abs(px - lx) <= L.carW * 0.56) {
          const lane = state.lanes[k];
          for (let r = 0; r < Math.min(3, lane.length); r++) {
            const slide = state.laneSlides[k] || 0;
            const cy = L.row0CenterY + (r + slide) * L.rowStepY;
            if (Math.abs(py - cy) <= L.carH * 0.54) {
              return { type: "lane_car", laneIndex: k, rowIndex: r };
            }
          }
        }
      }
    }

    return null;
  }

  render(state) {
    if (!this.layout) this.computeLayout(state);
    const ctx = this.ctx;
    const L = this.layout;

    ctx.save();
    this.drawBackgroundAndCat(ctx, L, state);
    this.drawBoardFrameAndBlocks(ctx, L, state);
    this.drawDockSlotsAndCars(ctx, L, state);
    this.drawVipCars(ctx, L, state);
    this.drawBottomCarQueues(ctx, L, state);
    this.drawLeapingCars(ctx, state);
    this.drawRunningBlocks(ctx, L, state);
    this.drawThumbsUpStickers(ctx, state);
    this.drawParticles(ctx, state.particles);
    ctx.restore();
  }

  // 1. Top Off-White Backdrop + Cute Peeking White Cat Mascot + Plaza + Bottom Slate Tray
  drawBackgroundAndCat(ctx, L, state) {
    const { w, h } = L;

    // Middle station steel-blue plaza (#a8b9cf)
    ctx.fillStyle = "#a8b9cf";
    ctx.fillRect(0, 0, w, L.trayTop);

    // Top soft snow-lavender sky header behind the peeking cat
    const skyH = L.boardTop + 20;
    const skyGrad = ctx.createLinearGradient(0, 0, 0, skyH);
    skyGrad.addColorStop(0, "#fbfafd");
    skyGrad.addColorStop(1, "#ecebf4");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, L.boardTop + 4);

    // Cute Peeking Cartoon White Cat centered above the board!
    const catCx = w / 2;
    const catBottomY = L.boardTop + 2;
    const catR = Math.min(82, Math.max(60, L.catHeaderH * 0.92));

    ctx.save();
    ctx.translate(catCx, catBottomY);

    // Cat Ears (left & right)
    const drawCatEar = (sign) => {
      ctx.save();
      ctx.scale(sign, 1);
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#91899f";
      ctx.lineWidth = 2.6;
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(catR * 0.42, -catR * 0.65);
      ctx.lineTo(catR * 0.78, -catR * 1.12);
      ctx.lineTo(catR * 0.88, -catR * 0.36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Pink inner ear
      ctx.fillStyle = "#f9b7c6";
      ctx.beginPath();
      ctx.moveTo(catR * 0.52, -catR * 0.65);
      ctx.lineTo(catR * 0.73, -catR * 0.98);
      ctx.lineTo(catR * 0.8, -catR * 0.46);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    drawCatEar(-1);
    drawCatEar(1);

    // Fluffy White Cat Head Dome
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#91899f";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 6, catR * 0.96, catR * 0.86, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cute eyebrows dots
    ctx.fillStyle = "#453a54";
    ctx.beginPath();
    ctx.ellipse(-catR * 0.33, -catR * 0.46, 3.6, 2.2, -0.2, 0, Math.PI * 2);
    ctx.ellipse(catR * 0.33, -catR * 0.46, 3.6, 2.2, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Curved Happy Eyes (^  ^) — wiggles slightly when cheering!
    const cheerLift = state.catCheerTimer > 0 ? Math.sin(state.time * 18) * 2 : 0;
    ctx.strokeStyle = "#423752";
    ctx.lineWidth = 3.8;
    ctx.lineCap = "round";
    for (const sign of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(sign * catR * 0.36, -catR * 0.21 - cheerLift, catR * 0.14, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }

    // Cute ":3" / "ω" Cat Mouth
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(-6.5, -catR * 0.11, 6.5, 0.15, Math.PI - 0.1);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(6.5, -catR * 0.11, 6.5, 0.1, Math.PI - 0.15);
    ctx.stroke();

    // Rosy Pink Blush Cheeks with "///" lines
    for (const sign of [-1, 1]) {
      const bx = sign * catR * 0.56;
      const by = -catR * 0.11;
      ctx.fillStyle = "rgba(255, 168, 186, 0.55)";
      ctx.beginPath();
      ctx.ellipse(bx, by, 14, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(240, 128, 152, 0.6)";
      ctx.lineWidth = 1.3;
      for (let s = -4; s <= 4; s += 4) {
        ctx.beginPath();
        ctx.moveTo(bx + s - 1.5, by + 3);
        ctx.lineTo(bx + s + 1.5, by - 3);
        ctx.stroke();
      }
    }

    // Left & Right White Paws gripping the top edge of the board!
    for (const sign of [-1, 1]) {
      const px = sign * catR * 0.94;
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#91899f";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(px, -2, 20, 11, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();

    // Bottom Slate-Blue Car Queue Tray (#738da8)
    const trayGrad = ctx.createLinearGradient(0, L.trayTop, 0, h);
    trayGrad.addColorStop(0, "#7690ab");
    trayGrad.addColorStop(1, "#67819c");
    ctx.fillStyle = trayGrad;
    ctx.fillRect(0, L.trayTop, w, h - L.trayTop);

    // Subtle crisp top divider line on car tray
    ctx.fillStyle = "rgba(220, 233, 248, 0.55)";
    ctx.fillRect(0, L.trayTop, w, 2);
  }

  // 2. White Curved Side Rails + 28x28 Glossy 3D Jelly-Cube Pixel Board
  drawBoardFrameAndBlocks(ctx, L, state) {
    // Left & Right White Side Rails with rounded bottom flare (matches video frame!)
    const drawRail = (isLeft) => {
      const rw = L.boardLeft + 4;
      const rx = isLeft ? -10 : L.boardLeft + L.boardW - 4;
      const rh = L.boardH + 14;

      ctx.save();
      ctx.fillStyle = "rgba(52, 72, 98, 0.22)";
      roundRectPath(ctx, rx, L.boardTop - 2, rw + 10, rh + 4, 14);
      ctx.fill();

      ctx.fillStyle = "#f4f7fc";
      roundRectPath(ctx, rx, L.boardTop - 4, rw + 10, rh, 14);
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    };
    drawRail(true);
    drawRail(false);

    // Inner recessed board canvas backdrop (visible as artwork gets carved away!)
    ctx.fillStyle = "#b8c8dc";
    roundRectPath(ctx, L.boardLeft - 2, L.boardTop - 2, L.boardW + 4, L.boardH + 4, 6);
    ctx.fill();

    const cell = L.cell;
    const board = state.board;
    const rows = state.rows;
    const cols = state.cols;

    // Draw remaining blocks top-to-bottom so 3D base bevels overlap cleanly
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const blk = board[r][c];
        if (!blk) continue;

        const theme = PALETTE[blk.color];
        const x = L.boardLeft + c * cell;
        const y = L.boardTop + r * cell;
        const s = cell - 0.5;
        const rad = Math.max(2.2, s * 0.26);

        // Check if cell directly below is empty/bottom curb -> draw cute tiny legs!
        const hasOpenBottom = r === rows - 1 || board[r + 1][c] === null;
        if (hasOpenBottom) {
          const legW = Math.max(2, s * 0.22);
          const legH = Math.max(2.8, s * 0.3);
          ctx.fillStyle = theme.dark;
          ctx.fillRect(x + s * 0.2, y + s - 0.5, legW, legH);
          ctx.fillRect(x + s * 0.58, y + s - 0.5, legW, legH);
        }

        // 3D dark base bevel
        ctx.fillStyle = theme.dark;
        roundRectPath(ctx, x, y + 1.5, s, s, rad);
        ctx.fill();

        // Main plump jelly-cube face
        ctx.fillStyle = theme.body;
        roundRectPath(ctx, x, y, s, s - 0.6, rad);
        ctx.fill();

        // Top glossy rim & white specular dot in upper-left corner!
        ctx.fillStyle = theme.roof;
        roundRectPath(ctx, x + 0.8, y + 0.6, s - 1.6, s * 0.42, rad * 0.7);
        ctx.fill();

        ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
        ctx.beginPath();
        ctx.arc(x + s * 0.28, y + s * 0.26, Math.max(1, s * 0.11), 0, Math.PI * 2);
        ctx.fill();

        // Occasional cute little yellow face sticker bubble (like 00:04 & 00:13 in video!)
        if (blk.emojiTimer > 0) {
          this.drawTinyFaceSticker(ctx, x + s / 2, y + s / 2, Math.max(6.5, s * 0.72), blk.emoji);
        }
      }
    }
  }

  drawTinyFaceSticker(ctx, cx, cy, r, mood) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = "#ffd43b";
    ctx.strokeStyle = "#5c3c00";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#3b2300";
    ctx.beginPath();
    ctx.arc(-r * 0.34, -r * 0.12, 1.1, 0, Math.PI * 2);
    ctx.arc(r * 0.34, -r * 0.12, 1.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#3b2300";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    if (mood === "pout") {
      ctx.arc(0, r * 0.42, r * 0.28, Math.PI * 1.15, Math.PI * 1.85);
    } else {
      ctx.arc(0, r * 0.12, r * 0.3, 0.2, Math.PI - 0.2);
    }
    ctx.stroke();
    ctx.restore();
  }

  // 3. Middle 6 Upright White-Dashed Parking Slots (5 free + 1 解锁)
  drawDockSlotsAndCars(ctx, L, state) {
    for (let i = 0; i < L.slots.length; i++) {
      const sl = L.slots[i];
      const unlocked = i < state.unlockedSlots;
      const flash = state.slotFlash[i] || 0;

      ctx.save();
      ctx.translate(sl.x, sl.y);

      if (!unlocked) {
        // Shaded 6th Locked Slot with Video-style Camera Icon + "解锁"
        ctx.fillStyle = "rgba(68, 84, 108, 0.45)";
        roundRectPath(ctx, -sl.w / 2, -sl.h / 2, sl.w, sl.h, 11);
        ctx.fill();

        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = "rgba(242, 248, 255, 0.85)";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.setLineDash([]);

        // Cute white camera/unlock icon
        ctx.fillStyle = "#ffffff";
        roundRectPath(ctx, -10, -14, 15, 11, 3);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(5, -10);
        ctx.lineTo(10, -13);
        ctx.lineTo(10, -4);
        ctx.lineTo(5, -7);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = "#7a90ad";
        ctx.beginPath();
        ctx.moveTo(-4, -11);
        ctx.lineTo(1, -8.5);
        ctx.lineTo(-4, -6);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = "#ffffff";
        ctx.font = "900 12px 'PingFang SC', 'Microsoft YaHei', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("解锁", 0, 11);
      } else {
        // Landing pink/white glow flash (like 00:14 in video!)
        if (flash > 0) {
          ctx.fillStyle = `rgba(255, 182, 212, ${(flash * 0.45).toFixed(2)})`;
          roundRectPath(ctx, -sl.w / 2, -sl.h / 2, sl.w, sl.h, 11);
          ctx.fill();
        } else {
          ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
          roundRectPath(ctx, -sl.w / 2, -sl.h / 2, sl.w, sl.h, 11);
          ctx.fill();
        }

        ctx.setLineDash([6, 4.5]);
        ctx.strokeStyle =
          flash > 0 ? "#ffe3f0" : "rgba(238, 245, 255, 0.78)";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();

      // Draw parked upright car if arrived!
      const car = state.dock[i];
      if (unlocked && car && car.arrived) {
        const bounce = 1 + Math.sin(car.bounce * Math.PI) * 0.09;
        ctx.save();
        ctx.translate(sl.x, sl.y);
        ctx.scale(bounce, bounce);
        this.drawTopDownCollectorCar(ctx, 0, 0, sl.w * 0.9, sl.h * 0.94, car.color, car.seats, {
          active: true,
          shimmer: 0
        });
        ctx.restore();
      }
    }
  }

  // Temporary VIP floating cars right above slots (created by 移出 tool!)
  drawVipCars(ctx, L, state) {
    if (!state.vipCars.length) return;
    const count = state.vipCars.length;
    const w = L.slotW * 0.84;
    const h = L.slotH * 0.86;
    const gap = 10;
    const startX = (L.w - (count * w + (count - 1) * gap)) / 2 + w / 2;

    state.vipCars.forEach((car, idx) => {
      const cx = startX + idx * (w + gap);
      const cy = L.vipY;
      car.renderX = cx;
      car.renderY = cy;
      const bounce = 1 + Math.sin((car.bounce || 0) * Math.PI) * 0.09;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(bounce, bounce);
      this.drawTopDownCollectorCar(ctx, 0, 0, w, h, car.color, car.seats, {
        active: true,
        shimmer: 0
      });
      ctx.restore();
    });
  }

  // 4. Bottom 4-Column Car Queue (NO ARROWS, only bold capacity numbers, top row bright & clickable!)
  drawBottomCarQueues(ctx, L, state) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, L.trayTop, L.w, L.h - L.trayTop);
    ctx.clip();

    for (let k = 0; k < 4; k++) {
      const lane = state.lanes[k];
      const lx = L.laneXs[k];
      const slide = state.laneSlides[k] || 0;

      // Render up to 3 visible rows (Row 0, Row 1, and Row 2 peeking from bottom!)
      for (let r = Math.min(2, lane.length - 1); r >= 0; r--) {
        const car = lane[r];
        const cy = L.row0CenterY + (r + slide) * L.rowStepY;
        const isTopRow = r === 0;
        const wobble = isTopRow ? 0 : (car.nudgeTimer > 0 ? Math.sin(car.nudgeTimer * 35) * 3 : 0);

        // Periodic diagonal golden sparkle sweep across Row 0 clickable cars (matches 00:11-00:15 in video!)
        const shimmerPhase = isTopRow ? ((state.time * 0.85 + k * 0.37) % 2.4) : -1;
        const shimmer = shimmerPhase >= 0 && shimmerPhase <= 0.75 ? shimmerPhase / 0.75 : -1;

        this.drawTopDownCollectorCar(
          ctx,
          lx + wobble,
          cy,
          L.carW,
          L.carH,
          car.color,
          car.seats,
          {
            active: isTopRow,
            shimmer
          }
        );
      }
    }

    ctx.restore();
  }

  // Cars mid-air leaping from Row 0 into a Dock Slot (with dynamic bank angle like 00:07 & 00:14!)
  drawLeapingCars(ctx, state) {
    for (const fc of state.leapingCars) {
      const u = Math.min(1, fc.t / fc.duration);
      const inv = 1 - u;
      const x = inv * inv * fc.sx + 2 * inv * u * fc.cx + u * u * fc.tx;
      const y = inv * inv * fc.sy + 2 * inv * u * fc.cy + u * u * fc.ty;
      const tilt = Math.sin(u * Math.PI) * fc.maxTilt;
      const scale = 1 + Math.sin(u * Math.PI) * 0.1;
      const w = fc.sw + (fc.tw - fc.sw) * u;
      const h = fc.sh + (fc.th - fc.sh) * u;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(tilt);
      ctx.scale(scale, scale);
      this.drawTopDownCollectorCar(ctx, 0, 0, w, h, fc.color, fc.seats, {
        active: true,
        shimmer: -1
      });
      ctx.restore();
    }
  }

  // Authentic Top-Down 3D Collector Car (Side Mirrors, Hood Creases, Windshields, Bold Capacity Number, NO ARROWS!)
  drawTopDownCollectorCar(ctx, cx, cy, W, H, colorCode, seats, opts = {}) {
    const theme = PALETTE[colorCode];
    const active = opts.active !== false;
    const rad = Math.min(14, W * 0.3);

    ctx.save();
    ctx.translate(cx, cy);

    // Oval ground shadow
    ctx.fillStyle = "rgba(18, 28, 44, 0.34)";
    ctx.beginPath();
    ctx.ellipse(0, 4, W * 0.49, H * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();

    // Protruding Left & Right Side Mirrors (just below front windshield, facing UP!)
    const mirrorY = -H * 0.14;
    ctx.fillStyle = theme.body;
    ctx.strokeStyle = "rgba(0, 0, 0, 0.35)";
    ctx.lineWidth = 1;
    roundRectPath(ctx, -W / 2 - 4, mirrorY, 5.5, 7, 2.5);
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, W / 2 - 1.5, mirrorY, 5.5, 7, 2.5);
    ctx.fill();
    ctx.stroke();

    // Lower 3D Chassis Bumper Base
    ctx.fillStyle = theme.dark;
    roundRectPath(ctx, -W / 2, -H / 2 + 3, W, H, rad);
    ctx.fill();

    // Main Glossy Sculpted Car Body (facing UP: -Y is front hood, +Y is rear trunk!)
    const bodyGrad = ctx.createLinearGradient(-W / 2, -H / 2, W / 2, H / 2);
    bodyGrad.addColorStop(0, theme.roof);
    bodyGrad.addColorStop(0.55, theme.body);
    bodyGrad.addColorStop(1, theme.dark);
    ctx.fillStyle = bodyGrad;
    roundRectPath(ctx, -W / 2, -H / 2, W, H - 1.5, rad);
    ctx.fill();

    ctx.strokeStyle = "rgba(14, 22, 34, 0.35)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Front Headlights at top bumper (-H/2)
    ctx.fillStyle = "#fff7ba";
    ctx.beginPath();
    ctx.ellipse(-W * 0.3, -H / 2 + 2.2, 4.2, 2.0, -0.2, 0, Math.PI * 2);
    ctx.ellipse(W * 0.3, -H / 2 + 2.2, 4.2, 2.0, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Subtle sculpted front hood lines
    ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-W * 0.26, -H * 0.43);
    ctx.lineTo(-W * 0.22, -H * 0.27);
    ctx.moveTo(W * 0.26, -H * 0.43);
    ctx.lineTo(W * 0.22, -H * 0.27);
    ctx.stroke();

    // Dark Tinted Wrap-Around Cabin Glass (Front Windshield + Side Windows + Rear Window)
    const cabinTop = -H * 0.26;
    const cabinH = H * 0.62;
    ctx.fillStyle = "#1b2432";
    roundRectPath(ctx, -W * 0.42, cabinTop, W * 0.84, cabinH, rad * 0.65);
    ctx.fill();

    // Windshield subtle sky sheen
    ctx.fillStyle = "rgba(195, 230, 255, 0.24)";
    roundRectPath(ctx, -W * 0.34, cabinTop + 2, W * 0.68, H * 0.08, 3);
    ctx.fill();

    // Plump Glossy Center Roof Panel (holds the bold capacity number!)
    const roofTop = -H * 0.14;
    const roofH = H * 0.43;
    const roofW = W * 0.74;
    const roofGrad = ctx.createLinearGradient(0, roofTop, 0, roofTop + roofH);
    roofGrad.addColorStop(0, theme.roof);
    roofGrad.addColorStop(1, theme.body);
    ctx.fillStyle = roofGrad;
    roundRectPath(ctx, -roofW / 2, roofTop, roofW, roofH, 7);
    ctx.fill();

    // Top-left roof specular highlight
    ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
    roundRectPath(ctx, -roofW / 2 + 2.5, roofTop + 2, roofW - 5, roofH * 0.22, 4);
    ctx.fill();

    // Rear Taillights at bottom bumper (+H/2)
    ctx.fillStyle = "#ff4548";
    ctx.beginPath();
    ctx.ellipse(-W * 0.28, H / 2 - 1.2, 4, 1.6, 0, 0, Math.PI * 2);
    ctx.ellipse(W * 0.28, H / 2 - 1.2, 4, 1.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dim waiting rows (Row 1+) subtly so Row 0 clearly pops as clickable!
    if (!active) {
      ctx.fillStyle = "rgba(14, 22, 34, 0.22)";
      roundRectPath(ctx, -W / 2, -H / 2, W, H + 1.5, rad);
      ctx.fill();
    }

    // Periodic golden sparkle gleam across clickable Row 0 cars!
    if (opts.shimmer !== undefined && opts.shimmer >= 0) {
      ctx.save();
      roundRectPath(ctx, -W / 2, -H / 2, W, H, rad);
      ctx.clip();
      const sy = -H * 0.7 + opts.shimmer * H * 1.4;
      const gleam = ctx.createLinearGradient(-W / 2, sy - 14, W / 2, sy + 14);
      gleam.addColorStop(0, "rgba(255, 245, 190, 0)");
      gleam.addColorStop(0.5, "rgba(255, 248, 200, 0.52)");
      gleam.addColorStop(1, "rgba(255, 245, 190, 0)");
      ctx.fillStyle = gleam;
      ctx.fillRect(-W / 2, -H / 2, W, H);
      ctx.restore();
    }

    // Bold Capacity Number centered on the roof (NO ARROWS!)
    const numStr = String(seats);
    const fontSize = Math.round(Math.min(20, W * 0.37));
    const numY = roofTop + roofH / 2 + 1;
    ctx.font = `900 ${fontSize}px 'Segoe UI', 'PingFang SC', sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 4.2;
    ctx.strokeStyle = "#141a24";
    ctx.strokeText(numStr, 0, numY);
    ctx.fillStyle = active ? "#ffffff" : "#bcc8d8";
    ctx.fillText(numStr, 0, numY);

    ctx.restore();
  }

  // Little colored block-people visibly waddling & trotting out of the breach and across the plaza into the car!
  drawRunningBlocks(ctx, L, state) {
    const baseS = Math.max(12, L.cell * 1.18);
    for (const rb of state.runners) {
      if (rb.t < 0) continue;
      const theme = PALETTE[rb.color];
      const u = Math.min(1, rb.t / rb.duration);

      // 2-stage natural walking path:
      // Stage 1 (0 .. rb.splitU): walk down out of the carved breach to the bottom sidewalk (rb.wx, rb.wy)
      // Stage 2 (rb.splitU .. 1): trot across the open plaza to the car's front hood (rb.tx, rb.ty)!
      let x;
      let y;
      if (u <= rb.splitU && rb.splitU > 0.02) {
        const p = u / rb.splitU;
        x = rb.sx + (rb.wx - rb.sx) * p;
        y = rb.sy + (rb.wy - rb.sy) * p;
      } else {
        const p = rb.splitU < 0.98 ? (u - rb.splitU) / (1 - rb.splitU) : u;
        const inv = 1 - p;
        x = inv * inv * rb.wx + 2 * inv * p * rb.cx + p * p * rb.tx;
        y = inv * inv * rb.wy + 2 * inv * p * rb.cy + p * p * rb.ty;
      }

      // Expressive chibi walking cycle: ~5.5 full left-right steps along the walk + cute dive hop at the end!
      const walkCycle = rb.t * 21 + rb.phase;
      const stepWave = Math.sin(walkCycle);
      const stepBounce = Math.abs(stepWave) * 3.2;
      const diveArc = u > 0.84 ? Math.sin(((u - 0.84) / 0.16) * Math.PI) * 8 : 0;
      const waddleTilt = stepWave * 0.16;
      const s = u > 0.9 ? baseS * (1 - (u - 0.9) * 2.2) : baseS;

      ctx.save();
      // Ground footstep shadow
      ctx.fillStyle = "rgba(20, 32, 50, 0.26)";
      ctx.beginPath();
      ctx.ellipse(x, y + s * 0.62, s * 0.42, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(x, y - stepBounce - diveArc);
      ctx.rotate(waddleTilt);

      // Alternating stepping legs (one lifts forward, one pushes back!)
      const leftLegLift = Math.max(0, stepWave) * 2.8;
      const rightLegLift = Math.max(0, -stepWave) * 2.8;
      const legW = Math.max(2.6, s * 0.23);
      const legH = Math.max(4.2, s * 0.36);

      ctx.fillStyle = theme.dark;
      roundRectPath(ctx, -s * 0.3, s * 0.26 - leftLegLift, legW, legH, 1.5);
      ctx.fill();
      roundRectPath(ctx, s * 0.07, s * 0.26 - rightLegLift, legW, legH, 1.5);
      ctx.fill();

      // Cute swinging little arms on left & right sides
      ctx.fillStyle = theme.roof;
      roundRectPath(ctx, -s * 0.56, -s * 0.06 + stepWave * 1.8, s * 0.16, s * 0.32, 1.5);
      ctx.fill();
      roundRectPath(ctx, s * 0.4, -s * 0.06 - stepWave * 1.8, s * 0.16, s * 0.32, 1.5);
      ctx.fill();

      // 3D cube torso/head shadow bevel
      ctx.fillStyle = theme.dark;
      roundRectPath(ctx, -s * 0.45, -s * 0.46 + 1.8, s * 0.9, s * 0.84, 3.2);
      ctx.fill();

      // Plump glossy block head/body
      ctx.fillStyle = theme.body;
      roundRectPath(ctx, -s * 0.45, -s * 0.46, s * 0.9, s * 0.78, 3.2);
      ctx.fill();

      ctx.strokeStyle = "rgba(15, 23, 38, 0.3)";
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // Top glossy highlight + tiny white shine dot
      ctx.fillStyle = theme.roof;
      roundRectPath(ctx, -s * 0.38, -s * 0.41, s * 0.76, s * 0.28, 2);
      ctx.fill();

      ctx.restore();
    }
  }

  // Cute 3D Thumbs-Up (👍) bouncing sticker when a slot car finishes (00:02, 00:10, 00:11 in video!)
  drawThumbsUpStickers(ctx, state) {
    for (const th of state.thumbsUps) {
      const u = 1 - th.life / th.maxLife;
      const popScale = u < 0.25 ? 0.5 + (u / 0.25) * 0.7 : 1.2 - ((u - 0.25) / 0.75) * 0.25;
      const alpha = th.life < 0.18 ? th.life / 0.18 : 1;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(th.x, th.y - u * 8);
      ctx.scale(popScale, popScale);

      // Warm peach-cream 3D hand vector (clean cross-platform 👍!)
      ctx.fillStyle = "#f2b895";
      ctx.strokeStyle = "#6e4228";
      ctx.lineWidth = 2;
      ctx.lineJoin = "round";

      // Fist palm & curled fingers
      roundRectPath(ctx, -8, -4, 18, 15, 5);
      ctx.fill();
      ctx.stroke();

      // Upward thumb!
      ctx.beginPath();
      ctx.moveTo(-4, -4);
      ctx.lineTo(-3, -14);
      ctx.quadraticCurveTo(2, -16, 3, -10);
      ctx.lineTo(2, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Blue cuff sleeve on left
      ctx.fillStyle = "#3c8dff";
      roundRectPath(ctx, -14, -3, 7, 14, 2.5);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }
  }

  drawParticles(ctx, particles) {
    for (const pt of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot || 0);
      ctx.fillStyle = pt.color;
      if (pt.confetti) {
        ctx.fillRect(-pt.r, -pt.r * 0.55, pt.r * 2, pt.r * 1.1);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, pt.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}
