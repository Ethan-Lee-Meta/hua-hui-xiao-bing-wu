import { _decorator, Component, Texture2D, Node, Graphics, Color, SpriteFrame, Sprite, UITransform, Mask, Rect, Size, Vec3 } from 'cc';
import { EDITOR } from 'cc/env';
import { makeFrame, setImage, uiNode } from './ElementAtlas';
import { iglooAppearance } from './IglooAppearance';
const { ccclass, property, executeInEditMode } = _decorator;
export const IGLOO_STATES = ['未入住','亮灯迎接','探出脑袋','多人入住'];
export const IGLOO_SHAPES = ['圆顶冰屋','雪堡','长拱冰屋'];

// The original artist painted four matching doorways in the 768 × 512 house atlas.
const DOOR_ORIGINS = [[96,145], [352,145], [609,145], [96,400]] as const;
const DOOR_WIDTH = 65, DOOR_HEIGHT = 62;

@ccclass('IglooActor')
@executeInEditMode
export class IglooActor extends Component {
    @property(Texture2D) atlas: Texture2D | null = null;
    @property({ range: [0,3,1] }) stateIndex=0;
    @property({ range: [0,2,1] }) shapeIndex=0;
    @property displayWidth=140;
    @property(Color) accent=new Color(255,111,132);
    residents=0;
    private body: Node | null=null;
    private badge!: Graphics;
    private doorway!: Node;
    private doorArt!: Sprite;
    private frames: SpriteFrame[]=[];
    private doorFrames: SpriteFrame[]=[];
    private phase=0;
    private pulse=0;

    onLoad(): void {this.build();}
    build(): void {
        if(!this.atlas || this.body)return;
        this.frames=Array.from({length:6},(_,i)=>makeFrame(this.atlas!,'igloos',i));
        this.body=uiNode('HouseBody',this.node);
        this.buildDoorway(this.atlas);
        this.badge=uiNode('HouseColorBadge',this.node).addComponent(Graphics);
        const tr=this.node.getComponent(UITransform)??this.node.addComponent(UITransform);
        tr.setContentSize(this.displayWidth,this.displayWidth);tr.setAnchorPoint(.5,0);
        this.refresh();
    }

    private buildDoorway(texture: Texture2D): void {
        const sx=texture.width/768, sy=texture.height/512;
        this.doorFrames=DOOR_ORIGINS.map(([x,y])=>{
            const frame=new SpriteFrame();
            frame.texture=texture;
            frame.rect=new Rect(x*sx,y*sy,DOOR_WIDTH*sx,DOOR_HEIGHT*sy);
            frame.originalSize=new Size(DOOR_WIDTH*sx,DOOR_HEIGHT*sy);
            frame.packable=false;
            return frame;
        });
        this.doorway=uiNode('Doorway',this.body!,DOOR_WIDTH,DOOR_HEIGHT);
        this.doorway.getComponent(UITransform)!.setAnchorPoint(.5,0);
        const mask=this.doorway.addComponent(Mask);
        mask.type=Mask.Type.GRAPHICS_STENCIL;
        const arch=this.doorway.getComponent(Graphics)!;
        arch.clear();
        arch.moveTo(-32,1);arch.lineTo(-31,30);
        arch.bezierCurveTo(-30,49,-17,62,0,62);
        arch.bezierCurveTo(17,62,30,49,31,30);
        arch.lineTo(32,1);arch.bezierCurveTo(17,-.3,-17,-.3,-32,1);
        arch.close();arch.fill();
        const painting=uiNode('OriginalDoorPainting',this.doorway);
        setImage(painting,this.doorFrames[0],DOOR_WIDTH,DOOR_HEIGHT);
        this.doorArt=painting.getComponent(Sprite)!;
    }

    setState(state: number): void {this.stateIndex=((state%4)+4)%4;this.pulse=.6;this.refresh();}
    setShape(shape: number): void {this.shapeIndex=((shape%3)+3)%3;this.pulse=.6;this.refresh();}
    arrive(): void {this.residents++;this.setState(this.residents>1?3:2);}

    entrancePosition(): Vec3 {
        const {entrance}=iglooAppearance(this.shapeIndex,this.stateIndex,this.residents);
        return new Vec3(this.node.position.x+entrance.x*this.displayWidth,
            this.node.position.y+(entrance.sill+entrance.height*.15)*this.displayWidth);
    }

    private refresh(): void {
        if(!this.body)return;
        const {frame,doorFrame,inset,entrance}=iglooAppearance(this.shapeIndex,this.stateIndex,this.residents);
        const house=this.frames[frame],w=this.displayWidth,h=w*house.rect.height/house.rect.width;
        setImage(this.body,house,w);
        this.body.getComponent(Sprite)!.color=this.stateIndex===0?new Color(174,197,240):Color.WHITE;
        this.doorway.active=inset;
        if(inset){
            this.doorway.setPosition(entrance.x*w,entrance.sill*w);
            this.doorway.setScale(entrance.width*w/DOOR_WIDTH,entrance.height*w/DOOR_HEIGHT,1);
            this.doorArt.spriteFrame=this.doorFrames[doorFrame];
        }
        this.badge.clear();this.badge.fillColor=this.accent;
        this.badge.roundRect(-w*.063,h*.46,w*.126,w*.073,3);this.badge.fill();
    }
    update(dt:number):void{if(EDITOR || !this.body)return;this.phase+=dt;this.pulse=Math.max(0,this.pulse-dt);const s=1+Math.sin(this.phase*15)*this.pulse*.035;this.body.setScale(s,s,1);}
    onDestroy():void{for(const frame of [...this.frames,...this.doorFrames])frame.destroy();}
}
