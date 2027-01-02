import json,sys,numpy as np,cv2
from edges import *
n=sys.argv[1];M=masks(n);T=len(M['text']);C=[0]+CUTS[n]+[T];shots=list(zip(C,C[1:]));L={'titles':[],'graphics':[],'motion':[]}
full=(np.load(f'add-{n}.npy')>41).mean((1,2));fx=[c for c in CUTS[n] if full[c-5:c+2].max()>.8]
# away from the flash at a cut, where everything lights up at once
calm=np.ones(T,bool)
for c in range(T):
    if full[c]>.8:calm[max(0,c-1):c+2]=False
def clip(lane,s,e,name):L[lane].append([int(s),int(e),name])
def whole(lane,sig,a,b,name,rel=.5,least=.012):
    """one element that comes in once and stays to the end of the shot or leaves before it"""
    s=np.where(calm,smooth(sig),0);r=runs(s,a+(3 if a else 0),b,rel,least,gap=14)
    if not r:print('  none',n,lane,name,a,b);return
    r=max(r,key=lambda q:q[1]-q[0]);e=b if b-r[1]<12 else r[1];clip(lane,r[0],e,name)
def each(lane,sig,a,b,name,rel=.45,least=.006,gap=6,short=7):
    s=np.where(calm,smooth(sig),0)
    for i,(x,y) in enumerate(runs(s,a+(4 if a else 0),b-3,rel,least,gap,short)):clip(lane,x,y,name if isinstance(name,str) else name[min(i,len(name)-1)])
if n=='chest':
    N=['Machine incline chest press','Dumbbell incline chest press','Smith machine incline chest press','Smith machine incline chest press','Incline chest, compound exercises','Chest press machine','Chest press dumbbell','Chest press barbell','Flat chest, compound exercises','Pec fly chest machine','Flat dumbbell chest fly','Flat cable crossover','Flat chest flys, isolation exercises']
    for i,(a,b) in enumerate(shots):
        talk=i in(4,8,12);whole('titles',box(M['text'],[(6,84,9,41)]),a,b,N[i],.45)
        whole('graphics',box(M['any'],[(51,86,38,74) if i==7 else (51,86,107,143)]),a,b,'Muscle map',.6,.1)
        if talk:
            s=box(M['red']|M['any'],[(2,88,4,50)]);e=[x for x in L['titles'] if x[2]==N[i]][0][1];
            if b-e>20:clip('motion',e,b,'3D screens')
            if i==4:each('motion',box(M['teal'],[(0,90,28,104)]),a,e-4,'Light ring',.4)
        else:each('motion',box(M['teal'],[(0,26,40,112),(64,90,40,112)]),a,b,'Neon arcs',.4,gap=12)
if n=='shoulders':
    N=[('Overhead press machines',18,37),('Standing cable shoulder press',56,75),('Smith machine shoulder press',31,50),('Dumbbell overhead press',58,77),('Front delts, side delts',12,46),('Lateral raises machine',6,24),('Lateral raises cable',88,107),('Upright barbell row',90,110),('Lateral raises dumbbell',4,24),('Side delts',8,26),('Barbell front raise',66,86),('Cable front raise',59,79),('Cable front raise, single arm',66,84),('Dumbbells front raise',59,79),('Front delts',8,26),('Reverse fly machine',73,93),('Reverse cable fly',4,24),('Bent over reverse cable fly',20,38),('Bent over dumbbell reverse fly',19,37),('Rear delts',14,30)]
    for i,(a,b) in enumerate(shots):
        nm,y0,y1=N[i];whole('titles',box(M['text'],[(4,86,y0,y1)]),a,b,nm,.45);whole('graphics',box(M['any'],[(28,88,108,142)]),a,b,'Muscle map',.6,.1)
        if i in(4,9,14,19):each('motion',box(M['teal'],[(8,82,6,90)]),a,b,'Light ring',.35,.004,gap=10)
        else:each('motion',box(M['teal'],[(0,24,40,116),(66,90,40,116)]),a,b,'Neon arcs',.4,gap=12)
if n=='safer-lifts':
    N=['Overhead barbell press','Upright row','Upright row','Lat pulldown','Dumbbell pullover','Straight-arm pulldown']
    for i,(a,b) in enumerate(shots):
        whole('titles',box(M['text'],[(4,82,20,35)]),a,b,N[i],.45,.02);whole('graphics',box(M['any'],[(2,40,98,134)]),a,b,'Muscle map',.6,.1)
        each('motion',box(M['red'],[(30,90,34,94)]),a,b,'Red arrow',.4,.02,gap=9,short=12);each('motion',box(M['green'],[(0,90,34,110)]),a,b,'Green arrow',.4,.02,gap=9,short=12)
if n=='muscle-guide':
    N=['Shoulder','Chest','Back','Back','Biceps and forearm','Triceps','Quadriceps','Hamstring and glutes','Calf']
    for i,(a,b) in enumerate(shots):
        whole('titles',box(M['any'],[(8,82,8,40)]),a,b,N[i],.5,.1);whole('graphics',box(M['any'],[(60,87,120,146)]),a,b,'Muscle map',.6,.1)
        each('motion',box(M['yellow'],[(0,26,34,128),(64,90,34,128)]),a,b,'Arrows',.35,.01,gap=5,short=9)
if n=='full-body':
    N=['Overhead shoulder press','Seated bench press','Seated row','Triceps extension','EZ-bar cable curl','Seated leg press','Seated calf','Crunch, abdominal machine','Crunch, abdominal machine','Full body']
    for i,(a,b) in enumerate(shots):
        whole('titles',box(M['gold'],[(2,88,8,38)]),a,b,N[i],.45,.05);whole('graphics',box(M['any'],[(2,42,102,134)]),a,b,'Muscle map',.55,.1)
        if i!=9:each('motion',box(M['gold'],[(18,60,52,98)] if i==4 else [(30,66,56,84)] if i==5 else [(64,90,40,140)]),a,b,'Motion arcs',.35,.012,gap=5,short=8)
if n=='biceps':
    N=[None,None,None,'EZ-bar curls','Incline dumbbell curl','Preacher cable curl','Hammer dumbbell curl']
    for i,(a,b) in enumerate(shots):
        if N[i]:
            whole('titles',box(M['gold'],[(4,88,6,36)]),a,b,N[i],.45,.05);whole('graphics',box(M['any'],[(2,42,92,134)]),a,b,'Muscle map',.55,.1)
            each('motion',box(M['yellow'],[(42,90,36,126)] if i!=5 else [(30,66,36,118)]),a,b,'Motion arcs',.35,.02,gap=6,short=9)
for k in L:L[k].sort()
json.dump(dict(frames=T,cuts=CUTS[n],fx=fx,**L),open(f'clips-{n}.json','w'));print(n,'fx',len(fx),'of',len(CUTS[n]));[print('  ',k,' '.join(f'{s}-{e}' for s,e,_ in v)) for k,v in L.items()]
