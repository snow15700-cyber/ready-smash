// 🎬 경기 끝 '오늘의 명장면' (docs/dev/match-show.md 2장): 승패 띠 → 주인공 소개 → 다시 보기 → 승리 포즈(victory.js) + 모두의 한 줄 기록 → 네트 옆 악수
// 방장이 gameOver 소식에 best { n 몇 번째 점수, side, slot, why 이유, len 다시 보기 길이, rec 한 줄 기록 }를 실어 보냄(replay.js pickBest) → 모든 화면이 같은 시간표
// 그동안 game.update 대신 frame()이 그림. 보기만 다름. 그 점수를 못 본 관전자는 주인공 소개를 더 길게 봄
import { Vector3 } from 'three';
import { Replay } from '../replay.js';
import { applyPose, poseAt } from '../motion/poses.js';
import { GREET, greetCam, greetEnd, greetPair } from '../motion/greet.js';
import { restPose } from '../motion/rally.js';
import { CHAR_Z } from '../scene.js';
import { sideSign } from '../physics.js';
import { playUI, setEcho, setListener } from '../audio.js';
import { endVictory, releaseVictory } from '../victory.js';
import { syncVictoryPick } from './victoryPick.js';

export const FINALE = { hero: 0.8, replay: 2.2, shake: 1.5 }; // 승패 띠 → 주인공 소개 → 다시 보기 시작 (초, gameOver부터) · 끝 악수 길이
const HERO = { keys: [ // 주인공 짧은 포즈: 웅크렸다가 채를 번쩍
  { t: 0, squash: 0.95, fwd: 0.12 }, { t: 0.28, squash: 0.86, fwd: 0.3, ap: -0.7 },
  { t: 0.5, how: 'out', squash: 1.05, fwd: -0.18, twist: 0.28, gaze: 1, ap: 0.02, ay: -0.5, ax: 0.14, ayy: 0.06, oy: -0.06, oz: 0.05 },
  { t: 9, squash: 1.02, fwd: -0.14, twist: 0.24, ap: 0, ay: -0.46, ax: 0.14, ayy: 0.04, oy: -0.06, oz: 0.05 }] };
const wall = () => performance.now() / 1000;
const okBest = (b) => b && [0, 1].includes(b.side) && [0, 1].includes(b.slot) && Number.isInteger(b.n) && Number.isFinite(b.len) && typeof b.why === 'string';

// ── 화면 글자 (한 번만 만듦)
let el = null, sk = null, rc = null;
function make() {
  el = Object.assign(document.createElement('div'), { id: 'fin', className: 'hidden' });
  el.innerHTML = '<i></i><div class="hero"><small>오늘의 명장면</small><b></b><span></span></div><p></p>';
  sk = Object.assign(document.createElement('div'), { id: 'fin-skip', className: 'hidden' });
  sk.innerHTML = '<button type="button"></button><div></div>';
  rc = Object.assign(document.createElement('div'), { id: 'fin-rec', className: 'hidden' });
  document.body.append(el, rc, sk);
  sk.addEventListener('pointerdown', (e) => e.stopPropagation());
  sk.firstChild.addEventListener('click', () => { sk.firstChild.blur(); cur?.press(); });
}
let cur = null; // 건너뛰기 단추가 가리키는 명장면

export class Finale {
  constructor(game, best) {
    if (!el) make();
    const len = Math.max(2, Math.min(7, best.len));
    Object.assign(this, { game, best, t0: wall(), end: FINALE.replay + len, clip: game.rec.list.get(best.n) || null, stage: '', part: 'h', skips: new Set(), last: null, over: false });
    cur = this;
    const name = game.playerNames?.[best.side]?.[best.slot] || game.names?.[best.side] || '';
    el.querySelector('b').textContent = name;
    el.querySelector('span').textContent = best.why.slice(0, 40);
    el.querySelector('p').textContent = `${name}, ${best.why.slice(0, 40)}`;
    this.fillRec();
    this.drawSkip();
  }
  static ok = okBest;
  left() { return this.end - (wall() - this.t0); } // 승리 포즈까지 남은 시간 (포즈 고르기)
  // 매 프레임. true = 이번 화면은 여기서 그림
  frame() {
    if (this.over) return false;
    if (this.part !== 'h') return this.after(this.game.vic, wall() - this.t0);
    const t = wall() - this.t0, dt = this.last == null ? 0 : Math.min(0.05, wall() - this.last);
    this.last = wall();
    if (!this.game.spectator) syncVictoryPick(this.game);
    if (t >= this.end || this.skipNow) { this.release(); return false; }
    if (t < FINALE.hero) return false;
    if (this.game.spectator) document.body.classList.add('fin-watch'); // 관전: 광장 메뉴·응원 막대를 치움 (끝날 때까지)
    const stage = t < FINALE.replay || !this.clip ? 'hero' : 'replay';
    if (stage !== this.stage) this.enter(stage);
    if (stage === 'hero') this.hero(t - FINALE.hero, dt); else this.replay.frame(wall());
    return true;
  }
  enter(stage) {
    const g = this.game, all = g.w.team.flat();
    if (!this.stage) { // 처음: 경기 화면 치우기
      this.save = all.map((c) => ({ op: c.opacity(), vis: c.group.visible }));
      this.paused = g.paused; g.paused = true;
      for (const c of all) { c.setTag(null); restPose(c); }
      g.endSmash(); g.w.smashLook.clear(); g.w.smashFinish.stop(); g.smashFly = null;
      g.w.chanceFx(null); g.w.setBall([0, -1, 0], false); g.w.clearTrail(); g.w.ring.visible = g.w.aim.visible = false; g.w.timeScale = 1;
    }
    this.stage = stage;
    document.body.classList.add('fin');
    el.className = stage; void el.offsetWidth; el.classList.add('flash'); // 번쩍 하고 장면 바꾸기
    if (stage === 'hero') playUI('rare');
    else {
      all.forEach((c, i) => { c.group.visible = this.save[i].vis; });
      restPose(g.charOf(this.best.side, this.best.slot));
      this.replay = new Replay(g, this.clip); this.replay.hold = true;
    }
  }
  hero(t, dt) {
    const { side, slot } = this.best, w = this.game.w, m = sideSign(side), me = this.game.charOf(side, slot), cam = w.camera;
    for (const c of w.team.flat()) c.group.visible = c === me;
    me.setOpacity(1, 1);
    me.group.position.set(0, 0, m * CHAR_Z);
    if (me.rig) applyPose(me, me.rig, poseAt(HERO, t));
    const k = 1 - Math.exp(-t * 1.6); // 천천히 다가감. 이름이 왼쪽 아래라 주인공은 조금 오른쪽
    const at = new Vector3(m * 0.6, 1.18, m * (CHAR_Z - 2.25 + 0.4 * k));
    cam.position.copy(at); cam.lookAt(m * 0.4, 1.02, m * CHAR_Z);
    if (cam.fov !== 45) { cam.fov = 45; cam.updateProjectionMatrix(); }
    w.setBall([0, -1, 0], false); w.setFocus(0); setEcho(0);
    setListener(at.toArray(), [-m, 0, 0]);
  }
  // 명장면 끝 → 승리 포즈로
  release() {
    if (this.part !== 'h') return;
    const g = this.game;
    this.clean();
    this.part = 'p'; this.skips.clear(); this.skipNow = false;
    releaseVictory(g, g.vic, wall() - this.t0);
    if (!g.spectator) syncVictoryPick(g);
    this.drawSkip();
  }
  clean() {
    const g = this.game;
    document.body.classList.remove('fin'); el.className = 'hidden';
    if (!this.stage) return;
    g.w.team.flat().forEach((c, i) => { restPose(c); c.group.visible = this.save[i].vis; if (this.save[i].op) c.setOpacity(...this.save[i].op); });
    g.w.setBall([0, -1, 0], false); g.w.clearTrail(); g.segs = null;
    g.paused = this.paused; this.stage = '';
  }
  // 승리 포즈 동안(한 줄 기록) → 끝 악수. true = 이번 화면은 여기서 그림
  after(v, t) {
    if (v?.dur == null) return false;
    const end = v.off + v.dur, u = t - end;
    if (this.hasRec && t > v.off + (v.hideResult ? v.resultShowAt : (v.line ?? 0) + 1.4)) rc.className = '';
    if (u < 0) return false;
    if (u > FINALE.shake + (this.game.solo ? 0 : 1)) { this.stop(); return false; } // 방 경기는 화면이 닫힐 때까지 악수한 채로
    this.shake(u);
    return true;
  }
  shake(u) {
    const g = this.game, w = g.w, two = g.mode === '2v2', sx = g.spectator || g.mySide === 0 ? 1 : -1;
    if (this.part !== 's') {
      this.part = 's'; sk.className = 'hidden';
      endVictory(g.vic);
      g.w.clearTrail(); w.setBall([0, -1, 0], false); w.ring.visible = w.aim.visible = false;
      for (const c of w.team.flat()) { restPose(c); c.setTag(null); c.setOpacity(1, 1); c.setHold(true); c.group.visible = false; }
      el.className = 'shake'; void el.offsetWidth; el.classList.add('flash');
    }
    for (const slot of two ? [0, 1] : [0]) {
      const a = w.team[0][slot], b = w.team[1][slot];
      a.group.visible = b.group.visible = true;
      greetPair(a, b, u, { x: sx * GREET.x * (slot ? -1 : 1) }); // 2대2는 탁구대 양옆에서 한 쌍씩
    }
    const cam = w.camera, { pos, look } = greetCam(0.55 + u * 0.7, sx, two); // 시작 악수보다 조금 멀리 (위 결과 띠·왼쪽 아래 기록을 안 가리게)
    cam.position.set(...pos); cam.lookAt(...look);
    if (cam.fov !== 45) { cam.fov = 45; cam.updateProjectionMatrix(); }
    w.setFocus(0); setEcho(0); setListener(pos, [-sx, 0, 0]);
  }
  unshake() {
    for (const [side, team] of this.game.w.team.entries()) for (const c of team) {
      if (c.rig) greetEnd(c);
      c.setHold(false); restPose(c); c.group.rotation.y = side ? Math.PI : 0;
    }
  }
  fillRec() {
    const g = this.game, list = (Array.isArray(this.best.rec) ? this.best.rec : []).filter((r) => r && [0, 1].includes(r.side) && [0, 1].includes(r.slot) && typeof r.text === 'string').slice(0, 4);
    this.hasRec = list.length > 0;
    rc.className = 'hidden';
    rc.replaceChildren(...list.map((r) => {
      const p = document.createElement('p'), mine = !g.spectator && r.side === g.mySide && r.slot === (g.mySlot || 0);
      if (mine) p.className = 'me';
      p.append(Object.assign(document.createElement('b'), { textContent: g.playerNames?.[r.side]?.[r.slot] || g.names?.[r.side] || '' }), Object.assign(document.createElement('span'), { textContent: r.text.slice(0, 24) }));
      return p;
    }));
    if (g.spectator && g.vic) { // 관전 화면엔 결과 띠가 없어 여기에
      const w = g.vic.winner, sc = g.vic.score;
      rc.prepend(Object.assign(document.createElement('strong'), { textContent: `${g.names?.[w] || ''} 승리, ${sc[w]} : ${sc[1 - w]}` }));
      this.hasRec = true;
    }
  }
  // 경기 화면을 닫음
  stop() { if (this.over) return; document.body.classList.remove('fin-watch'); if (this.part === 'h') this.clean(); else if (this.part === 's') this.unshake(); this.over = true; if (cur === this) { cur = null; el.className = sk.className = rc.className = 'hidden'; } }

  // ── 건너뛰기: 선수(사람) 모두가 누르면. h = 명장면 → 승리 포즈로, p = 승리 포즈 → 끝 (악수는 건너뛰기 없음)
  press() {
    const g = this.game;
    if (this.over || this.part === 's' || g.spectator || this.skips.has(g.myId)) return;
    playUI('click');
    g.send.skip?.(this.part);
    this.skip(g.myId, this.part);
  }
  skip(id, part) {
    if (this.over || part !== this.part || !this.game.humans.includes(id)) return;
    this.skips.add(id);
    this.drawSkip();
    if (this.skips.size < this.game.humans.length) return;
    if (part === 'h') this.skipNow = true;
    else if (!this.game.spectator && !this.quit) { this.quit = true; this.game.hud.resultTime(wall() - this.t0 + 0.4); } // 소식이 나갈 틈을 두고 끝
  }
  drawSkip() {
    const g = this.game, mine = this.skips.has(g.myId), b = sk.firstChild;
    sk.className = g.spectator || !g.humans.length ? 'hidden' : '';
    b.disabled = mine; b.textContent = mine ? '다른 사람 기다리는 중' : '건너뛰기';
    sk.lastChild.innerHTML = g.humans.length > 1 ? g.humans.map((_, i) => `<i class="${i < this.skips.size ? 'on' : ''}"></i>`).join('') : '';
  }
}
