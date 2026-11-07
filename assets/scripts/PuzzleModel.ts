/** Shared immutable data operations; no dependency on transitions or rendering. */
export type Direction='south'|'east'|'north'|'west';
export const DIRECTIONS:Direction[]=['south','east','north','west'];
export const DELTA:Record<Direction,[number,number]>={south:[1,0],east:[0,1],north:[-1,0],west:[0,-1]};
export interface Cell{row:number;col:number}
export interface Penguin extends Cell{id:string;direction:Direction;home:boolean;exit?:Direction;den?:Direction;entry?:Direction}
/** Junction 0 opens north/south; 1 opens east/west. It never turns a penguin. */
export type Mechanism=({kind:'junction';orientation:0|1}|{kind:'plate'}|{kind:'gate';plates:string[]})&Cell&{id:string};
export type GameMode='pair-rescue'|'ice-routing';
export interface Obstacle extends Cell{id:string;kind:'ice'|'rock'|'crate';hp?:number}
export interface PuzzleState{rows:number;cols:number;penguins:Penguin[];obstacles:Obstacle[];reversalsLeft:number;moves:number;mode?:GameMode;waiting?:string[];mechanisms?:Mechanism[]}
export type Action={type:'tap';id:string}|{type:'reverse'}|{type:'switch';id:string};
export interface RuleOptions{breakIce?:boolean;pushCrates?:boolean;allowStops?:boolean;reverse?:boolean;follow?:boolean}
export interface TurnResult{changed:boolean;state:PuzzleState;action:Action;path:Cell[];reason:'pair'|'queue'|'exit'|'stop'|'break'|'chip'|'push'|'reverse'|'blocked'|'switch'|'plate'|'gate'|'junction'|'wrong-exit'|'loop';directions?:Direction[];exit?:Direction;homeDirection?:Direction;paired?:string[];obstacle?:string;push?:{from:Cell;to:Cell;removed:boolean};convoy?:Array<{id:string;path:Cell[];directions?:Direction[]}>}
export interface LevelDefinition{mode?:GameMode;mechanisms?:Mechanism[];id:string;name:string;chapter:string;rows:number;cols:number;reversals:number;penguins:Array<Omit<Penguin,'home'>>;obstacles:Obstacle[];hints:string[];structure:string[];witness:Action[];core?:{penguins:string[];obstacles:string[]}}
export interface Catalog{version:1;levels:LevelDefinition[]}
export const copyState=(s:PuzzleState):PuzzleState=>({...s,penguins:s.penguins.map(p=>({...p})),obstacles:s.obstacles.map(o=>({...o})),...(s.waiting?{waiting:[...s.waiting]}:{}),...(s.mechanisms?{mechanisms:s.mechanisms.map(m=>m.kind==='gate'?{...m,plates:[...m.plates]}:{...m})}:{})});
export const sameCell=(a:Cell,b:Cell):boolean=>a.row===b.row&&a.col===b.col;
export const inside=(s:Pick<PuzzleState,'rows'|'cols'>,c:Cell):boolean=>c.row>=0&&c.col>=0&&c.row<s.rows&&c.col<s.cols;
export function initialState(l:LevelDefinition):PuzzleState{return{rows:l.rows,cols:l.cols,penguins:l.penguins.map(p=>{const bird:Penguin={...p,home:false};if(l.mode==='ice-routing'){delete bird.den;delete bird.entry;}return bird;}),obstacles:l.obstacles.map(o=>({...o})),reversalsLeft:l.reversals,moves:0,...(l.mode==='pair-rescue'?{mode:l.mode,waiting:[]}:l.mode==='ice-routing'?{mode:l.mode,mechanisms:(l.mechanisms??[]).map(m=>m.kind==='gate'?{...m,plates:[...m.plates]}:{...m})}: {})};}
export const won=(s:PuzzleState):boolean=>s.penguins.every(p=>p.home)&&!(s.waiting?.length);
export function stateKey(s:PuzzleState):string{return JSON.stringify([s.reversalsLeft,s.penguins.map(p=>p.home?'H':[p.row,p.col,p.direction,p.den??null,p.entry??null]),s.obstacles.map(o=>[o.id,o.row,o.col,o.hp??0]),s.mode??null,s.waiting?.slice().sort()??null,s.mechanisms?.map(m=>m.kind==='junction'?[m.id,m.orientation]:m.id)??null]);}
