// Cheerful Electronic/Marimba BGM + Bubbly Droplet SFX (WeChat iOS/Android compatible)

const SILENT_WAV_DATA_URI =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

// Upbeat, light casual puzzle melody loop (C major / A minor pentatonic bounce)
const BGM_STEPS = [
  { m: 523.25, b: 261.63 },
  { m: 659.25, b: null },
  { m: 783.99, b: 392.0 },
  { m: 659.25, b: null },
  { m: 880.0, b: 220.0 },
  { m: 783.99, b: null },
  { m: 659.25, b: 329.63 },
  { m: 587.33, b: null },
  { m: 523.25, b: 174.61 },
  { m: 587.33, b: null },
  { m: 659.25, b: 261.63 },
  { m: 783.99, b: null },
  { m: 659.25, b: 196.0 },
  { m: 587.33, b: null },
  { m: 523.25, b: 246.94 },
  { m: null, b: null }
];

const POP_NOTES = [
  587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98
];

class SoundManager {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmEnabled = true;
    this.unlocked = false;
    this.unlockAudioEl = null;
    this.lastPopAt = 0;
    this.bgmStep = 0;
    this.bgmTimer = null;
    this.setupMobileUnlock();
  }

  setupMobileUnlock() {
    if (typeof window === "undefined") return;
    const handleGesture = () => this.unlock();

    window.addEventListener("touchstart", handleGesture, { passive: true, capture: true });
    window.addEventListener("touchend", handleGesture, { passive: true, capture: true });
    window.addEventListener("pointerdown", handleGesture, { passive: true, capture: true });
    window.addEventListener("click", handleGesture, { passive: true, capture: true });
    document.addEventListener("WeixinJSBridgeReady", handleGesture, false);

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        this.stopBgmLoop();
      } else if (this.ctx) {
        if (this.ctx.state !== "running") this.ctx.resume().catch(() => {});
        if (!this.muted && this.bgmEnabled) this.startBgmLoop();
      }
    });
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    return this.ctx;
  }

  unlock() {
    try {
      if ("audioSession" in navigator && navigator.audioSession) {
        navigator.audioSession.type = "playback";
      }
    } catch {}

    const ctx = this.ensureContext();
    if (ctx) {
      if (ctx.state !== "running") {
        ctx.resume().catch(() => {});
      }
      if (!this.unlocked) {
        try {
          const buffer = ctx.createBuffer(1, 1, 22050);
          const source = ctx.createBufferSource();
          source.buffer = buffer;
          source.connect(ctx.destination);
          source.start(0);
        } catch {}
      }
    }

    if (!this.unlocked) {
      try {
        if (!this.unlockAudioEl) {
          this.unlockAudioEl = new Audio(SILENT_WAV_DATA_URI);
          this.unlockAudioEl.setAttribute("playsinline", "true");
          this.unlockAudioEl.muted = false;
          this.unlockAudioEl.volume = 0.01;
        }
        const p = this.unlockAudioEl.play();
        if (p && typeof p.then === "function") {
          p.then(() => {
            this.unlocked = true;
          }).catch(() => {});
        }
      } catch {}
    }

    if (ctx && ctx.state === "running") {
      this.unlocked = true;
    }

    if (!this.muted && this.bgmEnabled && !this.bgmTimer) {
      this.startBgmLoop();
    }
  }

  init() {
    this.unlock();
  }

  startBgmLoop() {
    if (this.bgmTimer || this.muted || !this.bgmEnabled) return;
    this.bgmTimer = setInterval(() => {
      if (this.muted || !this.bgmEnabled || !this.ctx || this.ctx.state !== "running") return;
      const step = BGM_STEPS[this.bgmStep % BGM_STEPS.length];
      this.bgmStep++;
      if (step.m) {
        this._scheduleTone(this.ctx, step.m, 0.15, "triangle", 0.032, null, 0);
      }
      if (step.b) {
        this._scheduleTone(this.ctx, step.b, 0.22, "sine", 0.035, null, 0);
      }
    }, 215);
  }

  stopBgmLoop() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) {
      this.stopBgmLoop();
    } else {
      this.unlock();
      this.startBgmLoop();
    }
    return this.muted;
  }

  _scheduleTone(ctx, freq, duration, type, gainVal, slideTo, delay) {
    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(25, slideTo), now + duration);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainVal, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {}
  }

  tone(freq, duration, type = "sine", gainVal = 0.14, slideTo = null, delay = 0) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (ctx.state === "running") {
      this._scheduleTone(ctx, freq, duration, type, gainVal, slideTo, delay);
    } else {
      ctx
        .resume()
        .then(() => {
          if (!this.muted && ctx.state === "running") {
            this._scheduleTone(ctx, freq, duration, type, gainVal, slideTo, delay);
          }
        })
        .catch(() => {});
    }
  }

  // Car leaps up into dock slot
  playCarDeploy() {
    this.tone(330, 0.11, "triangle", 0.15, 620);
  }

  // Car lands in upright dashed slot
  playCarLand() {
    this.tone(480, 0.07, "sine", 0.11, 580);
  }

  // Tapped a non-top car or full dock
  playBlocked() {
    this.tone(175, 0.09, "triangle", 0.14, 105);
  }

  // Soft rhythmic bubbly droplet pop as walking block-people hop into car!
  playPixelPop(combo = 1) {
    const nowMs = performance.now();
    if (nowMs - this.lastPopAt < 58) return;
    this.lastPopAt = nowMs;
    const note = POP_NOTES[(Math.max(1, combo) - 1) % POP_NOTES.length];
    this.tone(note, 0.08, "sine", 0.13, note * 1.16);
  }

  // Car reaches 0 and pops 👍!
  playCarComplete() {
    this.tone(659.25, 0.09, "triangle", 0.14, 783.99);
    this.tone(987.77, 0.14, "sine", 0.15, 1174.66, 0.065);
  }

  playTool() {
    this.tone(523.25, 0.09, "triangle", 0.15, 659.25);
    this.tone(783.99, 0.14, "triangle", 0.15, 1046.5, 0.07);
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((n, i) => {
      this.tone(n, 0.24, "triangle", 0.16, null, i * 0.085);
    });
  }

  playDefeat() {
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((n, i) => {
      this.tone(n, 0.22, "triangle", 0.12, null, i * 0.11);
    });
  }
}

export const sound = new SoundManager();
