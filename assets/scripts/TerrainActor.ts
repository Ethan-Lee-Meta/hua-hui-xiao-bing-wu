import { _decorator, Component, Texture2D, Node, SpriteFrame } from 'cc';
import { makeFrame, setImage, uiNode } from './ElementAtlas';
const { ccclass, property, executeInEditMode } = _decorator;
export const TERRAIN_NAMES=['普通冰面','光滑冰面','裂纹冰面','积雪地板','可推冰块','岩石','可推木箱','雪堆'];
@ccclass('TerrainActor')
@executeInEditMode
export class TerrainActor extends Component {
    @property(Texture2D) atlas:Texture2D|null=null;
    @property({range:[0,7,1]}) kindIndex=0;
    @property displayWidth=52;
    @property({tooltip:'地板可设定透视高度；0 表示按原素材比例'}) displayHeight=0;
    private art:Node|null=null;
    private frame:SpriteFrame|null=null;
    onLoad():void{this.refresh();}
    setKind(kind:number):void{this.kindIndex=kind;this.refresh();}
    refresh():void{if(!this.atlas)return;if(!this.art)this.art=uiNode('TerrainSprite',this.node);const old=this.frame;this.frame=makeFrame(this.atlas,'terrain',this.kindIndex);setImage(this.art,this.frame,this.displayWidth,this.displayHeight||undefined,this.kindIndex>=4);old?.destroy();}
    onDestroy():void{this.frame?.destroy();}
}
