import {Action,LevelDefinition,PuzzleState,TurnResult,initialState,copyState,transition,stateKey,legalTurns,won} from './PuzzleRules';
import {solve,SearchResult} from './PuzzleSolver';
import {solvePairHint} from './PairHintSolver';
import {RoutingHintSearch} from './RoutingHintSolver';
export interface PlayEvent{sequence:number;timeMs:number;levelId:string;event:string;action?:Action;reason?:string;moves:number;remaining:number}
export class PuzzleSession{
    state:PuzzleState;readonly history:PuzzleState[]=[];readonly events:PlayEvent[]=[];
    private started=Date.now();private sequence=0;private witnessNext=new Map<string,Action>();
    private guide:Array<{action:Action;after:PuzzleState;reason:string}>=[];
    private hintSearch:RoutingHintSearch|null=null;private searchKey='';
    constructor(readonly level:LevelDefinition){
        this.state=initialState(level);let cursor=copyState(this.state);const candidate=new Map<string,Action>(),guide:Array<{action:Action;after:PuzzleState;reason:string}>=[];
        for(const action of level.witness){const t=transition(cursor,action);if(!t.changed)break;candidate.set(stateKey(cursor),action);cursor=t.state;guide.push({action,after:cursor,reason:t.reason});}
        if(won(cursor)){this.witnessNext=candidate;this.guide=guide;}this.record('start');
    }
    act(action:Action):TurnResult{const result=transition(this.state,action);if(result.changed){this.cancelHintSearch();this.history.push(copyState(this.state));this.state=result.state;this.record(won(this.state)?'win':'move',action,result.reason);}else this.record('blocked',action);return result;}
    undo():boolean{const previous=this.history.pop();if(!previous)return false;this.cancelHintSearch();this.state=previous;this.record('undo');return true;}
    restart():void{this.cancelHintSearch();this.state=initialState(this.level);this.history.length=0;this.record('restart');}
    hasMoves():boolean{return legalTurns(this.state).length>0;}
    nextHint():SearchResult{
        this.record('hint');const known=this.witnessNext.get(stateKey(this.state));
        if(known)return{status:'solved',actions:[known],visited:0,elapsedMs:0};
        if(this.state.mode==='pair-rescue')return solvePairHint(this.state);
        if(this.state.mode==='ice-routing'){
            const repaired=this.repairGuide();if(repaired)return repaired;
            this.searchKey=stateKey(this.state);this.hintSearch=new RoutingHintSearch(this.state);
            return this.continueHint(18)!;
        }
        return solve(this.state,{maxStates:5000,maxMs:60});
    }
    get hintSearchPending():boolean{return!!this.hintSearch?.pending;}
    cancelHintSearch():void{this.hintSearch=null;this.searchKey='';}
    continueHint(maxMs=6):SearchResult|null{
        if(!this.hintSearch||this.searchKey!==stateKey(this.state))return null;
        const result=this.hintSearch.advance(maxMs);
        if(result.status==='solved')this.cacheRoute(result.actions);
        else{const steps=this.recoverySteps();if(steps)result.recovery={steps,confirmedDeadlock:result.status==='exhausted'};}
        return result;
    }
    /** Only history states with a verified winning continuation are recovery targets. */
    private recoverySteps():number{
        for(let i=this.history.length-1;i>=0;i--)if(this.witnessNext.has(stateKey(this.history[i])))return this.history.length-i;
        return 0;
    }
    recoverHint():number{
        const steps=this.recoverySteps();for(let i=0;i<steps;i++)this.undo();
        if(steps)this.record('hint-recovery');return steps;
    }
    /** Rejoin the authored solution after different ordinary departures or rotations.
     * A hint is accepted only after the entire repaired route actually wins. */
    private repairGuide():SearchResult|null{
        const started=Date.now();let cursor=copyState(this.state);const actions:Action[]=[];
        const apply=(action:Action):void=>{const t=transition(cursor,action);if(t.changed){cursor=t.state;actions.push(action);}};
        for(const step of this.guide){
            const action=step.action;
            if(action.type==='switch'){
                const desired=step.after.mechanisms?.find(m=>m.id===action.id);
                for(let i=0;i<2;i++){const current=cursor.mechanisms?.find(m=>m.id===action.id);if(current?.kind!=='junction'||desired?.kind!=='junction'||current.orientation===desired.orientation)break;apply(action);}
            }else if(action.type==='tap'){
                const current=cursor.penguins.find(p=>p.id===action.id),desired=step.after.penguins.find(p=>p.id===action.id);
                if(!current||current.home)continue;
                if(step.reason==='plate'&&desired&&!desired.home&&current.row===desired.row&&current.col===desired.col&&current.direction===desired.direction)continue;
                apply(action);
            }
        }
        if(!won(cursor))return null;
        this.cacheRoute(actions);return{status:'solved',actions,visited:0,elapsedMs:Date.now()-started};
    }
    private cacheRoute(actions:Action[]):void{let state=this.state;for(const action of actions){this.witnessNext.set(stateKey(state),action);state=transition(state,action).state;}}
    record(event:string,action?:Action,reason?:string):void{this.events.push({sequence:++this.sequence,timeMs:Date.now()-this.started,levelId:this.level.id,event,action,reason,moves:this.state.moves,remaining:this.state.penguins.filter(p=>!p.home).length});if(this.events.length>1000)this.events.shift();}
}
