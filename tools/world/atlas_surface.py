"""Survey to a continuous relief, planting plan, town lots and registered pads.
Map coordinates are in survey cells. The road datum is invariant in the
parallel camera, including when we exaggerate the ranges between roads.
"""
import json, math, sys
import numpy as np
from scipy.ndimage import gaussian_filter, uniform_filter, maximum_filter, map_coordinates, distance_transform_edt
from PIL import Image, ImageDraw
from relief_surface import dest, work, make_noise, resize, smooth, clamp, mix

def folded_schist(n, x, y, res):
    # Parallel faults break into smaller exposed ribs. A ridge is sharp on
    # the windward slope, broad with small offset fractures on the lee.
    u=(.90*x-.49*y)*res
    v=(.49*x+.90*y)*res
    ledges=np.zeros_like(x)
    for period,amplitude in ((71,13),(40,8.6),(23,5.8),(13,3.6),(7,1.9),(4,1.25),(2,.77)):
        vein=map_coordinates(n(period*res),[v*1.8,u*.57],order=1,mode='reflect')
        ledges+=amplitude*(.42-np.abs(vein))*(1-.29*np.tanh(vein*2.6))
        v+=vein*.84
    return ledges

def plate(name):
    spec=json.loads((work/(name+'.json')).read_text())
    county=name=='county'
    angle=math.radians({'meridian':-122,'keeper':108}.get(name,0))
    sn,cs=math.sin(angle),math.cos(angle)
    w,h=spec['width'],spec['height']
    frame=spec.get('frame',h)
    shape=h,w
    res=1.5 if county else 3
    size=int(h*res),int(w*res)
    n=make_noise(size,1421+len(name))
    rng=np.random.default_rng(2143)
    base=resize(np.fromfile(work/(name+'.f32'),dtype='f').reshape(shape),size,3)
    wet=resize(np.fromfile(work/(name+'.u8'),dtype='u1').reshape(shape).astype('f'),size,3)
    y,x=np.indices(size,dtype='f')/res
    def layer(lines,weights):
        image=Image.new('L',(size[1],size[0]))
        context=ImageDraw.Draw(image)
        for points,ink in zip(lines,weights):
            if len(points)<2 or ink==0:
                continue
            context.line([(a*res,b*res) for a,b in points],ink,width=1)
        return np.asarray(image)
    streets=layer(spec.pop('lines'),spec.pop('styles'))
    river=layer(spec['streams'],[1]*len(spec['streams']))
    road=distance_transform_edt(streets==0).astype('f')/res
    free=smooth(.6,11,road)
    # Domain-warped, folded spines. Surveyed valley elevations dominate at
    # road level. The county has a drowned western margin and a raised rim.
    grain=n(1)
    large,medium,grooves=n(116*res),n(42*res),n(9*res)
    wx=x+large*12+grooves*1.6+n(5)*.46
    wy=y+medium*13+n(12)*2.5+n(4)*.5
    ridge=np.zeros(size,'f')
    for size_m in (109,54,26,12,5,2):
        period=max(size_m*res,2)
        warp=map_coordinates(n(period),[wy*res,wx*res],order=1,mode='reflect')
        ridge+=(.62-np.abs(warp))*(size_m/109)**.84
    def spine(x0,y0,rx,ry,angle):
        a,b=math.cos(angle),math.sin(angle)
        u,v=wx-x0,wy-y0
        return np.exp(-((u*a+v*b)/rx)**2-((u*b-v*a)/ry)**2)
    middle=np.zeros(size,dtype="f")
    if county:
        mountain=np.zeros(size,'f')
        # A few long watersheds with narrow secondary folds, descending to
        # Mere Reservoir, Millstead, the coast and the Greywater estuary.
        for args in [
            (1205,96,390,94,-.36),(1115,242,220,69,-.62),
            (799,228,317,52,-.67),(513,371,210,54,-.69),
            (1451,417,330,108,-.79),(1200,617,260,53,-.65),
            (868,711,361,68,-.54),(506,897,303,74,-.41),
            (986,867,265,46,-.42),(607,1150,235,60,-.76),
            (1218,1480,360,109,-.43),(1459,1221,284,75,-.68),
            (356,1408,185,46,-.9),(913,1534,321,62,-.83),
            (342,114,161,42,-.56),(275,556,157,31,-1.02)]:
            mountain=np.maximum(mountain,spine(*args))
        # Small off-shore stacks and submerged shelves frame the playable
        # coast. Keep all islands clear of mainland roads and river mouths.
        islands=np.zeros(size,'f')
        for args in [(164,355,62,13,-.88),(78,467,35,8,-.83),(139,441,39,8,-1.3),
                     (115,617,54,17,-.71),(32,933,28,9,-.38),(127,1087,36,8,-.83),
                     (164,1163,51,17,-.91),(224,1343,75,18,-.8),(55,1255,33,8,-.6)]:
            islands=np.maximum(islands,spine(*args))
        islands=clamp(islands*(1+.27*grooves+.074*grain))*smooth(50,130,road)
        watercourse=smooth(4,1,distance_transform_edt(river==0).astype('f')/res)
        sea=smooth(.38,.61,wet+free*(.14*grooves+.04*grain+n(6)*.08)*smooth(.01,.22,uniform_filter(1-wet,23)))
        sea*=1-smooth(.31,.48,islands)
        sea=np.maximum(sea,watercourse)
        sea=np.where((wet>.995)&(islands<.29),1,sea)
        # The shoreline and skyline use the game's same displaced field,
        # including saddles and the 9.6 km apron below the camera crop.
        edge=np.minimum(np.minimum(y,frame-y),w-x)
        county_crest=smooth(410,2190,base)
        # Reveal intermediate elevations present in the actual survey.
        # The broad bench survives under the incised tributaries, with
        # continuous low shoulders between the steep rock and the floodplain.
        rolling=uniform_filter(base,21)
        middle=smooth(46,320,rolling)*smooth(525,315,rolling)*smooth(23,92,edge)
        mountain=clamp(mountain*.77+smooth(248,945,rolling)*.57)
        mountain=mix(mountain,county_crest,smooth(103,38,edge))
        massif=clamp(mountain+.08*medium+.055*large)
        amplitude=clamp(.43+.17*large+.14*medium+.45*massif)
        peak=massif*clamp(.66+ridge*.18+medium*.048)
        terrain=4+np.maximum(0,base)**.66*.18+peak*96+amplitude*(8*ridge+1.35*grooves)+middle*(25+ridge*4+medium*1.65)
        # Expose sharper facets along the high sections of the watersheds.
        ribs=folded_schist(n, wx, wy, res)
        uplift=smooth(.13,.84,massif)*.92+.075
        terrain=gaussian_filter(terrain,3.1)*.86+(terrain*.19+ribs*uplift)
        terrain=np.maximum(terrain,17*islands)
        terrain*=1-.66*smooth(0,1,uniform_filter(sea,17))
        terrain=np.maximum(1.2,terrain)
        terrain*=1-sea
        terrain*=smooth(.02,.34,uniform_filter(1-sea,51))
    else:
        sea=smooth(.25,.64,wet+.16*grooves+.045*grain)
        massif=clamp(large*.25+medium*.19+.52)
        peak=massif*clamp(.55+ridge*.29)
        terrain=np.maximum(1,base*.36+free*(peak*34+ridge*8+grooves*1.5))*(1-sea)
    # Flatten the actual town footprints and integrate the works with the
    # hillsides. Avoid placing trees in campus courts or on paved streets.
    lots=np.array(spec.pop('lots'),dtype='f')
    city=np.zeros(size,'f')
    if len(lots):
        i,j=np.int32(lots[:,0]*res),np.int32(lots[:,1]*res)
        city[j,i]=1
        city=smooth(0,.038,uniform_filter(maximum_filter(city,4),27))
        terrain=mix(terrain,uniform_filter(terrain,59),city*.92)
    terrace=np.zeros(size,'f')
    pads=[]
    for label,u,v in spec['pins']:
        if u<0 or v<0 or u>=w or v>=h:
            continue
        # Width is deliberately cartographic, like towers on a physical
        # relief table. Foundations and adjoining pads share one datum.
        diameter={'north_observatory':70,'keeper_pier':68,'sad_hill':62,
                  'relay_garden':76,'winter_conservatory':65}.get(label,60)
        if not county:
            diameter=19 if label in ('keeper_pier','north_observatory') else 32
        if label in ('north_observatory','keeper_pier'):
            # Keep the entrance and car clear at the foot of each campus.
            shift=diameter*(.71 if county else .95)
            u+=shift*cs
            v-=shift*sn
        d=np.hypot(x-u,y-v)
        a=1-smooth(diameter*.33,diameter*.76,d)
        z=float(terrain[round(v*res),round(u*res)])
        if label=='north_observatory' and county:
            z+=9
        terrain=mix(terrain,z,a)
        sea*=1-a
        terrace=np.maximum(terrace,a)
        pads.append((label,u,v,z,diameter))
    # Sharpen the slope, soften horizontal bands and cut the elevation ink
    # before material assignment. The relief is rendered under a single sky.
    tilt=.52 if county else .8
    shear=math.sqrt(1-tilt**2)/tilt
    terrain=uniform_filter(terrain,2)
    if county:
        # Keep the low-frequency grade in the map's physical height axis.
        # Sample a 200 m registration grid for navigation. Bound the grade on
        # that grid to keep its inverse single-valued at the viewing angle.
        # Outcrops between roads are free to silhouette against other hills.
        cell=4
        plane=uniform_filter(terrain,52)[::6,::6].copy()
        plane=np.minimum(plane,57)
        for field in [plane,plane.T]:
            for order in [field,field[::-1]]:
                for i in range(1,len(order)):
                    np.minimum(order[i],order[i-1]+1.38,out=order[i])
        plane=uniform_filter(plane,3)
        plane=np.round(plane*4)*.25
        (dest/'projection.bin').write_bytes((plane[:frame//4]*4).astype('u1').tobytes())
        height=map_coordinates(plane,[y/cell,x/cell],order=1,mode='nearest')
        crags=smooth(.9,51,road)**.72*(1-terrace)
        terrain=height+np.clip((terrain-height)*crags,-road*.34,road*1.04)
        terrain+=free*(1-terrace)*(.61*ridge+np.minimum(road*.22,3)*grooves*.43)
        terrain=mix(terrain,0,sea*free)
        terrain*=smooth(.3,.98,np.maximum(1-sea,islands))
        pads=[(key,u,v,float(terrain[int(v*res),int(u*res)]),d) for key,u,v,_,d in pads]
        for key,u,v,z,d in pads:
            terrain=mix(terrain,z,smooth(d*.66,d*.32,np.hypot(x-u,y-v)))

    q,p=np.gradient(terrain*res)
    slope=np.hypot(q,p)
    rock=smooth(.30,1.05,slope*.41+massif*.73+grooves*.09+grain*.07+ridge*.09)
    fine_rib=terrain-uniform_filter(terrain,11)
    snow=smooth(45,97,terrain+grooves*3+grain*3.6+fine_rib*4.0)*rock*smooth(3.6,.31,slope+q*.37) if county else smooth(75,121,terrain+grain)*rock
    vegetation=clamp(.83+.14*medium+.16*grooves+.09*grain)*(1-rock)*(1-sea)*(1-city)*(1-terrace)
    vegetation*=smooth(1.3,5,road)
    local=clamp(.56+grooves*.09+grain*.11+medium*.08)
    fine=terrain-uniform_filter(terrain,5)
    occlusion=clamp((uniform_filter(terrain,23)-terrain)*.15)
    shade=clamp(.76+fine*.33+grain*.10+.11*n(3)-occlusion*.55)
    iso=gaussian_filter(terrain,4.8)
    interval=3.8 if county else 4
    coverage=clamp(.72-np.abs(iso-interval*np.rint(iso/interval))/(np.maximum(.02,np.hypot(*np.gradient(iso)))))
    contour=coverage*free*(1-terrace)*(1-sea)*(1-city)*(1-rock*.7)
    surf=np.empty((*size,3),'u1')
    shallow=uniform_filter(1-sea,21)*smooth(.65,1,sea)
    for i in range(3):
        grass=mix([63,64,52][i],[76,83,61][i],local)
        grass+=middle*[10,6,0][i]
        wood=mix(grass,[37,48,34][i],vegetation)
        stone=mix([109,108,104][i],[205,216,224][i],snow)
        value=mix(wood,stone,rock)*shade+contour*[73,57,27][i]
        water=[18,34,43][i]+grooves*1.29+grain*2+medium*1.8+shallow*101
        value=mix(value,water,sea)
        # Surface tint for primary and local ribbons, below the model feet.
        value=mix(value,[170,155,119][i],np.where(streets==4,.52,np.where(streets>1,.32,0)))
        surf[:,:,i]=np.clip(value,1,240)
    Image.fromarray(surf).save(work/(name+'-paint.png'))
    # Local relief is allowed to displace along the lens, bounded so the
    # road and the instrument pads still land at exact subpixel addresses.
    relief=terrain-uniform_filter(terrain,113)
    shift=np.clip(relief*shear,-road*.57,road*.57)*free*(1-terrace)*(1-sea)
    def coord(X,Y):
        a=np.int32(np.clip(Y*res,0,size[0]-1))
        b=np.int32(np.clip(X*res,0,size[1]-1))
        Z=terrain[a,b]
        U,V=X-w*.5,frame*.5-Y
        return np.stack([U*cs+V*sn,-U*sn+V*cs if county else -U*sn+V*cs-Z*shear+shift[a,b],Z],axis=-1).astype('f')
    v,u=np.mgrid[0:h:complex(h+1),0:w:complex(w+1)].astype('f')
    verts=coord(u,v)
    # Deterministic stands of individual conifers, plus the actual lot plan.
    mask=(vegetation>.33)&(slope<1.08)
    ys,xs=np.where(mask)
    count=min(163000 if county else int(w*h*.135),len(ys))
    take=rng.choice(len(ys),count,replace=False)
    xx,yy=xs[take]/res,ys[take]/res
    roots=coord(xx,yy)
    if len(lots):
        lots=lots[::6] if county else lots
        lots[:,5]-=angle
        lots=np.column_stack([coord(lots[:,0],lots[:,1]),lots[:,2:]]).astype('f')
    np.savez(work/(name+'-relief.npz'),vertices=verts,trees=roots,lots=lots)
    (work/(name+'-scene.json')).write_text(json.dumps(dict(w=w,h=frame,angle=angle,tilt=tilt,shear=shear,pads=pads)))
    print(name,'scene',verts.shape,len(pads),'sites',len(roots),'trees',len(lots),'lots',flush=True)

for name in sys.argv[1:]:
    plate(name)
