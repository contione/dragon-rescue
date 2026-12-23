// Synthesized Web Audio API sound effects with WeChat / iOS / Android mobile unlock support

const SILENT_WAV_DATA_URI =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

class SoundManager {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.unlocked = false;
    this.unlockAudioEl = null;
    this.setupMobileUnlock();
  }

  setupMobileUnlock() {
    if (typeof window === "undefined") return;

    const handleGesture = () => {
      this.unlock();
    };

    // Listen to multiple gesture types because iOS WKWebView & WeChat X5 differ
    window.addEventListener("touchstart", handleGesture, { passive: true, capture: true });
    window.addEventListener("touchend", handleGesture, { passive: true, capture: true });
    window.addEventListener("pointerdown", handleGesture, { passive: true, capture: true });
    window.addEventListener("click", handleGesture, { passive: true, capture: true });

    // WeChat built-in bridge event (auto-unlocks on WeChat iOS/Android)
    document.addEventListener("WeixinJSBridgeReady", handleGesture, false);

    // Re-resume if user switches apps or returns from lock screen (iOS "interrupted" state)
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
    // Allow playback even when iOS mute switch is on (iOS 17+ WKWebView/Safari)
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
      // Play a 1-sample silent buffer synchronously to unlock iOS WebKit audio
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

    // Also prime HTMLAudioElement once (helps WeChat iOS/Android WebView open audio channel)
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
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainVal, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.025);
    } catch {}
  }

  tone(freq, duration, type = "sine", gainVal = 0.16, slideTo = null, delay = 0) {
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

  playDeploy() {
    this.tone(320, 0.12, "triangle", 0.16, 620);
  }

  playBlocked() {
    this.tone(170, 0.11, "sawtooth", 0.1, 110);
  }

  playFire() {
    this.tone(420, 0.08, "square", 0.07, 180);
  }

  playHit(combo = 1, armorCrack = false) {
    if (armorCrack) {
      this.tone(540, 0.09, "triangle", 0.13, 780);
      return;
    }
    const base = 360 * Math.pow(1.06, Math.min(combo, 16));
    this.tone(base, 0.11, "sine", 0.14, base * 1.25);
  }

  playCannonDone() {
    this.tone(520, 0.1, "triangle", 0.12, 780);
    this.tone(780, 0.14, "sine", 0.12, 1040, 0.06);
  }

  playFreeze() {
    this.tone(880, 0.18, "sine", 0.14, 1320);
    this.tone(1100, 0.25, "triangle", 0.12, 1760, 0.08);
  }

  playReveal() {
    this.tone(480, 0.12, "sine", 0.12, 720);
  }

  playPowerup() {
    this.tone(440, 0.09, "triangle", 0.14, 660);
    this.tone(660, 0.14, "triangle", 0.14, 880, 0.07);
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.tone(n, 0.22, "triangle", 0.17, null, i * 0.09);
    });
  }

  playDefeat() {
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((n, i) => {
      this.tone(n, 0.24, "sawtooth", 0.09, null, i * 0.12);
    });
  }
}

export const sound = new SoundManager();
