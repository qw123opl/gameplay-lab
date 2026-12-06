"""Additional garment/pose measurements for the C1 model, in Blender bind units."""
import math
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from model import HEAD, SCARF, SIDES
from motion import ACTIONS


def check(rig,roles):
    deps=bpy.context.evaluated_depsgraph_get()
    body,scarf=[bpy.data.objects[name] for name in ('Body','ScarfTail')]
    sheath=[v.co for v in body.data.vertices if roles[v.index]=='sheath']
    low,high=min(v.z for v in sheath),max(v.z for v in sheath)
    def section(z):
        pts=[v for v in sheath if abs(v.z-z)<.035]
        return sum(pts,Vector())/len(pts)
    tail,mouth=section(low),section(high)
    problems=[]
    blades=[]
    for s,k in SIDES:
        obj=bpy.data.objects['Blade'+k]
        # Blade steel starts at the guard plane. The gripped handle belongs inside the glove.
        grip=Vector(obj['gripRest'])
        axis=Vector(obj['edgeAxis'])
        steel=[tuple(p.vertices) for p in obj.data.polygons
               if all((obj.data.vertices[i].co-grip).dot(axis)>.092 for i in p.vertices)]
        blades.append((obj,steel))
    saved=rig.animation_data.action
    saved_frame=bpy.context.scene.frame_current
    print('Scarf arc / H:',sum((Vector(b)-Vector(a)).length for a,b in zip(SCARF,SCARF[1:]))/HEAD)
    for name in ACTIONS:
        rig.animation_data.action=bpy.data.actions[name]
        strikes=[]
        scarf_crossings=[]
        planted=[]
        tip_path=[]
        striking='HandL' if name=='light2' else 'HandR'
        tip=Vector(bpy.data.objects['Blade'+striking[-1]]['tipRest'])
        for frame in range(101):
            bpy.context.scene.frame_set(frame)
            surfaces=[(obj.name,BVHTree.FromObject(obj,deps)) for obj in (body,scarf)]
            for obj,steel in blades:
                mesh=obj.evaluated_get(deps).data
                edged=BVHTree.FromPolygons([v.co for v in mesh.vertices],steel)
                for part,tree in surfaces:
                    if tree.overlap(edged): strikes.append((frame,obj.name,part))
            # The sheath is rigid in Chest space. Test the entire tail against
            # the upper two thirds of its rear silhouette in that same space.
            chest=rig.pose.bones['Chest']
            rest=rig.data.bones['Chest'].matrix_local@chest.matrix.inverted()
            for vertex in scarf.evaluated_get(deps).data.vertices:
                point=rest@vertex.co
                u=(point.z-tail.z)/(mouth.z-tail.z)
                if 1/3<u<1 and point.x<tail.lerp(mouth,u).x+.058:
                    scarf_crossings.append(frame)
                    break
            wrist=rig.pose.bones[striking]
            tip_path.append(wrist.matrix@wrist.bone.matrix_local.inverted()@tip)
            if name=='run' and frame<=50:
                forward=frame/100*math.tau/(1.7*1.25*2.15)
                planted.append(rig.pose.bones['FootR'].head.y-forward)
        print(name,'intersections:',len(strikes),strikes[:3],'scarf crossings:',len(scarf_crossings))
        if name in ('light','light2','finisher','backstab','dashstab','chainhit'):
            peak=max(range(1,101),key=lambda i:(tip_path[i]-tip_path[i-1]).length)
            print('Attacking tip peak at',peak,'percent')
            assert 30<=peak<=48, name
        if planted: print('Right stance ankle travel:',max(planted)-min(planted))
        if strikes or scarf_crossings:
            problems.append((name,strikes,scarf_crossings))
    for name,strikes,crossings in problems:
        print(name,'steel contacts', strikes, 'upper sheath obscured', crossings)
    rig.animation_data.action=saved
    bpy.context.scene.frame_set(saved_frame)
    if problems:
        raise ValueError('Inspect the reported contacts')
