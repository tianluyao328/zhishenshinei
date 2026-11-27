import bpy, math, os
from mathutils import Vector
ROOT='/Users/tianluyao/codex_demos/zhishenshinei'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT,'model/civic-forum.glb'))
# material viewport colours
for m in bpy.data.materials:
    if not m.use_nodes: continue
    bs=m.node_tree.nodes.get('Principled BSDF')
    if bs:
        c=bs.inputs['Base Color'].default_value
        m.diffuse_color=(c[0],c[1],c[2],1)
        m.roughness=bs.inputs['Roughness'].default_value
# table + background wall
def matv(name,hexv):
    def s2l(c):
        c=c/255.0; return c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4
    r,g,b=[s2l(int(hexv[i:i+2],16)) for i in (1,3,5)]
    m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(r,g,b,1)
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(r,g,b,1)
    return m
table_mat=matv('Table','#7c8874');wall_mat=matv('Wall','#e6ded2')
bpy.ops.mesh.primitive_plane_add(size=12000, location=(0,0,0));t=bpy.context.object;t.name='TABLE';t.data.materials.append(table_mat)
bpy.ops.mesh.primitive_plane_add(size=12000, location=(0,2400,0), rotation=(math.radians(90),0,0));w=bpy.context.object;w.name='WALL';w.data.materials.append(wall_mat)
# orthographic isometric camera
target=bpy.data.objects.new('AIM',None);bpy.context.scene.collection.objects.link(target);target.location=(0,0,34)
camd=bpy.data.cameras.new('CAM');cam=bpy.data.objects.new('CAM',camd);bpy.context.scene.collection.objects.link(cam)
cam.location=(320,-700,260);camd.type='PERSP';camd.lens=55
cam.rotation_euler=(target.location-Vector(cam.location)).to_track_quat('-Z','Y').to_euler();bpy.context.scene.camera=cam
# workbench
sc=bpy.context.scene
sc.render.engine='BLENDER_WORKBENCH'
sh=sc.display.shading
sh.light='STUDIO';sh.studio_light='paint.sl';sh.color_type='MATERIAL'
sh.show_shadows=True;sh.shadow_intensity=.32
sh.show_cavity=True;sh.cavity_type='BOTH';sh.curvature_ridge_factor=1.15;sh.curvature_valley_factor=1.0
sh.show_object_outline=True;sh.object_outline_color=(.10,.13,.11)
sh.show_specular_highlight=True
sh.background_type='VIEWPORT';sh.background_color=(.80,.77,.71);sh.show_shadows=True;sh.shadow_intensity=.45
sc.display.render_aa='32'
sc.view_settings.view_transform='Standard'
sc.view_settings.look='None'
sc.render.resolution_x=1440;sc.render.resolution_y=900;sc.render.resolution_percentage=100
sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGB'
sc.render.filepath=os.path.join(ROOT,'model/renders/workbench.png')
sc.world=bpy.data.worlds.new('W');sc.world.color=(.80,.77,.71)
bpy.ops.render.render(write_still=True)
print('DONE')
