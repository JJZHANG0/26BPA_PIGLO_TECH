"""Rebuild PIGLO with Blender 4.3+ in background mode.

blender --background --factory-startup --python scripts/generate_piglo.py
Reference-relative geometry, no physical units. Front = -Y, up = Z.
"""
import math
import random
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector

TAU = math.tau
PI = math.pi
cos, sin = math.cos, math.sin
ROOT = Path(__file__).resolve().parent.parent
LX, RX, R = -1.28, 1.28, 1.02
RUN = RX - LX
PERIM = 2 * RUN + TAU * R
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'NONE'


def mat(name, srgb, rough, metal=0, transmission=0, ior=1.45, glow=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    def linear(x):
        return ((x + .055) / 1.055) ** 2.4 if x > .04045 else x / 12.92
    rgb = tuple(linear(c / 255) for c in srgb)
    m.diffuse_color = (*rgb, 1)
    p = m.node_tree.nodes.get("Principled BSDF")
    for key, value in {"Base Color": (*rgb, 1), "Roughness": rough,
                       "Metallic": metal, "IOR": ior,
                       "Transmission Weight": transmission}.items():
        p.inputs[key].default_value = value
    if glow:
        p.inputs["Emission Color"].default_value = (*rgb, 1)
        p.inputs["Emission Strength"].default_value = glow
    if transmission and hasattr(m, "use_raytrace_refraction"):
        m.use_raytrace_refraction = True
    return m


shell = mat("ABS_Shell", (231, 224, 212), .34)
underside = mat("ABS_Underside", (103, 99, 91), .43)
support = mat("ABS_Support", (189, 186, 175), .42)
rim = mat("AL_Trim", (203, 199, 190), .245, .93)
dial = mat("AL_Dial", (177, 173, 165), .265, .92)
for metal_mat, amount in ((rim, .48), (dial, .56)):
    inputs = metal_mat.node_tree.nodes["Principled BSDF"].inputs
    for name in ("Anisotropic IOR Level", "Anisotropic", "Anisotropic IOR Level Weight"):
        if name in inputs:
            inputs[name].default_value = amount
            break
bright = mat("AL_Edge", (223, 223, 214), .19, .96)
chamber = mat("PP_Chamber", (68, 68, 61), .31)
vanes = mat("PP_Wash_fins", (93, 104, 103), .32)
window = mat("PC_Window", (255, 255, 255), .025, transmission=1, ior=1.585)
tank = mat("PP_Reservoir", (251, 254, 249), .044, transmission=.994, ior=1.493)
collector = mat("PP_Collector", (234, 244, 236), .052, transmission=.985, ior=1.49)
water = mat("WATER_Clear", (211, 239, 241), .029, transmission=.958, ior=1.333)
wash_water = mat("WATER_Wash", (162, 206, 215), .035, transmission=.906, ior=1.333)
seal = mat("SIL_Graphite", (69, 70, 66), .61)
filter_case = mat("PP_Filter_cage", (173, 173, 159), .42)
filter_media = mat("FILTER_Concept_media", (218, 201, 161), .88)
print_ink = mat("INK_Wordmark", (70, 71, 67), .39)
indicator = mat("LED_Ice", (181, 235, 246), .23, glow=1.5)
sediments = [mat("PIGMENT_" + n, rgb, .88) for n, rgb in [
    ("Cobalt", (62, 96, 173)), ("Sienna", (163, 83, 54)), ("Ochre", (199, 153, 66)),
    ("Viridian", (65, 123, 113)), ("Rose", (157, 78, 99))]]


def group(name, parent=None, loc=(0, 0, 0)):
    o = bpy.data.objects.new(name, None)
    scene.collection.objects.link(o)
    o.parent, o.location = parent, loc
    o.empty_display_size = .08
    return o


root = group("PIGLO_ROOT")
root["design_status"] = "Concept industrial design; unitless reference-relative proportions."
modules = {n: group(n, root) for n in (
    "Main_Body", "Top_Cover", "Cleaning_Chamber", "Rotary_Control",
    "Observation_Window", "Water_Reservoir", "Filtration_Module",
    "Sedimentation_Tank", "Silicone_Seals", "Internal_Support", "Bottom_Base",
    "Lower_Agitator", "Wash_Zone")}
modules["Rotary_Control"].location = (1.15, 0, 2.405)
modules["Lower_Agitator"].location = (LX, 0, .79)
modules["Sedimentation_Tank"]["drawer_axis_gltf"] = [-1, 0, 0]
modules["Sedimentation_Tank"]["full_pull_distance"] = 1.85


def mesh(name, verts, faces, material, parent, smooth=True):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.update()
    bm = bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(data)
    bm.free()
    for p in data.polygons:
        p.use_smooth = smooth
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.parent = modules[parent] if isinstance(parent, str) else parent
    data.materials.append(material)
    return obj


def turned_metal_uvs(data, points_per_ring, ring_count):
    """Unwrap successive lathe rings so U follows the brushed circumference."""
    uvs = data.uv_layers.new(name="Machining")
    for face in data.polygons:
        corners = [(data.loops[i].vertex_index, i) for i in face.loop_indices]
        if len(corners) > 4:
            # End caps have no rings between centre and rim. Use a planar chart.
            for vertex, loop in corners:
                co = data.vertices[vertex].co
                uvs.data[loop].uv = (co.x, co.y)
            continue
        indices = [v % points_per_ring for v, _ in corners]
        rings = [v // points_per_ring for v, _ in corners]
        seam_u = max(indices) - min(indices) > 1
        seam_v = max(rings) - min(rings) > 1
        for (_, loop), index, ring_index in zip(corners, indices, rings):
            u = 1.0 if seam_u and index == 0 else index / points_per_ring
            v = 1.0 if seam_v and ring_index == 0 else ring_index / ring_count
            uvs.data[loop].uv = (u, v)
    # Blender's tangent generator accepts triangles and quads.
    bm = bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bm.to_mesh(data)
    bm.free()
    data.update()


def loft(name, rows, material, parent, periodic=True, closed=True, cap=False):
    n, count = len(rows[0]), len(rows)
    verts = [v for row in rows for v in row]
    faces = []
    for j in range(count if closed else count - 1):
        k = (j + 1) % count
        for i in range(n if periodic else n - 1):
            h = (i + 1) % n
            faces.append((j*n+i, j*n+h, k*n+h, k*n+i))
    if not periodic and closed:
        faces.extend([tuple(j*n + i for j in range(count)) for i in (0, n-1)])
    if cap and not closed:
        faces.extend([tuple(range(n-1, -1, -1)), tuple(range((count-1)*n, count*n))])
    obj = mesh(name, verts, faces, material, parent)
    if material in (rim, dial):
        turned_metal_uvs(obj.data, n, count)
    return obj


def turned(name, cx, cy, profile, m, parent, segments=112, solid=False):
    rows = [[(cx + r*cos(TAU*i/segments), cy + r*sin(TAU*i/segments), z)
             for i in range(segments)] for r, z in profile]
    return loft(name, rows, m, parent, closed=not solid, cap=solid)


def ring(name, cx, cy, r, z, t, m, parent, n=112):
    profile = [(r+t*cos(TAU*j/12), z+t*sin(TAU*j/12)) for j in range(12)]
    return turned(name, cx, cy, profile, m, parent, n)


def tube(name, paths, radius, material, parent):
    curve = bpy.data.curves.new(name, 'CURVE')
    curve.dimensions = '3D'
    curve.resolution_u = 2
    curve.bevel_depth = radius
    curve.bevel_resolution = 3
    curve.use_fill_caps = True
    for pts in paths:
        poly = curve.splines.new('POLY')
        poly.points.add(len(pts)-1)
        for p, v in zip(poly.points, pts):
            p.co = (*v, 1)
    o = bpy.data.objects.new(name, curve)
    scene.collection.objects.link(o)
    o.parent = modules[parent]
    curve.materials.append(material)
    return o


def perimeter(s, inset=0):
    """Constant arc-length coordinates on the reference stadium, then offset inwards."""
    s %= PERIM
    r = R-inset
    if s <= RUN:
        return LX + s, -r
    s -= RUN
    if s <= PI*R:
        a = -PI/2 + s/R
        return RX + r*cos(a), r*sin(a)
    s -= PI*R
    if s <= RUN:
        return RX-s, r
    a = PI/2 + (s-RUN)/R
    return LX + r*cos(a), r*sin(a)


def band(name, profile, material, parent, start=None, end=None, n=224):
    periodic = start is None
    rows = []
    for inset, z in profile:
        a = 0 if periodic else start(z)
        b = PERIM if periodic else end(z)
        pts = [(*perimeter(a + (b-a)*i/(n if periodic else n-1), inset), z) for i in range(n)]
        rows.append(pts)
    return loft(name, rows, material, parent, periodic=periodic)


def slab(name, profile, matl, parent):
    rows = [[(*perimeter(i*PERIM/224, d), z) for i in range(224)] for d, z in profile]
    return loft(name, rows, matl, parent, closed=False, cap=True)


# The shell wraps the back and right. Its cut ends curve inwards around the lens.
def window_cut(z):
    h = min(z-.19, 2.322-z)
    radius = .22
    return 0 if h >= radius else radius - math.sqrt(max(0, radius**2 - (radius-max(0,h))**2))


start = lambda z: .29-window_cut(z)
end = lambda z: PERIM-3.45+window_cut(z)
zs = [.19, .195, .203, .216, .235, .26, .292, .33, .38, .413,
      2.094, 2.14, 2.18, 2.215, 2.248, 2.274, 2.294, 2.31, 2.318, 2.322]
def wall_inset(z):
    return .019 * (abs(z-1.25)/1.09)**2
outer = [(wall_inset(z), z) for z in zs]
inner = [(wall_inset(z)+.042, z) for z in reversed(zs)]
band("Unibody_wrapped_shell", outer + inner, shell, "Main_Body", start, end, n=162)
# The landscape window stops above the drawer aperture. Its lower edge is fixed.
lens_heights = [.522, .527, .537, 1.50] + [z for z in zs if z > 1.50]
lens_outer = [(wall_inset(z)+.016, z) for z in lens_heights]
lens_inner = [(wall_inset(z)+.044, z) for z in reversed(lens_heights)]
band("Observation_lens_thick_PC", lens_outer+lens_inner, window, "Observation_Window",
     lambda z: -3.45+window_cut(z)+.009, lambda z: .29-window_cut(z)-.009, n=86)

# Deck with an actual circular aperture. Polar rays from the well axis intersect the capsule.
def outer_from_well(a, inset):
    r = R-inset
    if cos(a) < 0:
        return r
    if abs(sin(a)) > .00001:
        candidate = r / abs(sin(a))
        if candidate * cos(a) <= RUN:
            return candidate
    return RUN*cos(a) + math.sqrt(max(0, r*r-(RUN*sin(a))**2))


n = 256
profile = [("outer",.022,2.318),("outer",.014,2.326),("outer",.011,2.349),
           ("outer",.012,2.367),("outer",.02,2.386),("outer",.042,2.402),
           ("outer",.068,2.407),("rim",.945,2.407),("rim",.935,2.403),
           ("rim",.932,2.388),("rim",.932,2.333),("rim",.938,2.321)]
rows=[]
for kind, r, z in profile:
    row=[]
    for i in range(n):
        a=TAU*i/n
        d=outer_from_well(a,r) if kind == "outer" else r
        row.append((LX+d*cos(a),d*sin(a),z))
    rows.append(row)
loft("Crown_with_well_aperture", rows, shell, "Top_Cover")
band("Deck_shadow_joint",[(.031,2.318),(.03,2.328),(.07,2.328),(.07,2.318)],seal,"Top_Cover")

# Rounded plinth with narrow shadow line and concealed feet.
slab("Moulded_base_pan",[(.125,.085),(.098,.09),(.063,.104),(.041,.124),
                        (.022,.153),(.02,.177),(.024,.189),(.036,.194)],shell,"Bottom_Base")
slab("Floating_underside",[(.138,.058),(.128,.064),(.116,.08),(.113,.088)],underside,"Bottom_Base")
band("Base_parting_line",[(.035,.188),(.037,.197),(.054,.198),(.054,.188)],seal,"Bottom_Base")
for i,x in enumerate((-1.48,1.48)):
    for j,y in enumerate((-.53,.53)):
        turned(f"Foot_{i}{j}",x,y,[(.168,.009),(.183,.015),(.184,.056),(.165,.062)],seal,"Bottom_Base",48,True)

# Inset spun bezel and dished liner.
turned("Chamber_Rim",LX,0,[(.895,2.281),(.917,2.288),(.928,2.312),(.929,2.394),
       (.934,2.404),(.94,2.411),(.939,2.419),(.933,2.424),(.912,2.426),
       (.877,2.422),(.856,2.414),(.846,2.399),(.843,2.37),(.85,2.306)],rim,"Cleaning_Chamber",160)
ring("Rim_polished_return", LX,0,.873,2.418,.006,bright,"Cleaning_Chamber",160)
# Open flared brush inlet. The through-bore stays open to the lower working bath.
turned("Chamber_Inner",LX,0,[(.840,2.386),(.850,2.362),(.833,2.315),
       (.768,2.265),(.65,2.195),(.546,2.153),(.509,2.143),(.487,2.144),
       (.481,2.159),(.493,2.176),(.549,2.198),(.635,2.233),(.747,2.294),
       (.811,2.348),(.825,2.378)],chamber,"Cleaning_Chamber",144)
turned("Brush_Guide",LX,0,[(.486,2.142),(.498,2.142),(.507,2.154),(.501,2.162),
       (.491,2.168),(.478,2.166),(.473,2.158),(.474,2.15)],rim,"Cleaning_Chamber",144)
ring("Chamber_dock_gasket",LX,0,.833,2.299,.012,seal,"Silicone_Seals")

# Local coordinates around the control axis allow a viewer to physically rotate it.
knob = "Rotary_Control"
turned("Dial_recess",0,0,[(.60,.0),(.622,.004),(.627,.011),(.619,.02),
       (.605,.023),(.403,.028),(.395,.014),(.395,.001)],dial,knob,144)
ring("Bezel_outline",0,0,.616,.016,.005,bright,knob,144)
turned("Knob_pedestal",0,0,[(.341,.015),(.364,.022),(.366,.063),(.349,.073)],
       seal,knob,112,True)
turned("LED_Ring",0,0,[(.349,.028),(.366,.029),(.371,.035),(.372,.053),
       (.365,.062),(.349,.062)],indicator,knob,144)
# Knurling machined directly into the sidewall, with turned shoulders.
rows=[]
for z,r,amplitude in ((.056,.343,0),(.062,.356,0),(.069,.361,.0018),
                      (.079,.365,.0047),(.193,.365,.0047),(.204,.365,.002),
                      (.213,.36,0),(.219,.349,0),(.221,.338,0)):
    row=[]
    for i in range(432):
        a=TAU*i/432
        d=r+amplitude*cos(108*a)
        row.append((d*cos(a),d*sin(a),z))
    rows.append(row)
loft("Knob_Body",rows,dial,knob,closed=False,cap=True)
turned("Knob_Top",0,0,[(.325,.22),(.335,.2215),(.336,.224),(.329,.226)],
       rim,knob,160,True)
ring("Knob_edge_chamfer",0,0,.34,.219,.004,bright,knob)
tube("Start_symbol",[[(-.039,-.035,.229),(.051,0,.229),(-.039,.045,.229),
                      (-.039,-.035,.229)]],.006,indicator,knob)
# A small fixed scale sits on the deck, never rotates with the removable dial.
paths=[]
for j in range(13):
    a=math.radians(204+j*11)
    r1=.68
    r2=r1+(.049 if j in (0,6,12) else .023)
    paths.append([(1.15+r1*cos(a),r1*sin(a),2.41),(1.15+r2*cos(a),r2*sin(a),2.41)])
tube("Dial_index_marks",paths,.0055,print_ink,"Top_Cover")

# The clean supply is a closed annulus. Both the wall profile and the water mesh
# have a genuine central hole, so a brush can reach the separate wash bath.
turned("Reservoir_PP_wall",LX,0,[(.801,1.553),(.819,1.573),(.819,2.129),
       (.813,2.151),(.799,2.160),(.785,2.15),(.783,2.133),(.793,2.117),
       (.793,1.61),(.783,1.588),(.51,1.588),(.502,1.602),
       (.502,2.13),(.495,2.146),(.481,2.146),(.473,2.132),(.473,1.578),
       (.486,1.556),(.504,1.55),(.775,1.55)],tank,"Water_Reservoir",144)
turned("Reservoir_lid",LX,0,[(.494,2.133),(.784,2.133),(.794,2.139),
       (.791,2.148),(.784,2.153),(.504,2.153),(.492,2.147)],tank,"Water_Reservoir",144)
turned("Reservoir_water",LX,0,[(.51,1.593),(.779,1.593),(.788,1.603),(.788,2.041),
       (.784,2.052),(.776,2.05),(.761,2.044),(.526,2.044),
       (.515,2.049),(.508,2.046),(.507,2.039),(.507,1.605)],water,"Water_Reservoir",144)
ring("Reservoir_lower_seal",LX,0,.792,1.563,.011,seal,"Silicone_Seals")
ring("Reservoir_lock_bead",LX,0,.811,1.592,.009,tank,"Water_Reservoir")
ring("Supply_inlet_seal",LX,0,.492,2.14,.008,seal,"Water_Reservoir")

# The independent lower bath has a transparent sloped floor and central settling port.
turned("Wash_bath_wall",LX,0,[(.126,.572),(.207,.59),(.694,.696),(.765,.717),
       (.798,.744),(.811,.775),(.811,1.49),(.806,1.521),(.793,1.541),
       (.775,1.54),(.762,1.527),(.771,1.505),(.778,1.487),(.778,.794),
       (.765,.765),(.732,.748),(.682,.733),(.201,.624),(.139,.608),
       (.124,.604)],tank,"Wash_Zone",144)
turned("Wash_bath_shoulder",LX,0,[(.768,1.51),(.789,1.528),(.789,1.54),(.773,1.551),
       (.502,1.551),(.481,1.545),(.476,1.533),(.485,1.52),(.498,1.519)],
       tank,"Wash_Zone",144)
turned("Wash_water",LX,0,[(.124,.604),(.193,.626),(.678,.736),(.729,.751),
       (.763,.772),(.773,.799),(.773,1.262),(.769,1.273),(.758,1.274),
       (.742,1.265),(.68,1.264)],wash_water,"Wash_Zone",144,True)
turned("Settling_outlet",LX,0,[(.116,.508),(.137,.51),(.156,.529),(.164,.581),
       (.177,.592),(.170,.62),(.145,.621),(.122,.606),(.114,.543),
       (.098,.53),(.097,.512)],tank,"Wash_Zone",96)
ring("Wash_port_seal",LX,0,.148,.577,.008,seal,"Wash_Zone")

# Low, open-centred rotor. All its meshes use local coordinates about the bearing.
rotor="Lower_Agitator"
turned("Agitator_hub",0,0,[(.109,-.031),(.143,-.033),(.170,-.018),(.181,.005),
       (.181,.033),(.168,.055),(.148,.071),(.126,.075),(.112,.065),(.103,.034)],
       vanes,rotor,112)
ring("Agitator_hub_edge",0,0,.144,.069,.006,bright,rotor,96)
verts, faces=[],[]
for j in range(9):
    base=len(verts)
    for i in range(19):
        t=i/18
        r=.165+.491*t
        a=TAU*j/9+.59*t**1.45
        z=.003+.024*t+.008*sin(PI*t)
        half_width=.014+.028*sin(PI*t)**.7
        height=.019+.096*sin(PI*t)**.82+.014*t
        for offset, dz in ((-1,0),(.82,0),(1,.22),(.39,.91),(-.12,1),(-.45,.81)):
            theta=a+offset*half_width/r
            verts.append((r*cos(theta),r*sin(theta),z+height*dz))
    for k in range(18):
        for q in range(6):
            l=base+6*k
            faces.append((l+q,l+(q+1)%6,l+6+(q+1)%6,l+6+q))
    faces.extend([tuple(base+q for q in range(6)),tuple(base+108+q for q in range(6))])
mesh("Agitator_vanes",verts,faces,vanes,rotor)
# Slender fixed arms support the annular bearing whilst leaving a route to the port.
tube("Rotor_bearing_spider", [[(LX+.152*cos(TAU*j/3),.152*sin(TAU*j/3),.746),
                             (LX+.38*cos(TAU*j/3),.38*sin(TAU*j/3),.683)]
                            for j in range(3)], .016, chamber,"Wash_Zone")
ring("Rotor_bearing",LX,0,.143,.747,.015,chamber,"Wash_Zone")

scale=[]
for j in range(6):
    a=-1.95
    end_a=a+(.105 if j%2==0 else .055)
    z=1.66+.071*j
    r=R-wall_inset(z)-.014
    scale.append([(LX+r*cos(a+(end_a-a)*i/6),r*sin(a+(end_a-a)*i/6),z) for i in range(7)])
tube("Lens_level_graduations",scale,.005,print_ink,"Observation_Window")

# Removable shallow tray, visible through the clear curved drawer fascia.
drawer="Sedimentation_Tank"
turned("Sediment_Container",LX,0,[(.098,.238),(.676,.238),(.741,.247),(.782,.269),
       (.806,.303),(.814,.459),(.810,.484),(.799,.495),(.780,.495),(.771,.485),
       (.776,.457),(.775,.326),(.76,.307),(.721,.288),(.662,.278),(.098,.278)],
       collector,drawer,144)
turned("Collection_tray_floor",LX,0,[(.67,.252),(.68,.258),(.678,.274),(.669,.279)],
       collector,drawer,112,True)
ring("Collector_lip",LX,0,.793,.487,.012,collector,drawer)
# Separate end-cap fits the entire actual opening below the lens. A shallow concavity
# across the left face gives clearance behind its rigid, curved thumb ledge.
drawer_stations=[.205,.211,.22,.239,.28,.316,.35,.39,.426,.463,.487,.497,.505]
rows=[]
for back in [False,True]:
    for z in (reversed(drawer_stations) if back else drawer_stations):
        a=-3.45+window_cut(z)+.022
        b=.29-window_cut(z)-.022
        row=[]
        for i in range(113):
            s=a+(b-a)*i/112
            t=max(0,1-((s+1.65)/.76)**2)
            d=max(0,1-((z-.359)/.099)**2)
            inset=.021+wall_inset(z)+.064*t*t*d*d
            if back: inset+=.036
            row.append((*perimeter(s,inset),z))
        rows.append(row)
loft("Drawer_fascia",rows,collector,drawer,periodic=False)
def drawer_boundary(z):
    return -3.45+window_cut(z)+.025
def drawer_end(z):
    return .29-window_cut(z)-.025
band("Drawer_lower_trim",[(.048,.204),(.032,.213),(.026,.229),(.029,.244),
     (.044,.250),(.078,.246),(.083,.212)],shell,drawer,drawer_boundary,drawer_end,n=112)
band("Drawer_cap_edge",[(.044,.487),(.031,.49),(.029,.499),(.034,.507),(.075,.507),
     (.078,.489)],collector,drawer,drawer_boundary,drawer_end,n=112)
# Thumb grip on the curved end, integral to the drawer and exposed when closed.
band("Drawer_grip",[(.063,.379),(.035,.385),(.014,.402),(.012,.415),
     (.02,.43),(.047,.433),(.078,.422),(.083,.39)],shell,drawer,
     lambda z:-2.05,lambda z:-.94,n=40)
for side in (-1,1):
    # Rails remain on the chassis and terminate at the edge of the drawer opening.
    tube("Drawer_slide_"+str(side),[[(-1.94,side*.55,.217),(-.37,side*.55,.217)]],
         .017,support,"Internal_Support")
    tube("Tray_runner_"+str(side),[[(-1.79,side*.55,.241),(-.76,side*.55,.241)]],
         .008,filter_case,drawer)
    tube("Drawer_face_web_"+str(side),[[(LX-.32,side*.735,.274),
         (LX-.36,side*.906,.274)]],.032,collector,drawer)
# Distinct accumulated pigment mounds and flattened flakes sit strictly on the tray.
rng=random.Random(81)
for material, (cx,cy,sx,sy) in zip(sediments,[
        (-.24,-.18,.20,.17),(.16,-.34,.19,.14),(-.27,.27,.16,.16),
        (.22,.18,.19,.145),(-.43,-.11,.11,.095)]):
    verts,faces=[],[]
    # A connected bed sits underneath the loose flakes. Its profile tapers
    # gradually to the floor and breaks into uneven edges along the perimeter.
    sectors=28
    for station in range(6):
        radius=2*(1-station/6)
        for k in range(sectors):
            phi=TAU*k/sectors
            jitter=1+.11*sin(3*phi+.5)+.09*sin(5*phi)
            px=cx+sx*radius*jitter*cos(phi)
            py=cy+sy*radius*jitter*sin(phi)
            z=.28+.063*max(0,1-(radius/2)**2)**2
            verts.append((LX+px,py,z+.002*sin(7*phi)))
    for station in range(5):
        for k in range(sectors):
            a=station*sectors+k
            b=station*sectors+(k+1)%sectors
            faces.append((a,b,b+sectors,a+sectors))
    faces.append(tuple(5*sectors+k for k in range(sectors)))
    faces.append(tuple(range(sectors)))
    for j in range(155):
        for attempt in range(100):
            dx,dy=rng.gauss(0,sx),rng.gauss(0,sy)
            px,py=cx+dx,cy+dy
            if math.hypot(px,py)<.706:
                break
        hump=.062*max(0,1-.25*((dx/sx)**2+(dy/sy)**2))**2
        rr=math.hypot(px,py)
        floor=.28+max(0,rr-.65)*.17
        z=floor+hump+rng.uniform(.001,.007)
        grain=rng.uniform(.015,.044)
        aspect=rng.uniform(.55,.95)
        first=len(verts)
        for k in range(7):
            phi=TAU*k/7
            rg=grain*rng.uniform(.65,1.15)
            verts.append((LX+px+rg*cos(phi),py+aspect*rg*sin(phi),z))
        verts.append((LX+px,py,z+grain*rng.uniform(.24,.66)))
        faces.append(tuple(first+i for i in range(7)))
        faces.extend([(first+k,first+(k+1)%7,first+7) for k in range(7)])
    mesh("Settled_"+material.name,verts,faces,material,drawer,False)

# Cartridge on the covered side of the housing. Unspecified media is presented as a concept.
fx=.66
rows=[]
for r,z in ((.535,.834),(.548,.856),(.548,1.543),(.54,1.557)):
    row=[]
    for i in range(192):
        a=TAU*i/192
        d=r+(.052 if i%2==0 else -.028)
        row.append((fx+d*cos(a),d*sin(a),z))
    rows.append(row)
loft("Filter_Cartridge",rows,filter_media,"Filtration_Module",closed=False,cap=True)
for name,z in (("Upper",1.548),("Lower",.792)):
    turned("Filter_"+name+"_retainer",fx,0,[(.502,z),(.608,z),(.621,z+.022),
           (.62,z+.064),(.61,z+.079),(.493,z+.079),(.477,z+.066),(.475,z+.02)],
           filter_case,"Filtration_Module")
turned("Filter_core",fx,0,[(.314,.84),(.321,1.624),(.298,1.641),(.266,1.638),
       (.259,1.619),(.257,.848)],filter_case,"Filtration_Module",96)
tube("Filter_cage_ribs", [[(fx+.61*cos(TAU*j/8),.61*sin(TAU*j/8),.854),
                          (fx+.61*cos(TAU*j/8),.61*sin(TAU*j/8),1.562)] for j in range(8)],
     .021,filter_case,"Filtration_Module")
ring("Filter_dock_seal",fx,0,.553,.784,.022,seal,"Silicone_Seals")
# Open docking ring and rail supports leave the functional modules legible.
turned("Cartridge_seat",fx,0,[(.474,.705),(.617,.705),(.638,.72),(.638,.751),
       (.623,.765),(.47,.765)],support,"Internal_Support")
for j,a in enumerate((PI*.24,PI*.76,PI*1.24,PI*1.76)):
    x,y=fx+.61*cos(a),.61*sin(a)
    turned(f"Dock_post_{j+1}",x,y,[(.068,.196),(.071,.211),(.060,.68),(.075,.71)],
           support,"Internal_Support",48,True)

# Custom geometric wordmark. Rounded monoline letters lie just above the shell surface.
def arc(cx,cy,rx,ry,a,b,n=18):
    return [(cx+rx*cos(a+(b-a)*i/n),cy+ry*sin(a+(b-a)*i/n)) for i in range(n+1)]
letters=[
    [(0,0),(0,.71)]+arc(.11,.71,.11,.29,PI,PI/2,7)+[(.53,1)]+
        arc(.53,.76,.24,.24,PI/2,-PI/2,16)+[(.22,.52)],
    [(0,0),(0,1)],
    [(.84,.88)]+arc(.61,.75,.27,.25,PI/6,PI/2,6)+[(.28,1)]+
        arc(.28,.72,.28,.28,PI/2,PI,8)+[(0,.29)]+arc(.28,.29,.28,.29,PI,3*PI/2,8)+
        [(.61,0)]+arc(.61,.25,.25,.25,-PI/2,0,8)+[(.86,.50),(.48,.50)],
    [(0,1),(0,.24)]+arc(.24,.24,.24,.24,PI,3*PI/2,8)+[(.74,0)],
    arc(.29,.71,.29,.29,PI,PI/2,8)+[(.58,1)]+arc(.58,.71,.29,.29,PI/2,0,8)+
        [(.87,.29)]+arc(.58,.29,.29,.29,0,-PI/2,8)+[(.29,0)]+arc(.29,.29,.29,.29,-PI/2,-PI,8)+[(0,.71)]]
paths=[]
for off,pts in zip((0,1.07,1.39,2.55,3.53),letters):
    paths.append([(.04+.174*(off+x),-1.022,1.045+.174*y) for x,y in pts])
tube("PIGLO_wordmark",paths,.014,print_ink,"Main_Body")

# The source opens oriented towards the window; no fixed studio rig is baked into the asset.
for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        rv3d=area.spaces.active.region_3d
        rv3d.view_rotation=Vector((4,7,-3.1)).to_track_quat('-Z','Y')
        rv3d.view_distance=7
        rv3d.view_location=(0,0,1.19)
        area.spaces.active.shading.color_type='MATERIAL'
scene.world = bpy.data.worlds.new("Neutral studio")
scene.world.color=(.28,.28,.28)
for name in ("assets/blender","public/models"):
    (ROOT/name).mkdir(parents=True,exist_ok=True)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/"assets/blender/piglo.blend"))
bpy.ops.export_scene.gltf(filepath=str(ROOT/"public/models/piglo.glb"),
    export_format='GLB',export_yup=True,export_apply=True,export_extras=True,
    export_texcoords=True,export_tangents=True,
    export_cameras=False,export_lights=False,export_animations=False)
print("PIGLO source and GLB written.")
