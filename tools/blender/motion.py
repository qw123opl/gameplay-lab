"""Hand-authored wrist, edge, pelvis and foot targets, baked as local FK on export."""
from math import sin, cos, pi, tau, radians, sqrt
import bpy
from array import array
from mathutils import Vector, Quaternion, Euler

V=Vector
IDENTITY=Quaternion()
ACTIONS=('idle','run','dodge','light','light2','finisher','flurry','dashstab','backstab','chainhit','cast','charge','hurt')
# Wrist relative to shoulder (out, forward, height); edge yaw outwards and elevation.
GUARD=(.34,.29,-.19,145,24)
LEFT=(.34,.12,-.24,68,18)
# (pelvis drop, forward shift, shoulder yaw, forward lean, right wrist, left wrist)
READY=(.057,.006,5,7,GUARD,LEFT)
CUT_BACK=(.13,-.055,-32,1,(.26,-.20,-.17,70,12),(.12,.23,-.37,50,-28))
CUT_END=(.10,.15,44,18,(-.10,.57,-.095,139,-24),(.26,.025,-.42,69,-25))
LEFT_BACK=(.17,-.045,30,12,(.12,.23,-.37,48,-35),(.32,.065,-.40,63,-41))
LEFT_END=(.075,.13,-49,3,(.23,.02,-.45,59,-24),(.04,.50,.10,139,8))
HEAVY_BACK=(.24,-.19,-72,-10,(.30,-.13,.14,65,48),(.19,.22,-.18,88,-38))
HEAVY_END=(.245,.30,86,33,(.19,.49,-.29,129,-43),(.31,-.18,-.22,72,19))
STAB_BACK=(.20,-.095,-25,13,(.21,.09,-.34,54,-27),(.18,.27,-.23,81,-26))
STAB_END=(.21,.25,38,29,(.025,.59,-.10,153,-30),(.32,-.14,-.31,71,16))
HIGH_BACK=(.16,-.115,-35,2,(.25,.10,.18,97,47),(.15,.24,-.30,38,-32))
HIGH_END=(.24,.30,48,37,(.06,.54,-.28,144,-62),(.32,-.18,-.28,65,24))
CHAIN_BACK=(.12,-.065,-29,10,(.18,.10,-.27,56,-17),(.18,.27,-.29,35,-20))
CHAIN_END=(.11,.15,37,22,(.04,.56,-.11,144,-25),(.29,.015,-.36,70,18))


def blend(a,b,t):
    return tuple(blend(x,y,t) for x,y in zip(a,b)) if isinstance(a,tuple) else a+(b-a)*t


def smooth(t):
    t=max(0,min(1,t)); return t*t*(3-2*t)


def curve(keys,t):
    for (p,a),(q,b) in zip(keys,keys[1:]):
        if t<=q: return blend(a,b,smooth((t-p)/(q-p)))
    return keys[-1][1]


def rotate(x=0,y=0,z=0):
    return Euler(tuple(map(radians,(x,y,z))),'XYZ').to_quaternion()


def two_link(a,b,c,target,pole):
    l1=(b-a).length; l2=(c-b).length; delta=target-a; direction=delta.normalized()
    dist=max(abs(l1-l2)+.0001,min(l1+l2-.0001,delta.length)); along=(l1*l1-l2*l2+dist*dist)/(2*dist)
    cross=(pole-direction*pole.dot(direction)).normalized(); joint=a+direction*along+cross*sqrt(max(0,l1*l1-along*along))
    return (b-a).rotation_difference(joint-a),(c-b).rotation_difference(a+direction*dist-joint)


def pose(rig,name,t,frame,previous):
    pb=rig.pose.bones; data=rig.data.bones; rots={}; shift=V((0,0,0)); roll=0; swing=0; heel=0
    coords={k:V((s*.21,-.085 if k=='R' else .09,.13)) for k,s in [('R',-1),('L',1)]}
    p=READY
    if name in ('light','light2','finisher','dashstab','backstab','chainhit'):
        wind,finish={'light':(CUT_BACK,CUT_END),'light2':(LEFT_BACK,LEFT_END),'finisher':(HEAVY_BACK,HEAVY_END),'dashstab':(STAB_BACK,STAB_END),'backstab':(HIGH_BACK,HIGH_END),'chainhit':(CHAIN_BACK,CHAIN_END)}[name]
        # The backstab lands on the first contact frame and holds its extension in hit-stop.
        start,end=(.299,.326) if name=='backstab' else (.353,.412)
        p=curve([(0,READY),(.27,wind),(start,wind),(end,finish),(.48,finish),(1,READY)],t)
        # Set the lead foot before loading it. The back heel releases while the
        # game root stays where combat placed it. Recovery draws the lead leg back.
        step=curve([(0,0),(.12,.03),(.32,1),(.54,1),(1,0)],t)
        lead='L' if name=='light2' else 'R'
        reach={'backstab':.49,'finisher':.42,'dashstab':.36}.get(name,.15)
        coords[lead].y-=reach*step
        coords[lead].z+=.12*sin(pi*step)
        loading=curve([(0,0),(.27,-.58),(start,-.58),(end,1),(.52,1),(1,0)],t)
        lateral=.19 if name=='finisher' else .095 if name=='backstab' else .044
        shift.x+=(-1 if lead=='R' else 1)*lateral*loading
        if name in ('finisher','backstab','dashstab'):
            heel=(32 if name=='backstab' else 23)*max(0,loading)
        swing=(26 if name in ('finisher','backstab') else 15)*step
    elif name=='flurry':
        # Canonical contact instants at 12, 22, ... 62 percent. Runtime maps the actual su/gap here.
        keys=[(0,READY),(.077,CUT_BACK)]
        for i in range(6):
            contact=.12+i*.10; end=LEFT_END if i%2 else CUT_END
            keys.extend([(contact,end),(contact+.036,end)])
            if i<5: keys.append((contact+.069,LEFT_BACK if i%2==0 else CUT_BACK))
        p=curve(keys+[(1,READY)],t); swing=18*sin(t*tau*5)*sin(pi*t)
    elif name=='run':
        cycle=sin(t*tau); p=(.16+.042*cos(t*tau*2),.045,cycle*16,19,(.17,.19-cycle*.22,-.33+cycle*.09,48,-27),(.17,.19+cycle*.22,-.33-cycle*.09,48,-27))
        for k,phase in [('R',t),('L',(t+.5)%1)]:
            u=phase%1
            # Planted foot travels linearly backwards relative to the root; swing clears the ground.
            coords[k].y=-.34+1.36*u if u<.5 else .34-.68*smooth(2*u-1)
            coords[k].z+=0 if u<.5 else .20*sin((2*u-1)*pi)
        swing=10+12*cycle
    elif name=='idle':
        breath=(1-cos(t*tau))*.5; p=blend(READY,(.069,.013,7,9,(.35,.30,-.18,147,26),(.35,.13,-.23,66,20)),breath); swing=4*sin(t*tau)
    elif name=='dodge':
        tuck=sin(pi*t)**.8; p=blend(READY,(.33,-.01,8,24,(.12,.23,-.22,102,-27),(.12,.27,-.23,105,-27)),tuck)
        roll=360*smooth(t); shift.z=.13*tuck; coords['R'].z+=.30*tuck; coords['L'].z+=.22*tuck; swing=55*tuck
    elif name=='charge':
        p=blend(READY,HEAVY_BACK,smooth(t*2)); swing=13*sin(pi*t)
    elif name=='hurt':
        p=curve([(0,READY),(.18,(.10,-.10,-19,-24,(.26,.20,-.18,73,49),(.25,.12,-.12,82,54))),(1,READY)],t)
    elif name=='cast':
        p=curve([(0,READY),(.27,(.16,-.03,20,9,(.12,.24,.02,128,8),(.06,.22,-.20,100,-22))),(.52,(.21,.05,-20,25,(.40,.30,-.41,68,-24),(.24,.32,-.40,47,-9))),(1,READY)],t); swing=18*sin(pi*t)
    drop,advance,twist,lean,right,left=p
    turn=rotate(0,0,.39*twist)
    tumble=rotate(roll,0,0)
    pelvis=tumble@turn
    chest=tumble@rotate(lean,0,twist)
    shift+=V((.018*sin(t*tau) if name=='run' else 0,-advance,-drop))
    rots.update(Hips=pelvis,Chest=chest,Hood=chest@rotate(-lean*.49,0,-twist*.46))
    # Absolute orientations in upper-back space: a gust lifts the tail backwards;
    # a small left bank biases even the returning hem away from the sheath mouth.
    for i in range(4):
        lift=max(0,swing)*(.72+.34*i)
        curl=(7+i*4)*sin(2*pi*t-.72*i)*sin(pi*t)
        lift+=curl
        if name=='run': lift=24+10*i+(7+i*4)*sin(t*tau-.90*i)
        if name=='dodge': lift=swing*(1.45-.42*i)
        bank=-4-i*2
        if name=='idle':
            bank-=4+2*i
            lift+=3+i*2
        rots['Scarf'+str(i+1)]=chest@rotate(lift,bank,3*i*sin(t*tau-.6*i))
    for k,s,hand in [('R',-1,right),('L',1,left)]:
        def head(n): return data[n+k].head_local.copy()
        a,b,c=[head(n) for n in ('Upper','Fore','Hand')]; x,y,z,yaw,elev=hand
        upper,fore=two_link(a,b,c,a+V((s*x,-y,z)),V((s*.85,.45,-.65)))
        rots['Upper'+k]=chest@upper; rots['Fore'+k]=chest@fore; rots['Hand'+k]=chest@rotate(0,0,-s*yaw)@rotate(elev+33.16,0,0)@rotate(0,0,s*27.0)
        a,b,c=[head(n) for n in ('Thigh','Shin','Foot')]
        foot=rotate(0,0,twist*.18)
        if heel and k=='L':
            # Roll the heel forward about the toe contact in the rear shoe.
            toe=V((0,-.19,-.097))
            rock=rotate(heel,0,0)
            coords[k]+=foot@(toe-rock@toe)
            foot=foot@rock
        pivot=data['Hips'].head_local
        hip_offset=pivot+turn@(a-pivot)-a
        thigh,shin=two_link(a,b,c,coords[k]-shift-hip_offset,V((s*.1,-1,.02)))
        rots['Thigh'+k]=tumble@thigh; rots['Shin'+k]=tumble@shin; rots['Foot'+k]=tumble@foot
    for key,total in rots.items():
        bone=pb[key]; basis=data[key].matrix_local.to_quaternion(); parent=rots[bone.parent.name] if bone.parent else IDENTITY
        local=basis.inverted()@parent.inverted()@total@basis
        if key in previous: local.make_compatible(previous[key])
        previous[key]=local.copy(); bone.rotation_quaternion=local; bone.keyframe_insert(data_path='rotation_quaternion',frame=frame,group=key)
    pb['Hips'].location=data['Hips'].matrix_local.to_quaternion().inverted()@shift
    pb['Hips'].keyframe_insert(data_path='location',frame=frame,group='Hips')



def ground_roll(rig):
    # Bake the root arc around the tucked silhouette. The hat brim reaches the ground
    # before the head; a hip-centred rotation alone would put it below the arena.
    deps=bpy.context.evaluated_depsgraph_get()
    sole=rig.pose.bones['Hips']
    up=rig.data.bones['Hips'].matrix_local.to_quaternion().inverted()@V((0,0,1))
    parts=[(o,array('f',[0])*(len(o.data.vertices)*3)) for o in rig.children if o.type=='MESH']
    corrections=[]
    for frame in range(101):
        bpy.context.scene.frame_set(frame)
        lowest=1.
        for obj,positions in parts:
            obj.evaluated_get(deps).data.vertices.foreach_get('co',positions)
            lowest=min(lowest,min(positions[2::3]))
        corrections.append(sole.location.copy()+up*max(0,.025-lowest))
    for frame,translation in enumerate(corrections):
        sole.location=translation; sole.keyframe_insert(data_path='location',frame=frame,group='Hips')

def animate(rig):
    anim=rig.animation_data_create()
    for name in ACTIONS:
        act=bpy.data.actions.new(name); anim.action=act; act.use_fake_user=True; previous={}
        for frame in range(101): pose(rig,name,frame/100,frame,previous)
        if name=='dodge': ground_roll(rig)
    anim.action=bpy.data.actions['idle']; bpy.context.scene.frame_set(0)
