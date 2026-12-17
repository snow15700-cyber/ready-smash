// 📖 튜토리얼 창 (docs/dev/tutorial.md) — 예전 '치는 방법' 창(#howto)을 키움
//  위에 탭 6개: 🌱 처음 시작 · 🚶 광장 이동 · 🏓 탁구 · 🎣 낚시 · 🐋 대어잡이 · 🚗 09시. 처음 열면 광장 이동(처음 온 사람에게 한 번 저절로 — screen.js HOWTO_KEY)
//  휴대폰(IS_MOBILE)은 마우스 대신 손가락 말로. 서버·네트워크 없음
//  탁구 탭 그림 = CSS 애니메이션 한 개(마우스가 위로 올라가는 중에 딸깍 → 지나간 자리가 글자 고르듯 파랗게)
import { $, IS_MOBILE } from './state.js';

const M = IS_MOBILE;
const TABS = [
  { // 🌱 처음 시작 (HANDOVER E-07, 12/10) — 로그인·PIN·손님·탁구 시작·코인·뽑기·미션·칭호
    tab: '🌱 처음 시작',
    title: '🌱 처음 오셨나요?',
    pic: '',
    items: [
      '<b>닉네임 + 숫자 4자리 PIN</b>으로 로그인해요. 처음 쓰는 닉네임이면 그대로 가입돼요',
      '🔒 <b>PIN은 꼭 기억</b>해 두세요. 잊으면 로그인 화면 아래 <b>문의</b>로 알려 주세요',
      '👤 <b>손님</b>은 닉네임만 쓰고 바로 놀 수 있지만, 전적·코인·물고기가 <b>저장되지 않아요</b>',
      M ? '🏓 휴대폰은 광장의 🍞 <b>김제빵</b>이랑 탁구를 쳐요 (사람 대결은 PC에서)'
        : '🏓 광장의 <b>탁구대를 클릭해서 자리에 서면</b>, 친구가 맞은편에 설 때 경기가 시작돼요. 혼자면 🍞 <b>김제빵</b>, 상대를 찾으려면 왼쪽 위 <b>⚡ 빠른 매치</b>',
      '🪙 <b>코인</b>은 탁구(이기면 더!)·<b>오늘의 미션</b>(오른쪽 위, 매일 3개)·업적, 그리고 낚은 물고기를 <b>횟집</b>에 팔아서 모아요',
      '🎁 코인으로 <b>뽑기방</b>에서 탁구채·옷·탁구공 등을 뽑고, <b>옷장</b>에서 갈아입어요. 꾸미기는 <b>모습만</b> 바뀌고 실력에는 영향이 없어요',
      '🏆 업적을 깨면 <b>칭호</b>가 생겨서 이름 옆에 달 수 있어요',
    ],
  },
  {
    tab: '🚶 광장 이동',
    title: '🚶 광장에서 걸어 다니기',
    pic: 'walk',
    items: M ? [
      '가고 싶은 <b>바닥을 톡</b> 누르면 그곳까지 걸어가요',
      '건물·탁구대·물건을 누르면 <b>그 앞까지</b> 걸어가요',
      '<b>한 손가락으로 끌면</b> 화면이 빙글 돌아요',
      '<b>두 손가락</b>을 벌리면 가까이, 오므리면 멀리 봐요',
      '<b>끝까지 벌리면</b> <b>👁️ 1인칭</b>(내 눈으로 보기)이 돼요. 오므리면 다시 3인칭 (위쪽 👁️ 버튼으로도 바꿔요)',
    ] : [
      '가고 싶은 <b>바닥을 클릭</b>하면 그곳까지 걸어가요',
      '건물·탁구대·물건을 클릭하면 <b>그 앞까지</b> 걸어가요',
      '키보드로도 걸어요: <b>W</b> 앞으로 · <b>S</b> 뒤로 · <b>A / D</b> 왼쪽·오른쪽으로 돌기 (방향키도 돼요)',
      '<b>마우스 버튼(왼쪽·오른쪽)을 누른 채 끌면</b> 화면이 빙글 돌아요',
      '<b>마우스 휠</b>을 굴리면 가까이 / 멀리 봐요',
      '휠을 <b>끝까지 굴려 가까이</b> 가면 <b>👁️ 1인칭</b>(내 눈으로 보기)이 돼요. 반대로 굴리면 다시 3인칭 (위쪽 👁️ 버튼으로도 바꿔요)',
    ],
  },
  {
    tab: '🏓 탁구',
    title: '🏓 치는 방법은 딱 하나!',
    pic: 'swing',
    items: M ? [
      '공이 오면 나타나는 <b>링이 작아져서 안쪽 원과 겹칠 때</b>, 손가락을 <b>대자마자 위로 쓱</b> 밀어요 → Perfect!',
      '❌ 미리 대 놓고 나중에 밀기 &nbsp;⭕ <b>타이밍에 톡 대면서 바로 위로</b>',
      '미는 방향(↖ ↑ ↗)으로 공이 날아가요',
      '서브: <b>한 번 톡</b> 하면 공이 떠요 → 떨어질 때 똑같이',
      '캐릭터는 자동으로 움직여요. 밀지 않고 톡만 하면 약한 블록',
      '휴대폰은 🍞 김제빵이랑 칠 수 있어요 (사람 대결은 PC에서)',
    ] : [
      '공이 오면 나타나는 <b>링이 작아져서 안쪽 원과 겹칠 때</b>, 마우스를 <b>위로 밀면서 딸깍</b> 눌러요 → Perfect!',
      '❌ 먼저 누른 채로 위로 밀어 올리기 &nbsp;⭕ <b>위로 미는 도중에 타이밍 맞춰 누르기</b>',
      '<b>글자를 복사할 때 아래에서 위로 드래그</b>하듯이 — 손은 이미 위로 움직이고 있고, 그 사이에 딸깍!',
      '미는 방향(↖ ↑ ↗)으로 공이 날아가요',
      '서브: <b>한 번 클릭</b>하면 공이 떠요 → 떨어질 때 똑같이',
      '캐릭터는 자동으로 움직여요. 밀지 않고 누르기만 하면 약한 블록',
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
    tab: '🐋 대어잡이',
    title: '🐋 다 같이 대어잡이',
    pic: '',
    items: [
      `횟집 옆 방파제의 <b>🚢 배를 ${M ? '누르면' : '클릭하면'}</b> 타요. 2~3명이 같이 (빈자리는 횟집 사장님이 채워요)${M ? '' : ' · ⚡ 빠른 매치로도 모여요'}`,
      `가운데가 <b>내 칸</b>. 내 칸에 원이 오면 <b>줄어드는 원이 가운데 원과 겹칠 때</b> ${M ? '톡' : '클릭(또는 스페이스바)'}!`,
      '<b>🟡 ‘!’</b>는 한 방! Perfect로 맞히면 대어가 한 칸 끌려 올라와요. 정해진 수만큼 맞히면 막 클리어',
      '🔵 <b>파란 원(숫자)</b> = 릴레이, 칸을 옮겨 가며 차례대로 · 🟢 <b>‘영차!’</b> = 다 같이 동시에',
      `🟣 <b>보라 띠</b> = 꾹 누르고 끝 원에서 떼기 · 🔴 <b>빨간 원</b> = 3막 반격, 다 같이 막아요`,
      '막이 끝나면 투표: ⛵ <b>귀항</b>(지금 물고기 챙기기) / 🔥 <b>더블</b>(더 큰 물고기, 실패하면 다 잃어요)',
      '마지막 한 방 뒤 <b>💪 3초 연타!</b> 많이 누를수록 물고기가 커져요',
      '선착장까지 <b>들고 돌아오면</b> 🏆 명예의 전당에 이름이 올라가요',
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
  {
    tab: '📝 빈 문서',
    title: '📝 빈 문서 — 몰래 하는 라이어 게임',
    pic: '',
    items: [
      '⚡ 빠른 매치의 <b>[📝 빈 문서]</b>를 누르면 새 탭에 평범한 문서가 열려요. 필기는 이 브라우저에만 저장돼요',
      `오른쪽 위 회색 글씨 = 지금 <b>몇 명 온라인</b>인지 · 다른 창을 30초 넘게 쓰면 <b>자리 비움</b>`,
      `<b>💬 채팅</b> 칸${M ? '' : '(Esc)'}을 펼치면 방 목록 표 → <b>라이어게임 (1)·(2)</b> 중 하나에 들어가요. 게임이 없을 땐 자유 채팅`,
      '방에서 모두 <b>☐ 레디</b>를 누르면 5초 뒤 시작(3~8명) · 하기 싫으면 [관전하기] · 자리 비움 1분이면 저절로 관전',
      '모두 같은 제시어를 받는데 <b>라이어 한 명만 몰라요</b>. 차례대로 한 줄 설명 → 토론 → 투표! 라이어가 뽑혀도 제시어를 맞히면 라이어 승',
      '🪙 참가만 해도 코인, 이기면 더 · 참가는 로그인해야 해요(손님은 구경)',
    ],
  },
];

// 탁구 탭 그림: 마우스(휴대폰은 손가락)가 아래에서 위로 올라가는 중에 딸깍 → 지나간 자리가 글자 고르듯 파랗게 (CSS만, tu-sw-*)
const SWING = `<div class="tu-sw">
  <div class="tu-sw-stage" aria-hidden="true">
    <i class="tu-sw-sel"></i><i class="tu-sw-dot"></i><span class="tu-sw-pop">${M ? '톡!' : '딸깍!'}</span>
    <div class="tu-sw-ptr">${M ? '<span class="tu-sw-finger">☝️</span>' : '<svg viewBox="0 0 24 34" aria-hidden="true"><rect x="1.5" y="1.5" width="21" height="31" rx="10.5" fill="#fff" stroke="#2b2a33" stroke-width="2"/><path class="tu-sw-btn" d="M12 2.5v11H2.5v-1.5A9.5 9.5 0 0 1 12 2.5z" fill="#cfd6e0"/><path d="M2.5 13.5h19M12 2.5v11" stroke="#2b2a33" stroke-width="1.6"/></svg>'}</div>
  </div>
  <p><b>타이밍에 맞춰<br />위로 밀면서 ${M ? '톡' : '누르기'}</b><small>${M ? '대자마자 바로 위로 쓱' : '글자 복사할 때 아래→위로 드래그하듯'}</small></p>
</div>
<div class="dirs"><span>↖<small>왼쪽으로</small></span><span>↑<small>가운데로</small></span><span>↗<small>오른쪽으로</small></span></div>`;

let cur = 0;
const box = $('howto');
const inner = box.querySelector('.howto');
inner.classList.add('tu');
inner.querySelector('.tu-tabs').innerHTML = TABS.map((t, i) => `<button type="button" data-i="${i}">${t.tab}</button>`).join('');
inner.querySelector('.tu-body').innerHTML = `
  <b class="howto-title tu-title"></b>
  <div class="tu-pic"></div>
  <ul class="tu-list"></ul>
  <p class="note tu-ear">🎧 이어폰을 끼고 즐겨 보세요</p>`;

export function showTutorialTab(i = 0) {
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
  if (b) showTutorialTab(+b.dataset.i);
});
showTutorialTab(0);

// 튜토리얼 열기 (tab: 0 처음 시작 · 1 광장 이동 · 2 탁구 · 3 낚시 · 4 대어잡이 · 5 09시 · 6 빈 문서)
export function openTutorial(tab = 0) {
  showTutorialTab(tab);
  box.classList.remove('hidden');
}
