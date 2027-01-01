// 선택형 Web Audio 합성음 (기본 OFF — 무음 100% 플레이 기준, 이어폰 사용 시 M키로 ON)

export function createHorrorAudio() {
  let ctx = null;
  let enabled = false;
  let humNode = null;
  let humGain = null;

  function ensureCtx() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    return ctx;
  }

  function startHum() {
    const c = ensureCtx();
    if (!c || humNode) return;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 58;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 140;
    gain.gain.value = 0.025;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    osc.start();
    humNode = osc;
    humGain = gain;
  }

  function stopHum() {
    if (humNode) {
      try { humNode.stop(); } catch {}
      humNode.disconnect();
      humNode = null;
    }
    if (humGain) {
      humGain.disconnect();
      humGain = null;
    }
  }

  function setEnabled(on) {
    enabled = !!on;
    if (enabled) {
      const c = ensureCtx();
      if (c && c.state === 'suspended') c.resume().catch(() => {});
      startHum();
    } else {
      stopHum();
    }
    return enabled;
  }

  function tone(freq, dur, vol = 0.08, type = 'sine', slideTo = null) {
    if (!enabled) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noiseBurst(dur = 0.12, vol = 0.07, highpass = 600) {
    if (!enabled) return;
    const c = ensureCtx();
    if (!c) return;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filt = c.createBiquadFilter();
    filt.type = 'highpass';
    filt.frequency.value = highpass;
    const g = c.createGain();
    g.gain.value = vol;
    src.connect(filt);
    filt.connect(g);
    g.connect(c.destination);
    src.start();
  }

  function toneAt(delay, freq, dur, vol = 0.08, type = 'sine', slideTo = null) {
    if (!enabled) return;
    const c = ensureCtx();
    if (!c) return;
    const start = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
    g.gain.setValueAtTime(vol, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  return {
    isEnabled: () => enabled,
    toggle: () => setEnabled(!enabled),
    setEnabled,
    step: (sprint) => noiseBurst(sprint ? 0.07 : 0.05, sprint ? 0.045 : 0.025, 220),
    click: () => tone(920, 0.04, 0.06, 'square', 420),
    pickup: () => { tone(520, 0.08, 0.07, 'triangle', 780); },
    clue: () => { noiseBurst(0.06, 0.04, 1100); tone(640, 0.09, 0.05, 'triangle', 840); },
    breaker: () => { noiseBurst(0.11, 0.08, 300); tone(140, 0.16, 0.09, 'sawtooth', 75); },
    flash: () => { noiseBurst(0.18, 0.11, 1400); tone(1100, 0.2, 0.07, 'sine', 380); },
    talisman: () => { tone(360, 0.32, 0.1, 'triangle', 680); noiseBurst(0.22, 0.08, 900); },
    keypadBeep: (digit = 0) => tone(680 + (Number(digit) || 0) * 28, 0.055, 0.06, 'sine'),
    keypadOk: () => {
      toneAt(0, 660, 0.09, 0.07, 'triangle');
      toneAt(0.09, 880, 0.14, 0.08, 'triangle');
    },
    keypadError: () => {
      toneAt(0, 210, 0.14, 0.1, 'sawtooth', 160);
      toneAt(0.15, 165, 0.22, 0.1, 'sawtooth', 110);
    },
    safeRoom: () => {
      toneAt(0, 392, 0.22, 0.06, 'sine');
      toneAt(0.16, 493.88, 0.28, 0.06, 'sine');
      toneAt(0.32, 587.33, 0.42, 0.055, 'triangle');
    },
    transition: () => {
      noiseBurst(0.16, 0.06, 520);
      tone(110, 0.2, 0.06, 'triangle', 68);
    },
    ending: (isTrue) => {
      if (isTrue) {
        toneAt(0, 329.63, 0.45, 0.06, 'sine');
        toneAt(0.18, 392.0, 0.5, 0.06, 'sine');
        toneAt(0.36, 493.88, 0.65, 0.065, 'triangle');
        toneAt(0.56, 659.25, 0.9, 0.06, 'sine');
      } else {
        toneAt(0, 220, 0.45, 0.07, 'triangle', 196);
        toneAt(0.35, 185, 0.7, 0.065, 'sawtooth', 130);
      }
    },
    scare: () => {
      noiseBurst(0.45, 0.18, 180);
      tone(92, 0.5, 0.14, 'sawtooth', 42);
      tone(131, 0.45, 0.1, 'square', 58);
    },
    destroy: () => {
      stopHum();
      if (ctx) { ctx.close().catch(() => {}); ctx = null; }
    },
  };
}
