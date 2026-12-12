# 한 번에 테스트할 목록 (test 브랜치에 있고, 아직 main에 안 합친 것)

> 사용자 요청(11/24): 단계마다 따로 테스트하지 않고 **나중에 한 번에** 한다. Claude는 test에 올릴 때마다 여기에 추가하고, 사용자가 확인하면 ✓.
> 기준: `git log origin/main..origin/test`(확실하게는 파일 비교 `git diff origin/main origin/test`). **main에 합친 뒤에는 그 항목을 지운다**(내역은 git 기록에).
> 11/27·12/1·12/2·12/3·12/6·**12/12**: 그때까지의 항목은 모두 main에 합쳐져서 비움(12/12 = 사용자 테스트 완료 → main = test, 이제 두 브랜치 기록도 이어짐 → 다시 `git log origin/main..origin/test`로 봐도 됨).

## 테스트할 것
- (지금은 없음)
