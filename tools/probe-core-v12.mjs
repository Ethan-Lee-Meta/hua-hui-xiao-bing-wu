import fs from'node:fs';import{createRequire}from'node:module';const require=createRequire(import.meta.url),R=require('../.puzzle-build/PuzzleRules.js'),{solve}=require('../.puzzle-build/PuzzleSolver.js');
const bases=JSON.parse(fs.readFileSync('tools/level-designs-v5.json')).levels,found=[];
for(const base of bases){for(const variant of [0,1]){
 const l=structuredClone(base);l.mode='ice-routing';l.reversals=0;l.mechanisms=[];l.penguins=l.penguins.map(p=>({...p,den:p.direction}));
 if(variant)l.obstacles=l.obstacles.map(o=>o.kind==='rock'?{...o,kind:'ice',hp:2}:o);
 const r=solve(R.initialState(l),{maxStates:10000,maxMs:350});
 console.log(base.id,'variant',variant,r.status,r.visited,r.actions.length);
 if(r.status==='solved'){l.witness=r.actions;let s=R.initialState(l),prep=0;for(const a of r.actions){const t=R.transition(s,a);s=t.state;if(!t.exit)prep++;}found.push({base:base.id,variant,prep,level:l});break;}
}}
fs.writeFileSync('docs/audit/core-candidates-v12.json',JSON.stringify(found,null,2));console.log('Candidate cores',found.length);
