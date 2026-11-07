/** Cosmetic preferences never enter PuzzleState or the solver. */
export const OUTFITS = [
    {id:'classic',name:'经典企鹅',row:-1},
    {id:'scarf',name:'暖暖围巾',row:0},
    {id:'beanie',name:'蓝莓毛线帽',row:1},
    {id:'aviator',name:'小小飞行员',row:2},
    {id:'ribbon',name:'红丝绒蝴蝶结',row:3},
    {id:'earmuffs',name:'草莓耳暖',row:4},
    {id:'crown',name:'冰雪小王子',row:5},
] as const;
export type OutfitId = typeof OUTFITS[number]['id'];
export type OutfitChoice = OutfitId|'mixed';
export function validOutfit(value:unknown):OutfitChoice {
    return value==='mixed'||OUTFITS.some(o=>o.id===value)?value as OutfitChoice:'mixed';
}
export function outfitFor(choice:OutfitChoice,actorId:string,levelId:string):OutfitId {
    if(choice!=='mixed')return choice;
    let hash=2166136261;
    for(const char of levelId+'/'+actorId)hash=Math.imul(hash^char.charCodeAt(0),16777619);
    return OUTFITS[(hash>>>0)%OUTFITS.length].id;
}
