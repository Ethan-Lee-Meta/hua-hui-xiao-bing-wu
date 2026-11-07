/** Offline candidate search, independent from art and convoy frequency. */
import fs from 'node:fs';import {createRequire} from 'node:module';const require=createRequire(import.meta.url);
const R=require('../.puzzle-build/PuzzleRules.js'),{solve}=require('../.puzzle-build/PuzzleSolver.js');
let seed=17021026;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;};
const pick=a=>a[Math.floor(rand()*a.length)],int=(a,b)=>a+Math.floor(rand()*(b-a+1));
const found=[];const fingerprints=new Set();
for(let attempt=0;attempt<15000&&found.length<55;attempt++){
 const group=attempt%2===0?1:3,cols=group>=2?8:7,rows=group===3?11:10;
 const l={id:'candidate-'+attempt,name:'candidate',chapter:'challenge',cols,rows,reversals:group===1||group===3?1:0,penguins:[],obstacles:[],hints:['观察交叉通道。','先留出停靠空间。'],structure:[],witness:[]};
 const occupied=(row,col)=>[...l.penguins,...l.obstacles].some(p=>p.row===row&&p.col===col);
 let invalid=false;
 for(let ring=0;ring<(group>=2?3:2);ring++){
  let placed=false;
  for(let tries=0;tries<35;tries++){
   const left=int(1,cols-4),right=int(left+2,cols-2),top=int(1,rows-5),bottom=int(top+2,rows-2);
   const clockwise=rand()<.5;
   const pts=[[top,left,clockwise?'east':'south'],[top,right,clockwise?'south':'west'],[bottom,right,clockwise?'west':'north'],[bottom,left,clockwise?'north':'east']];
   if(pts.some(([r,c])=>occupied(r,c)))continue;
   for(const [row,col,direction]of pts)l.penguins.push({id:String.fromCharCode(65+l.penguins.length),row,col,direction});placed=true;break;
  }if(!placed){invalid=true;break;}
 }if(invalid)continue;
 // Add route obstacles; no peripheral fillers and no convoy placement.
 const chosen=[...l.penguins].sort(()=>rand()-.5).slice(0,4);
 for(const [i,p]of chosen.entries()){
  const [dr,dc]=R.DELTA[p.direction],sign=i<2?-1:1;
  let row=p.row,col=p.col;
  while(R.inside(l,{row:row+dr*sign,col:col+dc*sign})){row+=dr*sign;col+=dc*sign;}
  if(!occupied(row,col))l.obstacles.push({id:'W'+i,row,col,kind:'rock'});
 }
 const kinds=['crate','ice','ice'];
 for(const kind of kinds){for(let tries=0;tries<40;tries++){
  const p=pick(l.penguins),[dr,dc]=R.DELTA[p.direction],distance=int(1,3),row=p.row+dr*distance,col=p.col+dc*distance;
  if(!R.inside(l,{row,col})||occupied(row,col))continue;
  l.obstacles.push({id:'O'+l.obstacles.length,row,col,kind,...(kind==='ice'?{hp:1}:{})});break;
 }}
 const start=R.initialState(l),turns=R.legalTurns(start,{follow:false});
 if(turns.filter(t=>t.exit).length>1||turns.length<3)continue;
 const baseline=solve(start,{maxStates:5000,maxMs:80,rules:{follow:false}});if(baseline.status!=='solved')continue;
 const live=solve(start,{maxStates:8000,maxMs:120});if(live.status!=='solved')continue;
 let s=start,nonexit=0,parking=0,pushes=0;const uses={};
 for(const a of live.actions){const t=R.transition(s,a);s=t.state;if(t.reason!=='exit')nonexit++;if(t.reason==='stop')parking++;if(t.reason==='push')pushes++;if(a.type==='tap')uses[a.id]=(uses[a.id]||0)+1;}
 if(nonexit<7||parking<3||pushes>6||Object.values(uses).filter(n=>n>1).length<3)continue;
 // Check first choices on the full shipping puzzle; budget remains unknown.
 const choices=R.legalTurns(start).map(t=>{const a=solve(t.state,{maxStates:10000,maxMs:120});return{action:t.action,status:a.status,visited:a.visited};});
 const dead=choices.filter(c=>c.status==='exhausted').length,good=choices.filter(c=>c.status==='solved').length;
 if(l.reversals&&dead===0)continue;if(!good)continue;
 const key=JSON.stringify([l.penguins.map(p=>[p.row,p.col,p.direction]),l.obstacles]);if(fingerprints.has(key))continue;fingerprints.add(key);
 l.witness=live.actions;l.core={penguins:l.penguins.map(p=>p.id),obstacles:l.obstacles.map(o=>o.id)};
 found.push({level:l,metrics:{attempt,nonexit,parking,pushes,repeat:Object.values(uses).filter(n=>n>1).length,dead,good,choices,baselineMoves:baseline.actions.length,score:dead*7+nonexit+parking*2+Object.values(uses).filter(n=>n>1).length*2}});
 console.log('found',found.length,'group',group,'attempt',attempt,'moves',live.actions.length,'nonexit',nonexit,'dead',dead,flush());
 fs.writeFileSync('docs/audit/candidates-strategy-v5.json',JSON.stringify(found,null,2));
}
function flush(){return '';}
console.log('Candidates',found.length);
