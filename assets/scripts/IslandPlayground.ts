import {_decorator,Component,Node,Texture2D,JsonAsset,Graphics,Color,Label,LabelOutline,UITransform,EventTouch,tween,Tween,Vec3,UIOpacity,sys,game,Game,SpriteFrame,resources} from 'cc';
import {GameAudio} from './GameAudio';
import {AD_CLOUD,AD_LOCAL,AD_SOURCE} from './AdSettings';
import {RewardedAds,CosmeticAccess,AdPlacement,weChatAdPlatform,localAdPlatform} from './RewardedAds';
import {createJourneyLevel,journeyId,journeyIndex,journeyFrontier,restoreJourney} from './EndlessJourney';
import {Snowfall} from './Snowfall';
import {HomeCombo} from './HomeCombo';
import {HomeComboCelebration} from './HomeComboCelebration';
import {SCENE_THEMES,SceneThemeId,validSceneTheme} from './SceneThemes';
import {snowButton,snowPlate,snowText,star,pop} from './SnowUI';
import {IslandCelebration} from './IslandCelebration';
import {IslandStage} from './IslandStage';
import {SkinDefinition,validateSkin} from './BoardLayout';
import {uiNode,setImage} from './ElementAtlas';
import {PenguinActor} from './PenguinActor';
import {IglooActor} from './IglooActor';
import {TerrainActor} from './TerrainActor';
import {Catalog,PuzzleState,Action,Direction,DIRECTIONS,DELTA,Cell,TurnResult,won,transition,stateKey,validateCatalog} from './PuzzleRules';
import {PuzzleSession} from './PuzzleSession';
import type {SearchResult} from './PuzzleSolver';
import {gateOpen,platePressed} from './RoutingRules';
import {drawMechanism,drawConnections,mechanismName} from './MechanismArt';
import {OUTFITS,OutfitChoice,validOutfit,outfitFor} from './Appearance';
import {PersonalityDirector,Performance} from './PenguinPersonality';
const{ccclass,property}=_decorator;
const DIR:Record<Direction,string>={north:'上',east:'右',south:'下',west:'左'};
const ACCENTS=[new Color(255,204,84),new Color(111,177,255),new Color(255,120,147),new Color(129,219,175)];
@ccclass('IslandPlayground')
export class IslandPlayground extends Component{
    @property(Texture2D) penguinAtlas:Texture2D|null=null;
    @property(Texture2D) iglooAtlas:Texture2D|null=null;
    @property(Texture2D) costumeAtlas:Texture2D|null=null;
    @property(Texture2D) integratedAtlas:Texture2D|null=null;
    @property(Texture2D) terrainAtlas:Texture2D|null=null;
    @property(JsonAsset) levelCatalog:JsonAsset|null=null;
    @property(JsonAsset) skinConfig:JsonAsset|null=null;
    @property(Node) panel:Node|null=null;
    private sound!:GameAudio;
    private ads!:RewardedAds;private cosmetics!:CosmeticAccess;private cosmeticMenu:AdPlacement|null=null;private cosmeticNotice='';
    private personality=new PersonalityDirector();private outfit:OutfitChoice='classic';private suspended=false;
    private stage!:IslandStage;private catalog!:Catalog;private skin!:SkinDefinition;
    session!:PuzzleSession;private index=0;private epoch=0;private busy=false;
    private flights=new Map<string,{turns:Array<{turn:TurnResult;combo:number;comboRun:number}>;token:number}>();private settledHomes=new Set<string>();
    private homeCombo=new HomeCombo();private comboFx!:HomeComboCelebration;
    private themeId:SceneThemeId='ice-day';private sceneFrames=new Map<SceneThemeId,SpriteFrame>();private sceneTicket=0;private sceneLoading=false;
    private plateGuideActive=false;private plateGuideSeen=false;private snowfall!:Snowfall;private statusBanner!:Node;
    private actors=new Map<string,PenguinActor>();private obstacles=new Map<string,Node>();private houses=new Map<Direction,IglooActor>();
    private routeLayer!:Node;private mechanismLayer!:Node;private mechanismNodes=new Map<string,Node>();
    private interactionLog:Performance[]=[];private connectionGraphics:Graphics|null=null;private shownMechanisms:PuzzleState|null=null;private mechanismTime=0;private controlsKey='';
    private homeLayer!:Node;private fxLayer!:Node;private menu!:Node;
    private houseShapes:Partial<Record<Direction,number>>={};
    private presentation!:IslandCelebration;private hintTarget='';private feedbackSerial=0;
    private hintRecoverySteps=0;private hintSearching=false;
    private status='';private statusLabel!:Label;private levelLabel!:Label;private scoreLabel!:Label;private nextButton!:Node;
    private completed=new Set<string>();private endlessCompleted=0;private journeySeed=0;private hintTier=0;private hintKey='';private flushed=0;
    start():void{
        try{
            const soundNode=new Node('GameAudio');soundNode.setParent(this.node);this.sound=soundNode.addComponent(GameAudio);
            this.stage=this.getComponent(IslandStage)!;this.catalog=validateCatalog(this.levelCatalog?.json);this.skin=this.skinConfig!.json as SkinDefinition;validateSkin(this.skin);
            if(!this.penguinAtlas||!this.iglooAtlas||!this.terrainAtlas||!this.panel)throw Error('Missing art bindings');
            this.mechanismLayer=uiNode('IceMechanisms',this.node);this.homeLayer=uiNode('DynamicIgloos',this.node);this.fxLayer=uiNode('Feedback',this.node);this.makeHUD();this.snowfall=uiNode('Snowfall',this.panel!).addComponent(Snowfall);this.comboFx=uiNode('ComboCelebrations',this.panel!).addComponent(HomeComboCelebration);this.comboFx.suppressed=()=>!!this.menu?.active||!!this.presentation?.activeModal||this.suspended;this.sceneFrames.set('ice-day',this.stage.backgroundFrame);
            try{const saved=sys.localStorage.getItem('ice.outfit.v14');if(saved&&(saved==='mixed'||OUTFITS.some(o=>o.id===saved)))this.outfit=validOutfit(saved);this.plateGuideSeen=sys.localStorage.getItem('ice.guide.plate.v14')==='seen';this.themeId=validSceneTheme(sys.localStorage.getItem('ice.scene.v15'));}catch{}
            this.cosmetics=new CosmeticAccess(sys.localStorage,new Set([...OUTFITS.map(o=>'outfit:'+o.id),'outfit:mixed',...SCENE_THEMES.map(t=>'scene:'+t.id)]),['outfit:classic','scene:ice-day','outfit:'+this.outfit,'scene:'+this.themeId]);
            const wx=(globalThis as any).wx,adPlatform=AD_SOURCE==='cloud'?weChatAdPlatform(wx,AD_CLOUD):localAdPlatform(wx,AD_LOCAL,AD_CLOUD.appId);
            this.ads=new RewardedAds(adPlatform,AD_CLOUD.appId,()=>this.refreshAdBadges(),value=>this.sound.setAdSuspended(value));void this.ads.refresh();
            try{const saved=JSON.parse(sys.localStorage.getItem('ice.igloo-shapes.v6')||'{}');for(const d of DIRECTIONS)if(Number.isInteger(saved[d])&&saved[d]>=0&&saved[d]<3)this.houseShapes[d]=saved[d];}catch{}
            game.on(Game.EVENT_HIDE,this.onHide,this);game.on(Game.EVENT_SHOW,this.onShow,this);
            let saved:unknown;try{saved=JSON.parse(sys.localStorage.getItem('ice.progress.routing.v13')||'{}');}catch{}
            const progress=restoreJourney(this.catalog.levels,saved);this.completed=progress.completed;this.endlessCompleted=progress.extra;this.journeySeed=progress.seed;
            const presentationNode=uiNode('Presentation',this.panel!);this.presentation=presentationNode.addComponent(IslandCelebration);
            this.node.on(IslandStage.CELL_TAPPED,this.cellTapped,this);this.node.on(IslandStage.SCREEN_FIT,this.layoutHUD,this);this.layoutHUD();this.loadIndex(progress.index);this.installInspection();this.applySceneTheme(this.themeId,false,()=>{this.sound.enterIsland();(globalThis as any).__islandReady?.();});
        }catch(error){(globalThis as any).__islandLoadFailed?.(String(error));const n=uiNode('LoadError',this.node,490,200);const l=n.addComponent(Label);l.string='关卡加载失败\n'+String(error);l.fontSize=18;l.color=Color.WHITE;}
    }
    onDestroy():void{this.ads?.destroy();game.off(Game.EVENT_HIDE,this.onHide,this);game.off(Game.EVENT_SHOW,this.onShow,this);this.node.off(IslandStage.CELL_TAPPED,this.cellTapped,this);this.node.off(IslandStage.SCREEN_FIT,this.layoutHUD,this);this.cancelAnimation();this.persist();}
    private cancelAnimation():void{this.unscheduleAllCallbacks();this.homeCombo.reset();this.comboFx?.reset();this.sound?.stopScene();this.presentation?.reset();this.clearHint();this.feedbackSerial++;this.stopAmbient();this.epoch++;this.flights.clear();this.busy=false;for(const a of Array.from(this.actors.values())){Tween.stopAllByTarget(a.node);const o=a.node.getComponent(UIOpacity);if(o)Tween.stopAllByTarget(o);}for(const n of this.obstacles.values())Tween.stopAllByTarget(n);}
    private stopTree(n:Node):void{Tween.stopAllByTarget(n);const opacity=n.getComponent(UIOpacity);if(opacity)Tween.stopAllByTarget(opacity);for(const child of n.children)this.stopTree(child);}
    private clear(parent:Node):void{for(const n of [...parent.children]){this.stopTree(n);n.removeFromParent();n.destroy();}}
    loadLevelId(id:string):void{const i=journeyIndex(id,this.catalog.levels);if(i<0)throw Error('Unknown level '+id);this.loadIndex(i);}
    private unlockedIndex():number{return journeyFrontier(this.catalog.levels,this.completed,this.endlessCompleted);}
    private loadIndex(i:number):void{
        // Check every entry point before cancelling flights or changing a save.
        if(!Number.isSafeInteger(i)||i<0||i>this.unlockedIndex())return;
        if(this.session){if(!won(this.session.state))this.session.record('leave');this.persist();}
        this.cancelAnimation();this.sound.board(i);this.personality.reset();this.index=i;this.session=new PuzzleSession(this.catalog.levels[i]??createJourneyLevel(this.catalog.levels,i-this.catalog.levels.length,this.journeySeed));this.flushed=0;this.hintTier=0;this.hintKey='';this.plateGuideActive=false;
        this.stage.configure(this.session.state.rows,this.session.state.cols,this.skin);this.mechanismLayer.setSiblingIndex(this.stage.gameObjects!.getSiblingIndex());this.homeLayer.setSiblingIndex(this.stage.gameObjects!.getSiblingIndex()+1);this.fxLayer.setSiblingIndex(this.homeLayer.getSiblingIndex()+1);
        if(this.menu)this.menu.active=false;this.status='';this.renderState();this.showFirstPlateGuide();this.persist();this.presentation?.arrival(this.session.level.name,this.index+1);
    }
    private renderState():void{
        this.clear(this.stage.gameObjects!);this.clear(this.homeLayer);this.clear(this.fxLayer);this.actors.clear();this.obstacles.clear();this.houses.clear();this.renderMechanisms();
        const s=this.session.state;this.settledHomes=new Set(s.penguins.filter(p=>p.home).map(p=>p.id));
        for(const o of s.obstacles){const n=uiNode(o.id,this.stage.gameObjects!);n.setPosition(this.stage.cellToLocal(o.row,o.col,true));const size=this.stage.layout.cellSize(o.row),a=n.addComponent(TerrainActor);a.atlas=this.terrainAtlas;a.kindIndex={ice:4,rock:5,crate:6}[o.kind];a.displayWidth=Math.min(size.width,size.height)*this.skin.obstacleScale;a.refresh();this.obstacles.set(o.id,n);if(o.kind==='ice'&&(o.hp??1)>1){const badge=uiNode('IceStrength',n,30,22);badge.setPosition(0,a.displayWidth*.6);const l=badge.addComponent(Label);l.string='◆'.repeat(o.hp!);l.fontSize=9;l.color=new Color(255,255,255);}}
        for(const p of s.penguins.filter(p=>!p.home)){
            const n=uiNode(p.id,this.stage.gameObjects!),size=this.stage.layout.cellSize(p.row);n.setPosition(this.stage.cellToLocal(p.row,p.col,true));const a=n.addComponent(PenguinActor);a.atlas=this.penguinAtlas;a.displayWidth=Math.min(size.width,size.height)*this.skin.penguinScale;a.directionIndex=DIRECTIONS.indexOf(p.direction);a.costumeAtlas=this.costumeAtlas;a.integratedAtlas=this.integratedAtlas;a.outfit=outfitFor(this.outfit,p.id,this.session.level.id);a.build();this.actors.set(p.id,a);
            this.directionBadge(n,p.direction,a.displayWidth);
            this.bindPenguinInput(p.id,n);
        }
        for(const d of DIRECTIONS){const spot=this.skin.houses[d],n=uiNode('Igloo_'+d,this.homeLayer);n.setPosition(spot.x-270,480-spot.y);const h=n.addComponent(IglooActor);h.atlas=this.iglooAtlas;h.displayWidth=spot.width;h.shapeIndex=this.houseShapes[d]??this.skin.houseShape;h.accent=ACCENTS[DIRECTIONS.indexOf(d)];h.residents=s.penguins.filter(p=>p.home&&!s.waiting?.includes(p.id)&&(s.mode==='ice-routing'?p.exit:(p.den??p.exit))===d).length;h.stateIndex=h.residents===0?0:h.residents===1?2:3;h.build();this.houses.set(d,h);n.on(Node.EventType.TOUCH_END,(e:EventTouch)=>{e.propagationStopped=true;this.cycleHouse(d);},this);}
        this.stage.sortGameObjects();this.refreshHUD();if(this.plateGuideActive)this.drawPlateGuide();
    }
    private cycleHouse(direction:Direction):void{
        if(this.busy||this.menu?.active||this.presentation?.activeModal)return;
        const house=this.houses.get(direction);if(!house)return;
        this.sound.unlock();this.sound.play('house');const shape=(house.shapeIndex+1)%3;this.houseShapes[direction]=shape;house.setShape(shape);
        try{sys.localStorage.setItem('ice.igloo-shapes.v6',JSON.stringify(this.houseShapes));}catch{}
    }
    private directionBadge(parent:Node,d:Direction,width:number):void{
        const n=uiNode('FacingDirection',parent),g=n.addComponent(Graphics);n.setPosition(0,-6);const [dr,dc]=DELTA[d],x=dc,y=-dr,k=Math.min(7,width*.3);
        g.strokeColor=new Color(42,112,161,230);g.fillColor=new Color(255,250,216);g.lineWidth=1.2;
        g.moveTo(x*k,y*k);g.lineTo(-x*2-y*4,-y*2+x*4);g.lineTo(-x*2-y*1.7,-y*2+x*1.7);g.lineTo(-x*k-y*1.7,-y*k+x*1.7);g.lineTo(-x*k+y*1.7,-y*k-x*1.7);g.lineTo(-x*2+y*1.7,-y*2-x*1.7);g.lineTo(-x*2+y*4,-y*2-x*4);g.close();g.fill();g.stroke();
    }
    private bindPenguinInput(id:string,n:Node):void{
        let held=false;const preview=():void=>{held=true;this.preview(id);};
        n.on(Node.EventType.TOUCH_START,()=>{held=false;if(!this.flights.has(id))this.scheduleOnce(preview,.38);},this);
        n.on(Node.EventType.TOUCH_CANCEL,()=>this.unschedule(preview),this);
        n.on(Node.EventType.TOUCH_MOVE,()=>this.unschedule(preview),this);
        n.on(Node.EventType.TOUCH_END,(e:EventTouch)=>{e.propagationStopped=true;this.unschedule(preview);if(!held)this.perform({type:'tap',id});},this);
    }
    private disablePenguinInput(n:Node):void{for(const type of [Node.EventType.TOUCH_START,Node.EventType.TOUCH_END,Node.EventType.TOUCH_MOVE,Node.EventType.TOUCH_CANCEL])n.off(type);}
    private cellTapped(c:Cell):void{
        if(this.menu?.active||this.presentation?.activeModal)return;
        const p=this.session.state.penguins.find(p=>!p.home&&p.row===c.row&&p.col===c.col);
        if(p){this.perform({type:'tap',id:p.id});return;}
        const m=this.session.state.mechanisms?.find(m=>m.kind==='junction'&&m.row===c.row&&m.col===c.col);if(m)this.perform({type:'switch',id:m.id});
    }
    perform(action:Action):void{
        if(this.menu?.active||this.presentation?.activeModal||won(this.session.state))return;
        this.sound.unlock();this.clearHint();this.stopAmbient();const before=this.session.state,turn=this.session.act(action),combo=this.homeCombo.accept(turn.changed,!!turn.exit);
        if(!turn.changed){
            if(action.type==='tap'&&!this.flights.has(action.id)){this.collisionReaction(action.id);this.blockedFeedback(action.id);}
            this.flashStatus(turn.reason==='gate'?'先让伙伴踩住金色踏板，打开冰门':turn.reason==='junction'?'点击蓝色圆盘，切换横纵通行':'前面还有伙伴，先帮它让开');this.persist();return;
        }
        // Model occupancy and gates change on acceptance, independently of sprite arrival.
        if(before.mechanisms?.some(m=>m.kind==='gate'&&gateOpen(before,m)&&!gateOpen(turn.state,m)))this.sound.play('gate_close');
        this.hintTier=0;this.status='';this.renderMechanisms();this.refreshHUD();this.persist();
        if(action.type==='switch'){
            this.sound.play('junction');const n=this.mechanismNodes.get(action.id);if(n){n.setScale(.8,.8,1);tween(n).to(.18,{scale:new Vec3(1,1,1)}).start();}this.flashStatus('路口已切换，其他伙伴也可以出发');return;
        }
        if(action.type!=='tap')return;
        const actor=this.actors.get(action.id);if(!actor)return;
        if(turn.exit)this.disablePenguinInput(actor.node);
        if(turn.reason==='plate'){this.dismissPlateGuide();this.sound.play('seat');this.flashStatus('踏板点亮、冰门打开，先让过门的伙伴走');}
        else if(turn.reason==='gate')this.flashStatus('先停在门前，沿虚线找金色踏板');
        else if(turn.reason==='junction')this.flashStatus('先停在路口前，切换横纵通行后再走');
        const current=this.flights.get(action.id),wasMoving=this.busy;
        if(current)current.turns.push({turn,combo,comboRun:this.homeCombo.run});
        else this.flights.set(action.id,{turns:[{turn,combo,comboRun:this.homeCombo.run}],token:this.epoch});
        this.busy=true;this.sound.play('depart');if(!wasMoving)this.sound.startSlide();
        if(!current)this.runFlight(action.id);
    }
    /** Each penguin owns its animation queue. Finishing one never redraws other actors. */
    private runFlight(id:string):void{
        const flight=this.flights.get(id),actor=this.actors.get(id);if(!flight||!actor)return;
        const task=flight.turns[0],turn=task.turn,token=flight.token;
        const valid=():boolean=>token===this.epoch&&this.flights.get(id)===flight&&actor.node.isValid;
        const badge=actor.node.getChildByName('FacingDirection');if(badge)badge.active=false;
        const done=():void=>{if(valid())this.finishFlight(id,task.turn,task.combo,task.comboRun);};
        const arrive=():void=>{
            if(!valid())return;
            if(turn.exit){
                const house=this.houses.get(turn.exit)!;house.setState(1);actor.play('enter');
                const opacity=actor.node.getComponent(UIOpacity)??actor.node.addComponent(UIOpacity);tween(opacity).to(.26,{opacity:0}).start();
                tween(actor.node).to(.3,{position:house.entrancePosition(),scale:new Vec3(.3,.3,1)}).call(done).start();
            }else{actor.play(turn.reason==='plate'||turn.reason==='stop'?'brake':'bump');if(turn.reason==='junction'||turn.reason==='gate')this.sound.play('brake');this.scheduleOnce(done,.10);}
        };
        const step=(i:number):void=>{
            if(!valid())return;if(i>=turn.path.length){arrive();return;}
            actor.play('slide');const cell=turn.path[i];
            tween(actor.node).to(.065,{position:this.stage.cellToLocal(cell.row,cell.col,true)}).call(()=>step(i+1)).start();
        };
        actor.play('start');tween(actor.node).delay(.045).call(()=>step(0)).start();
    }
    private finishFlight(id:string,turn:TurnResult,combo:number,comboRun:number):void{
        const flight=this.flights.get(id),actor=this.actors.get(id);if(!flight||flight.token!==this.epoch||!actor)return;
        flight.turns.shift();
        if(turn.exit){
            this.settledHomes.add(id);this.actors.delete(id);actor.node.removeFromParent();actor.node.destroy();
            const house=this.houses.get(turn.exit)!;house.residents=this.session.state.penguins.filter(p=>p.home&&p.exit===turn.exit&&this.settledHomes.has(p.id)).length;house.setState(house.residents>1?3:2);
            if(!(won(this.session.state)&&this.flights.size===1)){
                if(combo>=3)this.comboFx.offer(combo,house.node.position,comboRun);else this.sound.play('home');
            }
        }
        if(flight.turns.length){this.runFlight(id);return;}
        this.flights.delete(id);this.busy=this.flights.size>0;if(!this.busy)this.sound.stopSlide();
        if(!turn.exit){const badge=actor.node.getChildByName('FacingDirection');if(badge)badge.active=true;actor.play('idle');if(turn.reason==='stop')this.collisionReaction(id);}
        this.refreshHUD();this.persist();
        if(won(this.session.state)&&!this.busy){if(this.index<this.catalog.levels.length)this.completed.add(this.session.level.id);else if(this.index===this.catalog.levels.length+this.endlessCompleted)this.endlessCompleted++;this.persist();this.celebrate();return;}
    }
    private renderMechanisms():void{
        this.clear(this.mechanismLayer);this.mechanismNodes.clear();this.shownMechanisms=this.session.state;
        this.connectionGraphics=uiNode('MechanismLinks',this.mechanismLayer).addComponent(Graphics);
        drawConnections(this.connectionGraphics,this.shownMechanisms,this.stage.layout,this.mechanismTime);
        for(const m of this.shownMechanisms.mechanisms??[]){const size=this.stage.layout.cellSize(m.row),n=uiNode('Mechanism_'+m.id,this.mechanismLayer,size.width,size.height);n.setPosition(this.stage.cellToLocal(m.row,m.col));drawMechanism(n,m,this.shownMechanisms,size.width,size.height,this.terrainAtlas);if(m.kind==='junction')n.on(Node.EventType.TOUCH_END,(e:EventTouch)=>{e.propagationStopped=true;this.perform({type:'switch',id:m.id});},this);this.mechanismNodes.set(m.id,n);}
    }
    private preview(id:string):void{
        if(this.flights.has(id)||this.menu?.active||this.presentation?.activeModal||won(this.session.state))return;
        this.clearHint();this.stopAmbient();const p=this.session.state.penguins.find(p=>p.id===id&&!p.home);if(!p)return;
        const t=this.session.state.penguins.length?this.previewTurn(id):null;if(!t)return;this.hintTarget=id;this.actors.get(id)?.setSelected(true);
        const n=uiNode('RoutePreview',this.fxLayer),g=n.addComponent(Graphics);const accent=ACCENTS[DIRECTIONS.indexOf(p.direction)];g.strokeColor=new Color(accent.r,accent.g,accent.b,215);g.lineWidth=3.2;
        const start=this.stage.cellToLocal(p.row,p.col);g.moveTo(start.x,start.y);for(const c of t.path){const point=this.stage.cellToLocal(c.row,c.col);g.lineTo(point.x,point.y);}g.stroke();
        for(const c of t.path){const point=this.stage.cellToLocal(c.row,c.col);g.fillColor=new Color(255,255,255,190);g.circle(point.x,point.y,2.1);g.fill();}
        if(t.exit){const house=this.houses.get(t.exit)!;g.strokeColor=accent;g.circle(house.node.position.x,house.node.position.y+20,18);g.stroke();}
        const description=t.exit?'会沿朝向进入'+DIR[t.exit]+'方冰屋':({plate:'会停在踏板上，保持对应冰门开启',gate:'会停在冰门前，先让伙伴压住踏板',junction:'会停在路口前，切换横纵通行后再走',stop:'会停在伙伴或障碍前，给其他方向让路',blocked:'前方被挡住了，先让伙伴让路'} as Record<string,string>)[t.reason]??'查看滑行路线';
        this.status=description;this.refreshHUD();
    }
    private previewTurn(id:string):TurnResult{return transition(this.session.state,{type:'tap',id});}
    private iceFeedback(id:string):void{const n=this.obstacles.get(id);if(!n)return;for(let i=0;i<7;i++){const dot=uiNode('IceSpark',this.fxLayer);dot.setPosition(n.position);const g=dot.addComponent(Graphics);g.fillColor=new Color(220,254,255);g.circle(0,0,2+i%2);g.fill();const op=dot.addComponent(UIOpacity),angle=i*Math.PI*2/7;tween(dot).to(.25,{position:new Vec3(n.position.x+Math.cos(angle)*25,n.position.y+20+Math.sin(angle)*18)}).start();tween(op).to(.25,{opacity:0}).start();}}
    undo():void{if(!this.session.history.length){this.pulseButton('Undo');return;}this.cancelAnimation();this.session.undo();this.sound.play('undo');this.hintTier=0;this.status='';this.renderState();this.pulseButton('Undo');this.persist();}
    restart():void{this.cancelAnimation();this.sound.board(this.index);this.session.restart();this.sound.play('restart');this.hintTier=0;this.status='';this.renderState();this.persist();this.presentation?.arrival(this.session.level.name,this.index+1,false);}
    private clearHint():void{this.feedbackSerial++;this.hintTarget='';this.hintRecoverySteps=0;this.hintSearching=false;this.session?.cancelHintSearch();this.setHintButton('提示');for(const a of this.actors.values())a.setSelected(false);for(const name of ['HintBeacon','RoutePreview']){const n=this.fxLayer?.getChildByName(name);if(n){Tween.stopAllByTarget(n);n.removeFromParent();n.destroy();}}}
    private setHintButton(text:string):void{const label=this.panel?.getChildByName('Hint')?.getChildByName('HintText')?.getComponent(Label);if(label)label.string=text;}
    hint():void{
        if(this.menu?.active||this.presentation?.activeModal||won(this.session.state))return;
        if(this.hintRecoverySteps){this.cancelAnimation();const steps=this.session.recoverHint();this.renderState();this.sound.play('undo');this.session.record('hint-recovered',undefined,String(steps));this.presentHint(this.session.nextHint());this.persist();return;}
        this.clearHint();this.stopAmbient();this.status='';this.refreshHUD();
        this.presentHint(this.session.nextHint());this.persist();
    }
    private presentHint(result:SearchResult):void{
        const action=result.actions[0];this.hintSearching=result.status==='budget'&&this.session.hintSearchPending;this.hintRecoverySteps=result.recovery?.steps??0;this.setHintButton(this.hintRecoverySteps?`回退${this.hintRecoverySteps}步`:'提示');
        if(result.status==='solved'&&action?.type==='tap'){
            this.sound.play('hint');this.hintTarget=action.id;const actor=this.actors.get(action.id);if(actor){actor.setSelected(true);if(!this.flights.has(action.id))actor.play('happy');
            const beacon=uiNode('HintBeacon',this.fxLayer),g=beacon.addComponent(Graphics);beacon.setPosition(actor.node.position.x,actor.node.position.y+actor.displayWidth+15);
            g.fillColor=new Color(255,222,102);star(g,0,0,9);g.strokeColor=Color.WHITE;g.lineWidth=2;g.moveTo(-5,-14);g.lineTo(0,-20);g.lineTo(5,-14);g.stroke();
            tween(beacon).repeatForever(tween().by(.45,{position:new Vec3(0,7,0)}).by(.45,{position:new Vec3(0,-7,0)})).start();}
            const turn=transition(this.session.state,action);this.status=turn.reason==='plate'?'先让这只伙伴压住踏板，帮其他伙伴开门':turn.exit?'先让这只伙伴沿朝向回家':'先让这只伙伴向前挪，给其他方向让路';this.refreshHUD();
        }else if(result.status==='solved'&&action?.type==='switch'){this.sound.play('hint');const n=this.mechanismNodes.get(action.id);if(n){const beacon=uiNode('HintBeacon',this.fxLayer);beacon.setPosition(n.position);const g=beacon.addComponent(Graphics);g.strokeColor=new Color(255,222,102);g.lineWidth=3;g.circle(0,0,18);g.stroke();}this.pulseButton('Junction_'+action.id);this.status='点击发光的蓝色路口，切换横纵通行';this.refreshHUD();}
        else{this.sound.play(result.status==='exhausted'?'full':'tap');this.pulseButton('Hint');const cause=result.reason==='plate-unreachable'?'踏板已无人能到达':'已无通关路线';this.status=this.hintRecoverySteps?(result.status==='exhausted'?`${cause}，点“回退${this.hintRecoverySteps}步”返回可解位置`:this.hintSearching?`正在继续找路线，也可点“回退${this.hintRecoverySteps}步”`:`路线尚未确认，点“回退${this.hintRecoverySteps}步”返回可解位置`):this.hintSearching?'正在继续寻找可通关路线…':'请撤销上一步，再安排伙伴让路';this.refreshHUD();}
    }
    private flashStatus(text:string):void{const id=++this.feedbackSerial;this.status=text;this.refreshHUD();this.scheduleOnce(()=>{if(id===this.feedbackSerial){this.status='';this.refreshHUD();}},3.2);}
    private pulseButton(name:string):void{const n=this.panel!.getChildByName(name)??this.routeLayer?.getChildByName(name);if(!n)return;Tween.stopAllByTarget(n);n.setScale(1,1,1);tween(n).to(.16,{scale:new Vec3(1.12,1.12,1)}).to(.16,{scale:new Vec3(1,1,1)}).union().repeat(3).start();}
    private sparkAt(pos:Vec3):void{const n=uiNode('HomeSpark',this.fxLayer),g=n.addComponent(Graphics);n.setPosition(pos.x,pos.y+40);g.fillColor=new Color(255,231,125);for(let i=0;i<5;i++)star(g,(i-2)*17,Math.sin(i)*12,5);const o=n.addComponent(UIOpacity);tween(n).by(.7,{position:new Vec3(0,24,0)}).start();tween(o).to(.7,{opacity:0}).call(()=>n.destroy()).start();}
    private blockedFeedback(id:string):void{const p=this.session.state.penguins.find(p=>p.id===id);if(!p)return;const [dr,dc]=DELTA[p.direction];const other=this.session.state.penguins.filter(q=>!q.home&&q.id!==id&&((dr&&q.col===p.col&&(q.row-p.row)*dr>0)||(dc&&q.row===p.row&&(q.col-p.col)*dc>0))).sort((a,b)=>Math.abs(a.row-p.row)+Math.abs(a.col-p.col)-Math.abs(b.row-p.row)-Math.abs(b.col-p.col))[0];if(other&&!this.flights.has(other.id)){const actor=this.actors.get(other.id);actor?.play('bump');if(actor)this.sparkAt(actor.node.position);}}
    private celebrate():void{this.comboFx.reset();this.homeCombo.reset();this.stopAmbient();this.clearHint();this.presentation.win(this.index===this.catalog.levels.length-1,this.session.state.penguins.length,this.session.state.moves,parent=>{
        const birds:PenguinActor[]=[];for(let i=0;i<3;i++){const n=uiNode('CelebratingPenguin'+i,parent);n.setPosition((i-1)*69,0);const a=n.addComponent(PenguinActor);a.atlas=this.penguinAtlas;a.costumeAtlas=this.costumeAtlas;a.integratedAtlas=this.integratedAtlas;a.outfit=i===1?'classic':i===0?'scarf':'beanie';a.displayWidth=64;a.build();a.play('happy');birds.push(a);}return birds;
    },()=>this.loadIndex(this.index+1),()=>this.restart(),()=>this.openMenu());}
    private requestRestart():void{if(this.busy||this.presentation?.activeModal)return;if(!this.session.history.length){this.restart();return;}this.stopAmbient();this.presentation.confirmRestart(()=>this.restart());}
    private ui(name:string,x:number,y:number,w:number,h:number,parent=this.panel!):Node{const n=uiNode(name,parent,w,h);n.setPosition(x-270,480-y);return n;}
    private label(name:string,text:string,x:number,y:number,w:number,size:number,parent=this.panel!):Label{return snowText(parent,name,text,x-270,480-y,w,size,parent===this.panel);}
    private button(name:string,text:string,x:number,y:number,w:number,h:number,action:()=>void,parent=this.panel!,primary=false):Node{return snowButton(parent,name,text,x-270,480-y,w,h,action,primary);}
    private makeWardrobePreview():void{
        const button=this.button('Wardrobe','装扮',139,57,98,58,()=>this.openWardrobe()),label=button.getChildByName('WardrobeText')!.getComponent(Label)!;
        label.fontSize=11;label.lineHeight=15;label.node.setPosition(0,-21);
        const choices=OUTFITS.filter(o=>o.id!=='classic').slice();for(let i=choices.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[choices[i],choices[j]]=[choices[j],choices[i]];}
        choices.slice(0,3).forEach((outfit,i)=>{const n=uiNode('WardrobePenguin_'+i,button);n.setPosition((i-1)*28,-6);const a=n.addComponent(PenguinActor);a.atlas=this.penguinAtlas;a.costumeAtlas=this.costumeAtlas;a.integratedAtlas=this.integratedAtlas;a.displayWidth=26;a.outfit=outfit.id;a.build();});
    }
    private showFirstPlateGuide():void{
        if(this.plateGuideSeen||!this.session.state.mechanisms?.some(m=>m.kind==='plate'))return;
        this.plateGuideActive=true;this.drawPlateGuide();this.refreshHUD();
    }
    private drawPlateGuide():void{
        const old=this.fxLayer.getChildByName('PlateGuide');if(old){old.removeFromParent();old.destroy();}
        const node=uiNode('PlateGuide',this.fxLayer);
        for(const tile of this.session.state.mechanisms??[]){
            if(tile.kind!=='plate'&&tile.kind!=='gate')continue;
            const ring=uiNode('Guide_'+tile.kind,node),g=ring.addComponent(Graphics),size=this.stage.layout.cellSize(tile.row);ring.setPosition(this.stage.cellToLocal(tile.row,tile.col));g.strokeColor=new Color(255,215,78);g.lineWidth=3;g.circle(0,0,Math.min(size.width,size.height)*.58);g.stroke();
            const opacity=ring.addComponent(UIOpacity);tween(opacity).repeatForever(tween().to(.55,{opacity:95}).to(.55,{opacity:255})).start();
            if(tile.kind==='plate'){const tag=uiNode('PlateGuideTag',node,108,28);const point=this.stage.cellToLocal(tile.row,tile.col);tag.setPosition(point.x+(tile.col<this.session.state.cols/2?40:-40),point.y+35);const bg=tag.addComponent(Graphics);bg.fillColor=new Color(22,67,103,240);bg.strokeColor=new Color(255,216,86);bg.lineWidth=1.5;bg.roundRect(-54,-14,108,28,8);bg.fill();bg.stroke();const label=snowText(tag,'PlateGuideText','先踩住这里',0,0,102,14);label.color=new Color(255,230,132);}
        }
    }
    private dismissPlateGuide():void{
        if(!this.plateGuideActive)return;this.plateGuideActive=false;this.plateGuideSeen=true;
        const node=this.fxLayer.getChildByName('PlateGuide');if(node){for(const child of node.children){const opacity=child.getComponent(UIOpacity);if(opacity)Tween.stopAllByTarget(opacity);}node.removeFromParent();node.destroy();}
        try{sys.localStorage.setItem('ice.guide.plate.v14','seen');}catch{}
    }
    private makeHUD():void{
        this.panel!.setPosition(0,0);this.panel!.getComponent(UITransform)!.setAnchorPoint(.5,.5);
        this.button('ChooseLevel','关卡',48,57,66,45,()=>this.openMenu());this.makeWardrobePreview();this.label('Title','滑回小冰屋',306,49,225,26);this.label('Subtitle','四向归家 · 伙伴让行',306,80,240,11);
        this.scoreLabel=this.label('Score','',484,57,70,13);this.levelLabel=this.label('LevelName','',222,117,250,16);this.button('SceneTheme','场景',48,117,66,36,()=>this.openSceneMenu());
        this.button('MusicToggle','',392,117,82,36,()=>this.sound.toggleMusic());this.button('EffectsToggle','',485,117,82,36,()=>this.sound.toggleEffects());
        const refreshAudio=()=>{for(const [name,text] of [['MusicToggle',this.sound.musicEnabled?'音乐开':'音乐关'],['EffectsToggle',this.sound.effectsEnabled?'音效开':'音效关']])this.panel!.getChildByName(name)!.getChildByName(name+'Text')!.getComponent(Label)!.string=text;};this.sound.onPreferenceChanged(refreshAudio);refreshAudio();
        this.statusBanner=this.ui('StatusBanner',270,799,494,42);const banner=this.statusBanner.addComponent(Graphics);banner.fillColor=new Color(12,58,98,242);banner.strokeColor=new Color(255,211,95);banner.lineWidth=2;banner.roundRect(-247,-21,494,42,12);banner.fill();banner.stroke();this.statusBanner.active=false;
        this.statusLabel=this.label('Status','',270,799,478,16);this.statusLabel.color=new Color(255,230,132);this.statusLabel.lineHeight=23;const outline=this.statusLabel.getComponent(LabelOutline)!;outline.color=new Color(5,30,59);outline.width=2;
        this.routeLayer=uiNode('RouteControls',this.panel!,540,960);this.label('RouteTip','朝向就是回家方向 · 长按企鹅看路线',270,875,480,12).node.getComponent(UITransform)!.setContentSize(480,22);
        this.button('Undo','撤销',90,913,145,50,()=>this.undo());this.button('Hint','提示',270,913,145,50,()=>this.hint());this.button('Reset','重开',450,913,145,50,()=>this.requestRestart());
        this.nextButton=this.button('NextLevel','下一关',270,837,194,48,()=>this.loadIndex(this.index+1),this.panel!,true);this.nextButton.active=false;
        this.menu=uiNode('LevelMenu',this.panel!,540,960);const mg=this.menu.addComponent(Graphics);mg.fillColor=new Color(221,247,255,247);mg.rect(-270,-480,540,960);mg.fill();this.menu.on(Node.EventType.TOUCH_END,(e:EventTouch)=>{e.propagationStopped=true;});this.menu.active=false;
    }
    private layoutHUD():void{
        if(!this.panel||!this.stage||!this.routeLayer)return;
        const offsets=this.stage.hudPlacement();
        const top:Record<string,number>={ChooseLevel:57,Wardrobe:57,Title:49,Subtitle:80,Score:57,LevelName:117,SceneTheme:117,MusicToggle:117,EffectsToggle:117};
        const bottom:Record<string,number>={Undo:913,Hint:913,Reset:913,RouteTip:875,Status:799,StatusBanner:799,NextLevel:837};
        for(const [name,y] of Object.entries(top)){const n=this.panel.getChildByName(name);if(n)n.setPosition(n.position.x,480-y+offsets.top);}
        for(const [name,y] of Object.entries(bottom)){const n=this.panel.getChildByName(name);if(n)n.setPosition(n.position.x,480-y+offsets.bottom);}
        this.routeLayer.setPosition(0,offsets.bottom);
    }
    private refreshHUD():void{
        const s=this.session.state,left=s.penguins.filter(p=>!p.home).length;this.scoreLabel.string=`${s.penguins.length-left}/${s.penguins.length}\n已回家`;
        this.levelLabel.string=`第 ${this.index+1} 关 · ${this.session.level.name}`;const notice=this.status||(this.plateGuideActive?'踩住金色踏板开冰门，留守伙伴最后再走':'');this.statusLabel.string=notice;this.statusLabel.node.active=!!notice;this.statusBanner.active=!!notice;this.nextButton.active=false;
        const undo=this.panel!.getChildByName('Undo')?.getChildByName('UndoText')?.getComponent(Label);if(undo)undo.string=`撤销 ${this.session.history.length}`;
        const junctions=(s.mechanisms??[]).filter(m=>m.kind==='junction'),key=junctions.map(m=>m.kind==='junction'?m.id+':'+m.orientation:'').join('|');
        if(this.controlsKey!==key){this.controlsKey=key;this.clear(this.routeLayer);const spacing=Math.min(190,490/Math.max(junctions.length,1));junctions.forEach((m,i)=>{const label=m.kind==='junction'?['↕ 纵向通行','↔ 横向通行'][m.orientation]:'';this.button('Junction_'+m.id,label,270+(i-(junctions.length-1)/2)*spacing,849,spacing-6,34,()=>this.perform({type:'switch',id:m.id}),this.routeLayer);});}

    }
    private openMenu(page=Math.floor(this.index/20)):void{
        if(this.busy||this.presentation?.activeModal)return;this.clearHint();this.presentation?.reset();this.stopAmbient();this.clear(this.menu);this.menu.active=true;
        const last=this.unlockedIndex();
        this.label('MenuTitle','一步一步回家',270,94,460,28,this.menu);this.label('MenuHint',`已解锁至第 ${last+1} 关 · 旅程持续，逐关开启`,270,132,450,14,this.menu);
        const pages=Math.max(1,Math.floor(last/20)+1);page=Math.max(0,Math.min(pages-1,page));
        Array.from({length:20},(_,j)=>({id:journeyId(page*20+j,this.catalog.levels)})).forEach((l,j)=>{
            const i=page*20+j,x=78+(j%4)*128,y=223+Math.floor(j/4)*103,locked=i>last;
            const button=this.button('Level_'+l.id,locked?`${i+1}\n未解锁`:`${i+1}${(i<this.catalog.levels.length?this.completed.has(l.id):i<this.catalog.levels.length+this.endlessCompleted)?' ★':''}`,x,y,106,73,()=>{
                if(locked){const hint=this.menu.getChildByName('MenuHint')?.getComponent(Label);if(hint)hint.string=`先通关第 ${this.unlockedIndex()+1} 关，再来挑战这里`;this.sound.play('bump');return;}
                this.loadIndex(i);
            },this.menu,i===last&&!this.completed.has(l.id));
            if(locked){button.addComponent(UIOpacity).opacity=140;const text=button.getChildByName('Level_'+l.id+'Text')!;text.getComponent(UITransform)!.setContentSize(90,58);const label=text.getComponent(Label)!;label.fontSize=17;label.lineHeight=23;}
        });
        this.label('MenuPage',`${page+1} / ${pages}`,270,759,110,16,this.menu);
        if(page>0)this.button('PreviousPage','上一页',115,759,125,46,()=>this.openMenu(page-1),this.menu);
        if(page+1<pages)this.button('NextPage','下一页',425,759,125,46,()=>this.openMenu(page+1),this.menu);
        this.button('CloseMenu','返回游戏',270,856,210,56,()=>{this.menu.active=false;},this.menu);
    }
    private persist():void{
        if(!this.session)return;try{
            const resume=won(this.session.state)?journeyId(this.unlockedIndex(),this.catalog.levels):this.session.level.id;
            sys.localStorage.setItem('ice.progress.routing.v13',JSON.stringify({levelId:resume,completed:Array.from(this.completed),endlessCompleted:this.endlessCompleted,journeySeed:this.journeySeed}));
            const stored=JSON.parse(sys.localStorage.getItem('ice.telemetry.routing.v13')||'[]'),log=Array.isArray(stored)?stored:[];const fresh=this.session.events.filter(e=>e.sequence>this.flushed);if(fresh.length)this.flushed=fresh[fresh.length-1].sequence;sys.localStorage.setItem('ice.telemetry.routing.v13',JSON.stringify([...log,...fresh].slice(-1200)));
        }catch{/* Storage quota/unavailability must not interrupt play. */}
    }
    private stopAmbient():void{this.personality.cancel();for(const a of this.actors.values())if(a.motion)a.cancelMotion();}
    private onHide():void{this.suspended=true;this.stopAmbient();}
    private onShow():void{this.suspended=false;void this.ads?.refresh();}
    private animatePerformance(p:Performance):void{this.sound.motion(p);this.interactionLog.push(p);if(this.interactionLog.length>120)this.interactionLog.shift();
        p.ids.forEach((id,index)=>{const actor=this.actors.get(id),other=this.actors.get(p.ids[index===0?1:0]);if(!actor||this.flights.has(id))return;
            const peer=other?{x:other.node.position.x-actor.node.position.x,y:other.node.position.y-actor.node.position.y}:{x:DELTA[actor.direction][1]*30,y:-DELTA[actor.direction][0]*30};
            actor.performMotion(p.motion,peer,index===1);
        });
    }
    private collisionReaction(id:string):void{
        const p=this.session.state.penguins.find(p=>p.id===id&&!p.home);if(!p||this.flights.has(id))return;
        const [dr,dc]=DELTA[p.direction],other=this.session.state.penguins.find(q=>!q.home&&!this.flights.has(q.id)&&q.row===p.row+dr&&q.col===p.col+dc);
        this.animatePerformance(this.personality.hit(other?[id,other.id]:[id]));
    }
    private loadSceneFrame(id:SceneThemeId,done:(frame:SpriteFrame|null)=>void):void{
        const cached=this.sceneFrames.get(id);if(cached){done(cached);return;}
        const theme=SCENE_THEMES.find(t=>t.id===id)!;
        resources.load(theme.resource,SpriteFrame,(error,frame)=>{if(!this.isValid)return;if(error||!frame){done(null);return;}this.sceneFrames.set(id,frame);done(frame);});
    }
    private applySceneTheme(id:SceneThemeId,closeMenu=false,ready:()=>void=()=>{}):void{
        const ticket=++this.sceneTicket;this.sceneLoading=!this.sceneFrames.has(id);
        this.loadSceneFrame(id,frame=>{
            if(ticket!==this.sceneTicket||!this.isValid)return;this.sceneLoading=false;
            if(!frame){if(closeMenu)this.flashStatus('场景准备未完成，请再试一次');else this.applySceneTheme('ice-day',false,ready);return;}
            const theme=SCENE_THEMES.find(t=>t.id===id)!;this.stage.setScene(frame,theme.ocean);this.themeId=id;
            try{sys.localStorage.setItem('ice.scene.v15',id);}catch{}
            if(closeMenu)this.menu.active=false;this.refreshHUD();ready();
        });
    }
    private openSceneMenu():void{
        if(this.busy||this.presentation?.activeModal)return;
        this.cosmeticMenu='scene';this.cosmeticNotice='';void this.ads?.refresh();
        this.clearHint();this.presentation?.reset();this.stopAmbient();this.clear(this.menu);this.menu.active=true;
        this.label('SceneMenuTitle','选择场景',270,78,460,28,this.menu);this.label('SceneMenuHint','换个风景，保留当前棋盘',270,119,450,14,this.menu);
        SCENE_THEMES.forEach((theme,index)=>{
            const x=165+(index%2)*210,y=302+Math.floor(index/2)*303;
            const card=this.button('Scene_'+theme.id,'',x,y,168,278,()=>this.requestCosmetic('scene',theme.id,theme.name,()=>this.applySceneTheme(theme.id,true)),this.menu,this.themeId===theme.id);
            const matte=uiNode('ThemeMatte',card),paint=matte.addComponent(Graphics);paint.fillColor=new Color(...theme.ocean);paint.roundRect(-74,-96,148,229,10);paint.fill();
            const title=snowText(card,'SceneName',(this.themeId===theme.id?'✓ ':'')+theme.name,0,-114,158,17);
            const badge=uiNode('AdBadge_'+theme.id,card,128,26);badge.setPosition(0,116);snowPlate(badge,128,26,true);snowText(badge,'AdCaption','看视频解锁',0,-1,120,14);badge.active=false;
            this.loadSceneFrame(theme.id,frame=>{if(!frame||!card.isValid||card.parent!==this.menu)return;const image=uiNode('ScenePreview',card);image.setPosition(0,-94);setImage(image,frame,130,227);title.node.setSiblingIndex(card.children.length-1);badge.setSiblingIndex(card.children.length-1);});
        });
        this.button('CloseSceneMenu','返回游戏',270,856,210,56,()=>{this.menu.active=false;},this.menu);
        this.label('CosmeticNotice','',270,790,470,16,this.menu);this.refreshAdBadges();
    }
    private openWardrobe():void{
        if(this.busy||this.presentation?.activeModal)return;this.clearHint();this.presentation?.reset();this.stopAmbient();this.clear(this.menu);this.menu.active=true;
        this.cosmeticMenu='outfit';this.cosmeticNotice='';void this.ads?.refresh();
        this.label('WardrobeTitle','今天穿什么？',270,76,460,28,this.menu);
        this.label('WardrobeHint','只改变外观，回家的路线不变',270,115,450,14,this.menu);
        OUTFITS.forEach((o,i)=>{
            const x=98+(i%3)*172,y=216+Math.floor(i/3)*170;
            const n=this.ui('Preview_'+o.id,x,y,100,110,this.menu),a=n.addComponent(PenguinActor);
            a.atlas=this.penguinAtlas;a.costumeAtlas=this.costumeAtlas;a.integratedAtlas=this.integratedAtlas;a.displayWidth=63;a.outfit=o.id;a.build();
            const button=this.button('Outfit_'+o.id,(this.outfit===o.id?'✓ ':'')+o.name,x,y+65,158,44,()=>this.requestCosmetic('outfit',o.id,o.name,()=>this.chooseOutfit(o.id)),this.menu,this.outfit===o.id);
            const badge=snowText(button,'AdBadge_'+o.id,'看视频解锁',0,-11,148,12);badge.color=new Color(130,67,10);badge.node.active=false;
        });
        const mixed=this.button('Outfit_mixed',(this.outfit==='mixed'?'✓ ':'')+'伙伴各有装扮',355,628,225,48,()=>this.requestCosmetic('outfit','mixed','伙伴各有装扮',()=>this.chooseOutfit('mixed')),this.menu,this.outfit==='mixed');
        const mixedBadge=snowText(mixed,'AdBadge_mixed','看视频解锁',0,-11,210,12);mixedBadge.color=new Color(130,67,10);mixedBadge.node.active=false;
        this.label('WardrobeTip','选择后全场换装，自动保存',270,746,460,16,this.menu);
        this.button('CloseWardrobe','穿好啦，回到冰场',270,841,280,56,()=>{this.menu.active=false;},this.menu,true);
        this.label('CosmeticNotice','',270,787,470,16,this.menu);this.refreshAdBadges();
    }
    private refreshAdBadges():void{
        if(!this.isValid||!this.ads||!this.menu?.active||!this.cosmeticMenu)return;
        const placement=this.cosmeticMenu,walk=(node:Node):void=>{
            if(node.name.startsWith('AdBadge_')){
                node.active=this.ads.available(placement)&&!this.cosmetics.has(placement+':'+node.name.slice(8));
                if(placement==='outfit'){const caption=node.parent?.getChildByName(node.parent.name+'Text')?.getComponent(Label);if(caption){caption.fontSize=node.active?15:19;caption.node.setPosition(0,node.active?8:-1);}}
            }
            for(const child of node.children)walk(child);
        };walk(this.menu);
        const label=this.menu.getChildByName('CosmeticNotice')?.getComponent(Label);if(label){label.string=this.cosmeticNotice;label.color=new Color(121,64,12);}
    }
    private requestCosmetic(placement:AdPlacement,id:string,name:string,apply:()=>void):void{
        if(this.ads.busy||this.presentation.activeModal)return;
        const key=placement+':'+id;
        if(this.cosmetics.has(key)||!this.ads.available(placement)){this.cosmetics.grant(key);apply();return;}
        // Separate explicit consent prevents an asynchronously appearing badge from opening a video.
        this.presentation.confirmReward(name,()=>{
            void this.ads.watch(placement).then(result=>{
                if(!this.isValid)return;this.presentation.reset();
                if(result==='completed'||result==='unavailable'){
                    this.cosmetics.grant(key);apply();this.cosmeticNotice=result==='completed'?'已解锁，随时都能使用':'视频暂不可用，已为你免费解锁';
                }else this.cosmeticNotice='未完整观看，暂未解锁；可以继续免费游玩';
                this.refreshAdBadges();
            });
        });
    }
    private chooseOutfit(choice:OutfitChoice):void{
        this.sound.play('outfit');this.outfit=validOutfit(choice);try{sys.localStorage.setItem('ice.outfit.v14',this.outfit);}catch{}
        for(const [id,a]of this.actors)a.setOutfit(outfitFor(this.outfit,id,this.session.level.id));
        this.openWardrobe();
    }
    private installInspection():void{
        const host=globalThis as any;host.__islandGame=this;
        host.render_game_to_text=()=>JSON.stringify({coordinates:'row 0 at north, col 0 at west; rows increase south, cols east',level:this.session.level.id,name:this.session.level.name,mode:this.session.state.mode,progress:{unlockedThrough:this.unlockedIndex()+1,completed:Array.from(this.completed)},busy:this.busy,inFlight:Array.from(this.flights.keys()),queuedSlides:Array.from(this.flights.entries()).map(([id,f])=>({id,count:f.turns.length})),outfit:this.outfit,ads:{source:AD_SOURCE,...this.ads.snapshot},audio:{enabled:this.sound.enabled,music:this.sound.musicActive,musicEnabled:this.sound.musicEnabled,effectsEnabled:this.sound.effectsEnabled},theme:this.themeId,sceneLoading:this.sceneLoading,combo:this.homeCombo.count,comboCelebrations:this.comboFx.events.slice(-5),plateGuide:this.plateGuideActive,snowflakes:this.snowfall?.count??0,modal:this.presentation.phase,victoryStyle:this.presentation.victoryStyle,journey:{generated:this.index>=this.catalog.levels.length,completed:this.endlessCompleted,seed:this.journeySeed},menu:this.menu.active,moves:this.session.state.moves,remaining:this.session.state.penguins.filter(p=>!p.home).length,state:this.session.state,interactions:this.interactionLog.slice(-8),status:this.statusLabel.string});
    }
    update(dt:number):void{
        this.mechanismTime+=dt;if(this.connectionGraphics&&this.shownMechanisms)drawConnections(this.connectionGraphics,this.shownMechanisms,this.stage.layout,this.mechanismTime);
        if(this.busy)this.stage?.sortGameObjects();
        if(!this.session)return;
        if(this.hintSearching){const result=this.session.continueHint(5);if(result&&(result.status!=='budget'||!this.session.hintSearchPending))this.presentHint(result);}
        const p=this.personality.tick(dt,this.session.state.penguins.filter(p=>!this.flights.has(p.id)),this.menu?.active||this.presentation?.activeModal||!!this.hintTarget||this.suspended||won(this.session.state));
        if(p)this.animatePerformance(p);
    }
}
