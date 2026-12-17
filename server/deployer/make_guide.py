# 배포기 설치 안내 HTML 만들기: python3 server/deployer/make_guide.py
import html, os
d = os.path.dirname(os.path.abspath(__file__))
code = open(os.path.join(d, 'Code.gs'), encoding='utf-8').read()
man = open(os.path.join(d, 'appsscript.json'), encoding='utf-8').read()
tpl = open(os.path.join(d, 'guide_tpl.html'), encoding='utf-8').read()
out = tpl.replace('@@CODE@@', html.escape(code, quote=False)).replace('@@MAN@@', html.escape(man, quote=False)).replace('@@LINES@@', str(code.count('\n') + 1))
open(os.path.join(d, '..', 'deployer_guide.html'), 'w', encoding='utf-8').write(out)
print('ok', len(out))
