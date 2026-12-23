// Synthesized Web Audio API sound effects (zero external assets)

class SoundManager {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freq, duration, type = "sine", gainVal = 0.14, slideTo = null, delay = 0) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playDeploy() {
    this.tone(320, 0.12, "triangle", 0.14, 620);
  }

  playBlocked() {
    this.tone(170, 0.11, "sawtooth", 0.09, 110);
  }

  playFire() {
    this.tone(420, 0.08, "square", 0.06, 180);
  }

  playHit(combo = 1, armorCrack = false) {
    if (armorCrack) {
      this.tone(540, 0.09, "triangle", 0.11, 780);
      return;
    }
    const base = 360 * Math.pow(1.06, Math.min(combo, 16));
    this.tone(base, 0.11, "sine", 0.12, base * 1.25);
  }

  playCannonDone() {
    this.tone(520, 0.1, "triangle", 0.1, 780);
    this.tone(780, 0.14, "sine", 0.1, 1040, 0.06);
  }

  playFreeze() {
    this.tone(880, 0.18, "sine", 0.12, 1320);
    this.tone(1100, 0.25, "triangle", 0.1, 1760, 0.08);
  }

  playReveal() {
    this.tone(480, 0.12, "sine", 0.1, 720);
  }

  playPowerup() {
    this.tone(440, 0.09, "triangle", 0.12, 660);
    this.tone(660, 0.14, "triangle", 0.12, 880, 0.07);
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.tone(n, 0.22, "triangle", 0.15, null, i * 0.09);
    });
  }

  playDefeat() {
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((n, i) => {
      this.tone(n, 0.24, "sawtooth", 0.08, null, i * 0.12);
    });
  }
}

export const sound = new SoundManager();
