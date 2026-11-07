/** Access comes from the uninterrupted prefix of completed levels, not the
 * furthest selected level. Keep older non-contiguous completions for replay. */
export function unlockedThrough(levelIds:readonly string[],completed:ReadonlySet<string>):number {
    const first=levelIds.findIndex(id=>!completed.has(id));
    return first<0?levelIds.length-1:first;
}

export function canEnterLevel(index:number,levelIds:readonly string[],completed:ReadonlySet<string>):boolean {
    return Number.isInteger(index)&&index>=0&&index<levelIds.length&&index<=unlockedThrough(levelIds,completed);
}

export function restoreCampaignProgress(levelIds:readonly string[],saved:unknown):{index:number;completed:Set<string>} {
    const record=saved&&typeof saved==='object'?saved as {levelId?:unknown;completed?:unknown}:{};
    const known=new Set(levelIds);
    const completed=new Set<string>(Array.isArray(record.completed)?record.completed.filter((id:unknown):id is string=>typeof id==='string'&&known.has(id)):[]);
    const requested=typeof record.levelId==='string'?levelIds.indexOf(record.levelId):-1;
    const index=canEnterLevel(requested,levelIds,completed)?requested:unlockedThrough(levelIds,completed);
    return {index,completed};
}
