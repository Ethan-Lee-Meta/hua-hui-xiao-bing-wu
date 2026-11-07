import fs from 'node:fs';import crypto from 'node:crypto';import {createRequire} from 'node:module';const require=createRequire(import.meta.url);
const R=require('../.puzzle-build/PuzzleRules.js'),{solve}=require('../.puzzle-build/PuzzleSolver.js'),{PuzzleSession}=require('../.puzzle-build/PuzzleSession.js');
const catalog=R.validateCatalog(JSON.parse(fs.readFileSync('assets/resources/levels/catalog.json'))),proofs=JSON.parse(fs.readFileSync('docs/audit/preparation-proofs-v5.json')),reports=[];
for(const l of catalog.levels){
 const session=new PuzzleSession(l),start=R.initialState(l),turns=R.legalTurns(start),reasons={},uses={};let naturalFollowEvents=0;
 for(const a of l.witness){const t=session.act(a);if(!t.changed)throw Error(l.id+': witness invalid');reasons[t.reason]=(reasons[t.reason]??0)+1;if(a.type==='tap')uses[a.id]=(uses[a.id]??0)+1;if(t.convoy)naturalFollowEvents++;}
 if(!R.won(session.state))throw Error(l.id+': incomplete');while(session.undo()){}if(JSON.stringify(session.state)!==JSON.stringify(start))throw Error(l.id+': undo mismatch');
 const dirs=Object.fromEntries(R.DIRECTIONS.map(d=>[d,l.penguins.filter(p=>p.direction===d).length]));
 const hash=crypto.createHash('sha256').update(JSON.stringify(start)).digest('hex'),proof=proofs.find(p=>p.id===l.id&&p.initialHash===hash);
 const noFollow=solve(start,{maxStates:30000,maxMs:500,rules:{follow:false}});
 const firstChoices=turns.map(t=>{const r=solve(t.state,{maxStates:20000,maxMs:180});return{action:t.action,status:r.status,visited:r.visited};});
 let s=start;const traps=[];
 for(let step=0;step<Math.min(8,l.witness.length);step++){
  const chosen=l.witness[step];for(const t of R.legalTurns(s)){if(JSON.stringify(t.action)===JSON.stringify(chosen))continue;const r=solve(t.state,{maxStates:12000,maxMs:80});if(r.status==='exhausted')traps.push({step,action:t.action,visited:r.visited});}
  s=R.transition(s,chosen).state;
 }
 const report={id:l.id,name:l.name,rows:l.rows,cols:l.cols,penguins:l.penguins.length,directionCounts:dirs,initialDirectExits:turns.filter(t=>t.exit).length,replay:'passed',fullUndo:'passed',witnessLength:l.witness.length,witnessReasons:reasons,multipleUsePenguins:Object.values(uses).filter(n=>n>1).length,minimumPreparation:proof?.minimumPreparation??null,preparationProof:proof?'exact 0-1 shortest path, matching initial-state hash':'missing or stale',withoutFollowing:{status:noFollow.status,visited:noFollow.visited},firstChoices,orderTrapExamples:traps,naturalFollowEventsInWitness:naturalFollowEvents,humanDifficulty:'not-measured'};
 reports.push(report);console.log(l.id,'minimum',report.minimumPreparation,'traps',traps.length,'directions',Object.values(dirs).join('/'),'without follow',noFollow.status);
}
fs.writeFileSync('docs/audit/levels-v5.json',JSON.stringify({notes:['Following is not a level-authoring objective.','minimumPreparation counts changed non-exit actions, not total taps.','Order traps are exhaustive full-state no-solution results for the recorded wrong action.','budget is unknown, not impossible; human difficulty is unmeasured.'],levels:reports},null,2)+'\n');
