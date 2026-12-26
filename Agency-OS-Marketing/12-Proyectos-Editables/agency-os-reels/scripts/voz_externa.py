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
def tiempos():
    """inicio y fin de cada palabra del guion: del archivo .json si existe, o reconocida del audio"""
    j=mp3[:-4]+'.json'
    if os.path.exists(j): return json.load(open(j))
    import difflib; from faster_whisper import WhisperModel; from scipy.signal import resample_poly
    mo=WhisperModel(os.environ['TTS_DIR']+'/w',device='cpu',compute_type='int8',cpu_threads=2)
    n=lambda x: re.sub(r'\W','',x.lower().translate(str.maketrans('áéíóú','aeiou')))
    seg,_=mo.transcribe(resample_poly(a,2,3).astype(np.float32),language='es',word_timestamps=True); w=[(n(x.word),x.start,x.end) for g in seg for x in g.words]
    g=[n(x) for t in L for x in t.split()]; o=[None]*len(g)
    for x in difflib.SequenceMatcher(None,g,[x[0] for x in w],autojunk=False).get_matching_blocks():
        for k in range(x.size): o[x.a+k]=w[x.b+k][1:]
    k=[i for i,x in enumerate(o) if x]; print('palabras reconocidas',len(k),'de',len(g))
    s0=np.interp(range(len(g)),k,[o[i][0] for i in k]); s1=np.interp(range(len(g)),k,[o[i][1] for i in k]); W=[[round(float(x),3),round(float(y),3)] for x,y in zip(s0,s1)]; json.dump(W,open(j,'w')); return W
W=tiempos(); n=0; cut=[0]
for t in L[:-1]: n+=len(t.split()); x=(W[n-1][1]+W[n][0])/2; k=int(x*100); r=range(max(0,k-14),min(len(s),k+15)); cut.append(min(r,key=lambda j:s[j])*h)
cut.append(len(a)); P={}
for i,t in enumerate(L):
    x=a[cut[i]:cut[i+1]]; z=np.where(np.abs(x)>.012)[0]; x=x[max(0,z[0]-480):z[-1]+1400].copy(); x[:120]*=np.linspace(0,1,120); x[-600:]*=np.linspace(1,0,600); P[t]=x
def say(t,_,v):
    r=v/1.04; x=P[t]; return x if abs(r-1)<.01 else ff('-af',f'atempo={r:.4f}',inp=x.tobytes())
print(audio.make({**m,'spd':1.04},out,say))
