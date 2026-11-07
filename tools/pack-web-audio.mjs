import fs from 'node:fs';
import path from 'node:path';

// Keep Cocos' MP3 decoder and cache. Serve the original encoded bytes as ordinary
// game data so a browser's media/download handler cannot take over the request.
export function packWebAudio(root, entry) {
    const sourceDir = 'assets/resources/audio';
    for (const name of fs.readdirSync(sourceDir).filter(file => file.endsWith('.mp3'))) {
        const source = path.join(sourceDir, name);
        const {uuid} = JSON.parse(fs.readFileSync(source + '.meta', 'utf8'));
        const dir = path.join(root, 'assets/resources/native', uuid.slice(0, 2));
        const filename = fs.readdirSync(dir).find(file => file.startsWith(uuid + '.') && file.endsWith('.mp3'));
        if (filename) {
            const original = path.join(dir, filename);
            if (!fs.readFileSync(original).equals(fs.readFileSync(source))) throw Error('Unexpected exported audio: ' + name);
            fs.renameSync(original, original.slice(0, -4) + '.dat');
        } else {
            const data = fs.readdirSync(dir).find(file => file.startsWith(uuid + '.') && file.endsWith('.dat'));
            if (!data || !fs.readFileSync(path.join(dir, data)).equals(fs.readFileSync(source))) throw Error('Missing exported audio: ' + name);
        }
    }
    if (entry.includes('useIslandAudioData')) return entry;
    const init = 'return application.init(engine);';
    if (!entry.includes(init)) throw Error('Missing Cocos web engine initialization');
    const install = `engine.assetManager.transformPipeline.append(function useIslandAudioData(task) {
          const items = task.output = task.input;
          for (const item of items) {
            if (item.isNative && item.ext === '.mp3' && /(?:^|\\/)assets\\/resources\\/native\\//.test(item.url)) {
              item.url = item.url.replace(/\\.mp3(?=$|[?#])/i, '.dat');
            }
          }
        });`;
    return entry.replace(init, install + '\n        ' + init);
}
