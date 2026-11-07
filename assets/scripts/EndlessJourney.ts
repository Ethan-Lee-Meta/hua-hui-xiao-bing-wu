import {Action,Cell,DELTA,Direction,LevelDefinition,initialState,transition,validateLevel,won} from './PuzzleRules';
import {restoreCampaignProgress,unlockedThrough} from './CampaignProgress';

const PREFIX='journey22-';
export const journeyId=(index:number,base:readonly LevelDefinition[]):string=>base[index]?.id??PREFIX+(index-base.length+1);
export function journeyIndex(id:string,base:readonly LevelDefinition[]):number{
    const authored=base.findIndex(l=>l.id===id);if(authored>=0)return authored;
    if(!/^journey22-[1-9]\d*$/.test(id))return -1;
    const n=Number(id.slice(PREFIX.length));return Number.isSafeInteger(n)?base.length+n-1:-1;
}
export function journeyFrontier(base:readonly LevelDefinition[],completed:ReadonlySet<string>,extra:number):number{
    return base.every(l=>completed.has(l.id))?base.length+extra:unlockedThrough(base.map(l=>l.id),completed);
}
export function restoreJourney(base:readonly LevelDefinition[],value:unknown):{index:number;completed:Set<string>;extra:number;seed:number}{
    const saved=(value&&typeof value==='object'?value:{}) as {levelId?:unknown;endlessCompleted?:unknown;journeySeed?:unknown};
    const progress=restoreCampaignProgress(base.map(l=>l.id),value);
    const count=saved.endlessCompleted;
    const extra=base.every(l=>progress.completed.has(l.id))&&typeof count==='number'&&Number.isSafeInteger(count)&&count>=0&&count<Number.MAX_SAFE_INTEGER-base.length?count:0;
    const frontier=journeyFrontier(base,progress.completed,extra);
    const requested=typeof saved.levelId==='string'?journeyIndex(saved.levelId,base):-1;
    const seed=typeof saved.journeySeed==='number'&&Number.isInteger(saved.journeySeed)?saved.journeySeed>>>0:Math.floor(Math.random()*0x100000000);
    return{completed:progress.completed,index:requested>=0&&requested<=frontier?requested:frontier,extra,seed};
}
function seeded(seed:number):()=>number{return()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/0x100000000);}
const ray=(p:Cell&{direction:Direction},q:Cell):boolean=>{const[dr,dc]=DELTA[p.direction];return!!(dr?p.col===q.col&&(q.row-p.row)*dr>0:p.row===q.row&&(q.col-p.col)*dc>0);};

/** Replay the entire certificate, including mechanisms. This is bounded, not a search. */
export function auditJourney(level:LevelDefinition):{valid:boolean;parking:number;initialExits:number;participating:number;blocked:number;gateCrossings:number;axes:number}{
    let state=initialState(level),parking=0,gateCrossings=0;const participants=new Set<string>(),axes=new Set<number>();
    let blocked=0;for(const p of state.penguins){const q=state.penguins.filter(q=>q.id!==p.id&&ray(p,q)).sort((a,b)=>Math.abs(a.row-p.row)+Math.abs(a.col-p.col)-Math.abs(b.row-p.row)-Math.abs(b.col-p.col))[0];if(q){participants.add(p.id);participants.add(q.id);blocked++;}}
    const initialExits=state.penguins.filter(p=>transition(state,{type:'tap',id:p.id}).exit).length;
    let valid=true;
    for(const action of level.witness){
        const before=state,t=transition(state,action);if(!t.changed){valid=false;break;}
        if(action.type==='tap'&&!t.exit&&t.reason!=='plate')parking++;
        for(const tile of before.mechanisms??[])if(t.path.some(c=>c.row===tile.row&&c.col===tile.col)){
            if(tile.kind==='gate')gateCrossings++;
            if(tile.kind==='junction'&&action.type==='tap'){const d=before.penguins.find(p=>p.id===action.id)!.direction;axes.add(d==='north'||d==='south'?0:1);}
        }
        state=t.state;
    }
    valid&&=won(state)&&parking>=2&&initialExits<=6&&participants.size>=level.penguins.length-1&&blocked>=level.penguins.length*.65;
    if(level.mechanisms?.some(m=>m.kind==='gate'))valid&&=gateCrossings>0;
    if(level.mechanisms?.some(m=>m.kind==='junction'))valid&&=axes.size===2;
    return{valid,parking,initialExits,participating:participants.size,blocked,gateCrossings,axes:axes.size};
}

/** Stable by save seed + level number. Existing puzzles supply a certified
 * traffic structure; small position mutations are admitted only after replay.
 * No timers, external data, expensive solver or unbounded retry loop. */
export function createJourneyLevel(base:readonly LevelDefinition[],ordinal:number,seed:number):LevelDefinition{
    if(!Number.isSafeInteger(ordinal)||ordinal<0)throw Error('Invalid journey number');
    const random=seeded((seed^Math.imul(ordinal+1,0x9e3779b1)^Math.floor(ordinal/0x100000000))>>>0);
    const pool=base.slice(4),cycle=Math.floor(ordinal/pool.length),order=pool.map((_,i)=>i),shuffle=seeded(seed^Math.imul(cycle+1,0x85ebca6b));
    for(let i=order.length-1;i>0;i--){const j=Math.floor(shuffle()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
    const source=pool[order[ordinal%pool.length]];
    if(!source)throw Error('Missing journey templates');
    const level:LevelDefinition=JSON.parse(JSON.stringify(source));
    const horizontal=random()<.5,vertical=random()<.5;
    const reflect=(p:Cell):void=>{if(horizontal)p.col=level.cols-1-p.col;if(vertical)p.row=level.rows-1-p.row;};
    for(const p of level.penguins){reflect(p);if(horizontal)p.direction=({east:'west',west:'east'} as Partial<Record<Direction,Direction>>)[p.direction]??p.direction;if(vertical)p.direction=({north:'south',south:'north'} as Partial<Record<Direction,Direction>>)[p.direction]??p.direction;}
    for(const m of [...level.obstacles,...level.mechanisms??[]])reflect(m);
    let mutations=0;
    for(let attempt=0;attempt<96&&mutations<8;attempt++){
        const p=level.penguins[Math.floor(random()*level.penguins.length)],row=p.row,col=p.col;
        const dr=Math.floor(random()*5)-2,dc=Math.floor(random()*5)-2;
        if(!dr&&!dc)continue;p.row+=dr;p.col+=dc;
        if(p.row<0||p.row>=level.rows||p.col<0||p.col>=level.cols||[...level.penguins.filter(q=>q!==p),...level.obstacles,...level.mechanisms??[]].some(q=>q.row===p.row&&q.col===p.col)||!auditJourney(level).valid){p.row=row;p.col=col;}else mutations++;
    }
    level.id=PREFIX+(ordinal+1);level.name=['雪湾交错','冰川伙伴','暖灯归途','极光冰路'][Math.floor(random()*4)];level.chapter='无尽冰场';
    level.structure=[...level.structure,'持续旅程',`布局变化 ${mutations}`];
    if(validateLevel(level).length||!auditJourney(level).valid)throw Error('Journey certificate failed');
    return level;
}
