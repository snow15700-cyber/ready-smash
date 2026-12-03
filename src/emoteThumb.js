// 😀 감정표현 목록 그림 (옷장 카드): 흰 캐릭터가 그 포즈를 한 순간을 비스듬히 앞에서 찍음.
// npm run thumbs(scripts/make-thumbs.cjs)만 씀 → src/thumbs/emote_<키>.webp. 게임은 그림 파일만 읽음(그림이 없으면 번호)
import { makeCharacter } from './scene.js';
import { EMOTES, playEmote } from './emotes.js';
import { snap } from './items.js';

// 고급·전설: 동작 시작부터 몇 초째 모습을 찍을지 (가장 그 동작다운 순간)
const AT = { muscle: 0.9, dance: 0.6, clap: 1.05, spinPaddle: 1.4, shoulder: 0.45, doze: 0.75, twirl: 1.7, slump: 1.6,
  siu: 2.5, trophy: 1.7, stage: 1.5, t1: 1.6, charge: 1.7, mvp: 2.0, disco: 1.1, angler: 2.4 };
// [보는 높이, 거리]: 일반·고급은 상반신 가까이(손 모양이 보이게), 전설은 소품까지
const VIEW = { bow: [0.85, 1.0], slump: [0.6, 1.05], doze: [0.95, 0.95], muscle: [1.0, 1.0], twirl: [1.05, 1.05], dance: [1.05, 1.05],
  siu: [0.9, 1.6], mvp: [1.15, 1.7], angler: [1.3, 2.0], t1: [1.25, 2.0], trophy: [1.1, 1.5], charge: [0.95, 1.4], stage: [1.2, 1.9], disco: [1.4, 1.8] };

export async function emoteImage(it, px = 128) { // Promise (깃발 그림 등이 다 불러와진 뒤 찍음)
  const c = makeCharacter('#e0333c');
  c.setHold(true);
  const e = playEmote(c, it.emote);
  const d = EMOTES[it.emote];
  const A = AT[it.emote] ?? 0, N = Math.max(1, Math.round(A * 30));
  for (let i = 0; i <= N; i++) e.tick(i / 30, 1, 0, A * i / N); // 전설 소품·입자는 시각표를 따라 (1/30초씩)
  c.group.rotation.y = Math.PI + 0.3; // 앞(-z)이 카메라 쪽, 살짝 비스듬히
  const [ly, dist] = VIEW[it.emote] || (d.grade === 'legend' ? [1.05, 1.6] : [1.02, 0.92]);
  await new Promise((r) => setTimeout(r, 400)); // 그림(텍스처) 불러오기 기다림
  const url = snap(c.group, px, ly, dist);
  c.group.removeFromParent();
  return url;
}
