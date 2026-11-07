import fs from 'node:fs';import {createRequire} from 'node:module';const require=createRequire(import.meta.url),R=require('../.puzzle-build/PuzzleRules.js');
let seed=Number(process.argv[2]??81102026);const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32},pick=a=>a[Math.floor(rand()*a.length)],shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const groups=[{rows:8,cols:6,n:12},{rows:8,cols:6,n:32},{rows:9,cols:6,n:36},{rows:10,cols:6,n:40},{rows:10,cols:7,n:48},{rows:11,cols:7,n:52},{rows:11,cols:8,n:60}];
const g=Number(process.argv[3]??1),spec=groups[g],found=[];
const ahead=(p,q,d)=>{const [dr,dc]=R.DELTA[d];return dr?p.col===q.col&&(q.row-p.row)*dr>0:p.row===q.row&&(q.col-p.col)*dc>0;};
function model(l){const bits=l.penguins.map((_,i)=>1n<<BigInt(i));return{bits,all:(1n<<BigInt(bits.length))-1n,block:l.penguins.map(p=>l.penguins.reduce((m,q,i)=>ahead(p,q,p.direction)?m|bits[i]:m,0n)),colors:l.penguins.map(p=>1<<R.DIRECTIONS.indexOf(p.den))};}
const pop=m=>{let n=0;while(m){m&=m-1;n++;}return n;};
function search(m,rem=m.all,queue=0,budget=30000){const seen=new Set();let limited=false;
 function dfs(r,q,path){if(!r)return q===0?path:null;if(pop(q)>=3)return null;const key=r.toString(36)+'.'+q;if(seen.has(key))return null;if(seen.size>=budget){limited=true;return null;}seen.add(key);
  const free=m.bits.map((b,i)=>r&b&&!(m.block[i]&r)?i:-1).filter(i=>i>=0).sort((a,b)=>Number(!!(q&m.colors[b]))-Number(!!(q&m.colors[a])));
  for(const i of free){const answer=dfs(r^m.bits[i],q^m.colors[i],[...path,i]);if(answer)return answer;if(limited)return null;}return null;
 }
 const path=dfs(rem,queue,[]);return{status:path?'solved':limited?'budget':'exhausted',path,visited:seen.size};}
for(let attempt=0;attempt<3500&&found.length<45;attempt++){
 const cells=shuffle(Array.from({length:spec.rows*spec.cols},(_,i)=>({row:Math.floor(i/spec.cols),col:i%spec.cols}))).slice(0,spec.n);
 const pending=new Set(cells.map((_,i)=>i)),directions=Array(spec.n),peel=[],counts=[0,0,0,0],depths=[];
 while(pending.size){const options=[];
  for(const i of pending)for(let d=0;d<4;d++)if(counts[d]<spec.n/4&&![...pending].some(j=>j!==i&&ahead(cells[i],cells[j],R.DIRECTIONS[d]))){
   const blockers=peel.filter(j=>ahead(cells[i],cells[j],R.DIRECTIONS[d]));const depth=1+Math.max(0,...blockers.map(j=>depths[j]));
   options.push({i,d,depth,score:(blockers.length?2.3:0)+rand()*3-counts[d]*.04});
  }
  if(!options.length)throw Error('No exposed cell');options.sort((a,b)=>b.score-a.score);const chosen=options[0];directions[chosen.i]=R.DIRECTIONS[chosen.d];depths[chosen.i]=chosen.depth;counts[chosen.d]++;peel.push(chosen.i);pending.delete(chosen.i);
 }
 // Make the authored removal order obey the three-seat pair rule, with balanced home counts.
 const quotas=[spec.n/8,spec.n/8,spec.n/8,spec.n/8].map(Math.floor);for(let k=0;quotas.reduce((a,b)=>a+b,0)<spec.n/2;k++)quotas[k%4]++;
 const colors=Array(spec.n),open=[];
 for(const i of peel){const canOpen=quotas.map((q,c)=>q>0&&!open.includes(c)?c:-1).filter(c=>c>=0);let c;
  if(open.length>=2||!canOpen.length||(open.length&&rand()<.33)){c=pick(open);open.splice(open.indexOf(c),1);}
  else{c=pick(canOpen);quotas[c]--;open.push(c);}colors[i]=R.DIRECTIONS[c];
 }
 if(open.length)continue;
 const l={mode:'pair-rescue',id:`pair-candidate-${g}-${attempt}`,name:'candidate',chapter:'接应调度',rows:spec.rows,cols:spec.cols,reversals:0,penguins:cells.map((c,i)=>({...c,id:'P'+String(i+1).padStart(2,'0'),direction:directions[i],den:colors[i]})),obstacles:[],hints:['先看箭头能否离场，再看接应区缺哪位伙伴。','接应区已有两种徽记时，优先寻找其中一种的同伴。'],structure:['单向解锁','三席接应','同徽记配对'],witness:peel.map(i=>({type:'tap',id:'P'+String(i+1).padStart(2,'0')}))};
 const m=model(l),free=m.bits.map((b,i)=>!(m.block[i]&m.all)?i:-1).filter(i=>i>=0),depth=Math.max(...depths);
 if(g>0&&(free.length<3||free.length>6||depth<6))continue;
 let wins=0,matchWins=0;const trials=120;
 for(let trial=0;trial<trials;trial++){let rem=m.all,q=0;for(let step=0;step<spec.n&&pop(q)<3;step++){let options=m.bits.map((b,i)=>rem&b&&!(m.block[i]&rem)?i:-1).filter(i=>i>=0);if(trial>=trials/2){const match=options.filter(i=>q&m.colors[i]);if(match.length)options=match;}const i=pick(options);rem^=m.bits[i];q^=m.colors[i];}if(!rem&&q===0){wins++;if(trial>=trials/2)matchWins++;}}
 if(g>0&&(wins>36||matchWins>27))continue;
 const firstChoices=free.map(i=>{const r=search(m,m.all^m.bits[i],m.colors[i],8000);return{id:l.penguins[i].id,status:r.status,visited:r.visited};});
 // Find exact losing alternatives along the proven path; never call a budget exhaustion impossible.
 let rem=m.all,q=0;const traps=[];
 for(let step=0;step<Math.min(peel.length,16);step++){
  if(pop(q)===2){for(let i=0;i<spec.n;i++)if(i!==peel[step]&&(rem&m.bits[i])&&!(m.block[i]&rem)){
   const nq=q^m.colors[i];if(pop(nq)>=3)continue;const result=search(m,rem^m.bits[i],nq,6000);if(result.status==='exhausted')traps.push({step,id:l.penguins[i].id,visited:result.visited});
  }}rem^=m.bits[peel[step]];q^=m.colors[peel[step]];
 }
 if(g>0&&!traps.length&&!firstChoices.some(c=>c.status==='exhausted'))continue;
 found.push({level:l,metrics:{initialFree:free.length,blockingDepth:depth,randomWins:wins-matchWins,matchingGreedyWins:matchWins,trialsPerPolicy:60,firstChoices,orderTraps:traps}});
 console.log('found',g,found.length,'attempt',attempt,'free',free.length,'depth',depth,'greedy',matchWins,'traps',traps.length);
 fs.writeFileSync(`docs/audit/pair-candidates-${g}.json`,JSON.stringify(found,null,2));
}
console.log('total',g,found.length);
