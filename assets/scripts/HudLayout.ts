export interface HudInsets{top:number;bottom:number;capsuleBottom?:number}
/** Local UI units, origin at the unchanged board centre. */
export function hudOffsets(height:number,insets:HudInsets):{top:number;bottom:number}{
    const topInset=Math.max(0,insets.top,insets.capsuleBottom??0);
    return{top:height/2-topInset-16-452,bottom:-height/2+Math.max(0,insets.bottom)+22+465};
}
