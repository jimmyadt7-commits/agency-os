import sys,os,json,math,time; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
"logo real de Agency OS en 3D: cara blanca metálica y cantos violeta con luz"
P=[[(415,0),(619,0),(204,772),(0,772)],[(597,171),(711,171),(1015,772),(710,772),(638,628),(689,579),(731,621),(731,405),(517,405),(586,477),(295,772),(275,772)]]
W=11.6
def build():
    s=reset(1000,1000,16); root=bpy.data.objects.new('root',None); s.collection.objects.link(root); k=W/1015
    face=mat('f',(.93,.92,1),.55,.2,coat=.6,emit=(1,.98,1),es=1.5); side=mat('s',(.13,.02,.75),.35,.38,emit=(.16,.02,1),es=.55)
    for n,p in enumerate(P):
        cu=bpy.data.curves.new(f'm{n}','CURVE'); cu.dimensions='2D'; cu.fill_mode='BOTH'; sp=cu.splines.new('POLY'); sp.points.add(len(p)-1)
        for q,(x,y) in zip(sp.points,p): q.co=((x-507.5)*k,(386-y)*k,0,1)
        sp.use_cyclic_u=True; cu.extrude=.72; cu.bevel_depth=.05; cu.bevel_resolution=3; cu.offset=-.05
        o=bpy.data.objects.new(f'm{n}',cu); s.collection.objects.link(o); bpy.context.view_layer.update()
        me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
        me.materials.clear(); me.materials.append(face); me.materials.append(side)
        for f in me.polygons: f.material_index=0 if abs(f.normal.z)>.35 else 1; f.use_smooth=False
        q=bpy.data.objects.new(f'k{n}',me); s.collection.objects.link(q); q.parent=root
    area((-10,8,12),4,1500,(.75,.62,1),sy=14); area((12,2,8),2.5,1100,(.6,.65,1),sy=16); area((0,14,6),12,700,(1,1,1)); area((0,-12,6),6,350,(.4,.4,1)); area((4,3,-14),10,900,(.45,.2,1))
    env(); cam((0,0,44),lens=104); return s,root
only=[int(x) for x in sys.argv[1].split(',')] if len(sys.argv)>1 else None
s,root=build(); out=os.path.join(os.path.dirname(os.path.abspath(__file__)),'logo_a'); os.makedirs(out,exist_ok=True)
N=91
for i in (only or [*range(0,N,8),*range(N)]):
    yaw=-90+i*2 ; f=f'{out}/{i:03d}.png'
    if os.path.exists(f): continue
    root.rotation_euler=(math.radians(-9*math.sin(math.radians(yaw))),math.radians(yaw),math.radians(4*math.sin(math.radians(yaw)))); s.render.filepath=f; t=time.time(); bpy.ops.render.render(write_still=True); print('logo',i,round(time.time()-t,1),flush=True)
