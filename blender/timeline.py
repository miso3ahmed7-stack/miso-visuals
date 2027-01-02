# the timeline on the desk's own display
from PIL import Image,ImageDraw
import math,random,glob
W,H=3200,620;im=Image.new('RGB',(W,H),(9,12,11));d=ImageDraw.Draw(im);random.seed(11)
F=[Image.open(f'/home/user/miso-visuals/public/frames/{i:02d}.webp').convert('RGB') for i in range(1,15)]
d.rectangle((0,0,W,44),fill=(16,20,18))
for i in range(0,W,20):d.line((i,44-(26 if i%200==0 else 14 if i%100==0 else 7),i,44),fill=(120,140,130) if i%100==0 else (60,72,66),width=2)
def clip(x0,x1,y0,y1,c,edge):
    d.rounded_rectangle((x0+3,y0,x1-3,y1),8,fill=c);d.rectangle((x0+3,y0,x1-3,y0+6),fill=edge)
def row(y0,y1,f,gap=.0):
    x=-60
    while x<W:
        w=random.choice((180,260,340,460));
        if random.random()>=gap:f(x,min(W+40,x+w),y0,y1)
        x+=w
def thumbs(x0,x1,y0,y1):
    clip(x0,x1,y0,y1,(18,34,27),(31,255,122));im_=random.choice(F);h=y1-y0-16;w=round(h*.9);x=x0+8
    while x<x1-10:
        c=im_.crop((0,int(im_.height*.12),im_.width,int(im_.height*.12)+round(im_.width*h/w)));c=c.resize((w,h));cw=min(w,x1-10-x);im.paste(c.crop((0,0,cw,h)),(x,y0+12));x+=w+3
row(58,124,lambda a,b,c,e:clip(a,b,c,e,(54,26,112),(150,92,255)),.45)
row(132,190,lambda a,b,c,e:clip(a,b,c,e,(12,74,42),(31,255,122)),.5)
row(200,372,thumbs)
def wave(x0,x1,y0,y1,c,k):
    clip(x0,x1,y0,y1,(10,26,18),c);m=(y0+y1)//2+3;s=random.random()*9
    for x in range(x0+10,x1-10,7):
        a=(.12+.88*abs(math.sin(x*.021+s)*math.sin(x*.0043+k)))*(.45+.55*random.random())*(y1-y0-22)/2;d.line((x,m-a,x,m+a),fill=c,width=4)
row(384,490,lambda a,b,c,e:wave(a,b,c,e,(31,230,112),1));row(500,604,lambda a,b,c,e:wave(a,b,c,e,(40,170,150),2.2))
im.save('/tmp/claude-0/s/801942449076/scratchpad/bl/set/timeline.png')
