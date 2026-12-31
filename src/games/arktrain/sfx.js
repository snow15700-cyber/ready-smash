// Web Audio API + ZzFX 기반 합성 효과음 (외부 파일 없이 즉각적인 아케이드 FPS 타격·총성·패링·기차·환경음·필살기 사운드)

// ZzFX v1.4.0 프리셋 (KilledByAPixel/ZzFX 21-파라미터 시그니처)
// [volume, randomness, frequency, attack, sustain, release, shape, shapeCurve,
//  slide, deltaSlide, pitchJump, pitchJumpTime, repeatTime, noise, modulation,
//  bitCrush, delay, sustainVolume, decay, tremolo, filter]
const ZZFX_PRESETS = {
  // === 무기별 고유 총성 ===
  arCrack: [0.95, 0.08, 290, 0.002, 0.015, 0.065, 4, 1.4, -14, -4, 0, 0, 0, 1.6, 0, 0.15, 0, 0.65, 0.02, 0, -1800],
  arBolt: [0.45, 0.06, 1380, 0.001, 0.005, 0.022, 2, 1.2, -30, 0, 0, 0, 0, 0.3, 0, 0.1, 0, 0.5, 0.008, 0, 800],

  shotgunBlast: [1.35, 0.05, 130, 0.003, 0.045, 0.22, 4, 2.2, -6, -2, 0, 0, 0, 2.4, 0, 0.35, 0.04, 0.72, 0.05, 0, -900],
  shotgunSub: [1.15, 0.04, 92, 0.002, 0.04, 0.16, 3, 1.6, -8, 0, 0, 0, 0, 0.5, 0, 0.1, 0, 0.6, 0.04, 0, -350],
  shotgunPump: [0.42, 0.04, 620, 0.002, 0.01, 0.035, 5, 0.6, 18, 0, 240, 0.02, 0, 0.4, 0, 0.1, 0, 0.5, 0.01, 0, 600],

  revolverHammer: [0.5, 0.03, 2100, 0.001, 0.004, 0.018, 5, 0.5, -45, 0, 0, 0, 0, 0.2, 0, 0, 0, 0.5, 0.005, 0, 900],
  revolverCrack: [1.2, 0.04, 210, 0.002, 0.03, 0.17, 3, 1.8, -11, -2, 0, 0, 0, 1.8, 0, 0.2, 0.03, 0.68, 0.04, 0, -1400],
  revolverRing: [0.45, 0.02, 1680, 0.002, 0.02, 0.11, 1, 1.1, -6, 0, 0, 0, 0, 0.15, 0, 0, 0.02, 0.45, 0.02, 0, 700],

  sniperCrack: [1.35, 0.03, 185, 0.002, 0.06, 0.34, 4, 2.4, -7, -1.5, 0, 0, 0, 2.8, 0, 0.28, 0.08, 0.78, 0.07, 0, -1200],
  sniperSub: [1.25, 0.02, 78, 0.004, 0.08, 0.36, 2, 1.9, -4, 0, 0, 0, 0, 0.4, 0, 0.08, 0.06, 0.7, 0.06, 0, -280],
  sniperWhip: [0.75, 0.03, 1950, 0.001, 0.01, 0.08, 3, 1.4, -40, 0, 0, 0, 0, 1.1, 0, 0.12, 0, 0.5, 0.02, 0, 1100],
  sniperBoltA: [0.42, 0.02, 1320, 0.001, 0.008, 0.028, 5, 0.7, -18, 0, 0, 0, 0, 0.25, 0, 0, 0, 0.5, 0.01, 0, 800],
  sniperBoltB: [0.46, 0.02, 1680, 0.001, 0.008, 0.032, 5, 0.6, 14, 0, 220, 0.015, 0, 0.2, 0, 0, 0, 0.5, 0.01, 0, 900],

  rifleCrack: [1.0, 0.05, 340, 0.002, 0.02, 0.11, 4, 1.6, -12, -2, 0, 0, 0, 1.5, 0, 0.18, 0.02, 0.65, 0.03, 0, -1600],

  // === 히트마커 & 약점 크리티컬 ===
  hitTick: [0.85, 0.04, 1550, 0.001, 0.006, 0.032, 5, 0.5, -28, 0, 0, 0, 0, 0.45, 0, 0.08, 0, 0.6, 0.008, 0, 750],
  hitThud: [0.7, 0.05, 190, 0.001, 0.012, 0.055, 1, 1.3, -12, 0, 0, 0, 0, 0.25, 0, 0, 0, 0.55, 0.015, 0, -600],
  critChime: [1.05, 0.01, 1760, 0.002, 0.04, 0.19, 1, 0.8, 0, 0, 880, 0.035, 0, 0.08, 0, 0, 0.04, 0.72, 0.03, 0, 600],
  critSparkle: [0.75, 0.01, 2637, 0.002, 0.02, 0.15, 0, 1.0, 2, 0, 0, 0, 0, 0, 0, 0, 0.03, 0.6, 0.02, 0, 900],

  // === 저스트 리로드 & 타이밍 QTE 차임 ===
  reloadLock: [0.7, 0.02, 980, 0.001, 0.008, 0.03, 5, 0.6, -15, 0, 0, 0, 0, 0.3, 0, 0, 0, 0.55, 0.01, 0, 500],
  reloadChimeA: [0.85, 0.01, 1046.5, 0.003, 0.05, 0.18, 1, 0.9, 0, 0, 272, 0.045, 0, 0, 0, 0, 0.04, 0.75, 0.03, 0, 0],
  reloadChimeB: [0.9, 0.01, 1568, 0.003, 0.06, 0.24, 0, 0.85, 0, 0, 525, 0.05, 0, 0, 0, 0, 0.05, 0.78, 0.04, 0, 0],

  perfectPunch: [0.95, 0.02, 240, 0.002, 0.025, 0.1, 3, 1.4, -10, 0, 0, 0, 0, 0.5, 0, 0.1, 0, 0.65, 0.02, 0, -900],
  perfectChimeA: [0.95, 0.01, 1046.5, 0.002, 0.06, 0.24, 1, 0.85, 0, 0, 272, 0.04, 0, 0, 0, 0, 0.05, 0.8, 0.03, 0, 0],
  perfectChimeB: [1.0, 0.01, 1568, 0.002, 0.07, 0.3, 0, 0.8, 0, 0, 525, 0.045, 0, 0.05, 0, 0, 0.06, 0.82, 0.04, 0, 0],
  perfectSpark: [0.65, 0.01, 2637, 0.003, 0.04, 0.28, 0, 0.9, 0, 0, 0, 0, 0, 0, 0, 0, 0.05, 0.65, 0.03, 0.12, 0],

  goodChime: [0.8, 0.02, 784, 0.003, 0.04, 0.16, 1, 0.9, 0, 0, 262.5, 0.06, 0, 0.05, 0, 0, 0.03, 0.72, 0.02, 0, 0],
  goodWhoosh: [0.45, 0.03, 1200, 0.005, 0.03, 0.09, 4, 1.0, 12, 0, 0, 0, 0, 0.8, 0, 0, 0, 0.5, 0.02, 0, 700],

  missBuzz: [0.95, 0.02, 135, 0.003, 0.05, 0.18, 2, 1.6, -5, -1, -35, 0.06, 0, 0.35, 0, 0.25, 0, 0.65, 0.04, 0, -500],
  missThud: [0.7, 0.02, 92, 0.002, 0.04, 0.15, 3, 1.4, -4, 0, 0, 0, 0, 0.2, 0, 0.15, 0, 0.6, 0.03, 0, -350],

  // === 필살기 (신화급 시그니처 버스트) ===
  thunderDraw: [0.65, 0.02, 2200, 0.002, 0.01, 0.05, 1, 0.9, -22, 0, 0, 0, 0, 0.2, 0, 0, 0, 0.55, 0.01, 0, 900],
  thunderSlash: [1.35, 0.02, 2400, 0.002, 0.06, 0.28, 3, 1.8, -18, -3, -900, 0.05, 0, 1.4, 8, 0.18, 0.06, 0.8, 0.05, 0, 600],
  thunderBoom: [1.4, 0.02, 95, 0.005, 0.16, 0.55, 4, 2.5, -2.5, -0.5, 0, 0, 0, 2.6, 0, 0.35, 0.09, 0.82, 0.1, 0, -420],
  thunderArc: [0.65, 0.08, 3600, 0.001, 0.015, 0.065, 4, 1.5, -20, 0, 0, 0, 0, 2.0, 15, 0.28, 0.02, 0.55, 0.015, 0, 1400],

  highNoonBell: [0.95, 0.01, 293.66, 0.004, 0.22, 0.95, 0, 0.9, -0.1, 0, 0, 0, 0, 0.04, 1.5, 0, 0.08, 0.72, 0.15, 0.08, 0],

  solarCore: [1.45, 0.02, 110, 0.004, 0.14, 0.55, 3, 2.2, -3.5, -0.8, 0, 0, 0, 1.4, 0, 0.25, 0.08, 0.85, 0.1, 0, -380],
  solarRoar: [1.3, 0.03, 220, 0.005, 0.18, 0.5, 4, 2.4, -4, 0, 0, 0, 0, 2.8, 0, 0.4, 0.07, 0.78, 0.12, 0, -900],
  solarFlare: [0.8, 0.04, 1450, 0.02, 0.18, 0.45, 4, 1.2, 8, 0, 0, 0, 0.05, 1.8, 12, 0.15, 0.04, 0.65, 0.08, 0.25, 1200],

  blizzardChimeA: [0.8, 0.01, 1975.5, 0.003, 0.05, 0.26, 0, 0.85, 0, 0, 661.5, 0.045, 0, 0.05, 0, 0, 0.05, 0.75, 0.03, 0, 800],
  blizzardChimeB: [0.75, 0.01, 3136, 0.003, 0.05, 0.3, 1, 0.8, 0, 0, 0, 0, 0, 0.08, 0, 0, 0.06, 0.7, 0.04, 0.1, 900],
  blizzardGale: [1.25, 0.03, 520, 0.01, 0.16, 0.46, 4, 1.8, -8, -1, 0, 0, 0, 2.4, 4, 0.22, 0.07, 0.76, 0.09, 0.18, -1400],

  // === 기동 · 협동 시너지 · 안식처 · 보스 · 피격 ===
  jumpHop: [0.75, 0.04, 165, 0.002, 0.02, 0.09, 0, 1.1, 14, 2, 0, 0, 0, 0.18, 0, 0, 0, 0.65, 0.02, 0, 0],
  slideWhoosh: [0.9, 0.04, 780, 0.006, 0.08, 0.19, 4, 1.4, -10, -1, 0, 0, 0, 2.1, 0, 0.12, 0, 0.65, 0.04, 0, 650],
  slideScrape: [0.5, 0.03, 210, 0.005, 0.05, 0.14, 1, 1.2, -6, 0, 0, 0, 0, 0.3, 0, 0, 0, 0.5, 0.03, 0, -500],

  flareWhistle: [0.75, 0.02, 460, 0.01, 0.09, 0.16, 0, 0.95, 18, 3, 0, 0, 0, 0.35, 0, 0, 0.03, 0.72, 0.03, 0, 400],
  flareChordA: [0.85, 0.02, 349.23, 0.005, 0.1, 0.32, 1, 0.9, 0, 0, 174, 0.05, 0, 0.1, 0, 0, 0.05, 0.78, 0.04, 0, 0],
  flareChordB: [0.75, 0.01, 698.46, 0.005, 0.1, 0.34, 0, 0.85, 0, 0, 0, 0, 0, 0, 0, 0, 0.06, 0.7, 0.05, 0.08, 0],

  scanSweep: [0.8, 0.01, 880, 0.005, 0.06, 0.14, 0, 0.9, 16, 2, 0, 0, 0, 0.08, 4, 0, 0.04, 0.72, 0.02, 0, 500],
  scanPing: [0.85, 0.01, 1960, 0.002, 0.06, 0.28, 0, 0.85, -1, 0, 0, 0, 0.12, 0.05, 0, 0, 0.09, 0.7, 0.04, 0.18, 600],

  rescueA: [0.9, 0.01, 523.25, 0.004, 0.06, 0.14, 1, 0.9, 0, 0, 136, 0.09, 0, 0, 0, 0, 0.03, 0.78, 0.02, 0, 0],
  rescueB: [1.0, 0.01, 783.99, 0.004, 0.1, 0.34, 1, 0.85, 0, 0, 262.5, 0.085, 0, 0, 0, 0, 0.06, 0.82, 0.04, 0, 0],

  sanctuaryA: [0.78, 0.01, 523.25, 0.015, 0.12, 0.38, 0, 0.9, 0, 0, 136, 0.11, 0, 0, 0, 0, 0.07, 0.74, 0.05, 0.06, 0],
  sanctuaryB: [0.62, 0.01, 783.99, 0.015, 0.12, 0.42, 0, 0.85, 0, 0, 390.7, 0.12, 0, 0, 0, 0, 0.08, 0.68, 0.06, 0.08, 0],

  bossSlamMain: [1.45, 0.03, 98, 0.003, 0.11, 0.38, 3, 2.2, -4, -0.8, 0, 0, 0, 1.8, 0, 0.35, 0.06, 0.82, 0.08, 0, -450],
  bossSlamSub: [1.2, 0.03, 62, 0.005, 0.12, 0.4, 2, 1.8, -2.5, 0, 0, 0, 0, 0.6, 0, 0.15, 0.05, 0.75, 0.07, 0, -260],

  hurtHit: [1.05, 0.05, 195, 0.002, 0.035, 0.14, 2, 1.7, -9, -2, -45, 0.04, 0, 0.7, 0, 0.25, 0, 0.7, 0.03, 0, -700],
};

class ArkSfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.chugTimer = 0;

    // ZzFX 지연 로드 상태 (Node/헤드리스 환경에서는 AudioContext 없이도 예외 없이 안전 동작)
    this._zzfxMod = null;
    this._zzfxLoading = null;

    // 마스터 버스 (천뢰일섬 로우패스 정적 연출 및 음소거 제어)
    this.masterFilter = null;
    this.masterGain = null;
    this._sharedNoise = null;

    // 실내/실외 환경음 노드 & 타이머
    this._ambSrc = null;
    this._hearthFilter = null;
    this._hearthGain = null;
    this._windFilter = null;
    this._windGain = null;
    this._gustFilter = null;
    this._gustGain = null;
    this._ambPhase = 0;
    this._crackleTimer = 0.25;
  }

  _hasAudioContext() {
    return (
      typeof window !== 'undefined' &&
      Boolean(window.AudioContext || window.webkitAudioContext)
    );
  }

  _ensureZzfx() {
    if (this._zzfxMod || this._zzfxLoading || !this._hasAudioContext()) return;
    this._zzfxLoading = import('zzfx')
      .then((mod) => {
        this._zzfxMod = mod;
        if (mod && mod.ZZFX) {
          const prev = mod.ZZFX.audioContext;
          if (this.ctx) {
            if (prev && prev !== this.ctx && typeof prev.close === 'function') {
              prev.close().catch(() => {});
            }
            mod.ZZFX.audioContext = this.ctx;
            mod.ZZFX.sampleRate = this.ctx.sampleRate || 44100;
          } else if (prev) {
            this.ctx = prev;
            this._setupMaster();
          }
          mod.ZZFX.volume = this.muted ? 0 : 0.34;
        }
        return mod;
      })
      .catch(() => null);
  }

  unlock() {
    if (!this.ctx && this._hasAudioContext()) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
        this._setupMaster();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this._ensureZzfx();
    if (this._zzfxMod && this._zzfxMod.ZZFX) {
      if (this.ctx) {
        this._zzfxMod.ZZFX.audioContext = this.ctx;
        this._zzfxMod.ZZFX.sampleRate = this.ctx.sampleRate || 44100;
      }
      this._zzfxMod.ZZFX.volume = this.muted ? 0 : 0.34;
    }
  }

  _setupMaster() {
    if (!this.ctx || this.masterGain) return;
    this.masterFilter = this.ctx.createBiquadFilter();
    this.masterFilter.type = 'lowpass';
    this.masterFilter.frequency.setValueAtTime(22000, this.ctx.currentTime);
    this.masterFilter.Q.setValueAtTime(0.7, this.ctx.currentTime);

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(this.muted ? 0 : 1, this.ctx.currentTime);

    this.masterFilter.connect(this.masterGain).connect(this.ctx.destination);
    this._sharedNoise = this._noiseBuf(2.0);
  }

  _dest(bypassFilter = false) {
    if (!this.masterGain) this._setupMaster();
    if (bypassFilter) return this.masterGain || this.ctx.destination;
    return this.masterFilter || this.ctx.destination;
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, this.ctx.currentTime, 0.03);
    }
    if (this._zzfxMod && this._zzfxMod.ZZFX) {
      this._zzfxMod.ZZFX.volume = this.muted ? 0 : 0.34;
    }
  }

  _playZzfxSamples(mod, params, opts = {}) {
    if (this.muted || !this.ctx || !mod || !mod.ZZFX) return;
    const { delay = 0, gain = 0.34, bypassFilter = false, pan = 0 } = opts;
    try {
      const ZZFX = mod.ZZFX;
      ZZFX.sampleRate = this.ctx.sampleRate || 44100;
      const samples = ZZFX.buildSamples(...params);
      if (!samples || !samples.length) return;

      const t = this.ctx.currentTime + delay;
      const buffer = this.ctx.createBuffer(1, samples.length, ZZFX.sampleRate);
      buffer.getChannelData(0).set(samples);

      const src = this.ctx.createBufferSource();
      src.buffer = buffer;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(Math.max(0.0001, gain), t);

      const dest = this._dest(bypassFilter);
      if (pan && typeof this.ctx.createStereoPanner === 'function') {
        const panner = this.ctx.createStereoPanner();
        panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), t);
        src.connect(panner).connect(g).connect(dest);
      } else {
        src.connect(g).connect(dest);
      }
      src.start(t);
    } catch {
      // 헤드리스/제한 환경에서 안전 무시
    }
  }

  _zzfx(params, opts = {}) {
    if (this.muted || !this.ctx) return;
    if (this._zzfxMod) {
      this._playZzfxSamples(this._zzfxMod, params, opts);
      return;
    }
    this._ensureZzfx();
    if (this._zzfxLoading) {
      this._zzfxLoading.then((mod) => {
        if (mod && !this.muted && this.ctx) {
          this._playZzfxSamples(mod, params, opts);
        }
      });
    }
  }

  _noiseBuf(dur) {
    const sr = this.ctx.sampleRate;
    const len = Math.max(1, Math.floor(sr * dur));
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  _tone(freqStart, freqEnd, dur, type = 'triangle', vol = 0.14, delay = 0, bypassFilter = false) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + dur);
    g.gain.setValueAtTime(Math.max(0.0001, vol), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(this._dest(bypassFilter));
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _noise(
    dur,
    freq,
    q,
    vol = 0.15,
    delay = 0,
    filterType = 'bandpass',
    freqEnd = null,
    bypassFilter = false
  ) {
    if (this.muted || !this.ctx) return;
    if (!this._sharedNoise) this._sharedNoise = this._noiseBuf(2.0);
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this._sharedNoise;
    const maxOffset = Math.max(0, this._sharedNoise.duration - dur - 0.03);
    const offset = maxOffset > 0 ? Math.random() * maxOffset : 0;
    if (dur + 0.02 >= this._sharedNoise.duration) src.loop = true;

    const flt = this.ctx.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.setValueAtTime(Math.max(20, freq), t);
    if (freqEnd !== null) {
      flt.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + dur);
    }
    flt.Q.setValueAtTime(q, t);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(Math.max(0.0001, vol), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    src.connect(flt).connect(g).connect(this._dest(bypassFilter));
    src.start(t, offset, dur + 0.02);
  }

  // ===== 기존 전투·기차 효과음 (ZzFX 아케이드 업그레이드 + 호환성 유지) =====

  swing(heavy = false) {
    this._noise(heavy ? 0.22 : 0.12, heavy ? 320 : 680, 1.4, heavy ? 0.18 : 0.12);
    this._tone(heavy ? 180 : 340, heavy ? 70 : 120, heavy ? 0.2 : 0.11, 'sine', 0.1);
  }

  hit(crit = false) {
    // 선명한 아케이드 히트마커 틱 + 약점 크리티컬 시 금속성 하이 차임
    this._zzfx(ZZFX_PRESETS.hitTick, { gain: crit ? 0.34 : 0.28 });
    this._zzfx(ZZFX_PRESETS.hitThud, { gain: crit ? 0.3 : 0.24 });
    if (crit) {
      this._zzfx(ZZFX_PRESETS.critChime, { gain: 0.34, delay: 0.006 });
      this._zzfx(ZZFX_PRESETS.critSparkle, { gain: 0.24, delay: 0.022 });
    }
  }

  shotgun() {
    // 묵직한 산탄 흉부 타격음 + 서브 베이스 붐 + 펌프 철컥
    this._zzfx(ZZFX_PRESETS.shotgunBlast, { gain: 0.38 });
    this._zzfx(ZZFX_PRESETS.shotgunSub, { gain: 0.36 });
    this._zzfx(ZZFX_PRESETS.shotgunPump, { gain: 0.22, delay: 0.16 });
  }

  rifle() {
    this._zzfx(ZZFX_PRESETS.rifleCrack, { gain: 0.3 });
    this._tone(380, 82, 0.09, 'sawtooth', 0.09);
  }

  turret() {
    this._tone(540, 180, 0.06, 'square', 0.05);
  }

  parryStance() {
    this._tone(420, 620, 0.08, 'sine', 0.07);
  }

  parrySuccess() {
    // 쨍! 하는 금속 패링 공명음
    this._zzfx(ZZFX_PRESETS.critChime, { gain: 0.34 });
    this._tone(1180, 880, 0.34, 'triangle', 0.22);
    this._tone(1760, 1320, 0.28, 'sine', 0.16);
    this._noise(0.12, 2400, 2.0, 0.14);
  }

  bossWarn(parryable = false) {
    if (parryable) {
      this._tone(740, 1120, 0.24, 'sine', 0.16);
      this._tone(1120, 1480, 0.22, 'triangle', 0.14, 0.12);
    } else {
      this._tone(190, 95, 0.35, 'sawtooth', 0.15);
    }
  }

  bossSlam() {
    // 지축을 울리는 보스 지면 강타 + 서브 충격파
    this._zzfx(ZZFX_PRESETS.bossSlamMain, { gain: 0.42 });
    this._zzfx(ZZFX_PRESETS.bossSlamSub, { gain: 0.4, delay: 0.01 });
  }

  dodge() {
    this._noise(0.14, 520, 1.0, 0.11);
    this._tone(240, 130, 0.12, 'sine', 0.07);
  }

  hurt() {
    // 타격감 강한 피격 그라인드 + 저음 충격
    this._zzfx(ZZFX_PRESETS.hurtHit, { gain: 0.34 });
  }

  repair() {
    this._tone(520, 780, 0.12, 'triangle', 0.12);
    this._tone(780, 1040, 0.12, 'triangle', 0.1, 0.08);
  }

  heal() {
    this._tone(440, 660, 0.16, 'sine', 0.12);
    this._tone(660, 880, 0.22, 'sine', 0.12, 0.11);
  }

  trainHorn() {
    // 묵직한 증기/디젤 기적 소리
    this._tone(215, 205, 0.95, 'sawtooth', 0.12);
    this._tone(270, 260, 0.95, 'triangle', 0.11);
  }

  tickTrain(dt, speedRatio) {
    if (this.muted || !this.ctx || speedRatio < 0.15) return;
    this.chugTimer -= dt * speedRatio;
    if (this.chugTimer <= 0) {
      this.chugTimer = 0.42;
      this._noise(0.06, 220, 1.4, 0.032 * speedRatio);
    }
  }

  // ===== 2단계: 실내(아늑한 난로) ↔ 실외(설원 눈보라) 환경음 =====

  _initAmbience() {
    if (this._ambSrc || !this.ctx) return;
    if (!this._sharedNoise) this._sharedNoise = this._noiseBuf(2.0);
    const t = this.ctx.currentTime;
    const dest = this._dest();

    const src = this.ctx.createBufferSource();
    src.buffer = this._sharedNoise;
    src.loop = true;

    // 1) 실내 난로 저음 훈기 (따뜻한 로우패스 험)
    const hearthFlt = this.ctx.createBiquadFilter();
    hearthFlt.type = 'lowpass';
    hearthFlt.frequency.setValueAtTime(135, t);
    hearthFlt.Q.setValueAtTime(0.8, t);
    const hearthGain = this.ctx.createGain();
    hearthGain.gain.setValueAtTime(0, t);
    src.connect(hearthFlt).connect(hearthGain).connect(dest);

    // 2) 실외 설원 바람 (밴드패스 스웰)
    const windFlt = this.ctx.createBiquadFilter();
    windFlt.type = 'bandpass';
    windFlt.frequency.setValueAtTime(320, t);
    windFlt.Q.setValueAtTime(2.5, t);
    const windGain = this.ctx.createGain();
    windGain.gain.setValueAtTime(0, t);
    src.connect(windFlt).connect(windGain).connect(dest);

    // 3) 밤 눈보라 날카로운 휘파람 돌풍
    const gustFlt = this.ctx.createBiquadFilter();
    gustFlt.type = 'bandpass';
    gustFlt.frequency.setValueAtTime(880, t);
    gustFlt.Q.setValueAtTime(6.0, t);
    const gustGain = this.ctx.createGain();
    gustGain.gain.setValueAtTime(0, t);
    src.connect(gustFlt).connect(gustGain).connect(dest);

    src.start(t);

    this._ambSrc = src;
    this._hearthFilter = hearthFlt;
    this._hearthGain = hearthGain;
    this._windFilter = windFlt;
    this._windGain = windGain;
    this._gustFilter = gustFlt;
    this._gustGain = gustGain;
  }

  tickAmbience(dt, insideCabin, isDay) {
    if (!this.ctx) return;
    const step = Math.min(Math.max(dt || 0, 0), 0.1);
    const t = this.ctx.currentTime;

    if (this.muted) {
      if (this._hearthGain) {
        this._hearthGain.gain.setTargetAtTime(0, t, 0.08);
        this._windGain.gain.setTargetAtTime(0, t, 0.08);
        this._gustGain.gain.setTargetAtTime(0, t, 0.08);
      }
      return;
    }

    if (!this._ambSrc) this._initAmbience();
    this._ambPhase += step;

    if (insideCabin) {
      // 아늑한 실내: 따뜻한 난로 저음 + 불규칙한 장작 타닥타닥
      const flicker = 0.042 + 0.009 * Math.sin(this._ambPhase * 2.7);
      this._hearthFilter.frequency.setTargetAtTime(
        125 + 22 * Math.sin(this._ambPhase * 1.9),
        t,
        0.2
      );
      this._hearthGain.gain.setTargetAtTime(flicker, t, 0.22);

      // 문 밖 눈보라는 아주 희미하게만 막혀 들림
      this._windFilter.frequency.setTargetAtTime(185, t, 0.25);
      this._windFilter.Q.setTargetAtTime(1.0, t, 0.25);
      this._windGain.gain.setTargetAtTime(isDay ? 0.002 : 0.006, t, 0.25);
      this._gustGain.gain.setTargetAtTime(0, t, 0.18);

      this._crackleTimer -= step;
      if (this._crackleTimer <= 0) {
        this._crackleTimer = 0.16 + Math.random() * 0.56;
        // 타닥! 하는 가벼운 장작 불티
        const popFreq = 1800 + Math.random() * 2400;
        this._noise(0.014 + Math.random() * 0.016, popFreq, 2.2, 0.02 + Math.random() * 0.022);
        // 가끔 묵직하고 포근한 숯불 튕김
        if (Math.random() < 0.35) {
          this._tone(135 + Math.random() * 85, 52, 0.032, 'triangle', 0.022);
        }
        // 연속 타다닥 잔불
        if (Math.random() < 0.28) {
          this._noise(
            0.012,
            2300 + Math.random() * 1900,
            2.4,
            0.016,
            0.045 + Math.random() * 0.045
          );
        }
      }
    } else if (!isDay) {
      // 실외 밤: 차갑고 스산한 설원 눈보라 돌풍
      this._hearthGain.gain.setTargetAtTime(0, t, 0.22);
      const gust = 0.5 + 0.5 * Math.sin(this._ambPhase * 0.65) * Math.cos(this._ambPhase * 0.27);
      const howl = Math.pow(Math.max(0, Math.sin(this._ambPhase * 0.42 + 1.1)), 2);

      this._windFilter.frequency.setTargetAtTime(260 + gust * 360 + howl * 210, t, 0.3);
      this._windFilter.Q.setTargetAtTime(3.0 + howl * 2.6, t, 0.3);
      this._windGain.gain.setTargetAtTime(0.03 + gust * 0.042 + howl * 0.028, t, 0.28);

      this._gustFilter.frequency.setTargetAtTime(760 + howl * 520, t, 0.25);
      this._gustGain.gain.setTargetAtTime(howl * 0.016, t, 0.25);
    } else {
      // 실외 낮: 고요하고 서늘한 겨울 산들바람
      this._hearthGain.gain.setTargetAtTime(0, t, 0.22);
      this._gustGain.gain.setTargetAtTime(0, t, 0.22);
      const breeze = 0.5 + 0.5 * Math.sin(this._ambPhase * 0.38);
      this._windFilter.frequency.setTargetAtTime(210 + breeze * 145, t, 0.35);
      this._windFilter.Q.setTargetAtTime(1.1, t, 0.35);
      this._windGain.gain.setTargetAtTime(0.012 + breeze * 0.014, t, 0.3);
    }
  }

  // ===== 2단계: 신화 스매시 오마주 무기 & 생활 상호작용 효과음 =====

  revolver() {
    // 해머 스냅 + 고화력 매그넘 파열음 + 금속성 울림
    this._zzfx(ZZFX_PRESETS.revolverHammer, { gain: 0.26 });
    this._zzfx(ZZFX_PRESETS.revolverCrack, { gain: 0.38, delay: 0.012 });
    this._zzfx(ZZFX_PRESETS.revolverRing, { gain: 0.24, delay: 0.016 });
  }

  reloadStart() {
    // 리볼버 실린더 열림 + 경쾌한 회전 클릭 4연타
    this._tone(680, 420, 0.035, 'triangle', 0.08, 0);
    const clicks = [0.045, 0.09, 0.135, 0.185];
    for (let i = 0; i < clicks.length; i++) {
      const d = clicks[i];
      this._tone(1520 + i * 130, 880, 0.016, 'square', 0.055, d);
      this._noise(0.012, 3200 + i * 240, 2.5, 0.045, d, 'highpass');
    }
  }

  justReloadSuccess() {
    // 저스트 리로드 성공: 철컥 잠금음 + 반짝이는 황금 아케이드 차임
    this._zzfx(ZZFX_PRESETS.reloadLock, { gain: 0.3 });
    this._zzfx(ZZFX_PRESETS.reloadChimeA, { gain: 0.32, delay: 0.02 });
    this._zzfx(ZZFX_PRESETS.reloadChimeB, { gain: 0.34, delay: 0.095 });
  }

  katanaSlash() {
    // 날카로운 발도 베기 + 강철 공명
    this._noise(0.14, 2800, 1.8, 0.18, 0, 'bandpass', 720);
    this._tone(1680, 620, 0.13, 'triangle', 0.12, 0.005);
    this._tone(2420, 1980, 0.18, 'sine', 0.07, 0.01);
  }

  ultThunder() {
    // 천뢰일섬: 극적인 로우패스 정적 딥 → 뇌전 발도 일섬 (ZzFX 버스트)
    if (this.muted || !this.ctx) return;
    if (!this.masterFilter) this._setupMaster();
    const t = this.ctx.currentTime;

    // 0.17초간 주변음 로우패스 정적 후 폭발적으로 개방
    this.masterFilter.frequency.cancelScheduledValues(t);
    this.masterFilter.frequency.setValueAtTime(
      Math.max(160, this.masterFilter.frequency.value),
      t
    );
    this.masterFilter.frequency.exponentialRampToValueAtTime(160, t + 0.04);
    this.masterFilter.frequency.setValueAtTime(160, t + 0.17);
    this.masterFilter.frequency.exponentialRampToValueAtTime(22000, t + 0.21);

    // 정적 속 발도 호흡 & 칼집 찰칵 (필터 우회)
    this._tone(95, 58, 0.14, 'sine', 0.11, 0, true);
    this._zzfx(ZZFX_PRESETS.thunderDraw, { gain: 0.28, delay: 0.04, bypassFilter: true });

    // 0.18초: 천뢰일섬 뇌전 참격 + 낙뢰 굉음
    this._zzfx(ZZFX_PRESETS.thunderSlash, { gain: 0.42, delay: 0.18, bypassFilter: true });
    this._zzfx(ZZFX_PRESETS.thunderBoom, { gain: 0.44, delay: 0.19, bypassFilter: true });

    // 고압 전격 파직임 잔향 (좌우 패닝)
    this._zzfx(ZZFX_PRESETS.thunderArc, { gain: 0.26, delay: 0.24, bypassFilter: true, pan: -0.45 });
    this._zzfx(ZZFX_PRESETS.thunderArc, { gain: 0.23, delay: 0.33, bypassFilter: true, pan: 0.45 });
    this._zzfx(ZZFX_PRESETS.thunderArc, { gain: 0.19, delay: 0.43, bypassFilter: true, pan: -0.2 });
  }

  ultHighNoon() {
    // 하이눈 매그넘: 황혼의 서부 종소리 + 6연발 스테레오 패닝 속사
    this._zzfx(ZZFX_PRESETS.highNoonBell, { gain: 0.36 });
    this._tone(587.3, 584, 0.85, 'sine', 0.1, 0);
    this._tone(880.0, 872, 0.65, 'triangle', 0.07, 0);

    for (let i = 0; i < 6; i++) {
      const d = 0.28 + i * 0.085;
      const isLast = i === 5;
      const pan = -0.6 + i * 0.24;
      const shot = ZZFX_PRESETS.revolverCrack.slice();
      shot[2] = 205 + i * 20; // 연사할수록 긴장감 상승
      if (isLast) {
        shot[0] = 1.45;
        shot[5] = 0.24;
      }
      this._zzfx(shot, { gain: isLast ? 0.42 : 0.33, delay: d, pan });
      this._zzfx(ZZFX_PRESETS.revolverRing, { gain: isLast ? 0.26 : 0.18, delay: d + 0.008, pan });
    }
  }

  ultSolarSlam() {
    // 반숙 후라이 / 태양핵: 묵직한 용융 폭발 + 지글거리는 태양 플레어
    this._zzfx(ZZFX_PRESETS.solarCore, { gain: 0.44 });
    this._zzfx(ZZFX_PRESETS.solarRoar, { gain: 0.4, delay: 0.015 });
    this._zzfx(ZZFX_PRESETS.solarFlare, { gain: 0.3, delay: 0.05 });
  }

  ultBlizzard() {
    // 이터널 블리자드: 수정 서리 차임 + 빙결 폭풍 + 얼음 파편 파쇄
    this._zzfx(ZZFX_PRESETS.blizzardChimeA, { gain: 0.32 });
    this._zzfx(ZZFX_PRESETS.blizzardChimeB, { gain: 0.3, delay: 0.085 });
    this._zzfx(ZZFX_PRESETS.blizzardGale, { gain: 0.4, delay: 0.13 });

    const shards = [0.15, 0.21, 0.28, 0.35];
    for (let i = 0; i < shards.length; i++) {
      const shardPreset = [
        0.65 - i * 0.06,
        0.05,
        2400 + i * 380,
        0.001,
        0.01,
        0.075,
        1,
        1.2,
        -25,
        0,
        0,
        0,
        0,
        0.9,
        0,
        0.15,
        0,
        0.55,
        0.015,
        0,
        1200,
      ];
      this._zzfx(shardPreset, {
        gain: 0.26,
        delay: shards[i],
        pan: i % 2 === 0 ? -0.4 : 0.4,
      });
    }
  }

  doorToggle() {
    // 따뜻한 나무 문 빗장 & 삐걱임 + 닫힘
    this._tone(520, 320, 0.03, 'triangle', 0.09, 0);
    this._tone(190, 265, 0.16, 'sawtooth', 0.035, 0.03);
    this._tone(135, 62, 0.09, 'sine', 0.11, 0.15);
    this._noise(0.06, 420, 1.4, 0.06, 0.15, 'lowpass');
  }

  petCat() {
    // 객차 고양이의 귀여운 야옹·골골송 + 꼬마 생존자 응원 차임
    this._tone(540, 820, 0.11, 'sine', 0.1, 0);
    this._tone(820, 660, 0.12, 'sine', 0.09, 0.105);
    this._tone(92, 86, 0.09, 'triangle', 0.06, 0.18);
    this._tone(96, 88, 0.09, 'triangle', 0.06, 0.29);
    this._tone(92, 84, 0.1, 'triangle', 0.05, 0.4);
    this._tone(784, 1046, 0.11, 'sine', 0.07, 0.16);
    this._tone(1046, 1318, 0.15, 'sine', 0.07, 0.26);
  }

  upgrade() {
    // 모루 쇠망치 쨍! + 강화 성공 공명
    this._noise(0.06, 3200, 2.2, 0.16, 0, 'bandpass');
    this._tone(1120, 1110, 0.38, 'triangle', 0.18, 0);
    this._tone(1680, 1665, 0.34, 'sine', 0.14, 0);
    this._tone(2520, 2490, 0.26, 'sine', 0.09, 0.005);
    this._tone(1480, 1480, 0.32, 'triangle', 0.13, 0.13);
    this._tone(2220, 2220, 0.35, 'sine', 0.1, 0.13);
  }

  placeFurniture() {
    // 아늑한 원목 가구 툭! 배치음
    this._tone(165, 68, 0.11, 'triangle', 0.16, 0);
    this._noise(0.07, 360, 1.3, 0.12, 0, 'lowpass');
    this._tone(230, 120, 0.06, 'sine', 0.08, 0.065);
  }

  // ===== 3단계: FPS 무기 · 기동 · 타이밍 QTE · 협동 시너지 효과음 =====

  arShot() {
    // 돌격소총: 짧고 단단한 펀치감 + 기계식 볼트 스냅
    this._zzfx(ZZFX_PRESETS.arCrack, { gain: 0.32 });
    this._zzfx(ZZFX_PRESETS.arBolt, { gain: 0.2 });
  }

  sniperShot() {
    // 저격소총: 대구경 초음속 파열음 + 묵직한 저음 반향 + 볼트액션 철컥
    this._zzfx(ZZFX_PRESETS.sniperCrack, { gain: 0.42 });
    this._zzfx(ZZFX_PRESETS.sniperSub, { gain: 0.4, delay: 0.008 });
    this._zzfx(ZZFX_PRESETS.sniperWhip, { gain: 0.28 });
    this._zzfx(ZZFX_PRESETS.sniperBoltA, { gain: 0.22, delay: 0.28 });
    this._zzfx(ZZFX_PRESETS.sniperBoltB, { gain: 0.24, delay: 0.36 });
  }

  jump() {
    // 갑판 위 경쾌한 점프 도약음
    this._zzfx(ZZFX_PRESETS.jumpHop, { gain: 0.26 });
  }

  slide() {
    // 눈발·강철 갑판 파워 슬라이드 스우시
    this._zzfx(ZZFX_PRESETS.slideWhoosh, { gain: 0.3 });
    this._zzfx(ZZFX_PRESETS.slideScrape, { gain: 0.24 });
  }

  timingTrigger() {
    // 타이밍 링 발동: 슬로우모션 베이스 드롭 + 긴장 핑
    this._tone(165, 36, 0.42, 'sine', 0.24, 0, true);
    this._tone(110, 28, 0.38, 'triangle', 0.16, 0, true);
    this._noise(0.24, 620, 1.4, 0.11, 0, 'lowpass', 140, true);
    this._tone(1174.66, 1182, 0.28, 'sine', 0.12, 0.03, true);
    this._tone(1760, 1745, 0.2, 'triangle', 0.08, 0.05, true);
  }

  timingPerfect() {
    // 퍼펙트 스매시: 묵직한 타격 + 맑은 크리스탈 아케이드 차임
    this._zzfx(ZZFX_PRESETS.perfectPunch, { gain: 0.34, bypassFilter: true });
    this._zzfx(ZZFX_PRESETS.perfectChimeA, { gain: 0.34, bypassFilter: true });
    this._zzfx(ZZFX_PRESETS.perfectChimeB, { gain: 0.36, delay: 0.07, bypassFilter: true });
    this._zzfx(ZZFX_PRESETS.perfectSpark, { gain: 0.26, delay: 0.13, bypassFilter: true });
  }

  timingGood() {
    // 굿 타이밍: 깔끔한 스우시 + 2음 아케이드 차임
    this._zzfx(ZZFX_PRESETS.goodWhoosh, { gain: 0.24, bypassFilter: true });
    this._zzfx(ZZFX_PRESETS.goodChime, { gain: 0.32, delay: 0.01, bypassFilter: true });
  }

  timingMiss() {
    // 미스: 묵직하고 둔탁한 실패 버저·타격음
    this._zzfx(ZZFX_PRESETS.missBuzz, { gain: 0.34, bypassFilter: true });
    this._zzfx(ZZFX_PRESETS.missThud, { gain: 0.3, delay: 0.01, bypassFilter: true });
  }

  synergyFlare() {
    // 협동 신호탄: 상승 휘파람 + 따뜻한 버프 화음
    this._zzfx(ZZFX_PRESETS.flareWhistle, { gain: 0.28 });
    this._zzfx(ZZFX_PRESETS.flareChordA, { gain: 0.32, delay: 0.23 });
    this._zzfx(ZZFX_PRESETS.flareChordB, { gain: 0.28, delay: 0.26 });
  }

  synergyScan() {
    // 약점 스캔: 미래형 소나 핑 + 공명 에코
    this._zzfx(ZZFX_PRESETS.scanSweep, { gain: 0.28 });
    this._zzfx(ZZFX_PRESETS.scanPing, { gain: 0.32, delay: 0.11 });
  }

  rescueSuccess() {
    // 생존자·반려동물 구출 성공: 따뜻하고 희망찬 아케이드 팡파레
    this._zzfx(ZZFX_PRESETS.rescueA, { gain: 0.32 });
    this._zzfx(ZZFX_PRESETS.rescueB, { gain: 0.36, delay: 0.19 });
  }

  sanctuaryHeal() {
    // 1번 안식처 객실 회복: 온화한 난로 종소리 + 따뜻한 회복 잔향
    this._zzfx(ZZFX_PRESETS.sanctuaryA, { gain: 0.28 });
    this._zzfx(ZZFX_PRESETS.sanctuaryB, { gain: 0.24, delay: 0.14 });
  }
}

export const sfx = new ArkSfx();
