# 작업 메모 (Claude 용)

- 샷 비교 요청(CAROM_SHOT 데이터 + "튜닝 없는 오리지널이면?")은 `engine/shot_compare/README.md` 순서대로: compare.js → Artifact 게시 → 공유용 단독 HTML 파일 전송 → 한국어 보고.
- 변경 기록은 docs/DESIGN.md 에 버전별 한 줄씩.
- 서버(Code.gs) 변경 후: server/deploy_note.txt 첫 줄에 "vN.NN 한 줄 설명"을 쓰고 커밋·푸시하면 사용자가 폰의 원터치 배포기(server/deployer, 설치 안내 server/deployer_guide.html)에서 [🚀 배포]로 반영. 배포기 코드를 바꾸면 `python3 server/deployer/make_guide.py` 후 안내 파일 다시 전달.
- 업데이트 응답에는 사소해도 항상 메인화면 상단 리비전 번호(DESIGN 마지막 vN.NN)를 함께 알린다. 번호는 gh-pages 게시 후에 화면에 보이므로, DESIGN 줄을 추가했으면 멀티·서버만 바뀐 경우에도 메인 페이지를 게시한다.
- 당분간(사용자가 그만해도 된다고 할 때까지) 서버 배포가 필요할 때마다 배포기 사용법을 단계별로 친절·자세히 안내한다: 폰에서 배포기 열기 → 화면의 'GitHub 최신' 줄이 이번 변경 설명(deploy_note.txt)과 같은지 확인 → 🚀 배포 → 확인 → '✅ 배포 완료 vA → vB' 확인 → 게임에서 확인할 것 · 문제 시 ↩ 되돌리기 · 허용 창/오류 화면 대처 · 결과 캡처 요청.
- 버전 규칙: 메인화면 버전(DESIGN 마지막 vN.NN)은 무엇이든 하나라도 바뀌면 +0.01. 물리엔진 리비전(engine/physics3d.js `PHYS_REV`, 다이 왼쪽 위 '물리 Rev.N')은 물리엔진(공 움직임 계산)이 바뀔 때만 +1 하고, 이때는 메인화면 버전도 함께 올린다. 물리 리비전을 올리면 physics3d.js 주석 이력과 DESIGN 줄에 'Rev.N' 을 같이 적는다.
