import {_decorator,Component,Node,EffectAsset,Material,SpriteFrame,Vec4,Color,UITransform,Sprite,EventTouch,Vec3,view,ResolutionPolicy,Graphics,Rect,Size,Vec2,sys} from 'cc';
import {BoardLayout,SkinDefinition,DESIGN_WIDTH,DESIGN_HEIGHT} from './BoardLayout';
import {hudOffsets} from './HudLayout';
const{ccclass,property}=_decorator;
@ccclass('IslandStage')
export class IslandStage extends Component{
    static readonly CELL_TAPPED='cell-tapped';
    static readonly SCREEN_FIT='screen-fit';
    @property(Node) gameObjects:Node|null=null;
    @property(Node) cellAnchors:Node|null=null;
    @property gridDebug=false;
    @property enableCellInput=true;
    @property(SpriteFrame) iceTiles: SpriteFrame | null = null;
    @property(EffectAsset) iceEffect: EffectAsset | null = null;
    private iceMaterial: Material | null = null;
    private iceSurface: Node | null = null;
    private oceanColor=new Color(6,64,139);private oceanTexture:unknown=null;
    layout!:BoardLayout;
    start():void{this.fitScreen();view.resizeWithBrowserSize(true);view.on('canvas-resize',this.fitScreen,this);}
    private fitScreen():void{const f=view.getFrameSize();view.setDesignResolutionSize(DESIGN_WIDTH,DESIGN_HEIGHT,f.height/f.width>=DESIGN_HEIGHT/DESIGN_WIDTH?ResolutionPolicy.FIXED_WIDTH:ResolutionPolicy.FIXED_HEIGHT);this.drawOcean();this.node.emit(IslandStage.SCREEN_FIT);}
    hudPlacement():{top:number;bottom:number}{
        const visible=view.getVisibleSize(),origin=view.getVisibleOrigin();let top=0,bottom=0,capsuleBottom=0;
        try{const safe=sys.getSafeAreaRect(false);top=Math.max(0,origin.y+visible.height-safe.y-safe.height);bottom=Math.max(0,safe.y-origin.y);}catch{}
        const wx=(globalThis as any).wx;
        if(wx)try{
            const info=wx.getWindowInfo?.()??wx.getSystemInfoSync?.();
            if(info?.windowHeight){const scale=visible.height/info.windowHeight;
                if(info.safeArea){top=info.safeArea.top*scale;bottom=Math.max(0,info.windowHeight-info.safeArea.bottom)*scale;}
                // Mini Game / DevTools versions may omit the capsule API.
                // Reserve its row below the status bar in that case.
                let capsule:any;try{capsule=wx.getMenuButtonBoundingClientRect?.();}catch{}
                const edge=capsule?.height>0&&Number.isFinite(capsule.bottom)?capsule.bottom+4:(info.safeArea?.top??info.statusBarHeight??0)+40;
                capsuleBottom=edge*scale;
            }
        }catch{}
        return hudOffsets(visible.height,{top,bottom,capsuleBottom});
    }
    private oceanFrames:SpriteFrame[]=[];
    private drawOcean():void{
        let n=this.node.getChildByName('ExtendedOcean');if(!n){n=new Node('ExtendedOcean');n.layer=this.node.layer;n.setParent(this.node);n.addComponent(UITransform);n.addComponent(Graphics);}n.setSiblingIndex(0);
        const g=n.getComponent(Graphics)!,v=view.getVisibleSize(),w=Math.max(v.width,540),h=Math.max(v.height,960);g.clear();g.fillColor=this.oceanColor;g.rect(-w/2-10,-h/2-10,w+20,h+20);g.fill();
        const source=this.node.getChildByName('BaseArt')!.getComponent(Sprite)!.spriteFrame!;
        if(this.oceanTexture!==source.texture){this.oceanTexture=source.texture;for(const frame of this.oceanFrames)frame.destroy();this.oceanFrames=[];for(const child of [...n.children]){child.removeFromParent();child.destroy();}}
        for(let i=0;i<2;i++){
            let band=n.getChildByName('OceanExtension'+i);if(!band){band=new Node('OceanExtension'+i);band.layer=n.layer;band.setParent(n);band.addComponent(UITransform);const sp=band.addComponent(Sprite);sp.sizeMode=Sprite.SizeMode.CUSTOM;
                const f=new SpriteFrame();f.texture=source.texture;const height=24;f.rect=new Rect(0,i?source.texture.height-height:0,source.texture.width,height);f.originalSize=new Size(source.texture.width,height);f.offset=new Vec2();f.packable=false;this.oceanFrames.push(f);sp.spriteFrame=f;band.setScale(1,-1,1);
            }
            const boundary=i?-465:480,extra=Math.max(0,h/2-Math.abs(boundary));band.active=extra>0;band.getComponent(UITransform)!.setContentSize(540,extra+1);band.setPosition(0,boundary+(i?-1:1)*extra/2);
        }
    }
    get backgroundFrame():SpriteFrame{return this.node.getChildByName('BaseArt')!.getComponent(Sprite)!.spriteFrame!;}
    setScene(frame:SpriteFrame,ocean:readonly[number,number,number]):void{
        this.node.getChildByName('BaseArt')!.getComponent(Sprite)!.spriteFrame=frame;this.oceanColor=new Color(...ocean);this.drawOcean();if(this.layout)this.updateIceSurface();
    }
    onEnable():void{this.node.on(Node.EventType.TOUCH_END,this.touch,this);}
    onDisable():void{this.node.off(Node.EventType.TOUCH_END,this.touch,this);}
    configure(rows:number,cols:number,skin:SkinDefinition):void{
        this.layout=new BoardLayout(rows,cols,skin);
        const art=this.node.getChildByName('BaseArt')!;art.active=true;art.setSiblingIndex(1);art.setPosition(skin.background.width/2-270,480-skin.background.top-skin.background.height/2);
        art.getComponent(Sprite)!.sizeMode=Sprite.SizeMode.CUSTOM;art.getComponent(Sprite)!.color=Color.WHITE;art.getComponent(UITransform)!.setContentSize(skin.background.width,skin.background.height);
        if(this.cellAnchors){for(const n of [...this.cellAnchors.children]){n.removeFromParent();n.destroy();}for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const n=new Node(`R${r}_C${c}`);n.setParent(this.cellAnchors);n.setPosition(this.cellToLocal(r,c));}}
        this.updateIceSurface();
        this.gameObjects!.setSiblingIndex(3);
    }

    private updateIceSurface(): void {
        if (!this.iceTiles || !this.iceEffect) throw new Error('Missing reference ice art');
        if (!this.iceSurface) {
            const surface = new Node('ReferenceIceSurface');
            surface.layer = this.node.layer;
            surface.setParent(this.node);
            surface.setSiblingIndex(2);
            surface.addComponent(UITransform);
            const sprite = surface.addComponent(Sprite);
            sprite.sizeMode = Sprite.SizeMode.CUSTOM;
            sprite.spriteFrame = this.iceTiles;
            const material = new Material();
            material.initialize({ effectAsset: this.iceEffect });
            sprite.customMaterial = material;
            this.iceMaterial = material;
            this.iceSurface = surface;
        }

        const { rows, cols, skin } = this.layout;
        const b = skin.board;
        const left = Math.min(b.topLeft, b.bottomLeft);
        const right = Math.max(b.topRight, b.bottomRight);
        const width = right - left, height = b.bottom - b.top;
        this.iceSurface.getComponent(UITransform)!.setContentSize(width, height);
        this.iceSurface.setPosition((left + right - DESIGN_WIDTH) / 2,
            (DESIGN_HEIGHT - b.top - b.bottom) / 2);
        this.iceMaterial!.setProperty('edgeX', new Vec4(
            (b.topLeft - left) / width, (b.topRight - left) / width,
            (b.bottomLeft - left) / width, (b.bottomRight - left) / width));
        this.iceMaterial!.setProperty('gridSize', new Vec4(cols, rows, width, height));
        const plate = this.node.getChildByName('BaseArt')!.getComponent(Sprite)!.spriteFrame!;
        this.iceMaterial!.setProperty('shorePlate', plate.texture);
        this.iceMaterial!.setProperty('plateRect', new Vec4(
            left / skin.background.width, (b.top - skin.background.top) / skin.background.height,
            width / skin.background.width, height / skin.background.height));
    }

    onDestroy(): void {
        view.off('canvas-resize',this.fitScreen,this);for(const f of this.oceanFrames)f.destroy();this.iceMaterial?.destroy();
    }
    cellToLocal(row:number,col:number,feet=false):Vec3{const p=this.layout.cell(row,col),size=this.layout.cellSize(row);return new Vec3(p.x-270,480-p.y-(feet?size.height*.22:0));}
    sortGameObjects():void{[...this.gameObjects!.children].sort((a,b)=>b.position.y-a.position.y).forEach((n,i)=>n.setSiblingIndex(i));}
    private touch(e:EventTouch):void{if(!this.enableCellInput||!this.layout)return;const p=e.getUILocation(),local=this.node.getComponent(UITransform)!.convertToNodeSpaceAR(new Vec3(p.x,p.y));const cell=this.layout.hit({x:local.x+270,y:480-local.y});if(cell)this.node.emit(IslandStage.CELL_TAPPED,cell);}
}
