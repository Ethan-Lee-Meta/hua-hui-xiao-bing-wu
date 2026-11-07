import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),ts=require('typescript');
const {AudioPolicy,musicForLevel}=require('../.puzzle-build/AudioPolicy.js');
const {SOUND_BANK}=require('../.puzzle-build/SoundBank.js');

function bootFixture(muted=false){
 const listeners={},audioEvents={},timers=new Map();let serial=0,plays=0,destroyed=0,options;
 const player={onPlay:fn=>audioEvents.play=fn,onPause:fn=>audioEvents.pause=fn,onStop:fn=>audioEvents.stop=fn,
  onCanplay:fn=>audioEvents.canplay=fn,onError:fn=>audioEvents.error=fn,
  play(){plays++;},pause(){audioEvents.pause?.();},stop(){audioEvents.stop?.();},destroy(){destroyed++;}};
 const wx={getStorageSync:()=>muted?'off':'on',createInnerAudioContext:()=>player,setInnerAudioOption:value=>options=value};
 for(const event of ['TouchStart','Hide','Show','AudioInterruptionBegin','AudioInterruptionEnd']){
  wx['on'+event]=fn=>listeners[event]=fn;wx['off'+event]=fn=>{assert.equal(listeners[event],fn);delete listeners[event];};
 }
 const context={module:{exports:{}},wx,setTimeout:fn=>{timers.set(++serial,fn);return serial;},clearTimeout:id=>timers.delete(id)};
 vm.runInNewContext(fs.readFileSync('tools/startup/boot-audio-wx.js','utf8'),context);
 const bridge=context.module.exports();
 return {bridge,player,listeners,audioEvents,timers,get plays(){return plays;},get destroyed(){return destroyed;},get options(){return options;},
  tick(){const pending=[...timers.values()];timers.clear();pending.forEach(fn=>fn());}};
}

test('native loading starts without touch and retries a delayed canplay',()=>{
 const f=bootFixture();assert.equal(f.plays,1);assert.equal(f.bridge.gesture,false);assert.equal(f.player.autoplay,true);
 assert.equal(f.options.obeyMuteSwitch,false);f.tick();assert.equal(f.plays,2);
 f.audioEvents.canplay();assert.equal(f.plays,3);f.audioEvents.play();assert.equal(f.bridge.heard,true);assert.equal(f.timers.size,0);
 f.listeners.TouchStart();assert.equal(f.plays,3);f.bridge.release();f.bridge.release();assert.equal(f.destroyed,1);
 assert.equal(Object.keys(f.listeners).length,0);assert.equal(f.timers.size,0);
});
test('loading honors mute and overlapping background/interruption states',()=>{
 const muted=bootFixture(true);muted.listeners.TouchStart();muted.tick();assert.equal(muted.plays,0);muted.bridge.release();
 const f=bootFixture();f.audioEvents.play();f.listeners.AudioInterruptionBegin();f.listeners.Hide();
 f.listeners.AudioInterruptionEnd();assert.equal(f.plays,1);f.listeners.Show();assert.equal(f.plays,2);
 f.bridge.release();f.audioEvents.canplay();assert.equal(f.plays,2);assert.equal(f.timers.size,0);
});

function gameFixture({native=true,muted=false,boot=true,preferences={}}={}){
 let load,releaseCount=0;const nativeEvents={};
 const storage=new Map([['ice.sound.v10',muted?'off':'on'],...Object.entries(preferences)]);
 class Component {isValid=true;}
 class Node {
  constructor(name){this.name=name;this.isValid=true;this.listeners={};}
  setParent(){} on(event,fn){this.listeners[event]=fn;} emit(event){this.listeners[event]?.();}
  addComponent(Class){const c=new Class();c.node=this;return c;}
 }
 class AudioSource {
  static EventType={STARTED:'started'};isValid=true;playing=false;playCount=0;clip=null;volume=0;
  play(){this.playCount++;this.playing=true;} pause(){this.playing=false;} stop(){this.playing=false;}
 }
 const cc={_decorator:{ccclass:()=>Class=>Class},Component,Node,AudioSource,AudioClip:class{},
  resources:{loadDir(_name,_type,callback){load=callback;}},sys:{localStorage:{getItem:key=>storage.get(key)??null,setItem(key,value){storage.set(key,value);}}},
  game:{on(){},off(){}},Game:{EVENT_HIDE:'hide',EVENT_SHOW:'show'},input:{on(){},off(){}},Input:{EventType:{TOUCH_START:'touch',MOUSE_DOWN:'mouse'}}};
 const wx={};for(const event of ['AudioInterruptionBegin','AudioInterruptionEnd']){
  wx['on'+event]=fn=>nativeEvents[event]=fn;wx['off'+event]=()=>delete nativeEvents[event];
 }
 const context={exports:{},performance:{now:()=>1000},wx,require:id=>id==='cc'?cc:id==='cc/env'?{WECHAT:native}:require('../.puzzle-build/'+id.slice(2)+'.js')};
 if(boot)context.__islandBootAudio={heard:false,gesture:false,release(){releaseCount++;}};
 const source=ts.transpileModule(fs.readFileSync('assets/scripts/GameAudio.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,experimentalDecorators:true}}).outputText;
 vm.runInNewContext(source,context);const game=new context.exports.GameAudio();game.node=new Node('root');game.onLoad();
 return {game,nativeEvents,storage,loaded(){load(null,Object.keys(SOUND_BANK).map(name=>({name})));},get releases(){return releaseCount;}};
}

test('cold native board starts without touch and keeps loading music until actual playback',()=>{
 const f=gameFixture();f.game.enterIsland();assert.equal(f.releases,0);assert.equal(f.game.policy.unlocked,true);
 f.loaded();assert.equal(f.game.music.playCount,1);assert.equal(f.releases,0);
 f.game.music.node.emit('started');assert.equal(f.releases,1);f.game.enterIsland();assert.equal(f.releases,1);
 f.game.onDestroy();assert.equal(Object.keys(f.nativeEvents).length,0);
});
test('native startup also works if splash did not play, while explicit mute still wins',()=>{
 const f=gameFixture({boot:false});f.loaded();f.game.enterIsland();assert.equal(f.game.music.playCount,1);
 const muted=gameFixture({muted:true});muted.loaded();muted.game.enterIsland();assert.equal(muted.game.music.playCount,0);assert.equal(muted.releases,1);
 muted.game.toggle();assert.equal(muted.game.music.playCount,1);muted.game.toggle();assert.equal(muted.game.music.playing,false);
 f.game.onDestroy();muted.game.onDestroy();
});
test('browser gesture restrictions remain respected',()=>{
 const f=gameFixture({native:false});f.loaded();f.game.enterIsland();assert.equal(f.game.music.playCount,0);
 f.game.unlock();assert.equal(f.game.music.playCount,1);f.game.onDestroy();
});
test('board resumes without another tap after interruption, never while still hidden',()=>{
 const f=gameFixture();f.loaded();f.game.enterIsland();f.game.music.node.emit('started');
 f.nativeEvents.AudioInterruptionBegin();assert.equal(f.game.music.playing,false);f.game.hide();
 f.nativeEvents.AudioInterruptionEnd();assert.equal(f.game.music.playing,false);
 f.game.show();assert.equal(f.game.music.playing,true);assert.equal(f.game.music.playCount,2);
 f.game.victory();assert.equal(f.game.music.playing,true);assert.ok(f.game.events.some(event=>event.clip==='win'));
 f.game.onDestroy();
});
test('rewarded videos suspend music and effects across foreground events without altering preferences',()=>{
 const f=gameFixture();f.loaded();f.game.enterIsland();f.game.music.node.emit('started');
 f.game.setAdSuspended(true);assert.equal(f.game.music.playing,false);assert.equal(f.game.policy.suspended,true);
 f.game.hide();f.game.show();assert.equal(f.game.music.playing,false);
 const before=f.game.events.length;f.game.play('home');assert.equal(f.game.events.slice(before).some(e=>e.event==='play'),false);
 f.nativeEvents.AudioInterruptionBegin();f.game.setAdSuspended(false);assert.equal(f.game.music.playing,false);
 f.nativeEvents.AudioInterruptionEnd();assert.equal(f.game.music.playing,true);
 f.game.toggleMusic();f.game.setAdSuspended(true);f.game.setAdSuspended(false);
 assert.equal(f.game.music.playing,false);assert.equal(f.game.musicEnabled,false);assert.equal(f.game.effectsEnabled,true);
 assert.equal(f.storage.get('ice.music.v22'),'off');f.game.onDestroy();
});
test('familiar music draws from both tracks without adjacent repetition and ambient bump personalities remain',()=>{
 assert.equal(musicForLevel(0,undefined,()=>0),'board_music');assert.equal(musicForLevel(0,undefined,()=>.99),'ready');
 let previous;for(let level=0;level<50;level++){const track=musicForLevel(level,previous);assert.ok(['board_music','ready'].includes(track));assert.notEqual(track,previous);previous=track;}
 const p=new AudioPolicy(()=>0);p.unlocked=true;
 assert.match(p.request('bump',0,true).clip,/^bump_/);
 assert.equal(p.request('bump',.1,false).clip,'blocked');assert.equal(p.request('bump',.7,false),null);
});

test('independent sound controls stop only their channel, persist, and migrate the old master setting',()=>{
 const f=gameFixture();f.loaded();f.game.enterIsland();f.game.music.node.emit('started');
 f.game.toggleEffects();assert.equal(f.game.effectsEnabled,false);assert.equal(f.game.musicEnabled,true);assert.equal(f.game.music.playing,true);
 f.game.play('home');assert.equal(f.game.voices.some(v=>v.playing),false);
 assert.equal(f.storage.get('ice.effects.v22'),'off');assert.equal(f.storage.get('ice.music.v22'),'on');
 f.game.toggleMusic();assert.equal(f.game.music.playing,false);f.game.toggleEffects();assert.equal(f.game.music.playing,false);f.game.play('home');assert.ok(f.game.voices.some(v=>v.playing));
 f.game.hide();f.game.show();assert.equal(f.game.music.playing,false);f.game.toggleMusic();assert.equal(f.game.music.playing,true);
 const reloaded=gameFixture({preferences:Object.fromEntries(f.storage)});reloaded.loaded();reloaded.game.enterIsland();assert.equal(reloaded.game.musicEnabled,true);assert.equal(reloaded.game.effectsEnabled,true);
 const legacy=gameFixture({muted:true});assert.equal(legacy.game.musicEnabled,false);assert.equal(legacy.game.effectsEnabled,false);
 const mixed=gameFixture({muted:true,preferences:{'ice.music.v22':'on','ice.effects.v22':'off'}});mixed.loaded();mixed.game.enterIsland();assert.equal(mixed.game.music.playing,true);assert.equal(mixed.game.effectsEnabled,false);
 for(const g of [f,reloaded,legacy,mixed])g.game.onDestroy();
});
test('restart retains its theme while the next level switches songs without losing the music channel',()=>{
 const f=gameFixture();f.game.board(0);const first=f.game.boardTrack;f.loaded();f.game.enterIsland();f.game.board(0);assert.equal(f.game.boardTrack,first);
 f.game.board(1);assert.notEqual(f.game.boardTrack,first);assert.equal(f.game.music.playing,true);f.game.onDestroy();
});
test('approved references are encoded with headroom, correct voices and clean looping seams',()=>{
 const score=JSON.parse(fs.readFileSync('docs/audit/v21-audio-manifest.json'));
 const clips=Object.fromEntries(score.clips.map(c=>[c.id,c]));
 for(const clip of score.clips){
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync('assets/resources/audio/'+clip.id+'.mp3')).digest('hex'),clip.sha256);
  if(clip.source)assert.equal(crypto.createHash('sha256').update(fs.readFileSync(clip.source)).digest('hex'),clip.sourceSha256);
 }
 for(const id of ['board_music','ready']){assert.ok(clips[id].rmsDbFS>-18);assert.ok(clips[id].decodedSeamJump<.05);assert.equal(clips[id].containsVoice,false);}
 for(const id of ['combo3','combo4','combo5','win'])assert.equal(clips[id].containsVoice,true);
 assert.ok(clips.home.seconds<=1.1);assert.ok(clips.blocked.seconds<3.5);assert.equal(score.containsVoice,true);
 assert.ok(!clips.board_music_march);assert.ok(clips.board_music.title.includes('Loonboon'));assert.ok(clips.ready.title.includes('Angry Birds'));
});
