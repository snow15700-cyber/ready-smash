// 🏓 충전 서브 몰입 연출 (docs/dev/serve.md 4장): 모으는 만큼 공 쪽으로 줌인 + 둘레 어두워짐 → 던지면 풀림. 보기만(판정과 상관없음)
import { chargeOf } from './serveCharge.js';
import { serveChargeSound, serveHitSound, serveTossSound } from './serveSound.js';
import { smoothstep } from './util.js';

export const SERVE_SHOW = {
  fov: 17, look: 0.78, push: 0.35, // 가득일 때: 화각을 몇 도 좁힐지 · 공 쪽으로 얼마나 볼지 · 몇 m 다가갈지
  dark: 0.4,      // 둘레 어두워짐 (탁구대·선수는 밝은 채)
  out: 0.3,       // 던진 뒤 줌이 풀리는 시간(초)
  darkOut: 0.5,   // 밝기가 돌아오는 시간(초)
  tremble: 0.003, // 가득 찼을 때 공이 떨리는 폭(m)
  trail: 0.6,     // 이만큼 넘게 모은 서브에는 빠른 공 꼬리
};

export class ServeShow {
  constructor() { this.k = 0; this.dark = 0; this.tremble = 0; this.from = null; this.stop = null; this.c = 0; }
  // 매 프레임. since = 모으기 시작한 시각 또는 null, cam = world.serveCam에 넣을 값
  frame(now, since) {
    const P = SERVE_SHOW;
    if (since != null) {
      if (!this.on) { this.on = true; this.stop?.(); this.stop = serveChargeSound(); }
      this.c = chargeOf(now - since);
      this.k = this.dark = smoothstep(this.c);
      this.from = null;
      this.tremble = this.c >= 1 ? P.tremble : 0;
    } else {
      if (this.on) { this.on = false; this.hush(); this.from = { t: now, k: this.k }; this.tremble = 0; }
      if (this.from) {
        const e = now - this.from.t, back = (d) => this.from.k * (1 - smoothstep(Math.min(1, e / d)));
        this.k = back(P.out); this.dark = back(P.darkOut);
        if (e >= P.darkOut) this.from = null;
      }
    }
    return this.k > 0.001 ? { fov: P.fov * this.k, look: P.look * this.k, push: P.push * this.k } : null;
  }
  hush() { this.stop?.(); this.stop = null; }
  toss(c) { this.hush(); serveTossSound(c); }
  // 친 순간 (PERFECT·GOOD만)
  hit(world, c, grade) {
    if (!c || (grade !== 'perfect' && grade !== 'good')) return;
    serveHitSound(c);
    world.kick(1 + 0.3 * c);
  }
}
