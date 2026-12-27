import { defineConfig } from 'vite';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// 여러 페이지: 게임(index.html) + 대어잡이(bigfish.html) + 썸네일 생성용(outfits.html) + 낚시 점검용(fishing.html)
// '09시까지 출근하세요'(public/until09/, docs/dev/commute.md): 개발 서버에서도 /until09 · /until09/ 가 그 게임의 index.html을 열게
// (배포는 Vercel이 폴더의 index.html을 알아서 열고, /until09 → /until09/ 는 vercel.json redirects)
const until09Dev = {
  name: 'until09-dev',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const [path, qs] = req.url.split('?');
      if (path === '/until09') { res.statusCode = 302; res.setHeader('Location', '/until09/' + (qs ? '?' + qs : '')); return res.end(); }
      if (path === '/until09/') req.url = '/until09/index.html' + (qs ? '?' + qs : '');
      next();
    });
  },
};

// 렉 찾기 기록(?fps=1)에 적히는 버전: 커밋 앞 7자 + 만든 시각 (git 명령이 없는 PC도 되게 파일을 바로 읽음)
function buildName() {
  let id = process.env.VERCEL_GIT_COMMIT_SHA || '';
  try {
    const git = (f) => fileURLToPath(new URL(`./.git/${f}`, import.meta.url)), head = readFileSync(git('HEAD'), 'utf8').trim(), ref = head.startsWith('ref: ') && head.slice(5);
    if (!id) id = !ref ? head : existsSync(git(ref)) ? readFileSync(git(ref), 'utf8') : readFileSync(git('packed-refs'), 'utf8').split('\n').find((l) => l.endsWith(` ${ref}`)) || '';
  } catch { /* 압축으로 받은 폴더 */ }
  return `${id.slice(0, 7) || '?'} · ${new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })} 만듦`;
}

export default defineConfig({
  define: { __BUILD__: JSON.stringify(buildName()) },
  plugins: [until09Dev],
  build: {
    // 지원 브라우저를 적어 둠 (HANDOVER E-12) — Vite 8 기본값과 같음: 크롬·엣지 111+, 파이어폭스 114+, 사파리·아이폰 16.4+ (2023년 봄 이후)
    target: ['chrome111', 'edge111', 'firefox114', 'safari16.4', 'ios16.4'],
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        bigfish: fileURLToPath(new URL('./bigfish.html', import.meta.url)),
        outfits: fileURLToPath(new URL('./outfits.html', import.meta.url)), // scripts/make-thumbs.cjs 썸네일 생성용
        fishing: fileURLToPath(new URL('./fishing.html', import.meta.url)), // scripts/check.cjs 낚시·횟집 점검용
        wishmap: fileURLToPath(new URL('./wishmap.html', import.meta.url)), // 🕸️ 소원 마인드맵 시안 (docs/dev/xmas.md)
        entryMock: fileURLToPath(new URL('./entry-mock.html', import.meta.url)), // 🚪 접속 화면 새 디자인 시안: 광장용·집용 (docs/dev/entry.md)
        gachaMock: fileURLToPath(new URL('./gacha-mock.html', import.meta.url)), // 뽑기 화면 연습 페이지: 가챠샵 (docs/dev/gacha-shop.md)
        villageMock: fileURLToPath(new URL('./village-mock.html', import.meta.url)), // ❄️ 겨울 마을 1단계 시안 (docs/dev/village.md)
        islandMock: fileURLToPath(new URL('./island-mock.html', import.meta.url)), // 🏝️ 새 광장 섬 배치 3안 시안 (docs/dev/plaza/redesign.md)
        homeMock: fileURLToPath(new URL('./home-mock.html', import.meta.url)), // 🏠 내 집 0단계 시안 (docs/dev/home.md)
        homeWalls: fileURLToPath(new URL('./home-walls-mock.html', import.meta.url)), // 🧱 내 집 벽 다 메우기 + 카메라 쪽 벽 3안 시안 (docs/dev/home.md 9장)
        memoMock: fileURLToPath(new URL('./memo-mock.html', import.meta.url)), // 📝 필기 노트 미니게임 0단계 시안 (docs/dev/memo.md)
        memoWorld: fileURLToPath(new URL('./memo-world-mock.html', import.meta.url)), // 📝 필기 노트 대개편 0단계 시안 (docs/dev/memo.md 9장)
        teleMock: fileURLToPath(new URL('./tele-mock.html', import.meta.url)), // 🎨 빈 문서 텔레스트레이션 0단계 시안 (docs/dev/tele.md)
        chatMock: fileURLToPath(new URL('./chat-mock.html', import.meta.url)), // 💬 채팅 새로 짜기 0단계 시안 (docs/dev/chat.md)
        homeEnter: fileURLToPath(new URL('./home-enter-mock.html', import.meta.url)), // 🏠 내 집 들어가기 화면 3안 시안 (docs/dev/home.md 2단계)
        fishShopMock: fileURLToPath(new URL('./fish-shop-mock.html', import.meta.url)), // 🍣 횟집 판매창 재디자인 0단계 시안 (docs/dev/fishing/market.md 7-1)
        fishItems: fileURLToPath(new URL('./fish-items.html', import.meta.url)), // 🎣 낚싯대·찌 아이템 0단계 시안 (docs/dev/fishing/items.md)
        turnMock: fileURLToPath(new URL('./turn-mock.html', import.meta.url)), // 🟨 내 차례 · 🟥 찬스볼 경고 테두리 0단계 시안 (docs/dev/modes.md 1장)
        glbMock: fileURLToPath(new URL('./glb-mock.html', import.meta.url)), // 📦 코드 모형 ↔ 무료 GLB 비교 시안 (docs/dev/glb.md)
        songMock: fileURLToPath(new URL('./song-mock.html', import.meta.url)), // 🎼 심해 합주 1단계 노래 시안 (docs/dev/bigfish-song.md)
        swordMock: fileURLToPath(new URL('./sword-mock.html', import.meta.url)), // ⚔️ 검 강화 1단계 시안 (docs/dev/sword.md)
        carupMock: fileURLToPath(new URL('./carup-mock.html', import.meta.url)), // 🚗 자동차 강화 1단계 시안 (docs/dev/carup.md)
        carfxMock: fileURLToPath(new URL('./carfx-mock.html', import.meta.url)), // ❄️ 달릴 때 효과 지금 vs 바꾼 것 (docs/dev/carup.md 3-3)
        carupForgeMock: fileURLToPath(new URL('./carup-forge-mock.html', import.meta.url)), // 🏝️ 자동차 강화 2단계 전시대·연출 시안 (docs/dev/carup.md)
        mapMock: fileURLToPath(new URL('./map-mock.html', import.meta.url)), // 🗺️ 지도 조감도 시안 (docs/dev/map.md)
        npcMock: fileURLToPath(new URL('./npc-mock.html', import.meta.url)), // 🧭 숨은 단골들 0단계 시안 (docs/dev/npc.md)
        museumMock: fileURLToPath(new URL('./museum-mock.html', import.meta.url)), // 🏛️ 역사관 1단계 시안 (docs/dev/museum.md)
        memo: fileURLToPath(new URL('./memo.html', import.meta.url)), // 📝 필기 노트(수업 중 미니게임) — docs/dev/memo.md
        mythEmoteMock: fileURLToPath(new URL('./myth-emote-mock.html', import.meta.url)), // 🔴 신화급 감정표현 시안 (docs/dev/emotes-myth.md)
        admin: fileURLToPath(new URL('./admin.html', import.meta.url)), // 🛠️ 관리자 화면 (src/admin/, HANDOVER A-01·A-07)
      },
      // three.js는 자주 안 바뀌므로 따로 묶어 두면 게임만 고쳐 올렸을 때 브라우저가 three를 다시 안 받는다
      output: {
        manualChunks(id) { if (id.includes('node_modules/three/')) return 'three'; },
      },
    },
  },
});
