import bpy, math, sys, os, json, mathutils
from bpy_extras.object_utils import world_to_camera_view
def reset(w,h,samples=32,transparent=True):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.samples=samples
    s.cycles.use_adaptive_sampling=True; s.cycles.adaptive_threshold=0.05
    s.cycles.use_denoising=True; s.cycles.denoiser='OPENIMAGEDENOISE'
    s.cycles.max_bounces=6; s.cycles.caustics_reflective=False; s.cycles.caustics_refractive=False
    s.render.resolution_x=w; s.render.resolution_y=h; s.render.film_transparent=transparent
    s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'
    s.render.use_persistent_data=True; s.render.threads_mode='AUTO'
    s.view_settings.view_transform='AgX'
    try: s.view_settings.look='AgX - Medium High Contrast'
    except Exception as e: print(e)
    w_=bpy.data.worlds.new('w'); s.world=w_; w_.use_nodes=True
    w_.node_tree.nodes['Background'].inputs[0].default_value=(0.010,0.010,0.016,1)
    return s
def mat(name,color,metal=0,rough=.4,emit=None,es=0,coat=0,trans=0,ior=1.45):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*color,1); b.inputs['Metallic'].default_value=metal; b.inputs['Roughness'].default_value=rough
    b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.05
    b.inputs['Transmission Weight'].default_value=trans; b.inputs['IOR'].default_value=ior
    if emit: b.inputs['Emission Color'].default_value=(*emit,1); b.inputs['Emission Strength'].default_value=es
    return m
def area(loc,size,power,color,target=(0,0,0),sy=None):
    d=bpy.data.lights.new('a','AREA'); d.energy=power; d.color=color; d.size=size
    if sy: d.shape='RECTANGLE'; d.size_y=sy
    o=bpy.data.objects.new('a',d); bpy.context.scene.collection.objects.link(o); o.location=loc
    o.rotation_euler=(mathutils.Vector(target)-mathutils.Vector(loc)).to_track_quat('-Z','Y').to_euler(); return o
def cam(loc,target=(0,0,0),lens=70):
    c=bpy.data.cameras.new('c'); c.lens=lens; c.sensor_fit='HORIZONTAL'; o=bpy.data.objects.new('c',c); s=bpy.context.scene; s.collection.objects.link(o); o.location=loc
    o.rotation_euler=(mathutils.Vector(target)-mathutils.Vector(loc)).to_track_quat('-Z','Y').to_euler(); s.camera=o; return o
def rrect(w,h,r,n=14):
    pts=[]
    for cx,cy,a0 in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)):
        for i in range(n+1):
            a=math.radians(a0+90*i/n); pts.append((cx+r*math.cos(a),cy+r*math.sin(a)))
    return pts
def slab(name,w,h,r,d,bevel,material,z=0,n=14):
    "extruded rounded rect, XY plane, thickness d centred at z"
    p=rrect(w,h,r,n); me=bpy.data.meshes.new(name); N=len(p)
    v=[(x,y,z-d/2) for x,y in p]+[(x,y,z+d/2) for x,y in p]
    f=[tuple(range(N))[::-1],tuple(range(N,2*N))]+[(i,(i+1)%N,N+(i+1)%N,N+i) for i in range(N)]
    me.from_pydata(v,[],f); me.update(); o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o)
    if bevel:
        b=o.modifiers.new('b','BEVEL'); b.width=bevel; b.segments=5; b.limit_method='ANGLE'; b.angle_limit=math.radians(50)
    for q in me.polygons: q.use_smooth=True
    wn=o.modifiers.new('w','WEIGHTED_NORMAL'); 
    me.materials.append(material); return o
def corners(o_empty,pts):
    s=bpy.context.scene; out=[]
    for p in pts:
        c=world_to_camera_view(s,s.camera,o_empty.matrix_world@mathutils.Vector(p)); out.append([round(c.x*s.render.resolution_x,3),round((1-c.y)*s.render.resolution_y,3)])
    return out

def env():
    "soft studio gradient so metal has something to reflect; dark in front so the glass stays black"
    w=bpy.context.scene.world; n=w.node_tree; bg=n.nodes['Background']; tc=n.nodes.new('ShaderNodeTexCoord'); sx=n.nodes.new('ShaderNodeSeparateXYZ'); r=n.nodes.new('ShaderNodeValToRGB')
    n.links.new(tc.outputs['Generated'],sx.inputs[0]); m=n.nodes.new('ShaderNodeMath'); m.operation='ABSOLUTE'; n.links.new(sx.outputs[0],m.inputs[0]); n.links.new(m.outputs[0],r.inputs[0]); n.links.new(r.outputs[0],bg.inputs[0])
    e=r.color_ramp.elements; e[0].position=.55; e[0].color=(.006,.006,.012,1); e[1].position=.98; e[1].color=(.42,.34,.85,1); q=e.new(.8); q.color=(.10,.08,.2,1); bg.inputs[1].default_value=1.0
