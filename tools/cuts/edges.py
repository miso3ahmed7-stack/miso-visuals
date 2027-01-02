# When each title, card and moving graphic is on screen, read off the finished edit against its raw take. Writes clips-<film>.json and a picture to check it by.
import numpy as np,cv2,json,sys
from load import frames
from gfx import CUT
CUTS={'safer-lifts':[145,231,303,463,556],'chest':CUT['chest'],'coach':[413,589,746,937,1068,1213,1554,1689,1898,1959,2049],'shoulders':CUT['shoulders'],'muscle-guide':CUT['muscle-guide'],'full-body':CUT['full-body'],'biceps':[291,372,429,682,974,1204]}
def masks(n):
    A=frames(n+'-after').astype(np.float32)/255;D=np.load(f'add-{n}.npy').astype(np.float32)/255;r,g,b=A[...,0],A[...,1],A[...,2];on=D>.14
    return dict(text=(D>.2)&((np.minimum(np.minimum(r,g),b)>.72)|((b>.62)&(b-g>.22))),
      teal=on&(g>.5)&(b>.42)&(g-r>.16),yellow=on&(r>.55)&(g>.45)&(r-b>.25)&(g-b>.16),red=on&(r>.5)&(r-g>.28)&(r-b>.18),green=on&(g>.5)&(g-r>.25)&(g-b>.2),
      gold=(D>.16)&(((r-b>.22)&(r>.5))|((g-r>.12)&(b-r>.1)&(g>.42))),any=D>.16)
def smooth(x,k=3):return np.convolve(np.pad(x,(k//2,k//2),'edge'),np.ones(k)/k,'valid')
def runs(s,a,b,rel,least=.012,gap=5,short=6):
    """stretches of [a,b) in which the signal is up: above a part of what it holds for most of the shot"""
    seg=s[a:b];hi=np.percentile(seg,80);t=max(least,hi*rel);up=seg>t;out=[];i=0
    while i<len(up):
        if up[i]:
            j=i
            while j<len(up) and (up[j] or up[j:j+gap].any()):j+=1
            if j-i>=short:out.append([a+i,a+j])
            i=j
        else:i+=1
    return out
def box(m,rs):return sum(m[:,y0:y1,x0:x1].mean((1,2)) for x0,x1,y0,y1 in rs)/len(rs)
