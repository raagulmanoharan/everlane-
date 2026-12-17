"""Road surveys for the two new forks. Coordinates in metres in county space.
The irregular shore, inland bypass and glacial valley use Olympic Peninsula
road relationships at a smaller scale. These are original, hand drawn paths.
"""
import numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator
from scipy.ndimage import gaussian_filter1d

def station(a):
    return np.r_[0, np.cumsum(np.linalg.norm(np.diff(a[:,[0,2]],axis=0),axis=1))]

def shore(z):
    # Shared with county-coast.js. This is dry land all the way to the
    # high water line except for the two charted tidal channels below.
    from scipy.interpolate import CubicHermiteSpline
    t,u=np.array([(-114,-33),(-74,-33.2),(-65,-29.3),(-57,-26.5),(-50,-27.4),
                  (-43,-30.8),(-35,-34.1),(-26,-30.9),(-18,-26.7),(-12,-28.8),
                  (-6,-33.1),(1,-35.9),(6,-35),(46,-36)]).T*1000
    x=CubicHermiteSpline(t,u,np.gradient(u)/np.gradient(t))(z)+150*np.sin(z/720-1.3)+28*np.sin(z/195)
    return x-headland(z)

def headland(z):
    t=np.clip((-z-7720)/5190,0,1)
    return np.sin(np.pi*t)**2*(1430+92*np.sin(z/244)+36*np.cos(z/123))

# East fork descends from a saddle around the south shore of a long lake.
# Two tributaries meet the main river beyond the eastern abutment.
LAKE=[
 (5778,118,-41149),(5612,127,-41355),(5370,140,-41490),(5148,146,-41850),
 (4880,156,-42015),(4470,172,-42040),(4250,182,-42250),(4260,191,-42510),
 (4535,205,-42780),(4710,211,-42810),(4910,206,-42690),(5080,198,-42745),
 (5130,193,-42925),(5050,184,-43105),(4745,168,-43360),(4510,156,-43510),
 (4440,149,-43715),(4580,137,-44010),(4860,121,-44215),(4990,110,-44455),
 (4915,102,-44620),(4710,90,-44798),(4620,83,-44980),(4770,74,-45240),
 (5230,58,-45490),(5525,53,-45565),(5760,51,-45520),(5900,50,-45570),
 (6230,50,-45795),(6460,48,-45760),(6760,47,-45565),(6970,46,-45580),
 (7230,46,-45720),(7440,45,-45755),(7900,46,-45675),(8180,50,-45745),
 (8500,61,-46040),(8780,74,-46165),(9030,84,-46105),(9440,102,-45760),
 (9760,116,-45730),(9940,122,-45560),(9930,130,-45340),(9720,143,-44970),
 (9475,150,-44850),(9200,143,-44910),(9020,136,-44810),(9010,128,-44600),
 (9220,116,-44260),(9560,105,-44025),(9660,101,-43840),(9570,98,-43610),
 (9270,101,-43380),(9190,106,-43170),(9230,114,-42690),(9090,118,-42490),
 (8840,123,-42365),(8715,125,-42164)]
# Work down to the water, take the low estuary crossings, then climb back
# up on the landward side. Deltas are relative to the new surveyed cliff.
BLUFF=[(-8110,19,162),(-8290,26,149),(-8520,30,83),(-8750,24,61),
       (-8975,15,58),(-9250,12,93),(-9510,13,78),(-9800,24,60),
       (-10010,32,66),(-10290,34,109),(-10490,29,85),(-10790,19,70),
       (-11020,14,94),(-11240,16,103),(-11450,24,74),(-11690,32,116),
       (-11970,42,106),(-12160,38,120),(-12300,32,142),(-12415,27,158)]

def water(key,name,measurements,level):
    knots=np.array(measurements,dtype=float)
    u=np.r_[0,np.cumsum(np.linalg.norm(np.diff(knots[:,:2],axis=0),axis=1))]
    s=np.linspace(0,u[-1],int(np.ceil(u[-1]/70))+1)
    xyz=CubicSpline(u,knots[:,:2])(s)
    w=PchipInterpolator(u,knots[:,2])(s)
    return dict(id=key,name=name,points=[dict(x=x,z=z,s=k,width=width,y=level)
        for (x,z),k,width in zip(xyz,s,w)])

def waters():
    return [
      water('crescent','Crescent Water',[
        (5150,-44930,2),(5395,-45050,340),(5820,-45010,655),(6340,-44955,940),
        (7070,-44860,1120),(7480,-44765,960),(7990,-44545,790),(8400,-44340,460),
        (8590,-44140,2)],36),
      water('dawn-burn','Dawn Burn',[
        (6050,-45160,65),(6125,-45535,108),(6110,-45780,118),(6030,-46100,72),
        (5770,-46515,49),(5730,-46750,4)],36),
      water('otter','Otter Reach',[
        (7640,-44770,65),(7650,-45220,104),(7655,-45690,165),
        (7540,-46020,120),(7680,-46405,77),(8110,-46660,3)],36),
      *[water(key,name,[(shore(z)-145,z-55,140),(shore(z)+155,z+15,span),
        (shore(z)+400,z+15,56),(shore(z)+620,z-85,2)],0)
        for key,name,z,span in [('eel','Eel Sound',-9250,100),('saw','Saw Creek',-11020,88)]]]

def build_routes(roads,points,rivers):
    def leg(road):
        a=roads[road]
        return points[a['start']:a['start']+a['count']]
    for key,title,first,last,waypoints in [
        ('crescent','Crescent Water Road','regional-64','regional-115',LAKE),
        ('sound','The Narrows','greywater-coast/part-18-1','greywater-coast/part-27-1',
         [(shore(z)+d,y,z) for z,y,d in BLUFF])]:
        # Use the original through roads as the main line. Diverge
        # tangentially and share their vertical alignment through each gore.
        a,b=leg(first),leg(last)
        lead=next(r for r in roads.values() if r['connections'][-1]['node']==roads[last]['connections'][0]['node'])
        sign=1 if key=='sound' else -1
        finish=leg(lead['id'])[::-1] if sign==1 else b
        tangent=b[0,4:6]*sign
        knots=np.array([a[0,:3],*waypoints,b[0,:3]])
        u=station(knots)
        curve=CubicSpline(u,knots[:,[0,2]],bc_type=((1,a[0,4:6]),(1,tangent)))
        samples=np.linspace(0,u[-1],int(u[-1])+1)
        dense=curve(samples)
        arc=np.r_[0,np.cumsum(np.linalg.norm(np.diff(dense,axis=0),axis=1))]
        s=np.linspace(0,arc[-1],int(np.ceil(arc[-1]/5))+1)
        t=np.interp(s,arc,samples)
        p=np.zeros((len(s),8))
        p[:,[0,2]]=curve(t)
        p[:,3]=s
        p[:,4:6]=curve(t,1)/np.linalg.norm(curve(t,1),axis=1)[:,None]
        p[:,1]=gaussian_filter1d(PchipInterpolator(u,knots[:,1])(t),8)
        for q,through in [(p,a),(p[::-1],finish)]:
            dist=station(q[:25])
            other=station(through)
            pos=through[:,:3]
            along=np.sum((q[:25,[0,2]]-q[0,[0,2]])*(pos[1,[0,2]]-pos[0,[0,2]]),axis=1)/other[1]
            y=np.interp(along,other,pos[:,1])
            f=np.clip((dist-62)/58,0,1)
            q[:25,1]=y+(q[:25,1]-y)*f*f*(3-2*f)
            q[:14,6]=24
        # A deck spans the floodplain including dry abutments. Physical
        # supports, parapets, render and collision all use the same flag.
        for r in rivers:
            if r['id'] not in (['eel','saw'] if key=='sound' else ['dawn-burn','otter']):continue
            d=np.full(len(p),np.inf)
            for j in r['points']:
                d=np.minimum(d,np.hypot(p[:,0]-j['x'],p[:,2]-j['z'])-j['width']/2)
            ids=np.flatnonzero(d<32)
            p[ids[0]-2:ids[-1]+2,6]=7
        yield key,title,first,last,lead['id'] if sign==1 else last,p
