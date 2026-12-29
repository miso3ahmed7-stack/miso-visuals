# picks the cleanest loop in each filmed move, trims it and lays it out as one transparent sheet
import glob,os,json,sys,numpy as np
from PIL import Image
OUT='../public/guide/';os.makedirs(OUT,exist_ok=True)
L=dict(idle=(60,60),wave=(16,37),vibe=(26,36),left=(28,40),right=(28,40),down=(28,40),pushr=(14,34),pushl=(14,34),runr=(10,24),runl=(10,24))
man={}
for d in sorted([x for x in glob.glob('raw/*') if len(sys.argv)<2 or os.path.basename(x) in sys.argv[1:]]):
    n=os.path.basename(d);F=[Image.open(f).convert('RGBA') for f in sorted(glob.glob(d+'/*.png'))]
    if n=='jump':sel=F[2:3];err=0
    else:
        T=np.stack([np.asarray(f.resize((80,80),Image.BOX),np.float32) for f in F]);best=(1e9,)
        lo,hi=L[n]
        for i in range(14 if n=='idle' else 0,len(F)-lo-1):
            for k in range(lo,min(hi,len(F)-2-i)+1):
                # same place and same direction of travel
                e=np.abs(T[i]-T[i+k]).mean()+np.abs(T[i+1]-T[i+k+1]).mean()
                if e<best[0]:best=(e,i,k)
        e,i,k=best;sel=F[i:i+k];step=np.abs(np.diff(T,axis=0)).mean();err=round(float(e/2/step),2)
    fps=24
    if n=='idle': # the drift is tiny: fold the end of the loop into what came before its start
        for q in range(12):sel[k-12+q]=Image.blend(sel[k-12+q],F[i-12+q],(q+1)/13)
    if n in('idle','wave','vibe','left','right','down') and len(sel)>30:sel=sel[::2];fps=12
    if n in('wave','vibe','left','right','down') and fps==12:sel=F[i:i+k];fps=24
    if n=='idle':pass
    a=np.max([np.asarray(f)[...,3] for f in sel],0)>6;ys,xs=np.where(a);x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1
    w,h=int(x1-x0),int(y1-y0);c=max(1,int(np.ceil(np.sqrt(len(sel)*h/w))));r=-(-len(sel)//c)
    S=Image.new('RGBA',(c*w,r*h))
    for q,f in enumerate(sel):S.paste(f.crop((x0,y0,x1,y1)),(q%c*w,q//c*h))
    S.save(OUT+n+'.webp',quality=74,alpha_quality=80,method=6)
    man[n]=[len(sel),fps,c,int(x0),int(y0),w,h];print(n,man[n],S.size,os.path.getsize(OUT+n+'.webp')//1024,'KB loop err',err)
print(json.dumps(man))
