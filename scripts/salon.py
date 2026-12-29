"""Metric club chair and leaded glass ceiling fixture. Blender 5.2, background only."""
from pathlib import Path
from math import sin, cos, pi, tau, exp, sqrt, copysign
from mathutils import Vector
import bpy
import runpy

ROOT = Path(__file__).resolve().parents[1]
assert bpy.app.background
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
bpy.context.preferences.filepaths.save_version = 0


def assembly(name, location):
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_size = .04
    scene.collection.objects.link(obj)
    obj.location = location
    return obj


def finish(name, color, rough=.45, metal=0, glow=None):
    m = bpy.data.materials.new(name)
    node = m.node_tree.nodes.get("Principled BSDF").inputs
    node["Base Color"].default_value = (*color, 1)
    node["Roughness"].default_value = rough
    node["Metallic"].default_value = metal
    if glow:
        node["Emission Color"].default_value = (*glow, 1)
        node["Emission Strength"].default_value = 1
    return m


# Runtime binds the existing packed Walnut and Hide maps. Keep editable PBR
# factors here so the two GLBs never download separate copies of those maps.
hide = finish("Oxblood", (.212, .044, .021), .41)
welt = finish("Cordovan", (.091, .016, .009), .44)
wood = finish("Carved walnut", (.155, .048, .017), .33)
brass = finish("Antique brass", (.76, .38, .094), .33, .82)
lead = finish("Patina", (.045,.026,.012), .4,.64)
cream = finish("Alabaster", (.34,.21,.087), .36, 0, (1,.61,.228))
amber = finish("Honey", (.37,.12,.015), .4, 0, (.76,.25,.035))
jade = finish("Malachite", (.012,.091,.058), .31, 0, (.014,.19,.105))
parent = assembly("ClubChair", (0,0,0))


def grid(name, mat, nx, ny, point, repeat=(1,1), wrap=False, flip=False, smooth=True):
    """Parametric patches with a continuous first UV and local lightmap chart."""
    verts, colors, faces, uv, atlas = [], [], [], [], []
    stride = nx if wrap else nx+1
    for j in range(ny+1):
        for i in range(stride):
            p = point(i/nx, j/ny)
            verts.append(p[:3])
            ao = p[3] if len(p)>3 else 1.
            colors.extend((ao,ao,ao,1.))
    for j in range(ny):
        for i in range(nx):
            corners = [(i,j),(i+1,j),(i+1,j+1),(i,j+1)]
            if flip:
                corners.reverse()
            faces.append([y*stride+x%stride for x,y in corners])
            for x,y in corners:
                uv.extend((x/nx*repeat[0], y/ny*repeat[1]))
                atlas.extend((.01+.98*x/nx,.01+.98*y/ny))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    mesh.materials.append(mat)
    assert not mesh.validate(), name
    for label, data in [("Grain", uv),("Lightmap", atlas)]:
        mesh.uv_layers.new(name=label).data.foreach_set("uv",data)
    mesh.uv_layers.active_index = 0
    attr = mesh.color_attributes.new(name="Occlusion",type="FLOAT_COLOR",domain="POINT")
    attr.data.foreach_set("color", colors)
    for poly in mesh.polygons:
        poly.use_smooth = smooth
    ob = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(ob)
    ob.parent = parent
    return ob


def lathe(name, mat, section, x=0, y=0, n=20, flute=0):
    # Section travels from bottom to top.
    def vertex(u,v):
        r,z = section[round(v*(len(section)-1))]
        r *= 1+flute*cos(8*tau*u)
        return x+r*cos(tau*u), y+r*sin(tau*u), z
    ob = grid(name,mat,n,len(section)-1,vertex,(1,2),True)
    if name == "Frosted diffuser":
        # Planar projection keeps the cloudy glass continuous at the centre.
        mesh = ob.data
        for loop in mesh.loops:
            p = mesh.vertices[loop.vertex_index].co
            mesh.uv_layers["Grain"].data[loop.index].uv = (.5+p.x/.65, .5+p.y/.65)
    return ob


def oval(name, mat, center, size, power=1., n=12, m=7, sag=0):
    def signed(x):
        return copysign(abs(x)**power,x)
    def vertex(u,v):
        a,b = tau*u, (v-.5)*(pi-.0001)
        x,y,z = signed(cos(a)*cos(b)),signed(sin(a)*cos(b)),signed(sin(b))
        z -= sag*max(0,z)*exp(-3*(x*x+y*y))
        return (center[0]+size[0]*x,center[1]+size[1]*y,center[2]+size[2]*z,
                .68+.32*max(0,1-z*z) if power==1 else .83+.17*z)
    return grid(name,mat,n,m,vertex,(4,2),True)


def piping(name, mat, path, r, n, axis=(0,1,0), sides=8):
    # Sweep in a frame perpendicular to the local tangent.
    frames = []
    for i in range(n+1):
        t = i/n
        tangent = (Vector(path(t+.0001))-Vector(path(t-.0001))).normalized()
        s = tangent.cross(Vector(axis)).normalized()
        frames.append((Vector(path(t)),s,tangent.cross(s)))
    def cross(u,v):
        p,s,h = frames[round(v*n)]
        return tuple(p+r*(cos(tau*u)*s+sin(tau*u)*h))
    grid(name,mat,sides,n,cross,(.3,5),True)


# Swept back with a high arched crest, recessed intersections and compressed folds.
def back(x, z, reverse=False):
    top = 1.105 - .063*x*x + .012*cos(x*pi)
    xx = x*(.303-.023*z**8-.016*(1-z)**3)
    zz = .338+z*(top-.338)
    y = -.035+.09*z-.095*x*x
    if reverse:
        return xx,y+.058,zz
    a,b = sin(pi*(2.5*x+4*z)),sin(pi*(2.5*x-4*z))
    seam = abs(a*b)**.48
    well = exp(-4.5*(a*a+b*b))
    distance = min(1-abs(x), 2*z, 2*(1-z))
    edge = exp(-distance*22)
    wrinkle = .0015*cos(z*163+x*89)*exp(-seam*4)
    # The perimeter is pulled straight by the wood rail, not by the buttons.
    y += (.022*well - .029*seam + wrinkle)*(1-edge) - .006*edge
    return xx,y,zz,max(.16,.53+.47*seam-.28*well-.14*edge)


grid("Deep buttoned back",hide,90,80,lambda u,v:back(2*u-1,v),(2.5,3))
grid("Outer leather shell",welt,20,14,lambda u,v:back(2*u-1,v,True),(3,4),flip=True)
for i in range(-4,5):
    for j in range(1,8):
        if (i+j)%2: continue
        x,y,z,_ = back(i/5,j/8)
        oval("Covered button",welt,(x,y-.007,z),(.012,.011,.012),n=8,m=5)


def border(t, rear=False):
    side = int((t%1)*4)
    d = t*4%1
    x,z = [(-1+2*d,0),(1,d),(1-2*d,1),(-1,1-d)][side]
    return back(x,z,rear)[:3]


def boxing(u,v):
    front, rear = Vector(border(u)),Vector(border(u,True))
    return tuple(front.lerp(rear,v))


grid("Back gusset",welt,144,2,boxing,(7,.4),True)
for name,material,r,dy in [("Carved crest",wood,.025,.007),
                            ("Rolled perimeter",hide,.014,-.016),
                            ("Brass filet",brass,.003,-.030)]:
    def path(t):
        x,y,z=border(t)
        return x,y+dy,z
    piping(name,material,path,r,160)
for k in range(21,80):
    x,y,z = border(k/80)
    oval("Nail head",brass,(x,y-.031,z),(.005,.004,.005),n=6,m=4)

# Boxed seat, depressed centre and two welts where the border is sewn.
oval("Rail frame",wood,(0,-.221,.309),(.298,.268,.046),.24,40,12)
oval("Seat pad",hide,(0,-.23,.398),(.273,.244,.071),.43,48,20,.17)
for height in [.354,.438]:
    def loop(t):
        def shape(v):
            return copysign(abs(v)**.43,v)
        return .271*shape(cos(t*tau)), -.23+.241*shape(sin(t*tau)),height
    piping("Seat cord",welt,loop,.0034,72,(0,0,1),6)

for sign in (-1,1):
    # Low rolled arms fit below the apron, tapering toward the player's knees.
    x = sign*.288
    oval("Wing",welt,(x,-.207,.446),(.049,.245,.147),.46,28,14)
    oval("Roll",hide,(x,-.219,.564),(.058,.245,.063),.7,32,16)
    def roll(t):
        return x+.047*cos(t*tau),-.441,.563+.052*sin(t*tau)
    piping("Roll welt",welt,roll,.004,32)
    for j in range(9):
        oval("Arm tack",brass,(x,-.449,.512-.017*j),(.004,.004,.004),n=6,m=4)
    for y in (-.414,-.016):
        lathe("Reeded leg",wood,[(.018,.018),(.019,.039),(.016,.046),(.014,.06),
            (.024,.161),(.03,.19),(.024,.207),(.029,.211),(.029,.222),(.034,.226),
            (.04,.245),(.041,.256),(.036,.271),(.037,.294)],sign*.23,y,24,.038)
        lathe("Shoe",brass,[(.0001,0),(.017,0),(.02,.004),(.02,.027),
              (.022,.029),(.022,.035),(.016,.036)],sign*.23,y,16)
        lathe("Collar",brass,[(.029,.209),(.031,.211),(.031,.217),(.029,.219)],
              sign*.23,y,16)


# The shade is its own assembly. Its origin is the lower glass rim.
parent = assembly("LibraryPendant", (0,0,1.94))
for name,mat,profile in [
    ("Frosted diffuser",cream,[(.0001,-.039),(.12,-.034),(.249,-.018),(.319,.004)]),
    ("Skirt",lead,[(.32,-.001),(.323,.002),(.324,.013),(.32,.018)]),
    ("Jade border",jade,[(.32,.014),(.308,.069)]),
    ("Honey lip",amber,[(.308,.069),(.301,.083)]),
    ("Opal canopy",cream,[(.301,.083),(.269,.129),(.211,.172),(.133,.202),(.072,.215)]),
    ("Crown",brass,[(.076,.21),(.078,.221),(.063,.23),(.044,.238),(.036,.269),
                    (.016,.28),(.015,.302),(.022,.305),(.022,.319),(.01,.322)]),
    ("Hanger",lead,[(.009,.32),(.009,.84)]),
    ("Canopy cap",brass,[(.014,.807),(.025,.823),(.082,.855),(.086,.878),(.0001,.88)]),
    ("Finial",brass,[(.0001,-.082),(.01,-.079),(.018,-.069),(.013,-.055),
                     (.048,-.046),(.049,-.036),(.008,-.034)])]:
    lathe(name,mat,profile,n=72)
for r,z in [(.323,.009),(.319,.018),(.309,.068),(.302,.084),(.269,.129),(.211,.172),(.134,.202)]:
    piping("Shade binding",brass if z<.02 else lead,
           lambda t:(r*cos(t*tau),r*sin(t*tau),z),.003,72,(0,0,1),6)
for i in range(24):
    a = i*tau/24
    for r,z,s,h in [(.32,.015,.308,.069),(.308,.069,.301,.083),
                    (.301,.083,.269,.129),(.269,.129,.211,.172),
                    (.211,.172,.133,.202),(.133,.202,.073,.215)]:
        def rib(t):
            d = .001+(1-t)*r+t*s
            return d*cos(a),d*sin(a),z+t*(h-z)
        piping("Radial came",lead,rib,.0027,1,(sin(a),-cos(a),0),5)
    def jewel(u,v):
        theta = a+pi/24+(2*u-1)*.098*(1-abs(v*2-1)*.985)
        d = .3223-.0105*v
        return d*cos(theta),d*sin(theta),.021+.042*v
    grid("Amber lozenge",amber,4,2,jewel)


# Small porcelain cup on a leather coaster. Origin at the side table surface.
parent = assembly("CoffeeSet", (-1.086,1.169,.4856))
glaze = finish("Celadon",(.025,.124,.084),.23)
ivory = finish("Porcelain",(.83,.744,.62),.25)
coffee = finish("Espresso",(.048,.011,.004),.16)
lathe("Coaster",welt,[(.0001,0),(.054,0),(.057,.001),(.057,.004),
      (.055,.005),(.053,.005),(.052,.004),(.0001,.004)],n=48)
lathe("Coaster line",brass,[(.053,.0051),(.0524,.0052)],n=48)
lathe("Cup",glaze,[(.0001,.005),(.027,.004),(.03,.004),(.031,.008),
      (.029,.011),(.034,.015),(.038,.024),(.041,.044),(.043,.079),
      (.0435,.082)],n=48)
lathe("Fine rim",brass,[(.0435,.082),(.0434,.083),(.042,.084),
      (.041,.0835),(.0405,.082)],n=48)
lathe("Lining",ivory,[(.0405,.082),(.038,.042),(.034,.022),(.025,.013),
      (.0001,.013)],n=48)
lathe("Coffee",coffee,[(.040,.072),(.039,.071),(.036,.0705),(.0001,.0705)],n=48)
lathe("Gilt stripe",brass,[(.0428,.072),(.0429,.073)],n=48)
def handle(t):
    a=(t-.5)*pi
    return -.037-.028*cos(a)+.003*sin(a),0,.046-.023*sin(a)
piping("Handle",glaze,handle,.0053,24,sides=10)


assert bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/"assets/salon.blend"),compress=True)=={"FINISHED"}
runpy.run_path(str(ROOT/"scripts/export-salon.py"))
