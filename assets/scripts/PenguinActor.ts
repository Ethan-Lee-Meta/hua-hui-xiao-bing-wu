import {_decorator,Component,Texture2D,Node,Graphics,Color,Label,UITransform,SpriteFrame,Rect,Size,Vec2} from 'cc';
import {EDITOR} from 'cc/env';
import {actorFrame,makeFrame,PenguinAction,setImage,uiNode} from './ElementAtlas';
import {DIRECTIONS,Direction} from './PuzzleRules';
import {OUTFITS,OutfitId} from './Appearance';
import {INTEGRATED_OUTFITS} from './IntegratedOutfitData';
import {COSTUME_RECTS} from './CostumeAtlasData';
import {Motion,durationFor} from './PenguinPersonality';
const {ccclass,property,executeInEditMode}=_decorator;
@ccclass('PenguinActor')
@executeInEditMode
export class PenguinActor extends Component {
    @property(Texture2D) atlas:Texture2D|null=null;
    @property(Texture2D) costumeAtlas:Texture2D|null=null;
    @property(Texture2D) integratedAtlas:Texture2D|null=null;
    @property({range:[0,3,1]}) directionIndex=0;
    @property displayWidth=39;
    @property scarf=false;
    outfit:OutfitId='classic';
    private body:Node|null=null;private costume:Node|null=null;
    private fx:Graphics|null=null;private bubble:Label|null=null;
    private integratedFrames:Record<string,SpriteFrame[]>={};
    private frames:SpriteFrame[]=[];private costumeFrames:SpriteFrame[]=[];
    private elapsed=Math.random()*10;private actionTime=0;private selected=false;
    private motionTime=0;private motionDuration=0;private peer={x:0,y:0};private secondary=false;
    motion:Motion|null=null;action:PenguinAction='idle';
    get direction():Direction{return DIRECTIONS[this.directionIndex]??'south';}
    onLoad():void{this.build();}
    build():void{
        if(!this.atlas||this.body)return;
        this.frames=Array.from({length:12},(_,i)=>makeFrame(this.atlas!,'penguins',i));
        const shadow=uiNode('ContactShadow',this.node),g=shadow.addComponent(Graphics);
        g.fillColor=new Color(13,63,104,65);g.ellipse(0,0,this.displayWidth*.4,this.displayWidth*.09);g.fill();
        this.body=uiNode('Body',this.node);this.costume=uiNode('Costume',this.body);
        if(this.costumeAtlas)this.costumeFrames=COSTUME_RECTS.map(b=>{
            const f=new SpriteFrame();f.texture=this.costumeAtlas!;f.rect=new Rect(...b as [number,number,number,number]);
            f.originalSize=new Size(b[2],b[3]);f.offset=new Vec2();f.packable=false;return f;
        });
        if(this.integratedAtlas)for(const [id,definition] of Object.entries(INTEGRATED_OUTFITS)){
            this.integratedFrames[id]=definition.rects.map(b=>{
                const f=new SpriteFrame();f.texture=this.integratedAtlas!;f.rect=new Rect(...b as [number,number,number,number]);
                f.originalSize=new Size(b[2],b[3]);f.offset=new Vec2();f.packable=false;return f;
            });
        }
        this.fx=uiNode('MotionEffects',this.node).addComponent(Graphics);
        this.bubble=uiNode('Expression',this.node,65,35).addComponent(Label);
        this.bubble.string='';this.bubble.node.active=false;
        this.bubble.fontSize=this.displayWidth*.38;this.bubble.lineHeight=this.displayWidth*.5;
        this.bubble.color=new Color(216,249,255);this.bubble.horizontalAlign=Label.HorizontalAlign.CENTER;
        const tr=this.node.getComponent(UITransform)!;tr.setContentSize(this.displayWidth*1.1,this.displayWidth*1.3);tr.setAnchorPoint(.5,.12);
        if(this.scarf&&this.outfit==='classic')this.outfit='scarf';this.refresh();
    }
    setOutfit(id:OutfitId):void{this.outfit=id;this.refresh();}
    setDirection(d:Direction):void{this.directionIndex=DIRECTIONS.indexOf(d);this.refresh();}
    setSelected(value:boolean):void{this.selected=value;}
    cancelMotion():void{this.motion=null;this.motionTime=0;if(this.body){this.body.setPosition(0,0);this.body.setScale(1,1);this.body.angle=0;}if(this.bubble){this.bubble.string='';this.bubble.node.active=false;}this.refresh();}
    performMotion(motion:Motion,peer={x:0,y:0},secondary=false):void{
        this.action='idle';this.motion=motion;this.motionTime=0;this.motionDuration=durationFor(motion);this.peer=peer;this.secondary=secondary;this.refresh();
    }
    play(action:PenguinAction):void{this.cancelMotion();this.action=action;this.actionTime=0;this.refresh();}
    private refresh():void{
        if(!this.body||!this.frames.length)return;
        let action=this.action;
        if(this.motion==='doze')action='sleep';
        if(this.motion==='flap'||this.motion==='greet'||this.motion==='startle'||this.motion==='cheer'||this.motion==='highFive')action=this.direction==='south'?'happy':'idle';
        // Collision emotion does not force a back-facing penguin to face the player.
        const index=(action==='bump'&&this.direction!=='south')?this.directionIndex:actorFrame(this.direction,action);
        // These outfits are complete dressed sprites: no separate clothing node or anchor.
        const complete=this.integratedFrames[this.outfit];
        if(complete){
            const dressed=complete[index],width=this.displayWidth*dressed.rect.width/INTEGRATED_OUTFITS[this.outfit].normalHeight;
            setImage(this.body,dressed,width);if(this.costume)this.costume.active=false;return;
        }
        const frame=this.frames[index],scale=this.atlas!.width/1448;
        const w=this.displayWidth*frame.rect.width/(291*scale),h=w*frame.rect.height/frame.rect.width;
        setImage(this.body,frame,w);
        const row=OUTFITS.find(o=>o.id===this.outfit)!.row;
        if(!this.costume)return;this.costume.active=row>=0&&this.costumeFrames.length>0;if(!this.costume.active)return;
        const belly=action==='slide'||action==='enter'||action==='sleep';
        const d=action==='sleep'?3:this.directionIndex,profile=d===1||d===3,sign=d===1?1:-1;
        const f=this.costumeFrames[row*4+d];
        // Anchors are measured from the opaque frame's feet, never the atlas cell.
        // Keep headwear above the eyes; ear cups straddle the silhouette.
        const standing=[
            [profile?.72:.80, .08, .62], // scarf: neck, with a hanging tail
            [profile?.76:.81, .77, .62], // beanie: brim above eye line
            [profile?.82:.88, .32, 1],
            [.38, .87, 1],              // ribbon: rests on crown
            [profile?.64:.98, .47, .60], // earmuffs: outside cheeks
            [.58, .82, 1],
        ][row];
        let cw=w*standing[0],cy=h*standing[1],cx=0,heightScale=standing[2];
        if(row===0&&d===2)cy=h*.28;
        if(row===4&&profile)cx=-sign*w*.12;
        if(row===3)cx=profile?sign*w*.08:w*.14;
        if(belly){
            // Side slides put the head near the leading end of the wide sprite.
            const head=profile?.60:.78;
            cw*=head;cx=profile?sign*w*.18:0;
            cy=h*([.22,.76,.35,.86,.40,.82][row]);
            if(row===3)cx+=profile?sign*w*.025:w*.10;
        }
        let ch=cw*f.rect.height/f.rect.width*heightScale;
        if(belly&&row===0){cw=w*(profile?.29:d===2?.57:.55);cx=profile?sign*w*.16:0;cy=h*(profile?.03:d===2?.18:-.07);ch=h*(profile?.30:.25);}
        if(belly&&row===4){cw=w*(profile?.40:.72);cx=profile?sign*w*.10:0;cy=h*.36;ch=h*.62;}
        setImage(this.costume,f,cw,ch);this.costume.setPosition(cx,cy);this.costume.angle=0;
    }
    private dot(x:number,y:number,r:number,color:Color):void{this.fx!.fillColor=color;this.fx!.circle(x,y,r);this.fx!.fill();}
    update(dt:number):void{
        if(EDITOR||!this.body||!this.fx||!this.bubble)return;
        this.elapsed+=dt;this.actionTime+=dt;this.motionTime+=dt;
        const w=this.displayWidth,t=this.elapsed,m=this.motion,p=Math.min(1,this.motionTime/(this.motionDuration||1));
        let x=0,y=0,sx=1,sy=1,angle=0,words='';
        this.fx.clear();
        if(m){
            const wave=Math.sin(p*Math.PI),osc=Math.sin(p*Math.PI*6),toward=this.secondary?-1:1;
            switch(m){
                case 'blink':sy=1-Math.pow(Math.sin(p*Math.PI*2),12)*.08;break;
                case 'look':angle=Math.sin(p*Math.PI*2)*8;x=Math.sin(p*Math.PI*2)*w*.04;words=p>.4&&p<.7?'?':'';break;
                case 'shiver':x=osc*w*.045;angle=Math.sin(p*50)*3;words='❄';break;
                case 'stretch':sy=1+wave*.17;sx=1-wave*.1;break;
                case 'hop':y=Math.abs(Math.sin(p*Math.PI*2))*w*.18;sx=1-wave*.04;break;
                case 'preen':angle=wave*15;x=wave*w*.05;sy=1-wave*.07;words=p>.5?'✦':'';break;
                case 'doze':sy=1+Math.sin(p*14)*.035;words='z Z';break;
                case 'shuffle':x=osc*w*.08;angle=osc*7;break;
                case 'flap':y=Math.abs(osc)*w*.06;sx=1+osc*.06;words='♪';break;
                case 'tilt':angle=wave*-16;words=p>.35&&p<.7?'?':'';break;
                case 'sneeze':sy=1-wave*.15;angle=p<.55?-wave*8:Math.sin((p-.55)*18)*12*(1-p);words=p>.5&&p<.75?'!':'';
                    if(p>.55)for(let i=0;i<3;i++)this.dot(w*(.25+(p-.55)*1.2),w*(.65+i*.10),w*.025,new Color(231,251,255));break;
                case 'balance':angle=Math.sin(p*Math.PI*4)*13*wave;x=-Math.sin(p*Math.PI*4)*w*.07;sy=1+wave*.06;break;
                case 'bow':sy=1-wave*.23;sx=1+wave*.08;y=-wave*w*.015;words=p>.65?'♪':'';break;
                case 'wiggle':x=Math.sin(p*25)*w*.055;angle=Math.sin(p*25)*5;sy=1-wave*.06;break;
                case 'peek':x=Math.sin(p*Math.PI*2)*w*.13;sy=1-wave*.12;angle=-Math.sin(p*Math.PI*2)*10;words=p>.7?'?':'';break;
                case 'cheer':y=Math.abs(Math.sin(p*Math.PI*3))*w*.23;sx=1+wave*.05;words='♫';break;
                case 'highFive':x=this.peer.x*wave*.17;y=this.peer.y*wave*.17+wave*w*.12;angle=-toward*wave*12;
                    if(p>.35&&p<.65){words='✦';this.dot(this.peer.x*.5,w*.75+this.peer.y*.5,w*.055,new Color(255,225,123));}break;
                case 'mirror':angle=osc*12*toward;x=osc*w*.065*toward;sy=1+Math.sin(p*12)*.06;words=p>.6?'♪':'';break;
                case 'whisper':x=this.peer.x*wave*.19;y=this.peer.y*wave*.19;sy=1-wave*(this.secondary?.03:.12);angle=wave*(this.secondary?-6:12);words=this.secondary?(p>.5?'!':'?'):'…';break;
                case 'passFish':angle=toward*wave*9;sy=1-wave*.05;
                    if(!this.secondary&&p>.2&&p<.85){const q=(p-.2)/.65,fx=this.peer.x*q,fy=w*.5+this.peer.y*q+Math.sin(q*Math.PI)*w*.25;
                        this.fx.fillColor=new Color(119,220,242);this.fx.ellipse(fx,fy,w*.11,w*.05);this.fx.fill();this.fx.moveTo(fx-w*.08,fy);this.fx.lineTo(fx-w*.18,fy+w*.07);this.fx.lineTo(fx-w*.18,fy-w*.07);this.fx.close();this.fx.fill();}words=this.secondary&&p>.8?'♡':'';break;
                case 'leanAway':x=-this.peer.x*wave*.10;y=-this.peer.y*wave*.10;angle=-toward*wave*13;words=this.secondary?'?':'…';break;
                case 'dance':x=Math.sin(p*12)*w*.10*toward;y=Math.abs(Math.sin(p*12))*w*.12;angle=Math.sin(p*12)*10;words='♫';break;
                case 'rubberBounce':x=-this.peer.x*Math.sin(p*15)*(1-p)*.16;sy=1-Math.sin(p*15)*(1-p)*.20;sx=1+Math.sin(p*15)*(1-p)*.12;break;
                case 'stumble':angle=toward*Math.sin(p*Math.PI)*24;x=-this.peer.x*wave*.10;y=Math.abs(Math.sin(p*9))*w*.08*(1-p);words=p<.5?'!':'';break;
                case 'checkFriend':angle=wave*(this.secondary?-8:10);x=this.peer.x*wave*.08;sy=1-wave*.08;words=p<.5?(this.secondary?'…':'?'):'♡';break;
                case 'brushOff':angle=Math.sin(p*24)*7*wave;sx=1-wave*.06;words=p>.75?'✦':'';
                    for(let i=0;i<4;i++)this.dot((i%2?1:-1)*w*(.25+p*.30),w*(.7-i*.14)*(1-p*.5),w*.025,new Color(235,254,255,Math.round((1-p)*230)));break;
                case 'greet':angle=osc*8;y=Math.abs(osc)*w*.04;words=this.secondary?'♪':'♡';break;
                case 'lookTogether':angle=(this.peer.x>=0?1:-1)*wave*9;words=this.secondary?'!':'?';break;
                case 'nudge':x=this.peer.x*wave*.12;y=this.peer.y*wave*.12;angle=toward*wave*7;break;
                case 'cuddle':x=this.peer.x*wave*.16;y=this.peer.y*wave*.16;angle=(this.peer.x>=0?1:-1)*wave*7;words='♡';break;
                case 'snowball':angle=toward*wave*12;y=this.secondary&&p>.6?Math.sin((p-.6)*Math.PI/.4)*w*.12:0;
                    if(!this.secondary&&p>.25&&p<.8){const q=(p-.25)/.55;this.dot(this.peer.x*q,w*.65+this.peer.y*q+Math.sin(q*Math.PI)*w*.65,w*.09,Color.WHITE);}break;
                case 'playful':x=osc*w*.055;angle=osc*12*toward;y=Math.abs(osc)*w*.04;words=this.secondary?'!':'♪';break;
                case 'recoil':x=-this.peer.x*wave*.12;y=-this.peer.y*wave*.12;sy=1-wave*.14;break;
                case 'dizzy':angle=Math.sin(p*22)*8*(1-p);words='☆';for(let i=0;i<3;i++)this.dot(Math.cos(p*9+i*2.1)*w*.45,w*1.05+Math.sin(p*9+i*2.1)*w*.1,w*.035,new Color(255,219,93));break;
                case 'startle':y=wave*w*.24;sy=1+wave*.08;words='!';break;
                case 'snowShake':x=osc*w*.06;angle=osc*6;for(let i=0;i<5;i++)this.dot(Math.cos(i*1.4)*w*p*.6,w*.45+Math.sin(i*1.4)*w*p*.6,w*.025,new Color(235,254,255,Math.round((1-p)*255)));break;
                case 'grumpy':angle=Math.sin(p*13)*8;sy=1-wave*.08;words='…';break;
                case 'apology':sy=1-wave*.15;angle=wave*11;words=this.secondary?'♡':'汗';break;
            }
            if(m==='blink'&&this.direction!=='north'&&p>.18&&p<.32){
                this.fx.strokeColor=new Color(20,35,56);this.fx.lineWidth=w*.045;
                for(const ex of this.direction==='south'?[-.14,.14]:[this.direction==='east'?.19:-.19]){this.fx.moveTo(w*(ex-.05),w*.68);this.fx.lineTo(w*(ex+.05),w*.68);}this.fx.stroke();
            }
            if(p>=1)this.cancelMotion();
        }else if(this.action==='idle'){sx=1+Math.sin(t*2.3)*.008;sy=1+Math.sin(t*2.3)*.014;}
        else if(this.action==='start'){sx=1.12;sy=.84;if(this.actionTime>.18)this.play('slide');}
        else if(this.action==='slide'||this.action==='enter'){y=Math.sin(t*19)*w*.018;angle=Math.sin(t*12)*1.4;}
        else if(this.action==='brake'){angle=Math.sin(this.actionTime*30)*8*Math.max(0,1-this.actionTime/.4);if(this.actionTime>.42)this.play('idle');}
        else if(this.action==='bump'){x=Math.sin(this.actionTime*45)*w*.06;if(this.actionTime>.7)this.play('idle');}
        else if(this.action==='sleep'){sy=1+Math.sin(t*2)*.025;words='z Z';}
        else if(this.action==='happy'){y=Math.abs(Math.sin(this.actionTime*9))*w*.15;if(this.actionTime>1)this.play('idle');}
        this.body.setPosition(x,y);this.body.setScale(sx,sy);this.body.angle=angle;
        this.bubble.string=words;this.bubble.node.active=words.length>0;this.bubble.node.setPosition(w*.3,w*1.25+Math.sin(t*2)*2);
        if(this.selected){const pulse=1+Math.sin(t*6)*.1;this.fx.fillColor=new Color(255,230,112,65);this.fx.ellipse(0,0,w*.72*pulse,w*.23*pulse);this.fx.fill();this.fx.strokeColor=new Color(255,238,151,255);this.fx.lineWidth=3;this.fx.ellipse(0,0,w*.64*pulse,w*.19*pulse);this.fx.stroke();}
        if(this.action==='slide'||this.action==='enter'){
            const [dr,dc]=this.direction==='south'?[1,0]:this.direction==='north'?[-1,0]:this.direction==='east'?[0,1]:[0,-1];
            this.fx.strokeColor=new Color(225,253,255,180);this.fx.lineWidth=1.3;
            for(let i=0;i<4;i++){const q=(t*25+i*7)%20,a=-dc*(w*.5+q)+dr*(i-1.5)*3,b=dr*(w*.3+q)+dc*(i-1.5)*3;this.fx.moveTo(a,b);this.fx.lineTo(a-dc*8,b+dr*8);}this.fx.stroke();
        }
    }
    onDestroy():void{for(const f of [...this.frames,...this.costumeFrames,...Object.values(this.integratedFrames).flat()])f.destroy();}
}
