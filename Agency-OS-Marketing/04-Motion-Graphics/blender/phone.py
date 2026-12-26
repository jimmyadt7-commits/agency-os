import sys,os,json,math,time; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
def build(mode):
    s=reset(900,1500,10)
    frame=mat('fr',(.62,.58,.74),1,.24); glass=mat('gl',(.004,.004,.006),0,.08,coat=1); back=mat('bk',(.03,.022,.055),.4,.38,coat=.6)
    btn=mat('bt',(.33,.31,.40),1,.25); lens=mat('ln',(.005,.005,.01),0,.05,coat=1); ring=mat('rg',(.4,.38,.46),1,.18)
    root=bpy.data.objects.new('root',None); s.collection.objects.link(root)
    W,H,R=7.2,15.2,1.12
    o=[slab('body',W,H,R,.74,.17,frame), slab('front',W-.16,H-.16,R-.08,.05,.02,glass,z=.365), slab('back',W-.16,H-.16,R-.08,.05,.02,back,z=-.365),
       slab('cam',3.0,3.2,.75,.16,.06,back,z=-.44)]
    for x,y,rr in((-.7,.72,.62),(-.7,-.72,.62),(.72,0,.55)):
        for r,z,m in((rr,-.56,ring),(rr*.78,-.60,lens)):
            bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=.16,location=(x,y,z),vertices=48); c=bpy.context.object; c.data.materials.append(m); c.location=(1.55*1+x*1-0.0,5.6+y,z); o.append(c)
    o[3].location=(1.55,5.6,0)
    for y,h,sx in((2.6,1.5,1),(3.4,1.0,-1),(1.7,1.0,-1)):
        b=slab('btn',.14,h,.06,.26,.03,btn); b.location=(sx*(W/2+.02),y,0); o.append(b)
    for q in o: q.parent=root
    area((-9,4,9),3,900,(.62,.45,1),sy=14); area((10,2,6),2,700,(.55,.62,1),sy=14); area((0,16,-2),12,420,(1,1,1)); area((3,-3,-12),9,900,(.5,.3,1)); area((-2,-16,0),6,160,(.3,.6,1))
    cam((0,0,40),lens=124); env()
    return s,root,(W-.42,H-.42)
def run(mode,poses,out,only=None):
    s,root,(sw,sh)=build(mode); os.makedirs(out,exist_ok=True); meta=[]
    pts=[(-sw/2,sh/2,.392),(sw/2,sh/2,.392),(sw/2,-sh/2,.392),(-sw/2,-sh/2,.392)]
    for i,(yaw,pitch,roll) in enumerate(poses):
        root.rotation_mode='XYZ'; root.rotation_euler=(math.radians(pitch),math.radians(yaw),math.radians(roll)); bpy.context.view_layer.update()
        meta.append(dict(p=[yaw,pitch,roll],c=corners(root,pts)))
        if only is not None and i not in only: continue
        f=f'{out}/{i:03d}.png'
        if os.path.exists(f): continue
        s.render.filepath=f; t=time.time(); bpy.ops.render.render(write_still=True); print(mode,i,round(time.time()-t,1),flush=True)
    json.dump(dict(w=s.render.resolution_x,h=s.render.resolution_y,sw=sw,sh=sh,frames=meta),open(f'{out}/meta.json','w'))
if __name__=='__main__':
    m=sys.argv[1]; only=[int(x) for x in sys.argv[2].split(',')] if len(sys.argv)>2 else None
    P={'yaw':[(-55+i,6,0) for i in range(111)],'rise':[(-22+22*(i/48),-76+76*(i/48),16-16*(i/48)) for i in range(49)],'spin':[(-200+i*2,4,-6+6*i/100) for i in range(101)]}[m]
    run(m,P,os.path.join(os.path.dirname(os.path.abspath(__file__)),'phone_'+m),only)
