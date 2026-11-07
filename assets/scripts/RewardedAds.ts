/** Optional cosmetics only. No network failure can block a puzzle or consume a turn. */
export type AdPlacement='outfit'|'scene';
export type AdResult='completed'|'cancelled'|'unavailable'|'busy';
export interface AdConfig {enabled:boolean;adUnitId:string;placements:Record<AdPlacement,boolean>}
export interface RewardedVideo {
    load():Promise<unknown>;show():Promise<unknown>;destroy?():void;
    onLoad(fn:()=>void):void;offLoad(fn:()=>void):void;
    onError(fn:(error:unknown)=>void):void;offError(fn:(error:unknown)=>void):void;
    onClose(fn:(result?:{isEnded?:boolean})=>void):void;offClose(fn:(result?:{isEnded?:boolean})=>void):void;
}
export interface AdPlatform {readConfig():Promise<unknown>;createVideo(id:string):RewardedVideo}
const OFF:AdConfig={enabled:false,adUnitId:'',placements:{outfit:false,scene:false}};
export function parseAdConfig(value:unknown,appId:string):AdConfig {
    const v=value as any;
    if(!v||v.schemaVersion!==1||v.appId!==appId||v.enabled!==true||typeof v.rewardedVideoAdUnitId!=='string'||!/^adunit-[a-zA-Z0-9]{8,64}$/.test(v.rewardedVideoAdUnitId))return {...OFF,placements:{...OFF.placements}};
    const placements={outfit:v.placements?.outfit===true,scene:v.placements?.scene===true};
    return {enabled:placements.outfit||placements.scene,adUnitId:v.rewardedVideoAdUnitId,placements};
}
export class RewardedAds {
    private config:AdConfig=OFF;
    private video:RewardedVideo|null=null;
    private cleanup:(()=>void)|null=null;
    private loaded=false;
    private loading=false;
    private dead=false;
    private fetchTask:Promise<void>|null=null;
    private lastFetch=-Infinity;
    private validUntil=0;
    private active:{resolve:(result:AdResult)=>void;shown:boolean;timer:ReturnType<typeof setTimeout>|null}|null=null;
    private deferred:AdConfig|null=null;
    private revision=0;
    private expiry:ReturnType<typeof setTimeout>|null=null;
    private loadTimer:ReturnType<typeof setTimeout>|null=null;
    private diagnostic='off';
    constructor(private platform:AdPlatform|null,private appId:string,private changed:()=>void=()=>{},private audio:(suspended:boolean)=>void=()=>{},private timing={request:6000,show:10000,watch:180000,refresh:300000,ttl:600000}){}
    get busy():boolean{return !!this.active;}
    get snapshot():object{return {state:this.diagnostic,enabled:this.config.enabled,ready:this.loaded,busy:this.busy,configured:!!this.platform};}
    available(placement:AdPlacement):boolean{return !this.dead&&!this.busy&&this.loaded&&Date.now()<this.validUntil&&this.config.enabled&&this.config.placements[placement];}
    refresh(force=false):Promise<void>{
        if(this.dead||!this.platform)return Promise.resolve();
        if(this.fetchTask)return this.fetchTask;
        if(!force&&Date.now()-this.lastFetch<this.timing.refresh)return Promise.resolve();
        this.lastFetch=Date.now();
        this.fetchTask=this.fetch().finally(()=>{this.fetchTask=null;});return this.fetchTask;
    }
    private async fetch():Promise<void>{
        let timer:ReturnType<typeof setTimeout>|undefined;
        try{
            const value=await Promise.race([Promise.resolve().then(()=>this.platform!.readConfig()),new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(Error('config-timeout')),this.timing.request);})]);
            if(this.dead)return;
            this.validUntil=Date.now()+this.timing.ttl;
            if(this.expiry)clearTimeout(this.expiry);
            this.expiry=setTimeout(()=>{this.apply(OFF);},this.timing.ttl);
            this.apply(parseAdConfig(value,this.appId));
        }catch{if(!this.dead){this.validUntil=0;this.apply(OFF);this.diagnostic='config-unavailable';this.changed();}}
        finally{if(timer)clearTimeout(timer);}
    }
    private apply(config:AdConfig):void{
        if(this.dead)return;
        // Honour a video already accepted by the player; new settings apply on return.
        if(this.busy){this.deferred=config;return;}
        const old=this.config;this.config=config;
        if(!config.enabled){this.disposeVideo();this.diagnostic='off';this.changed();return;}
        if(old.adUnitId!==config.adUnitId||!this.video){
            this.disposeVideo();const revision=this.revision;
            try{
                const video=this.platform!.createVideo(config.adUnitId);this.video=video;
                const load=()=>{if(this.dead||revision!==this.revision)return;this.loaded=true;this.loading=false;this.clearLoadTimer();this.diagnostic='ready';this.changed();};
                const error=()=>{if(this.dead||revision!==this.revision)return;this.loaded=false;this.loading=false;this.clearLoadTimer();this.diagnostic='ad-unavailable';if(this.active)this.finish(this.active.shown?'cancelled':'unavailable');else this.changed();};
                const close=(result?:{isEnded?:boolean})=>{if(revision===this.revision&&this.active)this.finish(result?.isEnded===true?'completed':'cancelled');};
                // Store cleanup first so partial SDK registration cannot leak callbacks.
                this.cleanup=()=>{for(const f of [()=>video.offLoad(load),()=>video.offError(error),()=>video.offClose(close)])try{f();}catch{}};
                video.onLoad(load);video.onError(error);video.onClose(close);
            }catch{this.disposeVideo();this.diagnostic='unsupported';this.changed();return;}
        }
        this.preload();this.changed();
    }
    private clearLoadTimer():void{if(this.loadTimer)clearTimeout(this.loadTimer);this.loadTimer=null;}
    private preload():void{
        if(!this.video||this.loading||this.loaded||this.dead||this.busy||!this.config.enabled)return;
        const video=this.video,revision=this.revision;this.loading=true;this.diagnostic='loading';
        const fail=()=>{if(revision!==this.revision||this.dead)return;this.loading=false;this.loaded=false;this.clearLoadTimer();this.diagnostic='ad-unavailable';this.changed();};
        this.loadTimer=setTimeout(fail,this.timing.request);
        Promise.resolve().then(()=>video.load()).then(()=>{
            if(revision!==this.revision||this.dead)return;
            this.clearLoadTimer();this.loading=false;this.loaded=true;this.diagnostic='ready';this.changed();
        },fail);
    }
    watch(placement:AdPlacement):Promise<AdResult>{
        if(this.busy)return Promise.resolve('busy');
        if(!this.available(placement)||!this.video)return Promise.resolve('unavailable');
        return new Promise(resolve=>{
            const session={resolve,shown:false,timer:null as ReturnType<typeof setTimeout>|null};
            this.active=session;this.loaded=false;this.diagnostic='showing';this.audio(true);this.changed();
            const video=this.video!;
            // A hanging SDK must not leave the game permanently muted or modal.
            session.timer=setTimeout(()=>{if(this.active===session)this.finish(session.shown?'cancelled':'unavailable',true);},this.timing.show);
            Promise.resolve().then(()=>video.show()).then(()=>{
                if(this.active!==session)return;session.shown=true;if(session.timer)clearTimeout(session.timer);
                session.timer=setTimeout(()=>{if(this.active===session)this.finish('cancelled',true);},this.timing.watch);
            },()=>{if(this.active===session)this.finish('unavailable',true);});
        });
    }
    private finish(result:AdResult,discard=false):void{
        const session=this.active;if(!session)return;this.active=null;if(session.timer)clearTimeout(session.timer);
        this.loaded=false;this.audio(false);if(discard)this.disposeVideo();
        const next=this.deferred;this.deferred=null;this.diagnostic='returned';
        session.resolve(result);
        // Rebuild after the close callback, rather than creating another ad inside it.
        Promise.resolve().then(()=>{if(this.dead)return;if(next)this.apply(next);else if(!this.video)this.apply(this.config);else this.preload();this.changed();});
    }
    private disposeVideo():void{
        this.revision++;this.clearLoadTimer();this.cleanup?.();this.cleanup=null;
        try{this.video?.destroy?.();}catch{}this.video=null;this.loaded=false;this.loading=false;
    }
    destroy():void{
        this.dead=true;if(this.expiry)clearTimeout(this.expiry);this.finish('cancelled');this.disposeVideo();
    }
}

export interface KeyValueStorage {getItem(key:string):string|null;setItem(key:string,value:string):void}
/** Local, non-transferable cosmetic ownership. No scores, cash or personal data. */
export class CosmeticAccess {
    private owned=new Set<string>();
    constructor(private storage:KeyValueStorage,private valid:ReadonlySet<string>,initial:readonly string[]){
        try{const saved=JSON.parse(storage.getItem('ice.cosmetics.v23')||'[]');if(Array.isArray(saved))for(const key of saved)if(valid.has(key))this.owned.add(key);}catch{}
        for(const key of initial)this.grant(key);
    }
    has(key:string):boolean{return this.owned.has(key);}
    grant(key:string):void{if(!this.valid.has(key))return;this.owned.add(key);try{this.storage.setItem('ice.cosmetics.v23',JSON.stringify(Array.from(this.owned)));}catch{}}
}

export function localAdPlatform(wx:any,value:unknown,appId:string):AdPlatform|null {
    if(!parseAdConfig(value,appId).enabled||!wx?.createRewardedVideoAd)return null;
    try{if(wx.getAccountInfoSync?.().miniProgram?.appId!==appId)return null;}catch{return null;}
    return {readConfig:async()=>value,createVideo:adUnitId=>wx.createRewardedVideoAd({adUnitId})};
}

export function weChatAdPlatform(wx:any,settings:{appId:string;envId:string;collection:string;document:string}):AdPlatform|null {
    if(!wx?.cloud?.init||!wx.cloud.database||!wx.createRewardedVideoAd||!settings.envId)return null;
    try{if(wx.getAccountInfoSync?.().miniProgram?.appId!==settings.appId)return null;}
    catch{return null;}
    let initialized=false;
    return {
        async readConfig(){
            if(!initialized){await wx.cloud.init({env:settings.envId,traceUser:false});initialized=true;}
            const result=await wx.cloud.database({env:settings.envId}).collection(settings.collection).doc(settings.document).get();
            return result?.data;
        },
        createVideo(adUnitId){return wx.createRewardedVideoAd({adUnitId});},
    };
}
