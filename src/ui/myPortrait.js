// 🪪 내 증명사진 (📝 필기 노트 라이어 게임 프로필 — docs/dev/memo.md 3장, 12/17 사용자)
//  광장에서 꾸민 내 캐릭터의 얼굴 + 어깨까지를 작은 그림(64px webp)으로 찍어 이 브라우저에 둠(localStorage)
//  → /memo.html은 3D 없이 그 그림만 읽어 방 사람들에게 같이 보냄(share.js · 명단 정보 pf)
//  찍는 때: 로그인한 뒤, 꾸밈(몸·머리·얼굴·악세사리)이 바뀌면 · 경기 중이 아닐 때 · 화면이 보일 때(한가할 때 한 번)
import { account, myEquip } from '../account.js';
import { makeCharacter } from '../scene.js';
import { makeFace } from '../faces.js';
import { applyLook, snap } from '../items.js';
import { match } from './state.js';

const ACCT = new URLSearchParams(location.search).get('acct');
const KEY = 'smash-portrait' + (ACCT ? `-${ACCT}` : ''); // memo share.js와 같은 이름
const PX = 64;

const lookKey = (e) => `${e?.body || ''}|${e?.head || ''}|${e?.face || ''}|${e?.acc || ''}`;
function saved() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } }

function shoot(eq) {
  const ch = makeCharacter('#e0333c');
  applyLook(ch, { body: eq.body, head: eq.head, face: eq.face, acc: eq.acc });
  if (!eq.face || eq.face === 'face_none') ch.setFace(makeFace('dots'));
  for (const k of ['handle', 'blade', 'paddleModel']) if (ch[k]) ch[k].visible = false;
  ch.group.traverse((o) => { if (o.isSprite || o.userData?.fx) o.visible = false; if (o.isMesh && o.userData?.fx && eq.head === 'head_flame') o.visible = true; });
  ch.group.rotation.y = Math.PI + 0.18; // 살짝 비스듬히 앞
  const big = snap(ch.group, 160, 1.19, 0.64); // 증명사진: 얼굴 + 어깨
  ch.group.removeFromParent();
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = c.height = PX;
      const g = c.getContext('2d');
      g.fillStyle = '#e8eef7'; g.fillRect(0, 0, PX, PX); // 증명사진 배경
      g.drawImage(img, 0, 0, PX, PX);
      let url = c.toDataURL('image/webp', 0.8);
      if (!url.startsWith('data:image/webp')) url = c.toDataURL('image/jpeg', 0.8); // 사파리 옛 버전
      res(url);
    };
    img.onerror = () => res('');
    img.src = big;
  });
}

let busy = false;
async function check() {
  if (busy || document.hidden || match || !account.loggedIn || !account.player?.equip) return;
  const nick = account.nick, k = lookKey(myEquip());
  const s = saved();
  if (s && s.nick === nick && s.k === k) return;
  busy = true;
  try {
    const url = await shoot(myEquip());
    if (url && url.length < 12000) localStorage.setItem(KEY, JSON.stringify({ nick, k, url, at: Date.now() }));
  } catch (e) { console.warn('[portrait]', e); }
  busy = false;
}
const idle = window.requestIdleCallback || ((f) => setTimeout(f, 200));
setTimeout(() => { check(); setInterval(() => idle(check, { timeout: 2000 }), 8000); }, 6000);

export const portraitDebug = { check, shoot: (eq = myEquip()) => shoot(eq), get saved() { return saved(); } };
