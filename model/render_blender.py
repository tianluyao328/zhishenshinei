import bpy, math, os, sys
from mathutils import Vector

ROOT = '/Users/tianluyao/codex_demos/zhishenshinei'
PREVIEW = os.environ.get('PREVIEW','1') == '1'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT,'model/civic-forum.glb'))
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
print('MESHES',len(meshes))
mn=Vector((1e9,1e9,1e9));mx=Vector((-1e9,-1e9,-1e9))
for o in meshes:
    for c in o.bound_box:
        w=o.matrix_world @ Vector(c)
        for i in range(3): mn[i]=min(mn[i],w[i]);mx[i]=max(mx[i],w[i])
print('BOUNDS',tuple(round(v,2) for v in mn),tuple(round(v,2) for v in mx))
print('CAMERAS',[o.name for o in bpy.context.scene.objects if o.type=='CAMERA'])
print('LIGHTS',[o.name for o in bpy.context.scene.objects if o.type=='LIGHT'])

# ---------- studio table + wall ----------
def srgb(h):
    h=h.lstrip('#'); vals=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    def f(c): return c/12.92 if c<=0.04045 else ((c+0.055)/1.055)**2.4
    return tuple(f(c) for c in vals)+(1,)

def simple_mat(name,color,rough=.85):
    m=bpy.data.materials.new(name);m.use_nodes=True;bs=m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=color;bs.inputs['Roughness'].default_value=rough
    return m

table_mat=simple_mat('TableSage',srgb('#7c8874'),.92)
wall_mat=simple_mat('WallWarm',srgb('#e6ded2'),.95)
bpy.ops.mesh.primitive_plane_add(size=12000, location=(0,0,0))
table=bpy.context.object;table.name='TABLE';table.data.materials.append(table_mat)
bpy.ops.mesh.primitive_plane_add(size=12000, location=(0,900,0), rotation=(math.radians(90),0,0))
wall=bpy.context.object;wall.name='WALL';wall.data.materials.append(wall_mat)

# ---------- a controlled cream / sage / sky / slate palette ----------
def recolor(mat):
    if not mat.use_nodes:return
    nt=mat.node_tree;bs=nt.nodes.get('Principled BSDF')
    if not bs:return
    c=bs.inputs['Base Color'].default_value;r,g,b=c[0],c[1],c[2]
    metal=bs.inputs['Metallic'].default_value
    mx=max(r,g,b)
    if mx<.10: new=(.15,.20,.21,1)          # ink / deep glass
    elif b>r*1.12 and b>g*1.03: new=(.54,.67,.70,1) # water / sky glass
    elif g>r*1.04 and g>b*1.03: new=(.48,.58,.46,1) # sage landscape / green roof
    elif r>g*1.13 and r>b*1.18: new=(.55,.39,.29,1) # terracotta / brass
    else: new=(.80,.76,.68,1)               # cream paper / plaster
    bs.inputs['Base Color'].default_value=new
    bs.inputs['Roughness'].default_value=.72 if metal<.3 else .35
    if metal>.5: bs.inputs['Base Color'].default_value=(.63,.47,.30,1)
for mat in bpy.data.materials: recolor(mat)

# ---------- soft daylight studio ----------
def area(name,loc,power,size,color):
    d=bpy.data.lights.new(name,'AREA');d.energy=power;d.shape='DISK';d.size=size;d.color=color
    o=bpy.data.objects.new(name,d);bpy.context.scene.collection.objects.link(o);o.location=loc
    o.rotation_euler=(Vector((0,0,28))-Vector(loc)).to_track_quat('-Z','Y').to_euler();return o
# close, strong studio lights: the model is lit, not the world
def point(name,loc,power,color,size=45):
    d=bpy.data.lights.new(name,'POINT');d.energy=power;d.shadow_soft_size=size;d.color=color
    o=bpy.data.objects.new(name,d);bpy.context.scene.collection.objects.link(o);o.location=loc
    return o
point('KEY',(-420,-420,360),210000,(1.0,.91,.80),38)
area('FILL',(450,-320,300),26000,540,(.80,.89,1.0))
point('RIM',(170,230,400),70000,(1.0,.94,.86),30)

world=bpy.context.scene.world or bpy.data.worlds.new('World')
bpy.context.scene.world=world;world.use_nodes=True
bg=world.node_tree.nodes.get('Background');bg.inputs['Color'].default_value=(.86,.82,.75,1);bg.inputs['Strength'].default_value=.10

# ---------- camera ----------
target=bpy.data.objects.new('AIM',None);bpy.context.scene.collection.objects.link(target);target.location=(0,0,34)
camd=bpy.data.cameras.new('CAM');cam=bpy.data.objects.new('CAM',camd);bpy.context.scene.collection.objects.link(cam)
cam.location=(320,-620,230);camd.lens=58;camd.sensor_width=36
cam.rotation_euler=(target.location-Vector(cam.location)).to_track_quat('-Z','Y').to_euler()
bpy.context.scene.camera=cam
camd.dof.use_dof=True;camd.dof.focus_object=target;camd.dof.aperture_fstop=5.6

# ---------- render ----------
sc=bpy.context.scene
sc.render.engine='CYCLES'
sc.cycles.device='CPU'
sc.cycles.samples=40 if PREVIEW else 128
sc.cycles.use_denoising=True
sc.cycles.max_bounces=5
sc.render.resolution_x=960 if PREVIEW else 2560
sc.render.resolution_y=540 if PREVIEW else 1440
sc.render.resolution_percentage=100
sc.render.film_transparent=False
sc.view_settings.view_transform='AgX'
try: sc.view_settings.look='AgX - Medium High Contrast'
except Exception as e: print('LOOK',e)
sc.view_settings.exposure=.95
sc.render.image_settings.file_format='PNG'
sc.render.image_settings.color_mode='RGB'
sc.render.filepath=os.path.join(ROOT,'model/renders/preview.png' if PREVIEW else 'hero.png')
# freestyle
sc.render.use_freestyle=False
sc.render.line_thickness_mode='ABSOLUTE'
sc.render.line_thickness=.75
vl=sc.view_layers[0];vl.use_freestyle=True
fs=vl.freestyle_settings
fs.crease_angle=math.radians(140)
ls=fs.linesets[0];ls.select_silhouette=True;ls.select_border=True;ls.select_crease=True;ls.select_edge_mark=True
lin=bpy.data.linestyles.new('Ink');ls.linestyle=lin;lin.color=(.09,.12,.10);lin.thickness=.75
print('RENDER',sc.render.resolution_x,sc.render.resolution_y,'samples',sc.cycles.samples)
bpy.ops.render.render(write_still=True)
print('DONE')
