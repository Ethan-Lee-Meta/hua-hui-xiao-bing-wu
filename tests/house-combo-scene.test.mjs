import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import fs from 'node:fs';
const require=createRequire(import.meta.url),{iglooAppearance}=require('../.puzzle-build/IglooAppearance.js'),{HomeCombo}=require('../.puzzle-build/HomeCombo.js'),{AudioPolicy}=require('../.puzzle-build/AudioPolicy.js'),{SCENE_THEMES,validSceneTheme}=require('../.puzzle-build/SceneThemes.js'),{PuzzleSession}=require('../.puzzle-build/PuzzleSession.js');
test('each house shape distinguishes empty, one resident, multiple residents and welcoming',()=>{
 const {configs,globalConfigKey}=JSON.parse(fs.readFileSync('settings/v2/packages/engine.json','utf8')).modules;
 const engine=configs[globalConfigKey];
 assert.ok(engine.cache.mask._value && engine.includeModules.includes('mask'), 'painted doorway requires the mask module in exported builds');
 for(let shape=0;shape<3;shape++){
  for(const [pose,residents,paint] of [[0,0,0],[1,0,1],[2,1,2],[3,2,3],[3,8,3],[1,1,2],[1,4,3]]){
   const appearance=iglooAppearance(shape,pose,residents);
   assert.equal(appearance.frame,shape===0?paint:shape+3);
   assert.equal(appearance.inset,shape!==0);
   assert.equal(appearance.doorFrame,paint);
  }
 }
 assert.ok(iglooAppearance(2,0,0).entrance.x<0);
 assert.equal(iglooAppearance(1,0,0).entrance.x,0);
});
test('consecutive legitimate departures start celebrating at three without changing the puzzle',()=>{
 const level=JSON.parse(fs.readFileSync('assets/resources/levels/catalog.json')).levels[0],session=new PuzzleSession(level),combo=new HomeCombo(),results=[];
 for(const id of ['P14','P21','P08']){const turn=session.act({type:'tap',id});assert.ok(turn.changed&&turn.exit);results.push(combo.accept(turn.changed,!!turn.exit));}
 assert.deepEqual(results,[0,0,3]);assert.equal(combo.count,3);assert.equal(session.state.penguins.filter(p=>p.home).length,3);assert.equal(combo.accept(true,true),4);combo.reset();assert.equal(combo.count,0);
});
test('blocked actions and preparation interrupt a home streak, while a fresh three still earns a combo',()=>{const combo=new HomeCombo();combo.accept(true,true);combo.accept(true,true);assert.equal(combo.accept(false,false),0);assert.equal(combo.accept(true,true),0);assert.equal(combo.accept(true,false),0);assert.deepEqual([combo.accept(true,true),combo.accept(true,true),combo.accept(true,true)],[0,0,3]);});
test('combo chimes preempt ordinary return voices, stay bounded, rate limited and respect mute',()=>{const policy=new AudioPolicy(()=>0);policy.unlocked=true;policy.request('home',0);policy.request('home',.13);policy.request('home',.26);const sound=policy.request('combo',.27);assert.ok(sound);assert.equal(sound.priority,3);assert.equal(sound.clip,'combo3');assert.equal(policy.voices.filter(Boolean).length,1);assert.equal(policy.request('combo',.5),null);policy.enabled=false;assert.equal(policy.request('combo',2),null);});
test('four stable cosmetic themes retain the original as fallback',()=>{assert.equal(SCENE_THEMES.length,4);assert.equal(new Set(SCENE_THEMES.map(t=>t.id)).size,4);for(const theme of SCENE_THEMES)assert.equal(validSceneTheme(theme.id),theme.id);assert.equal(validSceneTheme('bad'),'ice-day');assert.equal(validSceneTheme(null),'ice-day');assert.equal(SCENE_THEMES[0].resource,'');assert.ok(SCENE_THEMES.slice(1).every(t=>t.resource.endsWith('/spriteFrame')));});
