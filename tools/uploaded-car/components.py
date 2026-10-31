import bpy,json
from mathutils import Vector
bpy.ops.wm.open_mainfile(filepath='/tmp/user-dirty-car/source-inspected.blend');o=bpy.data.objects['car_noname1'];m=o.data
parent=list(range(len(m.vertices)))
def find(a):
 while parent[a]!=a:parent[a]=parent[parent[a]];a=parent[a]
 return a
def union(a,b):parent[find(a)]=find(b)
hash={}
for v in m.vertices:
 k=tuple(round(x,3) for x in v.co)
 if k in hash:union(v.index,hash[k])
 else:hash[k]=v.index
for p in m.polygons:
 for a,b in zip(p.vertices,p.vertices[1:]):union(a,b)
groups={}
for p in m.polygons:groups.setdefault(find(p.vertices[0]),[]).append(p.index)
out=[]
for i,polys in enumerate(groups.values()):
 vs=set(v for p in polys for v in m.polygons[p].vertices);pts=[o.matrix_world@m.vertices[v].co for v in vs];mn=[min(p[k] for p in pts) for k in range(3)];mx=[max(p[k] for p in pts) for k in range(3)];mats={}
 for p in polys:
  name=o.material_slots[m.polygons[p].material_index].name;mats[name]=mats.get(name,0)+1
 out.append({'id':i,'polygons':len(polys),'materials':mats,'min':mn,'max':mx,'center':[(a+b)/2 for a,b in zip(mn,mx)],'size':[b-a for a,b in zip(mn,mx)],'indices':polys})
json.dump(out,open('/tmp/user-dirty-car/components.json','w'),indent=2)
for c in out:
 if c['polygons']>10:print({k:([round(x,3) for x in v] if isinstance(v,list) else v) for k,v in c.items() if k!='indices'})
# Source UV and mesh arrays for offline inspection.
json.dump({'vertices':[list(o.matrix_world@v.co) for v in m.vertices],'faces':[list(p.vertices) for p in m.polygons],'materials':[p.material_index for p in m.polygons]},open('/tmp/user-dirty-car/mesh.json','w'))
