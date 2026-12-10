# Ready-smash 공개 출시 보안 감사

- **대상:** `snow15700-cyber/Ready-smash`, `test` 브랜치 HEAD `b19adea772ab23e483e8fba5b8bbee2757f74098` (2026-12-10 확인, `git fetch origin test` 기준 최신과 동일)
- **방법:** 읽기만 함. 코드 수정·커밋 없음. 로컬 복사본(`/tmp/ready-smash`) 파일 직접 검증 + 출발점 보고서 `~/workspace/ready-smash-admin-investigation.md (저장소에 포함되지 않은 별도 작업 파일)` 대조. 세 갈래(비밀키·RLS / 인증·부정방지 / 방·TURN·디버그)로 나눠 전수 조사 후 합본.
- **한계 (반드시 먼저 읽을 것): 실제 운영 Supabase DB에 직접 조회하지 못했다.** 아래 모든 "닫힘/막힘" 결론은 SQL 파일(`supabase/01~85`)이 의도한 상태 + `docs/dev/sql-to-run.md`의 "01~85 실행 완료" 전제를 받아들인 것이다. 라이브 DB의 `pg_policies`, 실제 grant/revoke, 현재 함수 정의, 실제 플레이어 데이터는 **미확인**이다. 특히 §2.4·§3.6의 "옛 정산 함수 폐쇄"는 라이브 확인이 없으면 P0로 격상될 수 있다. **git history도 실행하지 않아(지침상 금지) 과거 커밋에 비밀키가 있었는지는 미확인**이다.
- **비밀키 값은 이 보고서에 전문으로 적지 않았다.** 하드코딩 키는 앞자리+길이+역할만 기재한다.

## 요약 — 심각도별 개수와 최우선 5건

| 심각도 | 건수 | 내용 |
|---|---|---|
| **P0** | 1 | 부계정 회전 + 20초 타임아웃 승리 인정으로 경기 상대별 상한·승수·랭킹 무력화 (§4.1) |
| **P1** | 9 | PIN 무차별 대입(§3.1), 토큰 탈취→PIN 변경으로 계정 완전 탈취(§3.2), 낚시 무제한 리롤(§4.3), `fish_finish` 행 잠금 누락(§4.4), 옛 정산 함수 재개방 위험(§2.4, 라이브 미확인 시 P0), Realtime `ev`/`go` 위조(§5.1), `/api/turn` 무인증 발급(§5.4), test/main 동일 DB 공유(§5.5), 옛 09시 프로젝트 키·`admin_*` 상태 미확인(§2.5) |
| **P2** | 15+ | bcrypt cost 8, 닉네임 금칙어 없음, 세션 30일 슬라이딩, commute 6개 테이블 revoke 누락, `search_path=public`만인 SD 함수, `pingpong__count_gacha` 미revoke, 무제한 가입, 랠리 랭킹 대기 조작, 낚시 품질·퍼펙트·비 클라이언트 주장, 09시 방치 파밍, 무료 뽑기 부계정, 익명 관전·방 코드 공개, 스윙 봇, 보안 헤더 전무, 로그 무한 적재·삭제 수단 없음, `__smash` 노출 등 |

**출시 전 반드시 할 것 (순서대로):**
1. Supabase 대시보드로 라이브 확인: 33번·14번 revoke 적용 여부, RLS·grant 실태, 옛 09시 프로젝트 상태 (§2.4, §2.5, §9 체크리스트).
2. **86번 SQL 1차:** 경기 타임아웃 정산에서 승패·연승 제외 + 계정당 하루 경기 코인 총상한 + `fish_finish`에 `for update` + 낚시 던지기 쿨다운 + `disputed` 판 보너스 제외 (§4.1, §4.3, §4.4).
3. **86번 SQL 2차:** PIN 변경 시 기존 PIN 검증 + 전체 세션 무효화 RPC + 로그인 잠금 누진 + bcrypt cost 12 + 닉네임 금칙어 검사 + commute 6개 테이블 revoke + `search_path` 통일 (§3, §2).
4. **코드 수정:** `/api/turn` TTL 단축(4시간→10~30분)·lazy 발급·rate limit, `room.js` 발신자 검증, `vercel.json` 보안 헤더, `__smash` 제거, 오프라인 배너 강화 (§5).
5. **인프라:** test용 Supabase 프로젝트 분리 (§5.5). 분리 전까지 test 경제 테스트는 본섭 오염을 전제로 운영.

### 출발점 보고서 대비 정정 사항
- 현행 경기 정산 함수는 `pingpong_match_finish`가 아니라 **`pingpong_match_result`**(`supabase/77_week_boost.sql:75`)이다. 클라이언트도 `src/account.js:143`에서 `match_result`를 부른다. 옛 `match_finish`는 33번으로 닫힌 상태(파일상)이다.
- 09시 정산 최신본은 77이 아니라 **`83_xmas_commute.sql:117`**(`sleigh` +20% 추가)이다.
- 낚시 전설 최소 시간은 41번의 16초가 아니라 **82번 기준 11초**이다(`supabase/82_xmas_fish.sql:133`).
- 출발점 보고서에 "관리자 기능 없음"으로 적힌 것과 달리, **옛 09시 게임에는 별도 관리자 통계(`admin_stats`/`admin_runs`, 단일 공유 비밀번호)가 존재**한다(§2.5). 단, 그 SQL 정의는 이 레포에 없어 서버 측 검증은 미확인이다.

---

## 1. 비밀키 / 공개키 유출

### P1 — 옛 09시 프로젝트 publishable 키 하드코딩 + 서버 측 상태 미확인 (§2.5와 연결)
- **근거:** `public/until09/js/02-online-ranking.js:7-8` — Supabase URL(`https://hfqolkpghockqytdjjfn.supabase.co`, 옛 09시 프로젝트) + `sb_publishable_` 키(앞 8자 `sb_publi`, 전체 46자). 값 전문은 기재하지 않음.
- **가능한 범위:** 이 키는 **본섭(탁구) 프로젝트 키가 아니다.** 본섭 URL/anon 키 값은 레포 어디에도 없다(`.env.example:2-3`, `README.md:13-14`는 플레이스홀더만). 따라서 이 키만으로 본섭 DB·코인에는 접근할 수 없다(미확인: 옛 프로젝트와 본섭이 같은 Supabase 프로젝트인지 여부는 URL ref가 달라 별개로 판단됨).
- **문제:** 옛 프로젝트의 테이블 RLS·grant·`admin_stats`/`admin_runs` 정의 파일(`stats_v2.sql`, `anticheat_stats.sql`)이 **레포에 존재하지 않아** 이 키로 무엇을 할 수 있는지 확인할 수 없다. `sb()`(`02-online-ranking.js:60-62`)는 `/rest/v1/` + `apikey` 헤더로 **임의 경로**를 호출하는 범용 함수이고, `rpc()`(`:71`)의 `admin_` 접두사 제한은 **클라이언트 측 제한일 뿐**이라 키 보유자는 `curl`로 임의 테이블·임의 RPC를 직접 부를 수 있다. 옛 프로젝트 RLS가 본섭만큼 철저하지 않다면 옛 랭킹·명예의 전당 원본 읽기, `admin_stats`/`admin_runs` 비밀번호 무차별 대입이 가능하다(서버 측 제한 미확인).
- **악용 시나리오:** 공개 출시 후 누군가 배포된 JS에서 키를 복사해 옛 프로젝트의 `/rest/v1/<테이블>?select=*`를 탐색하고, RLS가 느슨한 테이블이 있으면 전원 기록을 열람한다. `admin_stats`에 `p_key`를 대입해 관리자 통계를 빼낸다.
- **수정 방향:** 라이브 확인 우선(옛 프로젝트 대시보드에서 RLS·revoke·`admin_*` 정의·비밀번호 해시 저장 여부 확인). 필요 시 옛 프로젝트 publishable 키 재생성 + `02-online-ranking.js:8` 교체 + 재배포. `adminKey`의 `sessionStorage` 평문 저장을 메모리 변수로 변경(코드 수정).

### 양호 — 본섭 비밀키·`service_role` 없음 (확인됨)
- `service_role`: 레포 전체 **0건**(`src/`, `api/`, `supabase/`, `docs/`, `scripts/` 포함). `service_role` 사용처 없음.
- JWT(`eyJ...`), `sk-`, `ghp_`, AWS 키, PEM 개인키: **0건**.
- `.env` 실파일 없음(`.env.example`만). `.gitignore`에 `.env`, `.env.local`, `.vercel` 포함.
- TURN 키: `api/turn.js:10`에서 `process.env.CF_TURN_KEY_ID` / `CF_TURN_API_TOKEN`만 참조. 코드·주석·docs에 값 없음. `scripts/check.cjs:1417-1420`도 env에서만 읽음.
- 참고(낮은 위험): `.github/workflows/check.yml`의 CI용 로컬 Postgres 비밀번호가 `postgres` 평문이나 로컬 CI 서비스 컨테이너 전용(`postgres://postgres:postgres@localhost:5432`)이라 운영 비밀키가 아니다.
- **본섭 anon 키의 성격:** `src/net.js:6-7`은 `import.meta.env.VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`만 참조하고 빌드 시 번들에 내장되므로, **배포 사이트를 열면 누구나 본섭 anon 키를 추출할 수 있다.** anon 키는 설계상 공개 키이므로 이것 자체는 취약점이 아니고, 범위는 §2와 같다. 키 교체는 대시보드에서 가능하나 **반드시 Vercel env 변경 + 재배포와 한 쌍**으로 해야 한다(구 키 무효화는 즉시이나 클라이언트는 재배포 전까지 구 키를 쓴다). test/main이 같은 프로젝트를 공유하므로 교체는 양쪽 배포에 동시 영향을 준다.

---

## 2. RLS / RPC 권한

### 2.1 양호 — 테이블 RLS 전수 (파일상)
- `create table public.pingpong_*` **34개**, `alter table ... enable row level security` **34개** — RLS 없는 테이블 없음. `create policy`는 **0건**: 정책이 없으므로 anon/authenticated의 직접 테이블 접근은 전부 거부되는 구조이다.
- 테이블 대상 `grant select/insert/...`도 **0건**.
- 공개 RPC **67개**만 `grant execute ... to anon, authenticated`(예: `pingpong_login/signup/me`, `pingpong_match_result`, `pingpong_gacha/buy/equip`, `pingpong_fish_cast/finish/sell`, `pingpong_commute_start/finish/gacha`, `pingpong_xmas_gift_open/status`). 클라이언트(`src/account.js`)가 실제로 부르는 함수와 일치한다.
- 내부 도우미 `pingpong__*` **54개 전부** `revoke all ... from public, anon, authenticated`(예: `77_week_boost.sql:17` `pingpong__boost_pct`, `85_xmas_fish_price.sql:47` `pingpong__fish_price`). **grant된 내부 함수는 0개.**
- `security definer` 함수 중 `search_path`가 없는 함수: **0개**(전원 명시). 단, 아래 §2.3 불일치 참조.
- 관리자 승격 경로 없음(확인): `is_admin` 컬럼·관리자 역할·관리자 토큰·관리자 RPC는 본섭 SQL에 전무. `admin` 문자열은 금칙어 목록에만 나옴(`54_commute_rank.sql:69`). anon 키로는 관리자 권한을 얻을 방법이 파일 기준으로는 없다.

### P2 — commute 테이블 6개 revoke 누락 (방어 깊이)
| 테이블 | 생성·RLS 위치 | 상태 |
|---|---|---|
| `pingpong_commute_runs` | `supabase/51_commute_coins.sql:25` | RLS O, **revoke 없음** |
| `pingpong_commute_save` | `supabase/52_commute_garage.sql:29` | RLS O, **revoke 없음** |
| `pingpong_commute_top`, `pingpong_commute_fame` | `supabase/54_commute_rank.sql:39,58` | RLS O, **revoke 없음** |
| `pingpong_commute_moves` | `supabase/55_commute_move.sql:18` | RLS O, **revoke 없음** |
| `pingpong_commute_oldcredit` | `supabase/56_commute_move_more.sql:24` | RLS O, **revoke 없음** |
- 나머지 28개는 명시적 `revoke all ... from anon, authenticated`가 있다(예: `01_accounts.sql:35-36`, `13_match_check.sql:40`, `73_bigfish_grant.sql:39`). 6개도 RLS+정책없음+테이블 grant 없음이라 파일 기준으로는 직접 접근이 막힌다. 단, 이는 Postgres/Supabase 기본 동작에 의존하는 것이지 명시적 revoke가 아니므로 방어 깊이 누락이다. 라이브 DB에서 실제 권한 확인 필요(미확인).
- **수정 방향 (86번 SQL):** `revoke all on public.pingpong_commute_runs, pingpong_commute_save, pingpong_commute_top, pingpong_commute_fame, pingpong_commute_moves, pingpong_commute_oldcredit from anon, authenticated;`

### P2 — `pingpong__count_gacha` 미revoke
- **근거:** `supabase/12_ach_people.sql:27-38`에 정의된 트리거 함수(`returns trigger`, `players` 코인 차감 시 실행)로, **revoke도 grant도 전혀 없다.** Postgres 기본값은 함수 EXECUTE를 PUBLIC에 허용하므로 파일 기준으로는 anon 호출 가능 상태일 수 있으나, 트리거 함수는 `OLD`/`NEW` 없이 직접 부르면 실패할 가능성이 높아 실제 악용 가능성은 낮다 — **미확인**(PostgREST 노출 여부·라이브 권한 미확인).
- **수정 방향 (86번 SQL):** `revoke all on function public.pingpong__count_gacha() from public, anon, authenticated;`

### P2 — `search_path = public`만인 security definer 함수 40개 정의(25개 함수)
- SD 정의 181개 중 40개 정의(25개 distinct 함수)가 `set search_path = public`만 사용하고 `extensions`를 포함하지 않는다. 해당 함수: `pingpong_ranking`, `pingpong_fish_rank`, `pingpong_fish_bag`, `pingpong_fish_news`, `pingpong_cat_list/feed/wear/pet`, `pingpong_goal_status/claim`, `pingpong_now`, `pingpong_rm_skill`, 내부 `pingpong__shop_json/__ach_check/__ach_grant/__ach_json/__mission_grant/__goal_counts/__goal_done/__goal_in/__h2h_json/__cm_nick`, revoke 상태인 `pingpong_commute_import_reset/move_list/unlink` 등. 나머지 SD 함수는 `set search_path = public, extensions`(예: `01_accounts.sql:82,105,131`).
- **당장 악용 경로는 확인되지 않음:** `public`만인 SD 함수 중 extension 함수(`crypt`, `gen_salt` 등)를 비한정 호출하는 함수는 0개이다. search_path 탈취는 `public` 스키마에 객체를 만들 수 있는 권한이 필요한데, anon/authenticated는 PG15+ 기본값상 `public`에 CREATE 불가(전제, 라이브 미확인)이다.
- `search_path`가 없는 비-SD 함수(`pingpong__nick_key` `01_accounts.sql:41`, `pingpong__boost_pct` `77_week_boost.sql:13` 등)는 전부 invoker 권한의 `language sql` 도우미로 RLS 우회가 없어 실질 위험은 낮다. 다만 `pingpong__boost_pct`는 이벤트 부스트(+150%)의 핵심이라 86번에서 정의 시 `search_path`를 붙이는 것이 좋다.
- **수정 방향 (86번 SQL):** 해당 25개 함수를 `set search_path = public, extensions`로 다시 정의(본문 그대로).

### 주의 — 이관용 함수 6개는 절대 grant 금지
- revoke만 있고 grant 없음(의도된 비활성화): `pingpong_commute_import`(`54_commute_rank.sql:301`), `pingpong_commute_import_credits`(`56_commute_move_more.sql:42`), `pingpong_commute_import_reset` / `move_list` / `unlink` / `unmove`(`57_commute_move_undo.sql:218,264,283,302`). 특히 `pingpong_commute_import(jsonb)`·`import_credits(jsonb)`는 외부 데이터를 통째로 받아들이는 이관 함수이다.

### P1 — 구형 정산 함수 폐쇄가 "14/33번 파일 실행 순서"에 의존 (라이브 미확인 시 P0)
- 파일 번호 순서대로 권한 이벤트를 추적하면 최종 상태는 전부 "닫힘"이다:

| 함수 | 최종 상태 | 근거 |
|---|---|---|
| `pingpong_match_finish` ("이겼다"를 그대로 믿는 구형 정산) | 닫힘(파일상) | `33_close_old_finish.sql:9` `revoke execute ... from public, anon, authenticated` |
| `pingpong_finish_match`, `pingpong_record_match`, `pingpong_ach_match`, `pingpong_ach_people` | 닫힘(파일상) | `14_close_old.sql` (revoke 4개) |
| `pingpong_record_rally` | 닫힘(파일상) | `18_security.sql`에서 revoke (02에서 grant된 뒤) |

- **그러나 `33_close_old_finish.sql` 헤더 자체가 경고한다:** "13·18·19·24·27을 다시 실행하면 옛 함수가 다시 열리니, 그 뒤에는 이 파일도 다시 실행" — 13/18/19/24/27번 파일은 **함수 재정의와 함께 `grant execute ... to anon, authenticated`를 포함**하고 있다. 14번도 마찬가지이다. `CREATE OR REPLACE`는 기존 grant/revoke를 유지하므로, 폐쇄 상태는 파일 내용이 아니라 **"14/33을 마지막에 실행했다"는 실행 순서에 의존**한다.
- **악용 시나리오:** 운영자가 77번 계열 정산 함수를 고치는 86번 SQL을 실행했는데 그 파일이 옛 `pingpong_match_finish` 정의를 포함하거나, 과거 파일을 재실행하면, 공격자는 anon 키만으로 `pingpong_match_finish`를 직접 호출해 경기 없이 코인·승수·업적을 쌓을 수 있다(14번 헤더: "예전 함수들은 브라우저가 보낸 '이겼어요'를 그대로 믿어서, 경기 없이 불러도 코인·승수·업적이 쌓였다"). `sql-to-run.md`에 14/33 재실행이 절차로 남아있는지는 이번 감사 범위를 벗어나 미확인이다.
- **수정 방향:** **86번 SQL 말미에 14/33의 revoke 5건(`pingpong_match_finish`, `pingpong_finish_match`, `pingpong_record_match`, `pingpong_ach_match`, `pingpong_ach_people` + `record_rally`)을 매번 포함**하는 규칙을 `sql-to-run.md`에 명문화. 이후 어떤 파일을 재실행해도 86번을 다시 실행하면 닫힘. **출시 전 라이브 확인 필수:** Supabase 대시보드에서 위 함수들의 revoke 여부를 직접 확인할 것. 32번 주석은 "main 합치기 뒤 33 실행"을 전제로 하므로, **33이 아직 미실행이면 옛 함수(브라우저 주장 그대로 신뢰)가 여전히 열려 있는 P0급 구멍**이다.

### P1(미확인) — 옛 09시 프로젝트: `admin_stats` / `admin_runs` 서버 측 상태 불명
- 관리자 통계는 `admin_stats`(`public/until09/js/04-admin.js:59`, `p_key` 전달), 상세 분석은 `admin_runs`(`public/until09/js/admin-explore.js:24`)를 부른다. 진입은 로비 제목 3초 안에 7번 누르기(`04-admin.js:7-17`). 비밀번호는 코드에 하드코딩돼 있지 않고 사용자가 입력창에 입력해 `sessionStorage`에 잠시 둔다(`04-admin.js:33-63`, `admin-explore.js:13-27`). 단, **관리자 비밀번호는 단일 공유 비밀**이고, 서버 측 brute-force 방어(`admin_config` 검증 함수)는 이 레포에서 읽지 않았다(**미확인**). 비밀번호가 `sessionStorage` 평문 저장이라 XSS 시 탈취 가능하다.
- `supabase/until09-export.sql`은 옛 서버에서 탁구 서버로 기록을 옮기는 일회성 내보내기 스크립트로, `pg_temp.smash_snap()` 임시 함수만 만들고 옛 서버 테이블을 바꾸지 않는다(`:1-9`). 단, 내보낸 JSON에는 기기 ID가 포함되므로("복사한 글에는 기기 ID가 들어 있으니 다른 곳에 붙여 넣지 말 것", `:10`) 운영자 취급 주의가 필요하다.
- **수정 방향:** 라이브 확인 우선(§1의 P1과 동일). `adminKey`의 `sessionStorage` 평문 저장을 메모리 변수로 변경(코드 수정). 확인 후 필요 시 86번 SQL 상당(옛 프로젝트 기준)으로 잠금 추가.

---

## 3. 인증 / 계정

### 확인된 양호한 설계
| 항목 | 근거 |
|---|---|
| PIN은 bcrypt `crypt(p_pin, gen_salt('bf', 8))`로만 저장, 평문 없음 | `supabase/01_accounts.sql:112` (가입), `:139` (변경) |
| 세션 토큰은 24바이트 난수(`gen_random_bytes(24)`, 192비트)를 hex로 발급하고 `sha256` 해시만 PK로 저장 | `01_accounts.sql:48-56` (`pingpong__new_session`) |
| PIN 변경 시 다른 브라우저 세션 전부 삭제 | `01_accounts.sql:133-149` (`pingpong_change_pin`) |
| 로그아웃은 해당 토큰 1개만 삭제 | `01_accounts.sql:152-158` |
| 닉네임 중복은 `nick_key = lower(btrim(nick))` unique로 차단 | `01_accounts.sql:15-17, 105-115` |
| PIN 분실 복구 절차는 운영자 SQL 직접 초기화(`0000`으로 교체)가 확정 절차 | `01_accounts.sql:164-167` 주석 |
| `pingpong__player_json`은 `id/nick/전적/best_rally`만 반환 | `supabase/02_records.sql:28-35` — `pin_hash`·`token_hash`·`coins` 등 민감 필드를 반환하는 RPC는 찾지 못함 |

### P1 — PIN 4자리 무차별 대입: 계정당 잠금만 있고 RPC/IP 레벨 rate limit 없음
- **근거:** `supabase/01_accounts.sql:76-90`. 5회 실패 시 `fail_count=0, locked_until=now()+5분`. 그 외 제한 없음. 코드·SQL·`api/` 전체에서 `rate limit / throttle / CAPTCHA` 관련 코드 **없음**(grep 무결과).
- **계산:** 5회/5분 = 시간당 60회, 하루 1,440회. PIN 공간 10,000개 → 최악 약 7일, 평균 약 3.5일이면 한 계정을 뚫을 수 있다. 잠금 후 `fail_count`가 0으로 리셋돼 같은 속도로 무한 반복 가능. IP당 제한이 없어 여러 IP·여러 계정 병렬 시도도 막히지 않는다. 자동화는 anon 키만으로 RPC 직접 호출이면 된다.
- **악용 시나리오:** 공격자가 목표 닉네임을 알고 `pingpong_login`을 스크립트로 5회씩 반복 호출. 5분 대기 중에도 다른 계정 시도 가능. 뚫리면 토큰 발급 → §3.2와 연결.
- **부가 — 닉네임 존재 여부 오라클:** `login`이 `no_user` / `wrong_pin` / `locked`를 구분해 반환(`01_accounts.sql:70-89`)하고 `signup`은 `taken`을 반환하므로 닉네임 열거가 가능하다(P2, §3.5).
- **수정 방향 (86번 SQL + 코드):** (a) 잠금 누진제(5회→5분, 반복 시 30분/1시간) 및 `fail_count` 리셋 방식 변경 — 86번 SQL로 `pingpong_login` 재정의. (b) 진짜 IP 기반 제한은 SQL 안에서 얻을 수 없으므로 Vercel Edge/함수 앞단 또는 Supabase 대시보드 측 제한이 필요 — 코드 수정. (c) bcrypt cost는 §3.3 참조.

### P1 — 토큰 탈취 = 계정 완전 탈취. PIN 변경에 기존 PIN 불필요, 세션 목록·전체 무효화 수단 없음
- **근거:** `pingpong_change_pin(p_token, p_new_pin)`은 토큰만 확인하고 기존 PIN을 묻지 않음(`01_accounts.sql:133-149`). 토큰 하나로 로그인·코인 사용·뽑기·판매·경기 정산·PIN 변경까지 전부 가능하고, 변경 시 **공격자가 피해자의 모든 세션을 삭제**할 수 있다(역으로 피해자는 PIN을 모르면 재로그인 불가 → 운영자 초기화(`0000`)까지 계정 접근 불가).
- **토큰 특성:** `localStorage` 평문 저장(`src/account.js:18-21, 53-56`, 키 `smash-token`/`smash-token-<acct>`). XSS·공유 PC·브라우저 확장 등 한 번 유출되면 끝. 기기·IP 바인딩 없음. 세션 수 제한 없음(`pingpong__new_session`은 만료분만 삭제, `01_accounts.sql:50-55`).
- **세션 만료:** 30일, **모든 RPC 호출 시 `pingpong__session_player`가 30일로 연장**(`01_accounts.sql:58-70`). 활동 중인 토큰은 사실상 무기한 유효. 절대 만료 없음.
- 로그아웃(`pingpong_logout`)은 제시한 토큰 1개만 지우므로, 탈취당한 다른 토큰은 살아남는다. 피해자가 할 수 있는 자구책은 PIN 변경(공격자 세션 삭제)인데, 공격자가 먼저 PIN을 바꾸면 이마저 불가.
- **수정 방향 (86번 SQL):** (a) `change_pin`에 기존 PIN 검증 파라미터 추가(클라이언트 `src/account.js:113`도 함께 수정). (b) "모든 세션 무효화" RPC 추가(로그아웃 화면에 버튼). (c) 세션 목록 조회 RPC(관리자용 또는 본인용). (d) 슬라이딩 연장 유지하되 절대 만료(예: 발급 후 90일) 추가 — 86번 SQL로 `pingpong_sessions`에 `created_at` 기준 만료 검사 추가. 세션 유효기간 단축(30일→예: 7일)도 86번 SQL에서 `pingpong__new_session`/`__session_player`의 interval 변경으로 가능하다.

### P2 — bcrypt cost 8: 해시 유출 시 오프라인 대입이 매우 쉬움
- **근거:** `gen_salt('bf', 8)`(`01_accounts.sql:112, 140, 166`). cost 8은 2^8라운드로 낮다. 평상시에는 `pin_hash`가 RLS로 anon에 노출되지 않으므로 직접 위험은 낮지만, DB 유출·백업 유출 시 4자리 PIN(1만 개)은 cost 8 기준 수 분 내 전수 대입 가능.
- **수정 방향 (86번 SQL):** 신규 가입·PIN 변경 시 `gen_salt('bf', 12)`로 상향. 기존 해시는 다음 PIN 변경 때까지 8로 남는 점(점진 마이그레이션) 유의. 코드 수정 불필요.

### P2 — 닉네임 금칙어 없음: `admin`·`운영자` 사칭 가능
- **근거:** `pingpong_signup`은 닉네임 길이 1~10자만 검사(`01_accounts.sql:109`). 문자 종류·금칙어 검사 없음. 금칙어 목록(25개: 욕설·`fuck`·`shit`·`sex`·`admin`·`운영자`·`관리자`)은 **09시 명예의 전당 이름에만** 있음(`supabase/54_commute_rank.sql:60-78`, 미러 `src/games/commute/rules.js:62`). 닉네임·소원·채팅 등 다른 이름 입력란에 금칙어 검사가 있는지 grep상 확인되지 않음(미확인: 전수 검색은 했으나 `bad_word`/`금칙` 관련 코드는 54번과 그 미러만 발견).
- **악용 시나리오:** 닉네임 `운영자`·`admin`으로 가입해 신규 유저에게 PIN·토큰을 요구하거나 가짜 공지. `nick_key`는 소문자·공백 제거만 하므로 대소문자·공백 변형 사칭도 가능(예: `운영자 `, `Admin`).
- **수정 방향 (86번 SQL):** `pingpong_signup`에 54번 목록을 재사용하는 이름 검사 추가(닉네임은 1~10자라 54번의 2~10자·문자 제한과 별도 조정이 필요). 코드 수정은 미러 동기화 수준.

### P2 — 무제한 가입 (스팸)
- **근거:** `pingpong_signup`(`01_accounts.sql:104-122`)에 속도 제한·CAPTCHA가 없어, anon 키만으로 닉네임을 무한 생성해 DB를 채우는 스팸이 가능하다(닉네임 1~10자, PIN 4자리 숫자만 검증). 운영상 P2.
- **수정 방향:** 가입 속도 제한(예: IP·시간당 가입 수)은 Vercel/Supabase Edge 차원에서 검토. 당장은 모니터링 수준.

### P2 — 닉네임 존재 여부 오라클
- `login`의 `no_user`/`wrong_pin` 구분, `signup`의 `taken` 반환으로 닉네임 열거 가능(§3.1 부가). 응답 통일은 UX와 상충하므로, 당장은 모니터링 수준으로 두고 PIN 잠금 누진과 함께 검토.

### 손님(guest) — 서버 식별자 없음, "로그인 안 함" 그 자체
- **근거:** `src/account.js:22-24, 88-96` — `guest=true, loggedIn=false, player=null`이 전부. 서버에 guest 테이블·guest 토큰 없음. `matchJoin`·`matchFinish` 등 모든 서버 RPC 호출 함수는 미로그인 시 RPC를 보내지 않고 `{status:'guest'}`를 바로 반환(`src/account.js:124-130, 140-145` 등).
- 서버가 손님을 아는 유일한 경우: (a) 경기 상대 쪽에 로그인한 `match_players` 행이 없을 때 `opp_key='…:guest'`로 취급(`77_week_boost.sql:155-158`). 즉 손님은 "상대 없음"과 동일. (b) 대어잡이에서만 클라이언트가 보낸 6~16자 영숫자 문자열을 `g:<guestKey>`로 씀(`supabase/73_bigfish_grant.sql:42-51`) — 인원수 세기용, 인증 아님.
- **손님 권한 범위:** 기록 저장 없음. 랭킹·명예의 전당·소원 목록 등 읽기 전용 조회는 손님도 가능(`src/account.js:327, 339, 538, 560, 578`). 실시간 경기 자체는 Realtime/WebRTC로 참여 가능하나(방 코드만 알면) 서버 기록·코인·전적은 일절 남지 않는다.
- **혼동 주의:** 손님은 어떤 서버 식별자도 없으므로, **같은 사람이 손님으로 여러 경기를 해도 서버는 모두 하나의 `guest` 상대**로 묶어 셈(§4.1 참조). 반대로 손님 "계정"을 정지·추적할 방법이 없다.

---

## 4. 부정방지

공통 전제(양호): 코인·확률·가격의 서버 계산은 `now()`/서버 시각 기준이라 **클라이언트 시계 조작은 통하지 않는다**. `pingpong__fish_near`의 기포는 서버 시각 결정적 함수(`supabase/47_fish_bubbles_arms.sql`), 시세도 서버 회차 결정적(`85_xmas_fish_price.sql`). 클라이언트가 보내는 숫자는 대부분 clamp된다. 단, 아래 항목들은 clamp·상한만으로는 막히지 않는다.

### P0 — 경기 정산 `pingpong_match_result` (77번): 꼭두각시(부계정) 회전으로 상대별 상한·승수 무력화
- **확인된 방어(77번):** 이중 정산은 `reported_at is not null → done` + 경기 행 `for update` 잠금(`77_week_boost.sql:112-120`)으로 막힘. 25초 미만 `too_fast`, 1시간 초과 `too_old`는 서버 `started_at` 기준(`:118-119`). `started_at`은 첫 `match_join` 시 서버 `now()`로 생성돼 클라이언트가 못 정함(`13_match_check.sql:44-72`). 동시 경기는 `stale` 검사(`77_week_boost.sql:126-132`). 퍼펙트·랠리 입력은 0~3으로 clamp(`:110-111`). 양쪽 승리 주장은 `disputed=true`로 표시되고 승패·승리 코인·업적·연승에서 제외(`:150-162, 175, 196`).
- **구멍 1 — 20초 타임아웃 후 자기 말대로 정산:** 상대 쪽에 로그인한 사람이 있는데 아무도 보고하지 않으면, 최초 보고자는 20초 뒤 자기 주장대로 정산받음(`77_week_boost.sql:150-162`: `agreed`/`conflict`가 없고 `claimed_at` 20초 경과 시 진행). `rec=true`가 돼 **승수·패수·연승·랭킹에 그대로 들어간다.**
- **구멍 2 — 상대별 상한이 상대 ID 기준:** `played`는 `opp_key = 모드:상대ID들`별 당일 정산 수로 셈(`:165-170`). 1~5판 전액, 6~10판 참여(+10)만, 11판부터 0. 손님 상대는 전액 5판까지, 6판부터 0(`:171-176`).
- **악용 시나리오(구체적):** A(본계정)와 B(부계정, 가입은 닉네임+PIN 4자리만으로 무료·무제한)를 두 브라우저/탭(`?acct=1/2` 토큰 분리, `src/account.js:13-14`)에서 로그인. A가 경기 UUID를 만들고(`src/account.js:120-123`, 클라이언트 생성 UUID — 서버는 방 코드·Realtime 참여 여부를 전혀 검증하지 않음) A·B가 각자 `match_join`(30초 이내, `13_match_check.sql:63-70`). 25초 대기 후 A만 `p_won=true, p_perfect3=3, p_rally10=3`으로 보고, B는 보고하지 않음. 20초 뒤 A는 승리로 정산(참여 10 + 승리 10 + 퍼펙트 15 + 랠리 15 = 50코인, 이벤트 +150% 시 125코인, 3연승마다 +15 추가). B가 그 경기를 보고하지 않아도 A의 기록은 남는다. **다음 판은 새 부계정 C를 만들어 같은 방식 반복 → 상대별 5판 상한이 매번 초기화된다.** 1판당 약 45초(25초+20초)로, 시간당 약 80판의 승리·코인 파밍이 가능하다. 랭킹(`wins` 합계)도 같은 방식으로 부풀릴 수 있다. 손님 상대로는 이게 안 되는 이유가 `guest` 키가 전부 하나로 묶이기 때문인데, 부계정은 그 묶음을 우회한다.
- **구멍 3 — `disputed`여도 참여·퍼펙트·랠리 코인은 나간다:** 양쪽이 모두 "이겼다"고 하면 승리 코인만 빠지고 참여 10 + 퍼펙트/랠리 최대 30은 그대로 지급됨(`:177-196`의 `full_coins` 분기는 `disputed`와 무관). 즉 조작 시도 자체가 손해가 아니다. `disputed`는 표시만 되고 자동 제재·코인 회수가 없다.
- **구멍 4 — 경기 실체가 없음:** 서버는 점수·랠리 내용을 전혀 받지 않는다. `match_join` + 25초 대기만으로 정산이 열린다. 실제 탁구 랠리를 한 번도 치지 않고 RPC만으로 코인·전적을 쌓을 수 있다(위 시나리오가 그 자체).
- **P0인 이유:** 랭킹·전적이라는 공개 지표와 코인 경제를 동시에, 상한 설계 의도를 정면으로 우회하며, 실행 난이도가 매우 낮다(부계정 가입이 무료·무인증).
- **수정 방향 (86번 SQL, 코드 수정은 클라이언트 대기·표시 정도만):** (a) **타임아웃 정산은 코인만 주고 승패·연승·랭킹에는 넣지 않기** — `rec`를 `agreed`일 때만 true로(상대가 "졌다"고 보고해야 승리 인정). 이것이 가장 핵심. (b) 상대별 상한에 더해 **계정당 하루 경기 코인 총상한**(예: 하루 경기 코인 500) 추가. (c) 신규 계정(가입 당일·경기 수 0)은 상대 전적·승수에 반영하지 않거나, 상대가 일정 판수 이상을 치른 계정일 때만 전액. (d) `disputed` 판은 퍼펙트·랠리 보너스도 제외. (e) 장기적으로 경기 점수(호스트가 브로드캐스트한 최종 스코어)를 정산 입력에 포함시키는 방안은 Realtime 메시지 위조가 가능해 완전한 해결이 아니므로, 위 (a)~(c)가 우선.

### P2 — 혼자 하기 `pingpong_ai_rally` (77번): 상한은 견고, 최장 랠리 랭킹은 "기다리기"로 조작
- **확인된 방어:** 인정 횟수 `allowed = floor(지난 호출 후 경과초 / 1.2) + 1`, 최대 1000으로 clamp(`77_week_boost.sql:42-46`). 하루 상한 평시 250 / 이벤트 625, `players` 행 `for update`로 동시 호출 직렬화(`:42`) — **여러 세션·두 브라우저 동시 호출로 상한을 새게 할 수 없다**. 3번 쳐야 1코인(`total/3`). 서버 시각 기준이라 클라이언트 시계 조작 무의미.
- **구멍 — `best_rally`는 플레이 증명이 아니다:** `best_rally = greatest(best_rally, hits)`(`:62-64`). `hits`는 경과 시간으로만 상한이 정해지므로, 20분(약 1,200초) 기다렸다가 한 번 `p_hits=1000`을 보내면 실제로 공을 한 번도 치지 않고 최장 랠리 1,000을 기록할 수 있다. 첫 호출은 `ai_at`이 null이면 `allowed=0`이라 0부터 시작하지만, 이후로는 대기만으로 쌓인다. 코인은 하루 상한에 묶여 있어 피해는 랭킹(`pingpong_ranking('rally')`)에 국한된다.
- **악용 시나리오:** 랠리 랭킹을 노리고 탭을 열어둔 채 20분 대기 → 1회 호출로 1,000 기록. 여러 계정으로 반복하면 랭킹 상위 장악 가능.
- **수정 방향:** (a) 랭킹에서 `best_rally`를 빼거나, 하루 증가분 상한(예: 1회 호출당 최대 +100)을 두는 86번 SQL. (b) 근본적으로는 클라이언트가 랠리 진행 중 주기적으로 보내는 비콘을 서버가 받아야 하는데, 이 역시 위조 가능하므로 랭킹 용도 축소가 현실적. 코드 수정은 랭킹 표시 정책 수준.

### P1 — 낚시 `pingpong_fish_cast` / `pingpong_fish_finish` (82번): 무료 무제한 리롤
- **확인된 방어:** 결과(어종·등급·cm)는 서버 `random()`으로 굴림(`82_xmas_fish.sql:40-78`). 최소 시간은 서버 `clock_timestamp()` 기준 경과(`82_xmas_fish.sql:128-131`: 잡동사니 4초 / 일반 6초 / 희귀·전설 11초 미만이면 `too_fast`). 가방은 합계 30칸(`:138-141`). 판매 하루 한도 1,000코인은 `pingpong_fish_sell`에서 `players` 행 `for update`로 강제되고 부분 판매까지 처리됨(`supabase/49_plaza_food.sql:318-356`). 시세는 서버 결정적 함수(85번)라 클라이언트가 가격을 못 정한다. 행운 주사위도 서버에서 굴린다(66번·82번).
- **구멍 — 던지기 무료 무제한 리롤:** `pingpong_fish_cast`에 **비용·쿨다운·하루 횟수 제한이 없다**. 한 번 던진 결과는 `players.fish_cast` 1칸에 덮어써지므로, 마음에 안 들면 다시 던지면 된다. 등급 확률은 기포 근처(`near`) 2일 때 일반:희귀:전설 = 25:55:20(`82_xmas_fish.sql:48`). 기포 위치는 서버 시각 결정적이라 클라이언트 미러(`src/games/fishing/rules.js`)로 계산 가능하고, UI에도 보인다.
- **악용 시나리오:** 스크립트로 `fish_cast`를 반복 호출해 전설(또는 원하는 xmas 한정어·큰 cm)이 뜰 때까지 리롤 — 전설은 `near=2` 기준 약 5번에 1번꼴. 뜬 뒤 11초만 기다려 `fish_finish`로 확정. 전설 탁구채 1%(`:38-44`)도 같은 방식으로 리롤해 전종 수집 가능. 크기(cm)도 던질 때 정해지므로 큰 개체만 골라 잡아 월척·크기 랭킹(`pingpong_fish_rank`, `pingpong_bf_fame`)을 조작할 수 있다. 도감 완성 업적도 리롤로 가속된다. 참고로 `fish_cast`는 `players` 행 잠금도 없어 동시 호출 경합 시 마지막 것만 남는다(피해는 작다).
- **수정 방향 (86번 SQL 중심):** 던지기 쿨다운(예: 5초) 또는 하루 던지기 횟수 상한을 `players`에 칼럼 추가해 강제 — 86번 SQL.

### P1 — `fish_finish` 행 잠금 누락으로 동시 잡기 중복 가능 (코드상 경합, 재현 미확인)
- **근거:** 82번 `fish_finish`는 `gacha`·`ai_rally`·`commute_finish`와 달리 `select … for update`가 없다. `c := pl.fish_cast`를 읽고 `fish_cast=null`로 지우는 사이에, 같은 cast id로 두 번 동시 호출하면 두 트랜잭션이 모두 검사를 통과할 수 있다. 그러면 가방·도감·`fish_log`·코인 지급이 중복될 수 있다. `fish_cast`는 1칸이라 한 번 성공하면 두 번째는 `no_cast`가 되어야 하지만, **동시 실행 시점**에는 둘 다 성공할 수 있는 구조. 실제 DB 격리 수준·타이밍에 따라 달라지므로 재현은 미확인이나, 코드상 명백한 누락.
- **수정 방향 (86번 SQL):** `fish_finish` 시작 부분에 `select … for update` 추가. 코드 수정 불필요.

### P2 — 낚시 품질·퍼펙트·비 여부는 클라이언트 주장
- `p_q`(0~3)는 범위만 clamp되고, 41번 파일이 "별은 서버가 확인 못 함 → 범위만 자름"을 명시함(`supabase/41_fish_quality.sql:5-7`). 값 배율 ★★★ ×1.3 / ★★ ×1.1 / ★ ×1.0 / 무별 ×0.8이라 항상 `q=3`을 보내면 된다. 하루 판매 한도 1,000이 있어 코인 피해는 제한적이나, 가방 칸이 종류×별이라 별을 속이면 가방 구성도 왜곡된다. `p_perfect`도 마찬가지 — 항상 true를 보내면 `fish_pr` 연속 기록이 쌓여 `fish_perf10` 업적(코인 보상)을 쉽게 받는다. `p_ok=false`는 페널티 없이 연속 기록만 초기화.
- `p_rain`은 클라이언트 주장: 조건 물고기(비) 포함 여부는 `coalesce(p_rain,false)`로만 결정됨(`82_xmas_fish.sql:60-63`). 항상 `true`를 보내면 비 조건 물고기가 항상 후보에 들어간다. 실제 날씨는 서버가 확인하지 않는다.
- **수정 방향 (86번 SQL):** 품질은 서버 검증이 사실상 불가능하므로, 배율을 없애거나 `p_perfect`와 연동해 서버가 일관성을 검사(예: `q=3`이면 `p_perfect=true` 필수)하는 정도로 완화 — 86번 SQL + 클라이언트 미러 수정. `p_rain`은 서버가 날씨 API를 직접 확인하거나, 조건 물고기 후보에서 제외 — 코드·서버 설계 변경 필요.

### P2 — 뽑기 `pingpong_gacha` (81번): 서버 난수·천장은 견고, 무료 50회의 부계정 남용은 이전 불가라 제한적
- **확인된 방어:** 가격은 1회 100 / 10회 900, `p_count`가 1·10이 아니면 `bad`(`81_xmas_gacha.sql:40-44`). 확률은 서버 `random()`으로 굴림(일반 70 / 고급 25 / 전설 5, `r<0.05→전설, r<0.30→고급`). 천장은 char·arena 40회, xmas 25회(`:40-41, 66`). `players` 행 `for update`로 동시 뽑기 직렬화(`:51`). 중복은 `inventory` insert 경합으로 판정해 조각 2/6/30 지급(`:75-80`). 무료 뽑기는 `free_pulls >= p_count`일 때만 전액 무료이고, 부족하면 전액 유료라 부분 무료 꼼수 없음(`:52-54`).
- **무료 50회 남용 여부:** `free_pulls` 기본값 50은 모든 신규 계정에 주어짐(`supabase/25_free_pulls.sql:18`). 가입에 이메일·본인 확인이 없어 부계정을 무제한 만들 수 있다. 다만 코인·아이템 이전(선물·거래) 함수가 코드·SQL 어디에도 없어, **부계정의 무료 뽑기 결과를 본계정으로 옮길 수 없다**. 따라서 피해는 "전설을 잔뜩 가진 부계정이 여럿 생긴다"는 수준에 그치고, 본계정 강화·랭킹에는 직접 영향이 없다. 단, 뽑기 결과 자체가 계정 귀속 수집 요소라 부계정으로 xmas 전설을 확정적으로 얻는 것은 가능하다(50회면 xmas 천장 25회 기준 최소 1~2회 전설 보장).
- 사소한 결함(미확인·P2 이하): 천장 판정 후 해당 등급 아이템이 `on_sale`이 아니면 낮은 등급으로 폴백되는데, 이때 `pity`가 초기화되지 않고 증가만 함(`:67-72`) — 전설 아이템이 전부 판매 중지된 통에서는 천장이 영원히 안 터진다. 운영상 주의 사항.
- **수정 방향:** 현행 유지가 가능. 강화하려면 (a) 무료 뽑기를 가입 즉시 50회가 아니라 출석·일일 보상으로 분할 지급 — 86번 SQL + 코드. (b) 부계정 방지는 본인 확인 없이는 실효성이 낮아 권장하지 않는다.

### P2 — 09시 `pingpong_commute_finish` (83번): 클라이언트 시계 무의미하나, "운전 증명"이 없어 방치 파밍 가능
- **확인된 방어:** `p_secs`는 `least(입력, started_at부터 경과초 + 2, 3600)`으로 clamp(`83_xmas_commute.sql:141-142`). `started_at`은 `commute_start` 시 서버 `now()`라 클라이언트 시계 조작은 +2초 슬랙 외에는 무의미. 코인은 2초에 1코인(일반 모드 60초까지, 무한은 계속), 로드스터·썰매 +20%는 서버의 `runs.car`로 결정(`:143-144`). 하루 상한 평시 1,000 / 이벤트 2,500, `players`+`runs` 행 `for update`로 이중 정산 방지(`83_xmas_commute.sql:136-140`: `finished_at` 있으면 `done` 반환). `p_stat`의 점프·슬로우·명언 수도 clamp됨(`:151-153`).
- **구멍 — 운전 증명 없음:** 서버는 경과 시간만 보고, 실제로 차를 몰았는지·장애물을 피했는지 검증하지 않는다. **악용 시나리오:** `commute_start`로 판을 열고 60초 기다린 뒤 `finish` → 30코인(부스트 시 75). 하루 1,000코인까지 약 33판(약 33분 방치), 이벤트 기간 2,500코인까지 약 83판(약 83분 방치)으로 채울 수 있다. `commute_start`는 미완료 판을 `dropped=true`로 자동 정리하고(`83_xmas_commute.sql:22-27`) 판 수 제한이 없어 반복이 자유롭다. 이는 설계상 "시간 보상"에 가깝지만, 운전 실력 랭킹(TOP 10·명예의 전당)은 `secs`가 경과 시간 그대로라 방치와 실력 구분이 안 된다. 다만 TOP 10은 60초 미만 기록만, 명예는 무한모드 최고 기록만이라 방치로 최고 기록을 세우려면 오래 기다려야 하는 구조라 피해는 제한적.
- `p_stat` 중 `q`(명언 수)는 `1+floor(s/3)`까지 허용돼 클라이언트가 최댓값을 주장할 수 있으나, 이는 반려동물 입양 할인·업적 카운터용이라 코인 직접 피해는 없다.
- **수정 방향:** (a) 현행 상한 유지가 현실적(대상 10~20명, 단기 운영). (b) 강화하려면 운전 중 주기적 체크포인트(예: 10초마다 위치·속도 비콘)를 서버에 기록하고 `finish` 시 비콘 수를 검증 — 86번 SQL(비콘 테이블) + 클라이언트 코드 수정이 모두 필요하고, 비콘 위조는 가능하므로 완전 방지는 아니다.

### P2 — `localServer.js` 가짜 서버: 본섭과 혼동 가능, 동기화 경로 없음(확인됨)
- 동작 조건: `ONLINE = VITE_SUPABASE_URL && VITE_SUPABASE_ANON_KEY`(`src/net.js:8`). 환경변수가 없으면 `src/account.js:37`의 `call()`이 모든 RPC를 `localServer.js`로 돌린다. 데이터는 브라우저 `localStorage('smash-local-db')`에만 저장(`src/localServer.js:2, 318`). Realtime도 같은 브라우저 탭끼리만 통한다(`src/net.js:54`).
- `testCoins`는 `ONLINE`이면 `account.js:265-267`에서 `{status:'bad'}`로 차단되고, 로컬에서만 `local_test_coins`로 코인을 더한다(`src/localServer.js:936`). 콘솔 `window.__smash.shop.testCoins`도 같은 경로(`src/main.js:266`). **진짜 서버에는 코인 지급 함수가 없고, 로컬 코인이 서버로 동기화되는 경로는 없다**(grep상 동기화·업로드 코드 없음). 로컬에서 얻은 아이템·코인·기록은 그 브라우저 안에서만 유효하다.
- **혼동될 여지:** (a) 같은 닉네임·같은 화면으로 로컬과 본섭이 공존. 로컬에서 만든 계정·코인이 본섭 계정과 무관한데 UI가 이를 구분해 주지 않는다(오프라인 안내 문구는 `src/main.js:73-74`의 작은 표시뿐). (b) Vercel test 배포는 환경변수가 있어 `ONLINE=true`라 testCoins가 안 되지만, 로컬 개발 실행(`npm run dev` 등, 환경변수 없이)은 가짜 서버로 돌아간다. (c) `test`/`main`이 같은 Supabase DB를 쓰는 점(§5.5)과 합치면, "테스트 배포에서 번 코인이 본섭 DB에 쌓인다"는 혼동과 별개로 "로컬에서 번 코인은 본섭에 안 간다"는 혼동이 동시에 존재한다.
- **수정 방향 (코드 수정):** 오프라인 모드일 때 화면 상단에 명확한 배너("로컬 테스트 모드 — 기록이 서버에 저장되지 않음")를 상시 표시하고, `testCoins` 버튼에 "이 브라우저에서만" 문구를 이미 두고 있는 만큼(`src/ui/dress.js:516`) 이를 로그인 화면까지 확대. 서버 측 수정 불필요.

---

## 5. 방 / Realtime / TURN

### 5.1 P1 — Realtime `ev`/`go` 위조로 경기 방해 가능: 발신자 검사 없음
- **결정적 근거:** `src/ui/room.js:onRoomMsg`의 `case 'ev'`는 `if (room.host || !game) break; game.onEvent(m.ev)` — **발신자(`m.from`)를 확인하지 않는다.** 참가자(게스트) 화면은 채널에 들어온 누구의 `ev`든 그대로 적용한다. `src/game.js:363 onEvent()`는 `point`/`gameOver`/`serveReady`/`start`를 무검증 적용한다(`:502-519`에서 `gameOver` 시 즉시 승리 연출·결과 화면).
- `case 'go'`도 마찬가지: 방장 여부 확인 없이 `m.players`에 자기 id만 있으면 경기 시작(`room.js` `case 'go'`). 공격자가 위조 `go`(자기가 고른 `mid` 포함)를 보내면 게스트는 가짜 경기에 진입하고, `matchJoin(mid)`이 실제 DB에 경기 행까지 만든다.
- **코인 영향은 제한적이다 (서버가 막는다):** 양쪽 보고가 엇갈리면 `disputed=true`가 되고 승리 코인·전적·랭킹·연승이 모두 무효가 된다(`supabase/32_fair_results.sql:88,155,167,192,237`, 최신 `77_week_boost.sql` 동일). 즉 공격자는 코인을 만들 수 없지만 **피해자의 승리 보상을 날리는(denial-of-reward) 그 리핑은 가능하다.** 위조 `gameOver`를 받은 게스트가 "이겼다"고 보고하면, 진짜 방장 보고와 충돌해 해당 판은 무효 처리된다.
- `case 'in'`(스윙/토스)은 발신자가 `room.players`에 있는지를 확인한다(`room.js` `case 'in'`: `room.players.find(x => x.id === m.from)`) — **채널 외부인은 스윙을 위조할 수 없다.**
- **근본적 주의:** `m.from` 검사를 추가해도 완전한 방어는 아니다. Broadcast 페이로드는 **발신자 위조가 가능**하다(누구나 `from: <방장 id>`를 넣어 보낼 수 있다). 채널이 공개돼 있는 한, 호스트-게스트 간 비밀을 공유해도 그 비밀 자체가 채널에 노출된다. 완전한 해결은 서버 중계/서명(구조 변경)이 필요하고, 현실적 완화는: `ev`는 presence상 호스트 id와 일치할 때만 받고, `gameOver`/`point`는 경기 경과(25초·랠리 진행)와 교차 검증하고, 위조 의심 시 `disputed` 경로를 타는 것이다. **코드 수정 필요, 86번 SQL로 해결 불가.**

### 5.2 P2 — 방 코드는 광장·로비에 공개, 채널 인증 없음, 익명 관전 가능
- 코드 공간은 1만 개가 아니다. `CODE_CHARS='ABCDEFGHJKMNPQRSTUVWXYZ23456789'`(31자) × 4자리 = **31^4 = 923,521개**(`src/net.js:24-30`, `makeCode()`는 `Math.random()` 기반). 무차별 대입만으로는 현실성이 낮다.
- 그러나 **코드는 광장·로비 presence로 전원에게 방송**된다. `src/ui/plaza.js:104` `myState()`에 `code: pz.code` 포함, `:244`에서 수신 검증. `src/ui/lobbyList.js:announceRoom()`도 로비 채널에 `code/mode/score/pl(선수 목록)`을 올린다. 즉 광장에 있는 사람은 모든 탁구대의 코드를 그냥 본다. 방 코드에 비밀번호·참가 검증은 없다(`src/net.js:48-66` `joinRoom`, `joinSupabase`에 토큰·비밀번호 검사 없음).
- Supabase Realtime Broadcast는 이 구성에서 **채널별 인가가 없다**. anon 키는 번들에 공개돼 있고(`VITE_SUPABASE_ANON_KEY`), `getClient()`(`src/net.js:18-21`)로 누구나 어떤 채널이든 구독한다. RLS는 테이블에만 있고 Realtime 채널에는 적용되지 않는다. `realtime` publication, RLS 정책이 `supabase/`에 **전혀 없다**(기본값 사용).
- `listen: true` 관전자는 presence에 안 들어가고 말도 안 해서 **선수는 관중 존재를 모른다**(`src/net.js:38` 주석, `joinSupabase`의 `listen` 분기, `src/ui/plazaBubble.js:182` 관전용 `joinRoom(..., {listen:true})`). 경기 상태(점수·서브·랠리)는 `ev` 브로드캐스트 그대로 노출된다.
- 노출 채널: 경기 `pingpong-room-XXXX`, 대어잡이 `pingpong-bigfish-XXXX`(`src/games/bigfish/online.js:165`), 광장 `pingpong-plaza`, 로비 `pingpong-lobby`, 관중 `pingpong-watch-XXXX`(`src/net.js:342-346` 부근, `PLAZA_CH`/`LOBBY_CH`/`joinWatch`).
- **시나리오:** 공격자는 로그인 없이(손님, 무작위 `myId`) 광장에 들어가 아무 탁구대 코드를 읽고, 해당 `pingpong-room-XXXX` 채널을 구독한다. 코드 추측이 필요 없다. 제3자가 수업 시간에 특정 방을 몰래 관전하며 실시간 점수·전략을 외부에 중계할 수 있다. 게임 데이터라 민감도는 낮지만 "비공개 방"이라는 기대는 성립하지 않는다. 로비·광장 채널에서 타인 닉네임으로 presence를 올려 사칭할 수도 있다(presence 키도 클라이언트가 정하는 `me.id`).
- **수정 방향:** 설계상 공개임을 고지. 비공개 방이 필요하면 서버 중계 구조 변경. 당장 할 수 있는 완화: 방 코드 길이 확대·호스트 교체를 서버에서 검증, 방 입장 시 `pingpong_match_join` 토큰 같은 서버 발급 입장 증명을 Realtime private 채널(`realtime.authorization`)과 연동. SQL 86번만으로는 해결되지 않는다.

### P2 — 상대 스윙 위조: 선수 본인의 입력은 검증이 약하다
- 호스트의 `Match.swing()`(`src/match.js:157-176`)은 타이밍 판정(`judge(t - ex.t)`, `early`/`miss` 거부), 페이즈·side·slot 일치를 검사하지만, **`t`(클릭 시각)와 `dir`(-1~1)은 전적으로 클라이언트 주장**이다. 호스트는 이를 검증할 방법이 없다. 자동 클릭(퍼펙트 타이밍 봇)은 코드상 막히지 않는다. 다만 스윙 하나가 점수를 직접 만들지는 못하고(물리·판정은 호스트 PC의 `computeShot`이 계산), 코인 정산은 서버 규칙(25초·분쟁·동일 상대 상한)이 별도로 지킨다.
- `late` 보고(`reportLate`, `match.js`)는 `LET_MAX` 상한이 있어 남용 폭이 작다.
- **수정 방향:** 서버가 판정하는 구조가 아니므로 완전 방지는 불가. 코드 수정으로 이상 타이밍(지속적 0ms 오차) 탐지·경고 수준만 가능. 공개 출시 규모(교실)에서는 P2.

### P2 — 대어잡이 채널: 남의 자리로 다시 타기 가능
- `src/games/bigfish/online.js:160`에서 `rejoinId`를 클라이언트가 그대로 `me.id`로 쓴다. 코드와 멤버 id만 알면(둘 다 채널에서 보인다) **남의 선원 자리로 다시 타는(rejoin) 요청**이 가능하다. 채널에 인증이 없어 막을 수단이 없다. 영향은 게임 진행 방해 수준.
- **수정 방향:** 코드 수정(rejoin 토큰화).

### P1 — `/api/turn` 무인증·무rate limit 발급, TTL 4시간
- **근거:** `api/turn.js` 전체. `GET /api/turn`은 **무인증·무rate limit**이다. `Origin`/`Referer` 검사, 토큰, IP 제한이 전혀 없고, 누구나 `curl`로 Cloudflare TURN 자격증명을 받을 수 있다. TTL **4시간**(14400초, `TTL = 4*3600`), 허용 프로토콜은 주석대로 `turn:…:3478?transport=udp`, `turn:…:3478?transport=tcp`, `turns:…:443?transport=tcp`로 제한된다(`KEEP`). 미설정 시 503(`:11`), `Cache-Control: no-store`만 설정.
- **남용 시나리오:** 공격자가 4시간짜리 자격증명을 받아 이 게임과 무관한 WebRTC 중계(파일 공유·터널링·타 서비스 중계용)로 사용. Cloudflare TURN 사용량이 계정으로 과금되고, 악성 트래픽의 출발점이 된다. 자격증명은 TURN 중계 전용이라 DB 접근은 불가하다.
- 호출 빈도도 과하다: `src/net.js:77-90`에서 `loadTurn()`이 모듈 로드 시(페이지 열 때) 미리 호출되고, `joinRoom(rtc)` 때마다 갱신된다. 경기를 안 하는 방문자도 자격증명을 발급받는다.
- **수정 방향 (코드 수정, SQL 불필요):** TTL을 4시간 → 10~30분으로 단축, 발급을 실제 방 입장 시점으로 지연(lazy), Vercel Edge/미들웨어 per-IP rate limit 추가, Cloudflare 대시보드 사용량 알림 설정. 완전한 인증(로그인 토큰 요구)은 익명 손님 경기와 충돌하므로, TTL 단축 + rate limit이 현실적이다.

### P1 — test/main 동일 Supabase DB 공유
- **확인됨:** 채널 접두어만 분리된다(`ROOM_PREFIX`: test는 `pingpong-test-room-`, `src/net.js:14-18`; 로비·광장·대어잡이도 `pingpong-test-*`). **DB 분리는 없다.** `VITE_SUPABASE_URL`이 같고, RPC는 `IS_TEST`를 검사하지 않으므로 test 배포에서 번 코인·산 아이템·세운 전적이 본섭 DB에 그대로 쌓인다. 테스트 계정 = 본섭 계정이다.
- **수정 방향:** 코드/SQL이 아니라 **인프라**: test용 Supabase 프로젝트 분리 + 환경변수 분리. 86번 SQL로는 해결 불가. 분리 전까지는 test에서 경제 관련 테스트를 할 때 본섭 데이터 오염을 전제로 운영해야 한다. 연말 토글 문서에도 "먼저 켜면 main 화면이 모르는 물고기·아이템이 나온다"는 경고가 있다(`docs/dev/sql-to-run.md`).

---

## 6. 숨김 디버그 URL 파라미터 + `window.__smash`

전수 확인 결과. 결론부터: **온라인 상태에서 서버 상태를 바꾸는 파라미터는 하나도 확인되지 않았다.** 전부 "화면만 바뀜" 또는 "로컬 가짜 서버에서만"이다. 다만 `?qm`·`?fx`는 코드에 존재하지 않았다.

| 파라미터 | 위치 | 분류 | 내용 |
|---|---|---|---|
| `?xmas=1/0` | `src/xmas/flag.js:3-8` | 화면만 | 연말 테마 표시 토글. 서버 게이트는 별도(`on_sale`, config). 미공개 아이템을 미리 봐도 구매·획득은 서버가 막음 |
| `?dex=1` | `src/games/fishing/dex.js:148` | 화면만(스포일러) | 못 잡은 물고기도 모양·이름 미리 보기. 데이터는 번들에 이미 포함된 도감 정보다. xmas종은 `SEASON_XMAS`·보유 시에만 목록에 나옴(`dex.js` render 필터) |
| `?bg=<id>` | `src/scene.js:107-109,156` | 화면만 | 배경 시안 고정(`snow\|commute\|cyber` 등) |
| `?fps=1` | `src/main.js:248` | 화면만 | 프레임·드로우콜 표시 |
| `?ui=0.3~1.5` | `src/main.js:7` | 화면만 | UI 크기 |
| `?grade=post` | `src/scene.js:138`(`src/plazaGrade.js:11`) | 화면만 | 색보정 구방식 비교 |
| `?rtc=0` / `?turn=0` | `src/net.js:72,77` | 화면만(자기 연결만) | WebRTC/TURN 끄기. 자기 연결만 나빠짐 |
| `?lag=<ms>` | `src/net.js:289` | 화면만(로컬 전용) | `joinLocal`에서만 지연 흉내. 온라인 경기에는 영향 없음 |
| `?lite=1/0`, `?look=`, `?glass=0/1` | `src/plazaLook.js:14-22`, `src/main.js:220` | 화면만 | 경량 모드·외형·유리 효과 |
| `?clock=HH:MM` | `src/breaks.js:13-22` | **화면만 — 서버 시간에 영향 없음** | 주석에 명시: "화면 알림과 로컬 가짜 서버만 바뀐다 (진짜 서버의 코인은 서버 시계 그대로)". 온라인 시세는 `marketNow()`가 `srvNow()`(서버 시계, `pingpong_now`, `supabase/30_fish_pier.sql:117`)를 쓴다(`src/account.js` `marketNow`). 쉬는 시간 보너스·한국 날짜 정산은 서버 `now()` 기준 |
| `?acct=1\|2` | `src/account.js:13-14` | 화면만(토큰 저장소 분리) | `smash-token-<acct>` 키 분리. 서버는 토큰으로 식별하므로 세션 혼동 없음. 탭마다 다른 계정 테스트용 — 단, §4.1의 부계정 파밍에 악용되는 경로이기도 하다 |
| `?bfboat=1` | `src/games/bigfish/plazaBoat.js:170` | 화면만 | 배 단추 표시 |
| `?sleigh=1` | `src/games/commute/plazaCommute.js:35` | 화면만(시승 표시) | 서버는 소유권 검사: `pingpong_commute_start`가 `not (p_car = any(s.cars))`이면 `not_owned` 반환(`supabase/83_xmas_commute.sql:33`). 옛 4인자 버전도 5인자 버전에 위임해 동일 검사(`supabase/52_commute_garage.sql:88-92`). 미보유 썰매로 +20% 코인 받는 길은 없음 |
| `?qm=A\|B\|C` | — | **없음** | `URLSearchParams`에서 `qm`을 읽는 코드가 `src/`에 없다. `qmDebug.fake()`는 콘솔 전용(`src/ui/quickMatch.js:536-540`) |
| `?fx=...` | — | **없음** | `get('fx')`가 `src/`·`public/until09` 어디에도 없다 |
| 기타 | `?wx2, ?sea2, ?intro, ?mobile, ?addk, ?pal, ?cell, ?bake/nobake, ?boatmerge, ?gaiden`(until09) | 화면만 | 날씨·바다·인트로·팔레트 등 시안 토글 |

### `window.__smash` (`src/main.js:266`) — P2, 코드 수정
- 노출: `world/game/match/room/crowd` + `shop: {testCoins, gacha, buyItem, equipItem, myEquip}` + 기능별 디버그(`rm/qm/goal/plaza/fish/cats/props/commute/bfBoat/bfCrew/xmasWish/xmasSnow/xmasCarol/xmasAdvent/photo/album/...`).
- **`testCoins`는 온라인에서 동작하지 않는다.** `src/account.js:265-267`에서 `if (ONLINE...) return {status:'bad'}`로 차단, 실제 지급은 `src/localServer.js:936` `local_test_coins`(로컬 가짜 서버 전용). 진짜 서버에 코인 지급 함수는 없다. `__smash.shop.gacha/buyItem`은 콘솔에서 부를 수 있지만 UI와 동일한 서버 RPC라 서버 검증(코인·소유권)을 그대로 받는다.
- 디버그 훅은 화면 전용이 확인됨: `qmDebug.fake`는 가짜 모집 렌더링만, `rmDebug.demo`는 매칭 연출만(`src/ui/randomMatch.js:476`), `xmasAdventDebug.skipDay`는 `xmasGiftSkipDay()`가 온라인이면 `null` 반환(`src/account.js`).
- **주의(미확인):** `src/ui/dress.js:517`에 `btn-test-coins` 클릭 핸들러가 있다. 이 버튼이 실제 운영 UI에 노출되는지는 이번 조사에서 확인하지 못했다. 온라인에서는 무해(`testCoins`가 `bad` 반환)하지만 출시 전 노출 여부를 확인할 것.
- **수정 방향 (P2, 코드 수정):** 출시 빌드에서 `__smash`를 제거하거나 `?debug` + 빌드 플래그 뒤로 숨길 것. `?xmas/?dex/?sleigh` 등은 화면 전용이라 제거보다 "서버 게이트 유지"가 핵심이며, 현 상태로도 서버는 안전하다.

---

## 7. 개인정보 / 로그

### 7.1 `pin_hash`·세션 토큰 노출 경로: 없음(확인됨)
- `pin_hash`는 `crypt(p_pin, gen_salt('bf',8))`로 저장(`supabase/01_accounts.sql:112`), 토큰은 24바이트 난수(`gen_random_bytes(24)`)이며 DB에는 sha256 해시만 저장(`01:54-55,65`). 평문 토큰은 로그인 응답에만 한 번 나가고, 이후 요청은 토큰을 보내 서버가 해시 대조한다.
- RPC 응답용 `pingpong__player_json`은 `id/nick/전적/best_rally`만 반환(`supabase/02_records.sql:28-35`). `pin_hash`·`token_hash`·`coins` 등 민감 필드를 반환하는 RPC는 찾지 못했다. 에러 메시지(`account.js:42`의 `console.warn('[account]', fn, e)`)도 함수명·에러 객체만 찍고 토큰·PIN을 찍지 않는다.
- 단, **닉네임 존재 여부 오라클**이 있다: `pingpong_login`이 미가입 닉네임에 `no_user`를 반환(`01:82-84`)해 닉네임 존재를 확인할 수 있고, `wrong_pin`은 남은 시도 횟수(`left`)를 알려준다. 4자리 PIN(1만 개)에 5회 실패 시 5분 잠금(`01:90-100`)이 있어 온라인 대입은 느리지만, CAPTCHA는 없다. 교실 규모에서는 P2, 공개 출시에서는 P2(잠금 우회가 없는지 — 계정별 잠금이라 분산 대입 시 계정 잠금 자체가 DoS가 될 수 있음).

### 7.2 세션 토큰 보관: localStorage 평문, 30일 슬라이딩 (P1, §3.2와 동일)
- 토큰은 `localStorage` `smash-token`(`?acct=` 시 `smash-token-<acct>`)에 평문 저장(`src/account.js:13-19`). 동일 오리진 XSS나 공용 PC에서 토큰을 탈취하면 **PIN 없이 계정 전체에 접근**할 수 있다. 세션은 사용할 때마다 30일 연장(`01:67`), 로그인 시 이전 세션을 무효화하지 않는다(다른 기기 세션은 `change_pin` 때만 일괄 삭제, `01:139`). 로그아웃은 자기 세션만 삭제(`01:147`).

### 7.3 localStorage에 저장되는 것들
- `smash-token[-acct]`(세션), `smash-nick`(마지막 닉네임), `smash-local-db`(오프라인 가짜 서버 전체 상태: 코인·인벤토리 등 — 온라인과 무관), 도감 로컬 기록(`src/games/fishing/dex.js:13,62`), 고양이 집두기, 볼륨·캐럴 on/off, 안내 본 여부, `smash-lite-glass`, 낚시 소리 지연, until09 `racingGameData`(기기 `deviceId` 난수 + 랭킹 태그 `#1234`, `public/until09/js/02-online-ranking.js`·`01-data.js:80,152`). 실명·연락처·위치 정보는 어디에도 수집·저장되지 않는다.

### 7.4 닉네임·전적의 불특정 다수 노출: 설계상 공개 (P2, 인지 필요)
- 닉네임은 1~10자, 실명과 연결되는 필드가 없다(가입은 닉네임+PIN만, `01:104-115`). 다만 **닉네임이 곧 식별자**다. Realtime presence가 모든 참가자에게 `nick/title/look/연승/pid(플레이어 UUID)`를 방송한다(`src/ui/room.js:48` `me` 객체, `src/ui/plaza.js:100-104`). 랭킹 RPC(`pingpong_ranking`, `pingpong_fish_rank_all`, `pingpong_bf_fame_all`, `pingpong_commute_board`)는 **손님도 토큰 없이 호출**해 전원의 닉네임·승수·최장 랠리·최대 물고기 cm을 열람할 수 있다(`src/account.js:getRanking/getFishRankAll/bfFameAll/commuteBoard`, SQL `03_ranking.sql`·`80_rank_all_catches.sql`). 도감의 어종별 기록도 닉네임+cm을 노출한다(`dex.js:157`).
- 교실(10~20명) 전제에서는 의도된 공개이나, 공개 출시 시에는 "닉네임=실명처럼 쓰지 말라"는 안내와 랭킹 노출 범위를 고지하는 것이 좋다. 닉네임 금칙어는 09시 명예 이름에만 있고 일반 닉네임에는 욕설 필터가 없다(§3.4).

### 7.5 로그 테이블: 보유 기간·삭제 수단 없음 (P2) + 코인 ledger 부재
- 남는 정보: `pingpong_fish_log(player_id, fish_id, cm, at)`(`28:47-54`), `pingpong_matches/match_players`(경기·승패·상대), `pingpong_commute_runs`(판 기록, **플레이어당 최근 300판만 유지**하고 나머지는 삭제 — `51:45-46`), `pingpong_bf_catches`, `pingpong_fish_sold`(회차별 판매 집계), `pingpong_xmas_checkin/wishes/likes`, `pingpong_sessions`(만료분은 새 세션 발급 시 삭제, `01:54`).
- **보유 기간·자동 삭제 정책이 없다.** `fish_log`·`matches`는 무한정 쌓이며, 삭제는 수동 SQL 주석만 있다(예: `02_records.sql:103`, `10_achievements.sql:237`). 계정 탈퇴·데이터 삭제 RPC도 찾지 못했다(**미확인**: 삭제 절차가 문서에만 있는지 코드에 없는지 — SQL 전수에서 삭제 RPC 없음).
- **코인 거래 내역(ledger) 테이블은 없다** — `players.coins`는 잔액 카운터일 뿐, "누가 언제 무엇으로 몇 코인을 얻고 썼는지"는 과거로 거슬러 복원 불가. 관리자 통계에서 코인 흐름을 보려면 새 로그 테이블이 필요하다(출발점 보고서 §3·§6(c)와 동일).
- **수정 방향 (86번 SQL):** `fish_log`·`matches` 보관 기간 정책 결정 후 주기 정리 함수(예: 90일 지난 기록 삭제) + 계정 삭제 RPC 신설. 코인 ledger는 별도 설계가 필요하다.

---

## 8. 기타 공개 출시 관점

- **배포 범위:** `vercel.json`은 `main`·`test`만 배포 활성화, 그 외 브랜치 배포 차단. `/assets/*`는 `max-age=31536000, immutable`.
- **보안 헤더가 전혀 없다 (P2):** CSP, X-Frame-Options, HSTS, Referrer-Policy가 `vercel.json`·`index.html`·`bigfish.html`·`vite.config.js` 어디에도 없다. 게임이 iframe에 그대로 임베드될 수 있고(클릭재킹), CSP 부재는 localStorage 토큰 탈취(XSS) 시 피해를 키운다. **`vercel.json` headers에 추가(코드/설정 수정).** `/assets` 1년 캐시는 Vite 해시 파일명 전제 — 해시 여부 미확인이나 Vite 기본 동작상 해시된다. `api/turn.js`는 `Cache-Control: no-store`만 설정한다. CORS 설정은 `vercel.json`에 없고 Supabase 측 설정에 의존한다(**미확인**).
- **until09 하위 게임:** `public/until09/`는 동일 Supabase 프로젝트를 쓴다(옛 09시 프로젝트, §1·§2.5). 랭킹·명예·무한 기록은 본 게임 서버 함수로 이관됐고, 옛 REST 경로는 관리자 함수(`admin_stats`, `admin_runs`)만 남았다. until09 로컬 저장소(`racingGameData`)는 본 게임 계정과 토큰을 공유하지 않지만, 같은 DB의 `pingpong_commute_*` 테이블을 쓴다.

---

## 9. 수정 로드맵 (86번 SQL 이후 / 코드 수정 / 인프라)

### 86번 SQL 1차 (P0/P1 — 가장 먼저)
1. 경기 타임아웃 정산에서 승패·연승·랭킹 제외 (`rec`는 `agreed`일 때만 true) — §4.1
2. 계정당 하루 경기 코인 총상한 추가 — §4.1
3. `disputed` 판은 퍼펙트·랠리 보너스도 제외 — §4.1
4. `fish_finish` 시작 부분에 `select … for update` 추가 — §4.4
5. 낚시 던지기 쿨다운(예: 5초) 또는 하루 던지기 횟수 상한 — §4.3
6. 말미에 14/33의 revoke 5건 + `record_rally`를 매번 포함하는 규칙 명문화 — §2.4

### 86번 SQL 2차 (P1/P2)
7. `change_pin`에 기존 PIN 검증 파라미터 추가 + "모든 세션 무효화" RPC + 세션 목록 RPC + 절대 만료(예: 발급 후 90일) — §3.2
8. 로그인 잠금 누진제(5회→5분, 반복 시 30분/1시간) — §3.1
9. bcrypt cost 8 → 12 (신규 가입·PIN 변경 시) — §3.3
10. `pingpong_signup`에 닉네임 금칙어 검사(54번 목록 재사용) — §3.4
11. commute 6개 테이블 revoke + `pingpong__count_gacha` revoke + `search_path = public, extensions` 통일 — §2.2·§2.3
12. `best_rally` 랭킹 용도 축소/증가 상한, 낚시 품질 배율 축소 — §4.2·§4.5
13. 로그 정리 함수(예: 90일 지난 기록 삭제) + 계정 삭제 RPC — §7.5

### 코드 수정 (SQL로 해결 불가)
- `/api/turn`: TTL 4시간 → 10~30분, lazy 발급, per-IP rate limit, 사용량 알림 — §5.4
- `room.js`: `ev`/`go` 발신자 검증 + 이상 이벤트 교차 검증 — §5.1 (완전 해결은 서버 중계/서명 구조 변경)
- `vercel.json`: CSP·X-Frame-Options·HSTS·Referrer-Policy 헤더 추가 — §8
- 출시 빌드에서 `window.__smash` 제거 또는 `?debug` + 빌드 플래그 뒤로 숨기기 — §6
- 오프라인 배너 강화("로컬 테스트 모드 — 기록이 서버에 저장되지 않음") — §4.6
- `change_pin` UI에 기존 PIN 입력 추가 — §3.2

### 인프라 / 운영 절차
- test용 Supabase 프로젝트 분리 + 환경변수 분리 — §5.5
- 출시 전 라이브 확인 체크리스트(§10) 수행 후, 구버전 SQL(13/18/19/24/27) 재실행 금지 목록에 추가
- 관리자 프로그램은 anon 키로는 불가하므로, `service_role`을 쓰는 신뢰 가능한 서버(Vercel 서버리스 함수 등, 브라우저 절대 금지) 또는 새 `pingpong_admin_*` RPC + 관리자 인증 수단을 86번 SQL로 별도 설계해야 한다(출발점 보고서 §5와 동일). 코인 직접 지급 기능을 넣는다면 지급 내역을 남기는 로그와 함께 설계할 것.

### 보류 권장 (비용 대비 효과 낮음)
- 09시 운전 비콘 검증, 낚시 품질 서버 검증, 무료 뽑기 분할 지급 — 위조 가능성을 고려하면 완전 방지가 아니므로 위 항목이 끝난 뒤 검토.

---

## 10. 출시 전 라이브 확인 체크리스트 (DB 직접 조회 불가로 미확인)

1. 33번·14번 revoke가 실제 운영 DB에 적용됐는지 — 미적용 시 **P0** (§2.4)
2. 옛 09시 프로젝트 대시보드: 각 테이블 RLS·revoke, `admin_stats`/`admin_runs` 정의 및 비밀번호 해시 저장, 속도 제한, 키 교체 가능 여부 (§1, §2.5)
3. 본섭 anon 키 값 및 교체 이력, Supabase CORS 허용 목록 (§1, §8)
4. 일반 가입 닉네임 금칙어 유무 (§3.4)
5. `btn-test-coins` 버튼의 운영 UI 노출 여부 (`src/ui/dress.js:517`) (§6)
6. `/assets` 파일명 해시 여부 (§8)
7. `pingpong__count_gacha`의 PostgREST 노출 여부 및 직접 호출 시 동작 (§2.2)
8. 실제 DB의 의심 계정·최장 랠리·`disputed` 판 수 등 현재 데이터 상태 (이번 감사에서는 확인하지 못함)

## 미확인 사항 목록 (종합)
1. 실제 운영 DB의 RLS·grant·함수 정의·함수 권한 (파일상 결론과 다를 수 있음).
2. git history 내 과거 비밀키 존재 여부 (지침상 미실행).
3. 옛 09시 프로젝트의 RLS·grant·`admin_stats`/`admin_runs` 정의·비밀번호 저장 방식·속도 제한.
4. 본섭 anon 키 값 및 교체 이력 (레포에 값 없음).
5. `pingpong__count_gacha`의 PostgREST 노출 여부 및 직접 호출 시 동작.
6. 14/33번 "닫는 파일"이 실제로 운영 DB에서 마지막에 실행되었는지, `sql-to-run.md`의 실행 기록과 일치하는지.
7. 동시성 경합(`fish_finish` 중복)은 코드 구조상 가능함을 확인했으나, 실제 DB에서 재현하지 않았음.
8. Supabase 플랫폼 측(anon 키 rate limit·WAF 등) 보호 여부는 코드에서 확인할 수 없어 미확인.
9. 닉네임 금칙어·채팅·소원 등 다른 입력란의 검사 여부는 grep 기준으로만 확인했으며, 전수 대조는 하지 않음.
