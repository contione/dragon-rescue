// Synthesized Toy-Arcade & Marimba Web Audio SFX with WeChat iOS/Android unlock support

const SILENT_WAV_DATA_URI =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

// Pentatonic major scale frequencies for joyful escalating passenger-boarding chimes
const PENTATONIC = [
  523.25, 587.33, 659.25, 783.99, 880.0,
  1046.5, 1174.66, 1318.51, 1567.98, 1760.0
];

class SoundManager {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.unlocked = false;
    this.unlockAudioEl = null;
    this.lastBoardSoundAt = 0;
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
      if (!document.hidden && this.ctx && this.ctx.state !== "running") {
        this.ctx.resume().catch(() => {});
      }
    });
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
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
  }

  init() {
    this.unlock();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (!this.muted) this.unlock();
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
      gain.gain.linearRampToValueAtTime(gainVal, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.025);
    } catch {}
  }

  tone(freq, duration, type = "sine", gainVal = 0.15, slideTo = null, delay = 0) {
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

  // Car pulls out of parking spot
  playCarMove() {
    this.tone(280, 0.11, "triangle", 0.15, 520);
  }

  // Car parks neatly into diagonal bay
  playPark() {
    this.tone(440, 0.08, "sine", 0.12, 560);
  }

  // Blocked car rubbery bonk
  playBlocked() {
    this.tone(165, 0.09, "triangle", 0.16, 95);
    this.tone(125, 0.1, "sine", 0.12, 80, 0.04);
  }

  // Passenger hops aboard bus (escalating pentatonic marimba pop!)
  playBoard(combo = 1) {
    const nowMs = performance.now();
    if (nowMs - this.lastBoardSoundAt < 36) return;
    this.lastBoardSoundAt = nowMs;
    const note = PENTATONIC[(Math.max(1, combo) - 1) % PENTATONIC.length];
    this.tone(note, 0.095, "sine", 0.14, note * 1.06);
  }

  // Bus reaches 0 seats (full!) and departs with cheerful double horn + sparkle
  playBusDepart() {
    this.tone(587.33, 0.09, "triangle", 0.14, 620);
    this.tone(783.99, 0.13, "triangle", 0.15, 880, 0.075);
  }

  playReveal() {
    this.tone(660, 0.1, "sine", 0.12, 990);
  }

  playIceShatter() {
    this.tone(1046, 0.09, "triangle", 0.12, 1560);
    this.tone(1318, 0.11, "sine", 0.1, 1860, 0.05);
  }

  playPowerup() {
    this.tone(523.25, 0.09, "triangle", 0.15, 659.25);
    this.tone(659.25, 0.14, "triangle", 0.15, 1046.5, 0.07);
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
      this.tone(n, 0.22, "triangle", 0.13, null, i * 0.11);
    });
  }
}

export const sound = new SoundManager();
