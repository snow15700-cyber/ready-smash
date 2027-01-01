// 광장: 창(랭킹·꾸미기·뽑기 탭)을 여는 동안 · 로그인 화면의 카메라 (plaza.md 19장)
// ui/plaza.js에서 떼어 냄 (cleanup.md 10번). 광장 상태(pz)·3D(view)는 plaza.js가 매 프레임 넘겨 준다.
import { ISLE } from '../games/island/flag.js';
import { account } from '../account.js';
import { PLAZA } from '../arena-plaza.js';
import { FOUNTAIN, heightAt, toWorld } from '../campusLayout.js';
import { dressTabNow } from './dress.js';
import { toStage } from './mobileStage.js';
import { myId } from './room.js';
import { curScreen } from './screen.js';
import { preview } from './state.js';

// 랭킹: 시상대·트로피를 비춘다 (창은 오른쪽 → 시상대는 화면 왼쪽)
const RANK_SHOP = PLAZA.shops.find((s) => s.id === 'rank'), GACHA_SHOP = PLAZA.shops.find((s) => s.id === 'shop');
// 가게 안쪽 좌표 [x, y, z] → 광장 좌표 (가게가 분수 쪽으로 돌아 서 있어서, 광장 20장)
const shopPt = (s, lx, y, lz) => { const [x, z] = toWorld(s, lx, lz); return [x, y, z]; };
export const WIN_CAM = {
  // 랭킹: 명예의 전당(지붕 트로피까지)이 화면 왼쪽
  rank: ISLE ? { pos: shopPt(RANK_SHOP, 1.8, 4.6, 14), look: shopPt(RANK_SHOP, 4.4, 5.1, 0) } : { pos: shopPt(RANK_SHOP, 1.6, 3.4, 11.5), look: shopPt(RANK_SHOP, 3.9, 3.9, 0) }, // 새 섬 가게는 지붕이 높음 (games/island/shops2.js)
  // 뽑기 탭: 뽑기방 + 지붕 위 캡슐 돔이 화면 왼쪽
  // 11/28 상점 골목: 마주 보는 옷장에 안 막히게 골목 남동쪽에서 비스듬히, 지붕 위 뽑기 기계까지
  // (빵집이 2층으로 높아져서(plaza.md 8장 🎨) 빵집 앞이 아니라 골목 가운데 쪽 조금 높이 — 빵집 2층에 안 가림)
  gacha: ISLE ? { pos: shopPt(GACHA_SHOP, -5.6, 5.0, 10.5), look: shopPt(GACHA_SHOP, 2.3, 5.2, 2.9) } : { pos: shopPt(GACHA_SHOP, -6, 4.6, 8), look: shopPt(GACHA_SHOP, 1.95, 4.5, 2.9) },
  // 꾸미기: 내 캐릭터가 지금 카메라 쪽으로 돌아서고, 카메라는 비스듬히 앞에서 (얼굴을 고르면 정면 가까이 — 사용자 확정)
  // 로그인 화면: 광장 남쪽 높은 곳에서 가게·탁구대를 내려다보며 천천히 좌우로 (창은 왼쪽 → 광장은 화면 오른쪽).
  // 로그인하면 여기서 내 캐릭터 등 뒤로 날아 내려간다
  login: { r: 17, y: 7.5, cx: FOUNTAIN[0], cz: FOUNTAIN[1] - 3, sway: 0.32, speed: 0.07, base: 0.18, shift: 3.2 },
  dress: { r: 2.7, y: 1.45, lookY: 0.85, side: 0.75, angle: 0.6 },
  face: { r: 1.85, y: 1.32, lookY: 0.98, side: 0.5, angle: 0 },
  // 😀 감정표현 고르기: 앞에서 몸 전체(손 동작) · 전설은 더 멀리(점프·깃발·폭죽까지)
  emote: { r: 3.1, y: 1.45, lookY: 0.9, side: 0.75, angle: 0.2 },
  rod: { r: 5.4, y: 1.9, lookY: 1.45, side: 1.35, angle: 1.2 }, // 🎣 옆에서: 앞으로 뻗은 낚싯대와 매달린 찌까지 (gearShow.js)
  bob: { r: 3.6, y: 1.5, lookY: 1.05, side: 1.75, angle: 1.2 }, // 찌: 조금 더 가까이
  emoteFar: { r: 5.2, y: 2.1, lookY: 1.25, side: 1.3, angle: 0.2 },
};
// 📱 휴대폰: 창 위(눕히면 왼쪽) 자리에 건물 한가운데가 오게 볼 점
export const M_LOOK = { rank: shopPt(RANK_SHOP, 0, 6.5, 0), gacha: shopPt(GACHA_SHOP, 0, 4.2, 2.9) };
export const M_POS = { rank: shopPt(RANK_SHOP, -8, 6, 12) }; // 가운데 크리스마스트리를 피해 왼쪽에서
const winCam = (k) => toStage(M_POS[k] || WIN_CAM[k].pos, M_LOOK[k], M_POS[k] ? 1 : 1.5) || WIN_CAM[k];
const win = { scr: '', u: [0, 1], yaw0: null, look: '' };
// 광장이 막 보이기 시작함 → 카메라를 날리지 않고 바로 그 자리에
export const winFresh = (v) => { win.fresh = v; };

// 매 프레임 (광장이 보일 때). p = 내 위치 [x, z]
// busy = 콘텐츠(낚시 등)가 화면을 맡는 중 · hideMe = 내 광장 캐릭터 숨김(보통 busy와 같음, 낚시하다 걸어서 자리 옮기는 동안만 보임) · gacha = 뽑기 기계 연출 카메라(없으면 null)
// photo = 📸 셀카 카메라 자리(ui/photoCam.js photoFocus, 없으면 null) · cut = 콘텐츠가 잠깐 맡은 카메라(콘센트 camera(), 없으면 null)
export function windowFrame(p, { view, pz, myFig, myLook, busy, hideMe = busy, gacha, photo, cut }) {
  view.setInput(curScreen === 'lobby' && (!busy || view.riding) && !cut); // 운전 중엔 화면 돌리기만 됨
  const scr = curScreen === 'dress' || curScreen === 'rank' ? curScreen : '';
  if (scr !== win.scr) {
    if (scr === 'dress') {
      // 지금 카메라가 있는 쪽을 본다 (카메라가 크게 돌지 않고 그 자리에서 다가가게)
      const c = view.cam.pos, ux = c.x - p[0], uz = c.z - p[1], L = Math.hypot(ux, uz) || 1;
      win.u = heightAt(p[0], p[1]) < -1 ? [0, 1] : [ux / L, uz / L]; // 선착장(절벽 밑)은 늘 바다 쪽에서 — 계단·절벽 속으로 안 들어가게
      if (win.scr !== 'dress') win.yaw0 = pz.seat ? null : view.figs.get(myId)?.yaw ?? null;
      pz.face = Math.atan2(-win.u[0], -win.u[1]);
    } else if (win.scr === 'dress' && !pz.seat) pz.face = win.yaw0; // 창을 닫으면 원래 보던 쪽으로
    win.scr = scr;
    view.put(myFig());
  }
  const login = curScreen === 'login' || curScreen === ''; // '' = 대기화면·자동 로그인 중 (광장 전경 카메라)
  const authedIntro = curScreen === '' && account.loggedIn; // 자동 로그인 완료된 대기화면: 광장 가운데 전경에서 내 캐릭터 뒤로 내려앉음
  view.setMeHidden((login && !authedIntro) || hideMe); // 낚시 중엔 낚시 캐릭터(낚싯대 든)가 대신 서 있음
  if (cut) view.setFocus(cut, !!cut.now); // now = 날아가지 않고 바로 그 자리
  else if (gacha) view.setFocus(gacha);
  else if (login) {
    const L = WIN_CAM.login, a = L.base + Math.sin(performance.now() / 1000 * L.speed) * L.sway;
    const sx = Math.sin(a), cz = Math.cos(a);
    // 보는 점을 카메라 왼쪽으로 옮기면 광장이 화면 오른쪽에 보인다 (카메라 오른쪽 = (-cz, sx)... 휴대폰·로그인 입장 전경은 가운데)
    const sh = innerWidth < 760 || authedIntro ? 0 : L.shift;
    const lx = L.cx - cz * sh, lz = L.cz + sx * sh;
    view.setFocus({ pos: [lx + sx * L.r, L.y, lz + cz * L.r], look: [lx, 1.2, lz], dur: 1.15 }, win.fresh);
  } else if (scr === 'dress' && dressTabNow() === 'gacha') view.setFocus(winCam('gacha'));
  else if (scr === 'dress') {
    const lk = JSON.stringify(myLook());
    if (lk !== win.look) { win.look = lk; view.put(myFig()); }
    const C = WIN_CAM[preview?.cam] || (preview?.front ? WIN_CAM.face : WIN_CAM.dress);
    const ca = Math.cos(C.angle), sa = Math.sin(C.angle);
    const ux = win.u[0] * ca - win.u[1] * sa, uz = win.u[0] * sa + win.u[1] * ca; // 캐릭터에서 카메라 쪽
    const gy = heightAt(p[0], p[1]); // 선착장처럼 낮은 바닥에서도 캐릭터를 바로 봄
    const m = toStage([p[0] + ux * C.r, gy + C.y, p[1] + uz * C.r], [p[0], gy + C.lookY, p[1]]); // 📱 판에 안 가린 자리에
    if (m) { view.setFocus(m); win.fresh = false; return; }
    const side = innerWidth < 760 ? 0.1 : C.side; // 창을 피해 캐릭터를 화면 왼쪽으로: 보는 점을 카메라 오른쪽(uz, -ux)으로
    const lx = p[0] + uz * side, lz = p[1] - ux * side;
    view.setFocus({ pos: [lx + ux * C.r, gy + C.y, lz + uz * C.r], look: [lx, gy + C.lookY, lz] });
  } else if (scr === 'rank') view.setFocus(winCam('rank'));
  else if (photo) view.setFocus(photo);
  else { view.setFocus(null); win.look = ''; }
  win.fresh = false;
}
