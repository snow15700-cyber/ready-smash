// 🏓 탁구 입구 /pingpong/ 를 가볍게 (docs/dev/pingpong-solo.md 9장): 배포할 때 탁구 입구만 따로 한 번 더 묶음
//  · 소스는 그대로 두고, 이 묶음에서만 광장·낚시·집 파일을 빈 것(EMPTY)이나 짧은 것(src/solo/lite/)으로 바꿔 넣음 → 받는 양이 절반
//  · 빈 것 = 원래 파일이 내보내는 이름마다 '아무것도 안 하는 함수'(빈 글자를 돌려줌). 부르는 쪽은 고칠 필요 없음
//  · npm run dev의 /pingpong/ 은 전부 받음. 가벼운 것을 보려면 게임 켜기.bat 또는 npm run build 뒤 npx vite preview
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { build, parseAst } from 'vite';

const LITE = ['ui/plaza', 'ui/plazaBubble', 'arena-plaza', 'ui/quietHud']; // src/solo/lite/<이름>.js 로
const EMPTY = [
  'ui/perfPanel', 'campusFloor', 'campusModels', 'plazaWarm', 'plazaSky', 'games/cats/matchCat', 'games/stealth/night', 'games/residents/friend', 'games/residents/kimChat', 'games/npc/done',
  'ui/breakPill', 'ui/anniv', 'ui/freeGacha', 'ui/firstSteps', 'ui/teamGoal', 'ui/cmdPalette', 'ui/startPlace', 'ui/install', 'ui/myPortrait', 'ui/glow', 'ui/plazaNearE',
  'ui/fishing', 'ui/news3', 'ui/photoCam', 'ui/photoAlbum', 'ui/photoPhone', 'ui/fourcutMaker', 'field/plazaField', 'field/villageField',
  'xmas/wishes', 'xmas/snowball', 'xmas/advent', 'xmas/missionsWatch', 'xmas/teaser', 'xmas/news', 'xmas/carol',
  'games/cats/plazaCats', 'games/props/plazaProps', 'games/props/clockBakery', 'games/props/sights', 'games/commute/plazaCommute', 'games/carup/plazaCarup', 'games/island/plazaRide',
  'games/home/plazaRealty', 'games/home/garageSign', 'games/home/plazaFurn', 'games/home/plazaHome', 'games/home/homeView', 'games/stealth/plazaStealth', 'games/stealth/lure', 'games/guards/plazaGuards',
  'games/residents/plazaResidents', 'games/study/plazaStudy', 'games/museum/plazaMuseum', 'games/stars/plazaStars', 'games/tips/plazaTips', 'games/npc/plazaNpc',
  'games/bigfish/plazaBoat', 'games/bigfish/plazaCrew',
];

const names = (code) => parseAst(code).body.flatMap((n) => (n.type === 'ExportDefaultDeclaration' ? ['default'] : n.type !== 'ExportNamedDeclaration' ? []
  : n.declaration ? (n.declaration.declarations ? n.declaration.declarations.map((d) => d.id.name) : [n.declaration.id.name]) : n.specifiers.map((s) => s.exported.name)));
function swap(root) {
  const src = resolve(root, 'src') + '/', clean = (id) => id.split('?')[0].replace(/\\/g, '/');
  const S = src.replace(/\\/g, '/'), lite = new Map(LITE.map((k) => [`${S}${k}.js`, `${S}solo/lite/${k.split('/').pop()}.js`])), empty = new Set(EMPTY.map((k) => `${S}${k}.js`));
  for (const f of [...lite.keys(), ...lite.values(), ...empty]) if (!existsSync(f)) throw new Error(`탁구 입구 묶기: ${f} 파일이 없어요 (이름이 바뀌었으면 scripts/solo-build.mjs도)`);
  return {
    name: 'solo-swap', enforce: 'pre',
    async resolveId(id, from, o) {
      if (!from || clean(from).startsWith(`${S}solo/lite/`)) return null;
      const r = await this.resolve(id, from, { ...o, skipSelf: true });
      return r && lite.get(clean(r.id)) ? lite.get(clean(r.id)) : r;
    },
    load(id) {
      const f = clean(id);
      if (f === `${S}solo/flag.js`) return "export const SOLO = true;\ndocument.documentElement.classList.add('solo');\n";
      if (!empty.has(f)) return null;
      return `const no = () => '';\n${names(readFileSync(f, 'utf8')).map((n) => (n === 'default' ? 'export default no;' : `export const ${n} = no;`)).join('\n')}\n`;
    },
  };
}

// 묶어서 out/assets 에 더하고, 만든 index.html 글을 돌려줌
export async function soloBuild({ root, out, define, target, inline }) {
  const tmp = resolve(root, 'node_modules/.solo-dist');
  rmSync(tmp, { recursive: true, force: true });
  await build({
    root, configFile: false, publicDir: false, logLevel: 'warn', define, plugins: [swap(root)],
    build: { target, assetsInlineLimit: inline, outDir: tmp, emptyOutDir: true, reportCompressedSize: false, chunkSizeWarningLimit: 3000, rollupOptions: { input: resolve(root, 'index.html'), output: { manualChunks(id) { if (id.includes('node_modules/three/')) return 'three'; } } } },
  });
  mkdirSync(out + '/assets', { recursive: true });
  for (const f of readdirSync(tmp + '/assets')) {
    const to = `${out}/assets/${f}`, from = `${tmp}/assets/${f}`;
    if (existsSync(to)) { if (!readFileSync(to).equals(readFileSync(from))) throw new Error(`탁구 입구 묶기: 이름이 같은데 내용이 다른 파일 ${f}`); } else cpSync(from, to);
  }
  const html = readFileSync(tmp + '/index.html', 'utf8');
  rmSync(tmp, { recursive: true, force: true });
  return html;
}
