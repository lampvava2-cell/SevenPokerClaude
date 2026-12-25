# 효과음 원본 보관 폴더

김피디가 주는 효과음 원본(wav·mp3)을 그대로 보관하는 곳. 게임에는 Claude 가 길이·배속·크기를 맞춰 lab2d_app.js 에 넣는다.

## 김피디가 효과음을 넣는 곳
- 구글 드라이브 **내 드라이브 › 탑당구장_효과음** (폴더 id `1VCRkaKL5pYZKFNk9B6jim3u7MDWjCkCq`)
- 폰에서 파일 공유 → 드라이브 → 이 폴더. 넣은 뒤 채팅에 "효과음 넣었다 + 용도" 한 줄.
- 채팅에 바로 첨부해도 된다.

## Claude 처리 순서
1. 드라이브 폴더에서 새 파일 찾기 (search_files `parentId = '1VCRkaKL5pYZKFNk9B6jim3u7MDWjCkCq'`) → download_file_content
2. 이 폴더에 `용도_원래이름.wav` 로 복사 → 아래 목록에 한 줄 추가
3. 드라이브 커넥터는 사용자가 올린 파일을 옮기거나 지울 수 없으니, 처리 여부는 이 목록으로만 관리

## 적용 목록
| 파일 | 용도 | 버전 |
|---|---|---|
| gauge_land.wav | 게이지 차오름 (2배속 0.25초) | v4.22~ |
| neon_pshield.wav | 네온 폭발 | v4.25 |
| bolt_parFir00.wav, bolt_TBaYam00.wav | 번개 (무작위) | v4.26 |
| ki_explo1.wav, ki_EXPLOLRG.wav, ki_EXPLOMED.wav, ki_EXPLOSM.wav | 기 모아 쏘기 (무작위) | v4.27~4.28 |
