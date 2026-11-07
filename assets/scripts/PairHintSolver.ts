import {PuzzleState,DELTA,DIRECTIONS} from './PuzzleRules';
import type {SearchResult} from './PuzzleSolver';
/** Two uint32 masks cover all 60 birds without BigInt in the mini-game runtime. */
export function solvePairHint(state:PuzzleState,maxMs=55,maxStates=50000):SearchResult{
 const start=Date.now(),birds=state.penguins.filter(p=>!p.home),n=birds.length;if(n>64)return {status:'budget',actions:[],visited:0,elapsedMs:0};
 const bits=birds.map((_,i)=>(1<<(i%32))>>>0),lo:number[]=[],hi:number[]=[],colors=birds.map(p=>1<<DIRECTIONS.indexOf(p.den!));
 for(const p of birds){let l=0,h=0;const [dr,dc]=DELTA[p.direction];birds.forEach((q,j)=>{if((dr&&q.col===p.col&&(q.row-p.row)*dr>0)||(dc&&q.row===p.row&&(q.col-p.col)*dc>0)){if(j<32)l|=bits[j];else h|=bits[j];}});lo.push(l>>>0);hi.push(h>>>0);}
 const full=(count:number)=>count>=32?0xffffffff:count?2**count-1:0;
 let q=0;for(const id of state.waiting??[]){const p=state.penguins.find(p=>p.id===id)!;q^=1<<DIRECTIONS.indexOf(p.den!);}
 const seen=new Set<string>(),path:number[]=[];let answer:number[]|null=null,budget=false;
 const count=(q:number)=>{q=q-((q>>1)&5);return (q&3)+((q>>2)&3);};
 const dfs=(l:number,h:number,q:number):boolean=>{
  if(!l&&!h&&!q){answer=path.slice();return true;}if(count(q)>=3)return false;
  if(seen.size>=maxStates||Date.now()-start>=maxMs){budget=true;return false;}
  const key=l+':'+h+':'+q;if(seen.has(key))return false;seen.add(key);
  const available:number[]=[];for(let i=0;i<n;i++)if(((i<32?l:h)&bits[i])&&!(lo[i]&l)&&!(hi[i]&h))available.push(i);
  available.sort((a,b)=>Number(!!(q&colors[b]))-Number(!!(q&colors[a])));
  for(const i of available){const nq=q^colors[i];if(count(nq)>=3)continue;path.push(i);if(dfs(i<32?(l^bits[i])>>>0:l,i>=32?(h^bits[i])>>>0:h,nq))return true;path.pop();if(budget)return false;}return false;
 };
 dfs(full(Math.min(n,32)),full(Math.max(0,n-32)),q);
 return {status:answer?'solved':budget?'budget':'exhausted',actions:(answer as number[]|null)?.map(i=>({type:'tap',id:birds[i].id}))??[],visited:seen.size,elapsedMs:Date.now()-start};
}
