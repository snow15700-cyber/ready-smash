// 🪩 얼음 클럽을 게임에 붙이기 (docs/dev/iceclub.md 4·5장): 서버 시계로 지금 노래·박자를 정해 펭귄·무대·소리를 같이 움직임 (보내는 소식 0건)
// 소리(12/24 사용자): 스케이트장 위에서만 들림 · DJ 옆이 가장 크고 멀어질수록 작아져 얼음 끝에서 절반
import { srvNow, syncServerClock } from '../../account.js';
import { volume } from '../../volume.js';
import { LAKE_R } from './map.js';
import { createClub } from './club.js';
import { createClubMusic } from './clubMusic.js';
import { nowPlaying, beatAt } from './clubDance.js';
import { clubSong } from './clubSwitch.js';

const LOUD = 0.25, CLOSE = 3.2, FAR_K = 0.5; // DJ 옆 크기 · 이만큼 가까우면(m, DJ 자리 끝) 가장 큼 · 얼음 끝에서 남는 비율
const READY = 42, FORGET = 70; // 호수 가운데에서 m: 이 안에 오면 노래를 미리 받음 · 이 밖이면 풀어 둔 노래를 비움
export const clubLevel = (d) => (d >= LAKE_R ? 0 : 1 - (1 - FAR_K) * Math.max(0, Math.min(1, (d - CLOSE) / (LAKE_R - CLOSE))));

export function createClubLive(scene) {
  const club = createClub(scene), music = createClubMusic(srvNow); let goalT = -1e9, quiet = 0, retry = 0, vol = -1;
  syncServerClock().catch(() => {}); // 서버가 없으면 PC 시계로
  function sound(me, dt) {
    const d = me ? Math.hypot(me.x, me.z) : 1e9, can = clubSong() && volume() > 0 && !document.hidden, want = can ? LOUD * clubLevel(d) * volume() : 0;
    if (Math.abs(want - vol) > 0.002) music.volume(vol = want);
    if (want > 0) { quiet = 0; if (!music.on && performance.now() > retry) music.start().catch(() => { retry = performance.now() + 5000; }); }
    else { quiet += dt; if (music.on && quiet > 1) music.stop(); if (can && d < READY && performance.now() > retry) music.ready().catch(() => { retry = performance.now() + 5000; }); else if (d > FORGET || !can) { if (quiet > 10) music.forget(); } }
    music.tick();
  }
  const hush = () => { if (document.hidden) music.volume(vol = 0); }; document.addEventListener('visibilitychange', hush); // 다른 탭으로 가면 그리기가 멈추므로 여기서 바로 끔
  return {
    club, music, at() { const { song, sec } = nowPlaying(srvNow()); return { song, beat: beatAt(song, sec) }; }, // 지금 노래와 박 (같이 춤추기)
    goal() { goalT = performance.now(); music.siren(); }, // 🏒 골: 펭귄 만세 + DJ 나팔
    // me = 밖에 있는 나 { x, z } | null(집 안) · near = 펭귄이 피할 것 [{ x, z, r, jump }]
    tick(dt, me, near, night, px, heat = 0) {
      const now = srvNow(), { song, sec, seed } = nowPlaying(now);
      club.tick(song, beatAt(song, sec), { seed, near, dt, t: now / 1000, night, px, heat, cheer: (performance.now() - goalT) / 1000 }); sound(me, dt);
    },
    hush() { music.volume(vol = 0); }, // 화면이 멈출 때
    dispose() { document.removeEventListener('visibilitychange', hush); music.dispose(); club.dispose(); },
  };
}
