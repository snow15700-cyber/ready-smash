# 🖥️ 내 PC에서 게임 켜기 (12/26 사용자 확정: 내 PC에 게임 폴더, 윈도우)

왜: Vercel 하루 배포 한도와 상관없이 바로 확인하고, **진짜 그래픽카드로 렉을 재려고**(최적화). `test`는 웹 링크로도 올라감(12/31 사용자 요청, 주소는 `CLAUDE.md` 배포 칸) — 휴대폰·여럿이 하는 것은 그쪽으로.

## 처음 한 번
1. **Node.js** 설치: https://nodejs.org/ko/download 의 윈도우 설치 프로그램(LTS). 계속 '다음'.
2. **GitHub Desktop** 설치: https://desktop.github.com → 켜서 GitHub 계정으로 로그인.
3. GitHub Desktop: File → Clone repository → `ready-smash` 고르기 → Local path는 `C:\ready-smash`처럼 짧은 곳(OneDrive 안은 피하기) → Clone.
4. 위쪽 **Current branch → `test`** 고르기 (`게임 켜기` 파일은 test에 있음).
5. Repository → Show in Explorer → **`게임 켜기`** 더블클릭. 처음에는 필요한 것을 받느라 1~3분. 브라우저가 저절로 열림.

## 그다음부터
- 새 버전: 검은 창 닫기 → GitHub Desktop에서 **Fetch origin → Pull origin** → `게임 켜기`.
- 끄기: 검은 창 닫기.
- 렉 재기: `http://localhost:5300/?fps=1` (`optimization.md` 9장) → [복사]해서 Claude에게. ⚠️ 이 주소는 화질 단계를 0부터 새로 정하니, 재기 전에 광장을 1분쯤 걸어 단계가 자리 잡게.
- 고치기 전과 비교: GitHub Desktop의 History에서 그 버전을 오른쪽 클릭 → Checkout commit → `게임 켜기`. 끝나면 Current branch를 `test`로 되돌리기. (이 파일이 생긴 12/26 뒤 버전만)

## 어떻게 도는지
- `게임 켜기.bat`(글자 깨짐을 피하려고 안은 영어만) → `scripts/play-local.mjs`: `package-lock.json`이 바뀌었을 때만 `npm ci` → `vite build` → `vite preview` 5300번. 실제 배포와 같은 묶음이라 잰 숫자를 믿을 수 있음.
- **늘 연습용 데이터**(`src/localServer.js`): 서버 주소를 비워서 켜므로 `.env.local`이 있어도 진짜 서버에 안 붙음. 계정은 그 브라우저에만 저장, 다른 사람은 안 보임.
- 💬 주민 AI 대화도 여기서 됨: `AI 키 넣기.bat`으로 키를 한 번 넣으면 진짜 대답, 없으면 연습용 대답(`residents.md` 7-6). 키는 `.env.local`에만 있고 GitHub에 안 올라감.
- Node가 없으면 `docs/local/node-install.txt` 안내와 내려받기 화면을 엶.
- 옆의 `DB 백업.bat`은 진짜 서버 데이터를 내 PC로 받는 것(읽기만) → `docs/public-launch/safety.md` '백업'.
