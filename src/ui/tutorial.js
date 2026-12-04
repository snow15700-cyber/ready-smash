// 📖 튜토리얼 창 (docs/dev/tutorial.md) — 예전 '치는 방법' 창(#howto)을 키움
//  위에 탭 4개: 🚶 광장 이동 · 🏓 탁구 · 🎣 낚시 · 🚗 09시. 처음 열면 광장 이동(처음 온 사람에게 한 번 저절로 — screen.js HOWTO_KEY)
//  휴대폰(IS_MOBILE)은 마우스 대신 손가락 말로. 글만 있음(서버·네트워크 없음)
//  1단계: 창 틀 + 글. 움직이는 그림은 2·3단계에서 각 탭의 .tu-pic 자리에
import { $, IS_MOBILE } from './state.js';

const M = IS_MOBILE;
const TABS = [
  {
    tab: '🚶 광장 이동',
    title: '🚶 광장에서 걸어 다니기',
    pic: 'walk',
    items: M ? [
      '가고 싶은 <b>바닥을 톡</b> 누르면 그곳까지 걸어가요',
      '건물·탁구대·물건을 누르면 <b>그 앞까지</b> 걸어가요',
      '<b>한 손가락으로 끌면</b> 화면이 빙글 돌아요',
      '<b>두 손가락</b>을 벌리면 가까이, 오므리면 멀리 봐요',
    ] : [
      '가고 싶은 <b>바닥을 클릭</b>하면 그곳까지 걸어가요',
      '건물·탁구대·물건을 클릭하면 <b>그 앞까지</b> 걸어가요',
      '<b>오른쪽 버튼을 누른 채 끌면</b> 화면이 빙글 돌아요',
      '<b>마우스 휠</b>을 굴리면 가까이 / 멀리 봐요',
    ],
  },
  {
    tab: '🏓 탁구',
    title: '🏓 치는 방법은 딱 하나!',
    pic: 'swing',
    items: [
      `공이 오면 나타나는 <b>링이 작아져서 안쪽 원과 겹칠 때</b> ${M ? '손가락으로' : '마우스로'} 밀면 Perfect!`,
      `서브: <b>한 번 ${M ? '톡' : '클릭'}</b>하면 공이 떠요 → 떨어질 때 똑같이 밀기`,
      '캐릭터는 자동으로 움직여요. 밀지 않고 누르기만 하면 약한 블록',
      ...(M ? ['휴대폰은 🍞 김제빵이랑 칠 수 있어요 (사람 대결은 PC에서)'] : []),
    ],
  },
  {
    tab: '🎣 낚시',
    title: '🎣 이렇게 낚아요',
    pic: 'fish',
    items: [
      '전망대 옆 계단으로 선착장에 내려가 <b>나무 판 위</b>에 서면 <b>🎣 낚시하기</b> 버튼이 나와요',
      `<b>${M ? '화면을 꾹' : '화면(또는 스페이스바)을 꾹'} 누르면</b> 힘을 모아요. 오래 누를수록 멀리, <b>떼면 던져요</b>`,
      `누른 채 좌우로 밀면 그쪽으로 던져요${M ? '' : ' (스페이스바는 ← →)'}`,
      '찌가 <b>톡톡</b> 움직이는 건 가짜예요. 꾹 참기!',
      '찌가 <b>쑥 들어가고 ‘!’</b>가 뜨면 바로 눌러서 당겨요',
      '걸리면 리듬 타임 🎵 <b>줄어드는 원이 가운데 원과 겹칠 때</b> 눌러요',
    ],
  },
  {
    tab: '🚗 09시',
    title: '🚗 09시까지 출근하세요',
    pic: 'car',
    items: [
      '광장 서쪽 밖 <b>🚗 주차 빌딩</b>을 누르면 출근길 게임이 열려요',
      M ? '화면 아래 <b>◀ ▶ 버튼</b>으로 차선을 바꿔요' : '<b>← → 방향키</b>로 차선을 바꿔요',
      M ? '<b>JUMP 버튼</b>으로 다른 차를 뛰어넘어요 (한 판에 쓸 수 있는 수가 정해져 있어요)' : '<b>스페이스바</b>로 다른 차를 뛰어넘어요 (한 판에 쓸 수 있는 수가 정해져 있어요)',
      `⏳ 타임 컨트롤러 차는 점프 대신 <b>시간이 느려져요</b>${M ? ' (SLOW 버튼)' : ''}`,
      '다른 차에 부딪히지 않고 끝까지 가면 클리어! 클리어하면 🔁 무한모드가 열려요',
    ],
  },
];

// 탁구 탭 위: 예전 '치는 방법' 창의 마우스 그림 그대로 (2단계에서 누르기가 잘 보이는 그림으로 바꿈)
const SWING = `<div class="swing-demo">
  <div class="mouse">${M ? '☝️' : '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="3" width="12" height="18" rx="6"/><path d="M12 7v4"/></svg>'}<span class="drag">⬆</span></div>
  <p><b>${M ? '손가락을 댄 채로' : '마우스를 누른 채로'}<br />위로 쓱 밀어 올리기</b></p>
</div>
<div class="dirs"><span>↖<small>왼쪽으로</small></span><span>↑<small>가운데로</small></span><span>↗<small>오른쪽으로</small></span></div>`;

let cur = 0;
const box = $('howto');
box.querySelector('.howto').classList.add('tu');
box.querySelector('.howto').innerHTML = `
  <div class="tu-tabs">${TABS.map((t, i) => `<button type="button" data-i="${i}">${t.tab}</button>`).join('')}</div>
  <div class="tu-body">
    <b class="howto-title tu-title"></b>
    <div class="tu-pic"></div>
    <ul class="tu-list"></ul>
    <p class="note tu-ear">🎧 이어폰을 끼고 즐겨 보세요</p>
  </div>
  <button id="btn-howto-close" class="big">알겠어요!</button>`;

function showTab(i) {
  cur = i;
  const t = TABS[i];
  box.querySelectorAll('.tu-tabs button').forEach((b, j) => b.classList.toggle('on', j === i));
  box.querySelector('.tu-title').textContent = t.title;
  box.querySelector('.tu-pic').innerHTML = t.pic === 'swing' ? SWING : '';
  box.querySelector('.tu-list').innerHTML = t.items.map((s) => `<li>${s}</li>`).join('');
  box.querySelector('.tu-ear').classList.toggle('hidden', t.pic !== 'swing');
  box.querySelector('.tu-body').scrollTop = 0;
}
box.querySelector('.tu-tabs').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) showTab(+b.dataset.i);
});
showTab(0);

// 튜토리얼 열기 (tab: 0 광장 이동 · 1 탁구 · 2 낚시 · 3 09시)
export function openTutorial(tab = 0) {
  showTab(tab);
  box.classList.remove('hidden');
}
export const tutorialTab = () => cur;
