"""Fit roads to the hills at driving scale. Preserve intersections, decks,
occupied parcels and the bespoke gradients, including the measured CA-78 road.
All coordinates, distances, radii and heights in metres.
"""
from hashlib import sha256

import numpy as np
from scipy.spatial import cKDTree
from scipy.interpolate import CubicSpline
from scipy.ndimage import map_coordinates, gaussian_filter1d

from peninsula import shore, station

def smooth(x):
    t = np.clip(x,0,1)
    return t*t*t*(10+t*(-15+6*t))

def stable(key):
    return int(sha256(key.encode()).hexdigest()[:8],16)

def runs(mask):
    return np.flatnonzero(np.diff(np.r_[False,mask,False])).reshape(-1,2)

def radii(a):
    d=np.diff(a[:,[0,2]],axis=0)
    h=np.linalg.norm(d,axis=1)
    k=np.abs(d[1:,0]*d[:-1,1]-d[1:,1]*d[:-1,0])
    return h[1:]*h[:-1]*np.linalg.norm(d[1:]+d[:-1],axis=1)/np.maximum(2*k,1e-10)

def regrade(path, natural, category, rng, lateral_limit):
    # Unevenly spaced points of intersection follow the cheaper side of
    # the slope. A clamped cubic makes tangents continuous through reversals.
    a=path.astype(float)
    s=a[:,3]-a[0,3]
    length=s[-1]
    fast=category in ('arterial','highway')
    spacing=205 if fast else (150 if category=='coast' else 168)
    count=max(2,round(length/spacing))
    u=np.r_[0,np.cumsum(rng.uniform(.66,1.36,count))]
    u*=length/u[-1]
    offsets=rng.uniform(.44,1.04,count+1)
    signs=np.where(rng.random(count)<.70,-1,1)
    offsets[1:]*=np.cumprod(signs)
    offsets*=rng.choice([-1,1])
    amp=min(28 if fast else 36,length*.077)
    # A wider drainage bend can sit underneath the shorter approach curves.
    def spline(values):
        return CubicSpline(u,values,bc_type='clamped')(s)
    x,z=a[:,0],a[:,2]
    nx,nz=a[:,5],-a[:,4]
    def beside(d):
        return map_coordinates(natural,[(z+d*nz+74000)/64,(x+d*nx+44800)/64],order=1)
    cost=np.abs(beside(-55)-a[:,1])-np.abs(beside(55)-a[:,1])
    cut=gaussian_filter1d(np.clip(cost/22,-1,1),10)
    broad=np.sin(s/length*np.pi)*rng.uniform(-1,1)*min(100,length*.052)
    offsets[[0,-1]]=0
    candidate=spline(offsets)*amp+broad+cut*amp*.83
    # Keep two parallel corridors apart even when both are adjusted.
    reach=np.maximum(0,lateral_limit)
    d=gaussian_filter1d(np.clip(candidate,-reach,reach),4.1)
    d*=smooth(np.minimum(s,length-s)/min(.45*length,145))
    factor=np.min((reach+1)/(np.abs(d)+.001))
    d*=min(1,factor)
    required=225 if fast else (100 if category=='track' else 133)
    before=radii(a)
    # Old hairpins may keep their tighter radii, but cannot be tightened.
    minimum=np.minimum(before*.971,required)
    old_grade=np.abs(np.diff(a[:,1]))/np.diff(station(a))
    grade_limit=np.minimum(.0857,np.maximum(old_grade+.001,.077))
    proposal=a.copy()
    for scale in [1,.82,.67,.52,.39,.26,.15,.08]:
        proposal[:,0]=x+nx*d*scale
        proposal[:,2]=z+nz*d*scale
        planar=station(proposal)
        if (radii(proposal)<minimum).any() or (np.abs(np.diff(a[:,1]))>grade_limit*np.diff(planar)).any():continue
        break
    else:
        return
    # Fold in the vertical profile as a separate operation, with lower
    # acceleration limits on the faster arterials and longer summit eases.
    up=gaussian_filter1d(beside(d*scale)-a[:,1],11)
    relief=spline(rng.uniform(-1,1,count+1))*(2.9 if fast else 5.6)+np.clip(up*.36,-11,11)
    relief=gaussian_filter1d(relief,5)*smooth(np.minimum(s,length-s)/min(.48*length,188))
    for height in [1,.7,.45,.25,.1,0]:
        y=a[:,1]+relief*height
        grade=np.diff(y)/np.diff(planar)
        if np.any(np.abs(grade)>grade_limit) or np.min(y)<2.5:continue
        if height and np.max(abs(np.diff(np.diff(relief*height)/np.diff(planar))))>.016:continue
        proposal[:,1]=y
        break
    path[:,:3]=proposal[:,:3]
    delta=proposal[2:,[0,2]]-proposal[:-2,[0,2]]
    path[1:-1,4:6]=delta/np.linalg.norm(delta,axis=1)[:,None]

def realign(m,points,land,trunk,sites,extra):
    terrain=land.reshape(-1,1201)
    pinned={s.get('receivingRoad',{}).get('id') for s in sites}
    pinned.update(q['road'] for q in m['roadworks']+m['uplandBends'])
    pinned.update(q['access']['road'] for q in m['discoveryReserves'])
    pinned.add(m['riverOfHills']['roadId'])
    pinned.update(lot['countyRoad'] for lot in m['districtLots'])
    pinned.update(['regional-64','regional-115','greywater-coast/part-18-1','greywater-coast/part-26-1'])
    # Sparse samples suffice for corridor direction, but not collision.
    # The post-bake tests use the final dense centre lines.
    roads=m['roads']
    clipped=np.zeros(len(points),bool)
    clipped[np.fromiter(map(int,m['pavementOffsets']),int)]=True
    idx=np.concatenate([np.arange(r['start'],r['start']+r['count'],3) for r in roads])
    sky=points[idx][:,[0,2]]
    highway=np.column_stack((trunk[::3,0],-69760+np.arange(0,len(trunk),3)*4))
    obstacles=np.vstack([sky,highway,*[a[::3,[0,2]] for a in extra],
        [[l['x'],l['z']] for l in m['districtLots']],
        [[q['x'],q['z']] for q in m['overpasses']]])
    tree=cKDTree(obstacles)
    origins=np.r_[idx,np.full(len(obstacles)-len(idx),-1)]
    river=np.array([(q['x'],q['z'],q['width']/2) for r in m['rivers'] for q in r['points']])
    water_tree=cKDTree(river[:,:2])
    boxes=[s['journey']['worldBounds'] for s in sites]
    protected=[(s['x'],s['z'],s['radius']+70) for s in m['discoveryReserves']]
    protected.extend((s['x'],s['z'],125) for s in m['clues'] if 'x' in s)
    protected.extend((s['x'],s['z'],1020) for s in sites if s['id']=='north_observatory')
    changed=[]
    for r in roads:
        if r['urban'] or r['length']<295 or r['id'] in pinned or r['kind'] in ('fork','bend','ramp') or r['accessTransition']: continue
        start=r['start']
        end=start+r['count']
        a=points[start:end]
        x,z=a[:,0],a[:,2]
        clear=~clipped[start:end]&((a[:,6].astype(int)&60)==0)
        clear[:7]=False
        clear[-7:]=False
        dist,near=tree.query(a[:,[0,2]],k=17,distance_upper_bound=260)
        own=origins[np.minimum(near,len(origins)-1)]
        dist[(own>=start)&(own<end)]=np.inf
        # At most 42% of free space for each of two opposing shifts.
        reach=np.minimum(100,(dist.min(axis=1)-40)*.42)
        reach=np.minimum(reach,(x-shore(z)-42)*.57)
        water,ix=water_tree.query(a[:,[0,2]])
        reach=np.minimum(reach,water-river[ix,2]-116)
        for l in m['lakes']:
            distance=np.hypot((x-l['x'])/l['rx'],(z-l['z'])/l['rz'])
            reach=np.minimum(reach,(distance-1)*min(l['rx'],l['rz'])-50)
        for ox,oz,rad in protected:
            if x.min()-rad-160<ox<x.max()+rad+160 and z.min()-rad-160<oz<z.max()+rad+160:
                reach=np.minimum(reach,np.hypot(x-ox,z-oz)-rad)
        for b in boxes:
            clear&=((x<b['minX']-185)|(x>b['maxX']+185)|(z<b['minZ']-185)|(z>b['maxZ']+185))
        before=a.copy()
        for lo,hi in runs(clear&(reach>3)):
            lo+=2
            hi-=2
            if hi-lo>=30 and a[hi-1,3]-a[lo,3]>222:
                regrade(a[lo:hi],terrain,r['kind'],np.random.default_rng(stable(r['id']+str(lo))),reach[lo:hi])
        if np.array_equal(a,before):continue
        new_s=station(a.astype(float))
        for span in r.get('engineeredSpans',[]):
            for f in ['from','to']:
                span[f]=float(np.interp(span[f],a[:,3],new_s))
        for q in r['connections']:q['s']=float(np.interp(q['s'],a[:,3],new_s))
        a[:,3]=new_s
        r['length']=new_s[-1]
        changed.append(r['id'])
    return changed
