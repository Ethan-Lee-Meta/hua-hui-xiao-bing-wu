/** A light, non-interactive snowfall over the original scene, including wide screens. */
import {_decorator,Component,Graphics,Color,view} from 'cc';
const{ccclass}=_decorator;
interface Flake{x:number;y:number;radius:number;speed:number;phase:number;crystal:boolean;color:Color}
@ccclass('Snowfall')
export class Snowfall extends Component{
    private flakes:Flake[]=[];private graphics!:Graphics;private width=0;private height=0;private time=0;
    get count():number{return this.flakes.length;}
    onLoad():void{this.graphics=this.node.addComponent(Graphics);this.resize();}
    private resize():void{
        const size=view.getVisibleSize(),width=Math.max(540,size.width),height=Math.max(960,size.height);
        if(width===this.width&&height===this.height)return;
        this.width=width;this.height=height;const count=Math.min(130,Math.round(width*height/8000));
        this.flakes=Array.from({length:count},()=>({x:(Math.random()-.5)*width,y:(Math.random()-.5)*height,radius:1+Math.random()*1.7,speed:18+Math.random()*29,phase:Math.random()*Math.PI*2,crystal:Math.random()<.18,color:new Color(245,253,255,80+Math.round(Math.random()*100))}));
    }
    update(dt:number):void{
        this.resize();this.time+=dt;const g=this.graphics;g.clear();
        for(const f of this.flakes){
            f.y-=f.speed*Math.min(dt,.08);f.x+=Math.sin(this.time*.65+f.phase)*7*Math.min(dt,.08);
            if(f.y<-this.height/2-8){f.y=this.height/2+8;f.x=(Math.random()-.5)*this.width;}
            if(f.x>this.width/2+8)f.x=-this.width/2-8;if(f.x<-this.width/2-8)f.x=this.width/2+8;
            g.fillColor=f.color;g.strokeColor=f.color;
            if(f.crystal){g.lineWidth=1;for(let i=0;i<3;i++){const angle=i*Math.PI/3,dx=Math.cos(angle)*f.radius*1.8,dy=Math.sin(angle)*f.radius*1.8;g.moveTo(f.x-dx,f.y-dy);g.lineTo(f.x+dx,f.y+dy);}g.stroke();}
            else{g.circle(f.x,f.y,f.radius);g.fill();}
        }
    }
}
