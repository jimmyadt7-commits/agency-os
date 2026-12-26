"PNG de Blender -> WebP + esquinas de pantalla por pose"
import sys,os,glob,json
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
src,dst,out=sys.argv[1:4]
def c(a):
    f,g=a
    if not os.path.exists(g): Image.open(f).save(g,quality=88,method=4,alpha_quality=95)
if __name__=='__main__':
    N=dict(phone_yaw=111,phone_rise=49,laptop_yaw=51,laptop_open=45,logo_a=91); fl=f'{src}/rellenos.txt'
    if os.path.exists(fl): [os.path.exists(x) and os.remove(x) for x in open(fl).read().split()]
    J=json.load(open(out)) if os.path.exists(out) else {}; W=[]
    for k in('phone_yaw','phone_rise','laptop_yaw','laptop_open','logo_a'):
        os.makedirs(f'{dst}/{k}',exist_ok=True); W+=[(f,f"{dst}/{k}/{os.path.basename(f)[:-3]}webp") for f in glob.glob(f'{src}/{k}/*.png')]
        m=f'{src}/{k}/meta.json'
        if os.path.exists(m): d=json.load(open(m)); J[k]=dict(w=d['w'],h=d['h'],frames=[x['c'] for x in d['frames']])
    with ProcessPoolExecutor(3) as e: list(e.map(c,W))
    json.dump(J,open(out,'w')); print({k:len(v['frames']) for k,v in J.items()},len(W))
    import shutil; F=[]
    for k,n in N.items():
        h=sorted(int(os.path.basename(f)[:3]) for f in glob.glob(f'{dst}/{k}/*.webp'))
        for i in range(n):
            if not h: g=f'{dst}/{k}/{i:03d}.webp'; shutil.copy(f'{dst}/phone_yaw/055.webp',g); F.append(g); continue
            if h and i not in h: g=f'{dst}/{k}/{i:03d}.webp'; shutil.copy(f'{dst}/{k}/{min(h,key=lambda q:abs(q-i)):03d}.webp',g); F.append(g)
    open(fl,'w').write(' '.join(F)); print('rellenos temporales:',len(F))
