/** Resumable directional search. Pure axis switches are folded into the next slide.
 * A complete route is required before any forward hint is shown. */
import {Action,Cell,DELTA,Penguin,PuzzleState,TurnResult,copyState,sameCell,won} from './PuzzleModel';
import {gateOpen,isKeeper,routingTransition} from './RoutingRules';
import type {SearchResult} from './PuzzleSolver';

interface Choice{state:PuzzleState;actions:Action[];reason:TurnResult['reason'];keeper:boolean}
interface Frame{state:PuzzleState;path:Action[];choices?:Choice[];index:number}
const positionKey=(s:PuzzleState):string=>JSON.stringify(s.penguins.map(p=>p.home?'H':[p.row,p.col]));
const ahead=(p:Penguin,c:Cell):boolean=>{const[dr,dc]=DELTA[p.direction];return dr?p.col===c.col&&(c.row-p.row)*dr>0:p.row===c.row&&(c.col-p.col)*dc>0;};
/** Only geometric impossibility proofs. Potentially movable blockers are ignored. */
export function routingDeadlock(state:PuzzleState):string|undefined{
    const alive=state.penguins.filter(p=>!p.home);
    if(alive.some(p=>state.obstacles.some(o=>ahead(p,o))))return'rock-blocked';
    if(alive.some(p=>alive.some(q=>p.id!==q.id&&ahead(p,q)&&ahead(q,p))))return'head-on';
    for(const gate of state.mechanisms??[]){
        if(gate.kind!=='gate'||gateOpen(state,gate)||!alive.some(p=>ahead(p,gate)))continue;
        const impossible=gate.plates.some(id=>{
            const plate=state.mechanisms?.find(m=>m.id===id&&m.kind==='plate');
            return!plate||!alive.some(p=>sameCell(p,plate)||ahead(p,plate));
        });
        if(impossible)return'plate-unreachable';
    }
    return undefined;
}

function choices(state:PuzzleState):Choice[]{
    const junctions=(state.mechanisms??[]).filter(m=>m.kind==='junction'),out:Choice[]=[],unique=new Set<string>();
    for(const p of state.penguins){
        if(p.home)continue;
        const currentMask=junctions.reduce((mask,m,i)=>mask|(m.kind==='junction'?m.orientation<<i:0),0);
        for(let variation=0;variation<2**junctions.length;variation++){
            const mask=variation^currentMask;
            let cursor=state;const actions:Action[]=[];
            for(let i=0;i<junctions.length;i++){
                const tile=junctions[i];if(tile.kind!=='junction'||tile.orientation===((mask>>i)&1))continue;
                const action:Action={type:'switch',id:tile.id};cursor=routingTransition(cursor,action).state;actions.push(action);
            }
            const action:Action={type:'tap',id:p.id},turn=routingTransition(cursor,action);
            if(!turn.changed)continue;
            const key=positionKey(turn.state);if(unique.has(key))continue;unique.add(key);actions.push(action);
            const choice={state:turn.state,actions,reason:turn.reason,keeper:isKeeper(state,p.id)};
            // An exiting non-keeper cannot close a gate. A plate on its path would
            // have stopped it first, so it cannot be needed as a future keeper.
            // Removing it only frees cells; these commuting exits need one order.
            if(turn.exit&&!choice.keeper)return[choice];
            out.push(choice);
        }
    }
    return out.sort((a,b)=>score(a)-score(b)||a.actions.length-b.actions.length);
}
const score=(c:Choice):number=>c.keeper?4:c.reason==='plate'?0:c.reason==='stop'?1:2;

export class RoutingHintSearch{
    private stack:Frame[];private seen=new Set<string>();private started=Date.now();
    private finished=false;private resultStatus:SearchResult['status']='budget';private answer:Action[]=[];
    private deadlockReason:string|undefined;
    constructor(state:PuzzleState,private maxStates=40000){this.stack=[{state:copyState(state),path:[],index:0}];}
    get pending():boolean{return!this.finished;}
    advance(maxMs=6):SearchResult{
        const deadline=Date.now()+maxMs;
        while(!this.finished&&Date.now()<=deadline){
            const frame=this.stack[this.stack.length-1];
            if(!frame){this.finished=true;this.resultStatus='exhausted';break;}
            if(!frame.choices){
                if(won(frame.state)){this.answer=frame.path;this.resultStatus='solved';this.finished=true;break;}
                if(this.seen.size>=this.maxStates||frame.path.length>1024){this.finished=true;break;}
                const key=positionKey(frame.state);
                if(this.seen.has(key)){this.stack.pop();continue;}
                this.seen.add(key);const deadlock=routingDeadlock(frame.state);
                if(deadlock){if(this.stack.length===1)this.deadlockReason=deadlock;this.stack.pop();continue;}
                frame.choices=choices(frame.state);
            }
            const choice=frame.choices[frame.index++];
            if(!choice){this.stack.pop();continue;}
            this.stack.push({state:choice.state,path:[...frame.path,...choice.actions],index:0});
        }
        return{status:this.resultStatus,actions:this.answer,visited:this.seen.size,elapsedMs:Date.now()-this.started,...(this.deadlockReason?{reason:this.deadlockReason}:{})};
    }
}
