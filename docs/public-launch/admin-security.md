# 공개 출시 운영·보안 가이드 (관리자 · DB · 자동 정리 · 알림 · 배포)

코딩 없이 **Vercel · Supabase 대시보드에서 바로 따라 할 수 있는** 운영 체크리스트입니다.
공개 출시 전에 한 번 설정해 두면, 그 뒤로는 큰 손이 가지 않습니다.

---

## 1. `/admin.html` 한 겹 더 잠그기

현재 `/admin.html`에는 이미 기본 잠금이 들어 있습니다.
- 관리자 비밀번호 bcrypt 암호화 + **5번 틀리면 15분 잠금** (`94_admin_base.sql`)
- 로그인 토큰은 브라우저 탭을 닫으면 자동 삭제 (`sessionStorage`)
- 검색엔진 비노출 (`noindex`)

공개 출시 뒤에는 여기에 **출입문 잠금을 한 겹 더** 얹으면 훨씬 안전합니다. 상황에 맞는 방법 1개를 고르세요.

### 방법 A. `test` 미리보기 보호 — Vercel Deployment Protection (무료 · 기본)
> ⚠️ **본 서비스(Production) 전체에는 걸지 마세요.** 본 서비스에 Password Protection을 켜면 일반 게임 이용자도 비밀번호를 쳐야 들어올 수 있습니다. **`test` 미리보기(Preview)에만** 켜는 용도입니다.

1. Vercel 대시보드 → 프로젝트 선택 → **Settings → Deployment Protection**
2. **Vercel Authentication**을 **Standard Protection (Preview Deployments)** 로 켜고 저장합니다.
3. 이제 `test` 미리보기 주소는 Vercel 계정으로 로그인한 운영자만 열 수 있습니다.

### 방법 B. `/admin.html`만 이메일 인증으로 잠그기 — Cloudflare Access (추천 · 무료 50명)
개인 도메인을 Cloudflare에 연결해 쓸 때 가장 깔끔합니다. 게임(`/`)은 누구나 열고, **`/admin.html`만** 운영자 이메일 1회용 코드(OTP)로 막습니다.

1. [Cloudflare Zero Trust](https://one.dash.cloudflare.com/) 대시보드 → **Access → Applications → Add an application → Self-hosted**
2. 설정 입력:
   - **Application name**: `Ready-smash Admin`
   - **Domain**: 본인 도메인 (예: `play.example.com`), **Path**: `admin.html`
3. **Policy(허용 규칙)** 추가:
   - **Action**: `Allow`
   - **Include → Emails**: 운영자 이메일 주소 입력
4. 저장 후 `/admin.html`을 열어 보면, 관리자 로그인 화면이 뜨기 전에 Cloudflare 이메일 인증 화면이 먼저 나옵니다.

### 방법 C. 도메인 없이 Vercel만으로 `/admin.html`만 잠그기 — Basic Auth Edge Middleware (참고 예시)
커스텀 도메인 없이 `*.vercel.app` 주소에서 `/admin.html`에만 브라우저 기본 아이디·비밀번호 창을 한 겹 띄우고 싶을 때 쓰는 방식입니다. (현재 저장소에는 아직 넣지 않았습니다. 필요할 때 프로젝트 맨 위 폴더에 `middleware.js`로 추가합니다.)

1. Vercel → **Settings → Environment Variables**에 두 값을 추가 (Production / Preview 모두):
   - `ADMIN_BASIC_USER` (예: `owner`)
   - `ADMIN_BASIC_PASS` (관리자 화면 비밀번호와 **다른** 긴 비밀번호)
2. 저장소 맨 위(`package.json` 옆)에 `middleware.js` 생성 후 배포:

```js
export const config = { matcher: ['/admin.html', '/admin'] };

export default function middleware(req) {
  const user = process.env.ADMIN_BASIC_USER;
  const pass = process.env.ADMIN_BASIC_PASS;
  if (!user || !pass) return; // 환경 변수가 비어 있으면 통과

  const auth = req.headers.get('authorization') || '';
  const expected = 'Basic ' + btoa(`${user}:${pass}`);
  if (auth === expected) return;

  return new Response('관리자 인증이 필요합니다.', {
    status: 401,
    headers: { 'WWW-Authenticate': 'Basic realm="Ready-smash Admin"' },
  });
}
```

---

## 2. `test` vs `main` Supabase DB 분리 체크리스트

지금까지 `test`와 `main`이 같은 DB를 쓰면, `test`에서 시험한 SQL이나 테스트 계정이 본 서비스에 바로 섞입니다. 아래 순서대로 **1회만** 분리해 두세요. (참고: [safety.md](safety.md))

- [ ] **1) 무료 프로젝트 한도 확인**
  - Supabase 무료 요금제는 **조직당 활성 프로젝트 2개**까지입니다. 이미 2개가 차 있다면 안 쓰는 옛 프로젝트(예: 옛 09시 프로젝트)를 일시정지(Pause)하거나 새 조직을 만듭니다.
- [ ] **2) `test`용 새 Supabase 프로젝트 만들기**
  - Supabase 대시보드 → **New project** → 이름 예: `ready-smash-test`, 리전 **Northeast Asia (Seoul)** 선택.
- [ ] **3) SQL 순서대로 실행**
  - 새 `test` 프로젝트의 **SQL Editor**에서 `supabase/01_*.sql`부터 가장 큰 번호(예: `174_admin_monitor.sql`)까지 번호 순서대로 실행합니다.
  - 마지막으로 `supabase/check_l01.sql`을 실행해 **결과가 0줄**인지 확인합니다.
- [ ] **4) `test`용 관리자 계정 만들기**
  - 새 `test` 프로젝트 SQL Editor에서 `pingpong__admin_set`으로 관리자 계정을 만듭니다.
  - **본 서비스와 다른 비밀번호**를 쓰세요.
- [ ] **5) Vercel 환경 변수 분리 (가장 중요!)**
  - Vercel → **Settings → Environment Variables**로 이동합니다.
  - 기존 `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`가 **Production에만** 체크되어 있는지 확인합니다.
  - 같은 이름으로 변수를 하나 더 추가하되, 이번에는 **Preview에만** 체크하고 새 `test` 프로젝트의 URL·Anon Key를 넣습니다.
  - 겸사겸사 `VITE_VERCEL_ENV`가 Preview=`preview`, Production=`production`으로 들어가 있는지도 확인합니다(광장·방 채널을 본섭과 분리하는 `IS_TEST` 스위치).
- [ ] **6) `test` 재배포 후 확인**
  - Vercel에서 `test` 브랜치를 다시 배포(Redeploy)합니다.
  - `test` 미리보기 `/admin.html`에 들어가 회원 수가 방금 만든 테스트 계정뿐인지 확인합니다. 본섭 회원이 보이지 않으면 분리 완료입니다!
- [ ] **7) 앞으로의 작업 순서 고정**
  1. 새 SQL은 **`test` DB에서 먼저 실행** → `test` 미리보기에서 직접 확인
  2. GitHub Actions 점검이 **초록불(✅)** 인지 확인
  3. 본섭 Supabase → **Database → Backups**에서 최근 백업 확인
  4. **본섭 DB에 SQL 실행** → `test`를 `main`으로 머지

---

## 3. 오래된 기록 자동 정리 (`pg_cron`)

로그 표가 무한정 커져 무료 DB 용량(500MB)을 넘기지 않도록, **90일이 지난 기록을 한 번에 비우는 함수**(`public.pingpong__cleanup(90)`)가 준비되어 있습니다 (`supabase/174_admin_monitor.sql` 기준).

### 무엇을 지우고 무엇을 남기나요?
- **90일 지난 것만 삭제**:
  - `pingpong_fish_log` (단, **전체 상위 100마리 + 사람별 상위 10마리는 영구 보존**)
  - `pingpong_matches` (누적 승·패·상대전적 숫자는 그대로 유지)
  - `pingpong_bf_voyages` (귀항 기록이 없는 항해만)
  - `pingpong_fish_sold` (오래된 판매 회차)
  - `pingpong_sessions` (만료되었거나 90일 지난 로그인 세션)
  - `pingpong_coin_log` (코인 변동 기록), `pingpong_seen_days` (일일 접속 기록)
  - **`pingpong_gacha_log`** (SQL 174 — 뽑기 기록)
  - **`pingpong_carup_log`** (SQL 174 — 자동차 강화 기록)
- **안전장치**: 실수로 10일·1일치를 지우지 못하게 **최소 30일 이상**만 지우도록 막혀 있고, 일반 브라우저(`anon`)에서는 아예 부를 수 없습니다.

### 설정 방법 (본섭 Supabase에서 1회)
1. Supabase 대시보드 → **Database → Extensions** → `pg_cron` 검색 → **Enable(켜기)**
2. **SQL Editor**에서 먼저 한 번 수동으로 시험해 봅니다(백업 확인 뒤):
   ```sql
   select public.pingpong__cleanup(90);
   ```
   결과 JSON에 `gacha_log`, `carup_log` 등 표별 삭제 건수가 나오면 정상입니다.
3. 매달 **1일 새벽 4시(한국 시각 = UTC 19시)** 자동 실행 예약:
   ```sql
   select cron.schedule(
     'pingpong-cleanup',
     '0 19 1 * *',
     $$select public.pingpong__cleanup(90);$$
   );
   ```
4. 예약이 잘 걸렸는지 확인 / 나중에 끄고 싶을 때:
   ```sql
   -- 예약 목록 보기
   select jobid, jobname, schedule, command from cron.job;

   -- 최근 실행 결과 보기
   select * from cron.job_run_details order by start_time desc limit 10;

   -- 예약 취소할 때
   select cron.unschedule('pingpong-cleanup');
   ```

---

## 4. Discord / Slack 운영 알림 연동 (코드·시크릿 없이)

중요한 일이 생겼을 때 `/admin.html`을 매번 열어 보지 않아도 알림을 받을 수 있습니다.
**절대 웹훅 주소를 GitHub 코드에 넣지 말고**, Supabase 대시보드 안에서만 설정하세요.

### 알림을 걸어 둘 표 3개
| 상황 | 감시할 표 (Event: `INSERT`) | 알림이 오면 할 일 |
|---|---|---|
| 🚨 이용자 신고 접수 | `public.pingpong_reports` | `/admin.html#reports`에서 내용 확인·처리 |
| 💬 건의·버그 제보 도착 | `public.pingpong_feedbacks` | `/admin.html#feedbacks`에서 확인·메모 |
| 🔒 관리자 로그인 5회 실패 잠금 | `public.pingpong_admin_log` (조건: `record.action = 'login_locked'`) | 본인이 틀린 게 아니면 즉시 관리자 비밀번호 변경 |

### 설정 절차 (Supabase Database Webhook)
1. **알림 받을 웹훅 주소 만들기**
   - **Discord**: 알림 받을 채널 옆 ⚙️(채널 편집) → **연동 → 웹후크 → 새 웹후크** → **웹후크 URL 복사**
   - **Slack**: Slack 앱 → **Incoming Webhooks** 활성화 → 알림 채널 선택 → **Webhook URL 복사**
2. **중계 연결 준비 (중요!)**
   - Supabase의 기본 Database Webhook은 Supabase 형식의 JSON(`{"type":"INSERT","table":"...","record":{...}}`)을 그대로 보냅니다.
   - Discord는 `{"content":"..."}`, Slack은 `{"text":"..."}` 형식만 받기 때문에 **Discord/Slack 주소를 Supabase에 바로 넣으면 전송이 거절(400 오류)** 됩니다.
   - 코딩 없이 연결하려면 무료 자동화 도구([Make.com](https://www.make.com/) · [Pipedream](https://pipedream.com/) · [Zapier](https://zapier.com/) 등)에서 **Webhook 받기 → Discord/Slack 메시지 보내기** 시나리오를 1개 만들고, 거기서 받은 Webhook URL을 아래 3단계에 넣으면 됩니다.
   - `pingpong_admin_log` 시나리오에는 필터 **`record.action` equals `login_locked`** 를 걸어 두세요(안 걸면 운영자가 정상 로그인·수정할 때마다 알림이 울립니다).
3. **Supabase 대시보드에 등록**
   - Supabase → **Database → Webhooks → Create a new hook**
   - 표 3개(`pingpong_reports`, `pingpong_feedbacks`, `pingpong_admin_log`)마다 각각 1개씩 만듭니다:
     - **Table**: 위 표 선택
     - **Events**: **`Insert`** 만 체크
     - **Type**: `HTTP Request` · **Method**: `POST`
     - **URL**: 2단계에서 만든 중계 Webhook URL 붙여넣기
   - 저장 뒤 게임에서 테스트 건의를 1건 보내 보거나, `test` DB에서 시험해 알림이 오는지 확인합니다.

---

## 5. 배포 시 시안·점검 페이지 자동 숨김 (`VITE_HIDE_MOCKS=1` / `VERCEL_ENV=production`)

개발할 때 쓰는 시안 페이지(`*-mock.html`, `wishmap.html`, `fish-items.html` 등 25개)와 점검·썸네일 도구(`outfits.html`, `fishing.html`)는 공개 서비스 주소에 노출되지 않도록 `vite.config.js`에서 자동으로 걸러집니다.

| 환경 | 조건 | 빌드(`dist/`)에 들어가는 HTML |
|---|---|---|
| **내 PC 개발** (`npm run dev`) | 기본값 | 전체 31개 (시안·점검 포함) |
| **GitHub 자동 점검** (`npm run check`) | 기본값 | 전체 31개 (`outfits`·`fishing` 점검 정상 동작) |
| **`test` 미리보기** (Vercel Preview) | `VERCEL_ENV=preview` | 전체 31개 (시안 링크 그대로 확인 가능) |
| **본 서비스 배포** (`main`, Vercel Production) | `VERCEL_ENV=production` (Vercel이 자동 설정) | **실제 서비스 4개만** (`index.html`, `bigfish.html`, `memo.html`, `admin.html`) |

- **따로 설정할 것 없음**: `main` 브랜치를 배포할 때 Vercel이 `VERCEL_ENV=production`을 자동으로 넣어 주므로, 시안 페이지는 별도 설정 없이 본 서비스에서 사라집니다(접속 시 404).
- **내 PC에서 미리 확인하고 싶을 때**:
  ```bash
  VITE_HIDE_MOCKS=1 npm run build
  ```
  실행 뒤 `dist/` 폴더 안에 `index.html`, `bigfish.html`, `memo.html`, `admin.html` **4개만** 들어 있는지 확인하면 됩니다.
