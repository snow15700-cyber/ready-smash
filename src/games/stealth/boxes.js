// 📦 다른 사람이 쓴 상자 — 놀이를 안 하는 사람에게도 '상자를 쓴 모습'만 보임 (docs/dev/stealth-fishing.md 2장). 쓰고 벗을 때만 소식 한 번. 낚시·짐·차에 치임 = others.js
import { plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import { makeBox } from './look.js';

let mine = null; const on = new Map(); // 사람 id → { box, f, k, hid, ph }
export function shareBox(v) { if (mine === v) return; mine = v; plazaApi.sendInfo?.(); } // 1 종이 · 2 금색 · null 안 씀
function off(id) { const o = on.get(id); if (!o) return; o.box.removeFromParent(); for (const [q, v] of o.hid) q.visible = v; on.delete(id); }
function frame() {
  const t = performance.now() / 1000, figs = plazaApi.view?.figs, people = plazaApi.people(); if (!figs) return;
  for (const id of on.keys()) if (!people.get(id)?.sb) off(id);
  for (const [id, p] of people) {
    if (!p.sb || id === plazaApi.myId()) continue; const f = figs.get(id); let o = on.get(id); if (o && (o.f !== f || o.k !== p.sb)) { off(id); o = null; } if (!f) continue; const g = f.c.group;
    if (!o) { o = { box: makeBox(p.sb === 2), f, k: p.sb, hid: new Map() }; on.set(id, o); g.add(o.box); }
    for (const q of g.children) if (q !== o.box && q !== f.blob && q !== f.bub) { if (!o.hid.has(q)) o.hid.set(q, q.visible); q.visible = false; }
    const go = f.disp && o.at && Math.hypot(f.disp[0] - o.at[0], f.disp[1] - o.at[1]) > 0.002; if (f.disp) o.at = [f.disp[0], f.disp[1]]; if (go) o.goT = t; const k = t - (o.goT ?? -9) < 0.15 ? 1 : 0; // 걸으면 살짝 들썩
    o.box.position.y = k * (0.07 + Math.abs(Math.sin(t * 13)) * 0.05); o.box.rotation.z = k * Math.sin(t * 13) * 0.05;
  }
}
registerAddon({ id: 'stealthbox', key: 'sb', order: 81, state: () => mine, clean: (v) => (v === 1 || v === 2 ? v : null), frame });
