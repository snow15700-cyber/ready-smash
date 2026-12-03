-- 준비하시고, 스매시! — 63: 물고기 '보통 크기' 새 숫자 (docs/dev/fishing.md 6장, 사용자 12/3)
-- 용왕 물고기만 혼자 커서 월척 랭킹(cm 순서)을 다 차지하던 것 → 일반·희귀 물고기의 보통 크기를 크게 올림.
--  · 실제 cm = round(크기 점수 × 보통 크기 ÷ 50, 1) — 식은 34 그대로, 숫자만 바뀜 (rules.js SPECIES 다섯째 값과 같게)
--  · 이미 잡은 기록(fish_log·도감 최고 cm)은 그대로 둠(사용자 12/3). 던져 둔 것(fish_cast)도 던질 때 cm 그대로.
--  · 여러 번 실행해도 됨. 34 다음에(34를 다시 실행했다면 63도 다시 — 34가 옛 숫자로 덮음).

update public.pingpong_fish f set base_cm = v.b from (values
  ('mackerel', 85), ('horse', 80), ('rockfish', 75), ('greenling', 85), ('flounder', 85), ('squid', 85), ('puffer', 80), ('seabream', 100), ('blackporgy', 95), ('rockcod', 95), ('yellowtail', 120), ('octopus', 110), ('lattegoby', 70), ('moonhair', 120), ('raindrop', 100), ('goldball', 95), ('dragon', 150)) as v(id, b)
where f.id = v.id;
