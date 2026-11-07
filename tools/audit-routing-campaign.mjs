import fs from'node:fs';import assert from'node:assert/strict';import crypto from'node:crypto';import{createRequire}from'node:module';
const require=createRequire(import.meta.url),R=require('../.puzzle-build/PuzzleRules.js'),{PuzzleSession}=require('../.puzzle-build/PuzzleSession.js');
const catalog=R.validateCatalog(JSON.parse(fs.readFileSync('assets/resources/levels/catalog.json'))),report=[];
assert.equal(catalog.levels.length,20);
for(const[i,l]of catalog.levels.entries()){
 assert.equal(l.mode,'ice-routing');assert.ok(l.penguins.length>=Math.ceil(l.rows*l.cols*2/3));if(i)assert.ok(l.penguins.length>=48);
 const s=new PuzzleSession(l),start=R.copyState(s.state);let switches=0,plates=0,batches=0,ice=0;const usedPlates=new Set(),usedJunctions=new Set();
 for(const action of l.witness){
  const t=s.act(action);assert.ok(t.changed,l.id+': illegal witness '+JSON.stringify(action));
  if(t.reason==='switch'){switches++;usedJunctions.add(action.id);}if(t.reason==='plate'){plates++;const p=s.state.penguins.find(p=>p.id===action.id);const tile=s.state.mechanisms.find(m=>m.kind==='plate'&&R.sameCell(m,p));usedPlates.add(tile.id);}
  if(t.convoy)batches++;if(t.reason==='chip'||t.reason==='break')ice++;
  const occupied=new Set();for(const p of [...s.state.penguins.filter(p=>!p.home),...s.state.obstacles]){assert.ok(R.inside(s.state,p));const key=p.row+','+p.col;assert.ok(!occupied.has(key));occupied.add(key);}
  for(const p of s.state.penguins.filter(p=>p.home))assert.equal(p.exit,p.den,l.id+' wrong home');assert.equal(s.state.waiting,undefined);
 }
 assert.ok(R.won(s.state));assert.equal(usedPlates.size,l.mechanisms.filter(m=>m.kind==='plate').length);assert.equal(usedJunctions.size,l.mechanisms.filter(m=>m.kind==='junction').length);
 while(s.undo()){}assert.deepEqual(s.state,start);const hint=s.nextHint();assert.equal(hint.status,'solved');assert.ok(R.transition(s.state,hint.actions[0]).changed);
 report.push({id:l.id,name:l.name,chapter:l.chapter,rows:l.rows,cols:l.cols,penguins:l.penguins.length,homeCounts:R.DIRECTIONS.map(d=>({direction:d,count:l.penguins.filter(p=>p.den===d).length})),solutionMoves:l.witness.length,switches,plates,batches,ice,allMechanismsUsed:true,directHomes:true,replay:'passed',undo:'passed',initialHint:'passed',initialHash:crypto.createHash('sha256').update(JSON.stringify(start)).digest('hex')});
 console.log(l.id,l.penguins.length+' penguins',l.witness.length+' moves',switches+' switches',plates+' plates','OK');
}
fs.writeFileSync('docs/audit/routing-verification-v11.json',JSON.stringify(report,null,2)+'\n');
