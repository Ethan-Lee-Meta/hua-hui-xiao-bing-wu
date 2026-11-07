"""Prepare short, circular music loops from the two user-supplied score cuts."""
from pathlib import Path
import hashlib
import json
import math
import subprocess
import tempfile
import uuid
import wave
import numpy as np

def prepare_film_loops(root):
    source_dir=root/'tools/audio-v17/film'
    records=[]
    for entry in json.loads((source_dir/'sources.json').read_text(encoding='utf-8'))['clips']:
        source=source_dir/entry['sourceWav']
        assert hashlib.sha256(source.read_bytes()).hexdigest()==entry['sourceSha256']
        raw=subprocess.check_output(['ffmpeg','-v','error','-i',str(source),'-ar','24000','-ac','1','-f','f32le','-'])
        pcm=np.frombuffer(raw,dtype='<f4').copy()
        count=round(entry['loopCrossfadeSeconds']*24000)
        # The tail joins the beginning, then meets the next sample at the loop
        # boundary. No silence padding or repeated fade-in on every iteration.
        loop=pcm[count:].copy()
        fade=np.linspace(0,1,count,endpoint=False)
        loop[-count:]=pcm[-count:]*(1-fade)+pcm[:count]*fade
        scale=min(.125/max(float(np.sqrt(np.mean(loop**2))),.001),.62/max(float(np.max(abs(loop))),.001))
        loop*=scale
        target=root/'assets/resources/audio'/(entry['id']+'.mp3')
        with tempfile.TemporaryDirectory(prefix='guigui-film-') as temp:
            wav=Path(temp)/'loop.wav'
            with wave.open(str(wav),'wb') as w:
                w.setparams((1,2,24000,0,'NONE',''))
                w.writeframes((loop*32767).astype('<i2').tobytes())
            subprocess.run(['ffmpeg','-v','error','-y','-i',str(wav),'-map_metadata','-1','-c:a','libmp3lame','-b:a','40k',str(target)],check=True)
        meta=Path(str(target)+'.meta')
        if not meta.exists():
            data=json.loads((root/'assets/resources/audio/board_music.mp3.meta').read_text(encoding='utf-8'))
            data['uuid']=str(uuid.uuid5(uuid.NAMESPACE_URL,'guigui-island/score-v17/'+entry['id']))
            meta.write_text(json.dumps(data,indent=2)+'\n',encoding='utf-8')
        decoded=np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',str(target),'-ar','24000','-ac','1','-f','f32le','-']),dtype='<f4')
        assert np.isfinite(decoded).all() and max(abs(decoded))<.75
        records.append(dict(id=entry['id'],seconds=round(len(decoded)/24000,4),bytes=target.stat().st_size,
            peakDbFS=round(20*math.log10(float(max(abs(decoded)))),2),rmsDbFS=round(20*math.log10(float(np.sqrt(np.mean(decoded**2)))),2),
            sha256=hashlib.sha256(target.read_bytes()).hexdigest(),containsVoice=False,
            source=source.relative_to(root).as_posix(),sourceSha256=entry['sourceSha256'],film=entry['title'],artist=entry['artist'],
            sourceStartSeconds=entry['sourceStartSeconds'],sourceLengthSeconds=entry['sourceLengthSeconds'],
            loopCrossfadeSeconds=entry['loopCrossfadeSeconds'],pitchChangeSemitones=0,
            decodedSeamJump=round(float(abs(decoded[-1]-decoded[0])),6)))
    return records
