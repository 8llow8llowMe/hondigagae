"""공유 카드(app/opengraph-image.png)의 제주 풍경을 렌더한다 (브랜드에셋-세부명세 B6-1).

실행: pip install bpy==5.2.6 && python og-scene.py <출력 경로 앞부분> 100 72
`_bg.png`(뒤 풍경)와 `_fg.png`(강아지 앞의 풀)가 나온다. 그 사이에 강아지, 맨 위에 글자를 얹는다.
"""
import bpy, math, random, sys
from mathutils import Vector, noise
OUT, SCALE, SPP = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene; C=S.collection
def lin(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c)+(1,)
def mat(name,h,rough=.75,sss=0,emit=0,vary=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=lin(h); b.inputs['Roughness'].default_value=rough
    b.inputs['Specular IOR Level'].default_value=.25
    if sss: b.inputs['Subsurface Weight'].default_value=sss; b.inputs['Subsurface Radius'].default_value=(.08,.06,.04)
    if emit: b.inputs['Emission Color'].default_value=lin(h); b.inputs['Emission Strength'].default_value=emit
    if vary:
        o=nt.nodes.new('ShaderNodeObjectInfo'); hs=nt.nodes.new('ShaderNodeHueSaturation'); mr=nt.nodes.new('ShaderNodeMapRange')
        mr.inputs['To Min'].default_value=1-vary; mr.inputs['To Max'].default_value=1+vary
        nt.links.new(o.outputs['Random'],mr.inputs['Value']); nt.links.new(mr.outputs['Result'],hs.inputs['Value'])
        hs.inputs['Color'].default_value=lin(h); nt.links.new(hs.outputs['Color'],b.inputs['Base Color'])
    return m
def obj(name,me,m=None,loc=(0,0,0),rot=(0,0,0),sc=(1,1,1),fg=False):
    o=bpy.data.objects.new(name,me); C.objects.link(o); o.location=loc; o.rotation_euler=rot
    o.scale=(sc,)*3 if isinstance(sc,(int,float)) else sc
    if m and not me.materials: me.materials.append(m)
    if fg: o['fg']=1
    return o
def prim(fn,smooth=True,**k):
    fn(**k); o=bpy.context.active_object; me=o.data; bpy.data.objects.remove(o)
    if smooth:
        for p in me.polygons: p.use_smooth=True
    return me
P=bpy.ops.mesh
def ico(sub,disp=0,seed=0,freq=1.3):
    me=prim(P.primitive_ico_sphere_add,subdivisions=sub,radius=1)
    for v in me.vertices:
        if disp: v.co*=1+disp*noise.noise(v.co*freq+Vector((seed*9.1,seed*3.7,0)))
    return me
# ---- 재질
G=mat('grass','#8DB86A',.9); BL=mat('blade','#7FB05C',.8,vary=.16); PATH=mat('path','#EBD3A6',.95)
SEA=mat('sea','#5FC3CC',.28); SEA2=mat('foam','#F4FBFA',.6); HAL=mat('halla','#7FA99B',1); HAL2=mat('oreum','#9CC088',1)
ROCK=mat('basalt','#74777A',.95,vary=.3); CL=mat('cloud','#FFFFFF',1,sss=0,emit=.28)
YEL=mat('canola','#FFD23E',.6,vary=.08); STEM=mat('stem','#6FA04C',.8); LEAF=mat('leaf','#3F8A5B',.6,vary=.2)
OR=mat('tangerine','#FF9430',.4); TR=mat('trunk','#8A6646',.9)
# ---- 땅
def gz(x,y): return .05*noise.noise(Vector((x*.7,y*.7,3)))*min(1,abs(y+.0)/.8+.15) + (.0 if y<3 else -.02*(y-3)**1.4)
def pathc(y): return .50+.35*math.sin(y*.5+.2)+.10*y
import bmesh
def ground():
    bm=bmesh.new(); nx,ny=160,150; V=[]
    for j in range(ny):
        y=-5+ (j/(ny-1))*13
        V.append([bm.verts.new((-7+14*i/(nx-1),y,gz(-7+14*i/(nx-1),y))) for i in range(nx)])
    for j in range(ny-1):
        for i in range(nx-1): bm.faces.new((V[j][i],V[j][i+1],V[j+1][i+1],V[j+1][i]))
    me=bpy.data.meshes.new('g'); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth=True
    me.materials.append(G); return obj('ground',me)
ground()
# 바다
me=prim(P.primitive_plane_add,smooth=False,size=1); o=obj('sea',me,SEA,(0,205,-.62),sc=(600,400,1))
nt=SEA.node_tree; n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=900; b=nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value=.12
nt.links.new(n.outputs[0],b.inputs['Height']); nt.links.new(b.outputs[0],nt.nodes['Principled BSDF'].inputs['Normal'])
# 한라산 · 오름
def hill(cx,cy,w,h,m,crater=0,seed=0,base=-.7):
    bm=bmesh.new(); n,r=96,40; rings=[]
    for j in range(r+1):
        t=j/r; prof=(math.exp(-(t*1.9)**2)-math.exp(-3.61))/(1-math.exp(-3.61))
        if crater and t<.16: prof-=crater*(1-t/.16)
        ring=[]
        for i in range(n):
            a=2*math.pi*i/n; q=Vector((math.cos(a)*t*3,math.sin(a)*t*3,seed*5))
            ring.append(bm.verts.new((math.cos(a)*t*w,math.sin(a)*t*w*.6,h*(prof+.07*noise.noise(q*1.3)*(1-t)))))
        rings.append(ring)
    for j in range(r):
        for i in range(n): bm.faces.new((rings[j][i],rings[j][(i+1)%n],rings[j+1][(i+1)%n],rings[j+1][i])) if j else bm.faces.new((rings[0][i],rings[0][(i+1)%n],rings[1][(i+1)%n],rings[1][i]))
    me=bpy.data.meshes.new('h'); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth=True
    obj('hill',me,m,(cx,cy,base))
hill(12,95,29,12.2,HAL,.09,1); hill(-14,70,13,2.5,HAL2,.12,2); hill(-3,78,10,1.9,HAL2,0,3); hill(25,62,12,2.7,HAL2,.1,5)
# 구름
sp=ico(4)
def cloud(x,y,z,s):
    for dx,dz,r in ((-1.5,-.05,.55),(-.8,.22,.8),(.05,.42,1),(.95,.18,.78),(1.6,-.08,.5),(.4,-.1,.8),(-.4,-.1,.75)):
        obj('c',sp,CL,(x+dx*s,y+random.uniform(-.3,.3)*s,z+dz*s),sc=(r*s,r*s*.7,r*s*.78)).visible_shadow=False
cloud(8.4,66,9.7,.62); cloud(-.4,66,7.7,.95)
# 밭담
rocks=[ico(3,.55,i,1.2) for i in range(8)]
def wall(x0,x1,y,rows,s=.092):
    for r in range(rows):
        x=x0+random.uniform(0,.14)+r*.02
        while x<x1:
            w=s*random.uniform(.85,1.35)
            obj('r',random.choice(rocks),ROCK,(x+w,y+random.uniform(-.03,.03),gz(x,y)+s*.75+r*s*1.45),[random.uniform(0,6) for _ in range(3)],(w,s*.95,s*random.uniform(.85,1.05)))
            x+=w*1.72
wall(-4.6,.2,2.3,4); wall(1.7,4.6,2.3,4)
# 풀 · 유채
bl=prim(P.primitive_cone_add,vertices=5,radius1=.012,radius2=.001,depth=.11)
for v in bl.vertices: v.co.z+=.055; v.co.x+=v.co.z**2*2.2
n=0
while n<27000:
    y=-3.6+ (random.random()**1.2)*6.4; x=random.uniform(-3.4,3.6)
    d=abs(x-pathc(y)); w=.44+.05*noise.noise(Vector((x*2,y*2,0)))
    if d<w: continue
    n+=1
    obj('b',bl,BL,(x,y,gz(x,y)-.005),(random.uniform(-.25,.25),random.uniform(-.2,.2),random.uniform(0,6.3)),random.uniform(.45,.95),fg=y<-.35)
# 길: 땅보다 살짝 위의 띠
bm=bmesh.new(); prev=None
for j in range(130):
    y=-5+j*.085; c=pathc(y); row=[]
    for k in range(17):
        t=k/8-1; e=.46+.05*noise.noise(Vector((t*3,y*2,1))); x=c+t*e
        row.append(bm.verts.new((x,y,gz(x,y)+.014*(1-t**4)-.004)))
    if prev:
        for k in range(16): bm.faces.new((prev[k],prev[k+1],row[k+1],row[k]))
    prev=row
me=bpy.data.meshes.new('p'); bm.to_mesh(me); bm.free()
for p in me.polygons: p.use_smooth=True
obj('path',me,PATH)
st=prim(P.primitive_cylinder_add,vertices=6,radius=.007,depth=1)
for v in st.vertices: v.co.z+=.5
fl=ico(2)
def flower(x,y,h,fg):
    z=gz(x,y); obj('s',st,STEM,(x,y,z),sc=(1,1,h),fg=fg)
    for i in range(9):
        a=i*2.4; r=.032*math.sqrt(i/9); obj('f',fl,YEL,(x+math.cos(a)*r,y+math.sin(a)*r,z+h+.03-i*.006),sc=random.uniform(.014,.021),fg=fg)
def patch(n,xr,yr,hr):
    k=0
    while k<n:
        x=random.uniform(*xr); y=random.uniform(*yr)
        if abs(x-pathc(y))<.56: continue
        flower(x,y,random.uniform(*hr),y<-.35); k+=1
patch(330,(-3.4,.4),(.9,2.1),(.16,.30)); patch(170,(1.0,3.6),(.9,2.1),(.16,.30))
patch(46,(-2.2,-.75),(-1.7,-.9),(.10,.19)); patch(34,(1.1,2.0),(-1.6,-.6),(.12,.22))
spL=sp.copy(); spL.materials.clear(); spO=spL.copy(); spD=spL.copy()
# 귤나무
lf=ico(2,.0)
def tree(x,y,s):
    z=gz(x,y); obj('t',st,TR,(x,y,z),sc=(9*s,9*s,.55*s))
    cs=[(0,0,.95,.42),(-.28,.05,.8,.3),(.3,0,.82,.3),(.05,-.12,.72,.32),(0,.1,1.2,.28)]
    for cx,cy,cz,r in cs:
        obj('core',spL,LEAF,(x+cx*s,y+cy*s,z+cz*s),sc=r*s*.93)
        for i in range(330):
            u=Vector([random.gauss(0,1) for _ in range(3)]).normalized(); p=Vector((cx,cy,cz))+u*r*.97
            q=u.to_track_quat('Z','Y').to_euler(); obj('l',lf,LEAF,(x+p.x*s,y+p.y*s,z+p.z*s),(q.x+random.uniform(-.6,.6),q.y+random.uniform(-.6,.6),random.uniform(0,6)),(.062*s,.034*s,.012*s))
        for i in range(5):
            u=Vector((random.uniform(-.9,.9),-1,random.uniform(-.6,.7))).normalized(); p=Vector((cx,cy,cz))+u*r*1.03
            obj('o',spO,OR,(x+p.x*s,y+p.y*s,z+p.z*s),sc=.058*s)
tree(2.02,1.7,.98); tree(-4.1,3.2,.9)
# ---- 강아지 그림자용 대역 (카메라에는 안 보인다)
PX=.60
def proxy(loc,sc):
    o=obj('dogproxy',spD,None,loc,sc=sc); o.visible_camera=False; o.visible_glossy=False
for x,y in ((-.22,-.07),(-.10,.09),(.15,-.07),(.27,.07)): proxy((PX+x,y,.17),(.07,.07,.19))
proxy((PX+.02,0,.40),(.34,.19,.2)); proxy((PX+.2,0,.74),(.2,.17,.2)); proxy((PX+.2,0,.97),(.07,.03,.13))
# ---- 빛 · 하늘
sun=bpy.data.lights.new('sun','SUN'); sun.energy=3.1; sun.angle=.12; sun.color=(1,.93,.82); so=bpy.data.objects.new('sun',sun); C.objects.link(so); so.rotation_euler=(math.radians(20),math.radians(-20),0)
W=bpy.data.worlds.new('w'); S.world=W; W.use_nodes=True; nt=W.node_tree; bg=nt.nodes['Background']; bg.inputs['Strength'].default_value=.62
bg2=nt.nodes.new('ShaderNodeBackground'); tc=nt.nodes.new('ShaderNodeTexCoord'); sx=nt.nodes.new('ShaderNodeSeparateXYZ'); r=nt.nodes.new('ShaderNodeValToRGB'); mx=nt.nodes.new('ShaderNodeMixShader'); lp=nt.nodes.new('ShaderNodeLightPath')
bg.inputs['Color'].default_value=lin('#D9ECF7')
e=r.color_ramp.elements; e[0].position=.42; e[0].color=lin('#FFF1DC'); e[1].position=1; e[1].color=lin('#9FD6EE'); m=e.new(.66); m.color=lin('#D3EEF6')
nt.links.new(tc.outputs['Window'],sx.inputs[0]); nt.links.new(sx.outputs['Y'],r.inputs[0]); nt.links.new(r.outputs[0],bg2.inputs[0])
nt.links.new(lp.outputs['Is Camera Ray'],mx.inputs[0]); nt.links.new(bg.outputs[0],mx.inputs[1]); nt.links.new(bg2.outputs[0],mx.inputs[2]); nt.links.new(mx.outputs[0],nt.nodes['World Output'].inputs[0])
# ---- 카메라
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); C.objects.link(co); S.camera=co
H=1.73; D=6.2; ZC=.37; cam.lens=36*D/(H*1200/630); co.location=(0,-D,ZC); co.rotation_euler=(math.pi/2,0,0); cam.shift_y=(.56-ZC)/(H*1200/630); cam.clip_end=900
cam.dof.use_dof=True; cam.dof.focus_distance=D; cam.dof.aperture_fstop=2.0
# ---- 렌더
S.render.engine='CYCLES'; S.cycles.samples=SPP; S.cycles.use_denoising=True; S.cycles.max_bounces=5
S.render.resolution_x,S.render.resolution_y=1200,630; S.render.resolution_percentage=SCALE
S.view_settings.view_transform='Standard'; S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'
S.render.filepath=OUT+'_bg.png'; bpy.ops.render.render(write_still=True)
for o in C.objects:
    if o.type=='MESH' and not o.get('fg'): o.visible_camera=False
S.render.film_transparent=True; S.render.filepath=OUT+'_fg.png'; bpy.ops.render.render(write_still=True)
