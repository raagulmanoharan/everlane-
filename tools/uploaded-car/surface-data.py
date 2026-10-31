import bpy,json
bpy.ops.wm.open_mainfile(filepath='/tmp/user-dirty-car/source-inspected.blend');o=bpy.data.objects['car_noname1'];m=o.data;uv=m.uv_layers.active.data;scale=.82;out=[]
for p in m.polygons:
 if o.material_slots[p.material_index].name!='large_car_body_mat':continue
 ids=list(p.loop_indices)
 for k in range(1,len(ids)-1):
  ls=[ids[0],ids[k],ids[k+1]];pts=[];tex=[]
  for li in ls:
   v=o.matrix_world@m.vertices[m.loops[li].vertex_index].co;pts.append([-v.x*scale,v.z*scale,v.y*scale]);t=uv[li].uv;tex.append([t.x,1-t.y])
  out.append({'points':pts,'uv':tex})
json.dump(out,open('/tmp/user-dirty-car/surface-triangles.json','w'))
