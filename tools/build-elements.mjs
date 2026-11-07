import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const save=(p,v)=>{fs.mkdirSync(path.dirname(path.join(root,p)),{recursive:true});fs.writeFileSync(path.join(root,p),JSON.stringify(v,null,2)+'\n');};
const uuid=s=>{const h=crypto.createHash('md5').update('ice-island-elements/'+s).digest('hex');return `${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-a${h.slice(17,20)}-${h.slice(20)}`;};
const compress=s=>{s=s.replaceAll('-','');const c='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';let r=s.slice(0,5);for(let i=5;i<32;i+=3){const n=parseInt(s.slice(i,i+3),16);r+=c[n>>6]+c[n&63];}return r;};
const meta=(importer,id,ver,extra={})=>({ver,importer,imported:true,uuid:id,files:[],subMetas:{},userData:{},...extra});
const scripts=['ElementAtlas','PenguinActor','IglooActor','TerrainActor','PuzzleRules','PuzzleSolver','PuzzleSession','BoardLayout','IslandPlayground','Appearance','PenguinPersonality','CostumeAtlasData'];
for(const s of scripts)save(`assets/scripts/${s}.ts.meta`,meta('typescript',uuid(s),'4.0.24'));
for(const p of ['assets/resources/elements','assets/resources/levels','assets/resources/skins','assets/prefabs']){fs.mkdirSync(path.join(root,p),{recursive:true});save(p+'.meta',meta('directory',uuid(p),'1.2.0'));}
// Prefer the editor-only reference template when installed; lean sources use the
// existing runtime sprite template instead. Both carry the same Cocos meta schema.
const referenceTemplate='assets/art-reference/island/base.png.meta';
const runtimeTemplate='assets/resources/elements/penguins.png.meta';
const template=read(fs.existsSync(path.join(root,referenceTemplate))?referenceTemplate:runtimeTemplate);
function pngMeta(name,file){const buffer=fs.readFileSync(path.join(root,file));const w=file.endsWith('.jpg')?948:buffer.readUInt32BE(16),h=file.endsWith('.jpg')?1659:buffer.readUInt32BE(20),id=uuid(name);const m=JSON.parse(JSON.stringify(template));m.uuid=id;m.files=['.json',path.extname(file)];m.userData.hasAlpha=name!=='base-dynamic'&&!file.endsWith('.jpg');m.userData.redirect=id+'@6c48a';for(const [key,v]of Object.entries(m.subMetas)){v.uuid=id+'@'+key;v.displayName=name;v.userData.imageUuidOrDatabaseUri=key==='6c48a'?id:id+'@6c48a';if(key==='f9941'){Object.assign(v.userData,{width:w,height:h,rawWidth:w,rawHeight:h});v.userData.vertices={rawPosition:[-w/2,-h/2,0,w/2,-h/2,0,-w/2,h/2,0,w/2,h/2,0],indexes:[0,1,2,2,1,3],uv:[0,h,w,h,0,0,w,0],nuv:[0,0,1,0,0,1,1,1],minPos:[-w/2,-h/2,0],maxPos:[w/2,h/2,0]};}}save(file+'.meta',m);}
for(const name of ['penguins','igloos','terrain','accessories'])pngMeta(name,`assets/resources/elements/${name}.png`);
if(fs.existsSync(path.join(root,'assets/art-reference/island/main-scene.png')))pngMeta('main-scene','assets/art-reference/island/main-scene.png');
pngMeta('modular-arctic','assets/resources/island/modular-arctic.jpg');
save('assets/resources/levels/catalog.json.meta',meta('json',uuid('catalog'),'2.0.1',{files:['.json']}));
save('assets/resources/skins/arctic.json.meta',meta('json',uuid('skin-arctic'),'2.0.1',{files:['.json']}));
for(const name of ['penguins','igloos','terrain'])save(`assets/resources/elements/${name}-rects.json.meta`,meta('json',uuid(name+'-rects'),'2.0.1',{files:['.json']}));
const v3=(x=0,y=0,z=0)=>({__type__:'cc.Vec3',x,y,z});const ref=__id__=>({__id__});
const tex=name=>({__uuid__:uuid(name)+'@6c48a',__expectedType__:'cc.Texture2D'});
const color=(r,g,b)=>({__type__:'cc.Color',r,g,b,a:255});
function node(data,name,parent,x=0,y=0){const i=data.length;data.push({__type__:'cc.Node',_name:name,_objFlags:0,_parent:parent===null?null:ref(parent),_children:[],_active:true,_components:[],_prefab:null,_lpos:v3(x,y),_lrot:{__type__:'cc.Quat',x:0,y:0,z:0,w:1},_lscale:v3(1,1,1),_mobility:0,_layer:33554432,_euler:v3(),_id:uuid(name)});if(parent!==null)data[parent]._children.push(ref(i));return i;}
function comp(data,owner,type,props={}){const i=data.length;data.push({__type__:type,_name:'',_objFlags:0,node:ref(owner),_enabled:true,__prefab:null,...props,_id:uuid(data[owner]._name+type)});data[owner]._components.push(ref(i));return i;}
function transform(data,n,w,h){comp(data,n,'cc.UITransform',{_contentSize:{__type__:'cc.Size',width:w,height:h},_anchorPoint:{__type__:'cc.Vec2',x:.5,y:0}});}
function compactScene(data){const keep=new Set();const visit=i=>{if(keep.has(i))return;keep.add(i);const scan=x=>{if(x&&typeof x==='object'){if('__id__'in x)visit(x.__id__);else for(const v of Object.values(x))scan(v);}};scan(data[i]);};visit(0);const ids=[...keep].sort((a,b)=>a-b),map=new Map(ids.map((v,i)=>[v,i])),out=ids.map(i=>data[i]);const rewrite=x=>{if(!x||typeof x!=='object')return;if('__id__'in x)x.__id__=map.get(x.__id__);else for(const v of Object.values(x))rewrite(v);};out.forEach(rewrite);return out;}
let scene=read('assets/scenes/Main.scene');let island=scene.findIndex(n=>n.__type__==='cc.Node'&&n._name==='Island');let canvas=scene.findIndex(n=>n.__type__==='cc.Node'&&n._name==='Canvas');
scene[canvas]._lpos=v3(270,480);scene[island]._lpos=v3(0,0);
const canvasUI=scene.find(c=>c.__type__==='cc.UITransform'&&c.node.__id__===canvas);canvasUI._contentSize={__type__:'cc.Size',width:540,height:960};
scene.find(c=>c.__type__==='cc.Camera')._orthoHeight=480;scene.find(c=>c.__type__==='cc.Camera')._color=color(8,24,45);
const baseArt=scene.findIndex(n=>n.__type__==='cc.Node'&&n._name==='BaseArt');
scene[baseArt]._active=true;scene[baseArt]._lpos=v3(0,480-945/2);
Object.assign(scene.find(c=>c.__type__==='cc.UITransform'&&c.node.__id__===baseArt)._contentSize,{width:540,height:945});
const baseSprite=scene.find(c=>c.__type__==='cc.Sprite'&&c.node.__id__===baseArt);
baseSprite._sizeMode=0;baseSprite._spriteFrame={__uuid__:uuid('modular-arctic')+'@f9941',__expectedType__:'cc.SpriteFrame'};
scene[canvas]._children=scene[canvas]._children.filter(r=>scene[r.__id__]._name!=='MobileHUD');
const panel=node(scene,'MobileHUD',canvas,0,0);transform(scene,panel,540,960);
const playgroundType=compress(uuid('IslandPlayground')),playgroundRefs=scene[island]._components.filter(r=>scene[r.__id__].__type__===playgroundType),playgroundProps={penguinAtlas:tex('penguins'),costumeAtlas:tex('accessories'),iglooAtlas:tex('igloos'),terrainAtlas:tex('terrain'),panel:ref(panel),levelCatalog:{__uuid__:uuid('catalog'),__expectedType__:'cc.JsonAsset'},skinConfig:{__uuid__:uuid('skin-arctic'),__expectedType__:'cc.JsonAsset'}};
if(playgroundRefs.length){Object.assign(scene[playgroundRefs[0].__id__],playgroundProps);scene[island]._components=scene[island]._components.filter(r=>scene[r.__id__].__type__!==playgroundType||r===playgroundRefs[0]);}else comp(scene,island,playgroundType,playgroundProps);
scene=compactScene(scene);island=scene.findIndex(n=>n.__type__==='cc.Node'&&n._name==='Island');canvas=scene.findIndex(n=>n.__type__==='cc.Node'&&n._name==='Canvas');
save('assets/scenes/Main.scene',scene);
const presets=[
 ['Penguin_South','PenguinActor',{atlas:tex('penguins'),costumeAtlas:tex('accessories'),directionIndex:0,displayWidth:42,scarf:false}],
 ['Penguin_East','PenguinActor',{atlas:tex('penguins'),costumeAtlas:tex('accessories'),directionIndex:1,displayWidth:42,scarf:false}],
 ['Penguin_North','PenguinActor',{atlas:tex('penguins'),costumeAtlas:tex('accessories'),directionIndex:2,displayWidth:42,scarf:false}],
 ['Penguin_West','PenguinActor',{atlas:tex('penguins'),costumeAtlas:tex('accessories'),directionIndex:3,displayWidth:42,scarf:false}],
 ['Penguin_Scarf','PenguinActor',{atlas:tex('penguins'),costumeAtlas:tex('accessories'),directionIndex:0,displayWidth:42,scarf:true}],
 ...['Empty','Lit','Peek','Crowded','Castle','Tunnel'].map((n,i)=>['Igloo_'+n,'IglooActor',{atlas:tex('igloos'),stateIndex:i<4?i:1,shapeIndex:i<4?0:i-3,displayWidth:150,accent:color(255,115,140)}]),
 ...['Ice','Gloss','Crack','SnowFloor','IceCube','Rock','Crate','SnowPile'].map((n,i)=>[n,'TerrainActor',{atlas:tex('terrain'),kindIndex:i,displayWidth:56,displayHeight:i<4?40:0}])
];
for(const [name,type,props] of presets){const id=uuid('prefab/'+name),data=[{__type__:'cc.Prefab',_name:name,_objFlags:0,__editorExtras__:{},_native:'',data:ref(1),optimizationPolicy:0,persistent:false,asyncLoadAssets:false}];const n=node(data,name,null);transform(data,n,70,70);comp(data,n,compress(uuid(type)),props);const info=data.length;data.push({__type__:'cc.PrefabInfo',root:ref(n),asset:{__uuid__:id,__expectedType__:'cc.Prefab'},fileId:uuid(name+'root'),instance:null,targetOverrides:null,nestedPrefabInstanceRoots:null});data[n]._prefab=ref(info);save(`assets/prefabs/${name}.prefab`,data);save(`assets/prefabs/${name}.prefab.meta`,meta('prefab',id,'1.1.50',{files:['.json']}));}
// A static inspection scene exposes every reusable component directly in the editor.
const gallery=JSON.parse(JSON.stringify(scene));const canvasNode=gallery[canvas];canvasNode._children=canvasNode._children.filter(r=>gallery[r.__id__]._name==='UICamera');
gallery[0]._name='ElementGallery';gallery[1]._name='ElementGallery';gallery[1]._id=uuid('gallery-scene');
for(let i=0;i<presets.length;i++){const [name,type,props]=presets[i];const n=node(gallery,name,canvas,-180+(i%4)*120,420-Math.floor(i/4)*115);transform(gallery,n,100,100);comp(gallery,n,compress(uuid(type)),props);}
// Remove unreachable serialized nodes/components rather than leaving orphan IslandPlayground references.
const keep=new Set([0,1]);const visit=i=>{if(keep.has(i)&&i!==1)return;keep.add(i);const obj=gallery[i];for(const value of Object.values(obj)){const scan=x=>{if(x&&typeof x==='object'){if('__id__'in x){if(!keep.has(x.__id__))visit(x.__id__);}else for(const v of Object.values(x))scan(v);}};scan(value);}};keep.delete(1);visit(1);const ids=[...keep].sort((a,b)=>a-b),map=new Map(ids.map((v,i)=>[v,i]));const compact=ids.map(i=>gallery[i]);const rewrite=o=>{if(!o||typeof o!=='object')return;if('__id__'in o)o.__id__=map.get(o.__id__);else for(const v of Object.values(o))rewrite(v);};compact.forEach(rewrite);save('assets/scenes/ElementGallery.scene',compact);save('assets/scenes/ElementGallery.scene.meta',meta('scene',uuid('gallery-scene'),'1.1.50',{files:['.json']}));
save('settings/v2/packages/project.json',{__version__:'1.0.0',general:{orientation:'portrait',designResolution:{width:540,height:960,fitWidth:true,fitHeight:true}}});
save('settings/v2/packages/preview.json',{__version__:'1.0.1',general:{startScene:read('assets/scenes/Main.scene.meta').uuid,currentScene:read('assets/scenes/Main.scene.meta').uuid}});
const build=read('build-web.json');build.orientation='portrait';build.launchScene=read('assets/scenes/Main.scene.meta').uuid;build.startScene=read('assets/scenes/Main.scene.meta').uuid;build.packages['web-desktop'].resolution={designWidth:540,designHeight:960,fitHeight:true,fitWidth:true};build.packages['wechatgame']={orientation:'portrait',resolution:{designWidth:540,designHeight:960,fitHeight:true,fitWidth:true}};save('build-web.json',build);
console.log(`Created ${presets.length} prefabs, Main and ElementGallery scenes, atlas metadata.`);
