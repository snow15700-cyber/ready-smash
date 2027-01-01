// 🏓 충전 서브 소리 (docs/dev/serve.md 4장): 모으는 동안 낮게 차오름 → 가득이면 거의 조용 → 던지면 뚝 끊기고 휙 → 치는 순간 묵직하게 터지며 울림이 퍼짐
import { audioBus } from './audio.js';
import { CHARGE } from './serveCharge.js';

function noise(b, t, dur, { type, f0, f1, q = 0.8, env }) {
  const s = b.ctx.createBufferSource(), fl = b.ctx.createBiquadFilter(), g = b.ctx.createGain();
  s.buffer = b.noise; s.loop = true;
  fl.type = type; fl.Q.value = q;
  fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0, t); env(g.gain);
  s.connect(fl).connect(g); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  return g;
}

// 모으기 시작. 돌려주는 stop()을 부르면 바로 끊김. 짧게 누르면(톡) 아무 소리도 안 남
// vol: 남이 모으는 소리는 작게
export function serveChargeSound(vol = 1) {
  const b = audioBus();
  if (!b) return null;
  const { ctx } = b, t0 = ctx.currentTime + CHARGE.tap, end = ctx.currentTime + CHARGE.full;
  const out = ctx.createGain(), srcs = [];
  out.gain.value = vol; out.connect(b.out);
  // 낮은 울림 (노트북 스피커에서도 들리게 한 옥타브 위도 섞음)
  for (const [f, amp] of [[72, 0.16], [144, 0.07], [217, 0.025]]) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(f, t0); o.frequency.exponentialRampToValueAtTime(f * 1.6, end);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(amp, end);
    g.gain.setTargetAtTime(amp * 0.12, end, 0.1); // 가득: 숨 멈춤
    o.connect(g).connect(out); o.start(t0); srcs.push(o);
  }
  // 숨을 들이쉬는 듯한 바람
  const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = b.noise; s.loop = true; fl.type = 'bandpass'; fl.Q.value = 1.1;
  fl.frequency.setValueAtTime(220, t0); fl.frequency.exponentialRampToValueAtTime(950, end);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.07, end); g.gain.setTargetAtTime(0.0001, end, 0.07);
  s.connect(fl).connect(g).connect(out); s.start(t0); srcs.push(s);
  return () => {
    const t = ctx.currentTime;
    out.gain.setTargetAtTime(0, t, 0.012);
    for (const o of srcs) o.stop(Math.max(t0, t) + 0.1);
    setTimeout(() => out.disconnect(), 1500);
  };
}

// 던짐: 위로 올라가는 '휙' (높을수록 길고 크게)
export function serveTossSound(c, vol = 1) {
  const b = audioBus();
  if (!b || c < 0.1) return;
  const t = b.ctx.currentTime, d = 0.16 + 0.16 * c, amp = (0.05 + 0.12 * c) * vol;
  const g = noise(b, t, d, { type: 'bandpass', f0: 450, f1: 1500 + 900 * c, q: 1.3, env: (p) => { p.linearRampToValueAtTime(amp, t + d * 0.35); p.linearRampToValueAtTime(0, t + d); } });
  g.connect(b.out);
}

// 침: 타구음 아래 깔리는 '쿵' + 넓게 퍼지는 울림 (충전한 만큼)
export function serveHitSound(c, when = null, vol = 1) { // when = 소리 낼 시각(오디오 시계)
  const b = audioBus();
  if (!b || c < 0.1) return;
  c *= vol;
  const { ctx } = b, t = Math.max(ctx.currentTime, when ?? 0);
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(62, t + 0.13);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5 * c, t + 0.003); g.gain.setTargetAtTime(0, t + 0.02, 0.06);
  o.connect(g); g.connect(b.out); g.connect(b.rev); o.start(t); o.stop(t + 0.6);
  const n = noise(b, t, 0.3, { type: 'lowpass', f0: 2600, f1: 300, env: (p) => { p.linearRampToValueAtTime(0.28 * c, t + 0.004); p.setTargetAtTime(0, t + 0.01, 0.06); } });
  const wet = ctx.createGain(); wet.gain.value = 1.6;
  n.connect(b.out); n.connect(wet).connect(b.rev);
}
