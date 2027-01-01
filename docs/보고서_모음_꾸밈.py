# v4.59 보고서 모음 꾸밈: 보고서마다 작은 다이 그림 · 핵심 숫자 · 주제 색 (make_reports.py 가 읽음)
W, Y, O, B = '#fbfbf6', '#f2c94c', '#ff9f43', '#5fb6ff'
def ln(d, c, w=4, da=''): return f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"{f" stroke-dasharray=\"{da}\"" if da else ""}/>'
def bl(x, y, c): return f'<circle cx="{x}" cy="{y}" r="7" fill="{c}" stroke="#0b3d24" stroke-width="1.5"/>'
def tx(x, y, t, c='#fff', s=15, a='middle'): return f'<text x="{x}" y="{y}" font-size="{s}" font-weight="800" fill="{c}" text-anchor="{a}" stroke="#0b4f30" stroke-width="4" paint-order="stroke">{t}</text>'
RAIL = '<rect x="6" y="6" width="288" height="108" rx="4" fill="none" stroke="#0b5534" stroke-width="3"/>' + ''.join(f'<circle cx="{x}" cy="3" r="1.6" fill="#f4e3c0"/><circle cx="{x}" cy="117" r="1.6" fill="#f4e3c0"/>' for x in range(42, 290, 36))
# 파일: (색, 핵심 숫자, 핵심 한 줄, 그림)
DECO = {
 'report_split.html': ('#ff7a59', '4.3P', '80% 넘으면 수구는 이 근처에 모여요', ln('M50 60 L120 60', '#ffffff88', 3, '6 6') + ln('M120 60 L150 114', W) + ln('M120 60 L160 114', W) + ln('M120 60 L168 114', W) + tx(176, 104, '70~100%', '#fff', 13, 'start') + bl(50, 60, W) + bl(127, 54, Y)),
 'report_gap.html': ('#5fb6ff', '60cm', '넘게 멀면 약하게 친 하단 = 상단', ln('M40 88 L110 88', '#ffffff88', 3, '6 6') + ln('M118 86 L180 14', B) + ln('M118 86 L245 30', W, 5) + tx(178, 30, '가까울 때', B, 13) + tx(252, 50, '멀 때', '#fff', 13) + bl(40, 88, W) + bl(124, 92, Y) + bl(118, 86, W)),
 'report_spin.html': ('#ff9f43', '+1P', '당점 20마다 쿠션 길이 1포인트 넘게', ln('M60 112 L150 8 L205 114', W) + ln('M60 112 L150 8 L240 114', O) + tx(246, 104, '회전', O, 13, 'start') + tx(188, 104, '무회전', '#fff', 13, 'end') + bl(60, 112, W)),
 'report_thick.html': ('#f2c94c', '0.1P', '힘을 바꿔도 1적구 길은 이만큼만', ln('M40 56 L110 56', '#ffffff88', 3, '6 6') + ln('M118 62 L290 86', Y) + ln('M118 62 L290 104', Y + '99') + ln('M118 62 L245 116', Y + '66') + tx(228, 80, '두께만 바뀜', Y, 13) + bl(40, 56, W) + bl(118, 62, Y)),
 'report_draw.html': ('#4fa3ff', '50%', '이상 줘야 확실히 끌려요', ln('M50 60 L180 60', W) + ln('M172 60 L80 60', B, 4, '8 6') + tx(125, 46, '← 끌려옴', B, 14) + bl(187, 60, Y) + bl(50, 60, W)),
 'report_dist.html': ('#39d98a', '×2 ≠ ×2', '힘 두 배여도 거리는 두 배 안 돼요', f'<rect x="30" y="30" width="80" height="20" rx="5" fill="{W}"/><rect x="30" y="70" width="130" height="20" rx="5" fill="{O}"/>' + tx(120, 46, '50%', '#fff', 14, 'start') + tx(170, 86, '100%', O, 14, 'start')),
 'report_cpu.html': ('#b98cff', '수백 번', '후보 샷을 몰래 쳐 보고 골라요', ln('M70 95 L150 22 L260 76', '#ffffff55', 3, '5 5') + ln('M70 95 L160 30 L250 110', '#ffffff55', 3, '5 5') + ln('M70 95 L140 18 L270 58', W) + tx(225, 30, '✓ 이걸로', '#9ff5c2', 14) + bl(70, 95, W)),
 'report_tip.html': ('#2f7fff', '74%', '실제 닿는 점은 팁 중심 거리의 약 74%', '<rect width="300" height="120" fill="#13784a"/><circle cx="150" cy="60" r="48" fill="#f4f1e8" stroke="#0b3d24" stroke-width="3"/><circle cx="180" cy="41" r="8" fill="#2f7fff"/>' + ln('M150 60 L180 41', '#2f7fff', 3, '4 4') + tx(226, 36, '닿는 점', '#fff', 14)),
}
CSS_D = '''
.sh2{font-size:22px;margin:0 0 12px}.sh2 small{display:block;font-size:14px;font-weight:600;color:var(--dim)}
body{background:radial-gradient(1200px 500px at 50% -200px,color-mix(in oklab,#0f6a40 22%,transparent),transparent),var(--bg)}
.banner{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:12px;margin:0 0 16px;padding:14px 16px;border-radius:18px;text-decoration:none;color:#17201a;background:linear-gradient(110deg,#ffe08a,#f2b632 60%,#ffcf5a);box-shadow:0 6px 18px rgba(242,182,50,.28)}
.banner .bi{font-size:30px}.banner b{display:block;font-size:17px}.banner span{font-size:14px;opacity:.85}.banner .ba{font-weight:800;font-size:22px}
.list{grid-template-columns:repeat(auto-fill,minmax(300px,1fr))!important}
.list article{position:relative;display:flex!important;flex-direction:column;gap:0!important;padding:0!important;overflow:hidden;border-top:0!important;transition:transform .2s,box-shadow .2s}
.list article:hover{transform:translateY(-2px);box-shadow:0 10px 24px rgba(0,0,0,.18)}
.list article .th{position:relative;background:linear-gradient(#168554,#0f6a40);border-bottom:4px solid var(--ac)}
.list article .th svg{display:block;width:100%;height:auto}
.list article .th .ic{position:absolute;left:12px;bottom:-22px;width:46px;height:46px;border-radius:14px;display:grid;place-items:center;font-size:24px!important;background:var(--card);border:3px solid var(--ac);box-shadow:0 3px 8px rgba(0,0,0,.25)}
.list article .th .no{position:absolute;right:10px;top:8px;font-size:12px;font-weight:800;color:#fff;background:rgba(0,0,0,.35);border-radius:99px;padding:2px 9px}
.list article .bd{padding:28px 16px 16px;display:flex;flex-direction:column;flex:1}
.list article .kp{display:flex;align-items:baseline;gap:8px;margin:2px 0 8px;padding:8px 12px;border-radius:12px;background:color-mix(in oklab,var(--ac) 14%,transparent)}
.list article .kp b{font-size:24px;font-weight:800;color:var(--ac);white-space:nowrap;line-height:1.1;filter:brightness(.85)}
@media (prefers-color-scheme:dark){article .kp b{filter:none}}
.list article .kp span{font-size:14px;font-weight:600;word-break:keep-all}
.list article .bt{margin-top:auto}
'''
