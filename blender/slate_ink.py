# what is printed on the slate: hairlines and captions, in the site's own typeface
from PIL import Image,ImageDraw,ImageFont
W,H=3000,1700;S='/tmp/claude-0/s/801942449076/scratchpad/bl/'
im=Image.new('L',(W,H),0);d=ImageDraw.Draw(im);f=lambda s,w=600:(lambda t:(t.set_variation_by_axes([100,w]) if hasattr(t,'set_variation_by_axes') else None,t)[1])(ImageFont.truetype(S+'f.ttf',s))
m=70
d.rounded_rectangle((m,m,W-m,H-m),46,outline=255,width=7)
y1,y2=560,1130
d.line((m,y1,W-m,y1),fill=255,width=7);d.line((m,y2,W-m,y2),fill=255,width=7);d.line((1960,y2,1960,H-m),fill=255,width=7)
c=f(78)
def cap(x,y,t):
    for ch in t:d.text((x,y),ch,font=c,fill=255);x+=c.getlength(ch)+9
cap(m+56,y1+38,'PROJECT');cap(m+56,y2+38,'WHEN');cap(2016,y2+38,'TAKE')
im.save(S+'set/slate-ink.png')
# the glass of the timecode window, with its sleeping segments
def seg(d,x,y,w,h,on,col,t):
    a=t*.5;P=dict(a=[(x+a,y),(x+w-a,y),(x+w-a-t*.9,y+t),(x+a+t*.9,y+t)],d=[(x+a+t*.9,y+h-t),(x+w-a-t*.9,y+h-t),(x+w-a,y+h),(x+a,y+h)],g=[(x+t*.95,y+h/2-t*.5),(x+w-t*.95,y+h/2-t*.5),(x+w-t*.45,y+h/2),(x+w-t*.95,y+h/2+t*.5),(x+t*.95,y+h/2+t*.5),(x+t*.45,y+h/2)],
      f=[(x,y+a),(x+t,y+a+t*.9),(x+t,y+h/2-t*.62),(x,y+h/2-t*.12)],b=[(x+w-t,y+a+t*.9),(x+w,y+a),(x+w,y+h/2-t*.12),(x+w-t,y+h/2-t*.62)],e=[(x,y+h/2+t*.12),(x+t,y+h/2+t*.62),(x+t,y+h-a-t*.9),(x,y+h-a)],c=[(x+w-t,y+h/2+t*.62),(x+w,y+h/2+t*.12),(x+w,y+h-a),(x+w-t,y+h-a-t*.9)])
    for k in on:d.polygon(P[k],fill=col)
DIG=['abcdef','bc','abged','abgcd','fgbc','afgcd','afgedc','abc','abcdefg','abcfgd']
import numpy as np,cv2
# ten lit digits with the bloom of real diodes, for the page
cw,ch=120,200;at=np.zeros((ch,cw*11,3),np.float32)
for n in range(11):
    t=Image.new('L',(cw*4,ch*4),0);e=ImageDraw.Draw(t)
    if n<10:seg(e,26*4,26*4,(cw-52)*4,(ch-52)*4,DIG[n],255,15*4)
    else:
        for yy in(.36,.64):e.ellipse(((cw/2-9)*4,(ch*yy-9)*4,(cw/2+9)*4,(ch*yy+9)*4),fill=255)
    k=np.asarray(t.resize((cw,ch),Image.LANCZOS)).astype(np.float32)/255
    g=cv2.GaussianBlur(k,(0,0),5)*.85+cv2.GaussianBlur(k,(0,0),14)*.6
    at[:,n*cw:(n+1)*cw]=(k[...,None]*np.array([.72,1,.84])*1.0+g[...,None]*np.array([.06,1,.36])).clip(0,1)
al=at.max(2);rgb=np.where(al[...,None]>1e-4,at/np.maximum(al[...,None],1e-4),0)
Image.fromarray((np.dstack([rgb,al])*255).astype(np.uint8)).save('/home/user/miso-visuals/public/shot/led.webp',quality=88,method=6)
w=Image.new('L',(2000,430),0);e=ImageDraw.Draw(w)
open(S+'set/seg.txt','w').write('ok')
