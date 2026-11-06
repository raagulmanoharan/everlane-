"""Measured atlas diagrams (spoilers), not concept art or gameplay images."""
import os,sys,json,gzip,pathlib
os.environ.setdefault('MPLCONFIGDIR','/tmp/everwild-matplotlib')
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.collections import LineCollection
from matplotlib.patches import Ellipse
import numpy as np
root=pathlib.Path(__file__).resolve().parents[1]
candidate=root/sys.argv[1]; output=root/sys.argv[2];output.mkdir(parents=True,exist_ok=True)
baseline=root/'public/world/mere-v2'
m=json.loads(gzip.decompress((candidate/'manifest.json.gz').read_bytes()))
old=json.loads((baseline/'sites.json').read_text());new=json.loads((candidate/'sites.json').read_text())
points=np.concatenate([np.frombuffer(gzip.decompress((candidate/n).read_bytes()),dtype='<f4') for n in m['buffers']['roads']]).reshape(-1,8)
roads=[points[r['start']:r['start']+r['count']:5][:,[0,2]]/1000 for r in m['roads'] if r['count']>4]
fig,axes=plt.subplots(1,2,figsize=(15,10),facecolor='#10191d')
for ax,sites,title in zip(axes,[old,new],['BEFORE · central-road corridor','AFTER · relocated feature candidate']):
 ax.set_facecolor('#1b2525');ax.add_collection(LineCollection(roads,colors='#84928a',linewidths=.19,alpha=.47))
 for lake in m['lakes']:ax.add_patch(Ellipse((lake['x']/1000,lake['z']/1000),lake['rx']/500,lake['rz']/500,color='#355b72'))
 ax.scatter([p['x']/1000 for p in sites],[p['z']/1000 for p in sites],s=42,c='#e5aa76',edgecolors='#182123',zorder=5)
 for i,p in enumerate(sites):ax.annotate(str(i+1),(p['x']/1000,p['z']/1000),xytext=(5,3),textcoords='offset points',color='#ffdfb1',fontsize=8,zorder=6)
 ax.set_xlim(m['bounds']['minX']/1000,m['bounds']['maxX']/1000);ax.set_ylim(m['bounds']['minZ']/1000,m['bounds']['maxZ']/1000);ax.set_aspect('equal');ax.set_title(title,color='#e7ebeb',fontsize=13,pad=16);ax.tick_params(colors='#b1bebd',labelsize=8);ax.set_xlabel('County coordinates · km',color='#b1bebd');ax.grid(alpha=.09,color='white')
 for spine in ax.spines.values():spine.set_color('#465352')
fig.subplots_adjust(left=.04,right=.96,top=.91,bottom=.2,wspace=.14)
fig.text(.06,.965,'TWELVE EXISTING DISCOVERIES · ONE FIXED COUNTY',color='#e7ebeb',fontsize=17)
for i,p in enumerate(new):fig.text(.065+(i//6)*.48,.155-(i%6)*.021,f"{i+1:02}  {p['name']}",color='#cbd5d4',fontsize=9)
fig.text(.065,.015,'Measured baked geography. All twelve IDs preserved; underpass stays near Mere City. Reviewer map reveals secret locations; the in-game map still hides undiscovered sites.',color='#96a6a6',fontsize=8)
fig.savefig(output/'before-after-map.png',dpi=170,facecolor=fig.get_facecolor());plt.close(fig)
summary={'kind':'Measured atlas diagram; not gameplay','sites':[{'id':p['id'],'name':p['name'],'old':{'x':o['x'],'z':o['z']},'new':{'x':p['x'],'z':p['z']},'region':p.get('receivingRoad',{}).get('regionName','Mere City Eastern Approach'),'receivingRoad':p.get('receivingRoad',{}).get('id','legacy trunk')} for p,o in zip(new,old)]}
(output/'map-data.json').write_text(json.dumps(summary,indent=2)+'\n')
