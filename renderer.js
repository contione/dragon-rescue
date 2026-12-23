import { COLORS } from "./levels.js";

// Precomputed S-curve path from Dragon Cave (top-left) to Princess Tower (bottom-right)
function createTrackPoints(w, h) {
  const control = [
    { x: w * 0.11, y: h * 0.22 },
    { x: w * 0.34, y: h * 0.16 },
    { x: w * 0.68, y: h * 0.18 },
    { x: w * 0.87, y: h * 0.30 },
    { x: w * 0.85, y: h * 0.48 },
    { x: w * 0.62, y: h * 0.54 },
    { x: w * 0.28, y: h * 0.52 },
    { x: w * 0.13, y: h * 0.65 },
    { x: w * 0.22, y: h * 0.81 },
    { x: w * 0.54, y: h * 0.84 },
    { x: w * 0.84, y: h * 0.80 }
  ];

  // Catmull-Rom spline sampling
  const pts = [];
  const samplesPerSeg = 26;
  for (let i = 0; i < control.length - 1; i++) {
    const p0 = control[Math.max(0, i - 1)];
    const p1 = control[i];
    const p2 = control[i + 1];
    const p3 = control[Math.min(control.length - 1, i + 2)];
    for (let s = 0; s < samplesPerSeg; s++) {
      const t = s / samplesPerSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      const x =
        0.5 *
        (2 * p1.x +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
      const y =
        0.5 *
        (2 * p1.y +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
      pts.push({ x, y });
    }
  }
  pts.push(control[control.length - 1]);

  // Compute cumulative arc length
  const cumLen = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i].x - pts[i - 1].x;
    const dy = pts[i].y - pts[i - 1].y;
    total += Math.hypot(dx, dy);
    cumLen.push(total);
  }

  return { pts, cumLen, total };
}

export class ArenaRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.w = 400;
    this.h = 250;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.track = null;
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this.w = rect.width;
    this.h = rect.height;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.track = createTrackPoints(this.w, this.h);
  }

  // Sample {x, y, angle} at normalized progress u in [0, 1]
  sampleTrack(u) {
    const clamped = Math.max(0, Math.min(1, u));
    const targetDist = clamped * this.track.total;
    const { pts, cumLen } = this.track;

    let lo = 0;
    let hi = cumLen.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (cumLen[mid] <= targetDist) lo = mid;
      else hi = mid;
    }

    const segLen = Math.max(0.0001, cumLen[hi] - cumLen[lo]);
    const frac = (targetDist - cumLen[lo]) / segLen;
    const x = pts[lo].x + (pts[hi].x - pts[lo].x) * frac;
    const y = pts[lo].y + (pts[hi].y - pts[lo].y) * frac;
    const angle = Math.atan2(pts[hi].y - pts[lo].y, pts[hi].x - pts[lo].x);
    return { x, y, angle };
  }

  // Get position of a dragon segment by index (0 = frontmost right behind head)
  getSegmentPose(headProgress, index) {
    const spacingPx = Math.max(15, Math.min(20, this.w * 0.044));
    const headOffsetPx = spacingPx * 1.15;
    const distFromHead = headOffsetPx + index * spacingPx;
    const u = headProgress - distFromHead / this.track.total;
    if (u < 0) return null;
    return this.sampleTrack(u);
  }

  render(state) {
    const ctx = this.ctx;
    const { w, h } = this;
    if (!this.track) return;

    ctx.save();

    // Subtle screen shake
    if (state.shake > 0.2) {
      const sx = (Math.random() - 0.5) * state.shake * 2;
      const sy = (Math.random() - 0.5) * state.shake * 2;
      ctx.translate(sx, sy);
    }

    this.drawBackdrop(ctx, w, h, state.time);
    this.drawTrack(ctx);
    this.drawCave(ctx, this.track.pts[0]);
    this.drawPrincessTower(ctx, this.track.pts[this.track.pts.length - 1], state);
    this.drawDragon(ctx, state);
    this.drawProjectiles(ctx, state.projectiles);
    this.drawParticles(ctx, state.particles);
    this.drawFloatingTexts(ctx, state.floatingTexts);

    ctx.restore();
  }

  drawBackdrop(ctx, w, h, time) {
    // Rich emerald-forest fantasy valley gradient
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#1c4a3e");
    bg.addColorStop(0.55, "#194036");
    bg.addColorStop(1, "#122f2a");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Soft rolling hills
    ctx.fillStyle = "rgba(42, 112, 86, 0.35)";
    ctx.beginPath();
    ctx.ellipse(w * 0.22, h * 0.14, w * 0.32, h * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(35, 96, 74, 0.35)";
    ctx.beginPath();
    ctx.ellipse(w * 0.78, h * 0.92, w * 0.34, h * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Decorative stylized pine trees
    const trees = [
      { x: w * 0.48, y: h * 0.35, s: 0.9 },
      { x: w * 0.54, y: h * 0.38, s: 0.72 },
      { x: w * 0.06, y: h * 0.45, s: 0.85 },
      { x: w * 0.94, y: h * 0.58, s: 0.82 },
      { x: w * 0.36, y: h * 0.68, s: 0.78 }
    ];
    for (const tr of trees) {
      const sway = Math.sin(time * 1.8 + tr.x) * 1.2;
      ctx.save();
      ctx.translate(tr.x, tr.y);
      ctx.scale(tr.s, tr.s);
      ctx.fillStyle = "rgba(8, 22, 18, 0.35)";
      ctx.beginPath();
      ctx.ellipse(0, 10, 11, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#165b45";
      ctx.beginPath();
      ctx.moveTo(sway, -14);
      ctx.lineTo(-10, 4);
      ctx.lineTo(10, 4);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#1f7a5c";
      ctx.beginPath();
      ctx.moveTo(sway * 1.2, -20);
      ctx.lineTo(-8, -4);
      ctx.lineTo(8, -4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Floating warm fireflies
    for (let i = 0; i < 6; i++) {
      const fx = ((i * 97 + time * 11) % (w - 20)) + 10;
      const fy = ((i * 61 + Math.sin(time * 1.5 + i) * 14) % (h - 20)) + 10;
      const alpha = 0.25 + 0.35 * Math.sin(time * 3 + i * 2);
      ctx.fillStyle = `rgba(255, 232, 145, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(fx, fy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawTrack(ctx) {
    const { pts } = this.track;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Outer stone border
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.strokeStyle = "#10241f";
    ctx.lineWidth = 28;
    ctx.stroke();

    // Cobblestone road body
    ctx.strokeStyle = "#485966";
    ctx.lineWidth = 22;
    ctx.stroke();

    // Inner warm dirt path
    ctx.strokeStyle = "#627382";
    ctx.lineWidth = 16;
    ctx.stroke();

    // Subtle dashed direction markers along road
    ctx.setLineDash([5, 11]);
    ctx.strokeStyle = "rgba(255, 240, 200, 0.2)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  drawCave(ctx, startPt) {
    ctx.save();
    ctx.translate(startPt.x - 4, startPt.y);

    // Rock mound
    ctx.fillStyle = "#2d3748";
    ctx.beginPath();
    ctx.arc(0, 0, 22, Math.PI * 0.85, Math.PI * 2.15);
    ctx.lineTo(20, 14);
    ctx.lineTo(-20, 14);
    ctx.closePath();
    ctx.fill();

    // Inner dark cave mouth
    ctx.fillStyle = "#0b0f17";
    ctx.beginPath();
    ctx.ellipse(2, 4, 13, 12, 0, Math.PI, Math.PI * 2);
    ctx.lineTo(15, 13);
    ctx.lineTo(-11, 13);
    ctx.closePath();
    ctx.fill();

    // Glowing cave eyes hint
    ctx.fillStyle = "rgba(255, 90, 95, 0.65)";
    ctx.beginPath();
    ctx.arc(-2, 1, 2, 0, Math.PI * 2);
    ctx.arc(6, 1, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawPrincessTower(ctx, endPt, state) {
    ctx.save();
    ctx.translate(endPt.x + 8, endPt.y - 2);

    const danger = state.headProgress > 0.72 && state.status === "playing";
    const cheer = state.status === "won";
    const bounce = cheer
      ? Math.abs(Math.sin(state.time * 9)) * 5
      : danger
        ? Math.sin(state.time * 16) * 2
        : Math.sin(state.time * 3) * 1.2;

    // Tower base
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(-16, -2, 32, 26);
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(4, -2, 12, 26);

    // Battlements
    ctx.fillStyle = "#e2e8f0";
    for (let i = -18; i <= 10; i += 10) {
      ctx.fillRect(i, -9, 7, 8);
    }

    // Princess character
    ctx.save();
    ctx.translate(0, -14 - bounce);

    // Dress
    ctx.fillStyle = "#f472b6";
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(-9, 10);
    ctx.lineTo(9, 10);
    ctx.closePath();
    ctx.fill();

    // Head
    ctx.fillStyle = "#fde68a";
    ctx.beginPath();
    ctx.arc(0, -6, 6.5, 0, Math.PI * 2);
    ctx.fill();

    // Hair
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.arc(0, -8, 6.8, Math.PI, Math.PI * 2);
    ctx.fill();

    // Golden Crown
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.moveTo(-5, -12);
    ctx.lineTo(-4, -18);
    ctx.lineTo(-1, -14);
    ctx.lineTo(0, -19);
    ctx.lineTo(1, -14);
    ctx.lineTo(4, -18);
    ctx.lineTo(5, -12);
    ctx.closePath();
    ctx.fill();

    // Eyes
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.arc(-2.2, -6, 1, 0, Math.PI * 2);
    ctx.arc(2.2, -6, 1, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Speech bubble when danger or victory
    if (danger || cheer) {
      const text = cheer ? "获救啦!" : "救命!";
      ctx.fillStyle = cheer ? "#2ee59d" : "#ff5252";
      ctx.beginPath();
      ctx.roundRect(-24, -48, 48, 18, 8);
      ctx.fill();
      ctx.fillStyle = cheer ? "#052e16" : "#fff";
      ctx.font = "bold 10px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, 0, -39);
    }

    ctx.restore();
  }

  drawDragon(ctx, state) {
    const segs = state.segments;
    if (segs.length === 0) return;

    const segRadius = Math.max(8.5, Math.min(11.5, this.w * 0.026));
    const frozen = state.freezeTimer > 0;

    // Draw tail first if visible
    const tailPose = this.getSegmentPose(state.headProgress, segs.length);
    if (tailPose) {
      ctx.save();
      ctx.translate(tailPose.x, tailPose.y);
      ctx.rotate(tailPose.angle);
      ctx.fillStyle = COLORS[segs[segs.length - 1].color].dark;
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(-12, -5);
      ctx.lineTo(-8, 0);
      ctx.lineTo(-12, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Draw body segments back-to-front so front segments overlap neatly
    for (let i = segs.length - 1; i >= 0; i--) {
      const pose = this.getSegmentPose(state.headProgress, i);
      if (!pose) continue;
      const seg = segs[i];
      const theme = COLORS[seg.color];

      ctx.save();
      ctx.translate(pose.x, pose.y);
      ctx.rotate(pose.angle);

      // Drop shadow
      ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
      ctx.beginPath();
      ctx.arc(0, 3, segRadius, 0, Math.PI * 2);
      ctx.fill();

      // Main scale sphere
      const grad = ctx.createRadialGradient(-3, -3, 1, 0, 0, segRadius);
      grad.addColorStop(0, seg.hitFlash > 0 ? "#ffffff" : theme.light);
      grad.addColorStop(0.55, seg.hitFlash > 0 ? "#fff5f5" : theme.fill);
      grad.addColorStop(1, theme.dark);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, segRadius, 0, Math.PI * 2);
      ctx.fill();

      // Scale rim
      ctx.strokeStyle = i === 0 ? "#fff5b8" : "rgba(0,0,0,0.35)";
      ctx.lineWidth = i === 0 ? 2.2 : 1.3;
      ctx.stroke();

      // Armored ring if hp === 2
      if (seg.hp >= 2) {
        ctx.strokeStyle = "#e2e8f0";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, segRadius - 1.5, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = "#f8fafc";
        ctx.beginPath();
        ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (seg.maxHp >= 2) {
        // Cracked armor lines
        ctx.strokeStyle = "rgba(255,255,255,0.75)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-4, -3);
        ctx.lineTo(1, 1);
        ctx.lineTo(5, -2);
        ctx.stroke();
      }

      // Subtle frozen sheen
      if (frozen) {
        ctx.fillStyle = "rgba(124, 232, 255, 0.32)";
        ctx.beginPath();
        ctx.arc(0, 0, segRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    // Draw Dragon Head at headProgress
    const headPose = this.sampleTrack(state.headProgress);
    const frontColor = COLORS[segs[0].color];
    ctx.save();
    ctx.translate(headPose.x, headPose.y);
    ctx.rotate(headPose.angle);

    // Horns
    ctx.fillStyle = "#fde68a";
    ctx.beginPath();
    ctx.moveTo(-4, -7);
    ctx.lineTo(-15, -14);
    ctx.lineTo(-8, -3);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-4, 7);
    ctx.lineTo(-15, 14);
    ctx.lineTo(-8, 3);
    ctx.closePath();
    ctx.fill();

    // Snout & Head
    ctx.fillStyle = frozen ? "#38bdf8" : "#2b3a4a";
    ctx.beginPath();
    ctx.ellipse(2, 0, segRadius * 1.38, segRadius * 1.12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = frontColor.fill;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Glowing Eyes
    ctx.fillStyle = frozen ? "#e0f7ff" : "#ffd166";
    ctx.beginPath();
    ctx.ellipse(3, -5, 3.6, 2.5, -0.2, 0, Math.PI * 2);
    ctx.ellipse(3, 5, 3.6, 2.5, 0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.arc(4.2, -5, 1.3, 0, Math.PI * 2);
    ctx.arc(4.2, 5, 1.3, 0, Math.PI * 2);
    ctx.fill();

    // Nostrils
    ctx.fillStyle = "#ff7b54";
    ctx.beginPath();
    ctx.arc(11, -3, 1.3, 0, Math.PI * 2);
    ctx.arc(11, 3, 1.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawProjectiles(ctx, projectiles) {
    for (const p of projectiles) {
      const theme = COLORS[p.color];
      ctx.save();

      // Trail
      ctx.strokeStyle = theme.light;
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.moveTo(p.prevX, p.prevY);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();

      // Glowing orb
      ctx.globalAlpha = 1;
      ctx.fillStyle = theme.fill;
      ctx.shadowColor = theme.fill;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(p.x - 1.5, p.y - 1.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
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
      ctx.font = "900 13px sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(10, 18, 28, 0.85)";
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }
}
