// util.js와 일꾼(floorWorker.js)이 같이 씀 — three를 안 불러서 일꾼 파일이 작음
// 결정론적 난수 (간단한 LCG — 배경·탁구대 무늬용, 위의 rng와 결과가 달라요)
export function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
