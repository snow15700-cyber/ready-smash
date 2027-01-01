// 광장(ready-smash) 연결 및 향후 독립 프로젝트 분리를 위한 어댑터 경계
// 코어 게임 모듈은 ready-smash 내부를 직접 import하지 않고 이 모듈만 통해 저장·연동한다.

import { MONSTER_ENTRIES, MEMORY_NOTES } from './data.js';

export { MONSTER_ENTRIES, MEMORY_NOTES };

const STORAGE_KEY = 'horror_gwiga_save_v1';

const DEFAULT_SAVE = {
  runs: 0,
  clears: 0,
  trueClears: 0,
  deaths: 0,
  bestFloor: 10,
  monsters: {}, // { watcher: true, redlight: true, static: true, janitor: true }
  notes: {},    // { note_10f: true, note_8f: true, note_6f: true, note_5f: true, note_2f: true }
};

export function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULT_SAVE),
      ...parsed,
      monsters: { ...(parsed.monsters || {}) },
      notes: { ...(parsed.notes || {}) },
    };
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function saveProgress(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // 저장 공간 제한 시 무시
  }
}

export function recordMonsterSeen(id) {
  const data = loadProgress();
  if (data.monsters[id]) return false;
  data.monsters[id] = true;
  saveProgress(data);
  return true;
}

export function recordNoteFound(id) {
  const data = loadProgress();
  if (data.notes[id]) return false;
  data.notes[id] = true;
  saveProgress(data);
  return true;
}

export function hasAllMemoryNotes(progress = loadProgress()) {
  const notes = progress?.notes || {};
  return Object.keys(MEMORY_NOTES).every((id) => Boolean(notes[id]));
}

export function recordRunResult({ cleared, trueEnding = false, floorReached }) {
  const data = loadProgress();
  data.runs += 1;
  if (cleared) {
    data.clears += 1;
    if (trueEnding) data.trueClears += 1;
  } else {
    data.deaths += 1;
  }
  if (typeof floorReached === 'number' && floorReached < data.bestFloor) {
    data.bestFloor = floorReached;
  }
  saveProgress(data);
  return data;
}
