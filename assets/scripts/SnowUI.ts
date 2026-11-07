import {Node,Graphics,Color,Label,LabelOutline,UITransform,EventTouch,tween,Vec3} from 'cc';
import {GameAudio} from './GameAudio';
import {uiNode} from './ElementAtlas';
export const INK=new Color(27,80,116),WHITE=new Color(249,255,255);
export function snowText(parent:Node,name:string,text:string,x:number,y:number,width:number,size:number,light=false):Label{
 const n=uiNode(name,parent,width,Math.max(40,size*1.6));n.setPosition(x,y);const l=n.addComponent(Label);l.string=text;l.fontSize=size;l.lineHeight=size*1.4;l.isBold=true;l.fontFamily='PingFang SC';l.color=light?WHITE:INK;l.horizontalAlign=Label.HorizontalAlign.CENTER;l.verticalAlign=Label.VerticalAlign.CENTER;l.overflow=Label.Overflow.SHRINK;
 const o=n.addComponent(LabelOutline);o.color=light?new Color(25,80,128,220):new Color(255,255,255,220);o.width=light?2:1;return l;
}
export function snowPlate(n:Node,w:number,h:number,gold=false):Graphics{
 const g=n.addComponent(Graphics),r=Math.min(22,h*.34),left=-w/2,bottom=-h/2;
 g.fillColor=new Color(24,96,153,85);g.roundRect(left-2,bottom-7,w+4,h,r);g.fill();
 g.fillColor=gold?new Color(202,133,49):new Color(66,148,193);g.roundRect(left,bottom-4,w,h,r);g.fill();
 g.fillColor=gold?new Color(255,207,105):new Color(170,225,242);g.strokeColor=gold?new Color(255,243,186):new Color(234,255,255);g.lineWidth=2;g.roundRect(left,bottom,w,h,r);g.fill();g.stroke();
 g.fillColor=gold?new Color(255,230,160):new Color(217,247,253);g.roundRect(left+4,2,w-8,h/2-5,Math.min(12,r));g.fill();
 g.fillColor=WHITE;g.roundRect(left+7,h/2-8,w-14,10,5);g.fill();
 g.circle(left+17,h/2-8,5);g.circle(w/2-25,h/2-8,7);g.fill();
 g.strokeColor=new Color(255,255,255,200);g.lineWidth=1.5;g.moveTo(left+10,bottom+14);g.lineTo(left+17,bottom+20);g.moveTo(w/2-18,0);g.lineTo(w/2-9,7);g.stroke();return g;
}
export function snowButton(parent:Node,name:string,text:string,x:number,y:number,w:number,h:number,action:()=>void,gold=false):Node{
 const n=uiNode(name,parent,w,h);n.setPosition(x,y);snowPlate(n,w,h,gold);snowText(n,name+'Text',text,0,-1,w-16,w<80?16:19);
 n.on(Node.EventType.TOUCH_START,(e:EventTouch)=>{e.propagationStopped=true;n.setScale(.95,.95,1);});
 n.on(Node.EventType.TOUCH_CANCEL,()=>n.setScale(1,1,1));
 n.on(Node.EventType.TOUCH_END,(e:EventTouch)=>{e.propagationStopped=true;n.setScale(1,1,1);GameAudio.current?.button(name);action();});return n;
}
export function star(g:Graphics,x:number,y:number,r:number):void{for(let j=0;j<10;j++){const a=Math.PI/2+j*Math.PI/5,d=j%2?r*.43:r;if(!j)g.moveTo(x+Math.cos(a)*d,y+Math.sin(a)*d);else g.lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d);}g.close();g.fill();}
export function pop(n:Node):void{n.setScale(.82,.82,1);tween(n).to(.28,{scale:new Vec3(1,1,1)},{easing:'backOut'}).start();}
