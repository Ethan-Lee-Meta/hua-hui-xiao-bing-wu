/** Offline authored traffic cores with corner entries and pressure interlocks.
 * Quantity is capped; every bird is individually controlled. */
import fs from'node:fs';import{createRequire}from'node:module';
const require=createRequire(import.meta.url),R=require('../.puzzle-build/PuzzleRules.js'),M=require('../.puzzle-build/RoutingRules.js');
let seed=20261112;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32),pick=a=>a[Math.floor(rand()*a.length)];
const names=['交叉守望','借位开门','星光转角','先留一位','绕行冰湾','雪花借路','错峰冰桥','转角留灯','双门互锁','推箱让路','三路错位','守门之后','弯道相遇','薄冰借位','先走哪边','回旋冰场','双环换位','压住星光','最后的让路','归归调度局'];
const candidates=JSON.parse(fs.readFileSync('docs/audit/core-candidates-v12.json'));
const baseIds=['challenge-01','challenge-03','challenge-06','challenge-02','challenge-04','challenge-07','challenge-05','challenge-08','challenge-09','challenge-10','challenge-15','challenge-16','challenge-13','challenge-19','challenge-12','challenge-17','challenge-18','challenge-19','challenge-20','challenge-20'];
const cells=s=>[...s.penguins,...s.obstacles,...s.mechanisms];
const same=(a,b)=>a.row===b.row&&a.col===b.col;
const obsKey=s=>JSON.stringify(s.obstacles.map(o=>[o.id,o.row,o.col,o.kind,o.hp??0]));
function guide(level){let state=R.initialState(level);return level.witness.map(action=>{const t=R.transition(state,action);if(!t.changed)throw Error('Invalid reference');state=t.state;return{action,after:state};});}
function rotated(state,settings){let cursor=state;const actions=[];for(const [id,orientation]of settings){for(let k=0;k<2;k++){const m=cursor.mechanisms.find(m=>m.id===id);if(m.orientation===orientation)break;const a={type:'switch',id};cursor=R.transition(cursor,a).state;actions.push(a);}}return{state:cursor,actions};}
function combinations(state){let out=[[]];for(const j of state.mechanisms.filter(m=>m.kind==='junction'))out=out.flatMap(c=>[0,1,2].map(o=>[...c,[j.id,o]]));return out;}
function repair(level,reference){
 let state=R.initialState(level),actions=[];
 for(const step of reference){const a=step.action;
  if(a.type==='switch'){const target=step.after.mechanisms.find(m=>m.id===a.id);const result=rotated(state,[[a.id,target.orientation]]);state=result.state;actions.push(...result.actions);continue;}
  if(a.type!=='tap')return null;
  const target=step.after.penguins.find(p=>p.id===a.id);if(state.penguins.find(p=>p.id===a.id).home)continue;
  let matched=false;
  for(let extra=0;extra<6&&!matched;extra++){
   const options=[];
   for(const setting of combinations(state)){
    const rotation=rotated(state,setting),t=R.transition(rotation.state,a),p=t.state.penguins.find(p=>p.id===a.id);
    if(!t.changed||['wrong-exit','loop'].includes(t.reason))continue;
    const exact=(target.home?p.home&&p.exit===target.den:!p.home&&same(p,target)&&p.direction===target.direction)&&obsKey(t.state)===obsKey(step.after);
    const intermediate=t.reason==='plate'&&!p.home&&!same(p,state.penguins.find(p=>p.id===a.id));
    if(exact||intermediate)options.push({t,rotation,exact,score:(exact?0:20)+rotation.actions.length});
   }
   options.sort((a,b)=>a.score-b.score);const best=options[0];if(!best)return null;
   actions.push(...best.rotation.actions,a);state=best.t.state;matched=best.exact;
  }
  if(!matched)return null;
 }
 if(!R.won(state))return null;
 return actions;
}
function mirror(level,h,v){
 const l=structuredClone(level),cell=p=>({...p,row:v?l.rows-1-p.row:p.row,col:h?l.cols-1-p.col:p.col});
 const direction=d=>{if(h)d=({east:'west',west:'east'})[d]??d;if(v)d=({north:'south',south:'north'})[d]??d;return d;};
 l.penguins=l.penguins.map(p=>({...cell(p),direction:direction(p.direction),den:direction(p.den)}));l.obstacles=l.obstacles.map(cell);return l;
}
function addCorners(level,index){
 const reference=guide(level),l=structuredClone(level),desired=index===0?1:2,placed=[];
 const crossed=p=>reference.filter(s=>s.action.type==='tap'&&s.action.id!==p.id&&s.after.penguins.some(q=>q.id===s.action.id&&same(q,p))).length;
 const birds=[...l.penguins].sort((a,b)=>crossed(b)-crossed(a)+rand()*.3-.15);
 for(const bird of birds){
  if(placed.length>=desired)break;
  const original={row:bird.row,col:bird.col};
  const headings=R.DIRECTIONS.filter(d=>R.DELTA[d][0]*R.DELTA[bird.direction][0]+R.DELTA[d][1]*R.DELTA[bird.direction][1]===0);
  for(const direction of headings){const [dr,dc]=R.DELTA[direction],start={row:bird.row-dr,col:bird.col-dc};if(!R.inside(l,start)||cells(l).some(p=>same(p,start)))continue;
   const trial=structuredClone(l),p=trial.penguins.find(p=>p.id===bird.id);Object.assign(p,start,{direction});trial.mechanisms.push({id:'J'+(placed.length+1),kind:'junction',...original,orientation:pick([0,1,2].filter(o=>M.routedDirection(direction,o)!==bird.direction))});
   const witness=repair(trial,reference);if(!witness)continue;
   Object.assign(l,trial,{witness});placed.push(bird.id);break;
  }
 }
 return placed.length===desired?l:null;
}
function addInterlocks(level,index){
 let l=structuredClone(level),placed=0;const desired=index<4?1:2;
 for(let pass=0;pass<desired;pass++){
  const steps=guide(l),initial=R.initialState(l),choices=[];
  for(let k=0;k<steps.length;k++){
   const step=steps[k];if(step.action.type!=='tap')continue;const keeper=step.after.penguins.find(p=>p.id===step.action.id);if(keeper.home||cells(initial).some(p=>same(p,keeper)))continue;
   for(let n=k+1;n<steps.length;n++){
    const later=steps[n],held=later.after.penguins.find(p=>p.id===keeper.id);if(held.home||!same(held,keeper))break;
    if(later.action.type!=='tap'||later.action.id===keeper.id)continue;const p=later.after.penguins.find(p=>p.id===later.action.id);if(!p.home)continue;
    const before=n?steps[n-1].after:initial,t=R.transition(before,later.action);
    for(const gate of [...t.path].reverse()){
     if(cells(initial).some(p=>same(p,gate))||same(gate,keeper))continue;
     choices.push({plate:{row:keeper.row,col:keeper.col},gate,span:n-k});
    }
   }
  }
  choices.sort((a,b)=>b.span-a.span+rand()*.3-.15);let next=null;
  for(const choice of choices){const trial=structuredClone(l),id=placed+1;trial.mechanisms.push({id:'T'+id,kind:'plate',...choice.plate},{id:'G'+id,kind:'gate',plates:['T'+id],...choice.gate});const witness=repair(trial,steps);if(witness){trial.witness=witness;next=trial;break;}}
  if(!next)break;l=next;placed++;
 }
 return placed>=1?l:null;
}
function fill(level,count){
 const l=structuredClone(level),extra=[],quota=count/4;
 while(l.penguins.length<count){
  const options=[],state=R.initialState(l);
  for(let row=0;row<l.rows;row++)for(let col=0;col<l.cols;col++){
   if(cells(l).some(p=>p.row===row&&p.col===col))continue;
   for(const direction of R.DIRECTIONS){if(l.penguins.filter(p=>p.den===direction).length>=quota)continue;const p={id:'F'+String(extra.length+1).padStart(2,'0'),row,col,direction,den:direction,home:false};const t=R.transition({...state,penguins:[...state.penguins,p]},{type:'tap',id:p.id});if(t.exit===direction&&t.directions.every(d=>d===direction))options.push(p);}
  }
  if(!options.length)return null;const candidate=pick(options);delete candidate.home;l.penguins.push(candidate);extra.push({type:'tap',id:candidate.id});
 }
 l.witness=[...extra.reverse(),...l.witness];let state=R.initialState(l);for(const a of l.witness){const t=R.transition(state,a);if(!t.changed)return null;state=t.state;}return R.won(state)?l:null;
}
const levels=[],reports=[];
for(let i=0;i<20;i++){
 const candidate=candidates.find(c=>c.base===baseIds[i]);if(!candidate)throw Error('Missing source '+baseIds[i]);let chosen=null;
 for(let attempt=0;attempt<100&&!chosen;attempt++){
  let l=mirror(candidate.level,(i+attempt)%2===1,Math.floor(i/2)%2===1);l.id='route12-'+String(i+1).padStart(2,'0');l.name=names[i];l.chapter=i===0?'交叉挑战':i<9?'普通冰场':i<15?'进阶借位':'机关挑战';l.hints=['先看发光踏板与虚线冰门，留住开门的伙伴。','先借位让开交叉点，再按回家方向切换路口。'];l.structure=['逐只调度','交错借位','转角路口','压力冰门'];
  l=addCorners(l,i);if(!l)continue;l=addInterlocks(l,i);if(!l)continue;const coreCount=l.penguins.length;l.core={penguins:l.penguins.map(p=>p.id),obstacles:l.obstacles.map(o=>o.id)};l=fill(l,coreCount+8);if(!l)continue;
  const issues=R.validateLevel(l);if(issues.length)throw Error(l.id+issues.join(';'));
  let state=R.initialState(l),prep=0,switches=0,plates=0,parking=0,pushes=0;const repeated=new Map();
  for(const a of l.witness){const t=R.transition(state,a);state=t.state;if(t.convoy)throw Error('Batch departure in V12');if(!t.exit)prep++;if(t.reason==='switch')switches++;if(t.reason==='plate')plates++;if(t.reason==='stop')parking++;if(t.reason==='push')pushes++;if(a.type==='tap')repeated.set(a.id,(repeated.get(a.id)??0)+1);}
  if(prep<10||switches<2||!plates)continue;
  chosen=l;reports.push({id:l.id,source:candidate.base,penguins:l.penguins.length,corePenguins:coreCount,moves:l.witness.length,preparationTurns:prep,switches,plateStops:plates,parking,pushes,repeatedPenguins:[...repeated.values()].filter(n=>n>1).length,automaticDepartures:0,attempt});
 }
 if(!chosen)throw Error('No instrumented candidate for level '+(i+1));levels.push(chosen);console.log(chosen.id,chosen.penguins.length,'birds',chosen.witness.length,'moves',reports.at(-1).preparationTurns,'preparation',reports.at(-1).switches,'switches');
}
fs.writeFileSync('assets/resources/levels/catalog.json',JSON.stringify({version:1,levels},null,2)+'\n');fs.writeFileSync('docs/audit/routing-campaign-v12.json',JSON.stringify(reports,null,2)+'\n');
