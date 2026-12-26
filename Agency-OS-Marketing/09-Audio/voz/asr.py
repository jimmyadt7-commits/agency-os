from faster_whisper import WhisperModel
import soundfile as sf,sys,numpy as np
from scipy.signal import resample_poly
m=WhisperModel(__file__.rsplit('/',1)[0]+'/w',device='cpu',compute_type='int8')
def asr(f):
    a,r=sf.read(f,dtype='float32'); a=a.mean(1) if a.ndim>1 else a; a=resample_poly(a,16000,r).astype(np.float32)
    s,_=m.transcribe(a,language='es'); return ' '.join(x.text.strip() for x in s)
if __name__=='__main__':
    for f in sys.argv[1:]: print(f,round(sf.info(f).duration,1),asr(f))
