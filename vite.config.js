import { defineConfig } from 'vite';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { aiLocal } from './scripts/ai-local.mjs'; // 💬 내 PC에서 주민 AI
import { soloBuild } from './scripts/solo-build.mjs'; // 🏓 탁구 입구만 가볍게 따로 묶기
import museum from './scripts/museum-count.cjs'; // 🏛️ 역사관 6번 방 종이 더미 숫자

// 여러 페이지: 게임(index.html) + 대어잡이(bigfish.html) + 썸네일 생성용(outfits.html) + 낚시 점검용(fishing.html)
// '09시까지 출근하세요'(public/until09/, docs/dev/commute.md): 개발 서버에서도 /until09 · /until09/ 가 그 게임의 index.html을 열게
// (배포는 Vercel이 폴더의 index.html을 알아서 열고, /until09 → /until09/ 는 vercel.json redirects)
const until09Dev = {
  name: 'until09-dev',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const [path, qs] = req.url.split('?');
      if (path === '/until09') { res.statusCode = 302; res.setHeader('Location', '/until09/' + (qs ? '?' + qs : '')); return res.end(); }
      if (path === '/until09-direct.js') req.url = '/src/games/commute/direct.js'; // 09시를 바로 열 때 서버 잇기 (commute/launch.md)
      if (path === '/pingpong') { res.statusCode = 302; res.setHeader('Location', '/pingpong/' + (qs ? '?' + qs : '')); return res.end(); } // 🏓 탁구만 여는 입구
      if (path === '/pingpong/') req.url = '/index.html' + (qs ? '?' + qs : '');
      if (path === '/until09/') req.url = '/until09/index.html' + (qs ? '?' + qs : '');
      next();
    });
  },
};

// 배포할 때만: 09시 첫 화면의 js 40여 개·css 7개를 파일 하나씩으로 묶음 → 한 번 열 때 서버 요청이 60번쯤 → 10번쯤 (commute/launch.md, Vercel 무료 = 한 달 100만 번)
//  · js는 이어 붙이지 않고 '글'로 담아 원래 순서대로 <script>를 하나씩 만들어 실행 → 파일이 따로일 때와 똑같이 돎(전역 변수·오류가 난 파일만 멈춤·오류에 원래 파일 이름)
//  · 묶음 이름에 내용 번호가 붙어서 오래 저장해도 됨(vercel.json) · 원래 파일도 dist에 그대로 남음
const until09Pack = {
  name: 'until09-pack',
  apply: 'build',
  configResolved(c) { until09Pack.out = resolve(c.root, c.build.outDir, 'until09') + '/'; },
  closeBundle() {
    const dir = until09Pack.out;
    if (!existsSync(dir + 'index.html')) return;
    let html = readFileSync(dir + 'index.html', 'utf8').replace(/\r\n/g, '\n'); // 윈도우에서 받으면 줄 끝이 CRLF라 아래 찾기가 안 맞음
    const put = (name, ext, text) => { const f = `${ext}/${name}-${createHash('sha256').update(text).digest('hex').slice(0, 10)}.${ext}`; writeFileSync(dir + f, text); return f; };
    const pack = (re, make) => { // 이어진 줄들을 첫 줄 자리의 하나로
      const files = [...html.matchAll(re)].map((m) => m[1]);
      if (files.length < 2) throw new Error('09시 묶기: index.html 모양이 바뀌었어요 ' + re);
      const tag = make(files); let first = true;
      html = html.replace(re, () => (first ? ((first = false), tag) : ''));
    };
    pack(/<script src="(js\/[\w-]+\.js)"><\/script>\n/g, (files) => {
      const src = files.map((f) => JSON.stringify(readFileSync(dir + f, 'utf8') + `\n//# sourceURL=${f}`));
      return `<script src="${put('all', 'js', `[\n${src.join(',\n')}\n].forEach(function (t) { var s = document.createElement('script'); s.text = t; document.body.appendChild(s); });\n`)}"></script>\n`;
    });
    pack(/ *<link rel="stylesheet" href="(css\/[\w-]+\.css)">\n/g, (files) => `    <link rel="stylesheet" href="${put('all', 'css', files.map((f) => readFileSync(dir + f, 'utf8')).join('\n'))}">\n`);
    writeFileSync(dir + 'index.html', html);
  },
};

// 🏓 탁구만 여는 입구 (docs/dev/pingpong-solo.md): 같은 게임을 /pingpong/ 주소로도 — 광장을 뺀 가벼운 묶음(scripts/solo-build.mjs)의 index.html에 제목·소개 글만 바꿔서
const pingpongPage = {
  name: 'pingpong-page',
  apply: 'build',
  configResolved(c) { pingpongPage.out = resolve(c.root, c.build.outDir); pingpongPage.root = c.root; },
  async closeBundle() {
    const dir = pingpongPage.out;
    if (!existsSync(dir + '/index.html')) return;
    const T = '준비하시고, 스매시! 탁구', D = '김제빵에게 배우고 바로 겨루는 3D 탁구예요. 설치 없이 휴대폰에서도 컴퓨터에서도 쳐요.';
    const html = (await soloBuild({ root: pingpongPage.root, out: dir, define, target, inline })).replace(/<title>[^<]*/, `<title>${T}`)
      .replace(/(<meta (?:property|name)="(?:og:|twitter:)title" content=")[^"]*/g, `$1${T}`)
      .replace(/(<meta (?:property|name)="(?:og:|twitter:)?description" content=")[^"]*/g, `$1${D}`)
      .replace(/(<link rel="canonical" href="|<meta property="og:url" content=")(https:\/\/[^"]*\/)"/g, '$1$2pingpong/"')
      .replace(/ *<link rel="manifest"[^>]*>\n?/, ''); // 앱 설치는 광장 게임 것
    if (!html.includes(`<title>${T}`) || html.split(D).length !== 4 || html.split('/pingpong/"').length !== 3) throw new Error('탁구 입구: index.html 머리 모양이 바뀌었어요');
    mkdirSync(dir + '/pingpong', { recursive: true });
    writeFileSync(dir + '/pingpong/index.html', html);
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

const page = (f) => fileURLToPath(new URL(`./${f}`, import.meta.url));
// 본 배포(VERCEL_ENV=production) 또는 VITE_HIDE_MOCKS=1 빌드에서는 시안·점검 페이지를 빼고
// 실제 게임·관리자 4개(index·bigfish·memo·admin)만 dist/에 넣는다. (개발 서버·test 미리보기·CI 점검은 전부 유지)
const hideMocks = process.env.VERCEL_ENV === 'production' || process.env.VITE_HIDE_MOCKS === '1';

const prodInputs = {
  main: page('index.html'),
  bigfish: page('bigfish.html'),
  memo: page('memo.html'), // 📝 필기 노트(수업 중 미니게임) — docs/dev/memo.md
  'until09-direct': page('src/games/commute/direct.js'), // 09시 주소로 바로 열 때 서버 잇기 → /until09-direct.js (아래 entryFileNames)
  admin: page('admin.html'), // 🛠️ 관리자 화면 (src/admin/, HANDOVER A-01·A-07)
};

const devMockInputs = {
  outfits: page('outfits.html'), // scripts/make-thumbs.cjs 썸네일 생성용
  fishing: page('fishing.html'), // scripts/check.cjs 낚시·횟집 점검용
  wishmap: page('wishmap.html'), // 🕸️ 소원 마인드맵 시안 (docs/dev/xmas.md)
  doorMock: page('door-mock.html'), // 🚪 경기장 문 시안: 경기 시작·끝·관전 (docs/dev/cutscene.md 4-6장)
  travelMock: page('travel-mock.html'), // 🏓 경기장으로 넘어가기 시안: 탁구대로 이어지기·불 꺼짐·지금 문 (docs/dev/cutscene.md 4-6장)
  starMock: page('star-mock.html'), // 🌟 소원 별자리 관측대 3안 시안 (docs/dev/stars.md)
  entryMock: page('entry-mock.html'), // 🚪 접속 화면 새 디자인 시안: 광장용·집용 (docs/dev/entry.md)
  gachaMock: page('gacha-mock.html'), // 뽑기 화면 연습 페이지: 가챠샵 (docs/dev/gacha-shop.md)
  villageMock: page('village-mock.html'), // ❄️ 겨울 마을 1단계 시안 (docs/dev/village.md)
  tipsMock: page('tips-mock.html'), // 📖 팁 구조물 3안 시안 (docs/dev/tips.md)
  islandMock: page('island-mock.html'), // 🏝️ 새 광장 섬 배치 3안 시안 (docs/dev/plaza/redesign.md)
  homeMock: page('home-mock.html'), // 🏠 내 집 0단계 시안 (docs/dev/home.md)
  homeWalls: page('home-walls-mock.html'), // 🧱 내 집 벽 다 메우기 + 카메라 쪽 벽 3안 시안 (docs/dev/home.md 9장)
  memoMock: page('memo-mock.html'), // 📝 필기 노트 미니게임 0단계 시안 (docs/dev/memo.md)
  memoWorld: page('memo-world-mock.html'), // 📝 필기 노트 대개편 0단계 시안 (docs/dev/memo.md 9장)
  teleMock: page('tele-mock.html'), // 🎨 빈 문서 텔레스트레이션 0단계 시안 (docs/dev/tele.md)
  chatMock: page('chat-mock.html'), // 💬 채팅 새로 짜기 0단계 시안 (docs/dev/chat.md)
  homeEnter: page('home-enter-mock.html'), // 🏠 내 집 들어가기 화면 3안 시안 (docs/dev/home.md 2단계)
  fishShopMock: page('fish-shop-mock.html'), // 🍣 횟집 판매창 재디자인 0단계 시안 (docs/dev/fishing/market.md 7-1)
  fishItems: page('fish-items.html'), // 🎣 낚싯대·찌 아이템 0단계 시안 (docs/dev/fishing/items.md)
  turnMock: page('turn-mock.html'), // 🟨 내 차례 · 🟥 찬스볼 경고 테두리 0단계 시안 (docs/dev/modes.md 1장)
  motionMock: page('motion-mock.html'), // 🦴 몸 움직임(허리) 1단계 시안 (docs/dev/motion.md)
  catLoadMock: page('cat-load-mock.html'), // 🐱 고양이 120마리 부하 시험 (docs/dev/cats.md)
  catMock: page('cat-mock.html'), // 🐱 새 고양이 시안: 지금 ↔ 새 몸 (docs/dev/cats.md)
  glbMock: page('glb-mock.html'), // 📦 코드 모형 ↔ 무료 GLB 비교 시안 (docs/dev/glb.md)
  songMock: page('song-mock.html'), // 🎼 심해 합주 1단계 노래 시안 (docs/dev/bigfish-song.md)
  splashMock: page('splash-mock.html'), // 🌊 낚시 물보라 예전 vs 지금 게임 (docs/dev/fishing/catch.md 4-7)
  bounceMock: page('bounce-mock.html'), // 🏓 탁구 바운드·기본 스매시 예전 vs 지금 게임 (docs/dev/smash.md 6장)
  paddleMock: page('paddle-mock.html'), // ⚔️ 신화 탁구채 시안 (docs/dev/paddle-myth.md)
  smashMock: page('smash-mock.html'), // 🎬 전설 스매시 컷신 모아 보기 (docs/dev/smash.md 4장)
  swordMock: page('sword-mock.html'), // ⚔️ 검 강화 1단계 시안 (docs/dev/sword.md)
  carupMock: page('carup-mock.html'), // 🚗 자동차 강화 1단계 시안 (docs/dev/carup.md)
  carfxMock: page('carfx-mock.html'), // ❄️ 달릴 때 효과 지금 vs 바꾼 것 (docs/dev/carup.md 3-3)
  carupForgeMock: page('carup-forge-mock.html'), // 🏝️ 자동차 강화 2단계 전시대·연출 시안 (docs/dev/carup.md)
  mapMock: page('map-mock.html'), // 🗺️ 지도 조감도 시안 (docs/dev/map.md)
  kimchItems: page('kimch-items.html'), // 🌑 그 차림을 아이템으로 하나씩 보는 시안
  kimchMock: page('kimch-mock.html'), // 🌑 9·10단계 김제빵 새 차림 시안 (docs/dev/kimch-dark.md)
  npcMock: page('npc-mock.html'), // 🧭 숨은 단골들 0단계 시안 (docs/dev/npc.md)
  residentsMock: page('residents-mock.html'), // 🏘️ AI 주민 0단계 시안 (docs/dev/residents.md)
  voiceMock: page('voice-mock.html'), // 🗣️ 주민 말소리 모아 듣기 (docs/dev/residents.md 7-10)
  residentAiMock: page('resident-ai-mock.html'), // 💬 AI 대답 이름 가리고 비교 (docs/dev/residents.md 7-5)
  shopkeepersMock: page('shopkeepers-mock.html'), // 👩‍🍳 일하는 사장님들 1단계 시안 (docs/dev/shopkeepers.md)
  museumMock: page('museum-mock.html'), // 🏛️ 역사관 1단계 시안 (docs/dev/museum.md)
  studyMock: page('study-mock.html'), // 📖 독서실·카페 1단계 시안 (docs/dev/study.md)
  mythicEmotePreview: page('mythic-emote-preview.html'), // 🏆 신화 감정표현 8종 단독 프리뷰
  sightMock: page('sight-mock.html'), // 🔦 경비 시야 빛 시안 (docs/dev/stealth-fishing.md)
  horrorMock: page('horror-mock.html'), // 🕯️ 심야 아파트 공포 로그라이크 1단계 시안 (docs/dev/horror.md)
};

// 지원 브라우저를 적어 둠 (HANDOVER E-12) — Vite 8 기본값과 같음: 크롬·엣지 111+, 파이어폭스 114+, 사파리·아이폰 16.4+ (2023년 봄 이후)
const target = ['chrome111', 'edge111', 'firefox114', 'safari16.4', 'ios16.4'];
// 작은 소리 파일을 코드 안에 글자(data:)로 넣으면 보안 설정(vercel.json connect-src)에 막혀 소리가 안 남 → 늘 파일로
const inline = (f) => (/\.(mp3|ogg|wav)$/.test(f) ? false : undefined);
const define = { __BUILD__: JSON.stringify(buildName()), __MUSEUM_WORK__: JSON.stringify(museum.countNow()) };

export default defineConfig({
  define,
  plugins: [until09Dev, until09Pack, pingpongPage, aiLocal],
  build: {
    target,
    assetsInlineLimit: inline,
    rollupOptions: {
      input: hideMocks ? prodInputs : { ...prodInputs, ...devMockInputs },
      // three.js는 자주 안 바뀌므로 따로 묶어 두면 게임만 고쳐 올렸을 때 브라우저가 three를 다시 안 받는다
      output: {
        // 09시(public/)가 늘 같은 이름으로 부르므로 이것만 이름 고정 (assets/ 밖 = 오래 저장 안 함)
        entryFileNames: (c) => (c.name === 'until09-direct' ? 'until09-direct.js' : 'assets/[name]-[hash].js'),
        manualChunks(id) { if (id.includes('node_modules/three/')) return 'three'; },
      },
    },
  },
});
