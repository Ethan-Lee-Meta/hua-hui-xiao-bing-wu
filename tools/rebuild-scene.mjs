/** Rebuild static scene anchors and stable asset metadata after changing BoardCoordinates.ts. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const scriptUuid = '9e7042d8-1310-43c5-b3fb-2fb58a60b091';
const mathUuid = 'b5fa7a10-6526-4cc4-9e7f-ddf838df0a39';
const imageUuid = 'a8ce05ec-21a9-4c6a-af8a-f05deaf0ad3b';
const sceneUuid = '74508df8-328b-4e24-a11c-b7a2c1d0ea5d';
const sfUuid = '6f387700-1834-4fce-ae7d-a43f8af08ce9@f9941'; // Locked user-provided main scene.
const width = 540, height = 960, rawWidth = 1349, rawHeight = 1166;
const artWidth=540, artHeight=540*1166/1349, artTop=160;
// Runtime BoardLayout creates anchors from each level. No fixed grid is baked into the scene.
const BOARD_ROWS=0,BOARD_COLUMNS=0,edges=[];

function save(relative, value) {
    const target = path.join(root, relative);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, JSON.stringify(value, null, 2) + '\n');
}
function meta(importer, uuid, ver, extra = {}) {
    return { ver, importer, imported: true, uuid, files: [], subMetas: {}, userData: {}, ...extra };
}
function compressUuid(uuid) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    const s = uuid.replaceAll('-', '');
    let result = s.slice(0, 5);
    for (let i = 5; i < 32; i += 3) {
        const n = Number.parseInt(s.slice(i, i + 3), 16);
        result += chars[n >> 6] + chars[n & 63];
    }
    return result;
}
const data = [];
const add = (value) => (data.push(value), data.length - 1);
const ref = (__id__) => ({ __id__ });
const v3 = (x = 0, y = 0, z = 0) => ({ __type__: 'cc.Vec3', x, y, z });
const color = (r, g, b, a = 255) => ({ __type__: 'cc.Color', r, g, b, a });
const uid = (tag) => `ice-island-${tag}`;

function node(name, parent, x = 0, y = 0, z = 0, active = true) {
    const i = add({ __type__: 'cc.Node', _name: name, _objFlags: 0, _parent: ref(parent),
        _children: [], _active: active, _components: [], _prefab: null,
        _lpos: v3(x, y, z), _lrot: { __type__: 'cc.Quat', x: 0, y: 0, z: 0, w: 1 },
        _lscale: v3(1, 1, 1), _mobility: 0, _layer: 33554432, _euler: v3(), _id: uid(name) });
    data[parent]._children.push(ref(i));
    return i;
}
function component(type, owner, values = {}) {
    const i = add({ __type__: type, _name: '', _objFlags: 0, node: ref(owner),
        _enabled: true, __prefab: null, ...values, _id: uid(`${data[owner]._name}-${type}`) });
    data[owner]._components.push(ref(i));
    return i;
}
function transform(owner, w = width, h = height) {
    component('cc.UITransform', owner, { _contentSize: { __type__: 'cc.Size', width: w, height: h },
        _anchorPoint: { __type__: 'cc.Vec2', x: 0.5, y: 0.5 } });
}

add({ __type__: 'cc.SceneAsset', _name: 'Main', _objFlags: 0, _native: '', scene: ref(1) });
const scene = add({ __type__: 'cc.Scene', _name: 'Main', _objFlags: 0, _parent: null,
    _children: [], _active: true, _components: [], _prefab: null, autoReleaseAssets: false,
    _globals: null, _id: sceneUuid });
const canvas = node('Canvas', scene, width / 2, height / 2);
transform(canvas);
const camera = node('UICamera', canvas, 0, 0, 1000);
const cameraComponent = component('cc.Camera', camera, {
    _projection: 0, _priority: 0, _fov: 45, _fovAxis: 0, _orthoHeight: height / 2,
    _near: 0.1, _far: 2000, _color: color(9, 49, 94), _depth: 1, _stencil: 0, _clearFlags: 7,
    _rect: { __type__: 'cc.Rect', x: 0, y: 0, width: 1, height: 1 }, _aperture: 19,
    _shutter: 7, _iso: 0, _screenScale: 1, _visibility: 33554432, _targetTexture: null,
    _cameraType: -1, _trackingType: 0 });
component('cc.Canvas', canvas, { _cameraComponent: ref(cameraComponent), _alignCanvasWithScreen: true });

const island = node('Island', canvas);
transform(island);
const art = node('BaseArt', island, 0, height/2-artTop-artHeight/2, 0, true);
transform(art,artWidth,artHeight);
component('cc.Sprite', art, { _customMaterial: null, _srcBlendFactor: 2, _dstBlendFactor: 4,
    _color: color(255, 255, 255), _spriteFrame: { __uuid__: sfUuid, __expectedType__: 'cc.SpriteFrame' },
    _type: 0, _fillType: 0, _sizeMode: 0, _fillCenter: { __type__: 'cc.Vec2', x: 0, y: 0 },
    _fillStart: 0, _fillRange: 0, _isTrimmedMode: false, _useGrayscale: false, _atlas: null });
const objects = node('GameObjects', island);
transform(objects);
const anchors = node('CellAnchors', island);
transform(anchors);
for (let row = 0; row < BOARD_ROWS; row++) {
    const a = edges[row], b = edges[row + 1];
    const y = (a.y + b.y) / 2, left = (a.left + b.left) / 2, right = (a.right + b.right) / 2;
    for (let col = 0; col < BOARD_COLUMNS; col++) {
        const anchor = node(`R${row}_C${col}`, anchors,
            left + (right - left) * (col + 0.5) / BOARD_COLUMNS - width / 2, height / 2 - y);
        transform(anchor, 1, 1);
    }
}
const debug = node('DebugGrid', island, 0, 0, 0, false);
transform(debug);
component(compressUuid(scriptUuid), island, { gameObjects: ref(objects), cellAnchors: ref(anchors),
    gridDebug: false, enableCellInput: true,
    iceTiles: {"__uuid__": "2e0518e1-6fd3-46e8-960f-b6b0a84bafd1@f9941", "__expectedType__": "cc.SpriteFrame"},
    iceEffect: {"__uuid__": "fe754c59-7da3-46c3-ae70-f780d04991b6", "__expectedType__": "cc.EffectAsset"} });

const globals = add({ __type__: 'cc.SceneGlobals', ambient: null, shadows: null, _skybox: null,
    fog: null, octree: null });
data[scene]._globals = ref(globals);
data[globals].ambient = ref(add({ __type__: 'cc.AmbientInfo',
    _skyColorHDR: { __type__: 'cc.Vec4', x: 1, y: 1, z: 1, w: 1 }, _skyIllumHDR: 20000,
    _skyColorLDR: { __type__: 'cc.Vec4', x: 1, y: 1, z: 1, w: 1 }, _skyIllumLDR: 1,
    _groundAlbedoHDR: { __type__: 'cc.Vec4', x: 1, y: 1, z: 1, w: 1 },
    _groundAlbedoLDR: { __type__: 'cc.Vec4', x: 1, y: 1, z: 1, w: 1 } }));
data[globals].shadows = ref(add({ __type__: 'cc.ShadowsInfo', _enabled: false, _type: 0,
    _normal: v3(0, 1, 0), _distance: 0, _shadowColor: color(76, 76, 76),
    _maxReceived: 4, _size: { __type__: 'cc.Vec2', x: 1024, y: 1024 } }));
data[globals]._skybox = ref(add({ __type__: 'cc.SkyboxInfo', _envLightingType: 0,
    _envmapHDR: null, _envmapLDR: null, _enabled: false, _useHDR: false }));
data[globals].fog = ref(add({ __type__: 'cc.FogInfo', _type: 0, _enabled: false,
    _fogColor: color(200, 200, 200), _fogDensity: 0.3, _fogStart: 0.5,
    _fogEnd: 300, _fogAtten: 5, _fogTop: 1.5, _fogRange: 1.2, _accurate: false }));
data[globals].octree = ref(add({ __type__: 'cc.OctreeInfo', _enabled: false,
    _minPos: v3(-1024, -1024, -1024), _maxPos: v3(1024, 1024, 1024), _depth: 8 }));
save('assets/scenes/Main.scene', data);
save('assets/scenes/Main.scene.meta', meta('scene', sceneUuid, '1.1.50', { files: ['.json'] }));
save('assets/scripts/IslandStage.ts.meta', meta('typescript', scriptUuid, '4.0.24'));


const tex = `${imageUuid}@6c48a`;
const vertices = { rawPosition: [-rawWidth/2,-rawHeight/2,0,rawWidth/2,-rawHeight/2,0,-rawWidth/2,rawHeight/2,0,rawWidth/2,rawHeight/2,0],
    indexes: [0,1,2,2,1,3], uv: [0,rawHeight,rawWidth,rawHeight,0,0,rawWidth,0],
    nuv: [0,0,1,0,0,1,1,1], minPos: [-rawWidth/2,-rawHeight/2,0], maxPos: [rawWidth/2,rawHeight/2,0] };
if (fs.existsSync(path.join(root, 'assets/art-reference/island/base.png'))) save('assets/art-reference/island/base.png.meta', meta('image', imageUuid, '1.0.27', {
    files: ['.json', '.png'],
    subMetas: {
        '6c48a': { ...meta('texture', tex, '1.0.22', { files: ['.json'] }),
            displayName: 'base', id: '6c48a', name: 'texture', userData: {
                wrapModeS: 'clamp-to-edge', wrapModeT: 'clamp-to-edge', minfilter: 'linear',
                magfilter: 'linear', mipfilter: 'none', premultiplyAlpha: false, anisotropy: 1,
                isUuid: true, imageUuidOrDatabaseUri: imageUuid, visible: false } },
        f9941: { ...meta('sprite-frame', sfUuid, '1.0.12', { files: ['.json'] }),
            displayName: 'base', id: 'f9941', name: 'spriteFrame', userData: {
                wrapModeS: 'clamp-to-edge', wrapModeT: 'clamp-to-edge', minfilter: 'linear',
                magfilter: 'linear', mipfilter: 'none', premultiplyAlpha: false, generateMipmap: false,
                anisotropy: 1, trimType: 'none', trimThreshold: 1, rotated: false, offsetX: 0,
                offsetY: 0, trimX: 0, trimY: 0, width: rawWidth, height: rawHeight,
                rawWidth, rawHeight, borderTop: 0, borderBottom: 0, borderLeft: 0, borderRight: 0,
                isUuid: true, imageUuidOrDatabaseUri: tex, atlasUuid: '', packable: false,
                vertices, pixelsToUnit: 100, pivotX: 0.5, pivotY: 0.5, meshType: 0 } },
    }, userData: { type: 'sprite-frame', redirect: tex, hasAlpha: false,
        fixAlphaTransparencyArtifacts: false } }));

const folders = {
    assets: '87a79875-937c-464d-bc15-ed15fe5e1bda',
    'assets/scripts': '1ce9bf92-a88a-4680-a220-4b00b8b45c63',
    'assets/scenes': '350e2308-c97b-4326-b129-b1ec17df80bc',
    'assets/resources': '99b537ff-50d8-45be-af0a-76108bcb034b',
    'assets/resources/island': 'd0228fca-879b-4544-a3b9-c6288cff1bd3',
};
for (const [folder, uuid] of Object.entries(folders)) {
    fs.mkdirSync(path.join(root, folder), { recursive: true });
    if (folder !== 'assets') save(`${folder}.meta`, meta('directory', uuid, '1.2.0'));
}
save('settings/v2/packages/project.json', { __version__: '1.0.0',
    general: { designResolution: { width, height, fitWidth: true, fitHeight: true, orientation: "portrait" } } });
save('settings/v2/packages/preview.json', { __version__: '1.0.0',
    general: { startScene: sceneUuid, currentScene: sceneUuid } });
console.log(`Scene created: ${data.length} serialized objects; ${BOARD_COLUMNS*BOARD_ROWS} anchors; fixed portrait ${width} x ${height}.`);
