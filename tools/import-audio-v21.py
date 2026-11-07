"""Import the user-approved listening references without changing pitch/tempo."""
from pathlib import Path
import hashlib
import json
import math
import shutil
import subprocess
import uuid
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
REFERENCES = ROOT / 'tools/audio-v21/references'
AUDITION = ROOT.parents[1] / 'outputs/熟悉旋律试听_候选'
RATE = 24000


def decode(path, limit=None):
    args = ['ffmpeg', '-v', 'error', '-xerror', '-i', str(path)]
    if limit is not None:
        args += ['-t', str(limit)]
    raw = subprocess.check_output(args + ['-ar', str(RATE), '-ac', '1', '-f', 'f32le', '-'])
    pcm = np.frombuffer(raw, dtype='<f4').copy()
    assert len(pcm) and np.isfinite(pcm).all()
    return pcm


def render(source, target, seconds, loop=False, voice=False):
    data = decode(source, seconds + .5 if loop else None)
    active = np.flatnonzero(np.abs(data) > .003)
    start = max(0, int(active[0]) - int(.015 * RATE))
    end = min(len(data), start + round(seconds * RATE))
    if not loop:
        end = min(end, int(active[-1]) + round(.12 * RATE))
    data = data[start:end].copy()
    if loop:
        overlap = round(.16 * RATE)
        phase = np.linspace(0, 1, overlap)
        data[:overlap] = data[-overlap:] * (1 - phase) + data[:overlap] * phase
        data = data[:-overlap]
        # Rotate the seam into the interior; the actual file boundary consists
        # of adjacent samples, so repeated playback has no artificial silence.
        data = np.roll(data, -overlap)
    else:
        head, tail = round(.004 * RATE), min(round(.055 * RATE), len(data) // 5)
        data[:head] *= np.linspace(0, 1, head)
        data[-tail:] *= np.linspace(1, 0, tail)
    if loop:
        compressed = subprocess.check_output(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(RATE), '-ac', '1',
            '-i', 'pipe:0', '-af', 'acompressor=threshold=0.12:ratio=4:attack=5:release=80', '-f', 'f32le', '-'],
            input=data.astype('<f4').tobytes())
        data = np.frombuffer(compressed, dtype='<f4').copy()
    rms = np.sqrt(np.mean(data ** 2))
    desired = 10 ** ((-16.4 if loop else -17.5) / 20) / rms
    if loop:
        data *= desired
        # Limit isolated peaks instead of turning the entire backing track down.
        # Process three repeats and retain the middle one to preserve the seam.
        limited = subprocess.check_output(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(RATE), '-ac', '1',
            '-i', 'pipe:0', '-af', 'alimiter=limit=0.55:level=false:attack=2:release=50:latency=true', '-f', 'f32le', '-'],
            input=np.tile(data, 3).astype('<f4').tobytes())
        data = np.frombuffer(limited, dtype='<f4')[len(data):2*len(data)].copy()
    else:
        data *= min(desired, .55 / np.max(np.abs(data)))
    if loop:
        # A 4 ms zero crossing guard also survives MP3 encoder ringing.
        edge = round(.004 * RATE)
        data[:edge] *= np.linspace(0, 1, edge)
        data[-edge:] *= np.linspace(1, 0, edge)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', 'pipe:0',
                    '-c:a', 'libmp3lame', '-b:a', '48k' if loop else '40k', '-map_metadata', '-1', str(target)],
                   input=data.astype('<f4').tobytes(), check=True)
    check = decode(target)
    peak = float(np.max(np.abs(check)))
    assert peak < .7
    return dict(seconds=round(len(check) / RATE, 4), bytes=target.stat().st_size,
                peakDbFS=round(20 * math.log10(peak), 2), rmsDbFS=round(20 * math.log10(np.sqrt(np.mean(check ** 2))), 2),
                sha256=hashlib.sha256(target.read_bytes()).hexdigest(), source=source.relative_to(ROOT).as_posix(),
                sourceSha256=hashlib.sha256(source.read_bytes()).hexdigest(), sourceStartSeconds=round(start/RATE, 4),
                containsVoice=voice, loop=loop, decodedSeamJump=round(float(abs(check[0]-check[-1])), 6))


def main():
    REFERENCES.mkdir(parents=True, exist_ok=True)
    source_manifest = REFERENCES / 'sources.json'
    if not source_manifest.exists():
        source_manifest.write_bytes((AUDITION / 'sources.json').read_bytes())
    sources = {item['id']: item for item in json.loads(source_manifest.read_text(encoding='utf-8'))}
    records = {item['id']: item for item in json.loads((ROOT/'docs/audit/v20-audio-manifest.json').read_text(encoding='utf-8'))['clips']}
    choices = [
        ('board_music', 'A', 24, True, False, 'Loonboon — 棋盘常驻背景'),
        ('ready', 'B', 12, True, False, 'Angry Birds Theme — 加载'),
        ('home', '01', 1.0, False, False, '马里奥金币 — 普通回家'),
        ('combo3', '02', 1.6, False, True, 'Sweet — 三连回家'),
        ('combo4', '03', 1.6, False, True, 'Tasty — 四连回家'),
        ('combo5', '04', 1.6, False, True, 'Divine — 五连及以上'),
        ('blocked', '05', 3.4, False, False, 'Sad Trombone — 受阻'),
        ('win', '06', 4.0, False, True, 'Yay — 过关欢呼'),
    ]
    for key, ident, length, loop, voice, title in choices:
        item = sources[ident]
        source = REFERENCES / (ident + Path(item['local_source']).suffix)
        if not source.exists():
            shutil.copyfile(item['local_source'], source)
        target = ROOT / 'assets/resources/audio' / (key + '.mp3')
        record = render(source, target, length, loop, voice)
        record.update(id=key, title=title, sourcePage=item['source_page'], sourceType=item['source_type'])
        records[key] = record
        meta = Path(str(target) + '.meta')
        if not meta.exists():
            template = json.loads((ROOT/'assets/resources/audio/home.mp3.meta').read_text(encoding='utf-8'))
            template['uuid'] = str(uuid.uuid4())
            meta.write_text(json.dumps(template, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
        print(json.dumps({k:record[k] for k in ['id','seconds','bytes','rmsDbFS']}, ensure_ascii=True), flush=True)
    # One background choice for every level; retire the unused alternating tune.
    records.pop('board_music_march')
    for suffix in ['.mp3', '.mp3.meta']:
        (ROOT/'assets/resources/audio'/('board_music_march'+suffix)).unlink(missing_ok=True)
    assert len(records) == 48
    report = dict(score='User-approved familiar game references', containsVoice=True, movieRecordingIncluded=False,
                  previewOnly=True, totalBytes=sum(c['bytes'] for c in records.values()), clips=list(records.values()))
    (ROOT/'docs/audit/v21-audio-manifest.json').write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    (ROOT/'assets/scripts/SoundBank.ts').write_text('// Generated by tools/import-audio-v21.py\nexport const SOUND_BANK = '+
        json.dumps({key:value['seconds'] for key,value in records.items()}, indent=2)+' as const;\nexport type SoundId = keyof typeof SOUND_BANK;\n', encoding='utf-8')
    print(json.dumps(dict(clips=len(records),totalBytes=report['totalBytes'])))


if __name__ == '__main__':
    main()
