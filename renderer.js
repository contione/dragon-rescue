import { PALETTE } from "./levels.js?v=4";

const BAY_ANGLE = -0.46; // ~ -26.4 deg diagonal bus bay tilt

const DIR_ANGLES = {
  right: 0,
  down: Math.PI / 2,
  left: Math.PI,
  up: -Math.PI / 2
};

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, rad);
}

export class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.w = 390;
    this.h = 700;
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

    const plazaTop = 6;
    const plazaBottom = Math.round(h * 0.378);
    const stationTop = plazaBottom;
    const stationBottom = Math.round(h * 0.506);
    const highwayTop = stationBottom;
    const highwayBottom = Math.round(h * 0.552);
    const lotAreaTop = highwayBottom;
    const lotAreaBottom = h - 4;

    const sidewalkW = Math.max(13, Math.round(w * 0.038));
    const plazaInnerLeft = sidewalkW + 10;
    const plazaInnerRight = w - sidewalkW - 10;
    const plazaInnerW = plazaInnerRight - plazaInnerLeft;
    const plazaInnerH = plazaBottom - plazaTop - 16;

    const artCols = state ? state.artCols : 14;
    const artRows = state ? state.artRows : 14;
    const maxCellW = Math.floor(plazaInnerW / artCols);
    const maxCellH = Math.floor(plazaInnerH / Math.min(artRows, 15.5));
    const pCell = Math.max(12, Math.min(26, Math.min(maxCellW, maxCellH)));
    const artTotalW = pCell * artCols;
    const artStartX = Math.round((w - artTotalW) / 2);
    const curbY = plazaBottom - 11;

    // 7 Diagonal Bus Station Bays
    const totalBays = 7;
    const bayAreaLeft = 22;
    const bayAreaRight = w - 22;
    const bayStep = (bayAreaRight - bayAreaLeft) / totalBays;
    const bayW = Math.min(34, bayStep * 0.7);
    const bayL = Math.min(64, (stationBottom - stationTop) * 0.78);
    const bayCenterY = Math.round((stationTop + stationBottom) / 2) - 3;
    const bays = [];
    for (let i = 0; i < totalBays; i++) {
      bays.push({
        index: i,
        x: bayAreaLeft + bayStep * (i + 0.5),
        y: bayCenterY,
        w: bayW,
        l: bayL
      });
    }

    const highwayY = Math.round((highwayTop + highwayBottom) / 2);

    // Bottom Parking Lot Grid + Generous Perimeter Driving Lanes
    const lotCols = state ? state.lotCols : 7;
    const lotRows = state ? state.lotRows : 7;
    const laneMarginX = Math.max(32, Math.round(w * 0.088));
    const laneMarginTop = 14;
    const laneMarginBottom = 32;

    const availLotW = w - laneMarginX * 2;
    const availLotH = lotAreaBottom - lotAreaTop - laneMarginTop - laneMarginBottom;
    const cellPx = Math.floor(Math.min(availLotW / lotCols, availLotH / lotRows));
    const gridW = cellPx * lotCols;
    const gridH = cellPx * lotRows;
    const gridLeft = Math.round((w - gridW) / 2);
    const gridTop =
      lotAreaTop +
      Math.round((lotAreaBottom - lotAreaTop - laneMarginBottom - gridH + laneMarginTop) / 2);

    const leftLaneX = Math.round(gridLeft / 2);
    const rightLaneX = Math.round(gridLeft + gridW + (w - (gridLeft + gridW)) / 2);
    const bottomLaneY = Math.round(gridTop + gridH + (h - (gridTop + gridH)) / 2);

    this.layout = {
      w,
      h,
      plazaTop,
      plazaBottom,
      sidewalkW,
      stationTop,
      stationBottom,
      highwayTop,
      highwayBottom,
      highwayY,
      lotAreaTop,
      lotAreaBottom,
      pCell,
      artStartX,
      curbY,
      bays,
      cellPx,
      gridLeft,
      gridTop,
      gridW,
      gridH,
      leftLaneX,
      rightLaneX,
      bottomLaneY
    };
    return this.layout;
  }

  getVehicleWorldPose(v) {
    const L = this.layout;
    const horiz = v.dir === "left" || v.dir === "right";
    const spanCols = horiz ? v.len : 1;
    const spanRows = horiz ? 1 : v.len;

    const x = L.gridLeft + (v.c + spanCols / 2) * L.cellPx;
    const y = L.gridTop + (v.r + spanRows / 2) * L.cellPx;
    const widthPx = L.cellPx * 0.84;
    const lengthPx = L.cellPx * v.len - L.cellPx * 0.14;
    const angle = DIR_ANGLES[v.dir];
    return { x, y, widthPx, lengthPx, angle };
  }

  buildDrivePath(v, bayIndex) {
    const L = this.layout;
    const start = this.getVehicleWorldPose(v);
    const bay = L.bays[bayIndex];
    const pts = [{ x: start.x, y: start.y }];

    if (v.dir === "up") {
      pts.push({ x: start.x, y: L.highwayY });
    } else if (v.dir === "left") {
      pts.push({ x: L.leftLaneX, y: start.y });
      pts.push({ x: L.leftLaneX, y: L.highwayY });
    } else if (v.dir === "right") {
      pts.push({ x: L.rightLaneX, y: start.y });
      pts.push({ x: L.rightLaneX, y: L.highwayY });
    } else if (v.dir === "down") {
      pts.push({ x: start.x, y: L.bottomLaneY });
      const useLeft = start.x < L.w / 2;
      const sideX = useLeft ? L.leftLaneX : L.rightLaneX;
      pts.push({ x: sideX, y: L.bottomLaneY });
      pts.push({ x: sideX, y: L.highwayY });
    }

    const entryX = bay.x + 12;
    pts.push({ x: entryX, y: L.highwayY });
    pts.push({ x: bay.x, y: bay.y });
    return pts;
  }

  hitTest(px, py, state) {
    if (!this.layout) return null;
    const L = this.layout;

    for (let i = state.unlockedBays; i < L.bays.length; i++) {
      const bay = L.bays[i];
      if (Math.hypot(px - bay.x, py - bay.y) <= Math.max(bay.w, bay.l) * 0.56) {
        return { type: "locked_bay", bayIndex: i };
      }
    }

    for (let i = state.vehicles.length - 1; i >= 0; i--) {
      const v = state.vehicles[i];
      const horiz = v.dir === "left" || v.dir === "right";
      const x0 = L.gridLeft + v.c * L.cellPx;
      const y0 = L.gridTop + v.r * L.cellPx;
      const w = (horiz ? v.len : 1) * L.cellPx;
      const h = (horiz ? 1 : v.len) * L.cellPx;
      if (px >= x0 && px <= x0 + w && py >= y0 && py <= y0 + h) {
        return { type: "vehicle", vehicle: v };
      }
    }

    return null;
  }

  render(state) {
    if (!this.layout) this.computeLayout(state);
    const ctx = this.ctx;
    const L = this.layout;

    ctx.save();
    if (state.shake > 0.1) {
      ctx.translate(
        (Math.random() - 0.5) * state.shake * 2,
        (Math.random() - 0.5) * state.shake * 2
      );
    }

    this.drawWorldSurfaces(ctx, L);
    this.drawStationBays(ctx, L, state);
    this.drawPassengerCrowd(ctx, L, state);
    this.drawRunningPassengers(ctx, state);
    this.drawRemainingBadge(ctx, L, state);
    this.drawParkingLotGrid(ctx, L, state);
    this.drawGarages(ctx, L, state);
    this.drawLotVehicles(ctx, L, state);
    this.drawMovingBuses(ctx, L, state);
    this.drawParticles(ctx, state.particles);
    this.drawFloatingTexts(ctx, state.floatingTexts);

    ctx.restore();
  }

  drawWorldSurfaces(ctx, L) {
    const { w, h } = L;

    const topGrad = ctx.createLinearGradient(0, 0, 0, L.highwayTop);
    topGrad.addColorStop(0, "#9fb4ce");
    topGrad.addColorStop(0.68, "#8da2bd");
    topGrad.addColorStop(1, "#8095b1");
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, w, L.highwayTop);

    // Light recessed plaza floor under passenger crowd
    ctx.fillStyle = "rgba(232, 241, 252, 0.28)";
    roundRectPath(
      ctx,
      L.sidewalkW + 4,
      4,
      w - (L.sidewalkW + 4) * 2,
      L.plazaBottom - 8,
      14
    );
    ctx.fill();

    // Raised 3D Left & Right Curbs
    const drawSideCurb = (isLeft) => {
      ctx.save();
      const sw = L.sidewalkW;
      const x = isLeft ? -12 : w - sw;
      const totalW = sw + 12;
      const curbH = L.plazaBottom + 8;

      ctx.fillStyle = "#6c7f9b";
      roundRectPath(ctx, x, -10, totalW, curbH + 5, 18);
      ctx.fill();

      ctx.fillStyle = "#d2dfef";
      roundRectPath(ctx, x, -10, totalW, curbH, 18);
      ctx.fill();

      ctx.strokeStyle = "#f2f7fd";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    };
    drawSideCurb(true);
    drawSideCurb(false);

    // Horizontal Highway Strip
    ctx.fillStyle = "#6e82a0";
    ctx.fillRect(0, L.highwayTop, w, L.highwayBottom - L.highwayTop);

    ctx.fillStyle = "#ebf2fc";
    ctx.fillRect(0, L.highwayTop, w, 2.5);
    ctx.fillRect(0, L.highwayBottom - 2.5, w, 2.5);

    ctx.save();
    ctx.setLineDash([12, 10]);
    ctx.strokeStyle = "rgba(240, 247, 255, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, L.highwayY);
    ctx.lineTo(w, L.highwayY);
    ctx.stroke();
    ctx.restore();

    // Cool Pastel Parking Lot Surface
    const lotGrad = ctx.createLinearGradient(0, L.lotAreaTop, 0, h);
    lotGrad.addColorStop(0, "#c8d6e8");
    lotGrad.addColorStop(1, "#bacade");
    ctx.fillStyle = lotGrad;
    ctx.fillRect(0, L.lotAreaTop, w, h - L.lotAreaTop);
  }

  drawStationBays(ctx, L, state) {
    for (let i = 0; i < L.bays.length; i++) {
      const bay = L.bays[i];
      const unlocked = i < state.unlockedBays;
      const occupant = state.bays[i];

      ctx.save();
      ctx.translate(bay.x, bay.y);
      ctx.rotate(BAY_ANGLE);

      if (!unlocked) {
        ctx.fillStyle = "rgba(44, 58, 80, 0.44)";
        roundRectPath(ctx, -bay.w / 2, -bay.l / 2, bay.w, bay.l, 8);
        ctx.fill();

        ctx.setLineDash([4, 3.5]);
        ctx.strokeStyle = "rgba(240, 247, 255, 0.78)";
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.rotate(Math.PI / 2);
        ctx.fillStyle = "#f4f8ff";
        ctx.font = "900 11px 'PingFang SC', 'Microsoft YaHei', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("解锁 +", 0, 0);
      } else {
        ctx.fillStyle = "rgba(255, 255, 255, 0.07)";
        roundRectPath(ctx, -bay.w / 2, -bay.l / 2, bay.w, bay.l, 8);
        ctx.fill();

        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = "rgba(246, 250, 255, 0.88)";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();

      if (unlocked && occupant && occupant.arrived) {
        const bounce = 1 + Math.sin(occupant.bounce * Math.PI) * 0.12;
        ctx.save();
        ctx.translate(bay.x, bay.y);
        ctx.scale(bounce, bounce);
        this.drawToyVehicle(ctx, 0, 0, bay.w * 0.88, bay.l * 0.9, BAY_ANGLE - Math.PI / 2, occupant, {
          showArrow: false,
          inBay: true
        });
        ctx.restore();

        // Color-coded Seat Counter Pill below bay
        const theme = PALETTE[occupant.color];
        const pillW = 34;
        const pillH = 18;
        const pillX = bay.x + 7;
        const pillY = bay.y + bay.l * 0.48 + 5;

        ctx.save();
        ctx.translate(pillX, pillY);
        const pScale = 1 + occupant.bounce * 0.18;
        ctx.scale(pScale, pScale);

        ctx.fillStyle = "rgba(18, 28, 45, 0.28)";
        roundRectPath(ctx, -pillW / 2, -pillH / 2 + 2, pillW, pillH, 9);
        ctx.fill();

        ctx.fillStyle = theme.body;
        roundRectPath(ctx, -pillW / 2, -pillH / 2, pillW, pillH, 9);
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.8;
        ctx.stroke();

        const txt = String(occupant.seats);
        ctx.font = "900 12.5px 'PingFang SC', 'Segoe UI', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#17202e";
        ctx.strokeText(txt, 0, 0.5);
        ctx.fillStyle = "#ffffff";
        ctx.fillText(txt, 0, 0.5);
        ctx.restore();
      }
    }
  }

  drawPassengerCrowd(ctx, L, state) {
    const pCell = L.pCell;
    const cols = state.columns;
    const activeColors = new Set(
      state.bays
        .filter((b) => b && b.arrived && b.seats - b.incoming > 0)
        .map((b) => b.color)
    );

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, L.w, L.plazaBottom + 8);
    ctx.clip();

    const maxLen = Math.max(0, ...cols.map((c) => c.length));

    for (let distFromFront = maxLen - 1; distFromFront >= 0; distFromFront--) {
      for (let c = 0; c < cols.length; c++) {
        const stack = cols[c];
        const idx = stack.length - 1 - distFromFront;
        if (idx < 0) continue;

        const passenger = stack[idx];
        const slide = state.colSlides[c] || 0;
        const cx = L.artStartX + (c + 0.5) * pCell;
        const cy = L.curbY - (distFromFront + slide + 0.5) * (pCell * 0.93);

        if (cy < -pCell || cy > L.plazaBottom + pCell) continue;

        const isFrontRow = distFromFront === 0;
        const readyToRun = isFrontRow && activeColors.has(passenger.color);
        this.drawChibiBlockPerson(
          ctx,
          cx,
          cy,
          pCell,
          passenger.color,
          isFrontRow,
          readyToRun,
          state.time,
          c
        );
      }
    }

    ctx.restore();
  }

  drawChibiBlockPerson(ctx, cx, cy, size, colorCode, isFront, isReady, time, seedCol) {
    const theme = PALETTE[colorCode];
    const s = size * 0.94;
    const half = s / 2;
    const bob = isFront ? Math.sin(time * 5.2 + seedCol * 0.85) * 1.1 : 0;

    ctx.save();
    ctx.translate(cx, cy + bob);

    if (isFront) {
      // Ground shadow under standing chibi character
      ctx.fillStyle = "rgba(18, 28, 44, 0.28)";
      ctx.beginPath();
      ctx.ellipse(0, half + 6 - bob, s * 0.42, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cute chibi legs
      const legW = Math.max(3, s * 0.21);
      const legH = Math.max(4.5, s * 0.34);
      ctx.fillStyle = theme.dark;
      roundRectPath(ctx, -s * 0.27, half + 0.5, legW, legH, 2);
      ctx.fill();
      roundRectPath(ctx, s * 0.06, half + 0.5, legW, legH, 2);
      ctx.fill();

      // Little chibi torso & tiny side arms
      ctx.fillStyle = theme.body;
      roundRectPath(ctx, -s * 0.34, half - s * 0.22, s * 0.68, s * 0.34, 3.5);
      ctx.fill();
      ctx.fillStyle = theme.roof;
      roundRectPath(ctx, -s * 0.45, half - s * 0.18, s * 0.14, s * 0.26, 2.5);
      ctx.fill();
      roundRectPath(ctx, s * 0.31, half - s * 0.18, s * 0.14, s * 0.26, 2.5);
      ctx.fill();
    }

    // 3D lower block extrusion
    const headY = isFront ? -half - 1.5 : -half;
    ctx.fillStyle = theme.dark;
    roundRectPath(ctx, -half, headY + 2.6, s, s * 0.94, s * 0.28);
    ctx.fill();

    // Plump glossy block head
    const grad = ctx.createLinearGradient(0, headY, 0, headY + s);
    grad.addColorStop(0, theme.roof);
    grad.addColorStop(1, theme.body);
    ctx.fillStyle = grad;
    roundRectPath(ctx, -half, headY, s, s * 0.9, s * 0.28);
    ctx.fill();

    ctx.strokeStyle = isReady ? "#ffffff" : "rgba(15, 23, 38, 0.26)";
    ctx.lineWidth = isReady ? 1.6 : 0.85;
    ctx.stroke();

    // Glossy top bevel highlight
    ctx.fillStyle = "rgba(255, 255, 255, 0.34)";
    roundRectPath(ctx, -half + 2, headY + 1.5, s - 4, s * 0.25, s * 0.14);
    ctx.fill();

    ctx.restore();
  }

  drawRunningPassengers(ctx, state) {
    const size = Math.max(14, this.layout.pCell * 0.95);
    for (const r of state.runners) {
      if (r.t < 0) continue;
      const theme = PALETTE[r.color];
      const u = Math.min(1, r.t / r.duration);
      const inv = 1 - u;
      const x = inv * inv * r.sx + 2 * inv * u * r.cx + u * u * r.tx;
      const y = inv * inv * r.sy + 2 * inv * u * r.cy + u * u * r.ty;
      const hop =
        Math.abs(Math.sin(u * Math.PI * 3)) * 5 +
        (u > 0.7 ? Math.sin(((u - 0.7) / 0.3) * Math.PI) * 7 : 0);
      const stride = Math.sin(u * Math.PI * 8) * 3.2;

      ctx.save();
      ctx.fillStyle = "rgba(18, 28, 45, 0.28)";
      ctx.beginPath();
      ctx.ellipse(x, y + size * 0.45, size * 0.38, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(x, y - hop);

      // Swinging legs
      ctx.fillStyle = theme.dark;
      roundRectPath(ctx, -size * 0.25, size * 0.18 + stride * 0.5, size * 0.21, size * 0.34, 2);
      ctx.fill();
      roundRectPath(ctx, size * 0.05, size * 0.18 - stride * 0.5, size * 0.21, size * 0.34, 2);
      ctx.fill();

      // Swinging arms + torso
      ctx.fillStyle = theme.roof;
      roundRectPath(ctx, -size * 0.44, -size * 0.02 - stride * 0.35, size * 0.14, size * 0.28, 2);
      ctx.fill();
      roundRectPath(ctx, size * 0.3, -size * 0.02 + stride * 0.35, size * 0.14, size * 0.28, 2);
      ctx.fill();

      ctx.fillStyle = theme.body;
      roundRectPath(ctx, -size * 0.33, -size * 0.06, size * 0.66, size * 0.35, 4);
      ctx.fill();

      const hSize = size * 0.8;
      ctx.fillStyle = theme.roof;
      roundRectPath(ctx, -hSize / 2, -size * 0.64, hSize, hSize * 0.85, 4.5);
      ctx.fill();
      ctx.strokeStyle = "rgba(18, 26, 40, 0.35)";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.restore();
    }
  }

  drawRemainingBadge(ctx, L, state) {
    const x = 4;
    const y = Math.round(L.plazaBottom * 0.44);
    const bw = 64;
    const bh = 44;

    ctx.save();
    ctx.fillStyle = "rgba(22, 33, 50, 0.6)";
    roundRectPath(ctx, x, y, bw, bh, 11);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "800 11px 'PingFang SC', 'Microsoft YaHei', sans-serif";
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = "#141d2b";
    ctx.strokeText("剩余乘客", x + bw / 2, y + 14);
    ctx.fillStyle = "#f2f7ff";
    ctx.fillText("剩余乘客", x + bw / 2, y + 14);

    const numTxt = String(state.remainingPassengers);
    ctx.font = "900 16px 'PingFang SC', 'Segoe UI', sans-serif";
    ctx.lineWidth = 3.2;
    ctx.strokeText(numTxt, x + bw / 2, y + 32);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(numTxt, x + bw / 2, y + 32);
    ctx.restore();
  }

  drawParkingLotGrid(ctx, L, state) {
    ctx.save();
    ctx.fillStyle = "rgba(116, 138, 168, 0.16)";
    for (let r = 0; r < state.lotRows; r++) {
      for (let c = 0; c < state.lotCols; c++) {
        const cx = L.gridLeft + (c + 0.5) * L.cellPx;
        const cy = L.gridTop + (r + 0.5) * L.cellPx;
        ctx.beginPath();
        ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawGarages(ctx, L, state) {
    for (const g of state.garages) {
      if (g.queue.length <= 0) continue;
      const x = L.gridLeft + g.c * L.cellPx;
      const y = L.gridTop + g.r * L.cellPx;
      const s = L.cellPx;
      const faceRight = g.spawnDir === "right";

      ctx.save();
      ctx.translate(x + s / 2, y + s / 2);

      // Shadow
      ctx.fillStyle = "rgba(22, 35, 56, 0.24)";
      roundRectPath(ctx, -s * 0.46, -s * 0.42 + 4, s * 0.92, s * 0.9, 9);
      ctx.fill();

      // Base concrete pad
      ctx.fillStyle = "#76879e";
      roundRectPath(ctx, -s * 0.48, -s * 0.46, s * 0.96, s * 0.94, 9);
      ctx.fill();

      // Dark tunnel portal mouth
      ctx.fillStyle = "#1f2836";
      const mouthX = faceRight ? s * 0.06 : -s * 0.44;
      roundRectPath(ctx, mouthX, -s * 0.36, s * 0.38, s * 0.72, 5);
      ctx.fill();

      // Curved 3D silver-white roof hood
      const hoodGrad = ctx.createLinearGradient(-s * 0.4, -s * 0.42, s * 0.3, s * 0.42);
      hoodGrad.addColorStop(0, "#ffffff");
      hoodGrad.addColorStop(0.55, "#d8e5f7");
      hoodGrad.addColorStop(1, "#94a7c2");
      ctx.fillStyle = hoodGrad;
      const hoodX = faceRight ? -s * 0.45 : -s * 0.23;
      roundRectPath(ctx, hoodX, -s * 0.43, s * 0.68, s * 0.84, 10);
      ctx.fill();
      ctx.strokeStyle = "rgba(70, 88, 114, 0.55)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Navy counter plaque badge
      const bx = faceRight ? -s * 0.24 : s * 0.24;
      const by = s * 0.28;
      ctx.fillStyle = "#294369";
      roundRectPath(ctx, bx - 13, by - 10, 26, 20, 5);
      ctx.fill();
      ctx.strokeStyle = "#e4eefb";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.font = "900 12px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(g.queue.length), bx, by + 0.5);

      ctx.restore();
    }
  }

  drawLotVehicles(ctx, L, state) {
    const sorted = [...state.vehicles].sort((a, b) => {
      const ay = a.r + (a.dir === "up" || a.dir === "down" ? a.len : 1);
      const by = b.r + (b.dir === "up" || b.dir === "down" ? b.len : 1);
      return ay - by;
    });

    for (const v of sorted) {
      const pose = this.getVehicleWorldPose(v);
      let ox = 0;
      let oy = 0;

      if (v.bumpTimer > 0) {
        const amt = Math.sin((v.bumpTimer / 0.24) * Math.PI) * 7;
        ox += Math.cos(pose.angle) * amt;
        oy += Math.sin(pose.angle) * amt;
      }
      if (v.shakeTimer > 0) {
        ox += Math.sin((v.shakeTimer / 0.26) * Math.PI * 4) * 3.5;
      }

      const scale = v.spawnAnim > 0 ? 1 - 0.35 * v.spawnAnim : 1;

      ctx.save();
      ctx.translate(pose.x + ox, pose.y + oy);
      ctx.scale(scale, scale);
      this.drawToyVehicle(ctx, 0, 0, pose.widthPx, pose.lengthPx, pose.angle, v, {
        showArrow: true,
        airliftGlow: state.airliftMode,
        time: state.time
      });
      ctx.restore();
    }
  }

  drawMovingBuses(ctx, L, state) {
    for (const mv of state.drivingVehicles) {
      ctx.save();
      ctx.translate(mv.x, mv.y);
      this.drawToyVehicle(ctx, 0, 0, mv.widthPx, mv.lengthPx, mv.angle, mv, {
        showArrow: false
      });
      ctx.restore();
    }
  }

  // True 2.5D Choro-Q / Pixar-style Toy Bus & Car Renderer
  drawToyVehicle(ctx, x, y, widthPx, lengthPx, angle, v, opts = {}) {
    const isMystery = Boolean(v.mystery);
    const theme = isMystery
      ? {
          roof: "#8090ad",
          body: "#586682",
          dark: "#353f54",
          light: "#bcc9e3"
        }
      : PALETTE[v.color];

    // Check if parked horizontally in the lot so we can render the iconic 2.5D side-profile bus view!
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const isHorizParked = opts.showArrow && Math.abs(cosA) > 0.92;
    const isVertParked = opts.showArrow && Math.abs(sinA) > 0.92;

    ctx.save();
    ctx.translate(x, y);

    if (isHorizParked) {
      this.drawHorizontal25DVehicle(ctx, lengthPx, widthPx, cosA > 0, theme, v, isMystery, opts);
      ctx.restore();
      return;
    }

    if (isVertParked) {
      this.drawVertical25DVehicle(ctx, widthPx, lengthPx, sinA > 0, theme, v, isMystery, opts);
      ctx.restore();
      return;
    }

    // Angled / Driving / Parked-in-Bay 2.5D Vehicle
    const W = widthPx;
    const L = lengthPx;
    const rad = Math.min(10, W * 0.32);

    // Ground shadow
    ctx.save();
    ctx.translate(2, 5.5);
    ctx.rotate(angle);
    ctx.fillStyle = "rgba(20, 34, 56, 0.3)";
    roundRectPath(ctx, -L / 2, -W / 2, L, W, rad);
    ctx.fill();
    ctx.restore();

    // 3D lower side wall extrusion
    ctx.save();
    ctx.translate(0, 4.2);
    ctx.rotate(angle);
    ctx.fillStyle = theme.dark;
    roundRectPath(ctx, -L / 2, -W / 2, L, W, rad);
    ctx.fill();
    ctx.restore();

    ctx.rotate(angle);

    // Side tires
    const wheelXs = [-L * 0.27, L * 0.27];
    const wheelLen = Math.min(10, L * 0.22);
    ctx.fillStyle = "#1c222e";
    for (const wx of wheelXs) {
      roundRectPath(ctx, wx - wheelLen / 2, -W / 2 - 2, wheelLen, 4, 2);
      ctx.fill();
      roundRectPath(ctx, wx - wheelLen / 2, W / 2 - 2, wheelLen, 4, 2);
      ctx.fill();
    }

    // Main body
    const bodyGrad = ctx.createLinearGradient(0, -W / 2, 0, W / 2);
    bodyGrad.addColorStop(0, theme.roof);
    bodyGrad.addColorStop(0.55, theme.body);
    bodyGrad.addColorStop(1, theme.dark);
    ctx.fillStyle = bodyGrad;
    roundRectPath(ctx, -L / 2, -W / 2, L, W, rad);
    ctx.fill();
    ctx.strokeStyle = "rgba(18, 26, 40, 0.3)";
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Headlights
    ctx.fillStyle = "#fff5b8";
    ctx.beginPath();
    ctx.ellipse(L / 2 - 1.5, -W * 0.26, 2, 3, 0, 0, Math.PI * 2);
    ctx.ellipse(L / 2 - 1.5, W * 0.26, 2, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Front windshield
    const wsDepth = Math.min(11, L * 0.22);
    const wsX = L / 2 - wsDepth - 3.5;
    ctx.fillStyle = "#222f42";
    roundRectPath(ctx, wsX, -W * 0.38, wsDepth, W * 0.76, 3.5);
    ctx.fill();

    ctx.fillStyle = "rgba(195, 232, 255, 0.36)";
    ctx.beginPath();
    ctx.moveTo(wsX + 2, -W * 0.32);
    ctx.lineTo(wsX + wsDepth - 1.5, -W * 0.08);
    ctx.lineTo(wsX + wsDepth - 1.5, -W * 0.24);
    ctx.closePath();
    ctx.fill();

    // Side window band + raised glossy roof
    const roofLeft = -L / 2 + 5;
    const roofLen = Math.max(8, wsX - 2 - roofLeft);
    ctx.fillStyle = "#253347";
    roundRectPath(ctx, roofLeft + 1, -W * 0.43, roofLen - 2, W * 0.86, 4);
    ctx.fill();

    ctx.fillStyle = theme.roof;
    roundRectPath(ctx, roofLeft, -W * 0.36, roofLen, W * 0.72, Math.min(6, rad * 0.7));
    ctx.fill();

    ctx.fillStyle = "rgba(255, 255, 255, 0.34)";
    roundRectPath(ctx, roofLeft + 2, -W * 0.34, roofLen - 4, W * 0.2, 3);
    ctx.fill();

    ctx.restore();
  }

  // Dedicated 2.5D Horizontal Bus/Car (shows glossy top roof + cute side windows + round hubcap wheels!)
  drawHorizontal25DVehicle(ctx, L, H, faceRight, theme, v, isMystery, opts) {
    const rad = Math.min(11, H * 0.32);
    const dirSign = faceRight ? 1 : -1;

    if (opts.airliftGlow) {
      const pulse = 0.55 + 0.35 * Math.sin((opts.time || 0) * 7);
      ctx.strokeStyle = `rgba(255, 224, 66, ${pulse.toFixed(2)})`;
      ctx.lineWidth = 3.5;
      roundRectPath(ctx, -L / 2 - 3, -H / 2 - 3, L + 6, H + 7, rad + 3);
      ctx.stroke();
    }

    // Soft ground shadow
    ctx.fillStyle = "rgba(20, 34, 56, 0.28)";
    roundRectPath(ctx, -L / 2 + 1.5, -H / 2 + 5.5, L, H, rad);
    ctx.fill();

    // Lower 3D Side Chassis Skirt
    ctx.fillStyle = theme.dark;
    roundRectPath(ctx, -L / 2, -H / 2 + 3, L, H, rad);
    ctx.fill();

    // Main Side & Upper Body
    const bodyGrad = ctx.createLinearGradient(0, -H / 2, 0, H / 2 + 2);
    bodyGrad.addColorStop(0, theme.roof);
    bodyGrad.addColorStop(0.62, theme.body);
    bodyGrad.addColorStop(1, theme.dark);
    ctx.fillStyle = bodyGrad;
    roundRectPath(ctx, -L / 2, -H / 2 - 1, L, H + 1, rad);
    ctx.fill();
    ctx.strokeStyle = "rgba(18, 26, 40, 0.3)";
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Front wrap-around windshield on the nose end!
    const noseW = Math.min(10, L * 0.17);
    const noseX = faceRight ? L / 2 - noseW - 2.5 : -L / 2 + 2.5;
    ctx.fillStyle = "#233044";
    roundRectPath(ctx, noseX, -H * 0.36, noseW, H * 0.56, 3.5);
    ctx.fill();

    // Headlight & taillight on side bumper
    const frontBumpX = faceRight ? L / 2 - 2 : -L / 2 + 2;
    const rearBumpX = faceRight ? -L / 2 + 2 : L / 2 - 2;
    ctx.fillStyle = "#fff3a8";
    ctx.beginPath();
    ctx.arc(frontBumpX, H * 0.24, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ff4d4f";
    ctx.beginPath();
    ctx.arc(rearBumpX, H * 0.24, 2, 0, Math.PI * 2);
    ctx.fill();

    // Cute 2.5D Side Passenger Windows along the lower front-facing side wall!
    const winCount = v.len >= 2 ? 3 : 2;
    const sideStart = faceRight ? -L / 2 + 6 : -L / 2 + noseW + 5;
    const sideEnd = faceRight ? L / 2 - noseW - 5 : L / 2 - 6;
    const sideSpan = Math.max(12, sideEnd - sideStart);
    const winGap = 3;
    const winW = (sideSpan - winGap * (winCount - 1)) / winCount;
    const winY = H * 0.11;
    const winH = Math.max(6, H * 0.21);

    for (let i = 0; i < winCount; i++) {
      const wx = sideStart + i * (winW + winGap);
      ctx.fillStyle = "#233044";
      roundRectPath(ctx, wx, winY, winW, winH, 2.5);
      ctx.fill();
      // Tiny window reflection
      ctx.fillStyle = "rgba(195, 232, 255, 0.32)";
      ctx.fillRect(wx + 1.5, winY + 1.2, Math.max(2, winW * 0.35), 2);
    }

    // Glossy Upper Roof Deck (upper 64% of height!)
    const roofLeft = faceRight ? -L / 2 + 4.5 : -L / 2 + noseW + 3;
    const roofLen = Math.max(12, L - noseW - 7.5);
    const roofTop = -H / 2 + 2;
    const roofH = H * 0.54;

    ctx.fillStyle = theme.roof;
    roundRectPath(ctx, roofLeft, roofTop, roofLen, roofH, Math.min(7, rad * 0.75));
    ctx.fill();

    // Specular roof shine
    ctx.fillStyle = "rgba(255, 255, 255, 0.38)";
    roundRectPath(ctx, roofLeft + 2.5, roofTop + 1.5, roofLen - 5, roofH * 0.28, 3);
    ctx.fill();

    // Round 3D Black Rubber Wheels with Silver Hubcaps along bottom edge!
    const wheelR = Math.max(4.6, Math.min(6.4, H * 0.155));
    const wheelOff = v.len >= 2 ? L * 0.28 : L * 0.24;
    const wheelY = H / 2 + 1.5;
    for (const wx of [-wheelOff, wheelOff]) {
      ctx.fillStyle = "#1a202c";
      ctx.beginPath();
      ctx.arc(wx, wheelY, wheelR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#aebbd0";
      ctx.beginPath();
      ctx.arc(wx, wheelY, wheelR * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }

    // Frozen ice shell
    if (v.frozen > 0) {
      ctx.fillStyle = "rgba(155, 234, 255, 0.5)";
      roundRectPath(ctx, -L / 2 - 1, -H / 2 - 2, L + 2, H + 6, rad + 1);
      ctx.fill();
      ctx.strokeStyle = "#d9f8ff";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Roof Arrow or Mystery "?"
    const arrowCx = roofLeft + roofLen / 2;
    const arrowCy = roofTop + roofH / 2 + 0.5;
    if (isMystery) {
      this.drawMysteryMark(ctx, arrowCx, arrowCy);
    } else {
      ctx.save();
      ctx.translate(arrowCx, arrowCy);
      if (!faceRight) ctx.scale(-1, 1);
      this.drawRoofArrow(ctx, 0, 0, Math.min(22, roofLen * 0.65), Math.min(13, roofH * 0.68));
      ctx.restore();
    }

    if (v.frozen > 0) {
      this.drawFrozenPill(ctx, L * 0.22, -H * 0.36, v.frozen);
    }
    void dirSign;
  }

  // Dedicated 2.5D Vertical Bus/Car (shows glossy roof + front windshield/headlights when facing down, or rear taillights when facing up!)
  drawVertical25DVehicle(ctx, W, L, faceDown, theme, v, isMystery, opts) {
    const rad = Math.min(11, W * 0.32);

    if (opts.airliftGlow) {
      const pulse = 0.55 + 0.35 * Math.sin((opts.time || 0) * 7);
      ctx.strokeStyle = `rgba(255, 224, 66, ${pulse.toFixed(2)})`;
      ctx.lineWidth = 3.5;
      roundRectPath(ctx, -W / 2 - 3, -L / 2 - 3, W + 6, L + 7, rad + 3);
      ctx.stroke();
    }

    // Soft ground shadow
    ctx.fillStyle = "rgba(20, 34, 56, 0.28)";
    roundRectPath(ctx, -W / 2 + 1.5, -L / 2 + 5.5, W, L, rad);
    ctx.fill();

    // Side rubber tires peeking on left & right
    const wheelH = Math.min(10, L * 0.21);
    const wheelYs = [-L * 0.25, L * 0.24];
    ctx.fillStyle = "#1b212e";
    for (const wy of wheelYs) {
      roundRectPath(ctx, -W / 2 - 2.2, wy - wheelH / 2, 4, wheelH, 2);
      ctx.fill();
      roundRectPath(ctx, W / 2 - 1.8, wy - wheelH / 2, 4, wheelH, 2);
      ctx.fill();
    }

    // Lower 3D Front/Rear Bumper Wall
    ctx.fillStyle = theme.dark;
    roundRectPath(ctx, -W / 2, -L / 2 + 3.5, W, L, rad);
    ctx.fill();

    // Main Vertical Body
    const bodyGrad = ctx.createLinearGradient(-W / 2, 0, W / 2, 0);
    bodyGrad.addColorStop(0, theme.roof);
    bodyGrad.addColorStop(0.5, theme.body);
    bodyGrad.addColorStop(1, theme.dark);
    ctx.fillStyle = bodyGrad;
    roundRectPath(ctx, -W / 2, -L / 2, W, L, rad);
    ctx.fill();
    ctx.strokeStyle = "rgba(18, 26, 40, 0.3)";
    ctx.lineWidth = 1.1;
    ctx.stroke();

    let roofTop;
    let roofH;

    if (faceDown) {
      // Facing DOWN toward camera: Cute front windshield + headlights on south face!
      const wsH = Math.min(11, L * 0.2);
      const wsY = L / 2 - wsH - 5;
      ctx.fillStyle = "#222f42";
      roundRectPath(ctx, -W * 0.39, wsY, W * 0.78, wsH, 3.5);
      ctx.fill();

      // Sky reflection on front windshield
      ctx.fillStyle = "rgba(195, 232, 255, 0.38)";
      ctx.beginPath();
      ctx.moveTo(-W * 0.32, wsY + 2);
      ctx.lineTo(-W * 0.05, wsY + 2);
      ctx.lineTo(-W * 0.22, wsY + wsH - 1.5);
      ctx.lineTo(-W * 0.35, wsY + wsH - 1.5);
      ctx.closePath();
      ctx.fill();

      // Warm glowing headlights on front bumper
      ctx.fillStyle = "#fff5b8";
      ctx.beginPath();
      ctx.ellipse(-W * 0.27, L / 2 - 1.2, 3.2, 2, 0, 0, Math.PI * 2);
      ctx.ellipse(W * 0.27, L / 2 - 1.2, 3.2, 2, 0, 0, Math.PI * 2);
      ctx.fill();

      roofTop = -L / 2 + 4.5;
      roofH = Math.max(12, wsY - 2.5 - roofTop);
    } else {
      // Facing UP away from camera: Front windshield peeking at top nose + rear window & taillights on south face!
      const topWsH = Math.min(8.5, L * 0.16);
      ctx.fillStyle = "#222f42";
      roundRectPath(ctx, -W * 0.37, -L / 2 + 3, W * 0.74, topWsH, 3);
      ctx.fill();

      const rearWsH = Math.min(6, L * 0.11);
      ctx.fillStyle = "#263449";
      roundRectPath(ctx, -W * 0.34, L / 2 - rearWsH - 4, W * 0.68, rearWsH, 2.5);
      ctx.fill();

      // Ruby taillights on rear south face
      ctx.fillStyle = "#ff4d4f";
      ctx.beginPath();
      ctx.ellipse(-W * 0.28, L / 2 - 0.8, 3, 1.8, 0, 0, Math.PI * 2);
      ctx.ellipse(W * 0.28, L / 2 - 0.8, 3, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();

      roofTop = -L / 2 + topWsH + 4.5;
      roofH = Math.max(12, L / 2 - rearWsH - 6 - roofTop);
    }

    // Side window dark trim + Plump Glossy Roof
    ctx.fillStyle = "#253347";
    roundRectPath(ctx, -W * 0.43, roofTop + 1, W * 0.86, roofH - 2, 4);
    ctx.fill();

    ctx.fillStyle = theme.roof;
    roundRectPath(ctx, -W * 0.36, roofTop, W * 0.72, roofH, Math.min(7, rad * 0.75));
    ctx.fill();

    ctx.fillStyle = "rgba(255, 255, 255, 0.36)";
    roundRectPath(ctx, -W * 0.32, roofTop + 2, W * 0.22, roofH - 4, 3);
    ctx.fill();

    // Frozen ice shell
    if (v.frozen > 0) {
      ctx.fillStyle = "rgba(155, 234, 255, 0.5)";
      roundRectPath(ctx, -W / 2 - 1, -L / 2 - 1, W + 2, L + 5, rad + 1);
      ctx.fill();
      ctx.strokeStyle = "#d9f8ff";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    const arrowCy = roofTop + roofH / 2;
    if (isMystery) {
      this.drawMysteryMark(ctx, 0, arrowCy);
    } else {
      ctx.save();
      ctx.translate(0, arrowCy);
      ctx.rotate(faceDown ? Math.PI / 2 : -Math.PI / 2);
      this.drawRoofArrow(ctx, 0, 0, Math.min(22, roofH * 0.66), Math.min(13, W * 0.5));
      ctx.restore();
    }

    if (v.frozen > 0) {
      this.drawFrozenPill(ctx, W * 0.24, -L * 0.32, v.frozen);
    }
  }

  drawMysteryMark(ctx, cx, cy) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.font = "900 16px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 3.4;
    ctx.strokeStyle = "#1c2331";
    ctx.strokeText("?", 0, 1);
    ctx.fillStyle = "#ffe066";
    ctx.fillText("?", 0, 1);
    ctx.restore();
  }

  drawFrozenPill(ctx, cx, cy, count) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = "#0b527a";
    roundRectPath(ctx, -14, -9, 28, 18, 9);
    ctx.fill();
    ctx.strokeStyle = "#aef2ff";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 10.5px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`❄ ${count}`, 0, 0.5);
    ctx.restore();
  }

  drawRoofArrow(ctx, cx, cy, arrowLen, arrowWidth) {
    const hl = arrowLen / 2;
    const shaftH = arrowWidth * 0.38;
    const headW = arrowWidth * 0.9;
    const headBack = hl - arrowWidth * 0.52;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    ctx.moveTo(-hl, -shaftH / 2);
    ctx.lineTo(headBack, -shaftH / 2);
    ctx.lineTo(headBack, -headW / 2);
    ctx.lineTo(hl, 0);
    ctx.lineTo(headBack, headW / 2);
    ctx.lineTo(headBack, shaftH / 2);
    ctx.lineTo(-hl, shaftH / 2);
    ctx.closePath();

    ctx.lineJoin = "round";
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = "#1a212e";
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.restore();
  }

  drawParticles(ctx, particles) {
    for (const pt of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawFloatingTexts(ctx, texts) {
    for (const ft of texts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = "900 14px 'PingFang SC', 'Microsoft YaHei', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 3.4;
      ctx.strokeStyle = "#162030";
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }
}
