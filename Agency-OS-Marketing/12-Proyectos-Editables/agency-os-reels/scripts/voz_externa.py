"""mezcla un video con una locución externa grabada de corrido. uso: voz_externa.py v29 toma.mp3 carpeta_salida
corta la toma por líneas en los silencios, la acomoda en los tiempos del video y mezcla con música y efectos"""
import sys,json,subprocess as sp,numpy as np,os,re
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import audio
id,mp3,out=sys.argv[1:4]; m={x['id']:x for x in json.load(open('cues.json'))}[id]; R=24000
def ff(*f,i=mp3,inp=None): return np.frombuffer(sp.run(['ffmpeg','-v','error',*(['-f','f32le','-ar',str(R),'-ac','1','-i','-'] if inp is not None else ['-i',i]),*f,'-f','f32le','-ar',str(R),'-ac','1','-'],input=inp,capture_output=True,check=True).stdout,np.float32)
a=ff(); L=[v[1] for v in m['vo']]
# el corte ideal sale del largo de cada texto; se ajusta al silencio más hondo cercano
h=240; e=np.array([np.sqrt((a[i:i+h]**2).mean()) for i in range(0,len(a)-h,h)]); s=np.convolve(e,np.ones(9)/9,'same')
W=json.load(open(mp3[:-4]+'.json')) if os.path.exists(mp3[:-4]+'.json') else None
if W:
    n=0; cut=[0]
    for t in L[:-1]: n+=len(t.split()); x=(W[n-1][1]+W[n][0])/2; k=int(x*100); r=range(max(0,k-12),min(len(s),k+13)); cut.append(min(r,key=lambda j:s[j])*h)
else: raise SystemExit('falta el archivo con los tiempos de cada palabra')
cut.append(len(a)); P={}
for i,t in enumerate(L):
    x=a[cut[i]:cut[i+1]]; z=np.where(np.abs(x)>.012)[0]; x=x[max(0,z[0]-480):z[-1]+1400].copy(); x[:120]*=np.linspace(0,1,120); x[-600:]*=np.linspace(1,0,600); P[t]=x
def say(t,_,v):
    r=v/1.04; x=P[t]; return x if abs(r-1)<.01 else ff('-af',f'atempo={r:.4f}',inp=x.tobytes())
print(audio.make({**m,'spd':1.04},out,say))
