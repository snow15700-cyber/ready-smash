import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

// 여러 페이지: 게임(index.html) + 몸 꾸미기 시안(outfits.html) + 탁구공 시안(balls.html) + 탁구대 시안(tables.html) + 머리 꾸미기 시안(hats.html) + 뽑기 시안(gacha.html) + 경기장 거품 효과 시안(bubble.html) + 광장 새 디자인 시안(campus.html) + 낚시 손맛 시안(fishing.html)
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

export default defineConfig({
  plugins: [until09Dev],
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        outfits: fileURLToPath(new URL('./outfits.html', import.meta.url)),
        balls: fileURLToPath(new URL('./balls.html', import.meta.url)),
        tables: fileURLToPath(new URL('./tables.html', import.meta.url)),
        hats: fileURLToPath(new URL('./hats.html', import.meta.url)),
        gacha: fileURLToPath(new URL('./gacha.html', import.meta.url)),
        bubble: fileURLToPath(new URL('./bubble.html', import.meta.url)),
        campus: fileURLToPath(new URL('./campus.html', import.meta.url)), // 광장 새 디자인 시안 (경주캠퍼스 느낌, plaza.md 20장)
        fishing: fileURLToPath(new URL('./fishing.html', import.meta.url)), // 낚시 손맛 시안 (fishing.md 6장 1단계)
        fishModels: fileURLToPath(new URL('./fish-models.html', import.meta.url)), // 물고기 모형 스타일 시안 (fishing.md 9장)
        beatFriends: fileURLToPath(new URL('./beat-friends.html', import.meta.url)), // 자리마다 박자 친구들 시안 (fishing.md 13-3)
        props: fileURLToPath(new URL('./props.html', import.meta.url)), // 광장 물건 상호작용 시안 (plaza.md 10장 ①)
        look: fileURLToPath(new URL('./look.html', import.meta.url)), // 물건 4개 새 모습 비교 (plaza.md 8장 🎨)
        parking: fileURLToPath(new URL('./parking.html', import.meta.url)), // 🚗 광장 주차장 시안 (docs/dev/commute.md 3장)
        cats: fileURLToPath(new URL('./cats.html', import.meta.url)), // 고양이 모형 시안 (docs/dev/cats.md 2단계)
        hands: fileURLToPath(new URL('./hands.html', import.meta.url)), // 떠 있는 손 시안 (docs/dev/hands.md 1단계)
        driver: fileURLToPath(new URL('./driver.html', import.meta.url)), // 09시 차에 내 캐릭터 태우기 시안 (docs/dev/commute/driver.md 1단계)
        emotes: fileURLToPath(new URL('./emotes.html', import.meta.url)), // 감정표현 시안 (docs/dev/emotes.md 1단계)
        vfx: fileURLToPath(new URL('./vfx.html', import.meta.url)), // ✨ 특수효과 '지금 vs 바꾼 것' 비교 (docs/dev/vfx.md 3장)
        vfxKit: fileURLToPath(new URL('./vfx-kit.html', import.meta.url)), // ✨ 특수효과 도구 12개 시안 (docs/dev/vfx.md 2장)
        bigfishModels: fileURLToPath(new URL('./bigfish-models.html', import.meta.url)), // 🐋 대어잡이 보상 물고기 모형 시안 (docs/dev/bigfish.md 2a)
        bigfish: fileURLToPath(new URL('./bigfish.html', import.meta.url)), // 🐋 다 같이 대어잡이 1단계 시안 (docs/dev/bigfish.md 7장)
        rtcTest: fileURLToPath(new URL('./rtc-test.html', import.meta.url)), // 와이파이 연결 속도 측정 (WebRTC 시험)
      },
      // three.js는 자주 안 바뀌므로 따로 묶어 두면 게임만 고쳐 올렸을 때 브라우저가 three를 다시 안 받는다
      output: {
        manualChunks(id) { if (id.includes('node_modules/three/')) return 'three'; },
      },
    },
  },
});
