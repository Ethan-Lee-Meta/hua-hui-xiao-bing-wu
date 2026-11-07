import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{hudOffsets}=require('../.puzzle-build/HudLayout.js');
test('long-phone controls use screen edges but avoid notch, capsule and home gesture area',()=>{
 const a=hudOffsets(1168,{top:64,bottom:47,capsuleBottom:100});
 assert.ok(a.top>0);assert.ok(a.bottom<0);
 assert.equal(452+a.top,1168/2-100-16);
 assert.equal(-465+a.bottom,-1168/2+47+22);
 const b=hudOffsets(960,{top:0,bottom:0});assert.equal(452+b.top,464);assert.equal(-465+b.bottom,-458);
});
