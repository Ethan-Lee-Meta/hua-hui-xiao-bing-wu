import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {restoreCampaignProgress,canEnterLevel,unlockedThrough}=require('../.puzzle-build/CampaignProgress.js');
const ids=JSON.parse(fs.readFileSync('assets/resources/levels/catalog.json')).levels.map(l=>l.id);

test('fresh or malformed progress cannot select a later level',()=>{
    for(const saved of [undefined,null,'bad',[],{levelId:ids[19]},{completed:'all',levelId:ids[10]}]){
        const p=restoreCampaignProgress(ids,saved);
        assert.equal(p.index,0);assert.equal(p.completed.size,0);
        assert.ok(canEnterLevel(0,ids,p.completed));assert.equal(canEnterLevel(1,ids,p.completed),false);
    }
});
test('legacy late-level completions are retained without opening holes in the campaign',()=>{
    const p=restoreCampaignProgress(ids,{levelId:ids[19],completed:[ids[0],ids[19],ids[0],'unknown',19]});
    assert.equal(p.index,1);assert.deepEqual([...p.completed],[ids[0],ids[19]]);
    assert.equal(unlockedThrough(ids,p.completed),1);
    assert.equal(canEnterLevel(19,ids,p.completed),false);
    p.completed.add(ids[1]);assert.equal(unlockedThrough(ids,p.completed),2);
});
test('replaying completed levels retains progress and a saved accessible level resumes',()=>{
    const p=restoreCampaignProgress(ids,{levelId:ids[0],completed:ids.slice(0,4)});
    assert.equal(p.index,0);assert.equal(unlockedThrough(ids,p.completed),4);
    p.completed.add(ids[0]);assert.equal(unlockedThrough(ids,p.completed),4);
    assert.equal(canEnterLevel(5,ids,p.completed),false);
    p.completed.add(ids[4]);assert.equal(unlockedThrough(ids,p.completed),5);
    assert.equal(restoreCampaignProgress(ids,{completed:[...p.completed],levelId:ids[5]}).index,5);
});
test('a completed campaign stays replayable without creating a phantom next level',()=>{
    const p=restoreCampaignProgress(ids,{completed:ids,levelId:'missing'});
    assert.equal(p.index,19);assert.ok(ids.every((_,i)=>canEnterLevel(i,ids,p.completed)));
    for(const i of [-1,20,1.5,NaN,Infinity])assert.equal(canEnterLevel(i,ids,p.completed),false);
});
