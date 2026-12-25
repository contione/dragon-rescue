import { PALETTE } from "./levels.js?v=7";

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

    // Full-Bleed Upper Frame matching Image 1 (第161关):
    // - Compact 34px peeking cat strip at very top (no wasted top white bar!)
    // - Thin 15px outer curved white rails on left & right (board fills ~92% of width!)
    const boardTop = Math.max(32, Math.round(h * 0.042));
    const minSideBezel = Math.max(14, Math.round(w * 0.042));
    const boardMaxW = w - minSideBezel * 2;
    // Let the portrait board use more of the upper playfield. The old 48.5%
    // cap made short phone viewports shrink the artwork and leave wide side gaps.
    const boardMaxH = Math.round(h * 0.56);

    const rows = state ? state.rows : 34;
    const cols = state ? state.cols : 30;
    const cell = Math.min(boardMaxW / cols, boardMaxH / rows);
    const boardW = cell * cols;
    const boardH = cell * rows;
    const boardLeft = Math.round((w - boardW) / 2);
    const boardBottom = Math.round(boardTop + boardH);

    // Middle Plaza & 6 Upright Parking Slots
    // Preserve a readable plaza between the enlarged artwork and the car queue.
    const trayTop = Math.round(Math.max(boardBottom + 98, h * 0.678));
    const plazaCenterY = Math.round((boardBottom + trayTop) / 2) + 4;

    const totalSlots = 6;
    const slotPadX = Math.max(16, Math.round(w * 0.052));
    const slotSpanW = w - slotPadX * 2;
    const slotGap = 8;
    const slotW = Math.min(54, (slotSpanW - slotGap * (totalSlots - 1)) / totalSlots);
    const slotH = Math.min(74, Math.max(56, (trayTop - boardBottom) * 0.56));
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

    const vipY = Math.round(boardBottom + (plazaCenterY - slotH / 2 - boardBottom) * 0.52);

    // Bottom Dynamic 4- or 5-Column Sleek Car Queue Tray
    const laneCount = state ? state.laneCount : 4;
    const bottomBarH = 66;
    const availTrayH = h - trayTop - bottomBarH;
    const maxCarW = laneCount >= 5 ? 48 : 56;
    const widthFactor = laneCount >= 5 ? 0.122 : 0.142;
    const carW = Math.min(maxCarW, Math.max(38, Math.round(w * widthFactor)));
    const carH = Math.min(88, Math.max(66, Math.round(Math.min(carW * 1.62, availTrayH * 0.46))));
    const laneGap = Math.min(
      laneCount >= 5 ? 16 : 22,
      Math.max(8, Math.round((w - carW * laneCount) / (laneCount + 1.4)))
    );
    const lanesTotalW = carW * laneCount + laneGap * (laneCount - 1);
    const lanesStartX = Math.round((w - lanesTotalW) / 2);
    const row0CenterY = trayTop + 15 + carH / 2;
    const rowStepY = carH + 13;

    const laneXs = [];
    for (let k = 0; k < laneCount; k++) {
      laneXs.push(lanesStartX + k * (carW + laneGap) + carW / 2);
    }

    this.layout = {
      w,
      h,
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
      laneCount,
      carW,
      carH,
      laneXs,
      row0CenterY,
      rowStepY
    };
    return this.layout;
  }

  hitTest(px, py, state) {
    if (!this.layout) return null;
    const L = this.layout;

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

    if (py >= L.trayTop - 6) {
      for (let k = 0; k < L.laneCount; k++) {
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
    if (!this.layout || this.layout.laneCount !== state.laneCount) {
      this.computeLayout(state);
    }
    const ctx = this.ctx;
    const L = this.layout;

    ctx.save();
    this.drawBackgroundAndPeekingCat(ctx, L, state);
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

  // 1. Compact Peeking Cat at Very Top (0 .. 36px, exact match to Image 1!) + Clean Plaza + Bottom Car Tray
  drawBackgroundAndPeekingCat(ctx, L, state) {
    const { w, h } = L;

    // Middle plaza background (#aebfd4 — calm soft pastel steel-blue)
    const plazaGradient = ctx.createLinearGradient(0, 0, 0, L.h);
    plazaGradient.addColorStop(0, "#bdcde0");
    plazaGradient.addColorStop(0.58, "#adc1d8");
    plazaGradient.addColorStop(1, "#92abc6");
    ctx.fillStyle = plazaGradient;
    ctx.fillRect(0, 0, w, L.trayTop);

    // Compact snow-white strip behind the peeking cat (only 0 .. boardTop!)
    ctx.fillStyle = "#f7f6fa";
    ctx.fillRect(0, 0, w, L.boardTop + 6);

    // Peeking White Cat lower face (^ ω ^ eyes, blush cheeks & gripping paws right at y = boardTop!)
    const catCx = w / 2;
    const catBottomY = L.boardTop + 1;
    const catW = Math.min(118, w * 0.3);

    ctx.save();
    ctx.translate(catCx, catBottomY);

    // White Cat Head Dome peeking from top edge
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#8a8298";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 8, catW * 0.88, L.boardTop * 1.15, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Curved Happy Eyes (^  ^)
    const cheerLift = state.catCheerTimer > 0 ? Math.sin(state.time * 18) * 1.8 : 0;
    ctx.strokeStyle = "#3c324c";
    ctx.lineWidth = 3.4;
    ctx.lineCap = "round";
    for (const sign of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(sign * catW * 0.34, -L.boardTop * 0.44 - cheerLift, 10, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }

    // Cute "ω" Mouth
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(-5.5, -L.boardTop * 0.24, 5.5, 0.15, Math.PI - 0.1);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(5.5, -L.boardTop * 0.24, 5.5, 0.1, Math.PI - 0.15);
    ctx.stroke();

    // Soft Pink Blush Cheeks
    for (const sign of [-1, 1]) {
      const bx = sign * catW * 0.54;
      const by = -L.boardTop * 0.22;
      ctx.fillStyle = "rgba(255, 168, 186, 0.52)";
      ctx.beginPath();
      ctx.ellipse(bx, by, 12, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Left & Right Paws resting on top border of the pixel frame
    for (const sign of [-1, 1]) {
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#8a8298";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(sign * catW * 0.9, -1, 18, 9.5, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // Bottom Slate-Blue Car Tray (#7c95af)
    const trayGrad = ctx.createLinearGradient(0, L.trayTop, 0, h);
    trayGrad.addColorStop(0, "#7f98b3");
    trayGrad.addColorStop(1, "#6f88a3");
    ctx.fillStyle = trayGrad;
    ctx.fillRect(0, L.trayTop, w, h - L.trayTop);

    ctx.fillStyle = "rgba(230, 240, 252, 0.5)";
    ctx.fillRect(0, L.trayTop, w, 1.5);
  }

  // 2. Thin Outer Bezel + Calm Matte-Satin Perler Pixel Tiles (ZERO glitter dots, ZERO split bars!)
  drawBoardFrameAndBlocks(ctx, L, state) {
    // Sleek thin outer white side rails wrapping snugly around the 30x34 canvas!
    const bezelPad = 5;
    ctx.save();
    ctx.fillStyle = "rgba(48, 66, 92, 0.18)";
    roundRectPath(
      ctx,
      L.boardLeft - bezelPad,
      L.boardTop - 3,
      L.boardW + bezelPad * 2,
      L.boardH + 11,
      10
    );
    ctx.fill();

    // Thin curved white outer side shoulders (like Image 1!)
    const drawThinShoulder = (isLeft) => {
      const sw = L.boardLeft + 2;
      const sx = isLeft ? -8 : L.boardLeft + L.boardW - 2;
      ctx.fillStyle = "#f5f7fc";
      roundRectPath(ctx, sx, L.boardTop - 4, sw + 8, L.boardH + 12, 12);
      ctx.fill();
    };
    drawThinShoulder(true);
    drawThinShoulder(false);

    // Calm recessed board backing (revealed as blocks walk away)
    ctx.fillStyle = "#b8c8dc";
    roundRectPath(ctx, L.boardLeft - 1, L.boardTop - 1, L.boardW + 2, L.boardH + 2, 5);
    ctx.fill();
    ctx.restore();

    const cell = L.cell;
    const board = state.board;
    const rows = state.rows;
    const cols = state.cols;
    const gap = Math.max(0.55, cell * 0.055);
    const s = cell - gap;
    const rad = Math.max(1.8, s * 0.2);

    for (let r = 0; r < rows; r++) {
      const y = L.boardTop + r * cell;
      for (let c = 0; c < cols; c++) {
        const blk = board[r][c];
        if (!blk) continue;

        const theme = PALETTE[blk.color];
        const x = L.boardLeft + c * cell;

        // Cute tiny legs ONLY on bottom-exposed frontier blocks
        if (r === rows - 1 || board[r + 1][c] === null) {
          const legW = Math.max(1.8, s * 0.2);
          const legH = Math.max(2.6, s * 0.28);
          ctx.fillStyle = theme.dark;
          ctx.fillRect(x + s * 0.22, y + s - 0.3, legW, legH);
          ctx.fillRect(x + s * 0.58, y + s - 0.3, legW, legH);
        }

        // Subtle dark bottom edge bevel (1px, calm & crisp!)
        ctx.fillStyle = theme.dark;
        roundRectPath(ctx, x, y + 0.9, s, s, rad);
        ctx.fill();

        // Pure flat matte-satin tile face (NO white dots, NO split glossy bars — restful & crisp like Image 1!)
        ctx.fillStyle = theme.body;
        roundRectPath(ctx, x, y, s, s - 0.5, rad);
        ctx.fill();

        // Whisper-subtle 1px top inner rim highlight
        ctx.fillStyle = "rgba(255, 255, 255, 0.13)";
        ctx.fillRect(x + 1.2, y + 0.6, Math.max(1, s - 2.4), 1);
      }
    }
  }

  // 3. Middle 6 Upright White-Dashed Parking Slots
  drawDockSlotsAndCars(ctx, L, state) {
    for (let i = 0; i < L.slots.length; i++) {
      const sl = L.slots[i];
      const unlocked = i < state.unlockedSlots;
      const flash = state.slotFlash[i] || 0;

      ctx.save();
      ctx.translate(sl.x, sl.y);

      if (!unlocked) {
        ctx.fillStyle = "rgba(70, 86, 110, 0.42)";
        roundRectPath(ctx, -sl.w / 2, -sl.h / 2, sl.w, sl.h, 11);
        ctx.fill();

        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = "rgba(244, 249, 255, 0.85)";
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.setLineDash([]);

        // Clean green/white unlock badge (like Image 1!)
        ctx.fillStyle = "#34c759";
        ctx.beginPath();
        ctx.arc(0, -8, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.font = "900 12px 'Segoe UI', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("+", 0, -8);

        ctx.font = "900 12px 'PingFang SC', 'Microsoft YaHei', sans-serif";
        ctx.fillText("解锁", 0, 12);
      } else {
        roundRectPath(ctx, -sl.w / 2, -sl.h / 2, sl.w, sl.h, 11);
        if (flash > 0) {
          ctx.fillStyle = `rgba(255, 195, 220, ${(flash * 0.4).toFixed(2)})`;
          ctx.fill();
        }
        ctx.setLineDash([6, 4.5]);
        ctx.strokeStyle = flash > 0 ? "#fff0f6" : "rgba(242, 248, 255, 0.85)";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();

      const car = state.dock[i];
      if (unlocked && car && car.arrived) {
        const bounce = 1 + Math.sin(car.bounce * Math.PI) * 0.08;
        ctx.save();
        ctx.translate(sl.x, sl.y);
        ctx.scale(bounce, bounce);
        this.drawSleekCar(ctx, 0, 0, sl.w * 0.88, sl.h * 0.92, car, { active: true, inDock: true });
        ctx.restore();
      }
    }
  }

  drawVipCars(ctx, L, state) {
    if (!state.vipCars.length) return;
    const count = state.vipCars.length;
    const w = L.slotW * 0.82;
    const h = L.slotH * 0.84;
    const gap = 10;
    const startX = (L.w - (count * w + (count - 1) * gap)) / 2 + w / 2;

    state.vipCars.forEach((car, idx) => {
      const cx = startX + idx * (w + gap);
      const cy = L.vipY;
      car.renderX = cx;
      car.renderY = cy;
      const bounce = 1 + Math.sin((car.bounce || 0) * Math.PI) * 0.08;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(bounce, bounce);
      this.drawSleekCar(ctx, 0, 0, w, h, car, { active: true, inDock: true });
      ctx.restore();
    });
  }

  // 4. Bottom 4- or 5-Column Sleek Car Queue (Exact Calm Unbroken-Roof Style of Image 1!)
  drawBottomCarQueues(ctx, L, state) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, L.trayTop, L.w, L.h - L.trayTop);
    ctx.clip();

    for (let k = 0; k < L.laneCount; k++) {
      const lane = state.lanes[k];
      const lx = L.laneXs[k];
      const slide = state.laneSlides[k] || 0;

      for (let r = Math.min(2, lane.length - 1); r >= 0; r--) {
        const car = lane[r];
        const cy = L.row0CenterY + (r + slide) * L.rowStepY;
        const isTopRow = r === 0;
        const wobble = car.nudgeTimer > 0 ? Math.sin(car.nudgeTimer * 35) * 3 : 0;

        this.drawSleekCar(ctx, lx + wobble, cy, L.carW, L.carH, car, {
          active: isTopRow,
          inDock: false
        });
      }
    }

    ctx.restore();
  }

  drawLeapingCars(ctx, state) {
    for (const fc of state.leapingCars) {
      const u = Math.min(1, fc.t / fc.duration);
      const inv = 1 - u;
      const x = inv * inv * fc.sx + 2 * inv * u * fc.cx + u * u * fc.tx;
      const y = inv * inv * fc.sy + 2 * inv * u * fc.cy + u * u * fc.ty;
      const tilt = Math.sin(u * Math.PI) * fc.maxTilt;
      const scale = 1 + Math.sin(u * Math.PI) * 0.08;
      const w = fc.sw + (fc.tw - fc.sw) * u;
      const h = fc.sh + (fc.th - fc.sh) * u;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(tilt);
      ctx.scale(scale, scale);
      this.drawSleekCar(
        ctx,
        0,
        0,
        w,
        h,
        { color: fc.color, seats: fc.seats, mystery: false, frozen: 0 },
        { active: true, inDock: true }
      );
      ctx.restore();
    }
  }

  // Sleek Unbroken-Roof Van/SUV Model (Exact Match to Image 1: Clean Solid Roof, Lower Front Windshield, Crystal Ice Block!)
  drawSleekCar(ctx, cx, cy, W, H, car, opts = {}) {
    const isMystery = Boolean(car.mystery && !opts.inDock);
    const theme = isMystery
      ? { roof: "#93a0b8", body: "#74829c", dark: "#4c576e" }
      : PALETTE[car.color];
    const active = opts.active !== false && (car.frozen || 0) <= 0;
    const rad = Math.min(13, W * 0.28);

    ctx.save();
    ctx.translate(cx, cy);

    // Soft ground shadow
    ctx.fillStyle = "rgba(20, 32, 50, 0.26)";
    ctx.beginPath();
    ctx.ellipse(0, 4, W * 0.48, H * 0.47, 0, 0, Math.PI * 2);
    ctx.fill();

    // Small Side Mirrors near lower front windshield (matches Image 1!)
    const mirrorY = H * 0.16;
    ctx.fillStyle = theme.dark;
    roundRectPath(ctx, -W / 2 - 3.2, mirrorY, 4.5, 5.5, 2);
    ctx.fill();
    roundRectPath(ctx, W / 2 - 1.3, mirrorY, 4.5, 5.5, 2);
    ctx.fill();

    // 3D Lower Bumper Base
    ctx.fillStyle = theme.dark;
    roundRectPath(ctx, -W / 2, -H / 2 + 2.5, W, H, rad);
    ctx.fill();

    // Main Smooth Unbroken Painted Body (NO dark inner rectangle framing the number!)
    const bodyGrad = ctx.createLinearGradient(0, -H / 2, 0, H / 2);
    bodyGrad.addColorStop(0, theme.roof);
    bodyGrad.addColorStop(0.7, theme.body);
    bodyGrad.addColorStop(1, theme.dark);
    ctx.fillStyle = bodyGrad;
    roundRectPath(ctx, -W / 2, -H / 2, W, H - 1.5, rad);
    ctx.fill();

    // Subtle side roof crease lines (gives sleek 3D SUV roof contour without visual clutter!)
    ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
    ctx.lineWidth = 1.1;
    roundRectPath(ctx, -W * 0.39, -H * 0.43, W * 0.78, H * 0.62, rad * 0.65);
    ctx.stroke();

    // Curved Dark Front Windshield near bottom nose (+H * 0.2 .. +H * 0.35, exact match to Image 1!)
    const wsTop = H * 0.2;
    const wsH = H * 0.15;
    ctx.fillStyle = "#222b3a";
    roundRectPath(ctx, -W * 0.4, wsTop, W * 0.8, wsH, 4);
    ctx.fill();

    // Subtle front grille bar & tiny headlights at bottom bumper
    ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
    roundRectPath(ctx, -W * 0.26, H * 0.41, W * 0.52, 2.5, 1.2);
    ctx.fill();

    ctx.fillStyle = "#ffe98a";
    ctx.beginPath();
    ctx.ellipse(-W * 0.32, H * 0.41, 3.2, 1.5, 0.15, 0, Math.PI * 2);
    ctx.ellipse(W * 0.32, H * 0.41, 3.2, 1.5, -0.15, 0, Math.PI * 2);
    ctx.fill();

    // Gentle cool veil on waiting rows (Row 1+)
    if (!opts.active && !opts.inDock) {
      ctx.fillStyle = "rgba(18, 28, 44, 0.16)";
      roundRectPath(ctx, -W / 2, -H / 2, W, H + 1, rad);
      ctx.fill();
    }

    // Crisp Number (or '?') sitting directly on the clean unbroken upper roof!
    const label = isMystery ? "?" : String(car.seats);
    const fontSize = Math.round(Math.min(20, W * 0.41));
    const numY = -H * 0.08;
    ctx.font = `900 ${fontSize}px 'Segoe UI', 'PingFang SC', sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 3.8;
    ctx.strokeStyle = active ? "#151b26" : "rgba(30, 40, 56, 0.65)";
    ctx.strokeText(label, 0, numY);
    ctx.fillStyle = active ? "#ffffff" : "#d3dce8";
    ctx.fillText(label, 0, numY);

    // Clean Translucent Crystal Ice Cube Overlay (Exact Match to Row 2 of Image 1!)
    if ((car.frozen || 0) > 0 && !opts.inDock) {
      const pad = 3;
      const iceGrad = ctx.createLinearGradient(-W / 2, -H / 2, W / 2, H / 2);
      iceGrad.addColorStop(0, "rgba(220, 248, 255, 0.56)");
      iceGrad.addColorStop(0.5, "rgba(145, 222, 250, 0.36)");
      iceGrad.addColorStop(1, "rgba(205, 242, 255, 0.52)");
      ctx.fillStyle = iceGrad;
      roundRectPath(ctx, -W / 2 - pad, -H / 2 - pad, W + pad * 2, H + pad * 2, 10);
      ctx.fill();

      ctx.strokeStyle = "rgba(238, 252, 255, 0.92)";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Subtle diagonal crystal sheen facet
      ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
      ctx.beginPath();
      ctx.moveTo(-W / 2, -H / 2 + 6);
      ctx.lineTo(-W / 2 + 12, -H / 2 - 2);
      ctx.lineTo(W / 2, H / 2 - 10);
      ctx.lineTo(W / 2 - 10, H / 2);
      ctx.closePath();
      ctx.fill();

      // Small neat ice thaw counter badge in top-right corner
      ctx.fillStyle = "#197bbd";
      roundRectPath(ctx, W / 2 - 15, -H / 2 - 5, 20, 16, 8);
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 10.5px 'Segoe UI', sans-serif";
      ctx.fillText(String(car.frozen), W / 2 - 5, -H / 2 + 3.5);
    }

    ctx.restore();
  }

  // Expressive Waddling Chibi Walkers (2-stage walk out of breach then across plaza into car!)
  drawRunningBlocks(ctx, L, state) {
    const baseS = Math.max(11.5, L.cell * 1.15);
    for (const rb of state.runners) {
      if (rb.t < 0) continue;
      const theme = PALETTE[rb.color];
      const u = Math.min(1, rb.t / rb.duration);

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

      const walkCycle = rb.t * 21 + rb.phase;
      const stepWave = Math.sin(walkCycle);
      const stepBounce = Math.abs(stepWave) * 3.0;
      const diveArc = u > 0.84 ? Math.sin(((u - 0.84) / 0.16) * Math.PI) * 7 : 0;
      const waddleTilt = stepWave * 0.15;
      const s = u > 0.9 ? baseS * (1 - (u - 0.9) * 2.2) : baseS;

      ctx.save();
      ctx.fillStyle = "rgba(20, 32, 50, 0.24)";
      ctx.beginPath();
      ctx.ellipse(x, y + s * 0.6, s * 0.4, 2.3, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(x, y - stepBounce - diveArc);
      ctx.rotate(waddleTilt);

      const leftLegLift = Math.max(0, stepWave) * 2.6;
      const rightLegLift = Math.max(0, -stepWave) * 2.6;
      const legW = Math.max(2.4, s * 0.22);
      const legH = Math.max(4, s * 0.34);

      ctx.fillStyle = theme.dark;
      roundRectPath(ctx, -s * 0.28, s * 0.26 - leftLegLift, legW, legH, 1.5);
      ctx.fill();
      roundRectPath(ctx, s * 0.06, s * 0.26 - rightLegLift, legW, legH, 1.5);
      ctx.fill();

      ctx.fillStyle = theme.roof;
      roundRectPath(ctx, -s * 0.54, -s * 0.05 + stepWave * 1.6, s * 0.15, s * 0.3, 1.5);
      ctx.fill();
      roundRectPath(ctx, s * 0.39, -s * 0.05 - stepWave * 1.6, s * 0.15, s * 0.3, 1.5);
      ctx.fill();

      ctx.fillStyle = theme.dark;
      roundRectPath(ctx, -s * 0.44, -s * 0.45 + 1.5, s * 0.88, s * 0.82, 3);
      ctx.fill();

      ctx.fillStyle = theme.body;
      roundRectPath(ctx, -s * 0.44, -s * 0.45, s * 0.88, s * 0.76, 3);
      ctx.fill();

      ctx.restore();
    }
  }

  drawThumbsUpStickers(ctx, state) {
    for (const th of state.thumbsUps) {
      const u = 1 - th.life / th.maxLife;
      const popScale = u < 0.25 ? 0.5 + (u / 0.25) * 0.7 : 1.2 - ((u - 0.25) / 0.75) * 0.25;
      const alpha = th.life < 0.18 ? th.life / 0.18 : 1;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(th.x, th.y - u * 8);
      ctx.scale(popScale, popScale);

      ctx.fillStyle = "#f2b895";
      ctx.strokeStyle = "#6e4228";
      ctx.lineWidth = 2;
      ctx.lineJoin = "round";

      roundRectPath(ctx, -8, -4, 18, 15, 5);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-4, -4);
      ctx.lineTo(-3, -14);
      ctx.quadraticCurveTo(2, -16, 3, -10);
      ctx.lineTo(2, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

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
