import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),R=require('../.puzzle-build/PuzzleRules.js'),{solve}=require('../.puzzle-build/PuzzleSolver.js'),{RoutingHintSearch}=require('../.puzzle-build/RoutingHintSolver.js');
test('directional pruning agrees with exhaustive legal-action search on small varied boards',()=>{
 let seed=713,compared=0,solved=0,dead=0;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
 for(let sample=0;sample<60;sample++){
  const cells=Array.from({length:16},(_,i)=>({row:Math.floor(i/4),col:i%4}));for(let i=cells.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[cells[i],cells[j]]=[cells[j],cells[i]];}
  const level={id:'oracle',name:'oracle',chapter:'test',mode:'ice-routing',rows:4,cols:4,reversals:0,penguins:cells.slice(0,6).map((c,i)=>({...c,id:'P'+i,direction:R.DIRECTIONS[Math.floor(random()*4)]})),obstacles:[],mechanisms:sample%3===0?[{id:'J1',kind:'junction',orientation:sample%2,...cells[6]}]:sample%3===1?[{id:'T1',kind:'plate',...cells[6]},{id:'G1',kind:'gate',plates:['T1'],...cells[7]}]:[],witness:[],hints:['a','b'],structure:[]};
  const state=R.initialState(level),oracle=solve(state,{maxStates:25000,maxMs:100});if(oracle.status==='budget')continue;
  const search=new RoutingHintSearch(state,25000);let result=search.advance(100),slices=0;while(result.status==='budget'&&search.pending&&slices++<10)result=search.advance(100);
  assert.equal(result.status,oracle.status,JSON.stringify(level));compared++;if(result.status==='solved'){solved++;let cursor=state;for(const action of result.actions){const turn=R.transition(cursor,action);assert.ok(turn.changed);cursor=turn.state;}assert.ok(R.won(cursor));}else dead++;
 }
 assert.ok(compared>=40);assert.ok(solved>=5);assert.ok(dead>=5);console.log('Directional/exhaustive comparison:',{compared,solved,dead});
});
test('an unreachable pressure plate is proved immediately despite many unrelated penguins',()=>{
 const state={mode:'ice-routing',rows:10,cols:8,reversalsLeft:0,moves:0,penguins:[{id:'keeper',row:4,col:7,direction:'east',home:true,exit:'east'},{id:'waiting',row:8,col:4,direction:'north',home:false},...Array.from({length:24},(_,i)=>({id:'F'+i,row:Math.floor(i/4)+2,col:i%4,direction:'west',home:false}))],obstacles:[],mechanisms:[{id:'T1',kind:'plate',row:0,col:0},{id:'G1',kind:'gate',row:1,col:4,plates:['T1']}]};
 const result=new RoutingHintSearch(state).advance(20);assert.equal(result.status,'exhausted');assert.equal(result.reason,'plate-unreachable');assert.equal(result.visited,1);assert.deepEqual(result.actions,[]);
});
