"""Edit library performances in rest-space, then bake the fitted c1 skeleton."""
import math
import bpy
from mathutils import Matrix, Quaternion, Vector
from ual_reel import CLIPS

REFLECT = Matrix.Diagonal(Vector((-1, 1, 1)))
IDENTITY = Quaternion()
# Each three-cut phrase uses the same clips with the opposite hand on its repeat.
FLURRY_CUTS = (
    ('Melee_Hook', 3.5, 7.3, 10),
    ('Sword_Regular_B', 3, 6.5, 9),
    ('Sword_Regular_C', 13.6, 16.2, 19),
)


def smooth(t):
    t = max(0, min(1, t))
    return t*t*(3-2*t)


def interpolate(keys, t):
    for (a,x),(b,y) in zip(keys, keys[1:]):
        if t <= b:
            return x+(y-x)*(t-a)/(b-a)
    return keys[-1][1]


def alternate(name):
    if name.endswith('.L'):
        return name[:-1]+'R'
    if name.endswith('.R'):
        return name[:-1]+'L'
    return name


def flurry_beat(t):
    i=min(5,max(0,math.floor((t-.07)/.1)))
    return i,max(-1,min(1,(t-(.12+.10*i))/.05))


def source_sample(name, clip, keys, t):
    if name=='flurry':
        i,phase=flurry_beat(t)
        action,start,hit,follow=FLURRY_CUTS[i%3]
        pos=interpolate([(-1,start),(0,hit),(1,follow)],phase)
        return action,pos,i%2==1
    return clip,interpolate(keys,t),False


def turn_segment(bone, swing, frame):
    basis=bone.matrix.to_quaternion()
    bone.rotation_quaternion=bone.rotation_quaternion @ basis.inverted() @ swing @ basis
    bone.keyframe_insert(data_path='rotation_quaternion',frame=frame,group=bone.name)
    bpy.context.view_layer.update()


def place_wrist(rig,side,target,frame,mix=1,hint=None):
    upper=rig.pose.bones['DEF-upper_arm.'+side]
    fore=rig.pose.bones['DEF-forearm.'+side]
    hand=rig.pose.bones['DEF-hand.'+side]
    a,b,c=(p.head.copy() for p in (upper,fore,hand))
    reach=target-a
    line=reach.normalized()
    l1,l2=(b-a).length,(c-b).length
    d=min(l1+l2-.001,max(abs(l1-l2)+.001,reach.length))
    # Preserve a bent elbow on the outside of the silhouette.
    pole=(b-a)-line*(b-a).dot(line)
    if hint is None:hint=Vector((.55 if side=='L' else -.55,.18,-.78))
    pole=pole.normalized()*(1-.70*mix)+(hint-line*hint.dot(line)).normalized()*(.70*mix)
    pole=(pole-line*pole.dot(line)).normalized()
    x=(d*d+l1*l1-l2*l2)/(2*d)
    elbow=a+line*x+pole*math.sqrt(max(0,l1*l1-x*x))
    turn_segment(upper,(b-a).rotation_difference(elbow-a),frame)
    turn_segment(fore,(hand.head-fore.head).rotation_difference(a+line*d-fore.head),frame)


def offset_joint(bone,offset,frame):
    basis=bone.parent.matrix @ bone.parent.bone.matrix_local.inverted() @ bone.bone.matrix_local
    bone.location+=basis.to_3x3().inverted() @ offset
    bone.keyframe_insert(data_path='location',frame=frame,group=bone.name)
    bpy.context.view_layer.update()


def plant_foot(rig,side,target,frame,amount):
    thigh,shin,foot=[rig.pose.bones['DEF-'+n+'.'+side] for n in ('thigh','shin','foot')]
    a,b,c=[p.head.copy() for p in (thigh,shin,foot)]
    goal=c.lerp(target,amount)
    line=(goal-a).normalized()
    length=min((goal-a).length,(b-a).length+(c-b).length-.001)
    along=((b-a).length_squared+length**2-(c-b).length_squared)/(2*length)
    pole=Vector((.14 if side=='L' else -.14,-1,.12))
    pole=(pole-line*pole.dot(line)).normalized()
    knee=a+line*along+pole*math.sqrt(max(0,(b-a).length_squared-along**2))
    turn_segment(thigh,(b-a).rotation_difference(knee-a),frame)
    turn_segment(shin,(foot.head-shin.head).rotation_difference(goal-shin.head),frame)
    delta=foot.matrix.to_quaternion()@foot.bone.matrix_local.to_quaternion().inverted()
    turn_segment(foot,IDENTITY.slerp(delta.inverted(),amount*.90),frame)


def narrow_guard(rig,frame):
    hip=rig.pose.bones['DEF-hips'].head
    for side,sign in [('L',1),('R',-1)]:
        front=side=='L'
        hand=rig.pose.bones['DEF-hand.'+side]
        goal=hip+Vector((sign*(.39 if front else .34),-.40 if front else .12,.32 if front else .29))
        place_wrist(rig,side,hand.head.lerp(goal,.85),frame,.85,Vector((sign*.85,-.24,-.35)))
        ankle=rig.pose.bones['DEF-foot.'+side]
        target=Vector((sign*.155,-.23 if front else .20,ankle.head.z))
        plant_foot(rig,side,target,frame,.84)


def stage_body(rig,name,f,t,w):
    if w<=.0001 or name not in ('dashstab','dodge_c','flurry','backstab','cast'):
        return
    hips=rig.pose.bones['DEF-hips']
    if name=='flurry':
        wave=math.cos(math.pi*(min(t,.62)-.12)/.10)
        pulse=.5+.5*wave
        target=Vector((.135*wave,-.16-.045*math.sin(math.pi*(t-.12)/.10),.74-.045*abs(wave)))
        yaw=Quaternion((0,0,1),-.39*wave)
        turn_segment(hips,IDENTITY.slerp(yaw,w),f)
        turn_segment(rig.pose.bones['DEF-spine.002'],IDENTITY.slerp(Quaternion((0,0,1),-.30*wave),w),f)
        feet={'L':(.24,-.22-.18*pulse,.13+.11*(1-pulse)),
              'R':(-.24,-.07-.25*(1-pulse),.13+.11*pulse)}
    elif name=='dashstab':
        w*=.25+.75*smooth((t-.29)/.19)
        target=Vector((-.035,-.33,.64))
        feet={'L':(.19,-.73,.14),'R':(-.24,.42,.16)}
    elif name=='dodge_c':
        drive=smooth((t-.12)/.45)
        gather=smooth((t-.55)/.28)
        target=Vector((.04,-.10-.40*drive,.68-.10*math.sin(math.pi*t)))
        feet={'L':(.18,-.30-.47*drive,.14+.085*math.sin(math.pi*drive)),
              'R':(-.18,.28-.32*gather,.14+.09*gather)}
    elif name=='cast':
        # Keep the throw in the guard footprint. The original clip steps and turns away.
        feet={'L':(.157,-.242,.16),'R':(-.155,.215,.153)}
        for side,pos in feet.items():
            plant_foot(rig,side,Vector(pos),f,w)
        chest=rig.pose.bones['DEF-spine.002']
        upper=rig.pose.bones['DEF-spine.003']
        orient=upper.matrix.to_quaternion() @ upper.bone.matrix_local.to_quaternion().inverted()
        forward=orient @ Vector((0,-1,0))
        yaw=math.atan2(forward.x,-forward.y)
        turn_segment(chest,Quaternion((0,0,1),(-.06-yaw)*w),f)
        # Lift the brim using the neck, keeping a slight nod from the throw.
        head=rig.pose.bones['DEF-head']
        delta=head.matrix.to_quaternion() @ head.bone.matrix_local.to_quaternion().inverted()
        settle=smooth((t-.59)/.17)
        facing=(Quaternion((0,0,1),-.30) @ Quaternion((0,1,0),.48-.27*settle)
                @ Quaternion((1,0,0),-.36+.44*settle))
        turn_segment(rig.pose.bones['DEF-neck'],IDENTITY.slerp(facing @ delta.inverted(),.94*w),f)
        return
    else:
        target=Vector((-.05,-.19,.76))
        feet={'L':(.20,-.57,.14),'R':(-.24,.25,.16)}
    offset_joint(hips,(target-hips.head)*w,f)
    for side,pos in feet.items():
        plant_foot(rig,side,Vector(pos),f,w)
    if name in ('dashstab','dodge_c','backstab'):
        chest=rig.pose.bones['DEF-spine.002']
        direction=(rig.pose.bones['DEF-neck'].head-chest.head).normalized()
        pitch={'dashstab':.85,'dodge_c':.87,'backstab':.26}[name]
        lean=direction.rotation_difference(Vector((0,-pitch,1-pitch*.60)).normalized())
        turn_segment(chest,IDENTITY.slerp(lean,w),f)


def fit_reach(rig,name,frame,t,amount):
    if amount<=.0001 or name not in ('light','chainhit','backstab','flurry','dashstab','cast','dodge_c','charge'):
        return
    center=rig.pose.bones['DEF-hips'].head
    swing=smooth((t-.30)/.18)
    active='L' if name=='charge' else 'R'
    reverse=False
    if name=='flurry':
        i,phase=flurry_beat(t)
        active='L' if i%2 else 'R'
        swing=smooth(min(1,phase+1))
        reverse=i%3==1
    for side in 'RL':
        sign=1 if side=='L' else -1
        hand=rig.pose.bones['DEF-hand.'+side]
        upper=rig.pose.bones['DEF-upper_arm.'+side]
        if name=='cast':
            if side=='L':continue
            # Move the library wrist arc outside the brim and redirect its
            # follow-through towards the leading foot. Keep the captured elbow.
            drop=smooth((t-.39)/.19)
            goal=upper.head+Vector((-.60+.42*drop,.08-.78*drop,.34-.84*drop))
            goal=hand.head.lerp(goal,.88)
            place_wrist(rig,side,hand.head.lerp(goal,amount),frame,amount,Vector((-.95,-.38,.20)))
            continue
        if name=='charge':
            if side=='R':continue
            goal=upper.head+Vector((.22,-.30,-.14))
        elif side!=active:
            goal=upper.head+Vector((sign*.34,-.15,-.31))
        elif name in ('light','flurry'):
            if reverse:swing=1-swing
            angle=math.radians(-74+112*swing)
            height=.04*math.sin(angle)
            if reverse:
                height=.18*(1-swing)
            elif name=='flurry' and i%3==2:
                height=.16-.29*swing
            goal=center+Vector((sign*(.23-.48*math.sin(angle)),
                                -.27-.48*math.cos(angle),.39+height))
        elif name=='chainhit':
            goal=center+Vector((-.32,-.32-.20*swing,.58-.31*swing))
        elif name=='backstab':
            goal=center+Vector((-.59+.23*swing,-.25-.47*swing,.81-.31*swing))
        elif name=='dashstab':
            goal=upper.head+Vector((-.32+.17*swing,-.08-.56*swing,-.30+.12*swing))
            goal.z=min(goal.z,rig.pose.bones['DEF-head'].head.z-.30)
        else:
            goal=center+Vector((sign*.40,.18,.23))
        weight=min(1,amount*1.8) if name!='charge' else amount
        pole=None
        if name in ('light','flurry'):
            pole=Vector((sign*.95,-.18,-.30))
        place_wrist(rig,side,hand.head.lerp(goal,weight),frame,weight,pole)


def clear_support(rig,f,t):
    w=smooth((t-.12)/.12)*smooth((.88-t)/.14)
    if w<=.0001:return
    neck=rig.pose.bones['DEF-neck']
    direction=rig.pose.bones['DEF-head'].head-neck.head
    swing=direction.rotation_difference(Vector((0,0,1)))
    mix=min(1,math.radians(16)/max(.001,swing.angle))*w
    turn_segment(neck,IDENTITY.slerp(swing,mix),f)


def join_flurry_beats(rig,frames):
    # Blend the outgoing captured pose into the incoming cut between hit marks.
    scene=bpy.context.scene
    bones=[b for b in rig.pose.bones if not b.name.startswith('Scarf')]
    for i in range(5):
        middle=(.17+.10*i)*frames
        a,b=round(middle-5),round(middle+5)
        def snapshot(f):
            scene.frame_set(f)
            return [(p.rotation_quaternion.copy(),p.location.copy()) for p in bones]
        before,after=snapshot(a),snapshot(b)
        for f in range(a+1,b):
            w=smooth((f-a)/(b-a))
            for p,(qa,pa),(qb,pb) in zip(bones,before,after):
                p.rotation_quaternion=qa.slerp(qb,w)
                p.keyframe_insert(data_path='rotation_quaternion',frame=f,group=p.name)
                if p.name in ('DEF-hips','root'):
                    p.location=pa.lerp(pb,w)
                    p.keyframe_insert(data_path='location',frame=f,group=p.name)


def shoulder_clearance(rig,name,count):
    # Small translations at the upper-arm joint keep the skinned cuffs clear at
    # the deepest fold. Use the same curve on the mirrored striking side.
    cases={
        'dodge':[('R',(0,.135,0),(.52,.62,.71,.80))],
        'finisher':[('R',(.027,-.145,-.128),(.34,.43,.63,.73)),
                    ('L',(.022,-.024,-.018),(.03,.075,.155,.20))],
        'light':[('R',(-.106,-.075,0),(.16,.32,.88,.985))],
        'light2':[('L',(.106,-.075,0),(.16,.32,.88,.985))],
        'flurry':[(s,(sign*.099,-.099,0),(.055,.12,.67,.81))
                  for s,sign in [('L',1),('R',-1)]],
    }
    for f in range(count+1):
        bpy.context.scene.frame_set(f)
        for side,v,(a,b,c,d) in cases[name]:
            bone=rig.pose.bones['DEF-upper_arm.'+side]
            # A fresh action has no inherited translation.
            bone.location=(0,0,0)
            w=smooth((f/count-a)/(b-a))*smooth((d-f/count)/(d-c))
            offset_joint(bone,Vector(v)*w,f)
            if name=='finisher' and side=='R':
                # The upper sleeve can slide away from the ribs while the cuff
                # keeps the original wrist path through the captured sword cut.
                fore=rig.pose.bones['DEF-forearm.R']
                fore.location=(0,0,0)
                offset_joint(fore,-Vector(v)*w*.73,f)


def redistribute_swing(rig,blade,count,name):
    """Equalize large recovery steps within each of the three source sections."""
    import bisect
    scene=bpy.context.scene
    bones=list(rig.pose.bones)
    poses=[]
    tips=[]
    for f in range(count+1):
        scene.frame_set(f)
        poses.append([(b.rotation_quaternion.copy(), b.location.copy()) for b in bones])
        hand=rig.pose.bones['DEF-hand.'+blade.name[-1]]
        tips.append(hand.matrix @ hand.bone.matrix_local.inverted() @ Vector(blade['tipRest']))
    # Keep the actual fractional 30% and 48% source-frame boundaries fixed.
    def tip_at(x):
        i=min(count-1,int(x))
        return tips[i].lerp(tips[i+1],x-i)
    breaks=[0,.30*count,.48*count,count]
    schedules=[]
    for start,end in zip(breaks,breaks[1:]):
        grid=[start]+[f for f in range(math.floor(start)+1,math.ceil(end)) if start<f<end]+[end]
        distances=[(tip_at(b)-tip_at(a)).length for a,b in zip(grid,grid[1:])]
        baseline=.17*sum(distances)/(end-start)+.0001
        cumulative=[0.]
        for a,b,d in zip(grid,grid[1:],distances):
            cumulative.append(cumulative[-1]+d+baseline*(b-a))
        schedules.append((grid,cumulative))
    for f in range(count+1):
        section=min(2,bisect.bisect_right(breaks,f)-1)
        start,end=breaks[section:section+2]
        u=(f-start)/(end-start)
        if section!=1 and name!='finisher':
            u=.65*u+.35*smooth(u)
        if section==1:
            if name in ('chainhit','backstab'):
                u=.5+.5*math.tanh(4.3*(2*u-1))/math.tanh(4.3)
            else:
                u=.14*u+.86*(u**5*(126-420*u+540*u*u-315*u**3+70*u**4))
        grid,cumulative=schedules[section]
        d=u*cumulative[-1]
        j=max(0,min(len(grid)-2,bisect.bisect_right(cumulative,d)-1))
        pos=grid[j]+(grid[j+1]-grid[j])*(d-cumulative[j])/(cumulative[j+1]-cumulative[j])
        a=max(0,min(count-1,int(pos)))
        for k,b in enumerate(bones):
            if b.name.startswith('Scarf'):
                continue
            qa,pa=poses[a][k]
            qb,pb=poses[a+1][k]
            b.rotation_quaternion=qa.slerp(qb,pos-a)
            b.keyframe_insert(data_path='rotation_quaternion',frame=f,group=b.name)
            if b.name in ('root','DEF-hips'):
                b.location=pa.lerp(pb,pos-a)
                b.keyframe_insert(data_path='location',frame=f,group=b.name)


def weapon_pose(rig, parts, name, f, t, influence):
    """Rotate fist and dagger together, preserving the grip and guard position."""
    for side, obj in parts.items():
        hand = rig.pose.bones['DEF-hand.'+side]
        sign = 1 if side=='L' else -1
        current = hand.matrix.to_quaternion()
        rest = hand.bone.matrix_local.to_quaternion()
        axis = current @ rest.inverted() @ Vector(obj['edgeAxis'])
        # Independent blade planes leave the far-hand edge visible in guard.
        target = Vector((sign*.38, -.48 if side=='R' else -.72, -.63))
        weight = .78
        if name == 'run':
            weight = .25
        elif name == 'dodge':
            # Keep points outside the knees as the torso rotates upside down.
            chest=rig.pose.bones['DEF-spine.003']
            target=(chest.matrix.to_quaternion() @ chest.bone.matrix_local.to_quaternion().inverted()
                    @ Vector((sign*.78,.35,-.48)))
        elif name in ('light','chainhit','flurry','dashstab','backstab','cast','charge','dodge_c'):
            # Show the little-finger end of the grip in silhouette; the hand
            # and its rigidly attached blade rotate as one.
            if name in ('light','flurry'):
                u=smooth((t-.30)/.18)
                if name=='flurry':
                    beat,phase=flurry_beat(t)
                    u=smooth(min(1,phase+1))
                    if beat%3==1:u=1-u
                target=Vector((sign*(.88+.1*u),-.17+.28*u,-.24))
                if name=='light' and side=='R':
                    target=Vector((-.86+.18*u,.18+.50*u,-.15))
            elif name in ('backstab','chainhit') and side=='R':
                target=Vector((-.35,.20,-.85)) if name=='chainhit' else Vector((-.19,-.60,-.73))
            elif name=='dashstab' and side=='R':
                target=Vector((-.93,.34,-.12))
            elif name=='charge':
                target=Vector((sign*.70,-.60 if side=='L' else .25,-.25))
            else:
                target=Vector((sign*.78,.35,-.53))
            weight=.86 if name=='charge' else .98
        elif name=='finisher':
            target=axis
        if name=='dodge':
            radial=target.copy()
            raised=Vector((radial.x,radial.y,.025)).normalized()
            raised.z=.13
            w=smooth((t-.12)/.13)*smooth((.87-t)/.13)
            if side=='L':
                # When rolling off the elbow, carry the point past the cuff.
                elbow=rig.pose.bones['DEF-forearm.L']
                away=(hand.head-elbow.head).normalized()
                u=smooth((t-.47)/.07)*smooth((.64-t)/.07)
                raised=raised.lerp(away,u*.90)
            target=target.lerp(raised,w)
            weight+=w*(1-weight)
        neutral=Vector((sign*.38,-.48 if side=='R' else -.72,-.63))
        # At either seam the same fist orientation and both blades meet idle.
        if name not in ('idle','run'):
            target=neutral.lerp(target,influence)
            weight=.78+influence*(weight-.78)
        swing=IDENTITY.slerp(axis.rotation_difference(target.normalized()),weight)
        hand.rotation_quaternion=hand.rotation_quaternion @ current.inverted() @ swing @ current
        hand.keyframe_insert(data_path='rotation_quaternion',frame=f,group=hand.name)


def mirror_light(rig,data,act,count,joints,bases):
    scene=bpy.context.scene
    def select(clip):
        data.action=clip
        data.action_slot=clip.slots[0]
    select(bpy.data.actions['idle'])
    scene.frame_set(0)
    ready={b.name:b.rotation_quaternion.copy() for b in joints}
    hip=rig.pose.bones['DEF-hips']
    rest_hip=hip.location.copy()
    select(bpy.data.actions['light'])
    poses=[]
    for f in range(count+1):
        scene.frame_set(f)
        world={b.name:bases[b.name] @ b.rotation_quaternion @ bases[b.name].inverted() for b in joints}
        w=smooth((f/count)/.28)*smooth((1-f/count)/.38)
        rot={}
        for b in joints:
            n=b.name
            mirrored=(REFLECT @ world[alternate(n)].to_matrix() @ REFLECT).to_quaternion()
            target=bases[n].inverted() @ mirrored @ bases[n]
            # Fade from the common asymmetric guard into the mirrored strike.
            rot[n]=ready[n].slerp(target,w)
        pos=bases['DEF-hips'].inverted() @ (REFLECT @ (bases['DEF-hips'] @ hip.location))
        if f==0:
            delta=rest_hip-pos
        poses.append((rot,pos+delta*(1-w)))
    select(act)
    previous={}
    for f,(rot,pos) in enumerate(poses):
        for b in joints:
            q=rot[b.name]
            if b.name in previous:
                q.make_compatible(previous[b.name])
            b.rotation_quaternion=q
            b.keyframe_insert(data_path='rotation_quaternion',frame=f,group=b.name)
        previous=rot
        hip.location=pos
        hip.keyframe_insert(data_path='location',frame=f,group=hip.name)
        rig.pose.bones['root'].location=(0,0,0)
        rig.pose.bones['root'].keyframe_insert(data_path='location',frame=f,group='root')


def bake(rig,libraries,parts,source_name,correction,conform_floor):
    scene=bpy.context.scene
    data=rig.animation_data_create()
    joints=[b for b in rig.pose.bones if not b.name.startswith('Scarf')]
    bases={b.name:b.bone.matrix_local.to_quaternion() for b in joints}
    blades={o.name[-1]:o for o in parts if o.name.startswith('Blade')}
    for name,(lib,clip,count,keys) in CLIPS.items():
        src,actions,_=libraries[lib]
        source={b.name:src.pose.bones[source_name(b.name,lib)] for b in joints}
        inv_rest={n:p.bone.matrix_local.to_quaternion().inverted() for n,p in source.items()}
        scale=sum(rig.data.bones['DEF-'+n+'.R'].length for n in ('thigh','shin'))/sum(source['DEF-'+n+'.R'].bone.length for n in ('thigh','shin'))
        act=bpy.data.actions.new(name)
        act.use_fake_user=True
        data.action=act
        if name=='light2':
            act.slots.new('OBJECT',rig.name)
            mirror_light(rig,data,act,count,joints,bases)
            conform_floor(rig,parts,name,count)
            continue
        samples=[]
        for f in range(count+1):
            t=f/count
            action,pos,mirror=source_sample(name,clip,keys,t)
            src.animation_data.action=actions[action]
            src.animation_data.action_slot=actions[action].slots[0]
            scene.frame_set(int(pos),subframe=pos-int(pos))
            delta={n:p.matrix.to_quaternion() @ inv_rest[n] for n,p in source.items()}
            local={}
            for b in joints:
                n=b.name
                parent=delta[b.parent.name] if b.parent else IDENTITY
                local[n]=parent.inverted() @ delta[n] @ correction(name,n,pos/35.2 if name=='dodge' else t,source,delta)
            if mirror:
                local={n:(REFLECT @ local[alternate(n)].to_matrix() @ REFLECT).to_quaternion() for n in local}
            if name in ('light','chainhit','flurry','dashstab','backstab'):
                # Retain the step and elbow performance, temper the sword library's full turns.
                for n in ('root','DEF-hips','DEF-spine.001','DEF-spine.002','DEF-spine.003'):
                    local[n]=IDENTITY.slerp(local[n],.35 if name in ('light','flurry','chainhit') else .62)
            if name=='idle':
                local['root']=Quaternion((0,0,1),-.32) @ local['root']
            rot={n:bases[n].inverted() @ q @ bases[n] for n,q in local.items()}
            root=source['root']
            hip=source['DEF-hips']
            rest_relative=root.bone.matrix_local.inverted() @ hip.bone.head_local
            relative=root.matrix.inverted() @ hip.head
            offset=root.bone.matrix_local.to_3x3() @ (relative-rest_relative)*scale
            if mirror:
                offset.x=-offset.x
            # Keep all one-shots anchored to the controller's world origin.
            travel=Vector((0,0,0))
            if name=='dashstab':
                rot['DEF-hips']=neutral_rot['DEF-hips'].slerp(rot['DEF-hips'],.55)
            if name=='dodge':
                # Compress the extended dive and roll obliquely onto the back.
                offset.z-=.23*math.sin(math.pi*min(1,t/.56))**2
                tilt=math.radians(110)*smooth((t-.10)/.16)*smooth((.66-t)/.16)
                rot['root']=bases['root'].inverted() @ Quaternion((0,1,0),tilt) @ bases['root'] @ rot['root']
            if name=='idle' and f==0:
                neutral_offset=offset.copy()
            influence=1
            if name not in ('idle','run'):
                attack=name in ('light','light2','chainhit','flurry')
                entry=.27 if attack else .23
                exit_start=.64 if name=='cast' else .68 if attack else .76
                influence=smooth(t/entry)
                if name!='charge':
                    influence*=smooth((1-t)/(1-exit_start))
                if name=='flurry':
                    influence=smooth(t/.095)*smooth((.85-t)/.17)
                for n,q in rot.items():
                    strength=influence
                    if name in ('light','light2','chainhit') and n.startswith(('DEF-thigh','DEF-shin','DEF-foot','DEF-toe','DEF-hips')):
                        strength*=.36
                    if name=='cast' and (not n.endswith('.R') or n.startswith(('DEF-thigh','DEF-shin','DEF-foot','DEF-toe'))):
                        strength*=.22
                    rot[n]=neutral_rot[n].slerp(q,strength)
                offset=neutral_offset.lerp(offset,influence*(.22 if name=='cast' else .45 if attack else 1))
            samples.append((rot,bases['root'].inverted() @ travel,bases['DEF-hips'].inverted() @ offset,influence))
        previous={}
        for f,(rot,travel,offset,_) in enumerate(samples):
            for b in joints:
                q=rot[b.name]
                if b.name in previous:
                    q.make_compatible(previous[b.name])
                b.rotation_quaternion=q
                b.keyframe_insert(data_path='rotation_quaternion',frame=f,group=b.name)
            previous=rot
            for n,value in [('root',travel),('DEF-hips',offset)]:
                rig.pose.bones[n].location=value
                rig.pose.bones[n].keyframe_insert(data_path='location',frame=f,group=n)
        for f,(_,_,_,influence) in enumerate(samples):
            scene.frame_set(f)
            if name=='idle':
                narrow_guard(rig,f)
                if f==0:neutral_rot={b.name:b.rotation_quaternion.copy() for b in joints}
            if name=='dodge':
                # Bank around the pelvis. Pivoting at the ground root would
                # throw the pelvis almost a metre sideways during the dive.
                hip=rig.pose.bones['DEF-hips']
                basis=hip.parent.matrix @ hip.parent.bone.matrix_local.inverted() @ hip.bone.matrix_local
                authored_x=(bases['DEF-hips'] @ hip.location).x
                shift=Vector((.84*(authored_x-hip.head.x)*influence,0,0))
                hip.location+=basis.to_3x3().inverted() @ shift
                hip.keyframe_insert(data_path='location',frame=f,group=hip.name)
                bpy.context.view_layer.update()
                clear_support(rig,f,f/count)
                # Draw the tucked knee inside the right sleeve as the back passes down.
                w=smooth((f/count-.55)/.08)*smooth((.78-f/count)/.07)
                if w>0:
                    thigh=rig.pose.bones['DEF-thigh.R']
                    direction=rig.pose.bones['DEF-shin.R'].head-thigh.head
                    swing=direction.rotation_difference(direction+Vector((.07,-.05,0))*w)
                    turn_segment(thigh,swing,f)
            stage_body(rig,name,f,f/count,influence)
            fit_reach(rig,name,f,f/count,influence)
            weapon_pose(rig,blades,name,f,f/count,influence)
        if name=='flurry':
            join_flurry_beats(rig,count)
        if name in ('light','light2','finisher','dashstab','backstab','chainhit'):
            redistribute_swing(rig,blades['L' if name=='light2' else 'R'],count,name)
        conform_floor(rig,parts,name,count)
    # Apply the fitted cuff clearance after both mirrored actions are baked.
    for name in ('dodge','light','light2','finisher','flurry'):
        if name not in CLIPS:continue
        data.action=bpy.data.actions[name]
        data.action_slot=data.action.slots[0]
        shoulder_clearance(rig,name,CLIPS[name][2])
    data.action=bpy.data.actions['idle']
    data.action_slot=data.action.slots[0]
    scene.frame_set(0)
