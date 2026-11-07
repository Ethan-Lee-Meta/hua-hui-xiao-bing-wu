/** Physical, readable ice mechanisms. The original board surface is untouched. */
import {Color,Graphics,Node,Texture2D,Label} from 'cc';
import {Mechanism,PuzzleState,DELTA,Direction} from './PuzzleModel';
import {gateOpen,platePressed} from './RoutingRules';
import {TerrainActor} from './TerrainActor';
import {uiNode} from './ElementAtlas';
import {BoardLayout} from './BoardLayout';
const LINKS=[new Color(255,201,76),new Color(99,225,232),new Color(214,163,255)];
const NAMES=['星光','雪花','月牙'];
export function mechanismName(id:string):string{return NAMES[(Number(id.replace(/\D/g,''))-1+NAMES.length)%NAMES.length];}
const accent=(id:string):Color=>LINKS[(Number(id.replace(/\D/g,''))-1+LINKS.length)%LINKS.length];
function arrow(g:Graphics,x:number,y:number,dx:number,dy:number,size:number):void{g.moveTo(x,y);g.lineTo(x-dx*size-dy*size*.58,y-dy*size+dx*size*.58);g.lineTo(x-dx*size+dy*size*.58,y-dy*size-dx*size*.58);g.close();g.fill();}
function glyph(g:Graphics,id:string,x:number,y:number,r:number):void{
 const i=(Number(id.replace(/\D/g,''))-1+3)%3;
 if(i===0){for(let j=0;j<10;j++){const a=Math.PI/2+j*Math.PI/5,rr=j%2?r*.45:r;const xx=x+Math.cos(a)*rr,yy=y+Math.sin(a)*rr;j?g.lineTo(xx,yy):g.moveTo(xx,yy);}g.close();g.fill();}
 else if(i===1){g.lineWidth=1.8;for(let j=0;j<3;j++){const a=j*Math.PI/3;g.moveTo(x-Math.cos(a)*r,y-Math.sin(a)*r);g.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);}g.stroke();}
 else{g.moveTo(x,y+r);g.lineTo(x+r*.8,y);g.lineTo(x,y-r);g.lineTo(x-r*.8,y);g.close();g.fill();}
}
export function drawMechanism(node:Node,m:Mechanism,state:PuzzleState,width:number,height:number,terrain:Texture2D|null):void{
 const g=node.addComponent(Graphics),w=Math.min(width,height)*.94,r=w*.46,c=accent(m.id);
 g.fillColor=new Color(7,65,105,80);g.ellipse(0,-7,r*1.08,r*.63);g.fill();
 if(m.kind==='junction'){
  g.fillColor=new Color(31,101,171);g.circle(0,-3,r);g.fill();g.fillColor=new Color(109,192,241);g.strokeColor=new Color(229,253,255);g.lineWidth=2;g.circle(0,0,r);g.fill();g.stroke();
  g.fillColor=new Color(62,143,218);g.circle(0,0,r*.78);g.fill();g.fillColor=new Color(190,237,255,125);g.ellipse(-r*.1,r*.48,r*.61,r*.2);g.fill();
  g.lineWidth=Math.max(3,w*.075);g.strokeColor=Color.WHITE;g.fillColor=Color.WHITE;const k=r*.66;
  if(m.orientation===0){g.moveTo(0,-k);g.lineTo(0,k);g.stroke();arrow(g,0,k,0,1,5);arrow(g,0,-k,0,-1,5);}
  else{g.moveTo(-k,0);g.lineTo(k,0);g.stroke();arrow(g,k,0,1,0,5);arrow(g,-k,0,-1,0,5);}
  // Clockwise rotation handle is visible beyond the blue disc.
  g.strokeColor=new Color(217,251,255);g.lineWidth=2.2;g.moveTo(r*.92,-r*.55);g.bezierCurveTo(r*1.35,-r*.25,r*1.27,r*.25,r*.94,r*.57);g.stroke();g.fillColor=Color.WHITE;arrow(g,r*.94,r*.57,-.65,.75,5);
  g.fillColor=c;g.strokeColor=c;glyph(g,m.id,-r*.79,r*.72,4.2);
 }else if(m.kind==='plate'){
  const on=platePressed(state,m.id),pw=w*.92,ph=w*.6;
  if(on){g.fillColor=new Color(c.r,c.g,c.b,85);g.ellipse(0,-2,pw*.72,ph*.86);g.fill();}
  g.fillColor=new Color(151,99,35);g.roundRect(-pw/2,-ph/2-4,pw,ph,6);g.fill();g.fillColor=on?c:new Color(232,185,78);g.strokeColor=new Color(255,244,194);g.lineWidth=2;g.roundRect(-pw/2,-ph/2,pw,ph,6);g.fill();g.stroke();
  g.fillColor=on?new Color(255,239,169):new Color(178,225,243);g.roundRect(-pw*.35,-ph*.32,pw*.7,ph*.64,4);g.fill();g.strokeColor=Color.WHITE;g.lineWidth=1.5;g.roundRect(-pw*.35,-ph*.32,pw*.7,ph*.64,4);g.stroke();g.fillColor=new Color(37,115,163);g.strokeColor=g.fillColor;glyph(g,m.id,0,0,w*.15);
 }else{
  const on=gateOpen(state,m),base=-height*.25,top=base+height*.76,span=w*.84;
  // Clear arch with chunky translucent ice posts; open gates retain their arch.
  g.strokeColor=new Color(31,105,171);g.lineWidth=9;g.moveTo(-span/2,base);g.lineTo(-span/2,top-8);g.bezierCurveTo(-span/2,top+4,span/2,top+4,span/2,top-8);g.lineTo(span/2,base);g.stroke();
  g.strokeColor=new Color(169,230,255);g.lineWidth=5;g.moveTo(-span/2,base);g.lineTo(-span/2,top-8);g.bezierCurveTo(-span/2,top+4,span/2,top+4,span/2,top-8);g.lineTo(span/2,base);g.stroke();g.strokeColor=new Color(244,255,255);g.lineWidth=1.8;g.moveTo(-span/2+1,top-7);g.bezierCurveTo(-span*.4,top+2,span*.4,top+2,span/2-1,top-7);g.stroke();
  if(!on){g.fillColor=new Color(101,185,233,235);g.roundRect(-span*.37,base+1,span*.74,top-base-6,3);g.fill();g.lineWidth=2;g.strokeColor=new Color(232,253,255);for(let i=-1;i<=1;i++){g.moveTo(i*span*.22,base+3);g.lineTo(i*span*.22,top-7);}g.stroke();}
  else{g.fillColor=new Color(c.r,c.g,c.b,48);g.ellipse(0,base+2,span*.66,9);g.fill();g.strokeColor=c;g.lineWidth=2;g.moveTo(-span*.25,base+6);g.lineTo(0,base+11);g.lineTo(span*.25,base+6);g.stroke();}
  for(const side of [-1,1]){const post=uiNode('IcePost',node);post.setPosition(side*span/2,base-2);const art=post.addComponent(TerrainActor);art.atlas=terrain;art.kindIndex=4;art.displayWidth=w*.26;art.refresh();}
  g.fillColor=c;g.strokeColor=c;glyph(g,m.plates[0],0,top+8,4.8);
 }
}
export function drawConnections(g:Graphics,state:PuzzleState,layout:BoardLayout,time:number):void{
 g.clear();
 const local=(m:Mechanism)=>{const p=layout.cell(m.row,m.col);return{x:p.x-270,y:480-p.y};};
 for(const gate of state.mechanisms??[]){if(gate.kind!=='gate')continue;for(const id of gate.plates){
  const plate=state.mechanisms?.find(m=>m.id===id);if(!plate)continue;const a=local(plate),b=local(gate),s=layout.cellSize(plate.row),c=accent(id),on=platePressed(state,id),x=a.x-s.width*.48,y=b.y+s.height*.44;
  const points=[a,{x,y:a.y},{x,y},{x:b.x,y},b];g.lineWidth=on?3.8:3;g.strokeColor=on?new Color(c.r,c.g,c.b,255):new Color(Math.round(c.r*.68),Math.round(c.g*.65),Math.round(c.b*.57),225);
  let distance=on?(time*18)%14:0;for(let i=1;i<points.length;i++){const p=points[i-1],q=points[i],dx=q.x-p.x,dy=q.y-p.y,length=Math.hypot(dx,dy);if(!length)continue;const ux=dx/length,uy=dy/length;for(let d=-distance;d<length;d+=14){const from=Math.max(0,d),to=Math.min(length,d+8);if(to<=from)continue;g.moveTo(p.x+ux*from,p.y+uy*from);g.lineTo(p.x+ux*to,p.y+uy*to);}distance=(distance+length)%14;}g.stroke();
  g.fillColor=c;g.strokeColor=c;glyph(g,id,x,(a.y+y)/2,4.5);
 }}
}
