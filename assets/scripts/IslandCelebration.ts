import {_decorator,Component,Node,Graphics,Color,UIOpacity,Tween,tween,Vec3,EventTouch,BlockInputEvents} from 'cc';
import {GameAudio} from './GameAudio';
import {uiNode} from './ElementAtlas';
import {snowButton,snowPlate,snowText,star,pop} from './SnowUI';
import {PenguinActor} from './PenguinActor';
import {DIRECTIONS} from './PuzzleRules';
const{ccclass}=_decorator;
@ccclass('IslandCelebration')
export class IslandCelebration extends Component{
 activeModal=false;phase='none';private elapsed=0;private particles:Graphics|null=null;private token=0;
 victoryStyle='';private previousStyle='';private dancers:PenguinActor[]=[];private danceTime=0;private motionCycle=-1;
 reset():void{this.token++;this.unscheduleAllCallbacks();for(const n of this.node.children.slice()){this.stopTree(n);n.removeFromParent();n.destroy();}this.activeModal=false;this.phase='none';this.particles=null;this.dancers=[];this.danceTime=0;this.motionCycle=-1;this.victoryStyle='';}
 private stopTree(n:Node):void{Tween.stopAllByTarget(n);const o=n.getComponent(UIOpacity);if(o)Tween.stopAllByTarget(o);for(const c of n.children)this.stopTree(c);}
 private veil():Node{const n=uiNode('ModalVeil',this.node,2200,2600);n.addComponent(BlockInputEvents);const g=n.addComponent(Graphics);g.fillColor=new Color(43,112,163,105);g.rect(-1100,-1300,2200,2600);g.fill();this.activeModal=true;return n;}
 arrival(name:string,number:number,withSound=true):void{
  this.reset();if(withSound)GameAudio.current?.play('level');this.phase='arrival';const n=uiNode('Arrival',this.node,350,68);n.setPosition(0,330);snowPlate(n,350,68);snowText(n,'ArrivalText',`第 ${number} 站 · ${name}`,0,0,320,22);pop(n);const o=n.addComponent(UIOpacity);
  tween(o).delay(.65).to(.25,{opacity:0}).call(()=>{if(n.isValid)n.destroy();if(this.phase==='arrival')this.phase='none';}).start();
 }
 win(milestone:boolean,total:number,moves:number,birds:(parent:Node)=>PenguinActor[],next:()=>void,replay:()=>void,levels:()=>void):void{
  this.reset();GameAudio.current?.victory();this.phase='fireworks';this.elapsed=0;this.veil();this.particles=uiNode('SnowFireworks',this.node).addComponent(Graphics);
  const choices=['spin','dance','cheer'].filter(s=>s!==this.previousStyle);this.victoryStyle=choices[Math.floor(Math.random()*choices.length)];this.previousStyle=this.victoryStyle;
  const troupe=uiNode('VictoryPenguins',this.node);troupe.setPosition(0,55);this.dancers=birds(troupe);
  const title=snowText(this.node,'Congratulations','太棒了，全员到家！',0,290,460,30,true).node;pop(title);
  const audioToken=this.token;this.scheduleOnce(()=>{if(audioToken===this.token)GameAudio.current?.play('spark');},.74);
  const token=this.token;this.scheduleOnce(()=>{if(token!==this.token)return;this.phase='result';
   const card=uiNode('VictoryCard',this.node,428,458);card.setPosition(0,-12);snowPlate(card,428,458);pop(card);
   const g=uiNode('Medallion',card).addComponent(Graphics);g.fillColor=new Color(255,230,145);g.circle(0,127,61);g.fill();g.fillColor=new Color(255,247,208);star(g,0,171,17);g.fillColor=Color.WHITE;g.ellipse(0,69,96,14);g.fill();troupe.setParent(card);troupe.setPosition(0,71);
   snowText(card,'VictoryTitle',milestone?'新的冰场，继续出发！':'恭喜！又点亮一份温暖',0,20,385,25);
   snowText(card,'VictorySummary',`${total} 位伙伴到家  ·  ${moves} 次调度`,0,-20,350,17);
   snowText(card,'VictoryNote',milestone?'后面的冰场会不断变化，旅程继续':'下一座冰场，还有伙伴等着你',0,-56,370,15);
   let pressed=false;const once=(fn:()=>void)=>()=>{if(pressed)return;pressed=true;this.reset();fn();};
   snowButton(card,'VictoryNext','下一关  ›',0,-120,300,62,once(next),true);
   snowButton(card,'VictoryReplay','再玩一次',-100,-191,165,44,once(replay));snowButton(card,'VictoryLevels','选择关卡',100,-191,165,44,once(levels));
  },1.05);
 }
 confirmRestart(confirm:()=>void):void{
  this.reset();GameAudio.current?.play('open');this.phase='confirm';this.veil();const c=uiNode('RestartCard',this.node,420,240);snowPlate(c,420,240);pop(c);
  snowText(c,'RestartTitle','让伙伴重新排好队？',0,61,380,25);snowText(c,'RestartNote','这一关会从头开始',0,15,350,17);
  snowButton(c,'CancelRestart','继续游戏',-96,-62,170,52,()=>this.reset());snowButton(c,'ConfirmRestart','重新出发',96,-62,170,52,()=>{this.reset();confirm();},true);
 }
 confirmReward(name:string,watch:()=>void):void{
  this.reset();this.phase='reward-confirm';this.veil();const c=uiNode('RewardCard',this.node,438,276);snowPlate(c,438,276);pop(c);
  snowText(c,'RewardTitle','解锁「'+name+'」',0,82,400,23);
  const note=snowText(c,'RewardNote','完整观看视频，本机永久解锁\n也可以继续免费游玩',0,20,398,17);
  const cancel=snowButton(c,'CancelReward','先不看',-100,-82,170,52,()=>this.reset());
  let pressed=false;const play=snowButton(c,'WatchReward','看视频解锁',100,-82,186,52,()=>{
   if(pressed)return;pressed=true;play.active=false;cancel.active=false;note.string='正在打开视频…';this.phase='reward-playing';watch();
  },true);
 }
 update(dt:number):void{
  if(this.dancers.length){
   this.danceTime+=Math.min(dt,.05);const t=this.danceTime,cycle=Math.floor(t/1.45);
   for(let i=0;i<this.dancers.length;i++){
    const bird=this.dancers[i];if(!bird.isValid)continue;
    if(this.victoryStyle==='spin'){
     bird.setDirection(DIRECTIONS[(Math.floor(t/.17)+i*2)%4]);bird.node.setPosition((i-1)*69,Math.sin(t*6+i)*7);
    }else{
     if(cycle!==this.motionCycle)bird.performMotion(this.victoryStyle==='dance'?'dance':'cheer',{x:i===0?1:-1,y:0},i%2===1);
     bird.node.setPosition((i-1)*69,this.victoryStyle==='cheer'?Math.abs(Math.sin(t*5+i*.6))*20:0);
    }
   }this.motionCycle=cycle;
  }
  if(!this.particles)return;this.elapsed+=Math.min(dt,.05);const g=this.particles;g.clear();const colors=[new Color(255,225,118),new Color(170,249,255),new Color(255,187,199),Color.WHITE];
  for(let k=0;k<5;k++){const t=this.elapsed-k*.24,cx=[-165,152,-70,90,0][k],cy=[165,215,300,335,240][k];if(t<0)continue;
   if(t<.6){const y=-440+(cy+440)*(1-Math.pow(1-t/.6,2));g.strokeColor=colors[k%4];g.lineWidth=3;g.moveTo(cx,y-36);g.lineTo(cx,y);g.stroke();g.fillColor=Color.WHITE;star(g,cx,y,5);}
   else if(t<2.3){const q=(t-.6)/1.7;for(let i=0;i<15;i++){const a=i*Math.PI*2/15+k,r=25+q*115,c=colors[(i+k)%4];g.fillColor=new Color(c.r,c.g,c.b,Math.round((1-q)*240));star(g,cx+Math.cos(a)*r,cy+Math.sin(a)*r-q*q*55,3+(i%3));}}
  }
  if(this.elapsed>3.4){this.particles.node.destroy();this.particles=null;}
 }
 onDestroy():void{this.reset();}
}
