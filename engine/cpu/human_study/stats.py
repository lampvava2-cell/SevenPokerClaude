import json,glob,collections,statistics as st,sys
H=None; C={}
for f,lv in [('a10_0.json',10),('a10_1.json',10),('a6.json',6),('a3.json',3)]:
    try: d=json.load(open(f))
    except Exception: continue
    H=d['human']; C.setdefault(lv,[]).extend(d['cpu'][str(lv)])
def short(n):
    if not n: return n
    if n in ('근본없는 샷인듯','어쩌다 득점','걍 재쑤빨 인듯','족보없는 샷','무근본 샷'): return '근본없는 샷(키스·헤맴)'
    return n.split(' (')[0]
def summ(rows):
    ok=[r for r in rows if r['ok']]; n=len(rows); k=len(ok)
    pc=lambda xs,f: round(100*sum(1 for x in xs if f(x))/max(1,len(xs)),1)
    md=lambda xs,key: round(st.median([x[key] for x in xs]),2) if xs else None
    names=collections.Counter(short(r['name']) for r in ok)
    return dict(n=n,ok=k,rate=round(100*k/max(1,n),1),
      fluke=pc(ok,lambda r:r['fluke']), kiss=pc(ok,lambda r:r['kiss']), rehit=pc(ok,lambda r:r['reHit']>0),
      bank=pc(ok,lambda r:r['first']=='rail'), cush6=pc(ok,lambda r:r['cushTo2']>=6),
      cushMed=md(ok,'cushTo2'), distMed=md(ok,'dist'), durMed=md(ok,'dur'),
      pts=dict(collections.Counter(r['pts'] for r in ok)),
      names=names.most_common(),
      V=[round(r['V'],2) for r in rows], Vok=[round(r['V'],2) for r in ok],
      ab=[[round(r['a'],3),round(r['b'],3)] for r in rows],
      thick=[round(r['thick'],3) for r in rows if r['thick'] is not None and r['first']=='ball'],
      firstRail=pc(rows,lambda r:r['first']=='rail'),
      VMed=md(rows,'V'), thickMed=round(st.median([r['thick'] for r in rows if r['thick'] is not None and r['first']=='ball']),2),
      spinMed=round(st.median([abs(r['a']) for r in rows]),2), bMed=round(st.median([r['b'] for r in rows]),2),
      flukeEx=[r['g'] for r in ok if r['fluke']][:12])
out={'human':summ(H)}
for lv in sorted(C): out['cpu%d'%lv]=summ(C[lv]); out['cpu%d'%lv]['styles']=dict(collections.Counter(r['style'] for r in C[lv] if r['ok']))
json.dump(out,open('summary.json','w'),ensure_ascii=False)
for k,v in out.items(): print(k,{x:v[x] for x in v if x not in('V','Vok','ab','thick')})
