import {Penguin} from './PuzzleRules';
export const SOLO_MOTIONS=['blink','look','shiver','stretch','hop','preen','doze','shuffle','flap','tilt','sneeze','balance','bow','wiggle','peek','cheer'] as const;
export const PAIR_MOTIONS=['greet','lookTogether','nudge','cuddle','snowball','playful','highFive','mirror','whisper','passFish','leanAway','dance'] as const;
export const HIT_MOTIONS=['recoil','dizzy','startle','snowShake','grumpy','apology','rubberBounce','stumble','checkFriend','brushOff'] as const;
export type Motion=typeof SOLO_MOTIONS[number]|typeof PAIR_MOTIONS[number]|typeof HIT_MOTIONS[number];
export interface Performance{ids:string[];motion:Motion;duration:number;kind:'solo'|'pair'|'hit'}
export const durationFor=(motion:Motion):number=>motion==='doze'?3.2:['snowball','passFish','dance','mirror'].includes(motion)?2.6:motion==='dizzy'?1.7:1.6;
export function adjacentPairs(penguins:readonly Penguin[]):[Penguin,Penguin][]{
    const active=penguins.filter(p=>!p.home),pairs:[Penguin,Penguin][]=[];
    for(let i=0;i<active.length;i++)for(let j=i+1;j<active.length;j++)
        if(Math.abs(active[i].row-active[j].row)+Math.abs(active[i].col-active[j].col)===1)pairs.push([active[i],active[j]]);
    return pairs;
}
/** Seedable, time-based presentation scheduler. Never changes penguins or game RNG. */
export class PersonalityDirector {
    private clock=0;private next=.7;private lastPair=-6;
    private cooldown=new Map<string,number>();private active=new Map<string,number>();
    private last=new Map<string,Motion>();
    constructor(private random:()=>number=Math.random){}
    reset():void{this.clock=0;this.next=.7;this.lastPair=-6;this.cooldown.clear();this.active.clear();this.last.clear();}
    cancel():void{this.active.clear();this.next=this.clock+.65;}
    private pick<T>(items:readonly T[]):T{return items[Math.min(items.length-1,Math.floor(Math.max(0,this.random())*items.length))];}
    private variant(ids:string[],pool:readonly Motion[]):Motion {
        const previous=this.last.get(ids.slice().sort().join('|'));
        const motion=this.pick(pool.filter(v=>v!==previous));this.last.set(ids.slice().sort().join('|'),motion);return motion;
    }
    hit(ids:string[]):Performance{const motion=this.variant(ids,HIT_MOTIONS),duration=durationFor(motion);for(const id of ids){this.active.set(id,this.clock+duration);this.cooldown.set(id,this.clock+duration+4);}return{ids,motion,duration,kind:'hit'};}
    tick(dt:number,penguins:readonly Penguin[],paused:boolean):Performance|null{
        this.clock+=Math.min(Math.max(dt,0),.25);
        for(const [id,until]of this.active)if(until<=this.clock)this.active.delete(id);
        if(paused){this.cancel();return null;}
        if(this.clock<this.next||this.active.size>=4)return null;
        this.next=this.clock+.65+this.random()*.75;
        const available=penguins.filter(p=>!p.home&&!this.active.has(p.id)&&(this.cooldown.get(p.id)??0)<=this.clock);
        if(!available.length)return null;
        const pairs=adjacentPairs(available);let ids:string[],motion:Motion,kind:'solo'|'pair';
        if(pairs.length&&this.active.size<=2&&(this.clock-this.lastPair>=6||this.random()<.68)){ids=this.pick(pairs).map(p=>p.id);motion=this.variant(ids,PAIR_MOTIONS);kind='pair';this.lastPair=this.clock;}
        else{ids=[this.pick(available).id];motion=this.variant(ids,SOLO_MOTIONS);kind='solo';}
        const duration=durationFor(motion);
        for(const id of ids){this.active.set(id,this.clock+duration);this.cooldown.set(id,this.clock+duration+2+this.random()*3);}
        return{ids,motion,duration,kind};
    }
}
