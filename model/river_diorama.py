"""Author the Qingchuan watershed and export its editable scene and runtime assets.

Run with Blender 4.5 in background mode or Python 3.11 with bpy 4.5 installed.
"""
import math
import random
import sys
from collections import defaultdict
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
rng = random.Random(711)
batches = defaultdict(lambda: ([], [], []))
palette = {
    'Terrain': '7e885e',
    'River surface': '3c6660', 'Bank stone': '8e8a71', 'Shale': '6e7564', 'Shale light': '9c9780',
    'Gravel': 'b3a78c', 'Asphalt': '4f5955', 'Field soil': '827350',
    'Road paint': 'd6c39e', 'Brick': '9a5845', 'Warm brick': 'b26f52', 'Mortar': 'c3a487',
    'Concrete': 'c0b69e', 'Ivory': 'd8cdb2', 'Cream render': 'c8b594', 'Pale green render': 'a3ac93',
    'Roof oxide': '804b3e', 'Roof slate': '535e56', 'Roof ridge': '9a6d54', 'Steel': '7d8d83',
    'Painted steel': '637a72', 'Window': '3c453f', 'Window light': 'ac8f5b', 'Dark metal': '444c45',
    'Fence': '8e8e74', 'Leaf light': '9aa55d', 'Leaf': '607b46', 'Leaf shade': '375b45',
    'Willow': '789750', 'Forest': '577650', 'Conifer': '416553',
    'Trunk': '675947', 'Reed': '9b9363', 'Water treatment': '73867a', 'Tank rims': 'b3ae93',
    'Warning paint': 'bd8d59', 'Boat red': '925947', 'Boat blue': '577770',
    'Plant apron': 'aca48e', 'Glazed roof': '667c73', 'Shop green': '49654f',
    'Plant retrofit': '597c80', 'River stations': 'e2ddd0', 'Station beacon': '8cd5bc',
    'Works expansion': 'b3a789', 'Works filters': '647e70', 'Plant closure': '9c5f4b',
    'County boundary': 'ebc77d',
}


def linear_color(hex_value):
    rgb = [int(hex_value[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in rgb)


def mesh(material, points, faces, smooth=False):
    vertices, polygons, smoothing = batches[material]
    offset = len(vertices)
    vertices.extend(points)
    polygons.extend(tuple(offset + i for i in face) for face in faces)
    smoothing.extend([smooth] * len(faces) if isinstance(smooth, bool) else smooth)


def slab(material, footprint, bottom, top):
    count = len(footprint)
    mesh(material, [(x, y, z) for z in (bottom, top) for x, y in footprint],
         [tuple(reversed(range(count))), tuple(range(count, count * 2))]
         + [(i, (i + 1) % count, (i + 1) % count + count, i + count) for i in range(count)])


def box(material, x, y, z, w, d, h, bevel=0):
    if not bevel:
        slab(material, [(x-w/2, y-d/2), (x+w/2, y-d/2),
                        (x+w/2, y+d/2), (x-w/2, y+d/2)], z, z+h)
        return
    b = min(bevel, h/3, w/5, d/5)
    points = []
    levels = [(z, b), (z+b, 0), (z+h-b, 0), (z+h, b)]
    for level, inset in levels:
        u, v, q = w/2-inset, d/2-inset, b*.7
        points.extend([(x+dx,y+dy,level) for dx,dy in
                       [(-u+q,-v),(u-q,-v),(u,-v+q),(u,v-q),(u-q,v),(-u+q,v),(-u,v-q),(-u,-v+q)]])
    mesh(material, points, [tuple(range(7, -1, -1)), tuple(range(24, 32))]
         + [(j*8+i, j*8+(i+1)%8, (j+1)*8+(i+1)%8, (j+1)*8+i)
            for j in range(3) for i in range(8)])


def radial(material, x, y, levels, sides=20, stretch=1):
    points = [(x+r*math.cos(i/sides*math.tau), y+r*math.sin(i/sides*math.tau)*stretch, z)
              for z, r in levels for i in range(sides)]
    high = len(points)-sides
    faces = [tuple(reversed(range(sides))), tuple(range(high, high+sides))]
    faces += [(j*sides+i, j*sides+(i+1)%sides, (j+1)*sides+(i+1)%sides, (j+1)*sides+i)
              for j in range(len(levels)-1) for i in range(sides)]
    mesh(material, points, faces, [False, False]+[True]*(len(faces)-2))


def strip(material, points, width, z):
    vertices = []
    for i, (x, y) in enumerate(points):
        left, right = points[max(i-1, 0)], points[min(i+1, len(points)-1)]
        dx, dy = right[0]-left[0], right[1]-left[1]
        length = math.hypot(dx, dy)
        vertices.extend([(x-dy/length*width/2, y+dx/length*width/2, z),
                         (x+dy/length*width/2, y-dx/length*width/2, z)])
    mesh(material, vertices, [(2*i, 2*i+1, 2*i+3, 2*i+2) for i in range(len(points)-1)])


def rod(material, start, end, radius, sides=8):
    a, b = Vector(start), Vector(end)
    direction = (b-a).normalized()
    u = direction.orthogonal().normalized() * radius
    v = direction.cross(u)
    circle = [math.cos(i/sides*math.tau)*u + math.sin(i/sides*math.tau)*v for i in range(sides)]
    mesh(material, [tuple(p + d) for p in (a,b) for d in circle],
         [(i,(i+1)%sides,(i+1)%sides+sides,i+sides) for i in range(sides)], True)


def perimeter(x, y, w, d, step=3.2, z=.30):
    for ax, ay, bx, by in [(x-w/2,y-d/2,x+w/2,y-d/2),(x+w/2,y-d/2,x+w/2,y+d/2),
                            (x+w/2,y+d/2,x-w/2,y+d/2),(x-w/2,y+d/2,x-w/2,y-d/2)]:
        count = round(math.hypot(bx-ax, by-ay) / step)
        strip('Fence', [(ax,ay),(bx,by)], .13, z+1.67)
        strip('Dark metal', [(ax,ay),(bx,by)], .08, z+.62)
        for i in range(count+1):
            u = i/count
            box('Dark metal', ax+(bx-ax)*u, ay+(by-ay)*u, z, .17, .17, 1.8)


river_keys = [(-670,168,24),(-390,108,20),(-236,77,15),(-157,52,14),(-115,28,13),(-92,33,13),
              (-69,24,11),(-45,7,11),(-20,-2,11),(5,1,10),(30,8,10),(55,1,12),(82,-14,12),
              (115,-23,15),(171,-34,16),(250,-70,18),(383,-155,23),(670,-198,32)]


def river_at(x):
    for j in range(len(river_keys)-1):
        a, b = river_keys[j:j+2]
        if x <= b[0] or j == len(river_keys)-2:
            t = (x-a[0])/(b[0]-a[0])
            t = t*t*(3-2*t)
            return a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t


def north_edge(x):
    local = min(abs(x)/115,1)
    mid,width = river_at(x)
    return max(mid+width+22,60-4*local**5 + 1.6*math.cos(x*.029))


def south_edge(x):
    local = min(abs(x)/115,1)
    mid,width = river_at(x)
    return min(mid-width-22,-60+4*local**5 + 1.6*math.sin(x*.026))


def ground_at(x, y):
    mid, width = river_at(x)
    side = 1 if y >= mid else -1
    bank = mid + side*width
    edge = north_edge(x) if side == 1 else south_edge(x)
    t = (y-bank)/(edge-bank)
    hills = 0
    if side == 1:
        ridge = 17.5*math.exp(-((x+19)/29)**2) + 7.3*math.exp(-((x-106)/12)**2)
        spur = .85 + .13*math.cos(x*.22) + .11*math.sin(x*.43+y*.19)
        hills = ridge * spur * max(0,(min(1,t)-.61)/.39)**1.85
    return .07+hills+math.sin(x*.10+y*.12)*math.cos(y*.21)*.26


def valley_ground(x,y):
    north = y > river_at(x)[0]
    edge = north_edge(x) if north else south_edge(x)
    depth = (y-edge) * (1 if north else -1)
    if depth < 0:
        return ground_at(x,y)
    swell = min(1,depth/(109 if north else 126)) ** 1.53
    ridges = [(-240,104,96,46,54),(-139,136,81,55,84),(-53,108,52,40,74),
              (31,151,85,63,88),(130,114,73,53,62),(242,192,129,95,118),(-300,260,125,98,128),
              (-54,285,145,100,130),(442,240,127,120,133),(-270,-125,86,68,59),
              (-125,-165,105,81,59),(40,-235,147,91,69),(175,-182,103,66,64),(305,-137,137,45,63)]
    relief = sum(h*math.exp(-((x-px)/w)**2 - ((y-py)/d)**2) for px,py,w,d,h in ridges)
    detail = 1-.58*min(1,depth/134)
    fold = .91 + .12*math.sin(x*.060+y*.074) + detail*(.082*math.sin(x*.138+y*.133)+.042*math.cos(x*.22-y*.19))
    foothill_scale = .75 if north else .38
    return ground_at(x,edge) * math.exp(-depth/25) + (5.8 + relief)*swell*fold*foothill_scale


xs = [-670+555*i/48 for i in range(48)] + [-115+230*i/112 for i in range(113)] + [115+555*i/48 for i in range(1,49)]
foothills = (2.5,6,11,18,25,34,45,57,72,89,109,132,159,188,222,260,301,347,403,469,541)

# Ground with additional vertex tones across the water's edge and woodland ridges.
terrain_colors = []
for side, edge in [(1,north_edge),(-1,south_edge)]:
    points = []
    faces = []
    steps = 20
    stride = steps+1+len(foothills)
    for i, x in enumerate(xs):
        ymid, width = river_at(x)
        ybank = ymid+side*width
        margin = edge(x)
        rows = [ybank+(margin-ybank)*(j/steps)**1.27 for j in range(steps+1)]
        rows.extend(margin+side*distance for distance in foothills)
        for j,y in enumerate(rows):
            z = -.74 if j == 0 else valley_ground(x,y)
            points.append((x,y,z))
            wave = .5+.27*math.sin(x*.072+y*.13)+.18*math.cos(y*.19-x*.091)
            if j < 3:
                color = (.93-wave*.16,.62+wave*.16,.41+wave*.25)
            elif j > steps+5:
                rock = max(0,min(1,(z-42)/60))*(.64+.31*math.cos(x*.16+y*.2))
                grove = .5+.25*math.cos(x*.117+y*.10)+.21*math.sin(y*.239-x*.051)
                color = (.32+wave*.34+rock*.32-grove*.14,.57+wave*.23+grove*.14,.32+wave*.29+rock*.32)
            else:
                color = (.53+wave*.27, .71+wave*.29, .43+wave*.32)
            terrain_colors.append((*color,1.0))
            if i < len(xs)-1 and j < stride-1:
                k = i*stride+j
                face = (k,k+stride,k+stride+1,k+1)
                faces.append(face if side == 1 else tuple(reversed(face)))
    mesh('Terrain', points, faces, True)

water = [(x,y+off,-.92) for x in xs for y,w in [river_at(x)] for off in (-w-.32,w+.32)]
mesh('River surface', water, [(2*i,2*i+2,2*i+3,2*i+1) for i in range(len(xs)-1)])

for start in range(-75,75,5):
    vertices = []
    for i in range(6):
        y = start+i*.63
        x = -19-y*.094+1.05*math.sin(y*.044)
        center,width = river_at(x)
        bank = abs(y-center)-width
        z = -.92 if bank < .2 else valley_ground(x,y)
        vertices.extend([(x-.34,y,z+.46),(x+.34,y,z+.46)])
    mesh('County boundary',vertices,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(5)])

for side in [-1, 1]:
    for i in range(162):
        x = rng.uniform(-113,113)
        y,w = river_at(x)
        offset = rng.uniform(-.24,.75)
        scale = rng.uniform(.16,.65)
        radial('Bank stone',x,y+side*(w+offset),[(-.62,scale),(-.39,scale),(-.27,scale*.48)],5,.72)

# Exposed rock on the woodland ridge. The overlapping bands follow the slope.
for cx,cy,w,d,count in [(-21,55,23,4.0,32),(1,57,13,3.9,16),(105,50,6,5,12)]:
    for _ in range(count):
        x,y = cx+rng.uniform(-w,w),cy+rng.uniform(-d,d)
        if y > north_edge(x)-.45:
            continue
        z = ground_at(x,y)-.25
        r = rng.uniform(.36,2.15)
        radial(rng.choice(['Shale','Shale','Shale light']),x,y,
               [(z,r*.85),(z+r*.33,r),(z+r*.52,r*.68),(z+r*.58,r*.31)],5,rng.uniform(.55,.85))

for side, start, end in [(1,-106,-78),(1,38,103),(-1,52,80)]:
    for x in range(start,end):
        y,w = river_at(x)
        y += side*(w+.41)
        for level in range(2):
            box(rng.choice(['Shale','Bank stone','Shale light']),x+level*.46,y+side*level*.15,
                -.90+level*.29,rng.uniform(.68,.97),.57,.33,.08)

# Industrial estate and its utility yard.
box('Bank stone',-69,45,-1.33,61,23,1.59,.13)
box('Concrete',-69,45,.16,61,23,.165,.11)
for x in range(-98,-39,3):
    box('Concrete',x,33.56,-1.13,.27,.42,1.45,.03)
mesh('Plant apron',[(-99.43,33.57,.331),(-38.57,33.57,.331),(-38.57,56.43,.331),(-99.43,56.43,.331)],[(0,1,2,3)])
perimeter(-69,45,59,22)
box('Brick',-77,45,.30,28,13,7.0,.17)
box('Concrete',-77,45,7.26,28.9,13.9,.36,.12)
box('Mortar',-77,38.45,1.05,27.89,.18,.35)
for z in [2.27,4.50,6.61]:
    box('Roof ridge',-77,38.46,z,27.85,.15,.11)
    box('Roof ridge',-91.0,45,z,.14,12.8,.11)
for i in range(5):
    x = -88.35 + i*5.65
    left,right = x-2.78,x+2.78
    north,south = 51.94,38.06
    roof = [(left,south,7.55),(right,south,9.45),(right,north,9.45),(left,north,7.55)]
    mesh('Steel',roof,[(0,1,2,3)])
    mesh('Brick',[(left,south+.12,7.55),(right,south+.12,7.55),(right,south+.12,9.43)],[(0,1,2)])
    mesh('Brick',[(right,north-.12,7.55),(left,north-.12,7.55),(right,north-.12,9.43)],[(0,1,2)])
    mesh('Glazed roof',[(right,south,7.54),(right,north,7.54),(right,north,9.43),(right,south,9.43)],[(0,1,2,3)])
    for y in [41.2,44.4,47.6,50.8]:
        box('Dark metal',right+.025,y,7.65,.07,.13,1.65)
    for level in [2.6,4.8]:
        for facade,direction in [(38.5,-1),(51.5,1)]:
            box('Mortar',x,facade+.08*direction,level,3.95,.12,1.62)
            box('Window',x,facade+.14*direction,level+.12,3.69,.11,1.37)
            for shift in [-.93,0,.93]:
                box('Steel',x+shift,facade+.215*direction,level+.12,.095,.07,1.38)
for x in [-93,-89,-85]:
    box('Plant closure',x,33.18,.37,1.0,.23,.32,.03)
    rod('Plant closure',(x,33.15,.62),(x,33.15,1.14),.070,6)
strip('Plant closure',[(-93.48,33.15),(-84.48,33.15)],.15,1.04)
for x, height in [(-91.2,26.0),(-84.9,21.8)]:
    radial('Warm brick',x,51,[(.31,1.52),(2.2,1.52),(height-1.7,.91),(height,.91)],20)
    radial('Mortar',x,51,[(height-4.1,.99),(height-3.6,.99)],20)
    radial('Mortar',x,51,[(height-1.0,.96),(height-.6,.96)],20)
    radial('Dark metal',x,51,[(height,.90),(height+.19,.9)],20)
for x,y,r in [(-54,46,4.1),(-44,47,3.45),(-53,52,2.25),(-43,39,2.55)]:
    box('Concrete',x,y,.31,r*2.25,r*2.25,.32,.16)
    radial('Steel',x,y,[(.61,r),(3.35+r*.5,r),(3.7+r*.5,r*.8),(3.9+r*.5,r*.1)],24)
    radial('Painted steel',x,y,[(1.09,r+.015),(1.31,r+.015)],24)
    radial('Painted steel',x,y,[(2.75,r+.015),(2.94,r+.015)],24)
    radial('Dark metal',x+.3,y-.3,[(3.7+r*.5,.48),(4.34+r*.5,.48)],14)
    for angle in [.25,1.30,2.34,3.40,4.44,5.50]:
        tx,ty = x+math.cos(angle)*r*.96,y+math.sin(angle)*r*.96
        rod('Painted steel',(tx,ty,3.35+r*.5),(x, y, 4+r*.5),.067,5)
for i, y in enumerate([39.6,40.5,41.4]):
    z = 2.38+i*.12
    pipe_material = 'Warning paint' if i == 1 else 'Steel'
    path = [(-77,y,1.1),(-77,y,z),(-54,y,z),(-53,y+1,z),(-53,y+3,z),(-53,y+3,1.1)]
    for a,b in zip(path,path[1:]):
        rod(pipe_material,a,b,.17)
for x,y in [(-48,36),(-45,36),(-42,36),(-54,37)]:
    box('Dark metal',x,y,.34,1.4,.93,.36,.06)
    box('Painted steel',x,y,.70,1.35,.88,.51,.05)
    for dz in [0,.19,.38]:
        box('Steel',x,y-.48,.73+dz,1.02,.09,.065)
box('Dark metal',-50,41,2.3,17,.34,.32,.05)
box('Warning paint',-52,40.10,2.12,18,.43,.36,.06)
for x in [-58,-54,-48,-42]:
    box('Painted steel',x,40.1,.33,.2,.21,2.1)
box('Brick',-64,36,.32,9.3,4.8,2.83,.11)
box('Ivory',-64,36,3.12,9.8,5.3,.22,.10)
for x in [-67,-64,-61]:
    box('Window',x,33.56,1.5,1.36,.11,.9)
box('Concrete',-61,23,-.08,4.7,12,.21)
for dx in [-.63,.63]:
    box('Dark metal',-61+dx,22,.13,.34,11.5,.34,.08)
box('Concrete',-72,34,.03,24,2.5,.67,.09)
for x in range(-82,-60,3):
    radial('Dark metal',x,32.88,[(.66,.15),(1.19,.15)],8)
for x,y in [(-62,47),(-61,51)]:
    radial('Plant retrofit',x,y,[(.33,1.45),(4.1,1.45),(4.44,1.08)],18)
    rod('Plant retrofit',(x,y,4.12),(x+3.8,y,4.12),.19)
    rod('Plant retrofit',(x+3.8,y,4.12),(x+3.8,y,1.1),.19)

# Rail and road bridge links both banks.
road = [(-112,16),(-98,20),(-76,14),(-62,5),(-45,-14),(-25,-23),(-7,-21),(15,-16),(32,-22),(49,-43),(71,-51),(113,-47)]
strip('Concrete',road,5.1,.46)
strip('Asphalt',road,3.85,.49)
strip('Road paint',road,.095,.505)
north_road = [(-113,57),(-76,57),(-27,42),(1,29),(23,24),(48,20),(73,13),(97,3),(113,-8)]
strip('Concrete',north_road,5.4,.56)
strip('Asphalt',north_road,4.25,.60)
strip('Road paint',north_road,.10,.625)
strip('Asphalt',[(16,-18),(17,-10),(17,17),(17,25)],4.3,.67)
box('Concrete',17,3.4,.59,5.4,30,.73,.16)
box('Asphalt',17,3.4,1.31,4.35,30,.075)
box('Road paint',17,3.4,1.397,.1,29.5,.028)
for y in [-5.2,10.5]:
    box('Bank stone',17,y,-1,2.6,1.55,2.15,.17)
for x in [14.43,19.57]:
    box('Dark metal',x,3.4,1.9,.15,29.8,.12,.03)
    for y in range(-10,19,2):
        box('Concrete',x,y,1.28,.26,.26,.65,.04)
for x, offset in [(14.32,-1),(19.68,1)]:
    for y in [-7.6,3.1,13.8]:
        rod('Dark metal',(x,y,1.52),(x,y,4.86),.083,7)
        rod('Dark metal',(x,y,4.86),(x-offset*.64,y,5.01),.069,7)
        box('Ivory',x-offset*.69,y,4.93,.27,.17,.08,.02)


def gable(x, y, w, d, z, height, roof, wall):
    points = [(x-w/2,y-d/2,z), (x+w/2,y-d/2,z), (x+w/2,y+d/2,z), (x-w/2,y+d/2,z),
              (x-w/2,y,z+height),(x+w/2,y,z+height)]
    mesh(wall, points, [(0,4,3),(1,2,5)])
    extra=.35
    points = [(x-w/2-extra,y-d/2-extra,z+.10),(x+w/2+extra,y-d/2-extra,z+.10),
              (x+w/2+extra,y+d/2+extra,z+.10),(x-w/2-extra,y+d/2+extra,z+.10),
              (x-w/2-extra,y,z+height+.17),(x+w/2+extra,y,z+height+.17)]
    mesh(roof, points, [(0,1,5,4),(4,5,2,3)])
    box('Roof ridge',x,y,z+height+.15,w+.78,.24,.17,.04)


def house(x, y, w, d, h, wall, roof):
    box('Concrete',x,y,.13,w+.66,d+.66,.22,.07)
    box(wall,x,y,.33,w,d,h,.08)
    gable(x,y,w,d,.32+h,d*.29,roof,wall)
    box('Dark metal',x-.18*w,y-d/2-.07,.34,w*.2,.10,h*.71)
    box('Window',x+.23*w,y-d/2-.07,.34+h*.42,w*.23,.10,h*.33)
    box('Ivory',x+.23*w,y-d/2-.14,.32+h*.40,w*.28,.22,.10)


def shopfront(x,y,width,depth,height,wall):
    house(x,y,width,depth,height,wall,'Roof slate')
    front = y-depth/2
    box('Dark metal',x,front-.071,.40,width*.71,.11,2.06,.055)
    box('Shop green',x,front-.40,2.54,width*.85,.83,.17,.055)
    for dx in (-.29,0,.29):
        box('Mortar',x+dx*width,front-.18,.34,.17,.14,2.18)
    for dx in (-.23,.23):
        box('Window',x+dx*width,front-.06,height*.66,1.17,.11,1.02)
        box('Ivory',x+dx*width,front-.13,height*.66,1.4,.18,.08)
    box('Concrete',x,front-1.05,.08,width+.09,1.4,.24,.06)


def apartment(x, y, w, d, floors, wall):
    h = floors*1.98
    box('Concrete',x,y,.12,w+1.14,d+1.1,.25,.10)
    box(wall,x,y,.33,w,d,h,.12)
    box('Ivory',x,y,h+.23,w+.36,d+.36,.32,.11)
    box('Roof slate',x,y,h+.53,w-.33,d-.34,.09)
    box('Concrete',x-w*.24,y+.55,h+.56,2.55,2.7,1.18,.08)
    columns = round(w/2.7)
    for i in range(columns):
        px = x-w/2+(i+.5)*w/columns
        for j in range(floors):
            z = .9+j*1.98
            box('Ivory',px,y-d/2-.035,z,1.63,.105,1.27)
            box('Window light' if (i*17+j*13+floors)%11 == 3 else 'Window',px,y-d/2-.111,z+.13,1.36,.075,1.01)
            box('Steel',px,y-d/2-.172,z+.13,.086,.053,1.01)
            if i%3 == 1:
                box('Concrete',px,y-d/2-.42,z-.06,1.8,.81,.15,.05)
                box('Painted steel',px,y-d/2-.83,z+.20,1.71,.085,.39)
            box('Window',px,y+d/2+.045,z+.16,1.29,.093,.89)
            box('Concrete',px,y+d/2+.10,z+.14,1.51,.22,.08)
    for j in range(floors):
        z = .88+j*1.98
        box('Window',x+w/2+.058,y,z,.1,1.32,1.06)
    for i in range(2):
        box('Dark metal',x+w*.22+i*1.3,y+.91,h+.60,.74,.68,.6)


# Housing, neighbourhood shops and the town square.
for x,y,w,d,f,m in [(47,41,15.5,7.0,4,'Pale green render'),(69,38,15,7.1,5,'Cream render'),
                      (90,25,13.8,6.9,5,'Cream render'),(49,28,13,7,3,'Ivory'),
                      (73,26,15,7,4,'Warm brick'),(91,13,12.6,7,3,'Pale green render'),
                      (39,49,11,6.4,3,'Cream render'),(63,50,13,6.7,4,'Ivory')]:
    apartment(x,y,w,d,f,m)
strip('Gravel',[(31,32),(55,33),(74,29),(96,19),(107,13)],2.55,.38)
strip('Gravel',[(55,24),(53,46),(54,54)],1.8,.39)
box('Gravel',31,36,.13,10,12,.14,.19)
radial('Concrete',31,36,[(.35,2.3),(.65,2.3)],16)
radial('Water treatment',31,36,[(.65,1.95),(.7,1.95)],20)
for x,y,wall in [(34,18,'Ivory'),(40.5,17,'Cream render'),(47,16,'Warm brick'),(53.5,15,'Ivory'),
                 (63,12,'Concrete'),(69.2,11,'Cream render'),(77,7,'Ivory'),(83.4,5,'Warm brick')]:
    shopfront(x,y,5.72,4.9,rng.uniform(4.1,5.1),wall)
for x,y in [(102,1),(107,5),(-80,-9),(-71,-11),
            (-62,-16),(-70,-19),(-79,-20),(-92,-12),(-98,-7)]:
    house(x,y,rng.uniform(4.7,6.8),rng.uniform(3.9,5.7),rng.uniform(2.7,4),
          rng.choice(['Concrete','Ivory','Brick','Cream render']),rng.choice(['Roof oxide','Roof slate']))

# Water-treatment plant. Recessed settling basins are built from open annular walls.
box('Gravel',66,-33,.21,40,22,.12,.15)
perimeter(66,-33,39.5,21.5,3)
for x,y,r in [(54,-31,4.4),(66,-29,4.8),(77,-33,4.7)]:
    sides = 36
    rings = [(r,.34),(r,.96),(r-.36,1.05),(r-.49,.58)]
    p = [(x+radius*math.cos(i/sides*math.tau), y+radius*math.sin(i/sides*math.tau), z)
         for radius,z in rings for i in range(sides)]
    mesh('Tank rims',p,[(j*sides+i,j*sides+(i+1)%sides,(j+1)*sides+(i+1)%sides,(j+1)*sides+i)
                        for j in range(3) for i in range(sides)],True)
    radial('Water treatment',x,y,[(.54,r-.48),(.58,r-.48)],36)
    box('Painted steel',x,y,1.03,r*1.8,.32,.13)
    radial('Ivory',x,y,[(.58,.58),(1.12,.58),(1.24,.4)],16)
    box('Dark metal',x+.03,y,1.17,4.6,.07,.05)
house(72,-40,10,4.4,2.7,'Ivory','Roof slate')
box('Painted steel',58,-39,.34,7.5,3.8,2.1,.14)
box('Steel',58,-39,2.41,7.98,4.04,.26,.09)
for x in range(55,62,2):
    box('Window',x,-40.97,1.2,1.1,.12,.74)
strip('Concrete',[(67,-22),(67,-16),(63,-13)],1.1,.28)
box('Works expansion',47,-37,.35,3.9,9.6,.26,.10)
for y in [-40.3,-37,-33.7]:
    box('Works expansion',47,y,.58,3.7,2.54,.20,.14)
    radial('Works filters',47,y,[(.77,1.02),(1.63,1.02),(1.74,.82)],16)
    rod('Works filters',(47,y,1.70),(45.56,y,1.70),.108,8)
rod('Works filters',(45.56,-41,1.70),(45.56,-30.6,1.70),.11,8)
for x,side in [(-35,1),(39,1),(67,-1)]:
    center,width = river_at(x)
    y = center+side*(width+1.6)
    z = ground_at(x,y)
    box('River stations',x,y,z,2.3,1.5,.21,.08)
    box('River stations',x,y,z+.21,1.08,.80,1.32,.085)
    radial('River stations',x+.42,y,[(z+.24,.07),(z+2.4,.07)],8)
    radial('Station beacon',x+.42,y,[(z+2.3,.14),(z+2.53,.14)],10)
    rod('Station beacon',(x,y,z+.39),(x,y-side*2.15,-.42),.10)

# Field strips, orchard rows, utility poles and flood-bank paths.
for x,y,w,d in [(-92,-37,27,16),(-60,-43,25,14),(-33,-42,18,13),(100,-33,19,11),(-5,43,17,10)]:
    box('Field soil',x,y,.07,w+.3,d+.3,.16,.13)
    for k in range(round(d/1.23)):
        row = y-d/2+.69+k*1.23
        box(rng.choice(['Leaf','Leaf light','Reed']),x,row,.235,w-.45,.83,.12)
        for quarter in [-.35,-.14,.08,.31]:
            box('Field soil',x+w*quarter,row,.354,rng.uniform(.09,.45),.91,.027)
for x,y in [(23,23),(39,23),(57,17),(80,10),(98,-1),(-97,18),(-81,11),(-46,-15),(-27,-25),(29,-23),(91,-47)]:
    radial('Trunk',x,y,[(.30,.13),(4.9,.1)],8)
    box('Steel',x,y,4.48,1.23,.15,.18,.035)


def tree(x,y,z,scale,willow=False):
    height = rng.uniform(2.2,3.7)*scale
    radial('Trunk',x,y,[(z,.145*scale),(z+height,.073*scale)],7)
    for i in range(4):
        sx, sy = rng.uniform(-1,1)*scale, rng.uniform(-1,1)*scale
        cz = z+height+rng.uniform(-.6,.65)*scale
        r = rng.uniform(.72,1.46)*scale
        material = 'Willow' if willow and i%2 == 0 else rng.choice(['Leaf','Leaf light','Leaf shade'])
        radial(material,x+sx,y+sy,
               [(cz-r*.76,r*.27),(cz-r*.32,r*.83),(cz+r*.14,r),(cz+r*.65,r*.62),(cz+r*.92,r*.06)],
               rng.choice([7,8,10]), .88 if willow else 1)


for _ in range(170):
    x = rng.uniform(-112,112)
    y = rng.uniform(-57,58)
    mid,width = river_at(x)
    bank_gap = abs(y-mid)-width
    if (not south_edge(x)+.8 < y < north_edge(x)-.8 or bank_gap < 1.0
        or (-101<x<-37 and 33<y<56) or (30<x<101 and 0<y<49)
        or (44<x<88 and -46<y<-21) or (-107<x<-24 and -52<y<-27) or 10<x<23 and -21<y<27):
        continue
    tree(x,y,ground_at(x,y)-.11,rng.uniform(.51,1.10), bank_gap < 9)

for x,y in [(-102,5),(-89,0),(-36,-11),(-21,-14),(-14,-15),(-7,-15),(4,-11),(26,-6),(35,-7),
            (29,21),(59,-15),(82,-28),(101,-38),(33,45),(39,38),(52,35),(62,33),(78,22),(93,9),(99,13),
            (49,-45),(64,-46),(88,-33)]:
    tree(x,y,.32,rng.uniform(.67,1.14),True)

# Group the woodland in groves so that the industrial and residential banks read distinctly.
for cx,cy,spread_x,spread_y,count in [(-17,51,23,6,53),(17,43,10,8,22),(103,41,9,10,26),(-97,-49,11,6,15)]:
    for _ in range(count):
        x,y = cx+rng.uniform(-spread_x,spread_x),cy+rng.uniform(-spread_y,spread_y)
        if not -112 < x < 112 or not south_edge(x)+1 < y < north_edge(x)-1:
            continue
        if (-43<x<-37 and y<45) or (32<x<99 and 0<y<50) or (-106<x<-78 and -48<y<-26):
            continue
        tree(x,y,ground_at(x,y)-.16,rng.uniform(.64,1.36))

# Give the slopes uneven canopy contours with dense stands around open ground.
woods_rng = random.Random(428)


def woodland_crown(x,y,z,r,material,tall=False):
    height = r * (2.30 if tall else 1.59)
    levels = [(0,.24),(.27,.93),(.52,1),(.77,.73),(1,.15)]
    sides = 7
    rotation = woods_rng.uniform(0,math.tau)
    points = []
    for lift, radius in levels:
        for i in range(sides):
            angle = rotation+i*math.tau/sides
            scale = r*radius*woods_rng.uniform(.84,1.16)
            points.append((x+math.cos(angle)*scale+lift*r*.18,
                           y+math.sin(angle)*scale*.85,z+lift*height+woods_rng.uniform(-.09,.09)*r))
    last = (len(levels)-1)*sides
    faces = [tuple(range(last,last+sides))]
    faces += [(j*sides+i,j*sides+(i+1)%sides,(j+1)*sides+(i+1)%sides,(j+1)*sides+i)
              for j in range(len(levels)-1) for i in range(sides)]
    mesh(material,points,faces,True)


for cx,cy,sx,sy,count in [(-163,87,54,27,105),(-51,87,45,23,95),(38,80,40,19,75),
                           (130,71,45,20,74),(170,-80,41,31,69),(-71,-93,47,20,74),(-200,-73,42,30,82)]:
    for _ in range(round(count*1.5)):
        x,y = cx+woods_rng.uniform(-sx,sx),cy+woods_rng.uniform(-sy,sy)
        if south_edge(x) < y < north_edge(x):
            continue
        grove = math.sin(x*.104+y*.071)+math.cos(y*.167-x*.055)
        if grove < -.55 and woods_rng.random() < .82:
            continue
        z = valley_ground(x,y)-.31
        r = woods_rng.uniform(.8,2.75)
        mat = woods_rng.choice(['Leaf','Leaf shade','Forest','Forest','Conifer'])
        woodland_crown(x,y,z,r,mat,tall=mat == 'Conifer')
        if grove > .4:
            dx,dy = woods_rng.uniform(-1.8,1.8),woods_rng.uniform(-1.7,1.7)
            woodland_crown(x+dx,y+dy,valley_ground(x+dx,y+dy)-.25,r*.67,'Forest')
    for _ in range(count//12):
        x,y = cx+woods_rng.uniform(-sx,sx),cy+woods_rng.uniform(-sy,sy)
        if south_edge(x) < y < north_edge(x):
            continue
        z = valley_ground(x,y)-1.22
        r = woods_rng.uniform(1.3,3.4)
        radial('Shale',x,y,[(z,r*.65),(z+r*.47,r),(z+r*.86,r*.62),(z+r*1.09,r*.19)],6,.72)

for cx,cy in [(-191,112),(-93,122),(-48,126),(12,116),(87,107),(158,102),(-154,-119),(-54,-117),(85,-103)]:
    for _ in range(46):
        x,y = cx+woods_rng.gauss(0,17),cy+woods_rng.gauss(0,9)
        if south_edge(x) < y < north_edge(x):
            continue
        woodland_crown(x,y,valley_ground(x,y)-.65,woods_rng.uniform(1.8,3.35),
                       woods_rng.choice(['Forest','Forest','Conifer']))

for x,y,z in [(17,-2,1.43),(17,6,1.43),(-44,-15,.52),(86,-48,.52),(22,24,.64),(98,2,.64)]:
    box('Dark metal',x,y,z,1.45,2.68,.36,.09)
    box(rng.choice(['Cream render','Boat red','Painted steel']),x,y,z+.30,1.38,2.56,.58,.16)
    box('Window',x,y+.37,z+.84,1.20,1.15,.14,.06)

for i in range(178):
    x = rng.uniform(-113,113)
    y,w = river_at(x)
    side = rng.choice([-1,1])
    y += side*(w+rng.uniform(.5,3.1))
    height = rng.uniform(.20,.83)
    radial('Reed',x,y,[(-.21,.09),(height,.055),(height+.17,.012)],4)

for cx, side in [(-93,-1),(-46,1),(-25,-1),(9,1),(56,-1),(91,1)]:
    for _ in range(26):
        x = cx+rng.uniform(-7,7)
        mid,w = river_at(x)
        y = mid+side*(w + rng.uniform(.4,2.38))
        z = ground_at(x,y)-.05
        h = rng.uniform(.35,1.28)
        rod('Reed',(x,y,z),(x+rng.uniform(-.19,.19),y+side*.14,z+h),.075,4)
        rod('Leaf light',(x,y,z+h*.30),(x+.34,y+side*.22,z+h*.71),.058,4)


def barge(x,y):
    ring = [(x-4.8,y-.72),(x-4.8,y+.69),(x+3.1,y+.76),(x+5,y+.38),(x+5,y-.37),(x+3.1,y-.76)]
    slab('Boat blue',list(reversed(ring)),-.93,-.24)
    box('Dark metal',x+.7,y,-.24,5.35,1.12,.16)
    box('Boat red',x+.4,y,-.08,3.45,1,.66,.09)
    box('Ivory',x-3.29,y,-.23,2.24,1.29,1.09,.14)
    box('Window',x-2.17,y,.32,.06,1.02,.32)
    radial('Dark metal',x-3.67,y,[(.76,.1),(1.36,.07)],6)


barge(-17,-1.5)
barge(88,-20)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
texture_directory = ROOT / 'model' / 'river-textures'
surface_specs = {
    'Terrain': ('meadow',13.8,.42), 'Brick': ('brick',4.8,.62), 'Warm brick': ('brick',3.9,.51),
    'Concrete': ('concrete',5.8,.48), 'Cream render': ('concrete',4.6,.28),
    'Plant apron': ('concrete',8.0,.42), 'Shale': ('stone',6.0,.67), 'Shale light': ('stone',6.6,.51),
    'Bank stone': ('stone',4.2,.59), 'Roof slate': ('tile',3.9,.59), 'Roof oxide': ('tile',4.2,.57),
    'Steel': ('steel',5.7,.60), 'Asphalt': ('road',6.9,.36),
}


def add_surface_textures(data, material, bsdf, spec):
    stem, scale, strength = spec
    uv = data.uv_layers.new(name='Surface')
    for polygon in data.polygons:
        nx,ny,nz = map(abs,polygon.normal)
        for index in polygon.loop_indices:
            x,y,z = data.vertices[data.loops[index].vertex_index].co
            axes = (x,y) if nz >= max(nx,ny) else ((y,z) if nx > ny else (x,z))
            uv.data[index].uv = (axes[0]/scale, axes[1]/scale)
    nodes = material.node_tree.nodes
    diffuse = nodes.new('ShaderNodeTexImage')
    diffuse.image = bpy.data.images.load(str(texture_directory / f'{stem}-diff.jpg'), check_existing=True)
    material.node_tree.links.new(diffuse.outputs['Color'],bsdf.inputs['Base Color'])
    detail = nodes.new('ShaderNodeTexImage')
    detail.image = bpy.data.images.load(str(texture_directory / f'{stem}-nor_gl.jpg'), check_existing=True)
    detail.image.colorspace_settings.name = 'Non-Color'
    normal = nodes.new('ShaderNodeNormalMap')
    normal.inputs['Strength'].default_value = strength
    material.node_tree.links.new(detail.outputs['Color'], normal.inputs['Color'])
    material.node_tree.links.new(normal.outputs['Normal'],bsdf.inputs['Normal'])


for name, (points, faces, smoothing) in batches.items():
    data = bpy.data.meshes.new(name)
    data.from_pydata(points, [], faces)
    data.update()
    for polygon, smooth in zip(data.polygons, smoothing):
        polygon.use_smooth = smooth
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    color = (*linear_color(palette[name]),1)
    mat.diffuse_color = color
    bsdf.inputs['Base Color'].default_value = color
    bsdf.inputs['Roughness'].default_value = .83
    if name in {'Steel','Painted steel','Fence','Dark metal'}:
        bsdf.inputs['Metallic'].default_value = .10
        bsdf.inputs['Roughness'].default_value = .67
    if name == 'Station beacon':
        bsdf.inputs['Emission Color'].default_value = color
        bsdf.inputs['Emission Strength'].default_value = .48
    if name in surface_specs:
        add_surface_textures(data,mat,bsdf,surface_specs[name])
    if name == 'Terrain':
        vertex = data.color_attributes.new(name='Terrain tint', type='BYTE_COLOR', domain='POINT')
        for value,color in zip(vertex.data,terrain_colors):
            value.color = color
    if name == 'River surface':
        uv = data.uv_layers.new(name='Channel')
        for loop, coord in zip(data.loops, uv.data):
            coord.uv = ((loop.vertex_index // 2) / (len(xs)-1), loop.vertex_index % 2)
    if name == 'Plant apron':
        uv = data.uv_layers.new(name='Lightmap')
        for loop, coord in zip(data.loops, uv.data):
            x,y,_ = data.vertices[loop.vertex_index].co
            coord.uv = (.02 + .96*(x+99.43)/60.86, .02 + .96*(y-33.57)/22.86)
    data.materials.append(mat)
    obj = bpy.data.objects.new(name,data)
    bpy.context.collection.objects.link(obj)

# Store static contact occlusion in the bank's vertex colors for the real-time scene.
overlays = {'County boundary','Plant closure','Works expansion','Works filters','Plant retrofit','River stations','Station beacon'}
terrain = bpy.data.objects['Terrain']
tint = terrain.data.color_attributes['Terrain tint']
depsgraph = bpy.context.evaluated_depsgraph_get()
occlusion_rays = [Vector((.70*math.cos(i*math.tau/8),.70*math.sin(i*math.tau/8),.714)) for i in range(8)]
for vertex, tone in zip(terrain.data.vertices, tint.data):
    origin = vertex.co + Vector((0,0,.11))
    if abs(origin.x)>118 or abs(origin.y)>61:
        continue
    blocked = 0
    for direction in occlusion_rays:
        hit, point, _, _, obj, _ = scene.ray_cast(depsgraph, origin, direction, distance=7.5)
        if hit and obj != terrain and obj.name not in overlays:
            blocked += 1 - .55 * (point-origin).length/7.5
    r,g,b,a = tone.color
    shade = 1 - blocked*.059
    tone.color = (r*shade,g*shade,b*shade,a)


def empty(name, location):
    obj = bpy.data.objects.new(name,None)
    obj.location = location
    obj.empty_display_size = 2.8
    bpy.context.collection.objects.link(obj)


anchors = {
    'plant': (-71,37,9.0), 'outfall': (-62,22,1.0), 'bridge': (17,3.4,5.6),
    'homes': (63,27,10.2), 'works': (65,-32,3.4), 'intake': (67,-15,1.2),
}
for key, location in anchors.items():
    empty(f'anchor_{key}',location)


def place_camera(name, target, offset, lens):
    origin = Vector(target) + Vector(offset)
    data = bpy.data.cameras.new(name)
    data.lens = lens
    camera = bpy.data.objects.new(name,data)
    camera.location = origin
    camera.rotation_euler = (Vector(target)-origin).to_track_quat('-Z','Y').to_euler()
    bpy.context.collection.objects.link(camera)
    return camera


scene.camera = place_camera('Valley', (3,0,7),(88,-232,81),29)
place_camera('Industrial bank', (-69,39,9),(22,-98,28),41)
place_camera('Downstream banks', (62,0,5),(38,-124,46),41)
world = bpy.data.worlds.new('Valley sky')
world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (.58,.72,.85,1)
world.node_tree.nodes['Background'].inputs['Strength'].default_value = .5
scene.world = world
sun_data = bpy.data.lights.new('Southwest sun','SUN')
sun_data.energy = 2.6
sun_data.angle = math.radians(4)
sun_data.color = (1,.84,.64)
sun = bpy.data.objects.new('Southwest sun',sun_data)
sun.rotation_euler = Vector((.60,.35,-.79)).to_track_quat('-Z','Y').to_euler()
bpy.context.collection.objects.link(sun)
scene.view_settings.view_transform = 'AgX'


def bake_lightmap():
    apron = bpy.data.objects['Plant apron']
    material = apron.data.materials[0]
    lightmap = bpy.data.images.new('Industrial yard indirect',512,512,alpha=False,float_buffer=True)
    lightmap.colorspace_settings.name = 'Linear Rec.709'
    node = material.node_tree.nodes.new('ShaderNodeTexImage')
    node.label = 'Baked indirect illumination'
    node.image = lightmap
    material.node_tree.nodes.active = node
    bpy.ops.object.select_all(action='DESELECT')
    apron.select_set(True)
    bpy.context.view_layer.objects.active = apron
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 20
    scene.render.bake.use_pass_direct = False
    scene.render.bake.use_pass_indirect = True
    scene.render.bake.use_pass_color = False
    hidden_objects = [bpy.data.objects[name] for name in overlays]
    for obj in hidden_objects:
        obj.hide_render = True
    bpy.ops.object.bake(type='DIFFUSE', uv_layer='Lightmap', margin=7)
    for obj in hidden_objects:
        obj.hide_render = False
    lightmap.filepath_raw = str(ROOT / 'civ' / 'assets' / 'river-light.png')
    lightmap.file_format = 'PNG'
    lightmap.save()


if '--skip-lightmap' not in sys.argv:
    bake_lightmap()
bpy.ops.file.pack_all()
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'model' / 'river-valley.blend'), compress=True)

out = ROOT / 'civ/assets/river.glb'
out.parent.mkdir(exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', export_yup=True,
                         export_animations=False, export_materials='EXPORT', export_all_vertex_colors=True,
                         export_vertex_color='ACTIVE', export_cameras=False, export_lights=False)
print(f'{out.relative_to(ROOT)} · {out.stat().st_size:,} bytes')
