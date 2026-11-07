/** Deterministic offline authoring. Every candidate must have a real-rule witness. */
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),R=require('../.puzzle-build/PuzzleRules.js'),{solve}=require('../.puzzle-build/PuzzleSolver.js');
let seed=20261103;
const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;};
const pick=a=>a[Math.floor(rand()*a.length)],int=(a,b)=>a+Math.floor(rand()*(b-a+1));
const names=['交叉守望','双门借路','向风而归','错峰冰湾','踏雪连桥','守住路口','交错冰脊','回旋冰港','双线穿行','换道时刻','三湾联动','留一盏灯','借位过桥','四向回响','轮流通行','极光交汇','环岛调度','雪原织路','最后的守门员','归归大巡游'];
const configs=names.map((_,i)=>i===0?[9,6,36,1]:i<4?[10,7,48,2]:i<7?[11,7,56,2]:i<10?[11,8,60,2]:i<13?[12,8,68,3]:i<16?[13,8,76,3]:[14,8,84,i===19?4:3]);
const levels=[],reports=[];
function core(index,attempt){
 const[rows,cols,count,modules]=configs[index],l={mode:'ice-routing',id:`routing-${String(index+1).padStart(2,'0')}`,name:names[index],chapter:index===0?'交叉挑战':index<7?'普通冰场':index<14?'进阶调度':'环岛挑战',rows,cols,reversals:0,penguins:[],obstacles:[],mechanisms:[],hints:['先观察踏板对应的冰门，留住开门的伙伴。','路口可以在直行和两种转弯之间切换；先预览路线再放行。'],structure:['四向直接归家','停靠借位','路口编排','踏板联动'],witness:[]};
 const templates=modules===1?[[4,3,'north','east']]:[[4,2,'north','east'],[rows-5,cols-3,'south','west'],[rows-3,3,'east','north'],[2,4,'west','south']].slice(0,modules);
 const mirrorH=(index+attempt)%2===1,mirrorV=Math.floor(index/2)%2===1;
 const cell=p=>({...p,row:mirrorV?rows-1-p.row:p.row,col:mirrorH?cols-1-p.col:p.col});
 const dir=d=>{if(mirrorH)d=({east:'west',west:'east'})[d]??d;if(mirrorV)d=({north:'south',south:'north'})[d]??d;return d;};
 for(const[m,[row,col,direction,helperDirection]]of templates.entries()){
  const[dr,dc]=R.DELTA[direction],[hr,hc]=R.DELTA[helperDirection],targetCount=index===0?2:3;
  const junction=cell({id:`J${m+1}`,kind:'junction',row,col,orientation:pick([1,2])});
  const plate=cell({id:`T${m+1}`,kind:'plate',row:row-hr,col:col-hc});
  const gate=cell({id:`G${m+1}`,kind:'gate',row:dr===-1?0:dr===1?rows-1:row,col:dc===-1?0:dc===1?cols-1:col,plates:[plate.id]});
  const penguins=[{id:`H${m+1}`,row:row-2*hr,col:col-2*hc,direction:helperDirection,den:helperDirection},...Array.from({length:targetCount},(_,i)=>({id:`C${m+1}_${i+1}`,row:row-dr*(i+1),col:col-dc*(i+1),direction,den:direction}))].map(p=>({...cell(p),direction:dir(p.direction),den:dir(p.den)}));
  l.mechanisms.push(junction,plate,gate);l.penguins.push(...penguins);
 }
 if(index>=4&&index%3!==1){const j=l.mechanisms[0],d=l.penguins.find(p=>p.id==='C1_1').direction,[dr,dc]=R.DELTA[d];l.obstacles.push({id:'I1',kind:'ice',hp:index>=10?2:1,row:j.row+dr,col:j.col+dc});}
 l.core={penguins:l.penguins.map(p=>p.id),obstacles:l.obstacles.map(o=>o.id)};
 let state=R.initialState(l);
 const act=a=>{const t=R.transition(state,a,{follow:false});if(!t.changed)return false;state=t.state;l.witness.push(a);return true;};
 for(let m=0;m<modules;m++)if(!act({type:'tap',id:`H${m+1}`}))return null;
 for(const j of state.mechanisms.filter(m=>m.kind==='junction'))while(state.mechanisms.find(m=>m.id===j.id).orientation!==0)if(!act({type:'switch',id:j.id}))return null;
 for(const p of l.penguins.filter(p=>p.id.startsWith('C'))){let retries=0;while(!state.penguins.find(q=>q.id===p.id).home){if(retries++>4||!act({type:'tap',id:p.id}))return null;}}
 for(let m=0;m<modules;m++)if(!act({type:'tap',id:`H${m+1}`}))return null;
 if(!R.won(state))return null;
 return l;
}
function fill(l,count){
 const added=[],target=count/4;
 while(l.penguins.length<count){
  const state=R.initialState(l),candidates=[];
  const directions=R.DIRECTIONS.filter(d=>l.penguins.filter(p=>p.den===d).length<target);
  for(let row=0;row<l.rows;row++)for(let col=0;col<l.cols;col++){
   if([...l.penguins,...l.obstacles,...l.mechanisms].some(p=>p.row===row&&p.col===col))continue;
   for(const direction of directions){
    const p={id:`P${String(added.length+1).padStart(2,'0')}`,row,col,direction,den:direction,home:false};
    const t=R.transition({...state,penguins:[...state.penguins,p]},{type:'tap',id:p.id},{follow:false});
    if(t.exit===direction&&t.directions.every(d=>d===direction))candidates.push(p);
   }
  }
  if(!candidates.length)return false;
  const supply=directions.map(d=>({d,remaining:target-l.penguins.filter(p=>p.den===d).length,available:candidates.filter(p=>p.direction===d).length}));
  if(supply.some(s=>!s.available))return false;
  supply.sort((a,b)=>b.remaining/b.available-a.remaining/a.available);
  const chosenDirection=supply[0].d;
  // Favor deeper interior routes while retaining seeded variety.
  const scored=candidates.filter(p=>p.direction===chosenDirection).map(p=>({p,score:Math.min(p.row,l.rows-1-p.row,p.col,l.cols-1-p.col)*4+rand()*2})).sort((a,b)=>b.score-a.score);const candidate=scored[0].p;delete candidate.home;l.penguins.push(candidate);added.push(candidate.id);
 }
 const intended=[...added.reverse().map(id=>({type:'tap',id})),...l.witness],witness=[];let state=R.initialState(l);
 for(const action of intended){
  if(action.type==='tap'&&state.penguins.find(p=>p.id===action.id).home)continue;
  const t=R.transition(state,action);if(!t.changed)return false;state=t.state;witness.push(action);
 }
 if(!R.won(state))return false;l.witness=witness;return true;
}
for(let i=0;i<configs.length;i++){
 let chosen=null;
 for(let attempt=0;attempt<600&&!chosen;attempt++){
  const l=core(i,attempt);if(!l||!fill(l,configs[i][2]))continue;
  const issues=R.validateLevel(l);if(issues.length)throw Error(issues.join(';'));
  let state=R.initialState(l),reasons={},switches=0,nonExit=0,batches=0,maxBatch=1;
  for(const a of l.witness){const t=R.transition(state,a);state=t.state;reasons[t.reason]=(reasons[t.reason]??0)+1;if(a.type==='switch')switches++;if(!t.exit)nonExit++;if(t.convoy){batches++;maxBatch=Math.max(maxBatch,t.convoy.length);}}
  if(switches<configs[i][3]||!reasons.plate)continue;
  chosen=l;reports.push({id:l.id,name:l.name,rows:l.rows,cols:l.cols,penguins:l.penguins.length,mechanisms:l.mechanisms.length,moves:l.witness.length,nonExit,switches,batches,maxBatch,reasons,attempt});
 }
 if(!chosen)throw Error('No candidate for '+i);
 levels.push(chosen);console.log(chosen.id,chosen.name,chosen.penguins.length,'penguins',chosen.witness.length,'moves',reports.at(-1).switches,'switches');
 fs.writeFileSync('assets/resources/levels/catalog.json',JSON.stringify({version:1,levels},null,2)+'\n');
 fs.writeFileSync('docs/audit/routing-campaign-v11.json',JSON.stringify(reports,null,2)+'\n');
}
