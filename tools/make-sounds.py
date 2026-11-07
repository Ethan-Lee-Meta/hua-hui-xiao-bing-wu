"""Original synthesis for Guigui Island. No sampled recordings or external music."""
from pathlib import Path
import math,random,wave,array,subprocess,json,hashlib
SR=22050; OUT=Path('assets/resources/audio'); OUT.mkdir(parents=True,exist_ok=True)
AUDIT=Path('docs/audit'); AUDIT.mkdir(parents=True,exist_ok=True)
TEMP=Path('/private/tmp/guigui-audio-master');TEMP.mkdir(exist_ok=True)
TAU=2*math.pi
class Clip:
 def __init__(self,duration):self.data=[0.]*(int(duration*SR)+1)
 def mix(self,start,values,gain=1):
  k=int(start*SR)
  for i,v in enumerate(values):
   if k+i<len(self.data):self.data[k+i]+=v*gain
 def tone(self,start,freq,dur,amp=.18,kind='bell',end=None):
  a=[];phase=0
  for i in range(int(dur*SR)):
   t=i/SR;u=t/dur;f=freq*((end/freq)**u if end else 1);phase+=TAU*f/SR
   env=min(1,t/.008)*min(1,(dur-t)/.035)*math.exp(-u*(4.5 if kind=='wood' else 3.2))
   if kind=='bell':v=math.sin(phase)+.22*math.sin(phase*2)*math.exp(-u*5)+.055*math.sin(phase*3.01)
   elif kind=='wood':v=math.sin(phase)+.18*math.sin(phase*2.76)*math.exp(-u*9)
   elif kind=='voice':v=math.sin(phase+1.4*math.sin(phase*.5))*.75+.12*math.sin(phase*2)
   else:v=math.sin(phase)
   a.append(v*env*amp)
  self.mix(start,a)
 def noise(self,start,dur,amp=.1,seed=1,mode='snow',loop=False):
  rng=random.Random(seed);lo=0;prev=0;a=[]
  for i in range(int(dur*SR)):
   t=i/SR;u=t/dur;raw=rng.uniform(-1,1);lo=.91*lo+.09*raw;v=(lo if mode=='snow' else raw*.3+lo*.7)
   env=(.75+.25*math.sin(TAU*u)) if loop else math.sin(math.pi*u)**1.2
   # High soft air, no bright harsh hiss.
   a.append(v*amp*env)
  if loop:
   # Periodic blend of the boundary, gapless MP3 encoder writes delay metadata.
   n=min(400,len(a)//4)
   for j in range(n):
    w=j/n;v=a[j]*w+a[-n+j]*(1-w);a[j]=v;a[-n+j]=v
  self.mix(start,a)
 def finish(self):
  d=self.data;fade=min(220,len(d)//4)
  for i in range(fade):d[i]*=i/fade;d[-i-1]*=i/fade
  peak=max(map(abs,d),default=1)
  if peak>.38:d=[v*.38/peak for v in d]
  return d

def melody(notes,beat=.13,tail=.5,kind='bell',amp=.16):
 c=Clip((len(notes)-1)*beat+tail)
 for i,n in enumerate(notes):c.tone(i*beat,440*2**((n-69)/12),tail,amp,kind)
 return c
clips={}
for i in range(3):
 c=Clip(.2);c.tone(0,640+i*65,.18,.18,'wood');c.tone(.025,1280+i*130,.12,.035);clips[f'tap_{i}']=c
 c=Clip(.42);c.tone(0,230+i*25,.32,.2,'voice',end=145+i*15);c.tone(.07,480+i*35,.25,.075,'wood');clips[f'bump_{i}']=c
 c=Clip(.6);c.tone(0,530+i*40,.18,.13,'voice',end=710+i*45);c.tone(.17,710+i*45,.22,.11,'voice',end=590+i*40);clips[f'chirp_{i}']=c
 c=Clip(.7);c.noise(0,.52,.2,i+2);c.tone(.12,440+i*55,.38,.075,'wood');clips[f'rustle_{i}']=c
clips['open']=melody([74,79],.07,.25,'wood',.12)
clips['close']=melody([79,74],.065,.23,'wood',.10)
clips['ready']=melody([74,78,81,86],.16,.65,amp=.13)
clips['level']=melody([74,81,83],.12,.45,amp=.12)
clips['depart']=melody([67,74],.055,.22,'wood',.12)
c=Clip(1.04);c.noise(0,1.04,.29,19,loop=True);c.tone(0,980,1.04,.012,'sine',end=1200);clips['ice_glide']=c
c=Clip(.32);c.noise(0,.25,.20,27);c.tone(.03,360,.22,.09,'wood');clips['brake']=c
clips['seat']=melody([76,81],.065,.28,'wood',.12)
clips['pair']=melody([74,78,81,86],.075,.48,amp=.15)
clips['home']=melody([81,86,90],.12,.55,amp=.11)
clips['hint']=melody([81,86,93],.105,.5,amp=.12)
clips['full']=melody([74,71],.16,.42,'wood',.12)
clips['undo']=melody([86,81,78],.075,.3,'wood',.12)
clips['restart']=melody([69,74,81],.10,.36,'wood',.12)
clips['outfit']=melody([81,86],.095,.4,amp=.11)
clips['house']=melody([74,78,86],.09,.38,amp=.12)
c=Clip(.65);c.noise(0,.58,.16,31);c.tone(.02,400,.5,.055,'sine',end=1300);clips['launch']=c
c=Clip(.75);c.noise(0,.32,.11,32);c.tone(.02,1568,.5,.065);c.tone(.11,2093,.52,.045);clips['spark']=c
c=melody([74,78,81,86,83,86,90],.16,.8,amp=.14)
for t in [0,.64]:
 for n in [50,57,62]:c.tone(t,440*2**((n-69)/12),.75,.045,'wood')
clips['win']=c
clips['result']=melody([86,90],.095,.55,amp=.085)
c=Clip(.78);c.noise(.12,.36,.22,57);c.tone(0,450,.16,.08,'voice',end=590);c.tone(.4,820,.2,.07,'voice',end=570);clips['sneeze']=c
c=Clip(1.05);c.tone(0,210,.45,.075,'voice',end=240);c.tone(.5,240,.5,.055,'voice',end=205);clips['doze']=c
clips['hop']=melody([62,74],.085,.24,'wood',.12)
clips['cuddle']=melody([74,78,81],.13,.5,amp=.085)
c=Clip(.8);c.noise(0,.3,.14,67);c.tone(.36,390,.18,.13,'wood');c.noise(.4,.22,.16,68);clips['snowball']=c
clips['dance']=melody([74,78,81,78,86],.12,.35,'wood',.10)
clips['dizzy']=melody([86,83,81,78],.095,.32,amp=.09)
clips['grumpy']=melody([62,60],.17,.28,'wood',.085)
clips['blink']=melody([86],.1,.12,'wood',.045)
manifest=[];decoded=[]
for name,c in clips.items():
 samples=c.finish();pcm=array.array('h',(int(max(-1,min(1,v))*32767) for v in samples));wav=TEMP/(name+'.wav')
 with wave.open(str(wav),'wb') as w:w.setnchannels(1);w.setsampwidth(2);w.setframerate(SR);w.writeframes(pcm.tobytes())
 dst=OUT/(name+'.mp3');subprocess.run(['ffmpeg','-v','error','-y','-i',str(wav),'-map_metadata','-1','-ac','1','-ar',str(SR),'-codec:a','libmp3lame','-b:a','48k',str(dst)],check=True)
 raw=subprocess.check_output(['ffmpeg','-v','error','-i',str(dst),'-f','s16le','-ac','1','-ar',str(SR),'-']);values=array.array('h');values.frombytes(raw)
 peak=max(abs(v) for v in values)/32768;rms=math.sqrt(sum((v/32768)**2 for v in values)/len(values));assert peak<.6,(name,peak)
 manifest.append({'id':name,'seconds':round(len(values)/SR,4),'bytes':dst.stat().st_size,'peakDbFS':round(20*math.log10(max(peak,1e-9)),2),'rmsDbFS':round(20*math.log10(max(rms,1e-9)),2),'sha256':hashlib.sha256(dst.read_bytes()).hexdigest()})
# Short listening reel uses the exact decoded shipping MP3s at game master gain.
reel=[];timings=[]
for name in ['ready','tap_0','open','level','depart','ice_glide','brake','seat','pair','home','hint','bump_0','bump_1','full','undo','outfit','house','chirp_0','chirp_1','hop','sneeze','doze','cuddle','snowball','dance','dizzy','launch','spark','win','result']:
 timings.append({'id':name,'startSeconds':round(len(reel)/SR,3)})
 data=subprocess.check_output(['ffmpeg','-v','error','-i',str(OUT/(name+'.mp3')),'-f','s16le','-ac','1','-ar',str(SR),'-']);v=array.array('h');v.frombytes(data);reel.extend(int(x*.65) for x in v);reel.extend([0]*int(.32*SR))
reelwav=TEMP/'preview.wav'
with wave.open(str(reelwav),'wb') as w:w.setnchannels(1);w.setsampwidth(2);w.setframerate(SR);w.writeframes(array.array('h',reel).tobytes())
subprocess.run(['ffmpeg','-v','error','-y','-i',str(reelwav),'-codec:a','libmp3lame','-b:a','96k',str(AUDIT/'v10-sound-preview.mp3')],check=True)
(AUDIT/'v10-audio-manifest.json').write_text(json.dumps({'source':'Original mathematical synthesis; no sampled recordings','sampleRate':SR,'channels':1,'codec':'MP3 48 kbps','totalBytes':sum(x['bytes'] for x in manifest),'clips':manifest,'previewTimings':timings},ensure_ascii=False,indent=2)+'\n')
# Runtime metadata avoids unreliable mini-game duration before playback.
Path('assets/scripts/SoundBank.ts').write_text('// Generated by tools/make-sounds.py\nexport const SOUND_BANK = '+json.dumps({x['id']:x['seconds'] for x in manifest},indent=2)+' as const;\nexport type SoundId = keyof typeof SOUND_BANK;\n')
print(json.dumps({'clips':len(clips),'totalBytes':sum(x['bytes'] for x in manifest),'previewSeconds':len(reel)/SR}))
