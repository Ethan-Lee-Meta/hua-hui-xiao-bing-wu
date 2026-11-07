"""Original, voice-free toy-band score; run from the project root.

Set PENGUIN_SOUNDFONT and PENGUIN_FLUIDSYNTH to rebuild. Only rendered music,
never the instrument library, is packaged. MIDI/WAV masters stay outside assets.
"""
from pathlib import Path
import hashlib
import json
import math
import os
import struct
import subprocess
import tempfile
import numpy as np

ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'tools/audio-v19'
RATE=44100
FONT=Path(os.environ['PENGUIN_SOUNDFONT'])
SYNTH=Path(os.environ['PENGUIN_FLUIDSYNTH'])
# Zero-based GM programs. No voice, choir, applause or vocal-effect presets.
PROGRAMS={0:12,1:24,2:71,3:59,4:33,5:45,6:56,7:9,8:105,9:0,10:57}

def vlq(n):
    result=[n&127]
    while n>>7:n>>=7;result.insert(0,(n&127)|128)
    return bytes(result)

class Score:
    def __init__(self,key,seconds,title,loop=False,bpm=None):
        self.key=key;self.seconds=seconds;self.title=title;self.loop=loop;self.bpm=bpm;self.events=[];self.channels=set()
    def event(self,at,message):self.events.append((round(at*960),bytes(message)))
    def note(self,ch,pitch,at,duration=.12,velocity=78):
        assert ch in PROGRAMS and 0<=pitch<128
        self.channels.add(ch);self.event(at,[0x90|ch,pitch,velocity]);self.event(at+duration,[0x80|ch,pitch,0])
    def chord(self,ch,notes,at,duration=.14,velocity=58):
        for i,pitch in enumerate(notes):self.note(ch,pitch,at+i*.004,duration,velocity)
    def bend(self,ch,at,semitones):
        value=max(0,min(16383,round(8192+semitones/12*8192)));self.event(at,[0xe0|ch,value&127,(value>>7)&127])
    def save(self,path):
        events=[(0,b'\xff\x51\x03\x07\xa1\x20')]
        for ch in sorted(self.channels):
            for message in [[0xc0|ch,PROGRAMS[ch]],[0xb0|ch,7,105],[0xb0|ch,10,64],
                            [0xb0|ch,91,22],[0xb0|ch,93,0],[0xb0|ch,101,0],[0xb0|ch,100,0],
                            [0xb0|ch,6,12],[0xb0|ch,38,0],[0xb0|ch,101,127],[0xb0|ch,100,127]]:
                events.append((0,bytes(message)))
        for cycle in range(3 if self.loop else 1):
            offset=round(cycle*self.seconds*960)
            events.extend((tick+offset,message) for tick,message in self.events)
        events.append((round((self.seconds*(3 if self.loop else 1)+1)*960),b'\xff\x2f\x00'))
        events.sort(key=lambda e:e[0]);track=bytearray();previous=0
        for at,message in events:track+=vlq(at-previous)+message;previous=at
        path.write_bytes(b'MThd'+struct.pack('>IHHH',6,0,1,480)+b'MTrk'+struct.pack('>I',len(track))+track)

def party(key,bpm,variant=0,bars=12,loop=True):
    beat=60/bpm
    score=Score(key,bars*4*beat,'冰岛游园小乐队' if not variant else '企鹅摇摆巡游',loop,bpm)
    transpose=2 if variant else 0
    chords=[[48,60,64,67],[53,60,65,69],[50,62,65,69],[55,62,67,71],
            [57,60,64,69],[53,60,65,69],[48,60,64,67],[55,62,67,71],
            [48,60,64,67],[53,60,65,69],[55,62,67,71],[55,62,67,71]]
    melodies=[
        [(0,72,.34),(.5,76,.32),(1,79,.58),(2,76,.32),(2.5,81,.32),(3,79,.58)],
        [(0,77,.34),(.5,81,.32),(1,84,.58),(2,81,.32),(2.5,79,.32),(3.25,77,.45)],
        [(0,74,.34),(.5,77,.32),(1,81,.6),(2,79,.32),(2.5,77,.32),(3,74,.55)],
        [(0,71,.28),(.5,74,.28),(1,79,.5),(2,77,.28),(2.5,74,.28),(3.25,71,.4)],
        [(0,81,.5),(.75,84,.3),(1.5,88,.32),(2,84,.32),(2.75,81,.6)],
        [(0,81,.35),(.5,79,.35),(1.25,77,.5),(2,76,.35),(2.75,77,.6)],
        [(0,79,.4),(.75,76,.35),(1.5,72,.4),(2.5,76,.3),(3,79,.5)],
        [(.25,74,.3),(.75,79,.35),(1.5,83,.3),(2.25,81,.3),(3,79,.65)],
        [(0,72,.32),(.5,76,.32),(1,79,.5),(2,84,.32),(2.5,79,.32),(3.25,76,.45)],
        [(0,77,.35),(.5,81,.35),(1.25,84,.55),(2,81,.35),(2.75,79,.55)],
        [(0,79,.32),(.5,83,.32),(1,86,.5),(2,84,.32),(2.5,83,.32),(3.25,79,.4)],
        [(0,77,.3),(.5,74,.3),(1,71,.45),(2,74,.3),(2.5,77,.3),(3,79,.4)],
    ]
    def swing(b):return math.floor(b)+(.56 if abs(b%1-.5)<.01 else b%1) if variant else b
    for bar in range(bars):
        root,*chord=[n+transpose for n in chords[bar%12]]
        start=bar*4*beat
        lead=2 if (variant and bar%4<2) else 0
        for position,pitch,length in melodies[bar%12]:
            score.note(lead,pitch+transpose,start+swing(position)*beat,length*beat,87 if lead==0 else 76)
            if bar>=8 and position==0:score.note(7,pitch+transpose+12,start,.18,37)
        for count in range(4):
            at=start+count*beat
            bass=[root,root+7,root+12,root+7][count]
            score.note(4,bass,at,.28*beat,83 if count%2==0 else 70)
            score.chord(8 if variant else 1,chord,at+swing(.5)*beat,.21*beat,52)
            score.note(9,42,at,.025,38)
            score.note(9,42,at+swing(.5)*beat,.022,28)
            if count in (0,2):score.note(9,36,at,.07,70)
            else:score.note(9,38,at,.065,52);score.note(9,54,at,.09,29)
        if bar%4 in (1,3):score.chord(3,chord,start+3.5*beat,.18*beat,47)
        if bar%4==3:
            for i in range(4):score.note(9,38,start+(3+i*.25)*beat,.027,29+i*8)
        if bar in (0,4,8):score.note(9,49,start,.11,29)
    return score

scores=[party('board_music',128),party('board_music_march',124,1),party('ready',136,bars=4,loop=True)]
scores[-1].title='企鹅派对开场'
home=Score('home',.55,'开心归家短音')
for i,p in enumerate([76,79,84]):home.note(0,p,i*.065,.095,95)
home.note(7,84,.15,.15,48);home.note(9,76,.01,.03,42);scores.append(home)
for tier,seconds in [(3,.95),(4,1.2),(5,1.58)]:
    c=Score('combo'+str(tier),seconds,str(tier)+'连回庆祝')
    phrase=[72,76,79,84] if tier==3 else [76,79,84,88] if tier==4 else [79,84,88,91]
    for i,p in enumerate(phrase):c.note(0,p,i*.065,.11,87);c.note(7,p+12,i*.065,.12,35)
    c.chord(6,[60,64,67,72],.29,.16,68);c.note(9,36,.29,.07,62)
    if tier>=4:c.chord(6,[65,69,72,76],.51,.18,69);c.note(9,38,.5,.05,50)
    if tier>=5:
        for i in range(4):c.note(9,38,.55+i*.035,.025,35+i*7)
        c.chord(6,[67,72,76,79],.76,.37,73);c.note(9,49,.76,.1,38)
    c.note(7,96,.34 if tier==3 else .57 if tier==4 else .8,.3,50);scores.append(c)
for i,shift in enumerate([0,-1,1]):
    c=Score('bump_'+str(i),.57,'卡通受阻短顿音')
    c.note(3,67+shift,0,.08,83);c.note(10,64+shift,.12,.24,68)
    for j in range(12):c.bend(10,.13+j*.019,-j*.27)
    c.note(9,76,.02,.025,42);scores.append(c)
c=Score('win',2.45,'胜利派对礼乐')
for at,p,d in [(0,67,.11),(.15,72,.13),(.34,76,.19),(.6,79,.2),(.91,84,.2),(1.32,88,.6)]:c.note(6,p,at,d,83)
for at,chord in [(.34,[60,64,67]),(.6,[65,69,72]),(.91,[67,71,74]),(1.32,[60,64,67,72])]:
    c.chord(3,chord,at,.18 if at<1.32 else .45,57);c.note(4,chord[0]-12,at,.15,82);c.note(9,36,at,.08,63)
for i in range(8):c.note(9,38,1.02+i*.035,.025,32+i*5)
c.note(9,49,1.32,.15,44)
for i,p in enumerate([72,76,79,84,88,91,96]):c.note(7,p,1.3+i*.035,.26,54)
scores.append(c)
c=Score('seat',.65,'机关开启小惊喜')
for i,p in enumerate([72,79,88]):c.note(0,p,i*.075,.12,89)
c.note(7,91,.23,.2,48);scores.append(c)
c=Score('undo',.48,'撤销轻回落')
for i,p in enumerate([84,79,76,72]):c.note(5,p,i*.055,.1,67-i*4)
scores.append(c)

def decode(path,rate=RATE):
    raw=subprocess.check_output(['ffmpeg','-v','error','-i',str(path),'-ac','1','-ar',str(rate),'-f','f32le','-'])
    return np.frombuffer(raw,dtype='<f4').copy()

def render(score):
    SOURCE.mkdir(parents=True,exist_ok=True)
    midi=SOURCE/(score.key+'.mid');score.save(midi)
    with tempfile.TemporaryDirectory(prefix='guigui-party-') as temp:
        raw=Path(temp)/'render.wav'
        subprocess.run([str(SYNTH),'-ni','-g','.30','-r',str(RATE),'-R','1','-C','0',
            '-o','synth.reverb.level=0.12','-o','synth.reverb.room-size=0.3','-o','synth.reverb.damp=0.5',
            '-T','wav','-O','float','-F',str(raw),str(FONT),str(midi)],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE,
            creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0),timeout=90)
        pcm=decode(raw);length=round(score.seconds*RATE)
        pcm=pcm[length:length*2].copy() if score.loop else pcm[:length].copy()
        pcm-=np.mean(pcm)
        # Gentle crest reduction gives phone speakers a clear rhythmic body.
        rms=float(np.sqrt(np.mean(pcm**2)));pcm=np.tanh(pcm/max(rms*4,.001))
        target_rms=.16 if score.loop else .14;limit=.62 if score.loop else .58
        pcm*=min(target_rms/max(float(np.sqrt(np.mean(pcm**2))),.001),limit/max(float(np.max(abs(pcm))),.001))
        if score.loop:
            # Keep the exact musical bar length; repair only a 3 ms seam.
            n=round(.003*RATE);correction=(pcm[0]-pcm[-1])*np.linspace(0,1,n);pcm[-n:]+=correction
        else:
            n=min(round(.075*RATE),len(pcm)//4);pcm[-n:]*=np.linspace(1,0,n);pcm[:90]*=np.linspace(0,1,90)
        wav=SOURCE/(score.key+'.wav')
        subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(RATE),'-ac','1','-i','pipe:0','-c:a','pcm_s24le',str(wav)],input=pcm.astype('<f4').tobytes(),check=True)
    target=ROOT/'assets/resources/audio'/(score.key+'.mp3')
    subprocess.run(['ffmpeg','-v','error','-y','-i',str(wav),'-map_metadata','-1','-ar','24000','-ac','1','-c:a','libmp3lame','-b:a','32k' if score.loop else '40k',str(target)],check=True)
    check=decode(target,24000)
    assert len(check)>0 and np.isfinite(check).all() and max(abs(check))<.74
    return dict(id=score.key,title=score.title,seconds=round(len(check)/24000,4),bytes=target.stat().st_size,
        peakDbFS=round(20*math.log10(float(max(abs(check)))),2),rmsDbFS=round(20*math.log10(float(np.sqrt(np.mean(check**2)))),2),
        sha256=hashlib.sha256(target.read_bytes()).hexdigest(),containsVoice=False,loop=score.loop,bpm=score.bpm,
        source=wav.relative_to(ROOT).as_posix(),midi=midi.relative_to(ROOT).as_posix(),
        sourceSha256=hashlib.sha256(wav.read_bytes()).hexdigest(),instrumentPrograms=[PROGRAMS[ch] for ch in sorted(score.channels)],
        decodedSeamJump=round(float(abs(check[-1]-check[0])),6))

def main():
    old=json.loads((ROOT/'docs/audit/v17-audio-manifest.json').read_text(encoding='utf-8'))
    records={item['id']:item for item in old['clips']}
    for score in scores:
        item=render(score);records[score.key]=item;print(score.key,score.seconds,item['rmsDbFS'],flush=True)
    for key,item in records.items():assert hashlib.sha256((ROOT/'assets/resources/audio'/(key+'.mp3')).read_bytes()).hexdigest()==item['sha256']
    report=dict(score='Penguin playground party',containsVoice=False,movieRecordingIncluded=False,
        referencePrinciples='Short distinct feedback, steady rhythmic backing, tiered instrumental celebration; original melodies',
        totalBytes=sum(item['bytes'] for item in records.values()),clips=list(records.values()))
    (ROOT/'docs/audit/v19-audio-manifest.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    (ROOT/'assets/scripts/SoundBank.ts').write_text('// Generated by tools/party-score-v19.py\nexport const SOUND_BANK = '+json.dumps({k:v['seconds'] for k,v in records.items()},indent=2)+' as const;\nexport type SoundId = keyof typeof SOUND_BANK;\n',encoding='utf-8')
    print(json.dumps(dict(clips=len(records),totalBytes=report['totalBytes'])))

if __name__=='__main__':main()
