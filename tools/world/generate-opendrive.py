"""Offline MPL-2.0 scenariogeneration authoring; no dependency in the browser.

The OpenDRIVE file is the interchange artifact. The sampled plan below is read
back from its XML (not a second unrelated road generator).
"""
import gzip, json, math, pathlib, argparse, xml.etree.ElementTree as ET
from scenariogeneration import xodr

ROOT = pathlib.Path(__file__).resolve().parents[2]
parser = argparse.ArgumentParser()
parser.add_argument('--workspace', required=True)
args = parser.parse_args()
workspace = pathlib.Path(args.workspace).resolve()
public = (ROOT / 'public').resolve()
if workspace == public or public in workspace.parents or workspace in public.parents:
    raise ValueError('Candidate workspace must be separate from public')
inputs = workspace / 'inputs'
layout = json.loads(gzip.decompress((inputs / 'county-layout.json.gz').read_bytes()))
nodes = {n['id']: n for n in layout['nodes']}
odr = xodr.OpenDrive('Mere County', revMajor='1', revMinor='7')
road_ids = {}
for i, spec in enumerate(layout['roads'], 1):
    segments = []
    for pa, pb in zip(spec['points'], spec['points'][1:]):
        a, b = nodes[pa['node']], nodes[pb['node']]
        heading = math.atan2(pa['dz'], pa['dx'])
        c, s = math.cos(heading), math.sin(heading)
        def local(dx, dz): return (dx*c+dz*s, -dx*s+dz*c)
        end = local(b['x']-a['x'], b['z']-a['z'])
        start_t = local(pa['dx']*3, pa['dz']*3)
        end_t = local(pb['dx']*3, pb['dz']*3)
        # Cubic Hermite -> normalized OpenDRIVE paramPoly3.
        coeff = lambda k: (0, start_t[k], 3*end[k]-2*start_t[k]-end_t[k], -2*end[k]+start_t[k]+end_t[k])
        geometry = xodr.ParamPoly3(*coeff(0), *coeff(1))
        segments.append((geometry, heading))
    road = xodr.create_road([g for g, _ in segments], i, left_lanes=1, right_lanes=1, lane_width=spec['width']/2)
    first = nodes[spec['points'][0]['node']]
    plan = xodr.PlanView(first['x'], first['z'], segments[0][1])
    for geometry, heading in segments: plan.add_geometry(geometry, heading=heading)
    plan.adjust_geometries()
    road.planview = plan
    road.name = spec['name']
    odr.add_road(road)
    road_ids[str(i)] = spec['id']
path = inputs / 'mere-county.xodr'
odr.write_xml(str(path))
# Reproducible interchange asset; a rebuild must not change only its timestamp.
tree=ET.parse(path)
tree.getroot().find('header').set('date','2026-11-04T00:00:00')
for element in tree.iter():
    if element.text is not None and not element.text.strip(): element.text=None
    if element.tail is not None and not element.tail.strip(): element.tail=None
tree.write(path,encoding='utf-8',xml_declaration=True)

# Round trip: sample the interchange file with a maximum ~8 m station interval.
sampled = {}
spec_by_id = {r["id"]: r for r in layout["roads"]}
for road in ET.parse(path).getroot().findall('road'):
    points=[]
    for geometry in road.findall('./planView/geometry'):
        p=geometry.find('paramPoly3'); x=float(geometry.get('x')); z=float(geometry.get('y')); h=float(geometry.get('hdg')); length=float(geometry.get('length'))
        step = 3 if spec_by_id[road_ids[road.get('id')]].get('urban') else layout['roadStep']
        radius = float('inf')
        for k in range(101):
            t=k/100
            du=float(p.get('bU'))+2*float(p.get('cU'))*t+3*float(p.get('dU'))*t*t
            dv=float(p.get('bV'))+2*float(p.get('cV'))*t+3*float(p.get('dV'))*t*t
            au=2*float(p.get('cU'))+6*float(p.get('dU'))*t
            av=2*float(p.get('cV'))+6*float(p.get('dV'))*t
            cross=abs(du*av-dv*au)
            if cross>1e-9: radius=min(radius,math.hypot(du,dv)**3/cross)
        # Tight urban turns need shorter chords than long regional straights.
        step=min(step,max(.6,radius*.055))
        count=max(2, math.ceil(length/step))
        for j in range(count+1):
            if points and j==0: continue
            t=j/count
            def poly(k): return sum(float(p.get(a+k))*t**n for n,a in enumerate(['a','b','c','d']))
            u,v=poly('U'),poly('V'); points.append([x+u*math.cos(h)-v*math.sin(h),z+u*math.sin(h)+v*math.cos(h)])
    sampled[road_ids[road.get('id')]]=points
(inputs/'plan-view.json').write_text(json.dumps(sampled, separators=(',',':')))
compressed=path.with_suffix('.xodr.gz')
compressed.write_bytes(gzip.compress(path.read_bytes(),compresslevel=9,mtime=0))
path.unlink()
print(json.dumps({'generator':'scenariogeneration 0.16.3','roads':len(sampled),'stations':sum(map(len,sampled.values())),'opendrive':str(compressed)}))
