import json,re,numpy as np,onnxruntime as ort,soundfile as sf,os
import espeakng_loader
from phonemizer.backend.espeak.wrapper import EspeakWrapper
EspeakWrapper.set_library(espeakng_loader.get_library_path()); 
try: EspeakWrapper.set_data_path(espeakng_loader.get_data_path())
except Exception: os.environ['ESPEAK_DATA_PATH']=espeakng_loader.get_data_path()
from phonemizer import phonemize
D=os.path.dirname(os.path.abspath(__file__)); V=json.load(open(D+'/tok.json'))['model']['vocab']
so=ort.SessionOptions(); so.intra_op_num_threads=3; S=ort.InferenceSession(D+'/model.onnx',so)
VO={k:np.fromfile(f'{D}/{k}.bin',np.float32).reshape(-1,1,256) for k in('ef_dora','em_alex','em_santa')}
def say(text,voice='em_alex',speed=1.0,trim=True):
    v=VO[voice] if isinstance(voice,str) else sum(VO[k]*w for k,w in voice.items())
    ph=phonemize(text,'es-419',backend='espeak',preserve_punctuation=True,with_stress=True,strip=True)
    ids=[V[c] for c in ph if c in V][:508]; st=v[min(len(ids),len(v)-1)]
    a=S.run(None,{'input_ids':np.array([[0,*ids,0]],np.int64),'style':st.astype(np.float32),'speed':np.array([speed],np.float32)})[0].reshape(-1)
    if trim:
        e=np.convolve(np.abs(a),np.ones(240)/240,'same'); i=np.where(e>.006)[0]; a=a[max(0,i[0]-480):i[-1]+1800]
    return a
if __name__=='__main__':
    T='¿Cuántos clientes perdés por no responder a tiempo? En Agency OS creamos páginas web, asistentes y automatizaciones para tu negocio. Escribinos por WhatsApp.'
    for v in VO: sf.write(f'{D}/t_{v}.wav',say(T,v),24000)
