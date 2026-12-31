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

  return {
    isEnabled: () => enabled,
    toggle: () => setEnabled(!enabled),
    setEnabled,
    step: (sprint) => noiseBurst(sprint ? 0.07 : 0.05, sprint ? 0.045 : 0.025, 220),
    click: () => tone(920, 0.04, 0.06, 'square', 420),
    pickup: () => { tone(520, 0.08, 0.07, 'triangle', 780); },
    breaker: () => { noiseBurst(0.11, 0.08, 300); tone(140, 0.16, 0.09, 'sawtooth', 75); },
    flash: () => { noiseBurst(0.18, 0.11, 1400); tone(1100, 0.2, 0.07, 'sine', 380); },
    talisman: () => { tone(360, 0.32, 0.1, 'triangle', 680); noiseBurst(0.22, 0.08, 900); },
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
