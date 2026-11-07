/** Dense traffic layouts. No independent homes, filler departures, boxes or chipping. */
import fs from 'node:fs';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),R=require('../.puzzle-build/PuzzleRules.js'),M=require('../.puzzle-build/RoutingRules.js'),{RoutingHintSearch}=require('../.puzzle-build/RoutingHintSolver.js');
let seed=2026111301;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32),pick=a=>a[Math.floor(random()*a.length)];
const counts=[24,28,28,30,30,32,30,32,32,32,34,34,36,36,36,38,38,40,40,40];
const kinds=['junction','gate','junction','gate','plain','junction','gate','junction','plain','gate','junction','gate','mixed','gate','mixed','plain','mixed','mixed','mixed','mixed'];
const names=['交叉让行','留一位开门','纵横之间','伙伴先过','四面来风','换个先后','先留后走','交错冰路','回家有序','守住星光','冰上借位','留灯等你','错峰通行','彼此让一让','同一个路口','四向相逢','门前调度','冰场接力','最后的让行','归归大合奏'];
const tap=id=>({type:'tap',id}),same=R.sameCell;
function rayContains(p,cell){const[dr,dc]=R.DELTA[p.direction];return dr?p.col===cell.col&&(cell.row-p.row)*dr>0:p.row===cell.row&&(cell.col-p.col)*dc>0;}
function fits(l,p){
 if(!R.inside(l,p)||[...l.penguins,...l.mechanisms].some(q=>same(p,q)))return false;
 if(p.id!=='P01'&&l.mechanisms.some(m=>m.kind==='plate'&&rayContains(p,m)))return false;
 return!l.penguins.some(q=>M.directionAxis(q.direction)===M.directionAxis(p.direction)&&q.direction!==p.direction&&rayContains(p,q));
}
function candidate(index){
 const rows=index<12?10:11,cols=index<12?7:8,l={mode:'ice-routing',id:'route13-'+String(index+1).padStart(2,'0'),name:names[index],chapter:index===0?'交叉挑战':index<10?'普通冰场':index<16?'进阶让行':'交错挑战',rows,cols,reversals:0,penguins:[],obstacles:[],mechanisms:[],hints:['看企鹅朝向，安排互相让路的先后。','路口只切换横纵通行；站住踏板的伙伴最后再走。'],structure:['朝向归家','逐只滑行','伙伴让行'],witness:[]};
 const kind=kinds[index],gate=kind==='gate'||kind==='mixed';
 if(gate){
  const vertical=index%4>=2,plate=vertical?{row:rows-2,col:3}:{row:4,col:1};
  const keeper=vertical?{row:rows-1,col:3,direction:'north'}:{row:4,col:0,direction:'east'};
  const door=vertical?{row:3,col:1}:{row:1,col:4},passenger=vertical?{row:3,col:cols-2,direction:'west'}:{row:rows-3,col:4,direction:'north'};
  l.mechanisms.push({id:'T1',kind:'plate',...plate},{id:'G1',kind:'gate',plates:['T1'],...door});
  l.penguins.push({id:'P01',...keeper},{id:'P02',...passenger});l.structure.push('一组踏板冰门');
 }
 // A directed rectangle needs an actual forward parking move to open a crossing.
 let placed=false;
 for(let attempt=0;attempt<160&&!placed;attempt++){
  const top=1+Math.floor(random()*(rows-5)),bottom=top+2+Math.floor(random()*(rows-top-3)),left=1+Math.floor(random()*(cols-4)),right=left+2+Math.floor(random()*(cols-left-3));
  const clockwise=random()<.5,core=[{row:top,col:left,direction:clockwise?'east':'south'},{row:top,col:right,direction:clockwise?'south':'west'},{row:bottom,col:right,direction:clockwise?'west':'north'},{row:bottom,col:left,direction:clockwise?'north':'east'}];
  const trial=structuredClone(l);let valid=true;for(const p of core){p.id='P'+String(trial.penguins.length+1).padStart(2,'0');if(!fits(trial,p)){valid=false;break;}trial.penguins.push(p);}if(valid){l.penguins=trial.penguins;placed=true;}
 }
 if(!placed)return null;
 if(kind==='junction'||kind==='mixed'){
  const free=[];for(let row=2;row<rows-2;row++)for(let col=1;col<cols-1;col++)if(![...l.penguins,...l.mechanisms].some(p=>same(p,{row,col})))free.push({row,col});
  l.mechanisms.push({id:'J1',kind:'junction',...pick(free),orientation:random()<.5?0:1});l.structure.push('横纵路口');
 }
 for(let tries=0;l.penguins.length<counts[index]&&tries<12000;tries++){
  const p={id:'P'+String(l.penguins.length+1).padStart(2,'0'),row:Math.floor(random()*rows),col:Math.floor(random()*cols),direction:pick(R.DIRECTIONS)};
  const count=l.penguins.filter(q=>q.direction===p.direction).length;if(count>=Math.ceil(counts[index]/4)+1||!fits(l,p))continue;l.penguins.push(p);
 }
 if(l.penguins.length!==counts[index])return null;
 // Reflection varies which side keeps the door open without changing board projection.
 const horizontal=random()<.5,vertical=random()<.5,reflect=p=>({...p,row:vertical?rows-1-p.row:p.row,col:horizontal?cols-1-p.col:p.col});
 l.penguins=l.penguins.map(p=>{let direction=p.direction;if(horizontal)direction=({east:'west',west:'east'})[direction]??direction;if(vertical)direction=({north:'south',south:'north'})[direction]??direction;return{...reflect(p),direction};});l.mechanisms=l.mechanisms.map(reflect);
 return l;
}
function audit(l,actions){
 let state=R.initialState(l),parking=0,plates=0,switches=0,gateCrossings=0;const axes=new Set(),participating=new Set(),blocked=new Set();
 for(const p of state.penguins){const other=state.penguins.filter(q=>q.id!==p.id&&rayContains(p,q)).sort((a,b)=>Math.abs(a.row-p.row)+Math.abs(a.col-p.col)-Math.abs(b.row-p.row)-Math.abs(b.col-p.col))[0];if(other){participating.add(p.id);participating.add(other.id);blocked.add(p.id);}}
 const initialExits=state.penguins.filter(p=>R.transition(state,tap(p.id)).exit).length;
 for(const a of actions){const before=state,t=R.transition(state,a);if(!t.changed)return null;state=t.state;if(a.type==='switch')switches++;if(a.type==='tap'&&!t.exit&&t.reason!=='plate')parking++;if(t.reason==='plate')plates++;
  for(const m of before.mechanisms){if(t.path.some(c=>same(c,m))){if(m.kind==='gate')gateCrossings++;if(m.kind==='junction')axes.add(M.directionAxis(before.penguins.find(p=>p.id===a.id).direction));}}
 }
 if(!R.won(state))return null;
 return{id:l.id,penguins:l.penguins.length,mechanisms:l.mechanisms.length,obstacles:0,participating:participating.size,initiallyBlockedByPenguins:blocked.size,initialExits,moves:actions.length,parking,plateStops:plates,switches,gateCrossings,junctionAxes:axes.size,automaticDepartures:0};
}
const resume=process.argv.includes('--resume'),levels=resume?JSON.parse(fs.readFileSync('assets/resources/levels/catalog.json')).levels:[],report=resume?JSON.parse(fs.readFileSync('docs/audit/routing-campaign-v13.json')):[];
if(resume)seed=(seed+levels.length*21391)>>>0;
for(let i=levels.length;i<20;i++){
 let best=null,bestAudit=null,bestScore=-Infinity,solved=0;const rejected={generation:0,search:0,parking:0,gate:0,junction:0,exits:0,participation:0,blocking:0};
 for(let attempt=0;attempt<6000;attempt++){
  const l=candidate(i);if(!l){rejected.generation++;continue;}
  const search=new RoutingHintSearch(R.initialState(l),2500),result=search.advance(70);if(result.status!=='solved'){rejected.search++;continue;}solved++;
  const a=audit(l,result.actions),hasGate=kinds[i]==='gate'||kinds[i]==='mixed',hasJunction=kinds[i]==='junction'||kinds[i]==='mixed';
  if(!a||a.parking<2){rejected.parking++;continue;}if(hasGate&&(!a.plateStops||!a.gateCrossings)){rejected.gate++;continue;}if(hasJunction&&(a.junctionAxes<2||a.switches<1)){rejected.junction++;continue;}
  if(a.initialExits>(i<12?5:6)){rejected.exits++;continue;}if(a.participating<a.penguins-1){rejected.participation++;continue;}if(a.initiallyBlockedByPenguins<a.penguins*.65){rejected.blocking++;continue;}
  const score=a.participating*4-a.initialExits*4+Math.min(a.parking,6)*2+a.initiallyBlockedByPenguins;
  if(score>bestScore){l.witness=result.actions;best=l;bestAudit={...a,attempt,solvedCandidates:solved};bestScore=score;}
  if(best&&attempt>=180&&bestAudit.participating>=counts[i]-1)break;
 }
 if(!best)throw Error('No verified layout for level '+(i+1)+' '+JSON.stringify(rejected));
 const errors=R.validateLevel(best);if(errors.length)throw Error(errors.join('; '));levels.push(best);report.push(bestAudit);console.log(JSON.stringify(bestAudit));
 fs.writeFileSync('assets/resources/levels/catalog.json',JSON.stringify({version:1,levels},null,2)+'\n');fs.writeFileSync('docs/audit/routing-campaign-v13.json',JSON.stringify(report,null,2)+'\n');
}
