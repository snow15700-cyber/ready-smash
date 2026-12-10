# Ready-smash 공개 출시 우선순위 — 통합 정리

- 대상: snow15700-cyber/Ready-smash, test 브랜치 HEAD b19adea (2026-12-10 10:56 KST)
- 방법: 읽기만 함. 보안 / 게임플레이·경제·운영 / 배포·성능·법무 3개 감사 합본
- 근거 파일:
  - docs/public-launch/security-audit.md
  - docs/public-launch/gameplay-ops-audit.md
  - docs/public-launch/launch-readiness-audit.md
  - 기존: workspace/ready-smash-admin-investigation.md (저장소에 포함되지 않은 별도 작업 파일)
- 한계: 실제 운영 Supabase DB를 직접 조회하지 못했음. 모든 "닫힘/막힘" 결론은 SQL 01~85 파일 의도 + "01~85 실행 완료" 전제 기준. 라이브 확인이 필요한 항목은 아래에 ★ 표시.

## 결론 한 줄
보안 패치(86번 SQL 1차) → 출시 차단 요소(백업, 약관, IS_TEST, WebGL/에러 처리, 크리스마스 종료) → 관리자 최소 기능 → 경제·운영 순으로 가는 것이 안전하다. 관리자 프로그램을 보안 감사보다 먼저 만들면 안 된다.

## P0 — 출시 전 반드시 (출시 차단)

### 보안
1. ★ 라이브 확인: 옛 정산 함수 폐쇄 여부 — 14/33번 revoke가 실제 DB에 적용됐는지 확인. 안 돼 있으면 pingpong_match_finish 등이 anon으로 열려 있는 P0급 구멍.
2. 경기 타임아웃 정산 악용 (86번 SQL 1차): 부계정 회전 + 상대 미보고 20초 후 자기 주장대로 승리 정산. 수정: 타임아웃 정산은 코인만, 승패·연승·랭킹 제외. 계정당 하루 경기 코인 총상한 추가. disputed 판은 퍼펙트·랠리 보너스도 제외.
3. 낚시 fish_finish 행 잠금 누락 + 캐스트 무제한 리롤: fish_finish에 `for update` 추가, 캐스트 쿨다운 또는 횟수 상한.
4. PIN 무차별 대입: 4자리 PIN, 5회/5분 잠금만 있고 IP rate limit·CAPTCHA 없음. 수정: 잠금 누진제, PIN 변경 시 기존 PIN 검증, 전체 세션 무효화 RPC, bcrypt cost 8→12.
5. /api/turn 무인증·무제한 발급, TTL 4시간: TTL 단축, lazy 발급, rate limit 검토.
6. ★ 옛 09시 프로젝트 키 하드코딩 (public/until09/js/02-online-ranking.js): 본섭 키는 아니나, 옛 프로젝트 RLS/admin_stats 상태가 레포에 없어 라이브 확인 필요.

### 출시·운영 차단
7. ★ IS_TEST 실동작 검증: src/net.js가 VITE_VERCEL_ENV를 읽는데, Vercel 대시보드 등록 여부는 미확인. 안 돼 있으면 test 프리뷰가 운영 방·로비·광장과 섞임.
8. 백업·복구·롤백 절차 전무 + test/main 동일 Supabase DB 공유: pg_dump/백업 문서화 + 복구 리허설 1회, 파괴적 SQL 전 스냅샷 규칙.
9. 개인정보처리방침·이용약관·문의처 전무, 연령 정책·게임물 등급 미확인: /privacy·/terms 페이지 + 푸터, 연령 정책 결정.
10. 소원 UGC 무방비: 금칙어·신고·삭제 없음, 최신 200개 전원 노출. 닉네임 금칙어도 09시 명예의 전당에만 있음.
11. 크리스마스 종료 게이트 없음: 소원·출석 RPC에 날짜 게이트 없음. ?xmas=1로 1월에도 소원·출석 5,500코인 가능. 종료는 "SQL 2줄 + flag 배포" 순서로 문서화. 부스트 종료(12/14) 안내 카드도 없음.
12. WebGL 실패 시 빈 화면 + 전역 에러 핸들러 없음: createWorld try/catch, webglcontextlost 안내, window.onerror/unhandledrejection, 에러 추적(Sentry 등) 도입.
13. 시안 페이지 노출: bigfish/fishing/outfits.html이 빌드 입력에 포함돼 공개 URL로 접근 가능, noindex 없음. robots.txt·sitemap.xml도 없음.

## P1 — 출시 전 가급적
- 관리자 1단계: 기존 DB 토글 버튼화 (xmas on_sale, advent_on, goal approved 등). 단, service_role 서버 또는 관리자 전용 RPC + 감사 로그 전제. anon 키로 테이블 직접 접근 불가.
- 관리자 2단계: pingpong_config 설정 테이블 도입 — 코인액·확률·상한을 함수 하드코딩에서 분리. 이 단계가 끝나야 "언제든지 수치 조절" 가능.
- 코인 로그 + DAU/판수 통계: players.coins는 잔액만 있음. 코인 발행/소각, DAU를 잴 방법이 없음. 부스트 종료 전 코인 스냅샷 확보 권장.
- 경제 밸런스: 일일 상한 합계 부스트 중 4,285코인/일, 종료 후에도 2,410코인/일(약 2.6×10연/일). 신규 첫 1시간 ≈3,000~3,500코인 + 무료 뽑기 50회 → 첫날 ≈100회 뽑기. 상한 하향 또는 싱크 강화 검토.
- 주간 목표 w1: 12/7 종료됐는데 전광판 잔존, 보상 수령 무기한 가능. w1 허락 여부 결정 + w2 여부 결정.
- Realtime 위조: room.js ev/go 발신자 검사 없음. 위조 gameOver로 피해자 승리 보상 무효화 가능. 발신자 검증 + 교차 검증.
- 09시·대어 iframe 로딩 실패 시 탈출구 없음: 타임아웃 + 바깥 닫기 버튼.
- index.html 캐시 헤더 명시, Supabase/Realtime 재시도·재연결 UI, 노치 세이프에어리어, 메타/OG 문구 보완.
- 60번 SQL 재실행 불가 (ADD COLUMN IF NOT EXISTS 없음) + "단일 파일 재실행 금지, 14/33 재실행" 규칙 문서화.
- check.cjs 재실행 순서 결함: 중간 재실행이 83번(눈썰매 +20%)을 검증에서 소실시킴.

## P2 — 출시 후 순차
- 보안 헤더(CSP 등), 404 페이지, CI 실패 시 배포 차단 여부 결정, Vercel Analytics 여부.
- 조각 경제: 교환가가 코인 직구보다 비싸 사실상 죽은 싱크. 교환가 하향 또는 조각 전용 아이템.
- 고양이 옷장 ♥4·♥5 "곧 나와요" 빈 슬롯, 뽑기 통·옷장 "준비 중" 빈 상태 정리.
- until09 구버전 파일(6.1MB) 정리 여부, 오프라인 안내, 썸네일 lazy glob.
- 로그 테이블 보관(Retention) 정책, Supabase 사용량 기준선 측정.

## 미확인 — Shin 확인 필요
- Vercel 대시보드: VITE_VERCEL_ENV 등록, Deployment Protection, Node 버전, 실제 index.html 캐시 헤더
- Supabase 라이브: 14/33 revoke, RLS/grant 실태, on_sale/advent_on/approved 현재값, w1 달성 여부, 옛 09시 프로젝트 상태
- Supabase/Vercel 무료 플랜 수치 한도, 빌드 후 번들 실측
- 게임물 등급 의무 여부, 연령 정책
- 크리스마스 종료일, 출석 5·10번째 특별 보상 확정 여부
