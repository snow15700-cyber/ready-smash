// Web Audio API 기반 합성 효과음 (외부 파일 없이 즉각적인 타격·패링·기차·환경음·필살기 사운드)

class ArkSfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.chugTimer = 0;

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

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
        this._setupMaster();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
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

  // ===== 기존 전투·기차 효과음 (호환성 유지) =====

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
      this._tone(1120, 1480, 0.22, 'triangle', 0.14, 0.12);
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
    // 해머 스냅 + 금속성 매그넘 파열음
    this._tone(2600, 920, 0.018, 'square', 0.07, 0);
    this._noise(0.19, 1480, 0.85, 0.27, 0.012, 'bandpass', 420);
    this._tone(215, 42, 0.16, 'sawtooth', 0.22, 0.012);
    this._tone(1920, 1260, 0.11, 'triangle', 0.08, 0.015);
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
    // 저스트 리로드 성공: 철컥 잠금음 + 반짝이는 황금 차임
    this._tone(1200, 820, 0.03, 'triangle', 0.11, 0);
    this._tone(1046.5, 1052, 0.26, 'sine', 0.14, 0.02);
    this._tone(1318.5, 1324, 0.28, 'triangle', 0.13, 0.065);
    this._tone(1568.0, 1575, 0.32, 'sine', 0.15, 0.11);
    this._tone(2093.0, 2085, 0.42, 'sine', 0.12, 0.155);
    this._noise(0.12, 4200, 2.4, 0.06, 0.09, 'highpass');
  }

  katanaSlash() {
    // 날카로운 발도 베기 + 강철 공명
    this._noise(0.14, 2800, 1.8, 0.18, 0, 'bandpass', 720);
    this._tone(1680, 620, 0.13, 'triangle', 0.12, 0.005);
    this._tone(2420, 1980, 0.18, 'sine', 0.07, 0.01);
  }

  ultThunder() {
    // 천뢰일섬: 극적인 로우패스 정적 딥 → 뇌전 발도 일섬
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
    this._tone(2200, 1650, 0.05, 'triangle', 0.09, 0.04, true);

    // 0.18초: 천뢰일섬 뇌전 참격
    this._noise(0.22, 3600, 1.4, 0.28, 0.18, 'bandpass', 900, true);
    this._tone(2640, 1320, 0.48, 'triangle', 0.18, 0.18, true);
    this._tone(1760, 880, 0.45, 'sine', 0.15, 0.19, true);
    this._tone(115, 28, 0.62, 'sawtooth', 0.28, 0.2, true);
    this._noise(0.68, 220, 0.7, 0.26, 0.21, 'lowpass', 90, true);

    // 고압 전격 파직임 잔향
    this._noise(0.055, 4800, 2.6, 0.14, 0.22, 'bandpass', 2400, true);
    this._noise(0.06, 5200, 2.8, 0.12, 0.3, 'bandpass', 2100, true);
    this._noise(0.07, 4400, 2.4, 0.09, 0.39, 'bandpass', 1800, true);
  }

  ultHighNoon() {
    // 하이눈 매그넘: 황혼의 서부 종소리 + 6연발 패닝 속사
    this._tone(293.66, 291, 1.25, 'sine', 0.2, 0);
    this._tone(352.0, 349, 1.05, 'triangle', 0.11, 0);
    this._tone(587.3, 584, 0.95, 'sine', 0.12, 0);
    this._tone(880.0, 872, 0.75, 'triangle', 0.08, 0);
    this._noise(0.04, 2200, 2.5, 0.12, 0, 'bandpass');

    for (let i = 0; i < 6; i++) {
      const d = 0.28 + i * 0.085;
      const boost = i === 5 ? 1.25 : 1.0;
      this._noise(0.14, 1350 + i * 110, 0.9, 0.21 * boost, d, 'bandpass', 420);
      this._tone(200 + i * 14, 44, 0.12, 'sawtooth', 0.17 * boost, d);
      this._tone(1850 + i * 90, 1200, 0.07, 'triangle', 0.06 * boost, d + 0.005);
    }
  }

  ultSolarSlam() {
    // 반숙 후라이 / 태양핵: 묵직한 용융 폭발 + 지글거리는 플레어
    this._tone(125, 24, 0.65, 'sawtooth', 0.3, 0);
    this._tone(88, 22, 0.55, 'sine', 0.26, 0);
    this._noise(0.55, 320, 0.75, 0.26, 0.01, 'lowpass', 110);
    this._noise(0.72, 3400, 1.1, 0.16, 0.06, 'highpass', 5200);
    this._tone(440, 220, 0.5, 'triangle', 0.11, 0.04);
  }

  ultBlizzard() {
    // 이터널 블리자드: 수정 서리 차임 + 빙결 파쇄 폭발
    this._tone(1975.5, 1982, 0.35, 'sine', 0.12, 0);
    this._tone(2637.0, 2645, 0.38, 'triangle', 0.11, 0.045);
    this._tone(3135.9, 3145, 0.4, 'sine', 0.1, 0.09);

    this._noise(0.62, 1600, 1.2, 0.24, 0.13, 'bandpass', 480);
    this._tone(140, 42, 0.28, 'triangle', 0.18, 0.13);

    const shards = [0.14, 0.19, 0.25, 0.33];
    for (let i = 0; i < shards.length; i++) {
      const d = shards[i];
      this._noise(0.055, 3600 + i * 520, 3.0, 0.13 - i * 0.018, d, 'bandpass', 1900);
      this._tone(2400 + i * 360, 1500, 0.08, 'triangle', 0.07, d);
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
    // 돌격소총: 짧고 단단한 펀치감 + 기계식 발사음
    this._noise(0.075, 1950, 1.3, 0.17, 0, 'bandpass', 620);
    this._tone(310, 72, 0.065, 'sawtooth', 0.15, 0);
    this._tone(1550, 620, 0.028, 'triangle', 0.06, 0);
  }

  sniperShot() {
    // 저격소총: 대구경 초음속 파열음 + 묵직한 저음 반향 + 볼트액션 철컥
    this._noise(0.28, 1250, 0.75, 0.3, 0, 'bandpass', 240);
    this._tone(175, 28, 0.34, 'sawtooth', 0.28, 0);
    this._tone(95, 24, 0.38, 'sine', 0.24, 0.01);
    this._noise(0.09, 3400, 1.8, 0.16, 0, 'highpass');
    this._tone(1420, 920, 0.03, 'triangle', 0.07, 0.28);
    this._tone(1680, 1180, 0.035, 'square', 0.055, 0.36);
  }

  jump() {
    // 갑판 위 경쾌한 점프 도약음
    this._tone(140, 290, 0.09, 'sine', 0.09, 0);
    this._noise(0.08, 420, 1.2, 0.07, 0, 'bandpass', 920);
  }

  slide() {
    // 눈발·강철 갑판 슬라이드 스우시
    this._noise(0.26, 2600, 1.3, 0.15, 0, 'bandpass', 780);
    this._noise(0.22, 4200, 2.0, 0.07, 0.02, 'highpass', 1800);
    this._tone(190, 82, 0.18, 'triangle', 0.07, 0);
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
    // 퍼펙트 스매시: 맑은 크리스탈 차임 + 금속성 공명
    this._noise(0.07, 3600, 2.4, 0.14, 0, 'bandpass', 1800, true);
    this._tone(185, 68, 0.12, 'triangle', 0.16, 0, true);
    this._tone(1046.5, 1052, 0.34, 'triangle', 0.17, 0, true);
    this._tone(1318.5, 1326, 0.36, 'sine', 0.15, 0.035, true);
    this._tone(1568.0, 1576, 0.4, 'triangle', 0.15, 0.07, true);
    this._tone(2093.0, 2088, 0.48, 'sine', 0.14, 0.105, true);
    this._tone(2637.0, 2625, 0.42, 'sine', 0.08, 0.14, true);
  }

  timingGood() {
    // 굿 타이밍: 깔끔한 스우시 + 2음 차임
    this._noise(0.14, 1400, 1.4, 0.11, 0, 'bandpass', 2800, true);
    this._tone(783.99, 790, 0.18, 'sine', 0.13, 0.01, true);
    this._tone(1046.5, 1054, 0.24, 'triangle', 0.13, 0.075, true);
  }

  timingMiss() {
    // 미스: 묵직하고 둔탁한 실패 타격음
    this._tone(125, 42, 0.2, 'triangle', 0.2, 0, true);
    this._tone(92, 34, 0.18, 'sine', 0.16, 0.01, true);
    this._noise(0.14, 240, 0.9, 0.14, 0, 'lowpass', 90, true);
  }

  synergyFlare() {
    // 협동 신호탄: 상승 휘파람 + 따뜻한 버프 화음
    this._tone(420, 1480, 0.26, 'sine', 0.11, 0);
    this._noise(0.24, 1600, 2.2, 0.09, 0, 'bandpass', 3600);
    this._noise(0.08, 2200, 1.2, 0.12, 0.24, 'bandpass', 900);
    this._tone(349.23, 352, 0.42, 'triangle', 0.11, 0.24);
    this._tone(440.0, 443, 0.44, 'sine', 0.11, 0.27);
    this._tone(523.25, 526, 0.46, 'triangle', 0.11, 0.3);
    this._tone(698.46, 702, 0.5, 'sine', 0.1, 0.33);
  }

  synergyScan() {
    // 약점 스캔: 미래형 소나 핑 + 공명 에코
    this._tone(980, 1960, 0.14, 'sine', 0.11, 0);
    this._tone(1960, 1945, 0.36, 'sine', 0.14, 0.12);
    this._tone(2940, 2915, 0.28, 'triangle', 0.07, 0.125);
    this._tone(1960, 1940, 0.24, 'sine', 0.06, 0.32);
    this._noise(0.06, 3800, 3.0, 0.05, 0.11, 'bandpass');
  }

  rescueSuccess() {
    // 생존자·반려동물 구출 성공: 따뜻하고 희망찬 3음 팡파레
    this._tone(523.25, 525, 0.18, 'triangle', 0.14, 0);
    this._tone(659.25, 662, 0.2, 'triangle', 0.15, 0.13);
    this._tone(783.99, 788, 0.42, 'triangle', 0.17, 0.26);
    this._tone(1046.5, 1052, 0.48, 'sine', 0.13, 0.28);
    this._tone(392.0, 394, 0.42, 'sine', 0.1, 0.26);
  }

  sanctuaryHeal() {
    // 1번 안식처 객실 회복: 온화한 난로 종소리 + 따뜻한 회복 잔향
    this._tone(523.25, 521, 0.55, 'sine', 0.13, 0);
    this._tone(1046.5, 1042, 0.42, 'triangle', 0.06, 0);
    this._tone(659.25, 663, 0.32, 'sine', 0.09, 0.1);
    this._tone(783.99, 788, 0.36, 'sine', 0.09, 0.18);
    this._tone(1174.66, 1180, 0.42, 'sine', 0.07, 0.26);
  }
}

export const sfx = new ArkSfx();
