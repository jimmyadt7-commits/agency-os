import sys,os,json,math,time; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
def build():
    s=reset(1280,960,10); al=mat('al',(.42,.40,.50),1,.32); key=mat('k',(.012,.012,.018),0,.5); gl=mat('g',(.004,.004,.006),0,.08,coat=1); pad=mat('p',(.34,.32,.42),1,.38)
    root=bpy.data.objects.new('root',None); lid=bpy.data.objects.new('lid',None)
    for o in(root,lid): s.collection.objects.link(o)
    lid.parent=root; W,D=30.4,21.2
    b=slab('base',W,D,1.1,.95,.22,al); w=slab('well',W-4.2,10.4,.35,.06,.02,mat('w',(.05,.045,.07),.8,.5),z=.47); w.location=(0,3.6,0); t=slab('pad',10.5,6.6,.4,.05,.02,pad,z=.475); t.location=(0,-6,0)
    for o in(b,w,t): o.parent=root
    kw=(W-4.8)/14
    for r in range(5):
        for c in range(14):
            if r==4 and 3<=c<=8:
                if c!=3: continue
                k=slab('k',kw*6-.2,1.7,.18,.16,.05,key,z=.55,n=3); k.location=(-(W-4.8)/2+kw*6,3.6+3.9-r*1.95,0)
            else: k=slab('k',kw-.2,1.7,.18,.16,.05,key,z=.55,n=3); k.location=(-(W-4.8)/2+kw*(c+.5),3.6+3.9-r*1.95,0)
            k.parent=root
    # lid built in its own XY plane, hinge at y=0, screen facing +z when open 90 => parent rotation
    lid.location=(0,D/2-.25,.5)
    L=slab('lid',W,20.2,1.1,.42,.12,al); L.location=(0,10.1,0); G=slab('glass',W-.3,19.9,1.0,.05,.02,gl,z=.2); G.location=(0,10.1,0)
    for o in(L,G): o.parent=lid
    area((-22,10,26),8,5200,(.62,.45,1),target=(0,0,6),sy=30); area((26,0,20),6,3600,(.55,.65,1),target=(0,0,6),sy=26); area((0,-6,46),24,2600,(1,1,1)); area((0,30,20),20,3500,(.5,.3,1),target=(0,8,8))
    env(); cam((0,-86,34),target=(0,1,7.6),lens=78); return s,root,lid,(W-1.1,18.3)
P={'yaw':[(-40+i*1.6,107) for i in range(51)],'open':[(-16+16*(i/44),4+103*(i/44)) for i in range(45)]}
m=sys.argv[1]; only=[int(x) for x in sys.argv[2].split(',')] if len(sys.argv)>2 else None
s,root,lid,(sw,sh)=build(); out=os.path.join(os.path.dirname(os.path.abspath(__file__)),'laptop_'+m); os.makedirs(out,exist_ok=True); meta=[]
y0=10.25; pts=[(-sw/2,y0+sh/2,.23),(sw/2,y0+sh/2,.23),(sw/2,y0-sh/2,.23),(-sw/2,y0-sh/2,.23)]
for i,(yaw,op) in enumerate(P[m]):
    root.rotation_euler=(0,0,math.radians(yaw)); lid.rotation_euler=(math.radians(180-op),0,0); 
    # closed(op=0): lid folded over base, facing down
    bpy.context.view_layer.update(); meta.append(dict(p=[yaw,op],c=corners(lid,pts)))
    if only is not None and i not in only: continue
    f=f'{out}/{i:03d}.png'
    if os.path.exists(f): continue
    s.render.filepath=f; t=time.time(); bpy.ops.render.render(write_still=True); print(m,i,round(time.time()-t,1),flush=True)
json.dump(dict(w=1280,h=960,sw=sw,sh=sh,frames=meta),open(f'{out}/meta.json','w'))
