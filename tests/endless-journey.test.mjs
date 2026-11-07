import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{createJourneyLevel,auditJourney,restoreJourney,journeyFrontier,journeyId,journeyIndex}=require('../.puzzle-build/EndlessJourney.js');
const {PuzzleSession}=require('../.puzzle-build/PuzzleSession.js'),{won,stateKey,validateLevel}=require('../.puzzle-build/PuzzleRules.js');
const base=JSON.parse(fs.readFileSync('assets/resources/levels/catalog.json')).levels;

test('generated journeys retain solvability, interaction density, undo and useful hints across 240 variations',()=>{
 const signatures=new Set(),durations=[];let mutated=0;
 for(let i=0;i<240;i++){
  const start=performance.now(),level=createJourneyLevel(base,i,i<120?41267:98221);durations.push(performance.now()-start);
  assert.deepEqual(validateLevel(level),[]);assert.ok(auditJourney(level).valid,level.id);assert.ok(level.penguins.length>=28&&level.penguins.length<=40);
  assert.ok((level.mechanisms??[]).length<=3);assert.equal(level.obstacles.length,0);
  const s=new PuzzleSession(level),initial=stateKey(s.state);assert.equal(s.nextHint().status,'solved');
  for(const action of level.witness){const turn=s.act(action);assert.ok(turn.changed);assert.equal(turn.convoy,undefined);}
  assert.ok(won(s.state));while(s.history.length)s.undo();assert.equal(stateKey(s.state),initial);
  signatures.add(JSON.stringify([level.penguins,level.mechanisms]));if(!level.structure.includes('布局变化 0'))mutated++;
 }
 assert.equal(signatures.size,240);assert.ok(mutated>=230);
 fs.writeFileSync('docs/audit/v22-journey-generation.json',JSON.stringify({levels:240,unique:signatures.size,mutated,maxGenerationMs:Math.max(...durations),meanGenerationMs:durations.reduce((a,b)=>a+b)/durations.length,fullReplayAndUndo:true,hints:true},null,2)+'\n');
});
test('replay and reload reproduce exactly the same generated board without changing authored puzzles',()=>{
 const snapshot=JSON.stringify(base),a=createJourneyLevel(base,803,1234),b=createJourneyLevel(base,803,1234);
 assert.deepEqual(a,b);assert.notDeepEqual(a.penguins,createJourneyLevel(base,803,5678).penguins);assert.equal(JSON.stringify(base),snapshot);
 for(const n of [0,19,20,40,10001])assert.equal(journeyIndex(journeyId(n,base),base),n);
});
test('sequential journey saves migrate and keep a compact frontier, while sparse or corrupt saves never unlock beyond it',()=>{
 const ids=base.map(l=>l.id),complete=new Set(ids);
 assert.equal(restoreJourney(base,{}).index,0);
 assert.equal(restoreJourney(base,{completed:ids.slice(0,2),levelId:'journey22-99',endlessCompleted:98}).index,2);
 assert.equal(restoreJourney(base,{completed:ids,endlessCompleted:-4}).extra,0);
 assert.equal(journeyFrontier(base,complete,1),21);
 const saved={completed:ids,levelId:'journey22-4',endlessCompleted:3,journeySeed:756};const p=restoreJourney(base,saved);
 assert.equal(p.index,23);assert.equal(p.extra,3);assert.equal(p.seed,756);
 assert.equal(restoreJourney(base,{...saved,levelId:'journey22-6'}).index,23);
 assert.equal(restoreJourney(base,{completed:[ids[0],ids[3]],endlessCompleted:88}).extra,0);
 assert.equal(restoreJourney(base,{completed:ids,levelId:'route13-20'}).index,19);
});
