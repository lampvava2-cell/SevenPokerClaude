/* ===================== 당구엔진 시뮬레이터 (튜닝 시뮬레이터) =====================
   혼자 연습하기 화면 그대로 + 물리값을 마음대로 바꿔 보며 샷을 쳐보는 실험실.
   - 아래 조작판 자리에 '물리 튜닝' 판을 겹쳐 띄움 → 당구대는 늘 보임, 튜닝판 안에서 바로 [샷]·[같은 배치]·[리플레이]
   - 값마다 ⓘ → 상세 설명 화면 / 바뀐 값은 금색 표시, 하나씩 ↺ 되돌리기
   - 지금 튜닝은 이 폰에 자동 보관(simTune_v1). [💾 튜닝버전 저장] → 서버 'tunes' 시트에 이름·저장한 사람·날짜와 함께 저장, [📂 목록]에서 불러오기
   web/make_simulator.sh 가 practice 화면에 이 파일을 붙여 web/out/simulator.html 을 만듦 (정식 연습·멀티 게임엔 들어가지 않음) */
(() => {
  const API = window.SIM_API, PLAYERS = ['1이디렉', '2박도령', '3김피디'], PCOL = ['#4d8fe0', '#3fae5a', '#9a6ad8'];
  const DEF = JSON.parse(JSON.stringify(BP.DEFAULTS));   // 원래 기본값 (손대지 않은 사본)
  params.strokes = JSON.parse(JSON.stringify(params.strokes)); params.strokeStraight = JSON.parse(JSON.stringify(params.strokeStraight));   // 기본값 객체를 건드리지 않게 따로 복사
  const get = (o, p) => p.split('.').reduce((x, k) => x == null ? x : x[k], o);
  const set = (o, p, v) => { const ks = p.split('.'), last = ks.pop(); ks.reduce((x, k) => x[k], o)[last] = v; };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // [경로, 이름, 최소, 최대, 간격, 표시배율, 단위, 한줄 설명, 자세한 설명, 올리면, 내리면]
  const G = [
    ['천 (테이블 바닥)', '공이 천 위를 미끄러지고 구르고 도는 정도', [
      ['muS', '미끄럼 마찰', 0.05, 0.4, 0.01, 1, '', '공이 미끄러질 때 천이 붙잡는 힘',
        '큐에 맞은 직후의 공은 굴러가지 않고 천 위를 미끄러집니다(회전과 진행이 안 맞는 상태). 이 마찰이 미끄럼을 빨리 끝내고 자연스러운 구름으로 바꿔 줍니다. 밀어치기·끌어치기가 언제 "먹히는지", 1적구 맞은 뒤 수구가 꺾여 나가는 곡선이 얼마나 빨리 펴지는지를 정합니다.',
        '미끄럼이 빨리 끝남 → 끌어치기가 짧게 먹고, 1적구 맞은 뒤 수구가 일찍 휘어 꺾임(곡선이 짧고 급함)', '오래 미끄러짐 → 끌어치기가 멀리서도 잘 끌려오고, 꺾이는 곡선이 길고 완만함'],
      ['muR', '구름 저항', 0.003, 0.02, 0.0005, 1, '', '굴러가는 공이 서서히 느려지는 정도 (대의 빠르기)',
        '공이 자연스럽게 굴러갈 때 천의 결·보풀 때문에 생기는 저항입니다. 당구장에서 말하는 "대가 빠르다/무겁다"가 주로 이 값입니다. 같은 힘으로 쳐도 공이 얼마나 멀리 가는지, 쿠션을 몇 번 더 타는지가 크게 달라집니다.',
        '무거운 대: 같은 힘에 덜 굴러감, 세게 쳐야 함', '빠른 대: 살짝만 쳐도 멀리 감, 대회전·빈쿠션이 쉬워짐'],
      ['spinDecel', '좌우회전 감쇠', 2, 25, 0.5, 1, 'rad/s²', '공의 좌우회전(옆 회전)이 천 위에서 줄어드는 속도',
        '당점을 좌우로 주면 공은 팽이처럼 세로축으로 돕니다. 이 회전은 쿠션에 닿을 때 진로를 바꾸는 핵심인데, 굴러가는 동안 천과의 마찰로 점점 줄어듭니다. 이 값이 그 줄어드는 빠르기입니다.',
        '회전이 빨리 사라짐 → 멀리 가서 맞는 쿠션에선 회전 효과가 약함', '회전이 오래 남음 → 2·3번째 쿠션에서도 회전이 강하게 먹어 많이 꺾임'],
      ['eTable', '바닥 반발 (공이 떨어질 때)', 0.1, 0.8, 0.01, 1, '', '공중에 뜬 공이 바닥(슬레이트)에 떨어질 때 튀어 오르는 정도',
        '큐를 세워 세게 치거나 쿠션에서 튀어 공이 뜨면, 떨어질 때 바닥에서 다시 튑니다. 이 값이 그 반발 계수입니다(1이면 같은 높이로 튐). 점프샷의 높이에도 함께 쓰입니다.',
        '통통 여러 번 튐, 점프가 높아짐', '바로 가라앉음, 거의 안 튐']]],
    ['공 ↔ 공', '공끼리 부딪힐 때', [
      ['eBall', '공-공 반발', 0.8, 0.99, 0.005, 1, '', '공끼리 부딪힐 때 에너지가 얼마나 남는지',
        '두 공이 맞을 때 속도가 얼마나 그대로 전달되는지(반발 계수)입니다. 진짜 페놀 수지 공은 약 0.93~0.96입니다. 1적구가 얼마나 멀리 나가는지, 수구에 힘이 얼마나 남는지에 영향을 줍니다.',
        '1적구가 힘 있게 멀리 나감, 정면으로 맞히면 수구가 거의 멈춤', '맞은 공들이 둔하게 나감, 수구에도 힘이 남아 같이 밀려감'],
      ['ballMuA', '공끼리 마찰 (기본)', 0, 0.03, 0.0005, 1, '', '공끼리 스칠 때 마찰 — 세게 맞을 때도 남는 바닥값',
        '공끼리 맞을 때 표면이 서로 비벼지는 마찰입니다. 마찰 = 기본 + 추가 × e^(−감소 × 속도) 공식이고, 이 값이 "기본"입니다. 마찰은 회전을 1적구에 옮기고(스로우), 1적구가 맞은 방향에서 살짝 비켜 나가게 합니다.',
        '1적구가 조금 더 비켜 나감(스로우↑), 회전이 상대 공으로 더 옮겨감', '맞은 방향 그대로 깨끗하게 나감'],
      ['ballMuB', '공끼리 마찰 (느릴 때 추가)', 0, 0.3, 0.005, 1, '', '천천히 맞을 때 더해지는 마찰',
        '공끼리 마찰은 천천히 맞을수록 커집니다(실제 측정값). 이 값이 느릴 때 더해지는 크기입니다. 살살 치는 얇은 샷에서 1적구가 비켜 나가는 정도(스로우)가 주로 이 값으로 정해집니다.',
        '살살 칠 때 1적구가 많이 비켜 나감', '살살 쳐도 거의 안 비켜 나감'],
      ['ballMuC', '공끼리 마찰 (속도 감소율)', 0.2, 3, 0.05, 1, '', '속도가 빨라질수록 추가 마찰이 얼마나 빨리 사라지는지',
        '위 "느릴 때 추가" 마찰이 속도에 따라 줄어드는 빠르기입니다.',
        '조금만 세게 쳐도 추가 마찰이 금방 사라짐', '꽤 세게 쳐도 추가 마찰이 남아 있음']]],
    ['쿠션', '쿠션에 맞고 튀어 나오는 방식', [
      ['eCushion', '쿠션 반발', 0.6, 0.98, 0.01, 1, '', '쿠션에 맞고 튀어 나올 때 남는 속도',
        '쿠션 고무가 공을 얼마나 힘차게 돌려보내는지입니다. 쿠션이 "살아 있다/죽었다"가 이 값입니다. 쿠션을 여러 번 타는 3쿠션에서는 아주 작은 차이도 크게 누적됩니다.',
        '쿠션이 살아 있음: 튕겨 나오는 힘이 세고 쿠션을 많이 탐', '죽은 쿠션: 맞을 때마다 힘이 많이 빠짐'],
      ['muCushion', '쿠션 마찰', 0.05, 0.4, 0.01, 1, '', '쿠션 고무가 공 옆면을 붙잡는 힘',
        '공이 쿠션에 비스듬히 맞으면 고무와 공 표면이 비벼집니다. 이 마찰이 좌우회전을 진로 변화로 바꾸는 정도(회전이 "먹는" 정도)와, 쿠션에서 나오는 각도를 정합니다.',
        '회전이 쿠션에서 강하게 먹어 많이 꺾임, 쿠션 각이 짧아짐', '쿠션이 미끄러움: 회전이 덜 먹고 거울 반사에 가깝게 나옴'],
      ['muTableImpact', '쿠션 충돌 때 바닥 마찰', 0, 0.5, 0.01, 1, '', '쿠션에 맞는 순간 공 바닥과 천 사이 마찰',
        '쿠션에 박힐 때 공이 바닥으로도 눌리면서 천과 비벼집니다. 이 마찰이 쿠션 직후 공의 구름·회전 상태를 바꿉니다.',
        '쿠션 직후 회전 변화가 커짐', '쿠션 직후에도 들어갈 때 회전이 그대로 유지됨'],
      ['cushionH', '쿠션 높이', 0.035, 0.044, 0.0005, 1000, 'mm', '바닥에서 쿠션 코(공이 닿는 끝)까지 높이',
        '쿠션 코가 공의 어느 높이를 때리는지가 정해집니다. 공 반지름(30.75mm)보다 높으면 공을 위에서 눌러 아래로 회전을 주고, 낮으면 공이 튀어 오르기 쉽습니다. 국내 중대 겸용은 40mm, 3구 전용은 38mm 정도입니다.',
        '공을 위에서 누름 → 쿠션 후 공이 잘 안 뜨고 각이 약간 짧아짐', '공 중심에 가깝게 맞음 → 세게 박으면 잘 튀어 오름'],
      ['cushComp', '쿠션 눌림', 0, 0.004, 0.0001, 1000, 'mm/(m/s)', '세게 박을수록 쿠션이 눌려 맞는 높이가 올라가는 정도',
        '세게 박으면 고무가 눌리면서 공이 닿는 점이 위로 올라갑니다(최대 8mm). 그래서 세게 칠수록 쿠션이 공을 "먹는" 느낌이 납니다. 값은 1m/s당 몇 mm 올라가는지입니다.',
        '세게 칠 때 쿠션 각이 더 변함, 먹는 느낌 강함', '세기와 상관없이 쿠션이 늘 같게 반응'],
      ['eSpeedK', '세게 박을 때 반발 감소', 0, 0.1, 0.005, 1, '', '세게 박을수록 쿠션 반발이 줄어드는 비율',
        '실제 쿠션은 세게 박을수록 에너지를 더 먹습니다. 1m/s를 넘는 속도마다 반발이 이 비율만큼 줄어듭니다.',
        '세게 쳐도 쿠션 후 속도가 많이 줄어 힘 조절이 쉬워짐', '세게 칠수록 쿠션에서 그대로 튕겨 나옴'],
      ['slipGrip', '미끄럼 그립 증폭', 0, 2, 0.05, 1, '', '쿠션 면에서 많이 미끄러질 때 마찰을 키우는 정도',
        '공이 쿠션 면을 따라 빠르게 미끄러질 때(순회전·무회전) 실제 쿠션은 더 강하게 붙잡습니다. 그 증폭 정도입니다.',
        '비스듬히 박을 때 쿠션이 더 붙잡아 각이 짧아짐', '미끄러짐 그대로, 각이 길게 나옴'],
      ['cushSpinLoss', '쿠션에서 회전 손실', 0, 1, 0.05, 1, '', '쿠션에 맞을 때 좌우회전이 깎이는 비율 (순회전)',
        '쿠션 마찰로 좌우회전이 줄어든 만큼을 얼마나 반영할지입니다. 1이면 계산된 감소를 다, 0이면 회전이 그대로 남습니다.',
        '쿠션 맞을 때마다 회전이 많이 빠짐', '쿠션을 여러 번 타도 회전이 살아 있음']]],
    ['역회전 쿠션', '진행과 반대쪽 회전(역회전)으로 쿠션에 걸릴 때', [
      ['revGrip0', '역회전 그립 기본', 0, 1, 0.05, 1, '배', '역회전으로 쿠션에 걸릴 때 쿠션 마찰 배율의 기본값',
        '역회전(꺾이는 방향 반대쪽 당점)으로 쿠션에 맞으면 쿠션 천이 미끄러워 회전이 덜 먹습니다. 그립 = 기본 + 세기 보너스 + 직각 보너스이고 이 값이 "기본"입니다.',
        '역회전이 쿠션에서 더 먹음 → 많이 되꺾임', '역회전이 잘 안 먹고 미끄러져 나감'],
      ['revGripSpeed', '역회전 그립: 세기 보너스', 0, 1, 0.05, 1, '배', '세게 박을수록 더해지는 그립',
        '세게 박으면 고무가 더 눌려 역회전을 더 잘 붙잡습니다. 그 더해지는 정도입니다.',
        '세게 친 역회전이 많이 먹음', '세기와 상관없이 비슷'],
      ['revGripNormal', '역회전 그립: 직각 보너스', 0, 1, 0.05, 1, '배', '쿠션에 직각에 가깝게 박을수록 더해지는 그립',
        '쿠션에 수직으로 가깝게 박을수록 역회전이 잘 먹습니다(세제곱으로 커짐).',
        '직각으로 박는 역회전이 강하게 되꺾임', '박는 각도와 상관없이 비슷'],
      ['revGripMin', '역회전 그립 최소', 0, 1, 0.05, 1, '배', '역회전 그립의 아래 한계', '위 세 값을 더한 그립이 이 값보다 작아지지 않습니다.', '최소한의 그립이 늘 남음', '약할 땐 거의 안 먹음'],
      ['revGripMax', '역회전 그립 최대', 0, 2, 0.05, 1, '배', '역회전 그립의 위 한계', '위 세 값을 더한 그립이 이 값을 넘지 않습니다.', '아주 세게·직각으로 박으면 더 많이 먹음', '아무리 세게 쳐도 일정 이상 안 먹음'],
      ['revBackMax', '역회전 되튐 한계', 0, 0.5, 0.01, 1, '', '역회전 때 쿠션에서 거꾸로 되튀어 나오는 최대 정도',
        '역회전이 아주 강하면 공이 쿠션에서 들어온 쪽으로 되돌아 나오기도 합니다. 그 되튐 속도의 한계(비율)입니다.',
        '역회전으로 되꺾여 나오는 각이 커질 수 있음', '되튐이 거의 없음, 쿠션 면을 따라 나옴'],
      ['revSpinLoss', '역회전 회전 손실', 0, 1, 0.05, 1, '', '역회전으로 쿠션에 맞을 때 회전이 깎이는 비율',
        '역회전일 때 쿠션 마찰로 줄어든 회전을 얼마나 반영할지입니다.', '역회전 쿠션 뒤 회전이 많이 빠짐', '역회전이 쿠션 뒤에도 많이 남음'],
      ['revHeadOn', '정면 역회전 되튐', 0, 1, 0.05, 1, '', '거의 정면으로 박을 때 역회전이 옆으로 밀어내는 정도',
        '쿠션에 거의 수직으로 박은 역회전 공이 옆으로 튀어 나가는 속도의 한계(반사 속도 대비)입니다.', '정면 역회전이 옆으로 크게 튐', '정면으로 박으면 거의 그대로 되돌아옴']]],
    ['큐 · 타격', '큐가 공을 때리는 순간', [
      ['tipSpinEff', '당점 회전 전달 효율', 0.5, 1.2, 0.05, 1, '배', '당점을 준 만큼 실제 회전이 얼마나 걸리는지',
        '같은 당점이라도 팁 상태·초크·임팩트에 따라 공에 실리는 회전이 다릅니다. 1이 이론값이고, 현장 체감에 맞춰 0.9를 씁니다. 모든 당점(위·아래·좌우)에 함께 적용됩니다.',
        '당점 효과가 세짐: 밀어·끌어·좌우회전이 모두 강하게 먹음', '당점을 줘도 회전이 약하게 걸림'],
      ['swerveK', '스워브(휘어짐) 줄임', 0, 1, 0.05, 1, '', '큐를 세우고 좌우당점을 줬을 때 공이 휘는 정도를 줄이는 값',
        '큐를 들고 좌우 당점을 주면 공이 천 위에서 곡선을 그립니다(맛세이와 같은 원리). 0이면 이론값 그대로 휘고, 1이면 휘어짐이 없습니다.',
        '공이 덜 휨, 똑바로 나감', '이론대로 많이 휨 (특히 큐를 세웠을 때)'],
      ['cueEndMass', '큐 끝 질량 (스쿼트)', 0.0005, 0.01, 0.0005, 1000, 'g', '좌우당점 때 공이 당점 반대쪽으로 밀려 나가는 정도',
        '좌우 당점을 주면 공이 조준선에서 살짝 반대쪽으로 출발합니다(스쿼트, 일본식 "꺾임"). 큐 끝(팁 쪽)이 무거울수록 커집니다. 저스쿼트 상대는 가볍습니다.',
        '스쿼트가 커짐: 좌우당점 줄 때 조준을 더 보정해야 함', '스쿼트가 거의 없음: 조준선 그대로 출발'],
      ['miscue', '미스큐 한계 당점', 0.4, 0.85, 0.01, 1, 'R', '이 거리보다 바깥 당점부터 미스큐 위험이 커짐 (공 반지름 기준)',
        '당점이 중심에서 멀어질수록 팁이 미끄러질 확률이 올라갑니다. 공 반지름의 몇 배 거리부터 위험해지는지입니다. 힘이 셀수록 위험 구간이 조금 더 안쪽으로 넓어집니다.',
        '바깥 당점도 안전 (미스큐 거의 없음)', '조금만 바깥 당점을 줘도 미스큐'],
      ['strokeFeel', '스트로크 효과 세기', 0, 1.5, 0.05, 1, '배', '밀어·보통·끊어 차이를 얼마나 크게 반영할지 (0이면 차이 없음)',
        '아래 "스트로크" 값들(유효 질량 제외한 전진회전·회전배율·직진성)을 전체적으로 몇 배로 적용할지입니다. 0이면 세 스트로크가 순수 물리로만 다르고, 1이 현장 지도서 기준입니다.',
        '밀어·끊어 차이가 극적으로 커짐', '셋이 거의 비슷해짐']]],
    ['스트로크 (밀어 · 보통 · 끊어)', '스트로크마다 큐가 공을 미는 방식', [
      ...[['push', '밀어'], ['normal', '보통'], ['snap', '끊어']].flatMap(([k, n]) => [
        [`strokes.${k}.mass`, `${n} · 유효 큐 질량`, 0.3, 1, 0.01, 1, 'kg', `${n}치기 때 큐+손목이 함께 공을 미는 무게`,
          '임팩트 순간 공을 미는 실제 무게입니다. 그립을 잡고 끝까지 밀어 주면 무거워지고, 끊으면 가벼워집니다. 같은 큐 속도에서 공이 받는 속도가 달라집니다.',
          '같은 힘에 공이 더 빠르게 나감', '같은 힘에 공이 덜 나감'],
        [`strokes.${k}.tipE`, `${n} · 팁 반발`, 0.5, 0.95, 0.01, 1, '', `${n}치기 때 팁과 공 사이 반발`,
          '큐 팁이 공을 튕겨 내는 정도입니다. 클수록 큐 속도에 비해 공이 빠르게 나갑니다.', '공이 더 빠르게 튀어 나감', '부드럽게 밀려 나감'],
        [`strokes.${k}.roll`, `${n} · 추가 전진회전`, -0.3, 0.5, 0.01, 1, '', `${n}치기 때 자연 구름에 더해지는 앞으로 도는 회전`,
          '밀어치기는 큐가 공을 오래 밀어 앞으로 도는 회전이 더 생기고(+), 끊어치기는 줄어듭니다(−, 스턴 성향). 1적구 맞은 뒤 수구가 앞으로 밀려 가는지, 옆으로 빠지는지를 크게 바꿉니다.',
          '1적구 맞고도 앞으로 잘 밀려감, 진로가 김', '1적구에서 옆으로 크게 빠짐(분리각↑), 끌림이 강함'],
        [`strokes.${k}.spin`, `${n} · 당점 회전 배율`, 0.7, 1.3, 0.01, 1, '배', `${n}치기 때 당점 회전이 걸리는 배율`,
          '같은 당점이라도 스트로크에 따라 회전이 다르게 걸립니다. 끊어치기는 회전 변화가 극적이고, 밀어치기는 상대적으로 작습니다.', '이 스트로크의 당점 효과가 세짐', '이 스트로크의 당점 효과가 약해짐'],
        [`strokeStraight.${k}`, `${n} · 직진성`, -0.6, 0.6, 0.05, 1, '', `${n}치기 때 첫 공·첫 쿠션 직후 원래 방향으로 더 가려는 정도`,
          '첫 공 충돌·첫 쿠션 직후, 충돌 전 진행 방향으로 구름 회전을 더하거나(+) 뺍니다(−). 밀어치기는 꺾이는 각이 작고(+), 끊어치기는 크게 꺾이는(−) 현장 감각을 흉내 냅니다.',
          '맞은 뒤에도 원래 방향으로 더 직진', '맞은 뒤 더 크게 꺾임']])]],
    ['점프 · 착지 · 장외', '공이 뜨고 떨어지고 날아가는 것', [
      ['jumpK', '점프 세기', 0, 2, 0.05, 1, '배', '큐를 세워 칠 때 바닥 반동으로 공이 뜨는 정도',
        '큐를 세우고 세게 내려치면 공이 바닥(슬레이트)을 눌렀다가 튀어 오릅니다. 그 튀는 세기의 배율입니다. 0이면 절대 안 뜹니다.', '조금만 세워 쳐도 잘 뜸', '거의 안 뜸'],
      ['hopV', '쿠션 튐 시작 속도', 1, 5, 0.1, 1, 'm/s', '이 속도보다 세게 쿠션에 박으면 공이 위로 튐',
        '쿠션에 박히는 속도(쿠션 방향 성분)가 이 값을 넘으면 그 초과분만큼 공이 위로 튑니다.', '아주 세게 박아야 튐', '조금만 세게 박아도 튐'],
      ['hopK', '쿠션 튐 세기', 0, 0.4, 0.01, 1, '', '튐 시작 속도를 넘은 만큼 위로 튀는 비율', '초과 속도 × 이 값 = 위로 튀는 속도(m/s)입니다.', '쿠션에서 높이 튀어 장외 위험↑', '쿠션에서 거의 안 튐'],
      ['landSpinK', '착지 회전 손실', 0, 2, 0.05, 1, '', '공이 바닥에 떨어질 때 회전이 깎이는 정도 (세게 떨어질수록)', '떨어지는 속도 × 이 값만큼 회전이 줄어듭니다(최대는 아래 값).', '뜬 공이 떨어지면 회전이 많이 죽음', '떨어져도 회전이 살아 있음'],
      ['landSpinMax', '착지 회전 손실 최대', 0, 1, 0.05, 1, '', '한 번 착지할 때 회전이 깎이는 최대 비율', '아무리 세게 떨어져도 이 비율 이상은 회전이 줄지 않습니다.', '세게 떨어지면 회전이 거의 사라질 수 있음', '착지해도 회전이 크게 안 줆'],
      ['landKick', '착지 꺾임', 0, 0.2, 0.005, 1, '', '좌우회전이 있는 공이 떨어질 때 옆으로 꺾이는 정도', '착지 순간 좌우회전이 바닥을 차서 진로가 옆으로 틀어집니다.', '뜬 공이 떨어지며 옆으로 크게 꺾임', '떨어져도 진로 그대로'],
      ['railTop', '레일(나무) 높이', 0.045, 0.06, 0.0005, 1000, 'mm', '바닥에서 나무 레일 윗면까지 높이 — 이보다 높게 넘어가면 장외',
        '뜬 공의 바닥이 이 높이보다 높은 채로 쿠션선을 넘으면 장외(파울)가 됩니다.', '장외가 잘 안 남', '조금만 떠도 장외']]]];
  const ALL = G.flatMap(g => g[2]);
  const isChanged = p => Math.abs(get(params, p) - get(DEF, p)) > 1e-12;
  const diff = () => { const o = {}; ALL.forEach(r => { if (isChanged(r[0])) o[r[0]] = get(params, r[0]); }); return o; };
  const fmt = (r, v) => { const dec = Math.max(0, Math.ceil(-Math.log10(r[4] * r[5]) - 1e-9)); return (v * r[5]).toFixed(dec); };
  let curName = null;
  const KEY = 'simTune_v1';
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ d: diff(), name: curName })); } catch (e) {} };
  const applyDiff = d => { ALL.forEach(r => set(params, r[0], get(DEF, r[0]))); Object.entries(d || {}).forEach(([p, v]) => { if (ALL.some(r => r[0] === p) && typeof v === 'number' && isFinite(v)) set(params, p, v); }); };
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) { applyDiff(s.d); curName = s.name || null; } } catch (e) {}

  /* ---------- 화면 ---------- */
  const tag = document.createElement('span'); tag.id = 'simTag'; tag.textContent = '🔧 튜닝 시뮬레이터'; tag.setAttribute('aria-label', '당구엔진 튜닝 시뮬레이터 화면');
  const btn = document.createElement('button'); btn.type = 'button'; btn.id = 'simBtn'; btn.className = 'chip';
  const tb = $('topbar'); tb.insertBefore(btn, tb.firstChild);   // v2.60 고정 간판(🔧 튜닝 시뮬레이터)은 상단에서 뺌 — 안내는 다이 아래 글 첫머리로
  const physChip = document.querySelector('#menu [data-t="phys"]'); if (physChip) physChip.hidden = true;   // 숨은 '물리'(비밀번호) 대신 이 화면의 튜닝판을 씀
  const panel = $('panel'); panel.style.position = 'relative';
  // v1.27: 시뮬레이터는 3쿠션 물리 실험 전용 — 4구·초크바르기 숨김, 우롱차 비활성 (메뉴에 회색으로)
  { const f = document.querySelector('#modeSeg button[data-m="four"]'); if (f) f.hidden = true;
    pBoost = false; chalks = []; const cb = $('chalkBtn'); if (cb) cb.hidden = true;
    if (TEA.ginseng) TEA.ginseng.soon = true; const g = document.querySelector('button[data-tea="ginseng"]'); if (g) { g.disabled = true; const em = g.querySelector('em'); if (em) em.textContent = em.dataset.t = '시뮬레이터에서는 쓸 수 없어요'; }
    // v2.59 둥글레차도 우롱차처럼 비활성(회색)
    if (TEA.orbit) TEA.orbit.soon = true; const o = document.querySelector('button[data-tea="orbit"]'); if (o) { o.disabled = true; const em = o.querySelector('em'); if (em) em.textContent = em.dataset.t = '시뮬레이터에서는 쓸 수 없어요'; }
    if (pTea === 'ginseng' || pTea === 'orbit') pTea = 'cassia'; teaUI(); draw(); }
  // v2.58 추가옵션 모음에서 '기록'도 없앰
  // v2.57 상단 메뉴 정리: 초크바르기 없앰(결명자차에 같은 효과가 들어 있음) · '배치'를 추가옵션 모음에서 꺼내 상단에 따로
  { const cs = document.createElement('style'); cs.textContent = '#chalkBtn,#chalkAsk,#menu [data-t="info"]{display:none!important}'; document.head.appendChild(cs);
    }   // v2.62 공 배치 간소화는 lab2d_app.js 로 옮김(혼자 연습하기와 같이 씀)
  // v1.36: 시뮬레이터는 궤적 '꺼짐'이 기본 (버튼으로 켜짐/꺼짐 전환은 그대로)
  { st.pathMode = 'off'; st.path = false; const pb = $('pathBtn'); if (pb) { pb.textContent = '궤적 꺼짐'; pb.setAttribute('aria-pressed', false); } draw(); }
  { const pr = document.createElement('p'); pr.id = 'simPromo'; pr.innerHTML = '🔧 <b>튜닝 시뮬레이터 입니다.</b> 💡 <b>물리튜닝</b>으로 커스텀 · 저장가능';   /* v2.63 두 줄 → 한 줄로 줄여 다이를 크게 */ pr.onclick = () => btn.click(); panel.prepend(pr); }   // v1.33: 조작판 맨 위 칸으로 (예전엔 #app 격자에 끼어 가로보기 배치가 깨졌음)   // v1.26: 다이 아래 안내 홍보 문구 (누르면 튜닝판 열기)
  const sh = document.createElement('section'); sh.id = 'simSheet'; sh.hidden = true; sh.setAttribute('aria-label', '물리 튜닝');
  sh.innerHTML = `<div class="sh-h"><div class="sh-t"><b>⚙ 물리 튜닝</b><span id="simCnt"></span></div>
      <div class="sh-b"><button type="button" id="simSaveBtn" class="hot">💾 튜닝버전 저장</button><button type="button" id="simListBtn">📂 목록</button><button type="button" id="simResetAll" title="지금 멀티게임에 적용 중인 물리값으로 되돌리기">↺ 초기화</button></div></div>
    <div class="sh-c" id="simBody"></div>
    <div class="sh-f"><button type="button" data-go="retry">같은 배치</button><button type="button" data-go="shoot" class="shot">샷</button><button type="button" data-go="replay">리플레이</button></div>`;
  panel.appendChild(sh);
  const body = sh.querySelector('#simBody');
  body.innerHTML = `<p class="sh-tip">값을 바꾸고 아래 <b>샷</b>을 바로 눌러 보세요. 당구대는 위에 그대로 보여요. <b>ⓘ</b>를 누르면 그 값이 뭘 하는지 자세히 나와요. 조준·당점·힘은 위 <b>🎱 조작 화면</b>에서.</p>
    <div class="sh-cond"><span>테이블 컨디션</span><button type="button" data-c="fast">빠른 대</button><button type="button" data-c="normal">보통</button><button type="button" data-c="slow">무거운 대</button></div>` +
    G.map(([title, sub, rows], gi) => `<details${gi < 3 ? ' open' : ''}><summary><b>${title}</b><small>${sub}</small><i class="gc" data-g="${gi}"></i></summary>${rows.map(r => {
      const id = 'sv_' + r[0].replace(/\./g, '_');
      return `<div class="pr" data-p="${r[0]}"><div class="pr-h"><button type="button" class="pr-i" data-info="${r[0]}" aria-label="${esc(r[1])} 자세한 설명">ⓘ</button><span class="pr-n">${esc(r[1])}</span><b class="pr-v" id="${id}"></b><button type="button" class="pr-r" data-reset="${r[0]}" aria-label="${esc(r[1])} 기본값으로">↺</button></div>
        <input type="range" min="${r[2]}" max="${r[3]}" step="${r[4]}" data-s="${r[0]}" aria-label="${esc(r[1])}"><small class="pr-d">${esc(r[7])}</small></div>`; }).join('')}</details>`).join('');
  const rowOf = p => body.querySelector(`.pr[data-p="${p}"]`);
  function paint() { ALL.forEach(r => { const el = rowOf(r[0]), v = get(params, r[0]), ch = isChanged(r[0]); el.querySelector('input').value = v; el.querySelector('.pr-v').textContent = fmt(r, v) + (r[6] ? ' ' + r[6] : '') + (ch ? ` (기본 ${fmt(r, get(DEF, r[0]))})` : ''); el.classList.toggle('ch', ch); });
    G.forEach((g, gi) => { const n = g[2].filter(r => isChanged(r[0])).length; body.querySelector(`.gc[data-g="${gi}"]`).textContent = n ? `바뀜 ${n}` : ''; });
    const n = Object.keys(diff()).length; $('simCnt').textContent = (curName ? `📌 ${curName}${n ? '' : ''} · ` : '') + (n ? `멀티게임 값에서 ${n}개 바뀜` : '멀티게임 값과 동일');
    btn.classList.toggle('dirty', n > 0); traceCache = null; teaG = null; }
  body.addEventListener('input', e => { const p = e.target.dataset.s; if (!p) return; set(params, p, +e.target.value); paint(); save(); });
  body.addEventListener('click', e => { const r = e.target.closest('[data-reset]'), i = e.target.closest('[data-info]'), c = e.target.closest('[data-c]');
    if (r) { set(params, r.dataset.reset, get(DEF, r.dataset.reset)); paint(); save(); draw(); }
    if (i) info(i.dataset.info);
    if (c) { Object.assign(params, COND[c.dataset.c]); paint(); save(); draw(); } });
  // v1.28 초기화 = 멀티게임과 똑같은 값 (멀티 경기도 같은 엔진 기본값 BP.DEFAULTS 를 씀: match_app matchParams)
  $('simResetAll').onclick = () => { if (!confirm('튜닝값을 초기화할까요?\n(지금 멀티게임에 적용 중인 물리값과 똑같아져요)')) return; applyDiff({}); curName = null; paint(); save(); draw(); };
  sh.querySelector('.sh-f').addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) $(g.dataset.go).click(); });
  const open = on => { sh.hidden = !on; btn.textContent = on ? '🎱 조작 화면' : '⚙ 물리 튜닝'; btn.setAttribute('aria-pressed', on); btn.classList.toggle('on', on); try { localStorage.setItem('simOpen', on ? '1' : ''); } catch (e) {} };
  btn.onclick = () => open(sh.hidden);
  window.tbBackHooks = window.tbBackHooks || []; window.tbBackHooks.push(() => { if (sh.hidden || document.querySelector('.simOv:not([hidden])')) return false; open(false); return true; });   /* v2.85 뒤로가기: 물리 튜닝 화면 → 조작 화면 */

  /* ---------- 상세 설명 화면 ---------- */
  const ov = (id, html) => { let el = $(id); if (!el) { el = document.createElement('div'); el.id = id; el.className = 'simOv'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); document.body.appendChild(el); } el.innerHTML = html; el.hidden = false; return el; };
  function info(p) { const r = ALL.find(x => x[0] === p), g = G.find(x => x[2].includes(r)), v = get(params, p), d = get(DEF, p), u = r[6] ? ' ' + r[6] : '';
    const el = ov('simInfo', `<div class="ob"><button type="button" class="ox" aria-label="닫기">✕</button><small class="og">${esc(g[0])}</small><h2>${esc(r[1])}</h2><p class="o1">${esc(r[7])}</p>
      <div class="ok"><span>지금</span><b${isChanged(p) ? ' class="chg"' : ''}>${fmt(r, v)}${u}</b><span>기본값</span><b>${fmt(r, d)}${u}</b><span>조절 범위</span><b>${fmt(r, r[2])} ~ ${fmt(r, r[3])}${u}</b><span>내부 이름</span><b class="mono">${esc(p)}</b></div>
      <h3>무슨 값인가요</h3><p>${esc(r[8])}</p><div class="ud"><div><b>⬆ 올리면</b><p>${esc(r[9])}</p></div><div><b>⬇ 내리면</b><p>${esc(r[10])}</p></div></div>
      <input type="range" min="${r[2]}" max="${r[3]}" step="${r[4]}" value="${v}" aria-label="${esc(r[1])}" class="oslider"><div class="obtn"><button type="button" class="ores">↺ 기본값</button><button type="button" class="oclose hot">확인</button></div></div>`);
    const sl = el.querySelector('.oslider'), cur = el.querySelector('.ok b');
    sl.oninput = () => { set(params, p, +sl.value); cur.textContent = fmt(r, +sl.value) + u; cur.className = isChanged(p) ? 'chg' : ''; paint(); save(); };
    el.querySelector('.ores').onclick = () => { sl.value = d; sl.oninput(); };
    el.querySelector('.ox').onclick = el.querySelector('.oclose').onclick = () => { el.hidden = true; draw(); }; }

  /* ---------- 저장 · 목록 (서버 'tunes' 시트) ---------- */
  const jsonp = q => new Promise((ok, no) => { if (!API) return no(new Error('no api')); const cb = '__simcb' + Date.now().toString(36) + Math.floor(Math.random() * 1e4), s = document.createElement('script'), t = setTimeout(() => { done(); no(new Error('timeout')); }, 20000);
    const done = () => { clearTimeout(t); delete window[cb]; s.remove(); }; window[cb] = r => { done(); ok(r); };
    s.src = API + '?' + new URLSearchParams(Object.assign({}, q, { cb })).toString(); s.onerror = () => { done(); no(new Error('net')); }; document.head.appendChild(s); });
  let myWho = 2; try { const w = localStorage.getItem('simWho'); if (w != null && /^[012]$/.test(w)) myWho = +w; } catch (e) {}
  const dstr = t => { const d = new Date(t); return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const diffHtml = dd => { const ks = Object.keys(dd); return ks.length ? `<ul class="dl">${ks.map(p => { const r = ALL.find(x => x[0] === p); return r ? `<li><span>${esc(r[1])}</span><b>${fmt(r, get(DEF, p))} → ${fmt(r, dd[p])}${r[6] ? ' ' + r[6] : ''}</b></li>` : ''; }).join('')}</ul>` : '<p class="muted">바뀐 값이 없어요 (모두 기본값).</p>'; };
  $('simSaveBtn').onclick = () => { const dd = diff();
    const el = ov('simSave', `<div class="ob"><button type="button" class="ox" aria-label="닫기">✕</button><h2>💾 튜닝버전 저장</h2>
      <label class="fl">버전 이름<input id="svName" maxlength="40" placeholder="예) 쿠션 살아있는 버전" value="${esc(curName || '')}"></label>
      <div class="fl">저장한 사람<div class="who">${PLAYERS.map((n, i) => `<button type="button" data-w="${i}" style="--pc:${PCOL[i]}" aria-pressed="${i === myWho}">${n}</button>`).join('')}</div></div>
      <label class="fl">메모 (선택)<textarea id="svMemo" maxlength="200" rows="2" placeholder="어떤 느낌을 노렸는지 등"></textarea></label>
      <div class="fl">저장될 값 (기본값에서 바뀐 것 ${Object.keys(dd).length}개)${diffHtml(dd)}</div>
      <p class="msg" id="svMsg" aria-live="polite"></p><div class="obtn"><button type="button" class="oclose">취소</button><button type="button" id="svGo" class="hot">저장하기</button></div></div>`);
    el.querySelectorAll('.who button').forEach(b => b.onclick = () => { myWho = +b.dataset.w; try { localStorage.setItem('simWho', myWho); } catch (e) {} el.querySelectorAll('.who button').forEach(x => x.setAttribute('aria-pressed', x === b)); });
    el.querySelector('.ox').onclick = el.querySelector('.oclose').onclick = () => { el.hidden = true; };
    $('svGo').onclick = async () => { const name = $('svName').value.trim(), msg = $('svMsg'); if (!name) { msg.textContent = '버전 이름을 적어 주세요.'; $('svName').focus(); return; }
      $('svGo').disabled = true; msg.textContent = '서버에 저장하는 중…';
      try { const r = await jsonp({ op: 'tuneSave', who: myWho, name, memo: $('svMemo').value.trim(), params: JSON.stringify(dd) });
        if (!r || !r.ok) throw new Error(r && r.reason || 'fail'); curName = name; save(); paint(); msg.textContent = `저장했어요! (${PLAYERS[myWho]} · ${dstr(r.t || Date.now())})`; setTimeout(() => { el.hidden = true; }, 1100); }
      catch (e) { msg.textContent = '저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.' + (e.message === 'no api' ? ' (서버 주소 없음)' : ''); $('svGo').disabled = false; } }; };
  $('simListBtn').onclick = async () => { const el = ov('simList', `<div class="ob"><button type="button" class="ox" aria-label="닫기">✕</button><h2>📂 저장된 튜닝버전</h2><div id="tlBody"><p class="muted">불러오는 중…</p></div><div class="obtn"><button type="button" class="oclose">닫기</button></div></div>`);
    el.querySelector('.ox').onclick = el.querySelector('.oclose').onclick = () => { el.hidden = true; };
    let list = []; try { const r = await jsonp({ op: 'tunes' }); if (!r || !r.ok) throw 0; list = r.tunes || []; } catch (e) { $('tlBody').innerHTML = '<p class="muted">목록을 받지 못했어요. 인터넷 연결을 확인해 주세요.</p>'; return; }
    const render = () => { $('tlBody').innerHTML = list.length ? list.map(t => `<article class="tv" style="--pc:${PCOL[t.by] || '#888'}"><div class="tv-h"><b>${esc(t.name)}</b><span class="by">${esc(PLAYERS[t.by] || '?')}</span></div>
        <small>${dstr(t.t)} · 바뀐 값 ${Object.keys(t.params || {}).length}개${t.name === curName ? ' · 📌 지금 적용 중' : ''}</small>${t.memo ? `<p class="memo">${esc(t.memo)}</p>` : ''}
        <details><summary>값 보기</summary>${diffHtml(t.params || {})}</details><div class="tv-b"><button type="button" data-load="${t.id}" class="hot">불러오기</button><button type="button" data-del="${t.id}">삭제</button></div></article>`).join('') : '<p class="muted">아직 저장된 튜닝버전이 없어요. 값을 바꾸고 💾 튜닝버전 저장을 눌러 보세요.</p>'; };
    render();
    $('tlBody').onclick = async e => { const l = e.target.closest('[data-load]'), d = e.target.closest('[data-del]');
      if (l) { const t = list.find(x => x.id === l.dataset.load); if (!t) return; applyDiff(t.params); curName = t.name; save(); paint(); draw(); el.hidden = true; open(true); }
      if (d) { const t = list.find(x => x.id === d.dataset.del); if (!t || !confirm(`"${t.name}" (${PLAYERS[t.by]})을 목록에서 지울까요? 되살릴 수 없어요.`)) return;
        try { const r = await jsonp({ op: 'tuneDel', id: t.id }); if (!r || !r.ok) throw 0; list = list.filter(x => x !== t); render(); } catch (er) { alert('지우지 못했어요. 다시 시도해 주세요.'); } } }; };

  const css = document.createElement('style'); css.textContent = `
#simPromo{flex:none;margin:0;padding:3px 6px;border-radius:8px;text-align:center;font-size:clamp(10.5px,3.2vw,12.5px);line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#ffe2a8;background:rgba(255,157,60,.12);border:1px dashed rgba(255,170,60,.55);cursor:pointer}#simPromo b{color:#ffd76a}@media (orientation:landscape){#simPromo{font-size:11.5px;line-height:1.35;padding:5px 8px}}@media (orientation:landscape) and (max-height:500px){#simPromo{font-size:10.5px;padding:3px 6px}}
@media (orientation:landscape) and (max-height:440px){#simPromo{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:10.5px;line-height:1.3;padding:2px 6px}}
#simTag{display:inline-flex;align-items:center;padding:5px 11px;border-radius:999px;font-weight:800;font-size:13px;color:#1b1203;background:linear-gradient(90deg,#ffd76a,#ff9d3c);box-shadow:0 0 12px rgba(255,170,60,.55);white-space:nowrap}
#simBtn{font-weight:800;color:#ffe6a8;border-color:#ffb14a;background:rgba(255,160,50,.14);box-shadow:0 0 10px rgba(255,170,60,.45)}
#simBtn.on{color:#1b1203 !important;background:#ffb14a !important;opacity:1 !important}
#simBtn.dirty:not(.on)::after{content:'●';color:#ffd76a;margin-left:5px;font-size:10px}
#simSheet{position:absolute;inset:0;z-index:20;display:flex;flex-direction:column;background:#131921;border-top:2px solid #ffb14a}
#simSheet[hidden]{display:none}
#simSheet .sh-h{padding:6px 8px;display:grid;gap:5px;border-bottom:1px solid var(--line);background:#1a222c}
#simSheet .sh-t{display:flex;align-items:baseline;gap:8px;min-width:0} #simSheet .sh-t b{color:#ffd76a;font-size:14px;white-space:nowrap}
#simCnt{font-size:11px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#simSheet .sh-b{display:grid;grid-template-columns:1.4fr 1fr 1fr;gap:5px} #simSheet .sh-b button{padding:7px 4px;font-size:12.5px;border-radius:8px}
#simSheet .hot,.simOv .hot{background:#ffb14a;color:#1b1203;border-color:#ffb14a;font-weight:800}
#simSheet .sh-c{flex:1;min-height:0;overflow-y:auto;padding:6px 8px 10px;overscroll-behavior:contain}
#simSheet .sh-f{display:grid;grid-template-columns:1fr 1.4fr 1fr;gap:6px;padding:6px 8px calc(6px + env(safe-area-inset-bottom,0px));border-top:1px solid var(--line);background:#1a222c}
#simSheet .sh-f button{padding:9px 4px;border-radius:9px;font-weight:700} #simSheet .sh-f .shot{background:var(--brass);color:#1a1206;border-color:var(--brass);font-size:16px}
.sh-tip{margin:2px 0 8px;font-size:11.5px;line-height:1.5;color:var(--muted)}
.sh-cond{display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin-bottom:8px;font-size:12px} .sh-cond span{color:var(--muted);margin-right:2px} .sh-cond button{padding:5px 9px;font-size:12px;border-radius:8px}
#simSheet details{border:1px solid var(--line);border-radius:10px;margin-bottom:7px;background:#161d26}
#simSheet summary{display:flex;align-items:baseline;gap:7px;padding:8px 10px;cursor:pointer;list-style:none} #simSheet summary::-webkit-details-marker{display:none}
#simSheet summary::before{content:'▸';color:#ffb14a} #simSheet details[open] summary::before{content:'▾'}
#simSheet summary small{color:var(--muted);font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0} #simSheet summary .gc{margin-left:auto;font-style:normal;font-size:11px;color:#ffd76a;white-space:nowrap}
.pr{padding:6px 10px 8px;border-top:1px solid rgba(255,255,255,.05)} .pr.ch{background:rgba(255,177,74,.08)}
.pr-h{display:flex;align-items:center;gap:6px} .pr-n{font-size:13px;font-weight:700;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap} .pr.ch .pr-n{color:#ffd76a}
.pr-v{margin-left:auto;font-size:12.5px;font-variant-numeric:tabular-nums;white-space:nowrap} .pr.ch .pr-v{color:#ffd76a}
.pr-i,.pr-r{flex:none;width:28px;height:28px;padding:0;border-radius:50%;font-size:14px;line-height:1} .pr-i{color:#9fd0ff;border-color:#3d6c99} .pr-r{opacity:.35} .pr.ch .pr-r{opacity:1;color:#ffd76a;border-color:#ffb14a}
.pr input{width:100%;margin:5px 0 2px} .pr-d{display:block;font-size:11px;color:var(--muted);line-height:1.4}
.simOv{position:fixed;inset:0;z-index:90;background:rgba(6,9,13,.86);display:grid;place-items:start center;padding:16px;overflow-y:auto}
.simOv[hidden]{display:none}
.simOv .ob{position:relative;width:100%;max-width:460px;background:#161d26;border:1px solid #ffb14a;border-radius:16px;padding:18px 16px;display:grid;gap:10px;margin:auto 0}
.simOv h2{margin:0;font-size:21px;color:#ffd76a;padding-right:30px} .simOv h3{margin:6px 0 0;font-size:14px;color:#9fd0ff} .simOv p{margin:0;line-height:1.6;font-size:14px}
.simOv .ox{position:absolute;top:10px;right:10px;width:34px;height:34px;padding:0;border-radius:50%}
.simOv .og{color:var(--muted);font-size:12px} .simOv .o1{font-weight:700;font-size:15px}
.simOv .ok{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;padding:10px 12px;border-radius:10px;background:#0f141b;font-size:13px} .simOv .ok span{color:var(--muted)} .simOv .ok b{font-variant-numeric:tabular-nums} .simOv .ok b.chg{color:#ffd76a} .simOv .mono{font-family:ui-monospace,monospace;font-weight:400;font-size:12px}
.simOv .ud{display:grid;grid-template-columns:1fr 1fr;gap:8px} .simOv .ud>div{padding:9px 10px;border-radius:10px;background:#0f141b} .simOv .ud b{font-size:13px} .simOv .ud p{font-size:13px;margin-top:3px}
.simOv .oslider{width:100%} .simOv .obtn{display:grid;grid-template-columns:1fr 1fr;gap:8px} .simOv .obtn button{padding:11px;border-radius:10px;font-weight:700}
.simOv .fl{display:grid;gap:5px;font-size:13px;color:var(--muted)} .simOv input:not([type=range]),.simOv textarea{font:inherit;font-size:15px;color:var(--fg);background:#0f141b;border:1px solid var(--line);border-radius:8px;padding:9px 10px}
.simOv .who{display:grid;grid-template-columns:repeat(3,1fr);gap:6px} .simOv .who button{padding:9px 4px;border-radius:9px;font-weight:700;border-left:4px solid var(--pc)} .simOv .who button[aria-pressed=true]{background:var(--pc);color:#fff;border-color:var(--pc)}
.simOv .dl{margin:0;padding:8px 10px;list-style:none;border-radius:8px;background:#0f141b;display:grid;gap:3px;font-size:12.5px;color:var(--fg)} .simOv .dl li{display:flex;justify-content:space-between;gap:10px} .simOv .dl b{color:#ffd76a;white-space:nowrap;font-variant-numeric:tabular-nums}
.simOv .msg{min-height:1.2em;font-size:13px;color:#ffd76a} .simOv .muted{color:var(--muted)}
.simOv .tv{border:1px solid var(--line);border-left:4px solid var(--pc);border-radius:10px;padding:10px 12px;display:grid;gap:5px;background:#0f141b} .simOv .tv-h{display:flex;justify-content:space-between;gap:8px} .simOv .tv-h b{font-size:15px}
.simOv .tv .by{font-size:12px;font-weight:700;color:var(--pc);white-space:nowrap} .simOv .tv small{color:var(--muted)} .simOv .tv .memo{font-size:13px;color:var(--fg)} .simOv .tv summary{font-size:12px;color:#9fd0ff;cursor:pointer}
.simOv .tv-b{display:grid;grid-template-columns:2fr 1fr;gap:6px} .simOv .tv-b button{padding:8px;border-radius:8px;font-weight:700} #tlBody{display:grid;gap:8px}`;
  document.head.appendChild(css);
  document.title = '당구엔진 시뮬레이터';
  paint(); let o = false; try { o = localStorage.getItem('simOpen') === '1'; } catch (e) {} open(o);
  if (window.resize) resize();
})();
/* v2.68 물리 튜닝 버튼 둘레를 작은 위성이 돎 (둥글레차 궤도 위성처럼): 버튼 테두리에서 3px 바깥 점선 궤도 + 빛나는 점 */
(() => { const btn = document.getElementById('simBtn'); if (!btn) return;
  const css = document.createElement('style');
  css.textContent = `#simBtn{position:relative;overflow:visible;outline:1px dashed rgba(190,255,220,.45);outline-offset:3px}
#simBtn .simSat{position:absolute;left:0;top:0;width:5px;height:5px;margin:-2.5px 0 0 -2.5px;border-radius:50%;background:#c8ffe0;box-shadow:0 0 6px 1px #c8ffe0,0 0 2px #fff;pointer-events:none}`;
  document.head.appendChild(css);
  const sat = document.createElement('i'); sat.className = 'simSat'; sat.setAttribute('aria-hidden', 'true');
  const O = 3, LAP = 3.2;   // 궤도 = 테두리 바깥 3px, 한 바퀴 3.2초
  const at = (w, h, s) => {   // 둥근 사각형(알약 모양) 둘레 길이 s 지점의 좌표 (버튼 왼쪽 위 기준)
    const W = w + 2 * O, H = h + 2 * O, r = Math.min(H / 2, W / 2), a = W - 2 * r, b = H - 2 * r, arc = Math.PI * r / 2, P = 2 * a + 2 * b + 4 * arc;
    s = ((s % P) + P) % P; const segs = [['l', a, r, 0, 1, 0], ['c', arc, W - r, r, -Math.PI / 2], ['l', b, W, r, 0, 1], ['c', arc, W - r, H - r, 0], ['l', a, W - r, H, -1, 0], ['c', arc, r, H - r, Math.PI / 2], ['l', b, 0, H - r, 0, -1], ['c', arc, r, r, Math.PI]];
    for (const g of segs) { if (s <= g[1] || g === segs[7]) { if (g[0] === 'l') return [g[2] + g[4] * s - O, g[3] + g[5] * s - O]; const t = g[4] + s / r; return [g[2] + Math.cos(t) * r - O, g[3] + Math.sin(t) * r - O]; } s -= g[1]; }
    return [0, 0]; };
  const tick = now => { if (!document.hidden && btn.offsetParent) { if (sat.parentNode !== btn) btn.appendChild(sat);   // 버튼 글자가 바뀌면(조작 화면 ↔ 물리 튜닝) 다시 붙임
      const w = btn.offsetWidth, h = btn.offsetHeight, W = w + 2 * O, H = h + 2 * O, r = Math.min(H / 2, W / 2), P = 2 * (W - 2 * r) + 2 * (H - 2 * r) + 2 * Math.PI * r;
      const [x, y] = at(w, h, (now / 1000 / LAP) * P); sat.style.transform = `translate(${x - 1}px,${y - 1}px)`; }   // -1: 버튼 테두리(1px) 안쪽 기준 보정
    requestAnimationFrame(tick); };
  requestAnimationFrame(tick); })();
