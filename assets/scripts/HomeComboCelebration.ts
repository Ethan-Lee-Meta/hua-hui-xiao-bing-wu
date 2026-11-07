import {_decorator,Component,Node,Graphics,Color,UIOpacity,tween,Tween,Vec3} from 'cc';
import {uiNode} from './ElementAtlas';import {snowText,star} from './SnowUI';import {GameAudio} from './GameAudio';
const{ccclass}=_decorator;
@ccclass('HomeComboCelebration')
export class HomeComboCelebration extends Component{
    readonly events:number[]=[];suppressed:()=>boolean=()=>false;
    private pending=0;private pendingRun=0;private latestRun=-1;private shown=new Map<number,number>();private at=new Vec3();private time=0;private showAfter=0;private nextBurst=0;
    offer(count:number,at:Vec3,run:number):void{
        if(count<3||run<this.latestRun||count<=(this.shown.get(run)??0))return;
        this.latestRun=run;if(!this.pending||run>this.pendingRun||count>=this.pending){this.pending=count;this.pendingRun=run;this.at=at.clone();}this.showAfter=this.time+.10;
    }
    reset():void{this.pending=0;this.nextBurst=0;this.latestRun=-1;this.shown.clear();this.clearVisuals();this.events.length=0;}
    private clearVisuals():void{
        for(const child of [...this.node.children]){
            this.stop(child);child.removeFromParent();child.destroy();
        }
    }
    private stop(n:Node):void{Tween.stopAllByTarget(n);const opacity=n.getComponent(UIOpacity);if(opacity)Tween.stopAllByTarget(opacity);for(const child of n.children)this.stop(child);}
    update(dt:number):void{
        this.time+=dt;
        if(this.suppressed()){
            this.pending=0;
            if(this.node.children.length)this.clearVisuals();
            return;
        }
        if(!this.pending||this.time<this.showAfter||this.time<this.nextBurst)return;
        const count=this.pending;
        this.shown.set(this.pendingRun,count);this.pending=0;this.nextBurst=this.time+.75;
        this.burst(count);
    }
    private burst(count:number):void{
        this.events.push(count);if(this.events.length>30)this.events.shift();GameAudio.current?.play('combo',false,count);
        const old=this.node.getChildByName('ComboBadge');if(old){this.stop(old);old.removeFromParent();old.destroy();}
        const badge=uiNode('ComboBadge',this.node,152,38);badge.setPosition(0,328);const g=badge.addComponent(Graphics);g.fillColor=new Color(15,83,129,225);g.strokeColor=new Color(255,220,115);g.lineWidth=2;g.roundRect(-76,-19,152,38,14);g.fill();g.stroke();
        const label=snowText(badge,'ComboText',`${count} 连归！`,0,0,146,24,true);label.color=new Color(255,231,142);const opacity=badge.addComponent(UIOpacity);badge.setScale(.75,.75,1);tween(badge).to(.16,{scale:new Vec3(1.08,1.08,1)}).to(.12,{scale:new Vec3(1,1,1)}).start();tween(opacity).delay(.72).to(.28,{opacity:0}).call(()=>badge.destroy()).start();
        const colors=[new Color(255,218,98),new Color(167,245,255),new Color(255,175,193),Color.WHITE];
        for(let i=0;i<18;i++){
            const n=uiNode('ComboSpark',this.node),paint=n.addComponent(Graphics),angle=i*Math.PI*2/18,radius=35+Math.random()*35;paint.fillColor=colors[i%colors.length];star(paint,0,0,3+Math.random()*3);n.setPosition(this.at.x,this.at.y+24);
            const alpha=n.addComponent(UIOpacity);tween(n).to(.40,{position:new Vec3(this.at.x+Math.cos(angle)*radius,this.at.y+24+Math.sin(angle)*radius+16)}).by(.35,{position:new Vec3(0,-18,0)}).start();tween(alpha).delay(.3).to(.45,{opacity:0}).call(()=>n.destroy()).start();
        }
    }
    onDestroy():void{this.reset();}
}
