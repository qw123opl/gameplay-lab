"""C1 broad-hat assassin. All coordinates are in metres, Z up, facing -Y."""
from math import atan2, cos, sin, pi, tau, sqrt
import struct
import zlib
import bpy
import bmesh
from mathutils import Vector

INK='181A20'
CHARCOAL='2F3136'
BAMBOO='6B6A70'
RED='7A2A33'
STEEL='9C9D9F'
MOON='AAB4D8'
HEAD=.38
SIDES=((-1,'R'),(1,'L'))  # Facing -Y. Anatomical left is +X.
SCARF=[(.100,.112,1.630),(.210,.234,1.42),(.279,.275,1.131),
       (.286,.322,.84),(.286,.355,.546)]


def linear(hexcode):
    rgb = [int(hexcode[i:i+2], 16)/255 for i in (0, 2, 4)]
    return tuple(v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4 for v in rgb)+(1,)


def surface(name, texture=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value = .84
    col = nodes.new('ShaderNodeVertexColor'); col.layer_name = 'Pigment'
    if texture:
        tex = nodes.new('ShaderNodeTexImage'); tex.image = texture
        mix = nodes.new('ShaderNodeMixRGB'); mix.blend_type = 'MULTIPLY'; mix.inputs[0].default_value = 1
        links.new(tex.outputs['Color'], mix.inputs[1]); links.new(col.outputs['Color'], mix.inputs[2]); col = mix
    links.new(col.outputs['Color'], shader.inputs['Base Color'])
    return mat


def packed_rgb(name,width,height,scan):
    def chunk(tag, data):
        return struct.pack('>I', len(data))+tag+data+struct.pack('>I', zlib.crc32(tag+data))
    data=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',width,height,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(scan,9))+chunk(b'IEND',b'')
    image=bpy.data.images.new(name,width=width,height=height)
    image.pack(data=data,data_len=len(data)); image.source='FILE'
    return image


def weave():
    # Plan view UVs keep the radial stakes continuous over the curved crown.
    n=512
    scan=bytearray()
    for j in range(n):
        scan.append(0)
        for i in range(n):
            x=(i+.5)/n-.5
            y=(j+.5)/n-.5
            r=sqrt(x*x+y*y)
            a=atan2(y,x)
            stake=(a/tau*32+.22*r)%1
            course=(r*105+.12*sin(a*32))%1
            if r>.497: value=255
            elif stake<.035 or stake>.965:
                value=185
            elif course<.13:
                value=224 if stake<.5 else 238
            else:
                value=255
            scan.extend((value,)*3)
    return packed_rgb('Radial split bamboo',n,n,scan)


def bindings():
    # Four repeating patches. UVs choose blank cloth, bias wrap, glove or sash.
    n=256
    scan=bytearray()
    for j in range(n):
        scan.append(0)
        for i in range(n):
            patch=i//64
            u=(i%64)/64
            v=1-(j+.5)/n
            line=(v*5+.75*u)%1
            value=255
            if patch in (1,3) and .02<line<.15:
                value=173 if patch==1 else 166
            elif patch==2 and .1<u<.88 and (v*4+.21*cos(u*tau))%1<.15:
                value=147
            scan.extend((value,)*3)
    return packed_rgb('Bias bindings and grip seams',n,n,scan)


class Shell:
    def __init__(self):
        self.xyz=[]; self.weights=[]; self.faces=[]; self.pigments=[]

    def point(self, p, weights):
        self.xyz.append(tuple(p)); self.weights.append({weights:1} if isinstance(weights,str) else weights)
        return len(self.xyz)-1

    def face(self, vertices, color):
        self.faces.append(tuple(vertices)); self.pigments.append(color)

    def bridge(self, a,b,color,skip=()):
        assert len(a)==len(b)
        for i in range(len(a)):
            if i in skip: continue
            j=(i+1)%len(a)
            self.face((a[i],a[j],b[j],b[i]),color(i) if callable(color) else color)

    def align(self, a,b):
        # Match a sleeve/leg section to its open socket without twisting the edge flow.
        variants=[v[i:]+v[:i] for v in (b,b[::-1]) for i in range(len(v))]
        return min(variants,key=lambda v:sum((Vector(self.xyz[k])-Vector(self.xyz[l])).length_squared for k,l in zip(a,v)))

    def finish(self,name,rig,mat,sub=0):
        mesh=bpy.data.meshes.new(name); mesh.from_pydata(self.xyz,[],self.faces); mesh.update()
        ob=bpy.data.objects.new(name,mesh); bpy.context.collection.objects.link(ob); ob.data.materials.append(mat)
        cols=mesh.color_attributes.new(name='Pigment',type='BYTE_COLOR',domain='CORNER')
        uv=mesh.uv_layers.new(name='Loom')
        for p,colour in zip(mesh.polygons,self.pigments):
            p.use_smooth=not name.startswith('Blade')
            center=p.center
            for i in p.loop_indices:
                cols.data[i].color=linear(colour)
                x,y,z=self.xyz[mesh.loops[i].vertex_index]; uv.data[i].uv=(x*3+.4*z,y*3+.3*z)
                if name=='ReedHat':
                    uv.data[i].uv=(.5+x/(2.05*HEAD),.5+(y+.025)/(2.05*HEAD)) if colour==BAMBOO else (.005,.005)
                elif name=='Body':
                    u,v,patch=0,0,0
                    if .14<center.z<.50 and colour==CHARCOAL:
                        u,v,patch=(x+.29)*3,z*3,1
                    elif .855<center.z<1.0 and abs(center.x)>.46:
                        u,v,patch=(abs(x)-.45)*4,(z-.85)*6,2
                    elif colour==RED:
                        u,v,patch=x+.5,z*6,3
                    uv.data[i].uv=((patch+.04+.92*max(0,min(1,u)))/4,v)
        bm=bmesh.new(); bm.from_mesh(mesh); bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        bm.to_mesh(mesh); bm.free()
        for i,w in enumerate(self.weights):
            for bone,value in w.items():
                group=ob.vertex_groups.get(bone) or ob.vertex_groups.new(name=bone); group.add([i],value,'REPLACE')
        if sub:
            bm=bmesh.new(); bm.from_mesh(mesh)
            bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_edges],context='VERTS'); bm.to_mesh(mesh); bm.free()
            mod=ob.modifiers.new('Tailored seam curvature','SUBSURF'); mod.levels=sub
            bpy.context.view_layer.objects.active=ob; bpy.ops.object.modifier_apply(modifier=mod.name)
        mod=ob.modifiers.new('Deform','ARMATURE'); mod.object=rig; ob.parent=rig
        return ob


def skeleton():
    arm=bpy.data.armatures.new('BroadHat'); rig=bpy.data.objects.new('BroadHat',arm); bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active=rig; bpy.ops.object.mode_set(mode='EDIT')
    def bone(name,a,b,parent=None):
        e=arm.edit_bones.new(name); e.head=a; e.tail=b
        if parent: e.parent=arm.edit_bones[parent]
    bone('Hips',(0,0,.91),(0,0,1.14)); bone('Chest',(0,0,1.14),(0,0,1.62),'Hips'); bone('Hood',(0,0,1.62),(0,0,1.99),'Chest')
    for s,k in SIDES:
        shoulder=(s*.237,-.012,1.502); elbow=(s*.403,.040,1.217); wrist=(s*.511,.026,.993)
        bone('Upper'+k,shoulder,elbow,'Chest'); bone('Fore'+k,elbow,wrist,'Upper'+k); bone('Hand'+k,wrist,(s*.552,.005,.839),'Fore'+k)
        hip=(s*.146,-.04,.954); knee=(s*.193,-.031,.519); ankle=(s*.222,.003,.134)
        bone('Thigh'+k,hip,knee,'Hips'); bone('Shin'+k,knee,ankle,'Thigh'+k); bone('Foot'+k,ankle,(s*.21,-.19,.075),'Shin'+k)
    for i,(a,b) in enumerate(zip(SCARF,SCARF[1:])):
        bone('Scarf'+str(i+1),a,b,'Chest' if i==0 else 'Scarf'+str(i))
    bpy.ops.object.mode_set(mode='OBJECT'); return rig


def body(rig,mat):
    sh=Shell(); rings=[]
    # Circumferences at hip, sash overhang, ribs, armholes, collar, jaw and brow.
    rows=[(.855,.27,.165,'Hips',INK),(.866,.342,.211,'Hips',INK),(1.057,.254,.163,'Hips',INK),
          (1.066,.262,.173,'Hips',RED),(1.116,.267,.177,'Hips',RED),(1.182,.253,.173,'Chest',RED),
          (1.195,.249,.167,'Chest',RED),(1.30,.273,.178,'Chest',INK),(1.405,.296,.196,'Chest',INK),
          (1.515,.312,.18,'Chest',INK),(1.58,.272,.155,'Chest',INK),(1.602,.169,.138,'Chest',CHARCOAL),
          (1.622,.19,.159,'Chest',CHARCOAL),(1.644,.154,.145,'Chest',CHARCOAL),
          (1.663,.185,.158,'Hood',CHARCOAL),(1.686,.14,.13,'Hood',CHARCOAL),
          (1.719,.158,.157,'Hood',CHARCOAL),(1.798,.177,.173,'Hood',CHARCOAL),
          (1.89,.18,.169,'Hood',CHARCOAL),(1.999,.157,.148,'Hood',CHARCOAL),
          (2.047,.09,.085,'Hood',CHARCOAL)]
    for row,(z,rx,ry,bone,color) in enumerate(rows):
        ring=[]
        for i in range(16):
            a=i*tau/16
            # Move the front seam around the ribs to cut a bias lapel into the cloth.
            if 6<=row<=11 and sin(a)<0:
                a+=(z-1.37)*3.5*max(0,-sin(a))**2
            fold=1+.055*cos(6*a+z*8) if row<11 else 1
            if 7<=row<=10:
                fold+=.05*cos(3*a+row*.68)
            if 11<=row<=16:
                fold+=.05*cos(3*a+row*.6)
            y=ry*sin(a)*fold-(.023 if z>1.64 else 0)
            if 7<=row<=10 and i in (12,13):
                y-=.017
            if 16<=row<=18:
                y-=.014*max(0,-sin(a))*(1 if row==17 else -.55)
            zz=z
            if row in (0,1): zz+=.03*cos(a-.55)
            if 2<=row<=6: zz+=.012*cos(a+z*5)
            if 11<=row<=15: zz+=.024*cos(a+row*.62)
            if 16<=row<=18: zz+=.022*abs(cos(a))+.027*cos(a)-.013*max(0,-sin(a))
            ring.append(sh.point((rx*cos(a)*fold,y,zz),bone))
        if rings:
            holes={14,15,0,1,6,7,8,9} if row in (9,10) else set()
            if row==8: holes.add(4)  # Concealed upper-back mounting tab for the rigid sheath.
            def cloth(i):
                if 7<=row<=11 and i==12: return BAMBOO
                return color
            previous=rings[-1]
            if row==1:
                # The wrap skirt turns under the hip. A shared return lip preserves
                # the closed crotch; bias the side panels towards their own thigh.
                for radius,depth,height in [(.342,.222,.804),(.355,.231,.800),(.358,.234,.817)]:
                    hem=[]
                    for j in range(16):
                        a=j*tau/16
                        k='L' if cos(a)>0 else 'R'
                        w=.33*abs(cos(a))
                        scallop=.032*cos(a-.7)+.018*cos(3*a+.3)
                        hem.append(sh.point((radius*cos(a),depth*sin(a),height+scallop),{'Hips':1-w,'Thigh'+k:w}))
                    sh.bridge(previous,hem,INK)
                    previous=hem
            sh.bridge(previous,ring,cloth,holes)
        rings.append(ring)
    sh.face(rings[-1],CHARCOAL)
    scabbard(sh,[rings[7][4],rings[7][5],rings[8][5],rings[8][4]])
    # One shared crotch seam divides the pelvis boundary into two closed leg openings.
    fork=[sh.point((0,t,.88), 'Hips') for t in (.093,0,-.093)]
    for s,k in SIDES:
        prev=[rings[0][i%16] for i in (range(12,21) if s==1 else range(12,3,-1))]+fork
        leg=[(.846,.172,.155,.17,0,INK),(.74,.177,.168,.162,.012,INK),(.665,.171,.157,.173,-.002,INK),
             (.614,.153,.145,.177,-.02,INK),(.594,.169,.165,.18,-.024,INK),
             (.569,.15,.14,.185,-.03,INK),(.552,.131,.124,.188,-.031,INK),
             (.536,.16,.153,.19,-.046,INK),(.51,.153,.147,.19,-.055,INK),(.49,.121,.119,.19,-.052,INK),(.477,.113,.11,.19,-.045,CHARCOAL),(.442,.116,.111,.193,-.012,CHARCOAL),(.40,.12,.113,.2,.002,CHARCOAL),(.365,.115,.108,.20,.014,CHARCOAL),(.32,.105,.10,.204,.023,CHARCOAL),(.285,.098,.094,.205,.026,CHARCOAL),(.205,.084,.088,.21,.022,CHARCOAL),(.145,.088,.096,.21,.014,CHARCOAL),(.109,.107,.153,.21,-.035,INK),(.079,.116,.19,.21,-.075,INK),(.048,.112,.192,.21,-.077,INK),(.032,.10,.177,.21,-.077,INK)]
        for n,(z,rx,ry,x,y,c) in enumerate(leg):
            bone='Thigh'+k if z>.51 else 'Shin'+k if z>.145 else 'Foot'+k
            w={bone:1} if abs(z-.51)>.012 else {'Thigh'+k:.5,'Shin'+k:.5}
            loop=[]
            for j in range(12):
                a=j*tau/12; f=1+.095*cos(5*a+z*9) if z>.53 else 1
                loop.append(sh.point((s*x+rx*cos(a)*f,y+ry*sin(a)*f,z+(.027*cos(a+s*.29)+.012*sin(2*a+z*5) if .48<z<.67 else 0)),w))
            loop=sh.align(prev,loop); sh.bridge(prev,loop,c); prev=loop
        sh.face(prev,INK)
        start=-2 if s==1 else 6
        prev=[rings[8][i%16] for i in range(start,start+5)]+[rings[9][(start+4)%16]]+[rings[10][i%16] for i in range(start+4,start-1,-1)]+[rings[9][start%16]]
        # Tailor the sleeve around its actual shoulder socket; rolled cuff folds back on itself.
        sleeve=[(.323,.001,1.514,.121,.139,'Upper',INK),(.337,.002,1.51,.126,.141,'Upper',MOON),
                (.375,.006,1.466,.134,.142,'Upper',INK),(.42,.012,1.41,.142,.148,'Upper',INK),(.437,.013,1.386,.126,.132,'Upper',INK),
                (.452,.014,1.372,.148,.158,'Upper',INK),
                (.48,.017,1.335,.14,.146,'Upper',INK),(.49,.011,1.315,.15,.151,'Upper',INK),
                (.506,.01,1.294,.105,.115,'Upper',INK),(.527,.005,1.258,.098,.106,'Fore',CHARCOAL),
                (.539,-.018,1.228,.107,.105,'Fore',CHARCOAL),(.541,-.022,1.22,.108,.105,'Fore',BAMBOO),(.551,-.076,1.111,.095,.091,'Fore',BAMBOO),
                (.558,-.13,1.024,.077,.075,'Fore',BAMBOO),(.56,-.15,.995,.072,.067,'Hand',CHARCOAL),
                (.564,-.169,.963,.083,.085,'Hand',INK),(.568,-.18,.927,.084,.091,'Hand',INK),
                (.57,-.176,.886,.074,.077,'Hand',INK),(.571,-.168,.867,.054,.053,'Hand',INK)]
        for x,y,z,rx,ry,b,c in sleeve:
            loop=[]
            for j in range(12):
                a=j*tau/12; fold=1+.08*cos(5*a+z*8)
                loop.append(sh.point((s*(x+rx*.85*cos(a)*fold),y+ry*sin(a)*fold,z+rx*.42*cos(a)+(.031*max(0,-sin(a)) if b=='Hand' else 0)),b+k))
            loop=sh.align(prev,loop)
            if z==.927:
                # Grow the curled thumb out of the radial side of the fist.
                idx=min(range(12),key=lambda j:sh.xyz[loop[j]][1]+.55*s*sh.xyz[loop[j]][0])
                sh.bridge(prev,loop,c,(idx,))
                j=(idx+1)%12
                patch=[prev[idx],prev[j],loop[j],loop[idx]]
                center=sum((Vector(sh.xyz[n]) for n in patch),Vector())/4
                for off,scale in [((-.014*s,-.017,.025),1.08),((.004*s,-.026,.035),.84),((.025*s,-.029,.027),.60)]:
                    knuckle=[sh.point(center+(Vector(sh.xyz[n])-center)*scale+Vector(off),'Hand'+k) for n in [prev[idx],prev[j],loop[j],loop[idx]]]
                    sh.bridge(patch,knuckle,INK)
                    patch=knuckle
                sh.face(patch,INK)
            else:
                if b=='Fore' and c==BAMBOO:
                    sh.bridge(prev,loop,lambda j: CHARCOAL if s*(sh.xyz[loop[j]][0]-s*x)<-.045 else BAMBOO)
                else: sh.bridge(prev,loop,c)
            prev=loop
        sh.face(prev,INK)
    ob=sh.finish('Body',rig,mat,1)
    bm=bmesh.new(); bm.from_mesh(ob.data)
    assert all(e.is_manifold for e in bm.edges), 'Open garment seam'
    seen=set(); todo=[bm.verts[:][0]]
    while todo:
        v=todo.pop()
        if v in seen: continue
        seen.add(v); todo.extend(e.other_vert(v) for e in v.link_edges)
    assert len(seen)==len(bm.verts), 'Disconnected body'
    bm.free(); return ob


def scabbard(sh, mount):
    # Model the hollow lip by returning down the inside of the mouth. Join a hidden
    # rectangle of its underside to the torso socket. Only the mounting tab deforms.
    tail=Vector((.204,.187,1.114))
    mouth=Vector((-.246,.157,1.681))
    tangent=(mouth-tail).normalized()
    across=Vector((tangent.z,0,-tangent.x)).normalized()
    depth=tangent.cross(across).normalized()
    outline=[(-.73,-1),(.73,-1),(1,-.56),(1,.56),(.73,1),(-.73,1),(-1,.56),(-1,-.56)]
    profile=[(0,.033,.022,CHARCOAL),(.025,.051,.031,CHARCOAL),
             (.36,.055,.034,CHARCOAL),(.40,.059,.036,BAMBOO),(.45,.059,.036,BAMBOO),
             (.46,.055,.034,CHARCOAL),(.58,.055,.034,CHARCOAL),(.75,.057,.035,CHARCOAL),
             (.77,.061,.038,RED),(.93,.061,.038,RED),(.94,.064,.040,BAMBOO),
             (.995,.064,.04,BAMBOO),(1,.045,.023,BAMBOO),(.97,.041,.019,CHARCOAL),
             (.82,.041,.019,INK)]
    last=None
    for t,w,h,color in profile:
        ring=[sh.point(tail.lerp(mouth,t)+across*(w*u)+depth*(h*v),'Chest') for u,v in outline]
        if last is None:
            sh.face(ring,color)
        elif t==.58:
            sh.bridge(last,ring,color,(0,))
            slot=[last[0],last[1],ring[1],ring[0]]
            sh.bridge(mount,sh.align(mount,slot),CHARCOAL)
        else:
            sh.bridge(last,ring,color)
        last=ring
    sh.face(last,INK)


def hat(rig):
    sh=Shell()
    # The outer two rows are a turned binding, with the full head-height radius.
    profile=[(.026,2.132,RED),(.047,2.124,RED),(.050,2.12,RED),
             (.12,2.087,BAMBOO),(.228,2.034,BAMBOO),(.325,1.987,BAMBOO),
             (.372,1.967,BAMBOO),(HEAD,1.963,MOON),(HEAD,1.953,MOON),
             (.369,1.952,CHARCOAL),(.24,2.008,CHARCOAL),(.055,2.087,CHARCOAL)]
    last=None
    for radius,z,color in profile:
        ring=[]
        for i in range(72):
            a=i*tau/72
            ring.append(sh.point((radius*cos(a),-.025+radius*sin(a),z+.033*radius*sin(a)),'Hood'))
        if last: sh.bridge(last,ring,color)
        else: sh.face(ring,RED)
        last=ring
    sh.face(last,CHARCOAL)
    return sh.finish('ReedHat',rig,surface('Bamboo and moon-white binding',weave()))


def scarf(rig,mat):
    sh=Shell()
    last=None
    # Two faces and a turned selvedge, sharing the fork. Neutral pose hangs along
    # the left scapula. Twist the hem enough to expose a little of the red lining.
    columns=(-1,-.55,0,.55,1)
    for j in range(25):
        t=j/24
        i=min(3,int(4*t))
        local=4*t-i
        center=Vector(SCARF[i]).lerp(Vector(SCARF[i+1]),local)
        width=.055+.035*sin(t*pi*.78)
        tilt=.18+1.22*t+.19*sin(pi*t*2)
        weights={'Scarf'+str(i+1):1}
        if local>.5 and i<3:
            mix=local-.5
            weights={'Scarf'+str(i+1):1-mix,'Scarf'+str(i+2):mix}
        elif local<.5 and i>0:
            mix=.5-local
            weights={'Scarf'+str(i):mix,'Scarf'+str(i+1):1-mix}
        ring=[]
        for u,side in [(u,1) for u in columns]+[(u,-1) for u in reversed(columns)]:
            dx=width*u*cos(tilt)
            dy=width*u*sin(tilt)+(.014+.008*sin(t*tau))*(1-u*u)+.005*side
            notch=.073*(1-abs(u))*max(0,(t-.90)/.10)
            ring.append(sh.point(center+Vector((dx,dy,notch)),weights))
        if last: sh.bridge(last,ring,lambda k: CHARCOAL if k<5 else RED)
        else: sh.face(ring,CHARCOAL)
        last=ring
    sh.face(last,RED)
    return sh.finish('ScarfTail',rig,mat)


def dagger(rig,mat,s,k):
    sh=Shell()
    bone='Hand'+k
    grip=rig.data.bones[bone].head_local.lerp(rig.data.bones[bone].tail_local,.64)
    axis=Vector((s*.38,.746,-.547)).normalized()  # guard by the little finger, pommel by the thumb
    wide=Vector((s*.89,-.45,0)).normalized()
    normal=axis.cross(wide).normalized()
    wide=normal.cross(axis).normalized()
    blade_length=(rig.data.bones['Fore'+k].length)*1.2
    guard=.093
    last=None
    for d,w,h,color in [(-.107,.029,.026,BAMBOO),(-.094,.03,.026,BAMBOO),
                        (-.087,.025,.021,CHARCOAL),(-.072,.028,.023,INK),
                        (-.056,.025,.021,CHARCOAL),(-.032,.028,.023,INK),
                        (-.01,.025,.021,CHARCOAL),(.014,.028,.023,INK),
                        (.036,.025,.021,CHARCOAL),(.059,.028,.023,INK),(.068,.025,.021,CHARCOAL),
                        (.073,.062,.032,BAMBOO),(guard,.062,.032,BAMBOO)]:
        ring=[sh.point(grip+axis*d+wide*(w*u)+normal*(h*v),bone)
              for u,v in [(-.82,-1),(.82,-1),(1,-.73),(1,.73),(.82,1),(-.82,1),(-1,.73),(-1,-.73)]]
        if last: sh.bridge(last,ring,color)
        else: sh.face(ring,color)
        last=ring
    for t,w in [(0,.032),(.14,.036),(.61,.032),(.84,.023)]:
        # A flat spine and a single wide ground bevel. Light breaks on the ridge.
        ring=[sh.point(grip+axis*(guard+t*blade_length)+wide*(.028*t*t+w*u)+normal*(.012*v),bone)
              for u,v in [(-1,-.63),(-.75,-1),(.24,-.94),(1,0),(.24,.94),(-.75,1),(-1,.63),(-1,0)]]
        sh.bridge(last,ring,STEEL)
        last=ring
    tip=sh.point(grip+axis*(guard+sqrt(blade_length**2-.028**2))+wide*.028,bone)
    for i in range(8): sh.face((last[i],last[(i+1)%8],tip),STEEL)
    obj=sh.finish('Blade'+k,rig,mat)
    obj['tipRest']=list(sh.xyz[tip])
    obj['gripRest']=list(grip)
    obj['edgeAxis']=list(axis)
    return obj
