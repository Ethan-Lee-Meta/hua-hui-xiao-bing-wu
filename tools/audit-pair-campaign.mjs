import fs from'node:fs';import crypto from'node:crypto';import assert from'node:assert/strict';import{createRequire}from'node:module';import{pairModel,solvePairs,bitCount}from'./pair-solver.mjs';
const require=createRequire(import.meta.url),R=require('../.puzzle-build/PuzzleRules.js'),{PuzzleSession}=require('../.puzzle-build/PuzzleSession.js');
const catalog=R.validateCatalog(JSON.parse(fs.readFileSync('assets/resources/levels/catalog.json'))),proofs=JSON.parse(fs.readFileSync('docs/audit/pair-campaign-v8.json')),report=[];
for(const[index,l]of catalog.levels.entries()){
 assert.equal(l.mode,'pair-rescue');if(index)assert.ok(l.penguins.length>=Math.ceil(l.rows*l.cols*2/3),l.id+' density');
 const session=new PuzzleSession(l),start=R.copyState(session.state),m=pairModel(l),p=proofs.find(p=>p.id===l.id);assert.equal(p.initialHash,crypto.createHash('sha256').update(JSON.stringify(start)).digest('hex'));
 let rem=m.all,q=0;const prefixes=[];
 for(const a of l.witness){prefixes.push({rem,q});const actual=R.legalTurns(session.state).map(t=>t.action.id).sort();const model=m.bits.map((b,i)=>rem&b&&!(m.block[i]&rem)?l.penguins[i].id:null).filter(Boolean).sort();assert.deepEqual(actual,model,l.id+' model drift');
 const i=l.penguins.findIndex(p=>p.id===a.id),t=session.act(a);assert.ok(t.changed);rem^=m.bits[i];q^=m.colors[i];assert.equal(session.state.waiting.length,bitCount(q));assert.ok(!R.queueFull(session.state));}
 assert.ok(R.won(session.state));while(session.undo()){}assert.deepEqual(session.state,start);
 const traps=[];
 for(const c of p.firstChoices.filter(c=>c.status==='exhausted')){const i=l.penguins.findIndex(p=>p.id===c.id),r=solvePairs(m,m.all^m.bits[i],m.colors[i]);assert.equal(r.status,'exhausted');traps.push({step:0,id:c.id,visited:r.visited});}
 for(const c of p.orderTraps){const n=prefixes[c.step],i=l.penguins.findIndex(p=>p.id===c.id),r=solvePairs(m,n.rem^m.bits[i],n.q^m.colors[i]);assert.ok(bitCount(n.q^m.colors[i])<3);assert.equal(r.status,'exhausted');traps.push({step:c.step,id:c.id,visited:r.visited});}
 if(index)assert.ok(traps.length>0,l.id+' no proven order choice');report.push({id:l.id,cells:l.rows*l.cols,penguins:l.penguins.length,density:l.penguins.length/(l.rows*l.cols),replay:'passed',undo:'passed',modelCrossCheck:'passed',provenNonImmediateOrderTraps:traps});console.log(l.id,l.penguins.length+'/'+l.rows*l.cols,'traps',traps.length);
}
fs.writeFileSync('docs/audit/v8-campaign-verification.json',JSON.stringify(report,null,2)+'\n');
