import fs from 'node:fs';import {createRequire} from 'node:module';import {minPreparation} from './min-preparation.mjs';const require=createRequire(import.meta.url),R=require('../.puzzle-build/PuzzleRules.js'),{solve}=require('../.puzzle-build/PuzzleSolver.js');
const all=JSON.parse(fs.readFileSync('docs/audit/candidates-v5.json')),screened=JSON.parse(fs.readFileSync('docs/audit/screened-v5.json'));
const harder=all.filter(c=>c.level.penguins.length===12&&c.level.reversals===0).sort((a,b)=>a.metrics.score-b.metrics.score).slice(0,12);
for(const c of harder){const r=minPreparation(R.initialState(c.level),{maxStates:800000,maxMs:6500});console.log(c.level.id,r.status,r.minimumPreparation,r.visited);if(r.status==='solved'){c.minimumPreparation=r.minimumPreparation;c.minimumSearchVisited=r.visited;c.level.witness=r.actions;screened.push(c);}fs.writeFileSync('docs/audit/refined-v5.json',JSON.stringify(screened,null,2));}
// Inspect shortest-preparation witnesses for ordering traps beyond the opening.
for(const c of screened){if(c.minimumPreparation<5)continue;let state=R.initialState(c.level);const traps=[];const reasons={};
 for(const [step,action]of c.level.witness.entries()){
  if(step<8)for(const t of R.legalTurns(state)){
   if(JSON.stringify(t.action)===JSON.stringify(action))continue;
   const r=solve(t.state,{maxStates:10000,maxMs:75});if(r.status==='exhausted')traps.push({step,action:t.action,visited:r.visited});
  }
  const t=R.transition(state,action);reasons[t.reason]=(reasons[t.reason]??0)+1;state=t.state;
 }
 c.orderTraps=traps;c.minimumWitnessReasons=reasons;
 console.log(c.level.id,'min',c.minimumPreparation,'traps',traps.length,JSON.stringify(reasons));
 fs.writeFileSync('docs/audit/refined-v5.json',JSON.stringify(screened,null,2));
}
