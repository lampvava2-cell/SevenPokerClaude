# 사람 샷 vs 컴터 샷 분석 (컴터 샷 스타일 개선 1단계, v2.92)
1. 멀티 3쿠션 샷 받기: `op=shot&m=<경기ID>&n=<번호>` 를 번호마다 curl → `<작업폴더>/raw/*.json`
2. `node getp.js <작업폴더>/params.json` (vs.html 의 게임 물리값)
3. `node analyze.js <작업폴더> <단계들> <출력.json> [조각번호 조각수]` — 사람 샷 재생 + 같은 배치 컴터 decideMix (4코어면 조각으로 나눠 병렬)
4. `python3 stats.py` (작업폴더에서) → summary.json
결과 보고서: docs/cpu_style_report.html
5. 성향별 득점률 실측: `node bench.js <cpu.js> rookie,timid <조각> <조각수> ['{"rookie":{"err":{...}}}']` (작업폴더에 복사해서 실행)
