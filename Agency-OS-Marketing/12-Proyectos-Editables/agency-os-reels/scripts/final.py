"""une video y audio, y revisa el archivo final. uso: final.py carpeta_mudos carpeta_audio v30,v26 [--45]"""
import sys,json,os,subprocess as sp,re
mu,au,ids=sys.argv[1:4]; M=os.path.abspath('../..'); C={m['id']:m for m in json.load(open('cues.json'))}
ALT={'-45':'4x5','-169':'16x9'}
def run(*a): return sp.run(a,capture_output=True,text=True)
def lufs(f): e=run('ffmpeg','-hide_banner','-i',f,'-af','ebur128=peak=true','-f','null','-').stderr; e=e[e.rfind('Summary'):]; return float(re.search(r'I:\s+(-?[\d.]+)',e)[1]),float(re.search(r'Peak:\s+(-?[\d.]+)',e)[1])
for id in ids.split(','):
    base=re.match(r'v\d\d',id)[0]; suf=id[3:]; m=C[base]; name=f"{m['n']:02d}-{m['slug']}"+(f"_{ALT[suf]}" if suf else ''); d=f"{M}/05-Videos-Finales"+(f"/adaptaciones-{ALT[suf]}" if suf else '/con-voz'); r={}
    for v,sub in ((('voz','con-voz'),('sin','sin-voz')) if not suf else (('voz',None),)):
        o=d if sub is None else f"{M}/05-Videos-Finales/{sub}"; os.makedirs(o,exist_ok=True); f=f'{o}/{name}.mp4'
        p=run('ffmpeg','-y','-v','error','-i',f'{mu}/{id}.mp4','-i',f'{au}/{base}_{v}.wav','-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','192k','-ar','48000','-t',f"{m['dur']:.3f}",'-movflags','+faststart','-metadata',f"title={m['title']}",'-metadata','artist=Agency OS',f)
        if p.stderr: print(p.stderr[:300])
        j=json.loads(run('ffprobe','-v','error','-show_entries','stream=codec_name,profile,width,height,avg_frame_rate,pix_fmt,sample_rate:format=duration,size','-of','json',f).stdout); a,b=j['streams'][:2]; i,pk=lufs(f)
        r[v]=dict(archivo=os.path.relpath(f,M),video=a['codec_name'],perfil=a.get('profile'),tam=f"{a['width']}x{a['height']}",fps=a['avg_frame_rate'],pix=a['pix_fmt'],audio=b['codec_name'],seg=round(float(j['format']['duration']),2),mb=round(int(j['format']['size'])/1e6,1),lufs=i,pico=pk)
        print(id,v,r[v]['tam'],r[v]['fps'],r[v]['seg'],r[v]['mb'],'MB',i,'LUFS',pk,'dBFS',flush=True)
    os.makedirs(M+'/13-Control-Calidad/tecnico',exist_ok=True); json.dump(r,open(f'{M}/13-Control-Calidad/tecnico/{id}.json','w'),indent=1)
