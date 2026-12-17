# 작업 메모 (Claude 용)

- 샷 비교 요청(CAROM_SHOT 데이터 + "튜닝 없는 오리지널이면?")은 `engine/shot_compare/README.md` 순서대로: compare.js → Artifact 게시 → 공유용 단독 HTML 파일 전송 → 한국어 보고.
- 변경 기록은 docs/DESIGN.md 에 버전별 한 줄씩.
- 서버(Code.gs) 변경 후: server/deploy_note.txt 첫 줄에 "vN.NN 한 줄 설명"을 쓰고 커밋·푸시하면 사용자가 폰의 원터치 배포기(server/deployer, 설치 안내 server/deployer_guide.html)에서 [🚀 배포]로 반영. 배포기 코드를 바꾸면 `python3 server/deployer/make_guide.py` 후 안내 파일 다시 전달.
- 업데이트 응답에는 사소해도 항상 메인화면 상단 리비전 번호(DESIGN 마지막 vN.NN)를 함께 알린다. 번호는 gh-pages 게시 후에 화면에 보이므로, DESIGN 줄을 추가했으면 멀티·서버만 바뀐 경우에도 메인 페이지를 게시한다.
