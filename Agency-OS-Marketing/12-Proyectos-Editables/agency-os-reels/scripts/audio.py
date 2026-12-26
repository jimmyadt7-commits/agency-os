"""Música, efectos y mezcla originales (síntesis propia, sin muestras). uso: python3 audio.py meta.json salida_dir [--solo ID,ID]"""
import json,sys,os,numpy as np,soundfile as sf,zlib
from scipy.signal import butter,sosfilt,fftconvolve,sosfiltfilt
import pyloudnorm as pyln
SR=48000
def hz(m): return 440*2**((m-69)/12)
def flt(x,f,kind='low',o=2): return sosfilt(butter(o,np.clip(np.array(f)/(SR/2),1e-4,.99),kind,output='sos'),x)
def env(n,a,d,s=0,r=0,cur=4.):
    t=np.arange(n)/SR; e=np.where(t<a,t/max(a,1e-5),s+(1-s)*np.exp(-(t-a)*cur/max(d,1e-4)));
    if r: k=min(n,int(r*SR)); e[-k:]*=np.linspace(1,0,k)
    return e
class Bus:
    def __init__(s,dur): s.n=int(dur*SR)+SR; s.b=np.zeros((s.n,2))
    def add(s,x,t,g=1,pan=0):
        i=int(t*SR); 
        if x.ndim==1: a=(pan+1)*np.pi/4; x=np.stack([x*np.cos(a),x*np.sin(a)],1)*1.2
        if i<0: x=x[-i:]; i=0
        k=min(len(x),s.n-i)
        if k>0: s.b[i:i+k]+=x[:k]*g
def rev(x,sec=2.2,wet=.25,seed=1,dark=5200):
    r=np.random.default_rng(seed); n=int(sec*SR); ir=r.standard_normal((n,2))*np.exp(-np.arange(n)/SR*6.2/sec)[:,None]; ir=flt(ir.T,[220,dark],'band').T; ir[:int(.012*SR)]=0; ir/=np.sqrt((ir**2).sum(0))
    w=np.stack([fftconvolve(x[:,c],ir[:,c])[:len(x)] for c in(0,1)],1); return x+w*wet
def saw(f,n,det=0,ph=0): 
    t=np.arange(n)/SR; p=(t*f*(1+det)+ph)%1; return 2*p-1
def pad(ms,dur,cut=1200,r=None):
    n=int(dur*SR); L=np.zeros(n);R=np.zeros(n)
    for m in ms:
        for k,d in enumerate((-.0035,-.0012,.0012,.0035)): (L if k%2 else R)[:]+=saw(hz(m),n,d,r.random()); 
    y=np.stack([flt(L,cut,o=3),flt(R,cut,o=3)],1)/len(ms)*.25; e=env(n,.35*min(1,dur/3),99,1,.5*min(1,dur/3)); return y*e[:,None]
def kick(p=1.): n=int(.42*SR); t=np.arange(n)/SR; return np.tanh(1.7*np.sin(2*np.pi*(46*t*p+ (150/38)*(1-np.exp(-t*38))))*np.exp(-t*8.5))*.95+np.random.default_rng(1).standard_normal(n)*np.exp(-t*420)*.18
def sub(m,dur,dr=1.5): n=int(dur*SR); t=np.arange(n)/SR; return np.tanh(np.sin(2*np.pi*hz(m)*t)*dr+.25*np.sin(4*np.pi*hz(m)*t))*env(n,.008,dur*2,.6,.05)*.55
def b808(m,dur): n=int(dur*SR); t=np.arange(n)/SR; f=hz(m)*(1+1.2*np.exp(-t*34)); return np.tanh(2.1*np.sin(2*np.pi*np.cumsum(f)/SR))*env(n,.003,dur*1.6,.0,.04,2.6)*.62
def noise(d,s): return np.random.default_rng(s).standard_normal(int(d*SR))
def hat(s,o=False): d=.24 if o else .05; x=flt(noise(d,s),8200,'high',4); return x*np.exp(-np.arange(len(x))/SR*(15 if o else 85))*.3
def clap(s): n=int(.26*SR); x=flt(noise(.26,s),[900,5200],'band'); t=np.arange(n)/SR; e=sum(np.where(t>=d,np.exp(-(t-d)*(140 if d<.02 else 17)),0) for d in(0,.009,.019,.028)); return x*e*.30
def rim(s): n=int(.07*SR); t=np.arange(n)/SR; return (np.sin(2*np.pi*1720*t)+.6*np.sin(2*np.pi*2510*t))*np.exp(-t*95)*.24
def tom(m): n=int(.6*SR); t=np.arange(n)/SR; return np.tanh(1.6*np.sin(2*np.pi*(hz(m)*t+1.1*(1-np.exp(-t*24)))))*np.exp(-t*6.5)*.6+flt(noise(.6,3),900)*np.exp(-t*34)*.35
def pluck(m,d=.5,br=1.,k=0):
    n=int(d*SR); t=np.arange(n)/SR; f=hz(m)
    if k==0: x=np.sin(2*np.pi*f*t+br*2.4*np.exp(-t*13)*np.sin(2*np.pi*f*2*t)); e=np.exp(-t*7/d*.55)
    elif k==1: x=np.sin(2*np.pi*f*t)+.42*np.sin(2*np.pi*f*3.93*t)*np.exp(-t*24)+.16*np.sin(2*np.pi*f*9.2*t)*np.exp(-t*50); e=np.exp(-t*7.5)       # marimba
    elif k==2: x=flt(saw(f,n)+saw(f,n,.004,.3),[f*.8,min(9000,700+br*2600)],'band')*.8; e=np.exp(-t*8)
    else: x=np.sin(2*np.pi*f*t)+.5*np.sin(2*np.pi*f*2.76*t)*np.exp(-t*5)+.25*np.sin(2*np.pi*f*5.4*t)*np.exp(-t*9); e=np.exp(-t*3.2)              # campana
    return x*e*np.minimum(1,t/.002)*.26
def riser(d,s=5,up=1):
    n=int(d*SR); t=np.arange(n)/n; x=noise(d,s); out=np.zeros(n); B=24
    for i in range(B): a,b=i*n//B,(i+1)*n//B; lo=max(0,a-2000); f=300*(28**((i+.5)/B)); out[a:b]=flt(x[lo:b],[f*.6,min(f*1.7,20000)],'band')[a-lo:b-lo]
    tone=np.sin(2*np.pi*np.cumsum(110*2**(t*2.4))/SR)*.22; return (out*.5+tone)*t**2.2*.55
def impact(s=1,deep=34): n=int(2.6*SR); t=np.arange(n)/SR; b=np.tanh(2.3*np.sin(2*np.pi*(deep*t+1.9*(1-np.exp(-t*20)))))*np.exp(-t*2.3); c=flt(noise(2.6,s),[180,3800],'band')*np.exp(-t*7)*.55; return (b*.85+c)*.9
# ---- efectos de interfaz y transición ----
def sfx(name,seed=0):
    r=np.random.default_rng(seed+7)
    def T(d): return np.arange(int(d*SR))/SR
    if name=='whoosh' or name=='whooshL':
        d=.55 if name=='whoosh' else .95; n=int(d*SR); x=noise(d,seed); o=np.zeros(n); B=22; 
        for i in range(B): a,b=i*n//B,(i+1)*n//B; lo=max(0,a-1500); u=(i+.5)/B; f=350+3400*np.sin(np.pi*u)**1.5; o[a:b]=flt(x[lo:b],[f*.55,f*1.8],'band')[a-lo:b-lo]
        u=np.linspace(0,1,n); e=np.sin(np.pi*u**.8)**2; p=u*1.4-.7; return np.stack([o*e*(1-p)*.5,o*e*(1+p)*.5],1)*.75
    if name=='impact': return impact(seed)*.8
    if name=='boom': return impact(seed,29)*1.05
    if name=='hit': t=T(.5); return (np.tanh(2*np.sin(2*np.pi*(62*t+1.2*(1-np.exp(-t*30)))))*np.exp(-t*11)+flt(noise(.5,seed),[900,7000],'band')*np.exp(-t*42)*.6)*.6
    if name=='tick': t=T(.05); return (np.sin(2*np.pi*2300*t)*np.exp(-t*150)+noise(.05,seed)*np.exp(-t*600)*.4)*.24
    if name=='click': t=T(.09); return (flt(noise(.09,seed),[1500,7500],'band')*(np.exp(-t*330)+.7*np.where(t>.045,np.exp(-(t-.045)*380),0))+.4*np.sin(2*np.pi*210*t)*np.exp(-t*110))*.62
    if name=='tap': t=T(.12); return (np.sin(2*np.pi*(420*t+1.6*(1-np.exp(-t*55))))*np.exp(-t*46)+flt(noise(.12,seed),3200)*np.exp(-t*200)*.3)*.5
    if name=='pop': t=T(.16); return np.sin(2*np.pi*(380*t+3.2*(1-np.exp(-t*26))*-1+520*t*t*4))*np.exp(-t*24)*.42
    if name=='msg': t=T(.42); return (np.sin(2*np.pi*784*t)*np.exp(-t*17)+np.where(t>.085,np.sin(2*np.pi*1175*(t-.085))*np.exp(-(t-.085)*13),0))*.26
    if name=='send': t=T(.3); return np.sin(2*np.pi*(500*t+900*t*t))*np.exp(-t*12)*np.minimum(1,t/.01)*.3
    if name=='ok': t=T(1.1); return sum(np.where(t>=k*.075,np.sin(2*np.pi*f*(t-k*.075))*np.exp(-(t-k*.075)*4.6),0) for k,f in enumerate((659.3,880,1318.5)))*.17
    if name=='type':
        o=np.zeros(int(1.*SR)); k=0
        while k<.92: q=sfx('key',int(r.integers(99))); i=int(k*SR); m=min(len(q),len(o)-i); o[i:i+m]+=q[:m]*r.uniform(.6,1); k+=r.uniform(.05,.095)
        return o
    if name=='key': t=T(.055); return flt(noise(.055,seed),[1100+seed*9,6800],'band')*np.exp(-t*210)*.42
    if name=='riser': return riser(1.6,seed)*.75
    if name=='riserL': return riser(3.2,seed)*.8
    if name=='glitch': 
        o=np.zeros(int(.34*SR)); 
        for _ in range(9): i=int(r.integers(0,len(o)-2600)); l=int(r.integers(500,2500)); o[i:i+l]+=np.sign(np.sin(2*np.pi*r.uniform(90,2600)*np.arange(l)/SR))*r.uniform(.05,.17)
        return o
    if name=='shutter': t=T(.2); return flt(noise(.2,seed),[700,9000],'band')*(np.exp(-t*170)+.9*np.where(t>.07,np.exp(-(t-.07)*130),0))*.7
    if name=='shine': t=T(1.3); return sum(np.sin(2*np.pi*f*t+k)*np.exp(-t*(3+k))*np.minimum(1,t/.05) for k,f in enumerate((2093,2637,3136,4186)))*.045
    if name=='data': 
        o=np.zeros(int(.5*SR))
        for k in range(8): i=int(k*.055*SR); t=np.arange(int(.05*SR))/SR; o[i:i+len(t)]+=np.sin(2*np.pi*r.choice([880,1175,1318,1760,1975])*t)*np.exp(-t*80)*.13
        return o
    if name=='sweep': t=T(.8); return flt(np.sin(2*np.pi*(90*t+420*t**3))*.4,4000)*np.sin(np.pi*t/.8)**2*.55
    if name=='paper': t=T(.35); return flt(noise(.35,seed),[1200,8200],'band')*np.abs(flt(noise(.35,seed+1),28))*13*np.sin(np.pi*t/.35)
    if name=='rev': return impact(seed)[:int(1.3*SR)][::-1]*np.linspace(0,1,int(1.3*SR))**1.5*.6
    if name=='wub': t=T(.7); return np.tanh(3*np.sin(2*np.pi*(55*t))*np.sin(np.pi*t/.7))*.4
    raise KeyError(name)
PROG={'min':[[0,3,7,10],[-4,0,3,7],[3,7,10,14],[-2,2,5,9]],'min2':[[0,3,7,14],[5,8,12,15],[-4,0,3,10],[-2,2,5,10]],'maj':[[0,4,7,11],[9-12,0,4,7],[5-12,-3,0,4],[7-12,-1,2,5]],'maj2':[[0,4,7,14],[-5,-1,2,7],[-3,0,4,7],[-7,-3,0,4]],'dor':[[0,3,7,10],[5-12,-3,0,3],[3-12,-5,-2,2],[-2,2,5,9]]}
PEN={'min':[0,3,5,7,10],'min2':[0,3,5,7,10],'maj':[0,2,4,7,9],'maj2':[0,2,4,7,9],'dor':[0,3,5,7,10]}
def music(m):
    bpm=m['bpm']; q=60/bpm; dur=m['dur']; r=np.random.default_rng(zlib.crc32(m['id'].encode())); st=m['style']; root=m.get('root',45); mode=m.get('mode','min'); drop=m['drop']; end=m['end']; brk=m.get('brk')
    mu,dr,lo=Bus(dur),Bus(dur),Bus(dur); P=PROG[mode]; bar=4*q; kicks=[]; nb=int(np.ceil(dur/q)); pl=m.get('pl',{'perc':1,'lofi':0,'synth':2,'house':2,'cine':3,'trap':0,'amb':3}[st])
    seq=[r.integers(0,5) for _ in range(16)]; rh=(r.random(16)<{'perc':.62,'lofi':.4,'synth':.95,'house':.6,'cine':.34,'trap':.38,'amb':.3}[st]); rh[0]=1
    b=0
    while b*bar<dur:
        t=b*bar; ch=P[b%4]; on=t+.01>=drop; inb=brk and brk[0]-.01<=t<brk[1]-.01; tail=t+.01>=end
        L=min(bar,dur-t+.4); cut=2300 if on and not inb else 700+500*min(1,t/max(drop,.1)); mu.add(pad([root+12+c for c in ch],L+.35,cut,r),t,.55 if st!='amb' else .8)
        if on and not inb and not tail or st in('amb',): 
            pass
        rt=root+ch[0]-12*(ch[0]>2)
        if (on and not inb): 
            if st in('trap','lofi'): 
                for s,l in((0,1.4),(1.5,.7),(2.5,1.2)): lo.add(b808(rt-12,l*q),t+s*q,.95)
            elif st in('house','synth'):
                for s in range(8): 
                    if s%2 or st=='synth': lo.add(sub(rt-12,q*.42),t+s*q/2,.75)
            elif st=='amb': lo.add(sub(rt-12,bar*.95,1.1),t,.6)
            else:
                for s,l in((0,1.5),(1.75,.5),(2.5,1.3)): lo.add(sub(rt-12,l*q,1.9),t+s*q,.85)
        elif not on: lo.add(sub(rt-12,min(bar,L)*.96,1.05),t,.38)
        # plucks
        for s in range(16):
            tt=t+s*q/4
            if tt>=dur-.1: break
            if rh[s] and (on or s%4==0 or st in('perc','amb')): 
                n=root+24+PEN[mode][seq[(s+b*3)%16]]+(12 if (s+b)%7==3 else 0); near=min(ch,key=lambda c:abs((c-(n-root)+6)%12-6)); n=n if s%4 else root+24+near%12
                g=(.62 if on else .4)*(1 if s%4==0 else .62)*(1.0 if not inb else .7); x=pluck(n,.55,.5+.5*on,pl); p=np.sin(s*1.7+b)*.55; mu.add(x,tt,g,p); mu.add(x,tt+q*.75,g*.3,-p); mu.add(x,tt+q*1.5,g*.13,p*.6)
        b+=1
    # drums
    for i in range(nb*4):
        t=i*q/4
        if t>=dur-.05: break
        s=i%16; on=t+.01>=drop; inb=brk and brk[0]-.01<=t<brk[1]-.01; sw=(q*.045 if i%2 and st in('lofi','perc') else 0); t+=sw
        if t>=end+.02: 
            continue
        if not on:
            if st in('cine','amb') and s in(0,3): dr.add(tom(root-12) ,t,.5 if s==0 else .3)
            if st in('house','synth','trap','lofi') and s%4==2 and t>drop*.4: dr.add(hat(i),t,.4,.2)
            if st=='perc' and s in(0,6,10): dr.add(rim(i),t,.7,-.3)
            continue
        if inb:
            if s%4==0: dr.add(rim(i),t,.4,.3)
            continue
        if st in('house','synth'):
            if s%4==0: dr.add(kick(),t,.95); kicks.append(t)
            if s in(4,12): dr.add(clap(i),t,.85)
            if s%4==2: dr.add(hat(i,True),t,.55,.15)
            if s%2: dr.add(hat(i),t,.3,-.3)
        elif st=='perc':
            if s in(0,7,10): dr.add(kick(1.1),t,.9); kicks.append(t)
            if s in(4,12): dr.add(clap(i),t,.8)
            if s in(3,6,11,14): dr.add(tom(root+(7 if s%2 else 0)),t,.42,.4 if s%2 else -.4)
            dr.add(hat(i),t,.42 if s%2==0 else .24,.25); 
            if s in(2,5,9): dr.add(rim(i),t,.55,-.5)
        elif st=='lofi':
            if s in(0,7,8): dr.add(kick(.95),t,.85); kicks.append(t)
            if s in(4,12): dr.add(clap(i),t,.6); dr.add(rim(i),t,.5)
            if s%2==0: dr.add(hat(i),t,.42,.2)
        elif st=='trap':
            if s in(0,6,10): dr.add(kick(),t,.95); kicks.append(t)
            if s==8: dr.add(clap(i),t,1.)
            dr.add(hat(i),t,.42 if s%2==0 else .2,.2)
            if s in(14,15): dr.add(hat(i+9),t+q/8,.3,-.2)
        elif st=='cine':
            if s in(0,10): dr.add(kick(.9),t,.95); kicks.append(t); dr.add(tom(root-12),t,.6)
            if s==8: dr.add(clap(i),t,.75); dr.add(tom(root-5),t,.5,.3)
            if s in(3,6,13,14): dr.add(tom(root+(2 if s>9 else -2)),t,.3,(-1)**s*.5)
            if s%2==0: dr.add(hat(i),t,.3,-.2)
        elif st=='amb':
            if s==0: dr.add(kick(.8),t,.55); kicks.append(t)
            if s==3: dr.add(kick(.8),t,.32)
            if s%4==2: dr.add(hat(i),t,.2,.4)
    # estructura
    rs=min(3.2,drop*.8) if drop>1 else 0
    if rs: x=riser(rs,3); mu.add(x,drop-rs,.5)
    mu.add(impact(2),drop,.62); mu.add(impact(4,29),end,.75)
    for c in(0,2): mu.add(pluck(root+24+P[0][c%4],2.2,1,3),end+c*q/2,.8,(-1)**c*.3)
    duck=np.ones(mu.n); kn=int(.24*SR); dip=1-.5*np.exp(-np.arange(kn)/SR*13)
    for k in kicks: i=int(k*SR); e=min(mu.n,i+kn); duck[i:e]=np.minimum(duck[i:e],dip[:e-i])
    x=rev(mu.b,2.4,.55,11)*duck[:,None]+rev(dr.b,.8,.14,12,7000)*.95+np.stack([flt(lo.b[:,c],190) for c in(0,1)],1)*(duck[:,None]*.6+.4)*1.05
    f=int(.05*SR); x[:f]*=np.linspace(0,1,f)[:,None]; k=int(dur*SR); fo=int(.7*SR); x[k-fo:k]*=(np.linspace(1,0,fo)**1.3)[:,None]; return x[:k]
def norm(x,l): return x*10**((l-pyln.Meter(SR).integrated_loudness(x))/20)
def limit(x,ceil=.82):
    from scipy.ndimage import maximum_filter1d,uniform_filter1d
    p=np.abs(x).max(1); g=np.minimum(1,ceil/np.maximum(maximum_filter1d(p,int(.006*SR)),1e-6)); g=uniform_filter1d(g,int(.004*SR)); return np.clip(x*g[:,None],-ceil,ceil)
def master(x): 
    for _ in range(3): x=limit(norm(x,-14.0))
    return x
def make(m,out,ttsf):
    dur=m['dur']; mu=norm(music(m),-17.5); fx=Bus(dur)
    for i,c in enumerate(m['sfx']): fx.add(sfx(c[1],i*13%97),c[0]-(.24 if c[1]=='whoosh' else .42 if c[1]=='whooshL' else 1.6 if c[1]=='riser' else 3.2 if c[1]=='riserL' else 1.3 if c[1]=='rev' else 0),(c[2] if len(c)>2 else 1)*.62,c[3] if len(c)>3 else 0)
    f=rev(fx.b,1.1,.16,21)[:len(mu)]; os.makedirs(out,exist_ok=True)
    sf.write(f"{out}/{m['id']}_sin.wav",master(mu+f),SR,subtype='PCM_16'); rep=[]
    if m.get('vo') and ttsf:
        from scipy.signal import resample_poly
        v=np.zeros(len(mu)+SR*4); act=np.zeros(len(v))
        for i,(t,tx,te) in enumerate([v[:3] for v in m['vo']]):
            sp=m.get('spd',1.04); a=ttsf(tx,m.get('voz','em_alex'),sp)
            if len(a)/24000>te-t: sp=min(1.32,sp*len(a)/24000/(te-t)*1.02); a=ttsf(tx,m.get('voz','em_alex'),sp)
            a=resample_poly(a,2,1); a=flt(a,75,'high'); a=a+.22*flt(a,[2600,9000],'band'); a=a/np.sqrt((a**2).mean())*.12; e=np.abs(a); a=a*(1/(1+np.maximum(0,uniform(e)-.10)*3.5)); i0=int(t*SR); v[i0:i0+len(a)]+=a; act[i0:i0+len(a)]=1; d=len(a)/SR; rep.append((round(t,2),round(d,2),round(te-t,2),round(sp,2),'!!' if t+d>te+.05 or sp>1.25 else ''))
        v=v[:len(mu)]; act=act[:len(mu)]; g=1-.62*np.clip(sosfiltfilt(butter(1,3.2/(SR/2),output='sos'),act),0,1)
        vs=np.stack([v,v],1); vs=norm(vs,-15.2)
        x=mu*g[:,None]*.95+f*(1-.45*(1-g[:,None])/.62)+rev(vs,.5,.05,31,6000); sf.write(f"{out}/{m['id']}_voz.wav",master(x),SR,subtype='PCM_16'); sf.write(f"{out}/{m['id']}_locucion.wav",vs/max(1,np.abs(vs).max()/.9),SR,subtype='PCM_16')
    return m['id'],rep
def uniform(e): 
    from scipy.ndimage import uniform_filter1d
    return uniform_filter1d(e,int(.02*SR))
if __name__=='__main__':
    M=json.load(open(sys.argv[1])); out=sys.argv[2]; solo=sys.argv[4].split(',') if '--solo' in sys.argv else None
    sys.path.insert(0,os.environ.get('TTS_DIR','.'))
    try: from tts import say
    except Exception as e: print('sin locución:',e); say=None
    for m in M:
        if solo and m['id'] not in solo: continue
        i,r=make(m,out,say); print(i,r,flush=True)
        if r: J=json.load(open('src/lib/vo.json')); J[i]=[x[1] for x in r]; json.dump(J,open('src/lib/vo.json','w'))
