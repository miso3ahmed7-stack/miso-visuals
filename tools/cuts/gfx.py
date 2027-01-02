import numpy as np,cv2,sys
from load import frames
CUT={'safer-lifts':[145,231,303,463,556],'chest':[62,112,178,247,428,478,526,597,858,930,1009,1073],'coach':[390,413,589,746,937,1068,1213,1554,1689,1898,1959,2049],'shoulders':[65,121,194,257,384,497,547,612,659,719,800,862,930,998,1058,1111,1203,1250,1304],'muscle-guide':[172,272,415,481,646,773,905,1078],'full-body':[150,310,487,664,905,1188,1574,1616,1703],'biceps':[372,429,682,974,1204]}
def feat(x):
    r,g,b=[x[...,i].astype(np.float32)/255 for i in range(3)];return np.stack([np.ones_like(r),r,g,b,r*r,g*g,b*b,r*g,g*b,r*b],-1)
def added(n,step=1):
    """for every frame, how far each pixel of the finished edit is from the graded raw picture: what was put on top"""
    A=frames(n+'-after');B=frames(n+'-before');T=len(A);c=[0]+CUT[n]+[T];out=np.zeros((T,160,90),np.float32)
    for s,e in zip(c,c[1:]):
        idx=np.linspace(s+6,max(s+7,e-7),14).astype(int).clip(0,T-1);X=np.concatenate([feat(cv2.GaussianBlur(B[i],(0,0),1.2)).reshape(-1,10) for i in idx]);Y=np.concatenate([(cv2.GaussianBlur(A[i],(0,0),1.2).astype(np.float32)/255).reshape(-1,3) for i in idx])
        w=np.ones(len(X),np.float32)
        for _ in range(7):
            W=w[:,None];M=np.linalg.lstsq(X*W,Y*W,rcond=None)[0];r=np.abs(X@M-Y).max(1);t=max(.03,np.percentile(r,45)*1.6);w=1/(1+(r/t)**4)
        for i in range(s,e,step):
            f=feat(cv2.GaussianBlur(B[i],(0,0),1.2))@M;d=np.abs(f-cv2.GaussianBlur(A[i],(0,0),1.2).astype(np.float32)/255).max(2);out[i]=d
    return out
if __name__=='__main__':
    n=sys.argv[1];d=added(n);np.save(f'add-{n}.npy',(d*255).clip(0,255).astype(np.uint8));A=frames(n+'-after');B=frames(n+'-before');T=len(A);idx=np.linspace(4,T-5,26).astype(int)
    row=lambda f:np.hstack([f(i) for i in idx])
    m=np.vstack([row(lambda i:B[i]),row(lambda i:A[i]),row(lambda i:np.repeat((d[i]*2.2*255).clip(0,255).astype(np.uint8)[...,None],3,2))]);cv2.imwrite(f'g-{n}.png',m[...,::-1])
