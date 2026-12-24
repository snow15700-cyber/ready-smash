// 🎵 얼음 클럽 노래 (docs/dev/iceclub.md 4장): 서버 시계로 정한 '지금 모두가 듣는 곳'에 맞춰 틂 → 언제 들어와도 같은 순간
// now() = 맞춘 시각(ms). 켜 둔 동안 tick()을 자주 부르면 0.08초 넘게 어긋날 때만 다시 맞춤(다른 창을 보고 와도, 노트북이 쉬었다 와도)
import { LIST, nowPlaying } from './clubDance.js';

export function createClubMusic(now, vol = 0.5) {
  let ac = null, out = null, src = null, fade = null, t0 = 0, playing = -1, on = false, busy = false, checked = 0; const bufs = new Map();
  const load = (song) => { if (!bufs.has(song.src)) bufs.set(song.src, fetch(song.src).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => ac.decodeAudioData(b)).catch((e) => { bufs.delete(song.src); throw e; })); return bufs.get(song.src); };
  const lag = () => ac.outputLatency || ac.baseLatency || 0; // 스피커에서 나오기까지
  const heard = () => ac.currentTime - t0 - lag(); // 지금 귀에 들리는 곳(초)
  function cut() { if (!src) return; const s = src, f = fade; f.gain.setTargetAtTime(0, ac.currentTime, 0.015); s.stop(ac.currentTime + 0.08); src = null; playing = -1; }
  async function align() {
    if (busy) return; busy = true;
    try {
      const buf = await load(nowPlaying(now()).song); if (!on || !ac) return; const at = ac.currentTime + 0.06, p = nowPlaying(now() + (0.06 + lag()) * 1000); if (nowPlaying(now()).i !== p.i) return; // 곡이 바뀌는 순간 → 다음 번에
      for (const k of bufs.keys()) if (k !== LIST[p.i].src && k !== LIST[(p.i + 1) % LIST.length].src) bufs.delete(k); // 풀어 놓은 소리는 커서(한 곡 약 40MB) 지금 곡과 다음 곡만 둠
      cut(); src = ac.createBufferSource(); fade = ac.createGain(); fade.gain.setValueAtTime(0, at); fade.gain.linearRampToValueAtTime(1, at + 0.03); src.buffer = buf; src.connect(fade).connect(out); src.start(at, p.sec); t0 = at - p.sec; playing = p.i;
    } finally { busy = false; }
  }
  const open = () => { ac ||= new AudioContext(); if (!out) { out = ac.createGain(); out.gain.value = 0; out.connect(ac.destination); out.gain.setTargetAtTime(vol, ac.currentTime, 0.15); } };
  return {
    get on() { return on; }, get vol() { return vol; }, get off() { return src ? heard() - nowPlaying(now()).sec : null; }, // off = 시계와 어긋난 초
    async start() { open(); on = true; ac.resume().catch(() => {}); try { await align(); } catch (e) { on = false; throw e; } },
    ready() { open(); return load(nowPlaying(now()).song); }, // 가까이 오면 미리 받아 풀어 둠
    siren() { // 📣 DJ 나팔: 뿌 뿌 뿌우 (노래와 같은 크기 조절을 받음 → 스케이트장 밖에서는 안 들림)
      if (!on || !ac || ac.state !== 'running') return; const g = ac.createGain(), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2600; g.gain.value = 0; g.connect(f).connect(out);
      const t = ac.currentTime + 0.02, L = [[0, 0.13], [0.19, 0.13], [0.38, 0.62]]; for (const [a, d] of L) { g.gain.setValueAtTime(0, t + a); g.gain.linearRampToValueAtTime(0.16, t + a + 0.015); g.gain.setValueAtTime(0.16, t + a + d - 0.05); g.gain.linearRampToValueAtTime(0, t + a + d); }
      for (const hz of [466, 587, 698]) { const s = ac.createOscillator(); s.type = 'sawtooth'; s.frequency.setValueAtTime(hz, t); s.frequency.setValueAtTime(hz, t + 0.7); s.frequency.linearRampToValueAtTime(hz * 0.94, t + 1); s.connect(g); s.start(t); s.stop(t + 1.05); if (hz === 698) s.onended = () => f.disconnect(); }
    },
    forget() { if (!on) bufs.clear(); },
    stop() { on = false; if (ac) cut(); },
    tick() { if (!on || busy || performance.now() - checked < 500) return; checked = performance.now(); if (ac.state !== 'running') { ac.resume().catch(() => {}); return; } const p = nowPlaying(now()); if (LIST[p.i].len - p.sec < 20) load(LIST[(p.i + 1) % LIST.length]).catch(() => {}); // 다음 곡 미리 받기
      if (!src || p.i !== playing || Math.abs(heard() - p.sec) > 0.08) align().catch(() => {}); },
    volume(v) { vol = v; if (out) out.gain.setTargetAtTime(v, ac.currentTime, 0.12); },
    dispose() { on = false; if (ac) { cut(); bufs.clear(); ac.close().catch(() => {}); ac = out = null; } },
  };
}
