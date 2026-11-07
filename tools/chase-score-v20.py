"""Original, voice-free penguin chase score. Reuses the verified MIDI renderer.

Set PENGUIN_SOUNDFONT and PENGUIN_FLUIDSYNTH. All new MIDI and WAV masters
stay outside assets; no recording or melody from another game is used.
"""
from pathlib import Path
import hashlib
import importlib.util
import json

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('penguin_score_renderer',ROOT/'tools/party-score-v19.py')
engine=importlib.util.module_from_spec(spec);spec.loader.exec_module(engine)
engine.SOURCE=ROOT/'tools/audio-v20'
# Zero-based General MIDI: pizzicato, clarinet, bassoon, flute, double bass,
# xylophone, trumpet, glockenspiel, violin, drums, trombone. No vocal presets.
engine.PROGRAMS={0:45,1:71,2:70,3:73,4:43,5:13,6:56,7:9,8:40,9:0,10:57}
Score=engine.Score

# A small original G-major hook: short, short, hop; an answering phrase leaves
# room for footsteps. Chromatic approach notes are brief cartoon gestures.
PHRASES=[
    [(0,74,.18),(.25,71,.18),(.5,67,.38),(1.25,71,.18),(1.5,74,.28),(2.25,79,.32),(3,78,.16),(3.25,79,.35)],
    [(.25,76,.2),(.5,72,.2),(1,67,.38),(1.75,69,.2),(2,72,.25),(2.75,76,.24),(3.25,74,.35)],
    [(0,71,.18),(.25,74,.18),(.5,78,.3),(1.25,76,.18),(1.5,74,.35),(2.5,71,.25),(3.25,69,.35)],
    [(0,69,.2),(.5,72,.2),(1,78,.25),(1.75,76,.2),(2,74,.25),(2.75,72,.18),(3.25,69,.3)],
    [(0,74,.18),(.25,71,.18),(.5,67,.38),(1.25,71,.18),(1.5,74,.28),(2.25,79,.45),(3.25,83,.3)],
    [(.25,81,.2),(.5,79,.25),(1.25,76,.25),(2,72,.35),(2.75,76,.2),(3.25,79,.35)],
    [(0,78,.25),(.5,74,.2),(1.25,72,.2),(1.5,69,.35),(2.5,72,.2),(3,74,.2),(3.5,78,.22)],
    [(0,79,.55),(1.25,74,.2),(1.5,71,.2),(2,67,.48),(3.25,66,.16),(3.5,67,.2)],
    [(0,76,.18),(.25,79,.18),(.5,83,.35),(1.25,81,.2),(1.75,79,.3),(2.5,78,.2),(3.25,76,.3)],
    [(.25,72,.2),(.5,76,.25),(1,79,.3),(1.75,78,.18),(2,76,.3),(2.75,74,.18),(3.25,72,.35)],
    [(0,73,.16),(.25,76,.16),(.5,79,.35),(1.5,81,.25),(2.25,79,.25),(3,76,.35)],
    [(0,78,.28),(.75,76,.2),(1.25,74,.28),(2,72,.22),(2.5,69,.32),(3.25,74,.3)],
    [(0,74,.18),(.25,71,.18),(.5,67,.38),(1.25,71,.18),(1.5,74,.28),(2.25,79,.32),(3,78,.16),(3.25,79,.35)],
    [(.25,81,.2),(.5,79,.2),(1.25,76,.35),(2,72,.25),(2.5,74,.18),(3.25,76,.3)],
    [(0,78,.18),(.25,76,.18),(.5,74,.3),(1.25,72,.2),(1.75,69,.35),(2.5,72,.22),(3,74,.2),(3.5,78,.2)],
    [(0,79,.42),(1,74,.2),(1.5,71,.2),(2,67,.4),(3.25,69,.17),(3.5,70,.17),(3.75,71,.16)],
]
HARMONY=[
    (43,[59,62,67]),(48,[60,64,67]),(40,[59,64,67]),(38,[60,62,66]),
    (43,[59,62,67]),(48,[60,64,67]),(38,[60,62,66]),(43,[59,62,67]),
    (40,[59,64,67]),(48,[60,64,67]),(45,[61,64,67]),(38,[60,62,66]),
    (43,[59,62,67]),(48,[60,64,67]),(38,[60,62,66]),(43,[59,62,67]),
]

def chase(key,bpm,variant=0,bars=16):
    beat=60/bpm
    title='企鹅蹦跳追逐' if not variant else '冰面滑步追逐'
    score=Score(key,bars*4*beat,title,True,bpm)
    for bar in range(bars):
        pos=bar%16;start=bar*4*beat;root,chord=HARMONY[pos]
        # Four-bar exchanges: plucked strings ask, a woodwind answers. A small
        # flute lift on the final reprise distinguishes the second arrangement.
        lead=[1,0,1,3][pos//4] if not variant else [0,3,1,3][pos//4]
        for j,(at,pitch,length) in enumerate(PHRASES[pos]):
            micro=(.045 if variant and at%1==.5 else 0)
            velocity=(82 if lead==0 else 74)+(5 if j==0 else -3 if j%3==1 else 0)
            score.note(lead,pitch,start+(at+micro)*beat,length*beat,velocity)
            if pos in (4,12) and j==0:score.note(5,pitch+12,start+at*beat,.09,38)
        # Two-foot bass pulse with the occasional running pickup; rests in
        # bars 8/16 stop the backing becoming an unbroken wall of notes.
        for count in range(4):
            at=start+count*beat
            if pos in (7,15) and count==3:continue
            bass=root if count%2==0 else root+7
            score.note(4,bass,at,.36*beat,73 if count%2==0 else 61)
            if count in (0,2):score.note(2,bass+12,at+.025,.24*beat,53)
            score.chord(0,chord,at+.5*beat,.2*beat,44 if lead!=0 else 34)
            score.note(9,42,at,.022,24)
            score.note(9,42,at+.5*beat,.018,18)
            score.note(9,36 if count in (0,2) else 37,at,.05,45 if count in (0,2) else 48)
        # Dry wooden steps and occasional tom fills supply cartoon movement.
        if pos%4==1:
            score.note(9,76,start+2.5*beat,.035,41);score.note(9,77,start+3*beat,.035,37)
        if pos%4==3:
            for i,p in enumerate([50,48,47]):score.note(9,p,start+(3+i*.25)*beat,.04,32+i*5)
        if pos in (5,13):score.chord(8,[n+12 for n in chord],start+3.5*beat,.18*beat,39)
    return score

scores=[chase('board_music',144),chase('board_music_march',152,1),chase('ready',150,bars=4)]
scores[-1].title='追逐主题开场'
home=Score('home',.55,'蹦跳主题回家')
for at,p in [(0,74),(.08,71),(.17,79)]:home.note(1,p,at,.085 if at<.17 else .16,83)
home.chord(0,[67,71,74],.19,.12,62);home.note(7,91,.2,.17,32);scores.append(home)

for tier,seconds in [(3,.95),(4,1.2),(5,1.62)]:
    s=Score('combo'+str(tier),seconds,str(tier)+'连蹦跳庆祝')
    for at,p in [(0,74),(.07,71),(.14,67),(.28,79)]:s.note(1,p,at,.07 if at<.28 else .18,85)
    s.chord(0,[55,59,62,67],.28,.17,77);s.note(9,50,.02,.04,47);s.note(9,48,.1,.04,51)
    s.note(7,91,.3,.25,44)
    if tier>=4:
        s.chord(6,[60,64,67,72],.52,.18,61);s.note(9,38,.51,.05,48)
        s.note(3,84,.54,.19,69)
    if tier>=5:
        for i,p in enumerate([83,81,78,79]):s.note(1,p,.74+i*.075,.065 if i<3 else .36,76)
        s.chord(6,[59,62,67,71],.965,.34,64);s.note(9,49,.965,.12,36)
        s.note(7,91,.985,.34,42)
    scores.append(s)

s=Score('win',2.6,'企鹅追逐大团圆')
for at,p,d in [(0,74,.12),(.16,71,.12),(.32,67,.19),(.65,71,.12),(.82,74,.16),(1.08,79,.25),(1.5,83,.55)]:
    s.note(1,p,at,d,85);s.note(0,p-12,at,d,72)
for at,chord in [(.32,[55,59,62]),(.82,[60,64,67]),(1.08,[62,66,69]),(1.5,[55,59,62,67])]:
    s.chord(6,chord,at,.16 if at<1.5 else .5,67);s.note(4,chord[0]-12,at,.2,80);s.note(9,36,at,.06,56)
for i in range(6):s.note(9,38,1.23+i*.035,.024,30+i*5)
s.note(9,49,1.5,.13,40)
for i,p in enumerate([67,71,74,79,83,86]):s.note(7,p,1.51+i*.045,.23,49)
scores.append(s)
s=Score('seat',.65,'机关轻巧弹开')
for i,p in enumerate([67,74,79]):s.note(0,p,i*.075,.11,88)
s.note(7,86,.23,.18,45);scores.append(s)
s=Score('undo',.48,'轻巧退回一步')
for i,p in enumerate([79,74,71,67]):s.note(0,p,i*.055,.1,79-i*4)
scores.append(s)

def main():
    old=json.loads((ROOT/'docs/audit/v19-audio-manifest.json').read_text(encoding='utf-8'))
    records={item['id']:item for item in old['clips']}
    for score in scores:
        item=engine.render(score);records[score.key]=item
        print(score.key,score.seconds,item['rmsDbFS'],flush=True)
    for key,item in records.items():assert hashlib.sha256((ROOT/'assets/resources/audio'/(key+'.mp3')).read_bytes()).hexdigest()==item['sha256']
    report=dict(score='Original penguin animation chase',containsVoice=False,movieRecordingIncluded=False,
        referencePrinciples='User-selected playful bouncy chase; original short woodwind/pizzicato phrases with shared emotional motifs',
        totalBytes=sum(item['bytes'] for item in records.values()),clips=list(records.values()))
    (ROOT/'docs/audit/v20-audio-manifest.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    (ROOT/'assets/scripts/SoundBank.ts').write_text('// Generated by tools/chase-score-v20.py\nexport const SOUND_BANK = '+json.dumps({k:v['seconds'] for k,v in records.items()},indent=2)+' as const;\nexport type SoundId = keyof typeof SOUND_BANK;\n',encoding='utf-8')
    print(json.dumps(dict(clips=len(records),totalBytes=report['totalBytes'])))

if __name__=='__main__':main()
