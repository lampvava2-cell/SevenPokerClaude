# 작업 메모 (Claude 용)

- 샷 비교 요청(CAROM_SHOT 데이터 + "튜닝 없는 오리지널이면?")은 `engine/shot_compare/README.md` 순서대로: compare.js → Artifact 게시 → 공유용 단독 HTML 파일 전송 → 한국어 보고.
- 변경 기록은 docs/DESIGN.md 에 버전별 한 줄씩.
- 서버(Code.gs) 변경 후: server/deploy_note.txt 첫 줄에 "vN.NN 한 줄 설명"을 쓰고 커밋·푸시하면 사용자가 폰의 원터치 배포기(server/deployer, 설치 안내 server/deployer_guide.html)에서 [🚀 배포]로 반영. 배포기 코드를 바꾸면 `python3 server/deployer/make_guide.py` 후 안내 파일 다시 전달.
- 업데이트 응답에는 사소해도 항상 메인화면 상단 리비전 번호(DESIGN 마지막 vN.NN)를 함께 알린다. 번호는 gh-pages 게시 후에 화면에 보이므로, DESIGN 줄을 추가했으면 멀티·서버만 바뀐 경우에도 메인 페이지를 게시한다.
- 서버 배포가 필요하면 짧게만 안내: "서버 배포 필요 (vA → vB, deploy_note: …)" 한 줄 + 게임 파일 교체가 먼저 필요한지 여부. 배포기 사용법 단계별 설명은 하지 않음 (2026-12-19 사용자 요청).
- 버전 규칙: 메인화면 버전(DESIGN 마지막 vN.NN)은 무엇이든 하나라도 바뀌면 +0.01. 물리엔진 리비전(engine/physics3d.js `PHYS_REV`, 다이 왼쪽 위 '물리 Rev.N')은 물리엔진(공 움직임 계산)이 바뀔 때만 +1 하고, 이때는 메인화면 버전도 함께 올린다. 물리 리비전을 올리면 physics3d.js 주석 이력과 DESIGN 줄에 'Rev.N' 을 같이 적는다.
- 효과음: 김피디는 구글 드라이브 '탑당구장_효과음' 폴더(id 1VCRkaKL5pYZKFNk9B6jim3u7MDWjCkCq)나 채팅 첨부로 wav·mp3 를 준다. 원본은 web/sfx_src/ 에 보관하고 그 README 적용 목록에 기록 (처리 순서도 README).
- 임시 규칙 (2027-01-02 김피디 지시, 풀라고 할 때까지 유지): 김피디는 컴터 1대1에서 쿠폰 발행·누적 없음 (깻잎·핥았다 이벤트 화면·스미마셍 알림은 그대로 뜸). engine/cpu/vs_app.js `KP_NO_CPN = true`. 멀티는 제한 없음.
