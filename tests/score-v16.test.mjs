import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {AudioPolicy}=require('../.puzzle-build/AudioPolicy.js');

test('three distinct combo tiers are selected, and the victory fanfare keeps its voice',()=>{
    const policy=new AudioPolicy();policy.unlocked=true;
    for(const [time,count,clip] of [[3,3,'combo3'],[4,4,'combo4'],[5,5,'combo5'],[8,7,'combo5']]){
        assert.equal(policy.request('combo',time,false,count)?.clip,clip);
    }
    const win=policy.request('win',9);assert.ok(win);
    policy.request('bump',9.01);policy.request('home',9.02);policy.request('combo',9.1,false,5);
    assert.equal(policy.voices[win.slot],win);
});
