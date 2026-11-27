import bpy, math
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
# plane
bpy.ops.mesh.primitive_plane_add(size=20,location=(0,0,0))
# cube
bpy.ops.mesh.primitive_cube_add(size=5,location=(0,0,2.5))
# point
d=bpy.data.lights.new('P','POINT');d.energy=2000;d.shadow_soft_size=1
o=bpy.data.objects.new('P',d);sc.collection.objects.link(o);o.location=(-6,-6,10)
# camera
cd=bpy.data.cameras.new('C');c=bpy.data.objects.new('C',cd);sc.collection.objects.link(c);c.location=(12,-14,10);c.rotation_euler=(Vector((0,0,2))-Vector(c.location)).to_track_quat('-Z','Y').to_euler();sc.camera=c
# world dark
sc.world=bpy.data.worlds.new('W');sc.world.use_nodes=True;sc.world.node_tree.nodes['Background'].inputs['Strength'].default_value=0.02
sc.render.engine='CYCLES';sc.cycles.samples=16;sc.cycles.device='CPU'
sc.render.resolution_x=480;sc.render.resolution_y=300;sc.view_settings.view_transform='Standard';sc.view_settings.exposure=0
sc.render.filepath='/Users/tianluyao/codex_demos/zhishenshinei/model/renders/lighttest-cube.png'
print('ENGINE',sc.render.engine,'LIGHTS',[(l.name,l.type,l.energy) for l in bpy.data.lights])
bpy.ops.render.render(write_still=True)
