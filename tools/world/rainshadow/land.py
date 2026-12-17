"""Offline watershed and road earthworks. Field resolution is the atlas
spacing. No camera-centred mesh, extra foreground draws, or online queries."""
import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
from realign import smooth
from peninsula import shore, headland

def landform(m,points,land,trunk,sites):
    seed=np.random.default_rng(288719)
    grid=land.reshape(-1,1201)
    z,x=np.mgrid[-74000:6001:64,-44800:32001:64]
    def field(size):
        a=gaussian_filter(seed.normal(size=grid.shape),size/64,mode='reflect')
        return a/np.std(a)
    def ridge(cx,cz,rx,rz,yaw):
        a,b=np.cos(yaw),np.sin(yaw)
        return np.exp(-(((x-cx)*a+(z-cz)*b)/rx)**2-(((x-cx)*b-(z-cz)*a)/rz)**2)
    def mix(a,b,w):
        return a+(b-a)*w

    sea=x-shore(z)
    # The original ocean floor is now under a peninsula, with a lower
    # strand at the point and a taller sill along the mainland road.
    shelf=33*smooth(sea/130)+17*smooth((sea-160)/325)+3*field(133)
    reach=(1-smooth((sea-headland(z)-95)/210))*smooth(headland(z)/38)
    ground=mix(grid,shelf,reach)
    # A faulted interior rather than single round cones. Multiple parallel
    # spurs run to the river and leave coarse glacial valleys between them.
    spine=(ridge(-5400,-41320,1300,4100,.38)*490
        +ridge(6800,-42930,2900,840,-.33)*282
        +ridge(8480,-46600,1660,520,.45)*167
        +ridge(3700,-43230,790,1190,-.63)*225
        +ridge(10300,-43900,520,1600,-.35)*218
        +ridge(-17850,-42500,1670,5300,.71)*255
        +ridge(-22100,-57900,920,3900,-.8)*210
        +ridge(4450,-30500,3750,1550,-.51)*410
        +ridge(20700,-22750,1600,4150,.72)*334
        +ridge(17750,-7350,3100,900,.70)*290
        +ridge(-15500,-11800,3800,1240,-.81)*225
        +ridge(8450,-8500,1600,980,.72)*102)
    fold=field(415)+field(187)*.29
    mountains=spine*np.clip(1.07-.24*np.abs(fold)+.065*field(96),.51,1.28)
    relief=field(630)*27+field(210)*14+field(100)*3
    # Existing towns, landmark approaches, measured desert and steep outer
    # ranges are control surfaces. Blend the watersheds into them.
    free=smooth((ground-8)/32)*(1-smooth((ground-240)/220))
    for d in m['districts']:
        if d['kind'] in ('city','village','desert'):
            free*=smooth((np.hypot((x-d['x'])/d['rx'],(z-d['z'])/d['rz'])-.64)/.42)
    for site in sites:
        b=site['journey']['worldBounds']
        dist=np.maximum.reduce([b['minX']-x,x-b['maxX'],b['minZ']-z,z-b['maxZ']])
        free*=smooth((dist-152)/450)
    free*=smooth((np.hypot(x-12336,z+2868)-960)/440)
    ground=mix(ground,np.maximum(ground+mountains+relief,8),free)
    # Cut benches along the new alignments, retaining the signed grade of
    # the surrounding rock. A shoulder fills on one side and cuts the other.
    beds=[]
    for road in m['roads']:
        if road['urban'] or road['length']<135:continue
        a=points[road['start']:road['start']+road['count']:2]
        beds.append(a[(a[:,6].astype(int)&4)==0,:3])
    beds.append(np.column_stack((trunk[::4,0],trunk[::4,1],np.arange(-69760,1761,16))))
    beds=np.concatenate(beds)
    tree=cKDTree(beds[:,[0,2]])
    # Do not search the entire spatial index beyond the influence radius.
    distances,near=tree.query(np.stack((x,z),axis=-1),distance_upper_bound=355,workers=3)
    distance=np.minimum(distances,355)
    y=beds[np.minimum(near,len(beds)-1),1]
    bank=mix(.23,.62,smooth((mountains+np.abs(relief)*1.8)/95))
    difference=ground-y
    cut=y+np.clip(difference,-.51*distance-2,bank*distance+2)
    cut=mix(ground,cut,1-smooth((distance-210)/145))
    weight=np.maximum(free,reach)
    ground=mix(ground,gaussian_filter(cut,.64),weight)
    grid[:]=mix(grid,ground,smooth(sea/34))
    # The negative shelf continues offshore. The coastline remains the
    # single ground/water authority, including between two raster samples.
    grid[(sea<0)&(reach>0)]=np.minimum(-2,grid[(sea<0)&(reach>0)])

def planning(m):
    # Blocks lost to shrinking industry, river setbacks and meadow edges.
    # Preserve the two town centres and the authored Crosstown blocks.
    edits=[]
    protected={r['id'] for r in m['roads'] if r.get('crosstown')}
    districts={d['id']:d for d in m['districts']}
    for lot in m['districtLots']:
        if lot.get('crosstown') or lot['countyRoad'] in protected:continue
        d=districts[lot['countyDistrict']]
        u,v=lot['x']-d['x'],lot['z']-d['z']
        r=np.hypot(u/d['rx'],v/d['rz'])
        if d['kind']=='village':
            vacant=r>.32 and abs(u*.75+v-215*np.cos(u/155))<36
        elif d['id']=='greyhaven':
            vacant=r>.18 and abs(u-430*np.sin(v/570)-1300)<125
        elif d['id']=='dunwich':
            vacant=abs(v-290*np.sin(u/620)-960)<99 or (r>.49 and abs(u+v*.4+1530)<320)
        else:
            vacant=(abs(u+780*np.cos(v/780)+1270)<135 and abs(v)>620) or (r>.34 and abs(v-.43*u-3150)<260)
        if vacant:edits.append(lot['id'])
    removed=set(edits)
    m['districtLots']=[l for l in m['districtLots'] if l['id'] not in removed]
    return {'remove':edits,'replace':[],'add':[]}
