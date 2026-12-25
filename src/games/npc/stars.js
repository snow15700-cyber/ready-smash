// ✨ 별 조각 줍기 · 수수께끼 자리 (docs/dev/npc.md 3장) — 별 보는 사람의 부탁을 받은 동안만, 내 화면에만 (네트워크는 주운 순간 서버에 한 번)
import * as THREE from 'three';
import { account } from '../../account.js';
import { playUI } from '../../audio.js';
import { waiting, npcDid, wants } from './did.js';
import { PIECES, RIDDLES } from './starData.js';

const { hypot, sin, max, min, PI } = Math, SEE = 9, TAKE = 1.1, STAND = 0.8; // 보이기 시작 · 줍는 거리(m) · 수수께끼 자리에 가만히 서는 시간(초)
function starGeo() { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = PI / 2 + (i * PI) / 5, r = i % 2 ? 0.075 : 0.17; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, sin(a) * r); } return new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 }).translate(0, 0, -0.025); }
function glowTex() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 1, 32, 32, 31); g.addColorStop(0, 'rgba(255,240,190,.95)'); g.addColorStop(0.35, 'rgba(255,214,130,.35)'); g.addColorStop(1, 'rgba(255,205,110,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }

// root = 붙일 장면 · map = 'plaza' | 'village' · yAt(x, z) 땅 높이 · spot(답) → [x, z] (마을 썰매 언덕·부동산처럼 계산해야 하는 자리)
export function createStars(root, map, yAt, spot = null) {
  let geo, mat, tex; const live = new Map(); let pop = null, key = '', still = 0, was = [0, 0]; // live: 번호 → { g, k }
  const mine = PIECES.map(([m, x, z], i) => ({ i, m, x, z })).filter((q) => q.m === map);
  const make = () => {
    geo ||= starGeo(); mat ||= new THREE.MeshBasicMaterial({ color: 0xffe08a }); tex ||= glowTex();
    const g = new THREE.Group(), s = new THREE.Mesh(geo, mat), h = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending })); g.add(s, h); g.star = s; g.halo = h; root.add(g); return g;
  };
  const drop = (i) => { const q = live.get(i); if (!q) return; q.g.removeFromParent(); q.g.halo.material.dispose(); live.delete(i); };
  const show = (q, x, z, k, t) => { const g = q.g, y = yAt(x, z); g.position.set(x, y + 0.42 + sin(t * 1.9 + x) * 0.07, z); g.star.rotation.y = t * 1.6; g.star.scale.setScalar(max(0.01, k)); g.halo.scale.setScalar(k * (0.95 + 0.25 * sin(t * 5.3 + z))); };
  const clear = () => { for (const i of [...live.keys()]) drop(i); };
  return {
    live, get still() { return still; },
    // p = 내 자리 [x, z] · on = 지금 주울 수 있나 (경기·이야기 중이면 false)
    tick(t, dt, p, on = true) {
      if (pop) { pop.t += dt; const u = min(1, pop.t / 1.3); show(pop, pop.x, pop.z, sin(u * PI) * 1.5, t); pop.g.position.y += u * 1.7; pop.g.star.rotation.y = pop.t * 9; if (u >= 1) { pop.g.removeFromParent(); pop.g.halo.material.dispose(); pop = null; } }
      const M = wants('piece'), R = M ? null : wants('riddle'), k = M ? `${account.player?.id}:${M.step}` : ''; if (k !== key) { key = k; clear(); }
      const up = (x, z) => { if (pop) { pop.g.removeFromParent(); pop.g.halo.material.dispose(); } pop = { g: make(), x, z, t: 0 }; playUI('rare'); };
      if (M) for (const q of mine) {
        const d = hypot(p[0] - q.x, p[1] - q.z), had = M.got?.includes(q.i) || waiting('piece', q.i);
        if (had || d > SEE + 1) { drop(q.i); continue; }
        let L = live.get(q.i); if (!L) live.set(q.i, L = { g: make(), k: 0 });
        L.k += (max(0, min(1, (SEE - d) / 3)) - L.k) * min(1, dt * 6); show(L, q.x, q.z, L.k, t); // 가까이 가면 반짝임
        if (on && d < TAKE && npcDid('piece', q.i)) { drop(q.i); up(q.x, q.z); }
      }
      still = hypot(p[0] - was[0], p[1] - was[1]) < 0.02 ? still + dt : 0; was = [p[0], p[1]];
      if (R && on && still > STAND) RIDDLES[R.step].forEach((q, i) => {
        if (R.got?.includes(i) || waiting('riddle', i)) return;
        for (const a of q.at) { if (a[0] !== map) continue; const [x, z] = typeof a[1] === 'string' ? spot?.(a[1], a[2], a[3]) || [1e9, 0] : [a[1], a[2]]; if (hypot(p[0] - x, p[1] - z) < a.at(-1) && npcDid('riddle', i)) { up(p[0], p[1]); break; } }
      });
    },
    clear() { clear(); if (pop) { pop.g.removeFromParent(); pop.g.halo.material.dispose(); pop = null; } key = ''; },
  };
}
