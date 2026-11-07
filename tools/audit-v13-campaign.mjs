import fs from 'node:fs';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),R=require('../.puzzle-build/PuzzleRules.js'),M=require('../.puzzle-build/RoutingRules.js'),{PuzzleSession}=require('../.puzzle-build/PuzzleSession.js');
const levels=R.validateCatalog(JSON.parse(fs.readFileSync('assets/resources/levels/catalog.json'))).levels,report=[],recovery=[];
const ray=(p,c)=>{const[dr,dc]=R.DELTA[p.direction];return dr?p.col===c.col&&(c.row-p.row)*dr>0:p.row===c.row&&(c.col-p.col)*dc>0;};
for(const level of levels){
 const session=new PuzzleSession(level),initial=R.copyState(session.state),plateCrossings=new Set(),junctionAxes=new Set();let parking=0,stops=0,switches=0;
 for(const[index,action]of level.witness.entries()){
  const before=session.state,homes=before.penguins.filter(p=>p.home).length,turn=session.act(action);assert.ok(turn.changed,level.id);assert.equal(turn.convoy,undefined);assert.ok(session.state.penguins.filter(p=>p.home).length-homes<=1);
  for(const p of session.state.penguins){assert.equal(p.direction,initial.penguins.find(q=>q.id===p.id).direction);assert.equal(p.den,undefined);if(p.home)assert.equal(p.exit,p.direction);}
  if(action.type==='switch')switches++;else if(!turn.exit){if(turn.reason==='plate')stops++;else parking++;}
  for(const tile of before.mechanisms)if(turn.path.some(c=>R.sameCell(c,tile))){if(tile.kind==='gate'){assert.ok(M.gateOpen(before,tile));plateCrossings.add(tile.id);}if(tile.kind==='junction')junctionAxes.add(M.directionAxis(before.penguins.find(p=>p.id===action.id).direction));}
  if(recovery.length<2&&stops&&level.mechanisms.some(m=>m.kind==='gate')){
   const gate=session.state.mechanisms.find(m=>m.kind==='gate'),plate=session.state.mechanisms.find(m=>m.id===gate.plates[0]),keeper=session.state.penguins.find(p=>!p.home&&R.sameCell(p,plate));
   if(keeper&&session.state.penguins.some(p=>!p.home&&p.id!==keeper.id&&ray(p,gate))){
    const bad=R.transition(session.state,{type:'tap',id:keeper.id}),moved=bad.state.penguins.find(p=>p.id===keeper.id);
    if(bad.changed&&!R.sameCell(moved,plate)&&!bad.state.penguins.some(p=>!p.home&&ray(p,plate))){
     const probe=new PuzzleSession(level);for(const a of level.witness.slice(0,index+1))probe.act(a);probe.act({type:'tap',id:keeper.id});let hint=probe.nextHint(),slices=0;while(hint.status==='budget'&&probe.hintSearchPending&&slices++<500)hint=probe.continueHint(5);
     assert.equal(hint.status,'exhausted');assert.ok(hint.recovery?.steps);const expected=probe.history[probe.history.length-hint.recovery.steps];assert.equal(probe.recoverHint(),hint.recovery.steps);assert.deepEqual(probe.state,expected);assert.equal(probe.nextHint().status,'solved');
     if(!recovery.some(r=>r.level===level.id))recovery.push({level:level.id,witnessPrefix:index+1,action:{type:'tap',id:keeper.id},status:hint.status,recoverySteps:hint.recovery.steps,restoredHint:'solved'});
    }
   }
  }
 }
 assert.ok(R.won(session.state));assert.equal(plateCrossings.size,level.mechanisms.filter(m=>m.kind==='gate').length);if(level.mechanisms.some(m=>m.kind==='junction'))assert.equal(junctionAxes.size,2);while(session.undo()){}assert.deepEqual(session.state,initial);assert.equal(session.nextHint().status,'solved');
 report.push({id:level.id,penguins:level.penguins.length,obstacles:level.obstacles.length,mechanisms:level.mechanisms.length,moves:level.witness.length,parking,plateStops:stops,switches,gateCrossings:[...plateCrossings],replay:'passed',fixedFacings:'passed',undo:'passed',initialHint:'passed'});
}
assert.equal(levels.length,20);assert.ok(recovery.length>=1);
fs.writeFileSync('docs/audit/routing-verification-v13.json',JSON.stringify(report,null,2)+'\n');fs.writeFileSync('docs/audit/v13-recovery-scenarios.json',JSON.stringify(recovery,null,2)+'\n');console.log(JSON.stringify({levels:levels.length,penguins:[levels[0].penguins.length,levels.at(-1).penguins.length],verifiedRecoveries:recovery}));
