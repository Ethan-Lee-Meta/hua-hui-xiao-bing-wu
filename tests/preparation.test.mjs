import test from 'node:test';import assert from 'node:assert/strict';import {minPreparation} from '../tools/min-preparation.mjs';
const s={rows:5,cols:5,reversalsLeft:0,moves:0,penguins:[{id:'A',row:2,col:1,direction:'east',home:false}],obstacles:[]};
test('preparation audit minimizes non-exit turns rather than accepting a long witness',()=>{assert.equal(minPreparation(s).minimumPreparation,0);const ice={...s,obstacles:[{id:'I',row:2,col:2,kind:'ice',hp:2}]};const r=minPreparation(ice);assert.equal(r.status,'solved');assert.equal(r.minimumPreparation,2);assert.equal(r.actions.length,3);});
test('preparation budget is explicitly inconclusive',()=>{const r=minPreparation(s,{maxStates:0});assert.equal(r.status,'budget');assert.equal(r.minimumPreparation,undefined);});
