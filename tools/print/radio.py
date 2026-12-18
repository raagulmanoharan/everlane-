from pathlib import Path
import numpy as np, subprocess as s, os
from scipy.signal import sosfilt, butter, resample
os.chdir('artifacts/narrative-audio')
dst = Path('../../public/assets/patrol')
dst.mkdir(parents=True, exist_ok=True)
R=24000
rng=np.random.default_rng(7859)
def n(t):return round(t*R)
def hiss(seconds): return rng.normal(0,1,n(seconds))
def take(num, t, secs, rate=1.):
 d=s.check_output(['ffmpeg','-v','error','-ss',str(t),'-i',str(num)+'.mp3','-t',str(secs*rate),'-ac','1','-ar',str(R),'-f','f32le','-'])
 a=np.frombuffer(d,dtype='<f').astype(float)
 return a if rate==1 else resample(a,round(len(a)/rate))
def band(a,lo,hi):
 return sosfilt(butter(2,[lo,hi],btype='bandpass',fs=R,output='sos'),a)
def layer(buf,t,a,db,att=.02,end=.1,lo=100,hi=7600):
 a=band(a,lo,hi)
 a*=10**(db/20)/np.sqrt(np.mean(a*a)+1.e-15)
 pos=np.arange(len(a))/R
 a*=np.minimum(1,np.minimum(pos/att,(pos[-1]-pos)/end))
 buf[n(t):n(t)+len(a)] += a
def stem(tag,a):
 a=.81*np.tanh(a/.81)
 s.run(['ffmpeg','-nostdin','-v','error','-f','f32le','-ar',str(R),'-ac','1','-i','-','-c:a','libmp3lame','-b:a','56k','-map_metadata','-1','-f','mp3','-y',str(dst/(tag+'.mp3'))],input=a.astype('<f').tobytes(),check=True)
 print(tag,round(np.max(np.abs(a)),3),[round(20*np.log10(np.sqrt(np.mean(a[i:i+R]**2)+1.e-12)),1) for i in range(0,len(a),R)])
def squelch(buf,t,db,rate=1):
 layer(buf,t,take(524205,0,.33,rate),db,.006,.05,300,3700)
def carrier(buf,t,d):
 squelch(buf,t,-34,.84)
 layer(buf,t+.08,hiss(d-.08),-47,.03,.025,460,3300)
 layer(buf,t+.16,hiss(.25),-42,.02,.18,320,1800)
 squelch(buf,t+d,-32,1.1)
# Downhill summer. Mechanical projector set apart from freewheels.
a=np.zeros(n(29.65))
layer(a,0,take(31020,.46,7),-35,.026,.022,140,4550)
layer(a,0,hiss(7),-53,.05,.02,230,4550)
layer(a,0,take(218302,1.,2.08,.94),-36,.25,.15,340,4100)
layer(a,.33,take(218302,3.,1.66,1.08),-42,.14,.15,100,3900)
layer(a,.02,take(538618,1.45,2),-40,.17,.19,280,6250)
layer(a,.45,take(188212,3.15,1.60),-37,.16,.23,350,2050)
layer(a,.03,take(805344,4.8,4.91),-37,.09,.20,200,4100)
layer(a,1.96,take(679146,19.,1.67),-42,.12,.15,330,2400)
layer(a,3.41,take(188212,4.27,1.65,.91),-39,.08,.33,220,2950)
layer(a,4.92,take(679146,.16,2.08),-32.8,.18,.022,165,4800)
# For the splice cut, keep the water, pull the ambience at precisely 7s.
layer(a,6.68,take(280219,.19,1.9,1.03),-32,.035,.94,160,5600)
layer(a,7.01,hiss(4.97),-42,.38,1,205,3550)
layer(a,9.86,take(547232,6.3,2.3,.84),-42,.72,.58,100,1790)
# Air and waves from the earlier High Pass sound master, entering under the cut.
wind=s.check_output(['ffmpeg','-v','error','-ss','2','-i',os.environ.get('PASS_AUDIO','../../../Elsewhere/High-Pass.wav'),'-t','9.96','-ac','1','-ar',str(R),'-f','f32le','-'])
layer(a,11.5,np.frombuffer(wind,dtype='<f'),-35.2,.90,1.61,65,2750)
# Ferry horn starts before the coast. Roll off the distant reflections.
horn=take(398415,.07,2.56,.68)
layer(a,20.1,horn,-32,.60,1.23,73,560)
layer(a,20.34,horn,-42,1.24,1.55,78,440)
layer(a,20.72,take(547232,7.08,3.7),-34,.41,.87,105,5000)
carrier(a,21.06,3.31)
carrier(a,26.03,2.96)
layer(a,24.08,hiss(4.91),-52,.35,.41,90,510)
stem('reel',a)
