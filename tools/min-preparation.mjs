import {createRequire} from 'node:module';const require=createRequire(import.meta.url);
const R=require('../.puzzle-build/PuzzleRules.js');
/** 0-1 shortest path. Exit costs zero, all other changed turns cost one.
 * A solved result proves minimum preparation count, NOT minimum total taps.
 */
export function minPreparation(initial,{maxStates=120000,maxMs=1500,rules={}}={}){
 const started=Date.now(),best=new Map(),queue=new Map();let front=0,back=0,visited=0;
 const root={state:initial,cost:0,parent:null,action:null};best.set(R.stateKey(initial),0);queue.set(back++,root);
 while(front<back){
  if(visited>=maxStates||Date.now()-started>maxMs)return{status:'budget',visited};
  const n=queue.get(front);queue.delete(front++);const key=R.stateKey(n.state);if(best.get(key)!==n.cost)continue;visited++;
  if(R.won(n.state)){const actions=[];let c=n;while(c.action){actions.push(c.action);c=c.parent;}return{status:'solved',visited,minimumPreparation:n.cost,actions:actions.reverse()};}
  for(const t of R.legalTurns(n.state,rules)){
   const weight=t.reason==='exit'?0:1,cost=n.cost+weight,k=R.stateKey(t.state);if((best.get(k)??Infinity)<=cost)continue;
   best.set(k,cost);const child={state:t.state,cost,parent:n,action:t.action};
   if(weight===0)queue.set(--front,child);else queue.set(back++,child);
  }
 }
 return{status:'exhausted',visited};
}
