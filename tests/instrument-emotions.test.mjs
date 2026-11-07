import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {AudioPolicy}=require('../.puzzle-build/AudioPolicy.js');
const policy=()=>{const p=new AudioPolicy(()=>0);p.unlocked=true;return p;};

test('rapid three/four/five returns upgrade one celebration voice; repeated five-plus waits for the phrase',()=>{
    const p=policy();const home=p.request('home',0);
    const a=p.request('combo',.2,false,3);assert.equal(a.slot,home.slot);
    const b=p.request('combo',.95,false,4);assert.equal(b.slot,a.slot);
    const c=p.request('combo',1.7,false,5);assert.equal(c.slot,a.slot);
    assert.equal(p.voices.filter(v=>v?.cue==='combo').length,1);
    assert.equal(p.request('combo',2.5,false,6),null);
    assert.equal(p.request('home',2.6),null);
    assert.ok(p.request('combo',4.2,false,8));
});
test('blocked taps finish one comic disappointment, while deliberate hits replace ambient nudges immediately',()=>{
    const p=policy();const nudge=p.request('bump',0,true);
    const hit=p.request('bump',.1);assert.ok(hit);assert.equal(hit.slot,nudge.slot);assert.equal(hit.ambient,false);
    for(const t of [.2,.5,hit.until-.001])assert.equal(p.request('bump',t),null);
    assert.ok(p.request('bump',hit.until+.02));
});
test('ordinary returns share a short voice; unrelated controls and departures remain responsive',()=>{
    const p=policy();const first=p.request('home',0);
    assert.equal(p.request('home',.1),null);
    assert.equal(p.request('home',.25).slot,first.slot);
    assert.ok(p.request('depart',.26));assert.ok(p.request('seat',.27));
    assert.equal(p.voices.filter(v=>v?.cue==='home').length,1);
});
test('victory holds ambient reactions quiet for the full instrumental phrase',()=>{
    const p=policy();p.request('win',0);
    assert.equal(p.request('chirp',3.6,true),null);
    assert.ok(p.request('chirp',4.1,true));
});
