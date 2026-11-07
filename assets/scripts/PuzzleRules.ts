import {Action,Catalog,Cell,DELTA,DIRECTIONS,LevelDefinition,PuzzleState,RuleOptions,TurnResult,copyState,inside,sameCell,won} from './PuzzleModel';
export * from './PuzzleModel';
import {routingTransition} from './RoutingRules';
export function transition(before:PuzzleState,action:Action,options:RuleOptions={}):TurnResult{
    if(before.mode==='ice-routing')return routingTransition(before,action);
    if(before.mode==='pair-rescue')return pairTransition(before,action);
    const state=copyState(before),result:TurnResult={changed:false,state,action,path:[],reason:'blocked'};
    if(won(state))return result;
    if(action.type==='reverse'){
        if(options.reverse===false||state.reversalsLeft<=0)return result;
        for(const p of state.penguins)if(!p.home)p.direction=DIRECTIONS[(DIRECTIONS.indexOf(p.direction)+2)%4];
        state.reversalsLeft--;state.moves++;result.changed=true;result.reason='reverse';return result;
    }
    if(action.type!=='tap')return result;
    const p=state.penguins.find(p=>p.id===action.id&&!p.home);if(!p)return result;
    const [dr,dc]=DELTA[p.direction];
    for(let i=0;i<=Math.max(state.rows,state.cols);i++){
        const next={row:p.row+dr,col:p.col+dc};
        if(!inside(state,next)){p.home=true;p.exit=p.direction;result.exit=p.direction;result.reason='exit';result.changed=true;break;}
        if(state.penguins.some(q=>q.id!==p.id&&!q.home&&sameCell(q,next))){result.reason='stop';break;}
        const o=state.obstacles.find(o=>sameCell(o,next));
        if(o){
            result.obstacle=o.id;
            if(o.kind==='ice'&&options.breakIce!==false){o.hp=(o.hp??1)-1;if(o.hp<=0){state.obstacles=state.obstacles.filter(q=>q.id!==o.id);result.reason='break';}else result.reason='chip';result.changed=true;break;}
            if(o.kind==='crate'&&options.pushCrates!==false){
                const beyond={row:next.row+dr,col:next.col+dc};
                if(state.penguins.some(q=>!q.home&&sameCell(q,beyond))||state.obstacles.some(q=>q.id!==o.id&&sameCell(q,beyond))){result.reason='stop';break;}
                result.push={from:{row:o.row,col:o.col},to:beyond,removed:!inside(state,beyond)};
                if(result.push.removed)state.obstacles=state.obstacles.filter(q=>q.id!==o.id);else Object.assign(o,beyond);
                Object.assign(p,next);result.path.push(next);result.reason='push';result.changed=true;break;
            }
            result.reason='stop';break;
        }
        Object.assign(p,next);result.path.push(next);result.changed=true;
    }
    if(options.allowStops===false&&result.reason==='stop'&&result.path.length>0){return{...result,changed:false,state:copyState(before),path:[],reason:'blocked'};}
    // Follow is a universal convenience rule, never a level-authored trigger or formation.
    // Collect only the contiguous rear line from the PRE-TURN state, and only on a clear exit.
    if(result.exit&&options.follow!==false){
        const original=before.penguins.find(q=>q.id===p.id)!;
        let row=original.row-dr,col=original.col-dc;
        const group=[{id:p.id,path:result.path}];
        for(;;){
            const q=before.penguins.find(q=>!q.home&&q.row===row&&q.col===col&&q.direction===p.direction);
            if(!q)break;
            const follower=state.penguins.find(f=>f.id===q.id)!;follower.home=true;follower.exit=p.direction;
            const path:Cell[]=[];let r=q.row+dr,c=q.col+dc;
            while(inside(state,{row:r,col:c})){path.push({row:r,col:c});r+=dr;c+=dc;}
            if(path.length)Object.assign(follower,path[path.length-1]);
            group.push({id:q.id,path});row-=dr;col-=dc;
        }
        if(group.length>1)result.convoy=group;
    }
    if(result.changed){state.moves++;if(result.reason==='blocked')result.reason='stop';}
    else result.reason='blocked';
    return result;
}
/** Three reception seats; a matching pair leaves immediately, before overflow is checked. */
export const queueFull=(s:PuzzleState):boolean=>s.mode==='pair-rescue'&&(s.waiting?.length??0)>=3;
function pairTransition(before:PuzzleState,action:Action):TurnResult{
    const state=copyState(before),result:TurnResult={changed:false,state,action,path:[],reason:'blocked'};
    if(action.type!=='tap'||won(state)||queueFull(state))return result;
    const p=state.penguins.find(p=>p.id===action.id&&!p.home);if(!p)return result;
    const [dr,dc]=DELTA[p.direction];let row=p.row+dr,col=p.col+dc;const path:Cell[]=[];
    while(inside(state,{row,col})){
        if(state.penguins.some(q=>!q.home&&q.row===row&&q.col===col)||state.obstacles.some(o=>o.row===row&&o.col===col))return result;
        path.push({row,col});row+=dr;col+=dc;
    }
    // Position remains authored; home marks removal from the board, waiting distinguishes reception.
    p.home=true;p.exit=p.direction;state.moves++;state.waiting??=[];
    const match=state.waiting.find(id=>state.penguins.find(q=>q.id===id)!.den===p.den);
    if(match){state.waiting=state.waiting.filter(id=>id!==match);result.paired=[match,p.id];result.reason='pair';result.homeDirection=p.den;}
    else{state.waiting.push(p.id);result.reason='queue';}
    result.changed=true;result.path=path;result.exit=p.direction;return result;
}
export function legalTurns(s:PuzzleState,options:RuleOptions={}):TurnResult[]{
    const actions:Action[]=s.penguins.filter(p=>!p.home).map(p=>({type:'tap',id:p.id}));
    if(s.mode==='ice-routing'){for(const m of s.mechanisms??[])if(m.kind==='junction')actions.push({type:'switch',id:m.id});}
    else if(s.reversalsLeft>0)actions.push({type:'reverse'});
    return actions.map(a=>transition(s,a,options)).filter(r=>r.changed);
}
export function validateLevel(l:LevelDefinition):string[]{
    const errors:string[]=[];if(!l||typeof l!=='object')return['Level is not an object'];
    if(typeof l.name!=='string'||!l.name.trim()||typeof l.chapter!=='string')errors.push('Invalid level name/chapter');
    if(!/^[a-zA-Z0-9_-]+$/.test(l.id??''))errors.push('Invalid stable id');
    if(!Number.isInteger(l.rows)||!Number.isInteger(l.cols)||l.rows<4||l.rows>14||l.cols<4||l.cols>10)errors.push('Board must have 4–14 rows and 4–10 columns');
    if(!Number.isInteger(l.reversals)||l.reversals<0||l.reversals>5)errors.push('Invalid reversal budget');
    if(!Array.isArray(l.penguins)||!l.penguins.length||l.penguins.length>(l.mode==='ice-routing'?96:60)||!Array.isArray(l.obstacles))return[...errors,'Invalid entity arrays'];
    const ids=new Set<string>(),cells=new Set<string>();for(const o of [...l.penguins,...l.obstacles]){
        if(typeof o.id!=='string'||!o.id||ids.has(o.id))errors.push('Duplicate/missing entity id');ids.add(o.id);
        if(!Number.isInteger(o.row)||!Number.isInteger(o.col)||!inside(l,o))errors.push(`Out of bounds: ${o.id}`);
        const key=o.row+','+o.col;if(cells.has(key))errors.push(`Overlapping entity: ${o.id}`);cells.add(key);
    }
    for(const p of l.penguins)if(!DIRECTIONS.includes(p.direction))errors.push(`Invalid direction: ${p.id}`);
    for(const o of l.obstacles)if(!['ice','crate','rock'].includes(o.kind)||(o.kind==='ice'&&(!Number.isInteger(o.hp??1)||(o.hp??1)<1||(o.hp??1)>3)))errors.push(`Invalid obstacle: ${o.id}`);
    if(l.mode&&l.mode!=='pair-rescue'&&l.mode!=='ice-routing')errors.push('Unknown gameplay mode');
    if(l.mode==='pair-rescue'){
        if(l.reversals!==0||l.obstacles.length)errors.push('Pair rescue uses arrows and reception, not legacy obstacles/reversal');
        for(const p of l.penguins)if(!p.den||!DIRECTIONS.includes(p.den))errors.push('Missing penguin home emblem');
        for(const d of DIRECTIONS)if(l.penguins.filter(p=>p.den===d).length%2)errors.push('Home emblem counts must be even');
    }
    if(l.mode==='ice-routing'){
        if(l.reversals!==0)errors.push('Directional routing keeps facing fixed, no global reversal');
        for(const p of l.penguins)if(p.den!==undefined||p.entry!==undefined)errors.push('Directional routing uses facing, not an independent home or turn heading');
        if(l.obstacles.some(o=>o.kind!=='rock'))errors.push('Directional routing uses fixed rocks only');
        const tiles=new Set<string>();
        if(!Array.isArray(l.mechanisms))errors.push('Missing routing mechanisms');
        for(const m of l.mechanisms??[]){
            if(!m.id||ids.has(m.id))errors.push('Duplicate/missing mechanism id');ids.add(m.id);
            if(!Number.isInteger(m.row)||!Number.isInteger(m.col)||!inside(l,m))errors.push('Out of bounds mechanism');
            const key=m.row+','+m.col;if(tiles.has(key)||l.obstacles.some(o=>sameCell(o,m)))errors.push('Overlapping mechanism');tiles.add(key);
            if(!['junction','plate','gate'].includes(m.kind))errors.push('Invalid mechanism');
            if(m.kind==='junction'&&![0,1].includes(m.orientation))errors.push('Invalid junction orientation');
            if(m.kind==='gate'&&(!Array.isArray(m.plates)||!m.plates.length||m.plates.some(id=>!l.mechanisms?.some(p=>p.kind==='plate'&&p.id===id))))errors.push('Invalid gate plate reference');
            if(m.kind!=='plate'&&l.penguins.some(p=>sameCell(p,m)))errors.push('Initial penguin overlaps junction/gate');
        }
    }
    if(!Array.isArray(l.hints)||l.hints.length<2||l.hints.some(h=>typeof h!=='string'||!h.trim()))errors.push('Invalid hints');
    if(!Array.isArray(l.witness)||l.witness.some(a=>!a||!['tap','reverse','switch'].includes(a.type)||(a.type==='tap'&&!l.penguins.some(p=>p.id===a.id))||(a.type==='switch'&&!l.mechanisms?.some(m=>m.kind==='junction'&&m.id===a.id))))errors.push('Invalid witness actions');
    return errors;
}
export function validateCatalog(value:unknown):Catalog{
    const c=value as Catalog;if(!c||c.version!==1||!Array.isArray(c.levels)||!c.levels.length)throw Error('Unsupported or empty level catalog');
    const ids=new Set<string>();for(const l of c.levels){const issues=validateLevel(l);if(ids.has(l.id))issues.push('Duplicate level id');ids.add(l.id);if(issues.length)throw Error(l.id+': '+issues.join('; '));}
    return c;
}
