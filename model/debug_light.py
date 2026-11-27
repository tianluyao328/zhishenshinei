import bpy, math, os
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath='/Users/tianluyao/codex_demos/zhishenshinei/model/civic-forum.glb')
sc=bpy.context.scene
# cube far above the model
bpy.ops.mesh.primitive_cube_add(size=30, location=(0,0,160))
cube=bpy.context.object
# point right above cube
d=bpy.data.lights.new('TESTPOINT','POINT');d.energy=30000;d.shadow_soft_size=5
o=bpy.data.objects.new('TESTPOINT',d);sc.collection.objects.link(o);o.location=(-80,-120,260)
# camera looking at cube
cd=bpy.data.cameras.new('C');c=bpy.data.objects.new('C',cd);sc.collection.objects.link(c);c.location=(240,-340,260);c.rotation_euler=(Vector((0,0,150))-Vector(c.location)).to_track_quat('-Z','Y').to_euler();sc.camera=c
sc.world=bpy.data.worlds.new('W');sc.world.use_nodes=True;sc.world.node_tree.nodes['Background'].inputs['Strength'].default_value=0.02
sc.render.engine='CYCLES';sc.cycles.samples=16;sc.cycles.device='CPU'
sc.render.resolution_x=600;sc.render.resolution_y=400;sc.view_settings.view_transform='Standard';sc.view_settings.exposure=0
sc.render.filepath='/Users/tianluyao/codex_demos/zhishenshinei/model/renders/debug-light.png'
meshes=[x for x in sc.objects if x.type=='MESH']
print('MESHCOUNT',len(meshes),'LIGHTS',[(x.name,x.hide_render) for x in sc.objects if x.type=='LIGHT'])
print('MESH_SAMPLE',[(x.name,x.hide_render,x.visible_get()) for x in meshes[:8]])
print('MATS',[(m.name, m.diffuse_color[:3]) for m in bpy.data.materials[:5]])
bpy.ops.render.render(write_still=True)
