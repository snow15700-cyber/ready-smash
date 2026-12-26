// 🎄 크리스마스 광장 미션 감시 (115_missions_v2.sql)
//  · xm_trail: 광장 바깥 둘레길 동·서·남·북 4곳을 모두 지나면 자동 달성
//  · xm_campfire: 모닥불(9.5, 6.8) 4.5m 이내에서 3초 머물면 자동 달성
//  · 오늘 내 미션 목록에 있을 때만 동작 (0.4초마다 1번 확인 → 성능 부담 0)
import { missionOpen } from '../account.js';
import { koreaDay } from '../missions.js';
import { hud } from '../ui/hud.js';
import { reportMissionEvent } from '../ui/missions.js';
import { registerAddon } from '../ui/plazaAddons.js';
import { CAMPFIRE } from './cozy.js';
import { SEASON_WINTER } from './flag.js';

const TRAIL_KEY = 'smash-xm-trail';
const CHECK_GAP = 0.4; // 초
const CAMP_R = 4.5;    // 모닥불 반경(m)
const CAMP_SEC = 3.0;  // 모닥불 옆 머무는 시간(초)

let lastNow = 0;
let acc = 0;
let campSec = 0;
let trailSent = false;
let campSent = false;
let lastDay = '';

function loadTrail(day) {
  try {
    const raw = sessionStorage.getItem(TRAIL_KEY);
    if (!raw) return new Set();
    const o = JSON.parse(raw);
    if (o?.d === day && Array.isArray(o.pts)) return new Set(o.pts);
  } catch { /* 무시 */ }
  return new Set();
}
function saveTrail(day, set) {
  try { sessionStorage.setItem(TRAIL_KEY, JSON.stringify({ d: day, pts: [...set] })); } catch { /* 무시 */ }
}

// 광장이 부르는 모양: frame(now 초, 내 자리 [x, z], 걷는 중) — plazaAddons.js
function frame(now, p) {
  if (!SEASON_WINTER || !p) return;
  const dt = lastNow ? Math.min(1, Math.max(0, now - lastNow)) : 0; // 다른 화면 갔다 오면 큰 간격은 1초로 자름
  lastNow = now;
  acc += dt;
  if (acc < CHECK_GAP) return;
  const step = acc;
  acc = 0;

  const day = koreaDay();
  if (day !== lastDay) { lastDay = day; campSec = 0; trailSent = false; campSent = false; }

  const wantTrail = !trailSent && missionOpen('xm_trail');
  const wantCamp = !campSent && missionOpen('xm_campfire');
  if (!wantTrail && !wantCamp) return;

  const me = { x: p[0], z: p[1] };

  // 1) 🚶 광장 둘레길 동·서·남·북 4구간
  if (wantTrail) {
    const visited = loadTrail(day);
    let added = false;
    if (me.z < -18 && !visited.has('N')) { visited.add('N'); added = true; }
    if (me.x > 24 && !visited.has('E')) { visited.add('E'); added = true; }
    if (me.z > 29 && !visited.has('S')) { visited.add('S'); added = true; }
    if (me.x < -30 && !visited.has('W')) { visited.add('W'); added = true; }
    if (added) {
      saveTrail(day, visited);
      if (visited.size >= 4) {
        trailSent = true;
        reportMissionEvent('xm_trail');
      } else {
        hud.toast(`🚶 둘레길 산책 중 (${visited.size}/4)`, 1800);
      }
    }
  }

  // 2) 🔥 모닥불 옆에서 잠깐 쉬기
  if (wantCamp) {
    const d = Math.hypot(me.x - CAMPFIRE.x, me.z - CAMPFIRE.z);
    if (d <= CAMP_R) {
      campSec += step;
      if (campSec >= CAMP_SEC) {
        campSent = true;
        reportMissionEvent('xm_campfire');
      }
    } else {
      campSec = Math.max(0, campSec - step * 0.5);
    }
  }
}

if (SEASON_WINTER) {
  registerAddon({
    id: 'xmas-missions',
    frame,
  });
}
