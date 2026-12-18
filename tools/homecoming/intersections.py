"""Report *all* surface crossings, including desired hand and cushion contacts."""
import json, struct, collections, os
from pathlib import Path
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
folder=Path('artifacts/homecoming')
data=json.loads((folder/'mesh.json').read_text())
bind=data['bind']
def triples(x): return list(zip(*[iter(x)]*3))
faces=triples(bind['triangles'])
labels=[collections.Counter(bind['names'][j] for j in tri).most_common(1)[0][0] for tri in faces]
verts=triples(data['carriage']['positions'])
body=[];door=[];indices=[];moving=[]
for i,tri in enumerate(triples(data['carriage']['triangles'])):
    active=11026<=i<12209 or 13392+70<=i<13392+74
    (door if active else body).append(tri)
    (moving if active else indices).append(i)
fixed=BVHTree.FromPolygons(verts,body,all_triangles=True)
hinge=Vector((-.867,.72,-.806))
door_pts=set(i for tri in door for i in tri)
unit=struct.Struct('<%df'%len(bind['positions']))
report=[]
contact=[]
def part(names):
    return [f for f,n in zip(faces,labels) if any(n.startswith(a) for a in names)]
left=part(['L_Hand'])
right=part(['R_Hand'])
lap=part(['L_Thigh','R_Thigh','L_Calf','R_Calf','Pelvis','Spine'])
sleeves=[part([s+'_Forearm']) for s in ('L','R')]
coat=part(['Spine','Pelvis'])
leftPoints=set(i for f in left for i in f)
rightPoints=set(i for f in right for i in f)
def distance(points,ids,tree):
    return round(1000*min(tree.find_nearest(points[i])[3] for i in ids),1)

with open(folder/'poses.bin','rb') as stream:
    for t,angle in data['frames']:
        p=triples(unit.unpack(stream.read(unit.size)))
        skin=BVHTree.FromPolygons(p,faces,all_triangles=True)
        pts=verts.copy()
        q=Matrix.Rotation(-angle,3,'Y')
        for i in door_pts: pts[i]=q@(Vector(verts[i])-hinge)+hinge
        panel=BVHTree.FromPolygons(pts,door,all_triangles=True)
        hits=collections.defaultdict(list)
        for surface,tree,ids in [('door',panel,moving),('body',fixed,indices)]:
            for a,b in skin.overlap(tree):
                j=ids[b]
                spot='glass' if j>=13392 else 'cushion' if 7447<=j<7655 or 7066<=j<7306 else surface
                hits[(spot,labels[a])].append(ids[b])
        l=BVHTree.FromPolygons(p,left,all_triangles=True)
        r=BVHTree.FromPolygons(p,right,all_triangles=True)
        pants=BVHTree.FromPolygons(p,lap,all_triangles=True)
        a1,a2=[BVHTree.FromPolygons(p,group,all_triangles=True) for group in sleeves]
        torso=BVHTree.FromPolygons(p,coat,all_triangles=True)
        for a,b,k in [(a1,torso,'sleeveL'),(a2,torso,'sleeveR'),(l,r,'palms'),(l,pants,'lapL'),(r,pants,'lapR')]:
            hitsHere=a.overlap(b)
            if hitsHere:hits[('self',k)]=[i for i,j in hitsHere]
        if os.environ.get('CONTACTS')=='1' and 0<=t<=5.6:
            handle=BVHTree.FromPolygons(pts,[tri for j,tri in zip(moving,door) if 12029<=j<12135],all_triangles=True)
            contact.append([round(t,4),distance(p,leftPoints,panel),distance(p,rightPoints,panel),distance(p,leftPoints,handle)])
        elif os.environ.get('CONTACTS')=='1' and t>5.6:
            contact.append([round(t,4),distance(p,leftPoints,r),distance(p,leftPoints,pants),distance(p,rightPoints,pants)])
        out={name+'@'+s:[len(group),min(group),max(group)] for (s,name),group in sorted(hits.items())}
        report.append([round(t,4),out])
(folder/'intersections.json').write_text(json.dumps(report))
for key in sorted(set().union(*(set(o) for t,o in report))):
    intervals=[]
    for n,(t,c) in enumerate(report):
        if key not in c:continue
        if not intervals or intervals[-1][1] != n-1:intervals.append([n,n])
        intervals[-1][1]=n
    print(key,', '.join('%g..%g'%(report[a][0],report[b][0]) for a,b in intervals))
(folder/'contact.json').write_text(json.dumps(contact))
print('Samples:',len(report))
# The original seat is rigid. Keep the small cloth-to-cushion contact
# envelope, fail any intersection with glass, metal, handles or framing.
unsafe=[]
for t,row in report:
    for key,(count,lo,hi) in row.items():
        if key.endswith('@cushion') and key.split('@')[0] in ('Pelvis','Spine','L_Thigh','R_Thigh','L_Calf','R_Calf'):
            continue
        unsafe.append((t,key,count,lo,hi))
if unsafe:
    print('Review',len(unsafe),'samples',unsafe[:4])
    raise RuntimeError('Inspect artifacts/homecoming/intersections.json')
