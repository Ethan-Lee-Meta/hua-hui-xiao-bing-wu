export const SCENE_THEMES=[
    {id:'ice-day',name:'冰湖白天',resource:'',ocean:[6,64,139] as const},
    {id:'playground',name:'雪地乐园',resource:'scenes/scene-playground/spriteFrame',ocean:[28,146,211] as const},
    {id:'aurora',name:'极光之夜',resource:'scenes/scene-aurora/spriteFrame',ocean:[16,20,77] as const},
    {id:'camp',name:'极地营地',resource:'scenes/scene-camp/spriteFrame',ocean:[71,67,123] as const},
] as const;
export type SceneThemeId=typeof SCENE_THEMES[number]['id'];
export function validSceneTheme(value:unknown):SceneThemeId{return SCENE_THEMES.some(t=>t.id===value)?value as SceneThemeId:'ice-day';}
