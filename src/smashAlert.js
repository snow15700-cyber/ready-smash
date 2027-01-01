// ❗ 전설 스매시 예고 (smash-legend.md 3-1, 12/14 사용자 확정): 모든 전설 스매시(컷신·짧은 버전)의 맨 처음
//   친 사람 머리 위에 빨간 '!'가 '띵!' 튀어 오름 + 히트스톱 HITSTOP초(세상이 딱 멈춤 · 화면 테두리 하얀 번쩍)
// 시간은 스매시 멈춤 안에 포함(판정·멈춤 길이 그대로). 얼굴 스냅 줌·가로 컷인은 연출마다 따로(smashCut*.js).
// 🖥️ 노트북: 그림 한 장(스프라이트 1) + CSS 테두리 하나
import * as THREE from 'three';
import { canvasTex } from './util.js';

export const HITSTOP = 0.1; // 히트스톱 길이(초) — game.js smashFrame·motion/rally.js가 이만큼 세상·스윙을 멈춤
const LIFE = 0.75; // '!'가 보이는 시간

const lin = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
const back = (x) => { if (x <= 0) return 0; if (x >= 1) return 1; const s = 2.2; x -= 1; return 1 + x * x * ((s + 1) * x + s); };

export function createSmashAlert(scene, camera, sfx) {
  const tex = canvasTex(128, 192, (g, w, h) => {
    g.lineJoin = 'round';
    g.font = '900 170px "Black Han Sans", "Jua", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 26; g.strokeStyle = '#1b0b0b'; g.strokeText('!', w / 2, h / 2 + 8);
    g.lineWidth = 12; g.strokeStyle = '#ffffff'; g.strokeText('!', w / 2, h / 2 + 8);
    g.fillStyle = '#ff2a3a'; g.fillText('!', w / 2, h / 2 + 8);
  });
  const mark = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false }));
  mark.renderOrder = 20;
  mark.visible = false;
  mark.userData.noFocus = true;
  scene.add(mark);

  let ui = null;
  function edge() {
    if (ui || typeof document === 'undefined') return ui;
    ui = document.createElement('div');
    ui.id = 'smash-alert';
    ui.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:7;display:none;box-shadow:inset 0 0 0 1.2vh #fff, inset 0 0 6vh rgba(255,255,255,.85);';
    document.body.appendChild(ui);
    return ui;
  }

  let cur = null;
  return {
    get active() { return !!cur; },
    // t = 친 시각(경기 시계, frame의 now와 같은 시계), char = 친 사람, me = 내 캐릭터인가, f = 공이 날아갈 쪽(z 부호)
    start({ t, char, me, f, now }) {
      if (!char || now > t + LIFE) return;
      cur = { t, char, me, f };
      mark.visible = true;
      const p = char.group.position;
      if (now < t + 0.05) sfx?.([p.x, 1.5, p.z]);
      edge();
    },
    frame(now) {
      const c = cur;
      if (!c) return;
      const e = now - c.t;
      if (e >= LIFE || e < -0.5) { this.stop(); return; }
      const p = c.char.group.position;
      // 내 캐릭터는 카메라가 머리 바로 뒤라 공 쪽(앞)으로 조금 내밀어 보이게
      mark.position.set(p.x, 1.62 + 0.06 * lin(e, 0, 0.1), p.z + (c.me ? c.f * 0.45 : 0));
      const s = 0.3 * back(lin(e, 0, 0.12)) * (1 + 0.08 * Math.sin(e * 40) * (1 - lin(e, 0.1, 0.3)));
      mark.scale.set(s * 0.66, s, 1);
      mark.material.opacity = 1 - lin(e, LIFE - 0.2, LIFE);
      if (ui) {
        const k = e < HITSTOP ? 1 : 1 - lin(e, HITSTOP, HITSTOP + 0.12);
        ui.style.display = k > 0.01 ? 'block' : 'none';
        ui.style.opacity = k.toFixed(2);
      }
    },
    stop() { cur = null; mark.visible = false; if (ui) ui.style.display = 'none'; },
  };
}
