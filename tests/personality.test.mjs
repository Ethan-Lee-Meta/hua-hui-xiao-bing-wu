import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {PersonalityDirector,adjacentPairs,SOLO_MOTIONS,PAIR_MOTIONS,HIT_MOTIONS}=require('../.puzzle-build/PenguinPersonality.js');
const {OUTFITS,validOutfit,outfitFor}=require('../.puzzle-build/Appearance.js');
const actors=[{id:'A',row:2,col:2,direction:'east',home:false},{id:'B',row:2,col:3,direction:'west',home:false},{id:'C',row:3,col:4,direction:'north',home:false},{id:'D',row:1,col:2,direction:'south',home:true}];
const rng=()=>{let seed=33;return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;}};
test('only orthogonal active neighbors can interact',()=>assert.deepEqual(adjacentPairs(actors).map(p=>p.map(a=>a.id)),[['A','B']]));
test('cosmetic selection is validated and stable over undo/recreation',()=>{assert.equal(OUTFITS.length,7);assert.equal(validOutfit('unknown'),'mixed');for(const o of OUTFITS)assert.equal(outfitFor(o.id,'A','ice-01'),o.id);assert.equal(outfitFor('mixed','A','ice-01'),outfitFor('mixed','A','ice-01'));assert.ok(new Set(Array.from({length:30},(_,i)=>outfitFor('mixed','P'+i,'ice-01'))).size>=5);});
test('ambient director is visible, varied, bounded and never mutates logical state',()=>{const d=new PersonalityDirector(rng()),before=JSON.stringify(actors),seen=new Set(),active=new Map();let events=0;for(let i=0;i<12000;i++){for(const[id,end]of active)if(end<=i/10+1e-8)active.delete(id);const p=d.tick(.1,actors,false);if(p){events++;seen.add(p.motion);for(const id of p.ids){assert.ok(!active.has(id));active.set(id,i/10+p.duration);}assert.ok(active.size<=4);if(p.kind==='pair')assert.deepEqual(p.ids,['A','B']);}}assert.equal(JSON.stringify(actors),before);assert.ok(events>300&&events<900);assert.ok(seen.size>=24);});
test('paused schedules do not fire, resume does not burst, and hit variants do not immediately repeat',()=>{const d=new PersonalityDirector(rng());for(let i=0;i<200;i++)assert.equal(d.tick(.1,actors,true),null);assert.equal(d.tick(.1,actors,false),null);let previous;const seen=new Set();for(let i=0;i<40;i++){const p=d.hit(['A','B']);assert.notEqual(p.motion,previous);previous=p.motion;seen.add(p.motion);}assert.equal(seen.size,HIT_MOTIONS.length);});
test('all requested animation groups have distinct content ids',()=>{assert.equal(SOLO_MOTIONS.length,16);assert.equal(PAIR_MOTIONS.length,12);assert.equal(HIT_MOTIONS.length,10);assert.equal(new Set([...SOLO_MOTIONS,...PAIR_MOTIONS,...HIT_MOTIONS]).size,38);});

test('a small board visibly animates and eligible neighbors interact within six seconds',()=>{
 const d=new PersonalityDirector(rng()),before=JSON.stringify(actors),events=[];
 for(let i=0;i<600;i++){const p=d.tick(.1,actors,false);if(p)events.push({time:i/10,...p});}
 assert.ok(events.length>=18, `only ${events.length} events per minute`);
 const pairs=events.filter(p=>p.kind==='pair');assert.ok(pairs.length>=3);
 assert.ok(pairs[0].time<=6);assert.equal(JSON.stringify(actors),before);
});
test('larger boards never animate more than four penguins at once',()=>{
 const crowd=Array.from({length:40},(_,i)=>({id:String(i),row:Math.floor(i/5),col:i%5,direction:'north',home:false}));
 const d=new PersonalityDirector(rng()),active=new Map();
 for(let i=0;i<3000;i++){for(const[id,end]of active)if(end<=i/10+1e-8)active.delete(id);const p=d.tick(.1,crowd,false);if(p){for(const id of p.ids){assert.ok(!active.has(id));active.set(id,i/10+p.duration);}assert.ok(active.size<=4);}}
});
