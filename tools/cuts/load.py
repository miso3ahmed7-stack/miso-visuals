import subprocess,numpy as np,sys,os
V=os.path.join(os.path.dirname(__file__),'../../public/videos/');C=os.environ.get('CUTS_CACHE','/tmp/')
def frames(n,w=90,h=160):
    """every frame, small, as rgb"""
    p=C+f'{n}-{w}.npy'
    if os.path.exists(p):return np.load(p,mmap_mode='r')
    r=subprocess.run(['ffmpeg','-v','error','-threads','2','-i',V+n+'.mp4','-vf',f'scale={w}:{h}:flags=area','-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout
    a=np.frombuffer(r,np.uint8).reshape(-1,h,w,3);np.save(p,a);return a
if __name__=='__main__':
    for n in sys.argv[1:]:a=frames(n);print(n,a.shape)
