import { Action, PuzzleState, RuleOptions, legalTurns, stateKey, won } from './PuzzleRules';
import {isKeeper} from './RoutingRules';
export interface SearchResult{status:'solved'|'exhausted'|'budget';actions:Action[];visited:number;elapsedMs:number;reason?:string;recovery?:{steps:number;confirmedDeadlock:boolean}}
/** Bounded exhaustive graph DFS. Budget is explicitly NOT an impossibility proof. */
export function solve(initial:PuzzleState,opts:{maxStates?:number;maxMs?:number;rules?:RuleOptions}={}):SearchResult{
    const start=Date.now(),seen=new Set<string>();let budget=false,answer:Action[]|null=null;
    const dfs=(s:PuzzleState,path:Action[]):boolean=>{
        if(won(s)){answer=path;return true;}
        if(path.length>512||seen.size>=(opts.maxStates??50000)||Date.now()-start>(opts.maxMs??2000)){budget=true;return false;}
        const key=stateKey(s);if(seen.has(key))return false;seen.add(key);
        const turns=legalTurns(s,opts.rules).sort((a,b)=>{
            if(s.mode!=='ice-routing')return rank(a.reason)-rank(b.reason);
            const score=(t:typeof a):number=>{
                if(t.reason==='wrong-exit'||t.reason==='loop')return 30;
                if(t.action.type==='tap'&&isKeeper(s,t.action.id))return 9;
                if(t.exit)return 0;
                if(t.reason==='plate')return 1;
                if(t.reason==='switch')return t.state.mechanisms?.some(m=>m.id===(t.action as {id:string}).id&&m.kind==='junction'&&m.orientation===0)?2:5;
                return t.reason==='break'||t.reason==='chip'?3:6;
            };
            return score(a)-score(b);
        });
        for(const t of turns){if(dfs(t.state,[...path,t.action]))return true;if(budget)return false;}return false;
    };
    dfs(initial,[]);return{status:answer?'solved':budget?'budget':'exhausted',actions:answer??[],visited:seen.size,elapsedMs:Date.now()-start};
}
function rank(reason:string):number{return({pair:0,queue:1,break:0,chip:1,push:2,exit:3,stop:4,reverse:5} as Record<string,number>)[reason]??6;}
