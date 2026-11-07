import { _decorator, Component, Node, AudioSource, AudioClip, resources, sys, game, Game, input, Input } from 'cc';
import { AudioPolicy, Cue, MOTION_SOUND, musicForLevel, AUDIO_MIX } from './AudioPolicy';
import { SOUND_BANK, SoundId } from './SoundBank';
import { Performance } from './PenguinPersonality';
import { WECHAT } from 'cc/env';
const { ccclass } = _decorator;
const PREF = 'ice.sound.v10';
const MUSIC_PREF='ice.music.v22',EFFECTS_PREF='ice.effects.v22';
interface BootAudio { heard:boolean; gesture:boolean; release():void }
interface WeChatAudio {
    onAudioInterruptionBegin?(fn:()=>void):void; offAudioInterruptionBegin?(fn:()=>void):void;
    onAudioInterruptionEnd?(fn:()=>void):void; offAudioInterruptionEnd?(fn:()=>void):void;
}
const now = () => performance.now()/1000;

@ccclass('GameAudio')
export class GameAudio extends Component {
    static current:GameAudio|null = null;
    readonly policy = new AudioPolicy();
    readonly events:Array<{event:string;clip?:string;time:number}> = [];
    ready=false;
    loadError=false;
    private clips=new Map<string,AudioClip>();
    private voices:AudioSource[]=[];
    private slide!:AudioSource;
    private music!:AudioSource;
    private slideActive=false;
    private slideFade=0;
    private boardWanted=true;
    private boardTrack:SoundId='board_music';
    private musicPreference=true;
    private boardLevel=-1;
    private entered=false;
    private musicPlaying=false;
    private boot:BootAudio|undefined;
    private nativeAudio:WeChatAudio|undefined;
    private appHidden=false;
    private audioInterrupted=false;
    private adSuspended=false;
    private duckUntil=0;
    private pending:{cue:Cue;count:number;time:number}|null=null;
    private soundButtonChanged:(()=>void)|null=null;
    get enabled():boolean{return this.musicEnabled||this.effectsEnabled;}
    get musicEnabled():boolean{return this.musicPreference;}
    get effectsEnabled():boolean{return this.policy.enabled;}
    get musicActive():boolean{return this.musicPlaying;}

    onLoad():void {
        GameAudio.current=this;
        try{
            const legacy=sys.localStorage.getItem(PREF)!=='off';
            const music=sys.localStorage.getItem(MUSIC_PREF),effects=sys.localStorage.getItem(EFFECTS_PREF);
            this.musicPreference=music==='on'?true:music==='off'?false:legacy;this.policy.enabled=effects==='on'?true:effects==='off'?false:legacy;
        }catch{}
        // WeChat's native player supports autoplay without a browser gesture.
        this.policy.unlocked=WECHAT;
        if(WECHAT){
            this.nativeAudio=(globalThis as typeof globalThis & {wx?:WeChatAudio}).wx;
            this.nativeAudio?.onAudioInterruptionBegin?.(this.interruptionBegin);
            this.nativeAudio?.onAudioInterruptionEnd?.(this.interruptionEnd);
        }
        for(let i=0;i<this.policy.voices.length;i++){
            const voice=this.makeVoice('SoundVoice'+i,false);
            this.voices.push(voice);
            voice.node.on(AudioSource.EventType.STARTED,()=>{
                if(!this.effectsEnabled||this.policy.suspended){this.stopSource(voice);return;}
                const request=this.policy.voices[i];
                if(request&&voice.clip?.name===request.clip){
                    request.until=now()+SOUND_BANK[request.clip]+.03;
                    this.log('started',request.clip);
                }
            });
        }
        this.slide=this.makeVoice('IceSlideVoice',true);
        this.music=this.makeVoice('BoardMusic',true);
        this.music.node.on(AudioSource.EventType.STARTED,()=>{
            if(!this.wantsMusic()){this.music.pause();return;}
            this.releaseBoot();
            this.log('music-started',this.music.clip?.name);
        });
        game.on(Game.EVENT_HIDE,this.hide,this);game.on(Game.EVENT_SHOW,this.show,this);
        input.on(Input.EventType.TOUCH_START,this.unlock,this);input.on(Input.EventType.MOUSE_DOWN,this.unlock,this);
        resources.loadDir('audio',AudioClip,(err,clips)=>{
            if(!this.isValid)return;
            if(err){this.loadError=true;this.releaseBoot();this.log('load-error');return;}
            for(const clip of clips)this.clips.set(clip.name,clip);
            this.ready=Object.keys(SOUND_BANK).every(id=>this.clips.has(id));
            if(!this.ready){this.loadError=true;this.releaseBoot();this.log('incomplete-bank');return;}
            this.music.clip=this.clips.get(this.boardTrack)!;
            this.log('loaded');this.startAvailableAudio();
        });
    }
    private makeVoice(name:string,loop:boolean):AudioSource {
        const node=new Node(name);node.setParent(this.node);
        const voice=node.addComponent(AudioSource);voice.playOnAwake=false;voice.loop=loop;return voice;
    }
    // Called when the real board replaces the platform splash, including after a saved theme loads.
    enterIsland():void {
        if(this.entered)return;
        const boot=(globalThis as typeof globalThis & {__islandBootAudio?:BootAudio}).__islandBootAudio;
        if(boot){
            this.boot=boot;
            this.policy.unlocked ||= boot.heard||boot.gesture;
            if(!this.musicEnabled||this.loadError)this.releaseBoot();
        }
        this.entered=true;this.startAvailableAudio();
    }
    board(levelIndex=0):void {
        // A restart keeps its music. Different levels draw from the familiar
        // two-track playlist; never interrupt a puzzle to change songs.
        if(levelIndex!==this.boardLevel){this.boardTrack=musicForLevel(levelIndex,this.boardLevel<0?undefined:this.boardTrack);this.boardLevel=levelIndex;}
        this.boardWanted=true;this.syncMusic();
    }
    victory():void {this.stopScene();this.play('win');}
    private releaseBoot():void {this.boot?.release();this.boot=undefined;}
    private wantsMusic():boolean {
        return this.entered&&this.boardWanted&&this.ready&&this.musicEnabled&&this.policy.unlocked&&!this.policy.suspended;
    }
    private syncMusic():void {
        const wanted=this.wantsMusic();
        if(wanted===this.musicPlaying)return;
        this.musicPlaying=wanted;
        if(wanted){
            this.music.clip=this.clips.get(this.boardTrack)!;
            this.music.volume=0;this.music.play();this.log('music-play',this.boardTrack);
        }else{
            this.music.pause();this.log('music-pause',this.music.clip?.name);
        }
    }
    private startAvailableAudio():void {
        if(!this.entered||!this.ready||!this.enabled||!this.policy.unlocked||this.policy.suspended)return;
        const pending=this.pending;this.pending=null;
        // The opening band belongs to the loading screen. If autoplay was
        // blocked there, the first board gesture starts only the board music.
        this.syncMusic();
        if(pending&&now()-pending.time<.9)this.play(pending.cue,false,pending.count);
    }
    onPreferenceChanged(fn:()=>void):void{this.soundButtonChanged=fn;}
    unlock():void {
        if(this.policy.unlocked)return;
        this.policy.unlocked=true;this.startAvailableAudio();
    }
    toggle():void {
        const enabled=!this.enabled;this.musicPreference=enabled;this.policy.enabled=enabled;this.preferenceChanged();
    }
    toggleMusic():void{this.musicPreference=!this.musicPreference;this.preferenceChanged();}
    toggleEffects():void{this.policy.enabled=!this.policy.enabled;this.preferenceChanged();if(this.effectsEnabled)this.play('tap');}
    private preferenceChanged():void{
        try{sys.localStorage.setItem(MUSIC_PREF,this.musicEnabled?'on':'off');sys.localStorage.setItem(EFFECTS_PREF,this.effectsEnabled?'on':'off');}catch{}
        if(!this.musicEnabled)this.releaseBoot();
        if(!this.effectsEnabled)this.stopScene();
        this.policy.unlocked=true;this.syncMusic();this.startAvailableAudio();
        this.soundButtonChanged?.();this.log('preferences');
    }
    button(name:string):void {
        if(['SoundToggle','MusicToggle','EffectsToggle'].includes(name))return;
        this.unlock();
        if(['Undo','Hint','Reset','ConfirmRestart','VictoryNext','VictoryReplay'].includes(name)||name.startsWith('Outfit_')||name.startsWith('Level_')||name.startsWith('Junction_'))return;
        this.play(name.startsWith('Close')||name==='CancelRestart'?'close':['ChooseLevel','Wardrobe','SceneTheme','VictoryLevels'].includes(name)?'open':'tap');
    }
    play(cue:Cue,ambient=false,count=3):void {
        if(!this.entered||!this.effectsEnabled||!this.policy.unlocked||this.policy.suspended)return;
        if(!this.ready){
            if(['win','combo','home','bump','seat','junction','gate_close'].includes(cue)&&
               (this.pending?.cue!=='win'||cue==='win'))this.pending={cue,count,time:now()};
            return;
        }
        const request=this.policy.request(cue,now(),ambient,count);
        if(!request)return;
        const clip=this.clips.get(request.clip);
        if(!clip)return;
        const source=this.voices[request.slot];
        this.stopSource(source);source.volume=request.gain;source.clip=clip;source.play();
        // Everyday inputs leave the rhythmic backing intact. A celebration
        // briefly makes a little room, without silencing music during a streak.
        if(!ambient&&(cue==='combo'||cue==='win')){
            this.duckUntil=Math.max(this.duckUntil,now()+SOUND_BANK[request.clip]+.12);
        }
        this.log('request',request.clip);
    }
    motion(p:Performance):void {
        if(p.kind==='hit'){this.play('bump');return;}
        this.play(MOTION_SOUND[p.motion],true);
    }
    startSlide():void {
        this.stopSlide();
        if(!this.ready||!this.effectsEnabled||!this.policy.unlocked||this.policy.suspended)return;
        this.slideActive=true;this.slideFade=0;this.slide.volume=0;
        this.slide.clip=this.clips.get('ice_glide')!;this.slide.play();this.log('slide-start','ice_glide');
    }
    stopSlide():void {
        if(this.slideActive)this.log('slide-stop');
        this.slideActive=false;this.slideFade=0;
        if(this.slide)this.stopSource(this.slide);
    }
    stopScene():void {
        this.pending=null;this.duckUntil=0;
        for(const voice of this.voices)this.stopSource(voice);
        this.stopSlide();this.policy.resetScene();
    }
    private stopSource(source:AudioSource):void {if(source.isValid){source.stop();source.clip=null;}}
    private hide():void {this.appHidden=true;this.syncSuspension();this.log('hidden');}
    private show():void {this.appHidden=false;this.syncSuspension();this.log('shown');}
    private interruptionBegin=():void=>{this.audioInterrupted=true;this.syncSuspension();this.log('interrupted');};
    private interruptionEnd=():void=>{this.audioInterrupted=false;this.syncSuspension();this.log('interruption-ended');};
    setAdSuspended(value:boolean):void{this.adSuspended=value;this.syncSuspension();this.log(value?'ad-paused':'ad-returned');}
    private syncSuspension():void {
        this.policy.suspended=this.appHidden||this.audioInterrupted||this.adSuspended;
        if(this.policy.suspended){this.stopScene();this.syncMusic();}
        else this.startAvailableAudio();
    }
    update(dt:number):void {
        const clock=now();
        for(let i=0;i<this.voices.length;i++){
            const request=this.policy.voices[i];
            if(request&&request.until<=clock){this.stopSource(this.voices[i]);this.policy.voices[i]=null;}
        }
        if(this.slideActive){this.slideFade=Math.min(1,this.slideFade+dt/.07);this.slide.volume=this.slideFade*AUDIO_MIX.slide;}
        if(this.musicPlaying){
            const changing=this.music.clip?.name!==this.boardTrack;
            const gain=changing?0:clock<this.duckUntil?AUDIO_MIX.celebrationMusic:AUDIO_MIX.music;
            const alpha=1-Math.exp(-dt/(gain<this.music.volume?.055:.32));
            this.music.volume+=(gain-this.music.volume)*alpha;
            if(changing&&this.music.volume<.006){
                this.stopSource(this.music);this.music.clip=this.clips.get(this.boardTrack)!;
                this.music.volume=0;this.music.play();this.log('music-play',this.boardTrack);
            }
        }
    }
    private log(event:string,clip?:string):void {
        this.events.push({event,clip,time:Math.round(performance.now())});
        if(this.events.length>120)this.events.shift();
    }
    onDestroy():void {
        this.releaseBoot();
        this.stopScene();if(this.music)this.stopSource(this.music);
        this.nativeAudio?.offAudioInterruptionBegin?.(this.interruptionBegin);
        this.nativeAudio?.offAudioInterruptionEnd?.(this.interruptionEnd);
        game.off(Game.EVENT_HIDE,this.hide,this);game.off(Game.EVENT_SHOW,this.show,this);
        input.off(Input.EventType.TOUCH_START,this.unlock,this);input.off(Input.EventType.MOUSE_DOWN,this.unlock,this);
        this.soundButtonChanged=null;if(GameAudio.current===this)GameAudio.current=null;
    }
}
