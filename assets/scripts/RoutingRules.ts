/** Directional homes: facing stays fixed; intersections only select an open axis. */
import {Action,DELTA,Direction,Mechanism,PuzzleState,TurnResult,copyState,inside,sameCell,won} from './PuzzleModel';

export const directionAxis=(direction:Direction):0|1=>direction==='north'||direction==='south'?0:1;
export const junctionAllows=(tile:Mechanism,direction:Direction):boolean=>tile.kind!=='junction'||tile.orientation===directionAxis(direction);
export function platePressed(state:PuzzleState,id:string):boolean{
    const tile=state.mechanisms?.find(m=>m.id===id&&m.kind==='plate');
    return !!tile&&state.penguins.some(p=>!p.home&&sameCell(p,tile));
}
export function gateOpen(state:PuzzleState,gate:Mechanism):boolean{
    return gate.kind==='gate'&&gate.plates.every(id=>platePressed(state,id));
}
export function isKeeper(state:PuzzleState,id:string):boolean{
    const penguin=state.penguins.find(p=>p.id===id&&!p.home);
    return !!penguin&&!!state.mechanisms?.some(m=>m.kind==='plate'&&sameCell(m,penguin)&&state.mechanisms?.some(g=>g.kind==='gate'&&g.plates.includes(m.id)));
}
export function routingTransition(before:PuzzleState,action:Action):TurnResult{
    const state=copyState(before),result:TurnResult={changed:false,state,action,path:[],directions:[],reason:'blocked'};
    if(won(state)||action.type==='reverse')return result;
    if(action.type==='switch'){
        const tile=state.mechanisms?.find(m=>m.id===action.id);
        if(!tile||tile.kind!=='junction')return result;
        tile.orientation=tile.orientation===0?1:0;
        state.moves++;result.changed=true;result.reason='switch';return result;
    }
    const p=state.penguins.find(p=>p.id===action.id&&!p.home);if(!p)return result;
    const current=state.mechanisms?.find(m=>sameCell(m,p));
    if(current&&!junctionAllows(current,p.direction)){result.reason='junction';return result;}
    const [dr,dc]=DELTA[p.direction];
    for(let step=0;step<=Math.max(state.rows,state.cols);step++){
        const next={row:p.row+dr,col:p.col+dc};
        if(!inside(state,next)){
            p.home=true;p.exit=p.direction;result.exit=p.direction;result.homeDirection=p.direction;result.reason='exit';result.changed=true;break;
        }
        if(state.penguins.some(q=>!q.home&&q.id!==p.id&&sameCell(q,next))){result.reason='stop';break;}
        const tile=state.mechanisms?.find(m=>sameCell(m,next));
        if(tile&&!junctionAllows(tile,p.direction)){result.reason='junction';break;}
        if(tile?.kind==='gate'&&!tile.plates.every(id=>{
            const plate=state.mechanisms?.find(m=>m.id===id&&m.kind==='plate');
            return !!plate&&state.penguins.some(q=>!q.home&&q.id!==p.id&&sameCell(q,plate));
        })){result.reason='gate';break;}
        const obstacle=state.obstacles.find(o=>sameCell(o,next));
        if(obstacle){result.obstacle=obstacle.id;result.reason='stop';break;}
        Object.assign(p,next);result.path.push(next);result.directions!.push(p.direction);result.changed=true;
        if(tile?.kind==='plate'){result.reason='plate';break;}
    }
    if(result.changed)state.moves++;
    return result;
}
