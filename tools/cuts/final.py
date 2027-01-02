# The timeline of each finished film for the player: cuts, titles, graphics, sound and a sheet of its frames. Frames are counted at 30 a second.
import json,subprocess,numpy as np,cv2,os,sys
from PIL import Image
V=os.path.join(os.path.dirname(__file__),'../../public/videos/');O=os.path.join(os.path.dirname(__file__),'../../public/cuts/');os.makedirs(O,exist_ok=True)
def j(n):return json.load(open(f'clips-{n}.json'))
D={n:j(n) for n in('chest','shoulders','safer-lifts','muscle-guide','full-body','biceps')}
def put(n,k,old,new):
    v=D[n][k];i=[q for q,x in enumerate(v) if x[0]==old];assert i,(n,k,old);v[i[0]][:2]=new
put('chest','graphics',481,[489,526]);put('chest','graphics',529,[540,597]);put('chest','titles',614,[607,788])
put('full-body','motion',0,[36,117]);D['full-body']['motion'].append([585,660,'Motion arcs']);D['full-body']['motion'].sort()
for x in D['full-body']['titles']:
    if x[2]=='Triceps extension':x[2]='Overhead C-T extension'
b=D['biceps'];b['titles']=[[22,178,'Captions'],[188,274,'Captions'],[306,368,'Captions']]+b['titles'];b['graphics']=[[38,178,'Floating screens'],[284,386,'Photos']]+b['graphics'];b['fx']=sorted(set(b['fx']+[183]))
D['coach']=dict(frames=2100,cuts=[413,589,746,937,1068,1213,1554,1689,1898,1959,2049],fx=[175,1218,1898],
 titles=[[7,50,'محد قال لك هالكلام'],[60,128,'سنوات قاعد تتمرن'],[130,174,'لازم تعرف هالنقطة'],[180,281,'بناء العضلات يصير أصعب'],[417,492,'تبني عضلات أسرع'],[943,1066,'الزيادة العضلية تقل'],[1214,1276,'يا صديقي البطل'],[1383,1443,'أدق في أبسط التفاصيل'],[1453,1552,'تغذية • نوم • استشفاء'],[1699,1766,'نصيحتي لك'],[1903,1955,'لا تتحبط ولا تستسلم'],[1964,2046,'ركّز على التفاصيل']],
 graphics=[[98,157,'Inset video'],[226,281,'Inset video'],[290,404,'Level chart'],[446,493,'Inset video'],[508,601,'3D growth chart'],[601,751,'Checklist'],[751,928,'Growth curve'],[943,992,'Inset video'],[1075,1207,'Bar chart'],[1285,1383,'Level chart'],[1455,1481,'Inset video'],[1488,1516,'Inset video'],[1563,1698,'Kinetic type'],[1773,1889,'Speed gauge'],[2053,2100,'3D road']],
 motion=[[24,49,'Animated icon'],[101,126,'Animated icon'],[136,172,'Animated icon'],[212,256,'Animated icon'],[444,493,'Animated icon'],[1019,1062,'Animated icon'],[1257,1273,'Animated icon'],[1394,1440,'Animated icon'],[1460,1552,'Animated icons'],[1711,1762,'Animated icon'],[1915,1951,'Animated icon'],[1963,2042,'Animated icon']])
W,H=98,108;COL=20
for n,d in D.items():
    T=d['frames'];a=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',V+n+'-after.mp4','-ac','1','-ar','24000','-f','f32le','-'],capture_output=True).stdout,np.float32);q=800
    r=np.array([np.sqrt((a[i*q:(i+1)*q]**2).mean()) if (i+1)*q<=len(a) else 0 for i in range(T)]);db=20*np.log10(r+1e-6);top=np.percentile(db,99);p=((db-(top-34))/34).clip(0,1);peaks=''.join('0123456789abcdefghijklmnopqrstuvwxyz'[int(round(x*35))] for x in p)
    C=[0]+d['cuts']+[T];S=[]
    for s,e in zip(C,C[1:]):
        k=list(range(s+(9 if s else 4),e-5,18)) or [(s+e)//2];S+=k
    cap=cv2.VideoCapture(V+n+'-after.mp4');want=set(S);got={};i=0
    while True:
        ok=cap.grab()
        if not ok:break
        if i in want:
            f=cap.retrieve()[1];h,w=f.shape[:2];y=int(h*.07);f=f[y:y+int(w*H/W)];got[i]=cv2.resize(f,(W,H),interpolation=cv2.INTER_AREA)
        i+=1
    R=-(-len(S)//COL);m=np.zeros((R*H,COL*W,3),np.uint8)
    for k,i in enumerate(S):m[k//COL*H:(k//COL+1)*H,k%COL*W:(k%COL+1)*W]=got[i]
    Image.fromarray(m[...,::-1]).save(O+n+'.webp',quality=56,method=6)
    json.dump(dict(frames=T,cuts=d['cuts'],flash=d['fx'],titles=d['titles'],graphics=d['graphics'],motion=d['motion'],stills=S,sound=peaks),open(O+n+'.json','w'),ensure_ascii=False,separators=(',',':'))
    print(n.ljust(13),len(C)-1,'shots',len(d['titles']),'titles',len(d['graphics']),'graphics',len(d['motion']),'motion',len(S),'stills',os.path.getsize(O+n+'.webp')//1024,'KB',os.path.getsize(O+n+'.json')//1024,'KB')
