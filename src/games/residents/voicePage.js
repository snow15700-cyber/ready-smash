// 🗣️ 주민 말소리 모아 듣기 (/voice-mock.html, docs/dev/residents.md 7-10). 시안 화면만 씀
import { RES } from './data.js';
import { FRIEND } from './friendLines.js';
import { MOODS, WHO, createSpeaker, moodOf } from './speech.js';

let AC = null, who = 'caster', mood = 'auto', n = {}; const S = createSpeaker(() => AC && { ctx: AC, out: AC.destination }), $ = (q) => document.getElementById(q);
const lines = (id) => { const F = FRIEND[id]; return [F.first, F.hi[1], F.win[0], F.lose[0], F.ask[0], ...F.tier[2].slice(0, 1), F.long].map((t) => t.replaceAll('{이름}', '친구')); };
const tabs = (box, L, on) => { $(box).innerHTML = L.map(([k, t]) => `<button type="button" data-k="${k}" aria-pressed="${k === on}">${t}</button>`).join(''); };
function draw() { tabs('who', Object.keys(WHO).map((id) => [id, RES[id].name]), who); tabs('mood', [['auto', '말에 맞게 저절로'], ...Object.entries(MOODS).map(([k, m]) => [k, m.name])], mood); }
async function play(t) { AC ||= new AudioContext(); await AC.resume(); const m = mood === 'auto' ? moodOf(t) : mood; $('said').textContent = `${RES[who].name} (${MOODS[m].name}): ${t}`; S.say(who, t, { mood: m, vol: 0.8 }); }
const line = (step) => { const L = lines(who); n[who] = ((n[who] ?? -1) + step + L.length) % L.length; return L[n[who]]; };
$('who').addEventListener('click', (e) => { const k = e.target.dataset.k; if (!k) return; who = k; draw(); $('who').querySelector('[aria-pressed=true]').focus(); play(line(1)); });
$('mood').addEventListener('click', (e) => { const k = e.target.dataset.k; if (!k) return; mood = k; draw(); $('mood').querySelector('[aria-pressed=true]').focus(); n[who] ??= 0; play(line(0)); });
$('f').addEventListener('submit', (e) => { e.preventDefault(); if ($('t').value.trim()) play($('t').value.trim()); }); draw();
