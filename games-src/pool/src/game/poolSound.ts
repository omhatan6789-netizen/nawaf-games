import horrorGirlScreamUrl from '../assets/sounds/horror_girl_scream.mp3';

class PoolSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private noiseBuffer: AudioBuffer | null = null;
  private overdriveCurve: Float32Array<ArrayBuffer> | null = null;
  private lastPocketFxAt = 0;
  private horrorBuffer: AudioBuffer | null = null;
  private horrorDecodeStarted = false;
  private horrorAudioEl: HTMLAudioElement | null = null;
  private activeHorrorSource: AudioBufferSourceNode | null = null;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) this.ctx = new AudioCtx();
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.preloadHorrorBuffer(this.ctx);
    return this.ctx;
  }

  private preloadHorrorBuffer(ctx: AudioContext) {
    if (typeof window === 'undefined') return;
    if (!this.horrorAudioEl && typeof Audio !== 'undefined') {
      const el = new Audio(horrorGirlScreamUrl);
      el.preload = 'auto';
      this.horrorAudioEl = el;
    }
    if (this.horrorBuffer || this.horrorDecodeStarted) return;
    this.horrorDecodeStarted = true;
    fetch(horrorGirlScreamUrl)
      .then((res) => res.arrayBuffer())
      .then((buf) => ctx.decodeAudioData(buf))
      .then((decoded) => {
        this.horrorBuffer = decoded;
      })
      .catch(() => {
        this.horrorDecodeStarted = false;
      });
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 2.2);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      // Slightly warm pink-ish blend so roaring wind/fire sounds fuller and less harsh
      lastOut = (lastOut + 0.08 * white) / 1.08;
      data[i] = white * 0.65 + lastOut * 1.35;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private getOverdriveCurve(): Float32Array<ArrayBuffer> {
    if (this.overdriveCurve) return this.overdriveCurve;
    const n = 512;
    const curve = new Float32Array(new ArrayBuffer(n * 4));
    const drive = 16;
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = ((Math.PI + drive) * x) / (Math.PI + drive * Math.abs(x));
    }
    this.overdriveCurve = curve;
    return curve;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) {
      try {
        this.activeHorrorSource?.stop();
      } catch {
        // Ignore
      }
      this.activeHorrorSource = null;
      if (this.horrorAudioEl) {
        this.horrorAudioEl.pause();
        this.horrorAudioEl.currentTime = 0;
      }
    }
  }

  unlock() {
    this.ensureContext();
  }

  playCueStrike(powerNorm = 0.6) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220 + powerNorm * 140, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.065);
    gain.gain.setValueAtTime(0.18 + powerNorm * 0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  playBallClack(intensity = 0.5) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const vol = Math.min(0.28, Math.max(0.03, intensity * 0.34));
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1450 + intensity * 450, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.035);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  playCushion(intensity = 0.4) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const vol = Math.min(0.18, Math.max(0.02, intensity * 0.22));
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.055);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  playPocket() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [320, 210].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      gain.gain.setValueAtTime(0.15, now + i * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.13);
    });
  }

  playWin() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      gain.gain.setValueAtTime(0.14, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.32);
    });
  }

  playLose() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [392, 349.23, 293.66].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.11);
      gain.gain.setValueAtTime(0.12, now + i * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.11);
      osc.stop(now + i * 0.11 + 0.27);
    });
  }

  playLocked() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [190, 145].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(0.14, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.11);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.12);
    });
  }

  playPurchase() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [587.33, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.065);
      gain.gain.setValueAtTime(0.11, now + i * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.065 + 0.26);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.065);
      osc.stop(now + i * 0.065 + 0.28);
    });
  }

  private playFireJet(
    ctx: AudioContext,
    startAt: number,
    duration: number,
    peakGain: number,
    lowHz: number,
    highHz: number
  ) {
    const noiseBuf = this.getNoiseBuffer(ctx);

    // 1. Continuous roaring fire breath (filtered noise with flickering LFO)
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;

    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 1.05;
    band.frequency.setValueAtTime(highHz, startAt);
    band.frequency.exponentialRampToValueAtTime(lowHz, startAt + duration);

    const flameLfo = ctx.createOscillator();
    const flameLfoGain = ctx.createGain();
    flameLfo.frequency.value = 10;
    flameLfoGain.gain.value = 130;
    flameLfo.connect(flameLfoGain);
    flameLfoGain.connect(band.frequency);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, startAt);
    env.gain.linearRampToValueAtTime(peakGain, startAt + 0.12);
    env.gain.setValueAtTime(peakGain * 0.9, startAt + duration * 0.55);
    env.gain.exponentialRampToValueAtTime(0.001, startAt + duration);

    src.connect(band);
    band.connect(env);
    env.connect(ctx.destination);
    flameLfo.start(startAt);
    flameLfo.stop(startAt + duration + 0.05);
    src.start(startAt);
    src.stop(startAt + duration + 0.05);

    // 2. High rushing flame hiss ("فششش")
    const hissSrc = ctx.createBufferSource();
    hissSrc.buffer = noiseBuf;
    const hissFilter = ctx.createBiquadFilter();
    hissFilter.type = 'bandpass';
    hissFilter.Q.value = 1.7;
    hissFilter.frequency.setValueAtTime(2500, startAt);
    hissFilter.frequency.exponentialRampToValueAtTime(1150, startAt + duration);

    const hissEnv = ctx.createGain();
    hissEnv.gain.setValueAtTime(0.001, startAt);
    hissEnv.gain.linearRampToValueAtTime(peakGain * 0.42, startAt + 0.1);
    hissEnv.gain.exponentialRampToValueAtTime(0.001, startAt + duration * 0.92);

    hissSrc.connect(hissFilter);
    hissFilter.connect(hissEnv);
    hissEnv.connect(ctx.destination);
    hissSrc.start(startAt);
    hissSrc.stop(startAt + duration);

    // 3. Flame ember crackles
    for (let i = 0; i < 6; i++) {
      const popAt = startAt + 0.16 + i * (duration * 0.13);
      const popSrc = ctx.createBufferSource();
      popSrc.buffer = noiseBuf;
      const popHp = ctx.createBiquadFilter();
      popHp.type = 'highpass';
      popHp.frequency.value = 2600 + i * 320;
      const popEnv = ctx.createGain();
      popEnv.gain.setValueAtTime(0.05, popAt);
      popEnv.gain.exponentialRampToValueAtTime(0.001, popAt + 0.045);
      popSrc.connect(popHp);
      popHp.connect(popEnv);
      popEnv.connect(ctx.destination);
      popSrc.start(popAt);
      popSrc.stop(popAt + 0.05);
    }
  }

  playPocketFx(cueId: string, force = false) {
    if (this.muted || typeof window === 'undefined') return;
    const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (!force && nowPerf - this.lastPocketFxAt < 350) return;
    this.lastPocketFxAt = nowPerf;

    // Exact scream sound from the uploaded horror video ("نفس الصوت الي بالفيديو بالضبط")
    if (cueId === 'horror_girl') {
      const ctx = this.ensureContext();
      if (ctx && this.horrorBuffer) {
        try {
          this.activeHorrorSource?.stop();
        } catch {
          // Ignore
        }
        const src = ctx.createBufferSource();
        src.buffer = this.horrorBuffer;
        const gain = ctx.createGain();
        gain.gain.value = 1.0;
        src.connect(gain);
        gain.connect(ctx.destination);
        src.onended = () => {
          if (this.activeHorrorSource === src) {
            this.activeHorrorSource = null;
          }
        };
        this.activeHorrorSource = src;
        src.start(ctx.currentTime);
        return;
      }
      if (!this.horrorAudioEl && typeof Audio !== 'undefined') {
        this.horrorAudioEl = new Audio(horrorGirlScreamUrl);
      }
      if (this.horrorAudioEl) {
        this.horrorAudioEl.currentTime = 0;
        this.horrorAudioEl.volume = 0.95;
        this.horrorAudioEl.play().catch(() => {});
      }
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (cueId === 'ink_dragon') {
      // 1. Deep beastly dragon throat roar + vocal cord growl flutter
      const growlA = ctx.createOscillator();
      const growlB = ctx.createOscillator();
      const growlLfo = ctx.createOscillator();
      const growlLfoGain = ctx.createGain();
      const growlFilter = ctx.createBiquadFilter();
      const growlShaper = ctx.createWaveShaper();
      const growlGain = ctx.createGain();

      growlA.type = 'sawtooth';
      growlB.type = 'triangle';
      growlA.frequency.setValueAtTime(142, now);
      growlA.frequency.exponentialRampToValueAtTime(52, now + 0.72);
      growlB.frequency.setValueAtTime(98, now);
      growlB.frequency.exponentialRampToValueAtTime(38, now + 0.78);

      growlLfo.frequency.setValueAtTime(30, now);
      growlLfo.frequency.linearRampToValueAtTime(19, now + 0.75);
      growlLfoGain.gain.value = 26;
      growlLfo.connect(growlLfoGain);
      growlLfoGain.connect(growlA.frequency);

      growlShaper.curve = this.getOverdriveCurve();
      growlFilter.type = 'lowpass';
      growlFilter.Q.value = 2.4;
      growlFilter.frequency.setValueAtTime(620, now);
      growlFilter.frequency.exponentialRampToValueAtTime(175, now + 0.8);

      growlGain.gain.setValueAtTime(0.001, now);
      growlGain.gain.linearRampToValueAtTime(0.14, now + 0.08);
      growlGain.gain.setValueAtTime(0.12, now + 0.34);
      growlGain.gain.exponentialRampToValueAtTime(0.001, now + 0.84);

      growlA.connect(growlShaper);
      growlB.connect(growlShaper);
      growlShaper.connect(growlFilter);
      growlFilter.connect(growlGain);
      growlGain.connect(ctx.destination);

      growlLfo.start(now);
      growlA.start(now);
      growlB.start(now);
      growlLfo.stop(now + 0.86);
      growlA.stop(now + 0.86);
      growlB.stop(now + 0.86);

      // 2. Massive 1.75s dragon fire breath torrent immediately following the jaw opening
      this.playFireJet(ctx, now + 0.08, 1.75, 0.22, 230, 960);
      return;
    }

    if (cueId === 'flaming_rose') {
      // Magical petal bloom chord followed by swirling fiery vortex
      [392, 587.33, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.07);
        gain.gain.setValueAtTime(0.001, now + i * 0.07);
        gain.gain.linearRampToValueAtTime(0.06, now + i * 0.07 + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.55);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.07);
        osc.stop(now + i * 0.07 + 0.56);
      });
      this.playFireJet(ctx, now + 0.1, 1.55, 0.17, 290, 1150);
      return;
    }

    if (cueId === 'cyber_katana') {
      const noiseBuf = this.getNoiseBuffer(ctx);
      // 1. Metallic katana unsheathe ring ("شينغ!")
      [2580, 3870, 5160].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.96, now + 0.65);
        g.gain.setValueAtTime(0.055 / (idx + 1), now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.67);
      });

      // 2. Three razor-sharp air-cleaving slashes synced with visual X-slashes
      [0.03, 0.28, 0.66].forEach((offset, idx) => {
        const t = now + offset;
        const src = ctx.createBufferSource();
        src.buffer = noiseBuf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 2.1;
        bp.frequency.setValueAtTime(3800 - idx * 300, t);
        bp.frequency.exponentialRampToValueAtTime(420, t + 0.2);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.22, t + 0.025);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        src.connect(bp);
        bp.connect(g);
        g.connect(ctx.destination);
        src.start(t);
        src.stop(t + 0.24);
      });
      return;
    }

    if (cueId === 'thread_of_fate') {
      const noiseBuf = this.getNoiseBuffer(ctx);
      // Shimmering golden threads harp sweep
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
        const t = now + i * 0.09;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.065, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.56);
      });

      // Double crisp metallic scissor SNIP ("تشِك - تشِك")
      [0.44, 0.86].forEach((offset) => {
        const t = now + offset;
        const src = ctx.createBufferSource();
        src.buffer = noiseBuf;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 3400;
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.18, t);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
        src.connect(hp);
        hp.connect(ng);
        ng.connect(ctx.destination);
        src.start(t);
        src.stop(t + 0.05);

        const blade = ctx.createOscillator();
        const bg = ctx.createGain();
        blade.type = 'triangle';
        blade.frequency.setValueAtTime(2200, t);
        blade.frequency.exponentialRampToValueAtTime(4800, t + 0.032);
        bg.gain.setValueAtTime(0.11, t);
        bg.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
        blade.connect(bg);
        bg.connect(ctx.destination);
        blade.start(t);
        blade.stop(t + 0.045);
      });
      return;
    }

    if (cueId === 'fairy_wand') {
      const noiseBuf = this.getNoiseBuffer(ctx);
      // Soft fluttering wings shimmer
      const wingSrc = ctx.createBufferSource();
      wingSrc.buffer = noiseBuf;
      const wingFilter = ctx.createBiquadFilter();
      wingFilter.type = 'bandpass';
      wingFilter.Q.value = 1.8;
      wingFilter.frequency.value = 1400;
      const wingGain = ctx.createGain();
      wingGain.gain.setValueAtTime(0.001, now);
      wingGain.gain.linearRampToValueAtTime(0.055, now + 0.14);
      wingGain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
      wingSrc.connect(wingFilter);
      wingFilter.connect(wingGain);
      wingGain.connect(ctx.destination);
      wingSrc.start(now);
      wingSrc.stop(now + 1.0);

      // Sparkling enchanted celesta chimes
      [783.99, 987.77, 1174.66, 1567.98, 1975.53, 2349.32].forEach((freq, i) => {
        const t = now + i * 0.11;
        const osc = ctx.createOscillator();
        const shimmer = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        shimmer.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        shimmer.frequency.setValueAtTime(freq * 2.003, t);
        g.gain.setValueAtTime(0.065, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
        osc.connect(g);
        shimmer.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        shimmer.start(t);
        osc.stop(t + 0.5);
        shimmer.stop(t + 0.5);
      });
      return;
    }

    if (cueId === 'rock_guitar') {
      const noiseBuf = this.getNoiseBuffer(ctx);
      const curve = this.getOverdriveCurve();
      // Distorted rock electric power chord riff
      const chords = [
        { at: 0, dur: 0.34, freqs: [110, 164.81, 220] },
        { at: 0.3, dur: 0.32, freqs: [130.81, 196, 261.63] },
        { at: 0.58, dur: 0.92, freqs: [146.83, 220, 293.66] },
      ];
      for (const ch of chords) {
        const t = now + ch.at;
        const shaper = ctx.createWaveShaper();
        shaper.curve = curve;
        const cab = ctx.createBiquadFilter();
        cab.type = 'lowpass';
        cab.frequency.value = 2350;
        const env = ctx.createGain();
        env.gain.setValueAtTime(0.001, t);
        env.gain.linearRampToValueAtTime(0.095, t + 0.018);
        env.gain.exponentialRampToValueAtTime(0.001, t + ch.dur);

        shaper.connect(cab);
        cab.connect(env);
        env.connect(ctx.destination);

        for (const freq of ch.freqs) {
          const osc = ctx.createOscillator();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(freq, t);
          osc.connect(shaper);
          osc.start(t);
          osc.stop(t + ch.dur + 0.02);
        }
      }

      // Electric lightning spark crackles
      [0.12, 0.55, 0.95].forEach((offset) => {
        const t = now + offset;
        const src = ctx.createBufferSource();
        src.buffer = noiseBuf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 3.2;
        bp.frequency.setValueAtTime(3400, t);
        bp.frequency.exponentialRampToValueAtTime(1400, t + 0.1);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.09, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
        src.connect(bp);
        bp.connect(g);
        g.connect(ctx.destination);
        src.start(t);
        src.stop(t + 0.12);
      });
      return;
    }

    // Spirit Mist Hand (hollow spectral ghost whisper + icy bell)
    if (cueId === 'spirit_mist_hand') {
      const noiseBuf = this.getNoiseBuffer(ctx);
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 4.2;
      bp.frequency.setValueAtTime(1100, now);
      bp.frequency.exponentialRampToValueAtTime(420, now + 1.55);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.12, now + 0.18);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.6);
      src.connect(bp);
      bp.connect(g);
      g.connect(ctx.destination);
      src.start(now);
      src.stop(now + 1.65);

      [440, 622.25, 880].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const og = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.12);
        og.gain.setValueAtTime(0.055, now + i * 0.12);
        og.gain.exponentialRampToValueAtTime(0.001, now + 1.3);
        osc.connect(og);
        og.connect(ctx.destination);
        osc.start(now + i * 0.12);
        osc.stop(now + 1.35);
      });
      return;
    }

    // Cash Bundles (cash register cha-ching + fluttering bills)
    if (cueId === 'cash_bundles') {
      const noiseBuf = this.getNoiseBuffer(ctx);
      [0, 0.22].forEach((off, idx) => {
        const t = now + off;
        const src = ctx.createBufferSource();
        src.buffer = noiseBuf;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 3200;
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.12, t);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
        src.connect(hp);
        hp.connect(ng);
        ng.connect(ctx.destination);
        src.start(t);
        src.stop(t + 0.1);

        [1567.98, 2093, 2637.02].forEach((f, j) => {
          const osc = ctx.createOscillator();
          const og = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f * (1 + idx * 0.04), t + j * 0.045);
          og.gain.setValueAtTime(0.08, t + j * 0.045);
          og.gain.exponentialRampToValueAtTime(0.001, t + j * 0.045 + 0.36);
          osc.connect(og);
          og.connect(ctx.destination);
          osc.start(t + j * 0.045);
          osc.stop(t + j * 0.045 + 0.38);
        });
      });
      return;
    }

    // Police Cuffs (realistic 2-tone police siren + handcuff ratchet clicks)
    if (cueId === 'police_cuffs') {
      const siren = ctx.createOscillator();
      const sg = ctx.createGain();
      siren.type = 'triangle';
      const steps = [680, 960, 680, 960, 680];
      steps.forEach((f, idx) => {
        siren.frequency.linearRampToValueAtTime(f, now + idx * 0.28 + 0.08);
      });
      sg.gain.setValueAtTime(0.001, now);
      sg.gain.linearRampToValueAtTime(0.095, now + 0.06);
      sg.gain.setValueAtTime(0.085, now + 1.15);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 1.5);
      siren.connect(sg);
      sg.connect(ctx.destination);
      siren.start(now);
      siren.stop(now + 1.54);

      // Metallic cuff clink
      [0.12, 0.24].forEach((off) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(3400, now + off);
        g.gain.setValueAtTime(0.055, now + off);
        g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.05);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + off);
        osc.stop(now + off + 0.055);
      });
      return;
    }

    // Airliner Jet (turbine spool + fast supersonic flyby)
    if (cueId === 'airliner_jet') {
      const noiseBuf = this.getNoiseBuffer(ctx);
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.4;
      bp.frequency.setValueAtTime(420, now);
      bp.frequency.exponentialRampToValueAtTime(2400, now + 0.55);
      bp.frequency.exponentialRampToValueAtTime(320, now + 1.7);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.2, now + 0.5);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.75);
      src.connect(bp);
      bp.connect(g);
      g.connect(ctx.destination);
      src.start(now);
      src.stop(now + 1.8);

      const turbine = ctx.createOscillator();
      const tg = ctx.createGain();
      turbine.type = 'sine';
      turbine.frequency.setValueAtTime(640, now);
      turbine.frequency.exponentialRampToValueAtTime(1480, now + 0.52);
      turbine.frequency.exponentialRampToValueAtTime(520, now + 1.5);
      tg.gain.setValueAtTime(0.001, now);
      tg.gain.linearRampToValueAtTime(0.06, now + 0.45);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 1.55);
      turbine.connect(tg);
      tg.connect(ctx.destination);
      turbine.start(now);
      turbine.stop(now + 1.6);
      return;
    }

    // Winter Birds Branch (cheerful winter bird chirps + gentle snow breeze)
    if (cueId === 'winter_birds_branch') {
      [0.04, 0.28, 0.54, 0.88, 1.16].forEach((off, idx) => {
        const t = now + off;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        const base = idx % 2 === 0 ? 2250 : 2650;
        osc.frequency.setValueAtTime(base, t);
        osc.frequency.exponentialRampToValueAtTime(base * 1.42, t + 0.06);
        osc.frequency.exponentialRampToValueAtTime(base * 0.95, t + 0.14);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.085, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.16);
      });
      return;
    }

    // Ocean / Shark / Coral / Swordfish / Angler cues (big water splash + deep bubble bloop)
    if (
      cueId === 'great_shark' ||
      cueId === 'swordfish' ||
      cueId === 'abyssal_angler' ||
      cueId === 'ocean_wave_stick' ||
      cueId === 'coral_reef'
    ) {
      const noiseBuf = this.getNoiseBuffer(ctx);
      const splash = ctx.createBufferSource();
      splash.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 0.9;
      bp.frequency.setValueAtTime(1900, now);
      bp.frequency.exponentialRampToValueAtTime(420, now + 1.25);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.001, now);
      sg.gain.linearRampToValueAtTime(0.22, now + 0.06);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 1.35);
      splash.connect(bp);
      bp.connect(sg);
      sg.connect(ctx.destination);
      splash.start(now);
      splash.stop(now + 1.4);

      if (cueId === 'great_shark') {
        // Heavy Jaws-like sub thud + crunch
        const sub = ctx.createOscillator();
        const subG = ctx.createGain();
        sub.type = 'triangle';
        sub.frequency.setValueAtTime(110, now);
        sub.frequency.exponentialRampToValueAtTime(42, now + 0.45);
        subG.gain.setValueAtTime(0.2, now);
        subG.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
        sub.connect(subG);
        subG.connect(ctx.destination);
        sub.start(now);
        sub.stop(now + 0.5);
      }

      // Rising water bubbles
      [0.14, 0.29, 0.46, 0.64, 0.85].forEach((off, i) => {
        const b = ctx.createOscillator();
        const bg = ctx.createGain();
        b.type = 'sine';
        const f = 420 + i * 110;
        b.frequency.setValueAtTime(f, now + off);
        b.frequency.exponentialRampToValueAtTime(f * 1.9, now + off + 0.08);
        bg.gain.setValueAtTime(0.075, now + off);
        bg.gain.exponentialRampToValueAtTime(0.001, now + off + 0.09);
        b.connect(bg);
        bg.connect(ctx.destination);
        b.start(now + off);
        b.stop(now + off + 0.1);
      });
      return;
    }

    // Frost & Fire Lance (crystal ice crack + roaring fire breath)
    if (cueId === 'frost_fire_lance') {
      [1975.53, 2637.02, 3520].forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + i * 0.045);
        g.gain.setValueAtTime(0.07, now + i * 0.045);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + i * 0.045);
        osc.stop(now + 0.6);
      });
      this.playFireJet(ctx, now + 0.08, 1.55, 0.18, 280, 1200);
      return;
    }

    // Icy Blizzard cues (crystalline ice shatter + frosty wind sparkles)
    if (
      cueId === 'starry_ice_branch' ||
      cueId === 'snowflake_scepter' ||
      cueId === 'ice_queen_wave' ||
      cueId === 'snow_blossom' ||
      cueId === 'azure_runeblade'
    ) {
      const noiseBuf = this.getNoiseBuffer(ctx);
      const wind = ctx.createBufferSource();
      wind.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 2.4;
      bp.frequency.setValueAtTime(2800, now);
      bp.frequency.exponentialRampToValueAtTime(950, now + 1.3);
      const wg = ctx.createGain();
      wg.gain.setValueAtTime(0.001, now);
      wg.gain.linearRampToValueAtTime(0.09, now + 0.1);
      wg.gain.exponentialRampToValueAtTime(0.001, now + 1.35);
      wind.connect(bp);
      bp.connect(wg);
      wg.connect(ctx.destination);
      wind.start(now);
      wind.stop(now + 1.4);

      [1318.5, 1760, 2093, 2637, 3136].forEach((f, idx) => {
        const t = now + idx * 0.075;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.065, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.5);
      });
      return;
    }

    // Hellfire Blaze cues (crimson flame surge + heavy demonic roar)
    if (
      cueId === 'crimson_spear' ||
      cueId === 'hellfire_branch' ||
      cueId === 'blood_demon_blade'
    ) {
      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'sawtooth';
      sub.frequency.setValueAtTime(130, now);
      sub.frequency.exponentialRampToValueAtTime(48, now + 0.65);
      sg.gain.setValueAtTime(0.11, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
      sub.connect(sg);
      sg.connect(ctx.destination);
      sub.start(now);
      sub.stop(now + 0.7);

      this.playFireJet(ctx, now + 0.05, 1.55, 0.2, 240, 1050);
      return;
    }

    // Dark Blade / Scythe / Spear / Trident cues (heavy blade cleave + dark impact)
    if (
      cueId === 'iron_spear' ||
      cueId === 'obsidian_engraved' ||
      cueId === 'violet_trident' ||
      cueId === 'demonic_halberd' ||
      cueId === 'shadow_scythe'
    ) {
      const noiseBuf = this.getNoiseBuffer(ctx);
      [0.02, 0.34].forEach((off, idx) => {
        const t = now + off;
        const src = ctx.createBufferSource();
        src.buffer = noiseBuf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 1.9;
        bp.frequency.setValueAtTime(2900 - idx * 450, t);
        bp.frequency.exponentialRampToValueAtTime(340, t + 0.26);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.2, t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        src.connect(bp);
        bp.connect(g);
        g.connect(ctx.destination);
        src.start(t);
        src.stop(t + 0.3);
      });

      const steel = ctx.createOscillator();
      const stG = ctx.createGain();
      steel.type = 'triangle';
      steel.frequency.setValueAtTime(2150, now);
      steel.frequency.exponentialRampToValueAtTime(1920, now + 0.75);
      stG.gain.setValueAtTime(0.06, now);
      stG.gain.exponentialRampToValueAtTime(0.001, now + 0.76);
      steel.connect(stG);
      stG.connect(ctx.destination);
      steel.start(now);
      steel.stop(now + 0.8);
      return;
    }

    // Royal Gold & Dragon Imperial cues (majestic golden gong + shimmering chimes)
    if (
      cueId === 'golden_rose_scepter' ||
      cueId === 'ebony_gold_coil' ||
      cueId === 'royal_jade_mace' ||
      cueId === 'silver_rose_wand' ||
      cueId === 'imperial_gold_dragon'
    ) {
      [196, 293.66, 392, 587.33].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(f, now);
        g.gain.setValueAtTime(0.11 / (idx + 1), now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 1.45);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 1.5);
      });

      [1046.5, 1318.5, 1567.98].forEach((f, idx) => {
        const t = now + 0.1 + idx * 0.11;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.055, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.58);
      });
      return;
    }

    // Cosmic Aurora & Star Moon Wand (celestial aurora pad shimmer)
    if (cueId === 'aurora_borealis' || cueId === 'star_moon_wand') {
      [523.25, 659.25, 783.99, 987.77, 1318.5].forEach((f, idx) => {
        const t = now + idx * 0.1;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.06, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.82);
      });
      return;
    }

    // Playful Pastel / Pink / Donut cues (sweet candy pop + rainbow arpeggio)
    if (
      cueId === 'pink_serpent' ||
      cueId === 'pastel_sticker_cue' ||
      cueId === 'donut_rainbow'
    ) {
      [587.33, 739.99, 880, 1174.66, 1479.98].forEach((f, idx) => {
        const t = now + idx * 0.08;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 1.06, t + 0.08);
        g.gain.setValueAtTime(0.075, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.38);
      });
      return;
    }

    // Skull Graffiti / Bone Spine / Floating Shards / Mecha Centipede (heavy rumble + brittle rattle)
    if (
      cueId === 'floating_shards' ||
      cueId === 'mecha_centipede' ||
      cueId === 'skull_case_cue' ||
      cueId === 'bone_spine'
    ) {
      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(145, now);
      sub.frequency.exponentialRampToValueAtTime(48, now + 0.45);
      sg.gain.setValueAtTime(0.16, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      sub.connect(sg);
      sg.connect(ctx.destination);
      sub.start(now);
      sub.stop(now + 0.5);

      [0.06, 0.16, 0.27, 0.4, 0.54].forEach((off, i) => {
        const t = now + off;
        const clack = ctx.createOscillator();
        const cg = ctx.createGain();
        clack.type = 'triangle';
        clack.frequency.setValueAtTime(1200 + i * 240, t);
        clack.frequency.exponentialRampToValueAtTime(520, t + 0.055);
        cg.gain.setValueAtTime(0.09, t);
        cg.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
        clack.connect(cg);
        cg.connect(ctx.destination);
        clack.start(t);
        clack.stop(t + 0.065);
      });
    }
  }
}

export const poolSound = new PoolSoundEngine();
