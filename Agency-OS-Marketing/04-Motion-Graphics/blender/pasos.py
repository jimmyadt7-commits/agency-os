# pases reales de malla y arcilla del mismo modelo, para el video 23
import sys,os,math
here=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,here)
src=open(os.path.join(here,'laptop.py')).read().split('\nP={')[0]
exec(src)
s,root,lid,_=build(); root.rotation_euler=(0,0,math.radians(-40+37*1.6)); lid.rotation_euler=(math.radians(180-107),0,0)
o=os.path.join(here,'pasos'); os.makedirs(o,exist_ok=True)
clay=mat('clay',(.55,.53,.6),0,.75); ob=[x for x in s.objects if x.type=='MESH']
s.view_layers[0].material_override=clay; s.render.filepath=o+'/arcilla.png'; bpy.ops.render.render(write_still=True)
w=mat('w',(0,0,0),0,1,emit=(.62,.5,1),es=1.6); s.view_layers[0].material_override=w
for x in ob:
    m=x.modifiers.new('wire','WIREFRAME'); m.thickness=.07; m.use_replace=True
s.cycles.samples=12; s.render.filepath=o+'/malla.png'; bpy.ops.render.render(write_still=True)
