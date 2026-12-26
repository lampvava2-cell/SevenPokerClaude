import json,sys
H=json.load(open(sys.argv[1]))['human']; SI={'normal':0,'push':1,'snap':2}
r2=lambda v:round(v,2)
ball=[[r2(abs(x['a'])),r2(x['b']),r2(x['V']),SI.get(x['stroke'],0),x['run']] for x in H if x['first']=='ball']
rail=[[r2(x['a']),r2(x['b']),r2(x['V']),SI.get(x['stroke'],0)] for x in H if x['first']=='rail']
th=sorted(r2(x['thick']) for x in H if x['first']=='ball' and x['thick'] is not None)
n=len(ball)+len(rail); push=sum(1 for x in ball if x[3]==1); draw=sum(1 for x in ball if x[3]!=1 and x[1]<-0.25)
mix={'direct':(len(ball)-push-draw)/n,'bank':len(rail)/n,'push':push/n,'draw':draw/n}
print('n',len(H),'ball',len(ball),'rail',len(rail),'none',sum(1 for x in H if x['first']=='none'),'mix',{k:round(v*100,1) for k,v in mix.items()})
json.dump({'ball':ball,'rail':rail,'th':th},open(sys.argv[2],'w'),separators=(',',':'))
