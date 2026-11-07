"""Compose the Ice Lake score and arcade cues from oscillators; no recorded samples."""
from pathlib import Path
import hashlib
import json
import math
import subprocess
import tempfile
import uuid
import wave

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
AUDIO = ROOT / 'assets/resources/audio'
AUDIT = ROOT / 'docs/audit'
RATE = 24000
BEAT = 60 / 108


class Track:
    def __init__(self, seconds, loop=False):
        self.samples = np.zeros(round(seconds * RATE))
        self.loop = loop

    def mix(self, start, signal):
        index = round(start * RATE)
        if self.loop:
            index %= len(self.samples)
        length = min(len(signal), max(0, len(self.samples) - index))
        self.samples[index:index + length] += signal[:length]
        if self.loop and length < len(signal):
            self.samples[:len(signal) - length] += signal[length:]

    def note(self, start, midi, duration, level, instrument='celesta', bend=0):
        t = np.arange(round(duration * RATE)) / RATE
        pitch = 440 * 2 ** ((midi - 69 + bend * t / duration) / 12)
        phase = np.cumsum(pitch) * (2 * np.pi / RATE)
        if instrument == 'celesta':
            tone = np.sin(phase) + .33*np.exp(-9*t)*np.sin(2.001*phase) + .15*np.exp(-12*t)*np.sin(3.97*phase)
            attack, decay = .006, 3.4
        elif instrument == 'pluck':
            tone = np.sin(phase) + .42*np.exp(-8*t)*np.sin(2*phase) + .19*np.exp(-10*t)*np.sin(3*phase)
            attack, decay = .009, 6.0
        elif instrument == 'bass':
            tone = np.sin(phase) + .27*np.sin(2*phase) + .08*np.exp(-6*t)*np.sin(3*phase)
            attack, decay = .013, 2.5
        elif instrument == 'reed':
            tone = np.sin(phase + .105*np.sin(2*np.pi*4.8*t)) + .23*np.sin(3*phase) + .08*np.sin(5*phase)
            attack, decay = .038, 1.1
        elif instrument == 'horn':
            tone = np.sin(phase) + .36*np.sin(2*phase) + .19*np.sin(3*phase) + .08*np.sin(4*phase)
            attack, decay = .033, .9
        else:
            tone = np.sin(phase) + .23*np.sin(2.7*phase)*np.exp(-12*t)
            attack, decay = .003, 7.5
        env = np.minimum(t/attack, 1)*np.exp(-decay*t)*np.minimum((duration-t)/min(.08,duration/3),1)
        self.mix(start, level*tone*env)

    def brush(self, start, duration, level, seed):
        t = np.arange(round(duration*RATE))/RATE
        rng = np.random.default_rng(seed)
        raw = rng.uniform(-1,1,len(t))
        band = np.convolve(raw,np.ones(4)/4,'same') - np.convolve(raw,np.ones(18)/18,'same')
        self.mix(start,level*band*np.sin(np.pi*t/duration)**1.4)

    def master(self, peak):
        dry = self.samples
        signal = dry.copy()
        for delay, gain in [(.047,.12),(.097,.07)]:
            index = round(delay*RATE)
            if self.loop:
                signal += gain*np.roll(dry,index)
            elif len(signal) > index:
                signal[index:] += gain*dry[:-index]
        if not self.loop:
            n = min(round(.014*RATE),len(signal)//2)
            ramp = np.linspace(0,1,n)
            signal[:n] *= ramp
            signal[-n:] *= ramp[::-1]
        return signal * peak / max(np.max(np.abs(signal)),.01)


def board_score():
    # Sixteen bars in 3/4. The two answering phrases leave space for input and chimes.
    melody = [
        [(0,71,1), (1,74,.55), (1.72,79,1)], [(0,78,1.35),(1.6,74,.8)],
        [(0,76,.7),(1,71,.65),(2,69,.7)], [(0,67,1.5)],
        [(.28,71,.7),(1,74,.55),(1.72,79,1)], [(0,81,.75),(1,78,1.15)],
        [(0,76,.65),(1,74,.65),(2,69,.6)], [(0,71,1.3),(2.38,74,.42)],
        [(0,76,1.2),(1.5,79,.65),(2.25,83,.6)], [(0,81,1.35),(1.72,78,.85)],
        [(.25,79,.68),(1.12,76,.65),(2,74,.7)], [(0,69,1.45)],
        [(0,71,.8),(1,74,.6),(1.7,79,1)], [(0,76,1.1),(1.5,72,1.0)],
        [(0,74,.7),(1,69,.6),(2,66,.7)], [(0,67,1.35)],
    ]
    chords = [(43,55,59,62),(42,54,57,62),(40,55,59,64),(36,55,60,64),
              (43,55,59,62),(38,54,57,62),(45,55,60,64),(43,55,59,62),
              (40,55,59,64),(42,54,57,62),(48,55,60,64),(38,54,57,62),
              (43,55,59,62),(48,55,60,64),(38,54,57,62),(43,55,59,62)]
    track = Track(48*BEAT,True)
    for bar,(root,*chord) in enumerate(chords):
        start = bar*3*BEAT
        track.note(start,root,.77*BEAT,.32,'bass')
        for beat in (1,2):
            for k,pitch in enumerate(chord):
                track.note(start+beat*BEAT+.009*k,pitch,.49*BEAT,.095 if beat==1 else .072,'pluck')
        for beat,pitch,length in melody[bar]:
            track.note(start+beat*BEAT,pitch,length*BEAT,.34,'reed' if 8<=bar<12 else 'celesta')
        if bar in (3,7,11,15):
            track.note(start+1.85*BEAT,chord[1]+12,.50*BEAT,.13,'celesta')
            track.note(start+2.52*BEAT,chord[0]+12,.48*BEAT,.10,'celesta')
    return track


def phrase(seconds, notes):
    track = Track(seconds)
    for args in notes:
        track.note(*args)
    return track


def cues():
    tracks = {}
    tracks['ready'] = phrase(1.52,[(0,67,.50,.32,'pluck'),(.17,71,.58,.35),(.42,74,.65,.38),
        (.77,79,.70,.42),(.77,55,.58,.18,'bass'),(.81,71,.52,.12,'pluck')])
    tracks['level'] = phrase(.47,[(0,62,.18,.24,'pluck'),(.095,67,.35,.29)])
    tracks['depart'] = phrase(.18,[(0,57,.12,.24,'pluck',5),(.055,71,.09,.11,'wood')])
    tracks['depart'].brush(.015,.12,.14,21)
    tracks['home'] = phrase(.53,[(0,62,.11,.11,'wood'),(.018,74,.22,.27),(.155,79,.35,.37),(.16,59,.27,.16,'pluck')])
    for i in range(3):
        hit = phrase(.28,[(0,53+i,.125,.48,'wood',-10),(.065,65+i,.105,.17,'wood',-5)])
        hit.brush(.003,.083,.35,31+i)
        tracks['bump_'+str(i)] = hit
    tracks['brake'] = phrase(.24,[(.10,55,.11,.15,'wood',-3)])
    tracks['brake'].brush(0,.19,.40,13)
    tracks['junction'] = phrase(.32,[(0,57,.09,.34,'wood'),(.086,66,.16,.29,'pluck'),(.16,74,.13,.14)])
    tracks['seat'] = phrase(.43,[(0,47,.12,.37,'wood'),(.08,67,.2,.25,'pluck'),(.19,74,.21,.29)])
    tracks['gate_close'] = phrase(.26,[(0,62,.10,.25,'wood'),(.085,50,.16,.33,'wood',-3)])
    for key,notes in [('combo3',[71,74,79]),('combo4',[71,74,78,81]),('combo5',[71,74,79,83,86])]:
        last=(len(notes)-1)*.105
        chime=Track(last+.50)
        for i,note in enumerate(notes):
            chime.note(i*.105,note,.24 if i<len(notes)-1 else .46,.30 if i<len(notes)-1 else .39)
        chime.note(last,55,.35,.2,'bass')
        chime.note(last,71,.39,.14,'pluck')
        tracks[key]=chime
    win = Track(2.05)
    for start,note,dur in [(0,67,.19),(.23,71,.18),(.43,74,.29),(.79,79,.33),(1.18,78,.17),(1.42,79,.59)]:
        win.note(start,note,dur,.36,'horn');win.note(start+.012,note+12,dur*.85,.14)
    for start,root,third in [(0,43,59),(.79,38,54),(1.42,43,59)]:
        win.note(start,root,.43,.30,'bass');win.note(start,third,.42,.16,'horn')
    for i,at in enumerate([.32,.37,1.30,1.35]):win.brush(at,.055,.27,41+i)
    tracks['win']=win
    tracks['result']=phrase(.37,[(0,71,.16,.16,'pluck'),(.115,79,.22,.17)])
    tracks['board_music']=board_score()
    return tracks


def main():
    original = json.loads((AUDIT/'v10-audio-manifest.json').read_text(encoding='utf-8'))
    records={r['id']:dict(r) for r in original['clips']}
    with tempfile.TemporaryDirectory(prefix='guigui-score-') as temp:
        for name,track in cues().items():
            signal=track.master(.68 if name=='board_music' else .72)
            wav=Path(temp)/'score.wav'
            with wave.open(str(wav),'wb') as writer:
                writer.setparams((1,2,RATE,0,'NONE',''))
                writer.writeframes((signal*32767).astype('<i2').tobytes())
            dest=AUDIO/(name+'.mp3')
            subprocess.run(['ffmpeg','-v','error','-y','-i',str(wav),'-map_metadata','-1','-codec:a','libmp3lame',
                            '-b:a','24k' if name=='board_music' else '40k',str(dest)],check=True)
            meta=Path(str(dest)+'.meta')
            if not meta.exists():
                sample=json.loads((AUDIO/'home.mp3.meta').read_text(encoding='utf-8'))
                sample['uuid']=str(uuid.uuid5(uuid.NAMESPACE_URL,'guigui-island/score-v16/'+name))
                meta.write_text(json.dumps(sample,indent=2)+'\n',encoding='utf-8')
            raw=subprocess.check_output(['ffmpeg','-v','error','-i',str(dest),'-ar',str(RATE),'-ac','1','-f','f32le','-'])
            decoded=np.frombuffer(raw,dtype='<f4')
            records[name]={'id':name,'seconds':round(len(decoded)/RATE,4),'bytes':dest.stat().st_size,
                'peakDbFS':round(20*math.log10(max(abs(decoded))),2),
                'rmsDbFS':round(20*math.log10(math.sqrt(np.mean(decoded**2))),2),
                'sha256':hashlib.sha256(dest.read_bytes()).hexdigest()}
    bank={name:r['seconds'] for name,r in records.items()}
    (ROOT/'assets/scripts/SoundBank.ts').write_text('// Generated by tools/score-v16.py\nexport const SOUND_BANK = '+
        json.dumps(bank,indent=2)+' as const;\nexport type SoundId = keyof typeof SOUND_BANK;\n',encoding='utf-8')
    (AUDIT/'v16-audio-manifest.json').write_text(json.dumps({'score':'Ice Lake Waltz','meter':'3/4','bpm':108,
        'bars':16,'source':'Original synthesis','totalBytes':sum(r['bytes'] for r in records.values()),'clips':list(records.values())},indent=2)+'\n',encoding='utf-8')


if __name__=='__main__':
    main()
