"""Offline Blender fit of the two V6 speaking parts. See docs/story/CAST_AUDIT.md.
Keep the original bind, face UVs, weights, props and animations byte-for-byte.
GNM face basis and semantic regions inform rest geometry, never runtime inference.
"""
import argparse
import hashlib
import json
import struct
import subprocess
import sys
from pathlib import Path
import bpy
from mathutils.kdtree import KDTree
import numpy as np

WEIGHTS_SHA = "262c7a3ff1a3b28926b3b251324a58c465eace7a8d1950c9da28f41db3556353"
SOURCE = "4b26a39cf5ee41d4c654a4941b07d45bbc2a5cec"
DTYPES = {5121: "u1", 5123: "<u2", 5126: "<f4"}
LENGTH = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}


class CastFile:
    """Patch only changed streams. Repack so the old streams don't cost VRAM or bytes."""
    def __init__(self, data):
        length = struct.unpack_from("<I", data, 12)[0]
        self.doc = json.loads(data[20:20+length])
        self.blocks = []
        for v in self.doc['bufferViews']:
            assert not v.get('byteStride') and v['buffer'] == 0
            base = 28 + length + v.get("byteOffset", 0)
            self.blocks.append(bytearray(data[base:base+v['byteLength']]))

    def get(self, index):
        a = self.doc["accessors"][index]
        assert not a.get("byteOffset")
        return np.frombuffer(self.blocks[a['bufferView']], dtype=DTYPES[a["componentType"]]).reshape(a['count'], LENGTH[a['type']])

    def put(self, index, data):
        a = self.doc["accessors"][index]
        assert not a.get("byteOffset")
        view = a['bufferView']
        self.blocks[view] = data.astype(DTYPES[a["componentType"]]).tobytes()
        a["count"] = len(data)
        if "min" in a:
            a['min'], a['max'] = data.min(axis=0).tolist(), data.max(axis=0).tolist()

    def colours(self, attrs, data):
        assert "COLOR_0" not in attrs
        rgba = np.ones((len(data),4), dtype=np.uint8) * 255
        rgba[:, :3] = np.rint(255 * np.clip(data, 0, 1))
        attrs["COLOR_0"] = len(self.doc['accessors'])
        self.doc['accessors'].append(dict(bufferView=len(self.blocks), componentType=5121,
                                          normalized=True, count=len(data), type="VEC4"))
        self.doc['bufferViews'].append(dict(buffer=0, target=34962))
        self.blocks.append(rgba.tobytes())

    def save(self, path):
        binary = bytearray()
        for view, block in zip(self.doc['bufferViews'], self.blocks):
            view.update(byteOffset=len(binary), byteLength=len(block))
            binary.extend(block)
            binary.extend(bytes(-len(binary) % 4))
        self.doc['buffers'][0]['byteLength'] = len(binary)
        self.doc["asset"]["copyright"] = "Adapted Microsoft Rocketbox (MIT) and Google GNM Body v4 (Apache-2.0). See CAST-NOTICE.txt"
        buf = json.dumps(self.doc, separators=(',', ':')).encode()
        buf += b' ' * (-len(buf) % 4)
        path.parent.mkdir(exist_ok=True, parents=True)
        path.write_bytes(struct.pack('<4s4I',b'glTF',2,28+len(buf)+len(binary),len(buf),0x4e4f534a)
                         + buf + struct.pack('<I4s', len(binary), b'BIN\0') + binary)


def fade(x, a, b):
    u = np.clip((x-a)/(b-a), 0, 1)
    return u*u*(3-2*u)


def surface_normals(p, faces):
    mesh = bpy.data.meshes.new('Wardrobe fit')
    mesh.from_pydata(p.tolist(), [], faces.tolist())
    mesh.update()
    normals = np.empty_like(p, dtype=np.float32)
    mesh.vertices.foreach_get("normal", normals.ravel())
    bpy.data.meshes.remove(mesh)
    return normals


def identity(g, basis, older):
    names = list(g["identity_names"])
    # Distinct rest shapes. Preserve lip and orbital borders on the destination.
    strength = [2.1,-2.8,0,3.2,-2.3,1.8] if older else [-2.2,1.9,2.1,-2.7,.5,-2.9]
    deformation = sum(w * basis[names.index(f"face_{k:03}")] for k,w in enumerate(strength))
    masks = dict(zip(g['vertex_group_names'], g['vertex_groups']))
    use = np.flatnonzero(masks["skin_exterior"] * masks["head"])
    def zone(*areas):
        return sum(masks[k + "_region"] for k in areas)[use]
    semantic = np.stack([zone("right_cheek", "left_cheek", "nose"),
                         zone("right_infraorbital","left_infraorbital","right_orbital","left_orbital"),
                         zone("right_zygomatic","left_zygomatic"), zone("chin")],1)
    # Both bind spaces are in metres, +Y up. Register at eye midpoint and eye spacing.
    rot = np.array([-1.,1.,-1.])
    joint = dict(zip(g["joint_names"],g["template_joint_positions"]))
    eyes = [joint[k] for k in joint if 'eye' in k and 'lid' not in k]
    assert len(eyes) == 2
    eye = np.mean(eyes, axis=0)
    span = np.linalg.norm(eyes[0]-eyes[1])
    assert .055 < span < .07
    donor = ((g["template_vertex_positions"][use]-eye)*rot*.061/span + [0,1.5917,-.0899])
    tree = KDTree(len(use))
    for k, p in enumerate(donor):
        tree.insert(p, k)
    tree.balance()
    return tree, donor, deformation[use]*rot, semantic


def fit_face(file, donor, older):
    tree, surface, deformation, regions = donor
    part = file.doc['meshes'][2]['primitives'][1]
    attrs = part['attributes']
    source = file.get(attrs['POSITION'])
    p = source.copy()
    n = file.get(attrs['NORMAL'])
    js = file.get(attrs['JOINTS_0'])
    eye = np.isin(js[:,0], (6,7))
    x,y,z = np.abs(source[:,0]), source[:,1], source[:,2]
    face = (y > 1.46) & (z < -.054) & ~eye
    semantics = np.zeros((len(p), 4))
    for i in np.flatnonzero(face):
        hits = tree.find_n(source[i], 16)
        ids = [j for _,j,_ in hits]
        d = np.array([r for _,_,r in hits])
        w = 1 / (.00004 + d*d)
        w /= w.sum()
        influence = fade(d[0], .033, .006)
        semantics[i] = (w @ regions[ids]) * influence
        # Transfer low-frequency shape and a fraction of the actual surface relief.
        delta = (w @ deformation[ids]) + .19*(w @ surface[ids] - p[i])
        # The lid, mouth opening, scalp, throat and jaw hinge keep their old registration.
        lock = max(fade(abs(y[i]-1.591), .019, .008) * fade(abs(x[i]-.032),.028,.017),
                   fade(abs(y[i]-1.519),.024,.012)*fade(x[i],.044,.029),
                   fade(y[i],1.47,1.45), fade(y[i],1.633,1.659), fade(x[i],.049,.075))
        p[i] += delta * ((1-lock)*influence*fade(z[i],-.055,-.08)*min(1,.004/max(1e-8,np.linalg.norm(delta))))
    faces = file.get(part['indices']).reshape((-1,3))
    normals = n + surface_normals(p,faces) - surface_normals(source,faces)
    normals /= np.maximum(1e-8, np.linalg.norm(normals,axis=1,keepdims=True))
    # Darken the throat under the jacket and the eye socket, warm the cheek and nose.
    cheek, orbit, bone, chin = semantics.T
    tint = np.ones_like(p)
    tint -= cheek[:,None]*[.025,.14,.16]
    tint -= orbit[:,None]*[.23,.26,.24]
    tint -= chin[:,None]*([.07,.06,.04] if older else [.17,.15,.11])
    tint -= bone[:,None]*[.018,.067,.08]
    tint *= (.48+.52*fade(y,1.42,1.51))[:,None]
    tint[eye] = [.82,.82,.79]
    print('Face vertices moved / max mm:', np.count_nonzero(np.any(source!=p,axis=1)),
          round(float(np.linalg.norm(p-source, axis=1).max())*1000,3))
    file.put(attrs['POSITION'], p)
    file.put(attrs['NORMAL'], normals)
    file.colours(attrs, tint)


def fit_jacket(file, streams):
    """Fit the old live knit correction in bind space before sewing the raised collar."""
    coat, skin = file.doc["meshes"][2]["primitives"]
    idx = skin["attributes"]["POSITION"]
    neck = file.get(idx).copy()
    neck[:,1] -= .047*fade(neck[:,1],1.463,1.44)
    file.put(idx,neck)
    idx = coat["attributes"]["POSITION"]
    seam = file.get(idx).copy()
    x,y,z = seam.copy().T
    fold = fade(y,1.367,1.455)*fade(abs(x),.151,.092)*fade(z,.087,.026)
    seam[:,0] += .005*np.sign(x)*fold
    seam[:,1] -= .034*fold
    seam[:,2] -= .011*fold*fade(-z,0,.05)
    # Back off the placket underneath the knitted panel at the buckle.
    seam[:,2] += .023*fade(abs(x),.06,.025)*fade(y,1.23,1.15)*fade(y,.89,.976)*fade(z,-.075,-.11)
    file.put(idx,seam)
    p, c = streams['POSITION'], streams['COLOR_0']
    x,y,z = p.copy().T
    joints = streams['JOINTS_0'][:,0]
    pelvis = joints==0
    spine = (joints>=1)&(joints<=3)
    knit = spine & (y>1.35)&(abs(x)<.07)&(c[:,0]>.09)
    upper = knit & (y>1.4)
    p[pelvis] *= [.924,1,.926]
    c[pelvis] *= 1.74
    edge = (x[upper]/.036)**2
    p[upper,1] = 1.413+.006*edge
    p[upper,2] = -.070+.010*edge
    c[upper] *= .36
    front = spine & ~upper & (z<0)
    p[front,1] -= .034*fade(y[front],1.36,1.47)
    p[front,2] -= .016*fade(y[front],1.36,1.47)+.006*((abs(x[front])<.071)&(y[front]>1.06))
    c[front & knit] *= (1-.43*fade(y[front & knit],1.35,1.4))[:,None]
    c[front & ~knit & (abs(x)>.066) & (y>1.31)] *= 1.62


def tailor(file, older):
    part = file.doc["meshes"][0]['primitives'][0]
    attrs = part["attributes"]
    streams = {k:file.get(a).copy() for k,a in attrs.items()}
    if not older:
        fit_jacket(file, streams)
    pos, color = streams["POSITION"], streams["COLOR_0"]
    hair = streams['JOINTS_0'][:,0] == 5
    # Tuck the exposed ends of the side locks into the diffuse hairline.
    x,y,z = pos[hair].T
    dark = fade(y,1.667,1.57)
    edge = fade(z,-.019,-.065)
    new = pos[hair]
    new[:,0] *= 1 - (.032 if older else .135)*edge
    new[:,2] += edge*(.003 if older else .009)
    new[:,1] -= (.002 if older else .007)*fade(y,1.63,1.68)
    # Pin swept locks to each actor's own fitted head. An unrooted tip
    # breaks silhouette when leaning down in front of the dashboard.
    from mathutils.bvhtree import BVHTree
    head = file.doc["meshes"][2]["primitives"][1]
    scalp = BVHTree.FromPolygons(file.get(head["attributes"]["POSITION"]).tolist(),
                                  file.get(head["indices"]).reshape(-1,3).tolist(), all_triangles=True)
    if older:
        # Break the shelf above the ear. Keep the widow's peak, thin the
        # comb-over and let the textured grey undercut show at the nape.
        wave = .004*np.cos(z*327+x*71)+.002*np.sin(y*341-z*124)
        short = fade(y+wave,1.679,1.601)
        side = fade(abs(x),.032,.064)
        nape = fade(z,.023,.085)
        new[:,0] *= 1-.133*short*side
        new[:,2] -= .015*short*nape
        new[:,1] -= .003*fade(y,1.643,1.69)
        for i,v in enumerate(new):
            point,normal,_,distance = scalp.find_nearest(v)
            outside = np.dot(v-point,normal)>0.
            if outside:
                # Thinner streaks at the temples and a broken, receding crown.
                loft = .0014 + wave[i]*.18 - .0025*fade(y[i],1.646,1.684)
                new[i] = point + normal * min(distance,loft)
        # Closely held locks follow the skull. Preserve only slight
        # ridges instead of lighting each ribbon like a separate tube.
        direction = new - [0,1.597,-.009]
        direction /= np.linalg.norm(direction,axis=1,keepdims=True)
        normal = .18*streams["NORMAL"][hair]+.82*direction
        streams["NORMAL"][hair] = normal/np.linalg.norm(normal,axis=1,keepdims=True)
        color[hair] *= (.75-.14*short+.08*np.sin(522*y-233*z))[:,None]
    else:
        # Close little pinholes in the sweep. Root each tip against the
        # actual underlying scalp instead of floating intersecting sheets.
        for i,v in enumerate(new):
            point,normal,_,distance = scalp.find_nearest(v)
            outside = np.dot(v-point,normal)>0.
            if outside:
                new[i] -= (v-point)*(.5+.44*edge[i])
        # Blend the temples into the short cropped underlying hair. The
        # outer third of the nape also falls inside the hairline.
        tips = .007*np.sin(y*631+x*57)+.0045*np.sin(364*y)
        temples = fade(abs(x),.038,.064) * fade(z+tips,.049,-.024)
        short = fade(y+tips,1.678,1.622)
        nape = fade(z,.042,.086)*fade(y,1.643,1.565)
        new[:,0] *= 1-.095*temples-.106*short
        new[:,2] += .007*fade(z,-.069,-.084) - .010*nape
        new[:,1] -= .004*fade(y,1.64,1.69)
        direction = new - [0,1.604,-.008]
        direction /= np.linalg.norm(direction,axis=1,keepdims=True)
        streams["NORMAL"][hair] = direction
    pos[hair] = new
    color[hair] *= ((1-.34*dark-.13*edge) * (.91+.07*np.cos(141*z+237*y+19*x)))[:,None]
    # Ribbed inner collar with a turned-under edge fused into the existing wool draw.
    sides = 40
    t = np.arange(sides)*2*np.pi/sides
    back = .5-.5*np.cos(t)
    ring = []
    values = []
    joints = []
    for length, radius, shade, flex in [(-.060,1.29,.43,.015),(-.02,1.14,.83,.14),
                                      (-.006,1.12,.97,.22),(0,1.06,1.3,.27),
                                      (-.001,.95,.89,.30),(-.009,.81,.49,.34),(-.028,.78,.3,.24)]:
        ring.extend(zip((.069 if older else .073)*radius*np.sin(t), (1.430 if older else 1.434)+length+.042*back+.0038*np.sin(3*t+1)+.0014*np.sin(7*t),
                        -(.071 if older else .078)*radius*np.cos(t)+.002))
        values.extend((shade * (.81+.19*np.cos(20*t)+.07*np.sin(6*t+.9)))[:,None] *
                      ([.051,.046,.039] if older else [.060,.064,.055]))
        joints.extend([[1-flex,flex,0,0]]*sides)
    ring = np.array(ring, dtype=np.float32)
    tri = []
    for i in range(len(ring)-sides):
        j = i+1 if i%sides != sides-1 else i+1-sides
        tri.extend([(i,i+sides,j),(j,i+sides,j+sides)])
    tri = np.array(tri)
    additions = dict(POSITION=ring, NORMAL=surface_normals(ring,tri), COLOR_0=values,
                     JOINTS_0=[[3,4,0,0]]*len(ring), WEIGHTS_0=joints)
    for k,index in attrs.items():
        file.put(index,np.vstack([streams[k],additions[k]]).astype(streams[k].dtype))
    file.put(part['indices'],np.vstack([file.get(part['indices']), (tri+len(pos)).reshape(-1,1)]))


def run():
    parser=argparse.ArgumentParser()
    parser.add_argument('--weights',type=Path,required=True)
    parser.add_argument('--output',type=Path,required=True)
    args=parser.parse_args(sys.argv[sys.argv.index('--')+1:])
    if hashlib.sha256(args.weights.read_bytes()).hexdigest() != WEIGHTS_SHA:
        raise ValueError('Expected pinned Google GNM Body v4 data')
    with np.load(args.weights,allow_pickle=False) as g:
        basis=g['vertex_identity_basis']
        for name in ('photographer','hitchhiker'):
            older=name=='photographer'
            donor=identity(g,basis,older)
            for tier in ('narrative','phone'):
                filename=f'public/assets/{tier}/people/{name}.glb'
                original=subprocess.check_output(['git','show',SOURCE+':'+filename])
                asset=CastFile(original)
                fit_face(asset,donor,older)
                tailor(asset,older)
                dest=args.output / ('phone' if tier=='phone' else '') / (name+'.glb')
                asset.save(dest)
                print(dest, dest.stat().st_size, 'bytes')


if __name__=='__main__':
    run()
