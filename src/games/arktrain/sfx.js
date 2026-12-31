// Web Audio API 기반 합성 효과음 (외부 파일 없이 즉각적인 타격·패링·기차 사운드)

class ArkSfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.chugTimer = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(m) {
    this.muted = m;
  }

  _noiseBuf(dur) {
    const sr = this.ctx.sampleRate;
    const len = Math.max(1, Math.floor(sr * dur));
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  _tone(freqStart, freqEnd, dur, type = 'triangle', vol = 0.14) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _noise(dur, freq, q, vol = 0.15) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuf(dur);
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(freq, t);
    flt.Q.setValueAtTime(q, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(flt).connect(g).connect(this.ctx.destination);
    src.start(t);
  }

  swing(heavy = false) {
    this._noise(heavy ? 0.22 : 0.12, heavy ? 320 : 680, 1.4, heavy ? 0.18 : 0.12);
    this._tone(heavy ? 180 : 340, heavy ? 70 : 120, heavy ? 0.2 : 0.11, 'sine', 0.1);
  }

  hit(crit = false) {
    this._tone(crit ? 260 : 165, 55, 0.12, 'triangle', crit ? 0.22 : 0.15);
    this._noise(0.09, crit ? 1400 : 850, 1.2, crit ? 0.16 : 0.11);
  }

  shotgun() {
    this._noise(0.24, 520, 0.7, 0.26);
    this._tone(150, 38, 0.18, 'sawtooth', 0.2);
  }

  rifle() {
    this._noise(0.14, 1650, 1.1, 0.18);
    this._tone(420, 85, 0.11, 'sawtooth', 0.14);
  }

  turret() {
    this._tone(540, 180, 0.06, 'square', 0.05);
  }

  parryStance() {
    this._tone(420, 620, 0.08, 'sine', 0.07);
  }

  parrySuccess() {
    // 쨍! 하는 금속 패링 공명음
    this._tone(1180, 880, 0.34, 'triangle', 0.24);
    this._tone(1760, 1320, 0.28, 'sine', 0.18);
    this._noise(0.12, 2400, 2.0, 0.16);
  }

  bossWarn(parryable = false) {
    if (parryable) {
      this._tone(740, 1120, 0.24, 'sine', 0.16);
      setTimeout(() => this._tone(1120, 1480, 0.22, 'triangle', 0.14), 120);
    } else {
      this._tone(190, 95, 0.35, 'sawtooth', 0.15);
    }
  }

  bossSlam() {
    this._tone(110, 32, 0.42, 'sawtooth', 0.28);
    this._noise(0.36, 260, 0.8, 0.25);
  }

  dodge() {
    this._noise(0.14, 520, 1.0, 0.11);
    this._tone(240, 130, 0.12, 'sine', 0.07);
  }

  hurt() {
    this._tone(180, 65, 0.18, 'sawtooth', 0.18);
  }

  repair() {
    this._tone(520, 780, 0.12, 'triangle', 0.12);
    setTimeout(() => this._tone(780, 1040, 0.12, 'triangle', 0.1), 80);
  }

  heal() {
    this._tone(440, 660, 0.16, 'sine', 0.12);
    setTimeout(() => this._tone(660, 880, 0.22, 'sine', 0.12), 110);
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
}

export const sfx = new ArkSfx();
