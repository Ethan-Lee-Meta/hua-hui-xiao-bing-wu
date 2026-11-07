import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {RewardedAds,parseAdConfig,CosmeticAccess,weChatAdPlatform,localAdPlatform}=require('../.puzzle-build/RewardedAds.js');
const {AD_SOURCE,AD_LOCAL,AD_CLOUD}=require('../.puzzle-build/AdSettings.js');
const appId='wx3fcf70bd1adb9791';
const config=()=>({schemaVersion:1,appId,enabled:true,rewardedVideoAdUnitId:'adunit-0123456789abcdef',placements:{outfit:true,scene:true}});
const turn=()=>new Promise(resolve=>setImmediate(resolve));
class Video {
    loads=new Set();errors=new Set();closes=new Set();shows=0;destroyed=false;showImpl=()=>Promise.resolve();loadImpl=()=>Promise.resolve();
    load(){return this.loadImpl();}show(){this.shows++;return this.showImpl();}destroy(){this.destroyed=true;}
    onLoad(f){this.loads.add(f);}offLoad(f){this.loads.delete(f);}onError(f){this.errors.add(f);}offError(f){this.errors.delete(f);}onClose(f){this.closes.add(f);}offClose(f){this.closes.delete(f);}
    close(value){for(const f of [...this.closes])f(value);}error(){for(const f of [...this.errors])f({errCode:1004});}
}
function setup(t,value=config(),timing={request:1000,show:1000,watch:2000,refresh:300000,ttl:600000}){
    const fixture={value,reads:0,videos:[],ids:[],audio:[],read:null,initVideo:null};
    fixture.ads=new RewardedAds({async readConfig(){fixture.reads++;return fixture.read?fixture.read():fixture.value;},createVideo(id){const v=new Video();fixture.initVideo?.(v);fixture.videos.push(v);fixture.ids.push(id);return v;}},appId,()=>{},v=>fixture.audio.push(v),timing);
    t.after(()=>fixture.ads.destroy());return fixture;
}
async function ready(f){await f.ads.refresh(true);await turn();assert.equal(f.ads.available('outfit'),true);return f.videos.at(-1);}
test('disabled, missing, foreign, malformed and string-valued config never constructs an ad',async t=>{
    const values=[null,{}, {...config(),enabled:false},{...config(),enabled:'true'},{...config(),appId:'other'},{...config(),schemaVersion:2},{...config(),rewardedVideoAdUnitId:''},{...config(),rewardedVideoAdUnitId:'fake'},{...config(),placements:{outfit:'true'}}];
    for(const value of values){const f=setup(t,value);await f.ads.refresh(true);assert.equal(f.videos.length,0);assert.equal(await f.ads.watch('outfit'),'unavailable');assert.equal(f.ads.busy,false);}
    assert.equal(parseAdConfig(config(),appId).enabled,true);
});
test('non-WeChat or unlinked environments retain entirely free operation',async()=>{
    const ads=new RewardedAds(null,appId);await ads.refresh();assert.equal(ads.available('scene'),false);assert.equal(await ads.watch('scene'),'unavailable');ads.destroy();
    assert.equal(weChatAdPlatform({}, {appId,envId:'real-env',collection:'ice_ad_config',document:'main'}),null);
});
test('shipping release is off and never touches cloud services or ad SDK',async()=>{
    const trap=new Proxy({}, {get(){throw Error('Shipping off mode must not touch wx');}});
    assert.equal(AD_SOURCE,'local');assert.equal(AD_LOCAL.enabled,false);assert.equal(AD_LOCAL.rewardedVideoAdUnitId,'');assert.equal(AD_CLOUD.envId,'');
    assert.equal(localAdPlatform(trap,AD_LOCAL,appId),null);
    let creates=0;const wx={getAccountInfoSync:()=>({miniProgram:{appId}}),get cloud(){throw Error('Local ads cannot access cloud');},createRewardedVideoAd:()=>{creates++;return new Video();}};
    const platform=localAdPlatform(wx,config(),appId);assert.deepEqual(await platform.readConfig(),config());platform.createVideo(config().rewardedVideoAdUnitId);assert.equal(creates,1);
});
test('a video is ready only after loading, and only enabled placements offer it',async t=>{
    const f=setup(t,{...config(),placements:{outfit:true,scene:false}});let resolve;
    f.initVideo=v=>{v.loadImpl=()=>new Promise(r=>{resolve=r;});};
    await f.ads.refresh();await turn();assert.equal(f.ads.available('outfit'),false);resolve();await turn();
    assert.equal(f.ads.available('outfit'),true);assert.equal(f.ads.available('scene'),false);assert.equal(f.videos[0].shows,0);
});
test('complete, early-close, absent-close-result and duplicate callback semantics',async t=>{
    for(const [event,result] of [[{isEnded:true},'completed'],[{isEnded:false},'cancelled'],[undefined,'cancelled'],[{},'cancelled']]){
        const f=setup(t),v=await ready(f);const watched=f.ads.watch('outfit');await turn();v.close(event);v.close({isEnded:true});
        assert.equal(await watched,result);assert.deepEqual(f.audio,[true,false]);assert.equal(f.ads.busy,false);
    }
});
test('rapid repeated requests show exactly one video and restore audio once',async t=>{
    const f=setup(t),v=await ready(f),one=f.ads.watch('outfit');assert.equal(await f.ads.watch('scene'),'busy');await turn();assert.equal(v.shows,1);
    v.close({isEnded:true});assert.equal(await one,'completed');assert.deepEqual(f.audio,[true,false]);
});
test('SDK load failure hides the entry and leaves gameplay unblocked',async t=>{
    const f=setup(t);f.initVideo=v=>{v.loadImpl=()=>Promise.reject(Error('no-fill'));};await f.ads.refresh();await turn();
    assert.equal(f.ads.available('outfit'),false);assert.equal(await f.ads.watch('outfit'),'unavailable');assert.deepEqual(f.audio,[]);
});
test('show rejection and synchronous throw restore audio and allow fallback',async t=>{
    for(const impl of [()=>Promise.reject(Error('no-fill')),()=>{throw Error('SDK threw');}]){
        const f=setup(t),v=await ready(f);v.showImpl=impl;assert.equal(await f.ads.watch('outfit'),'unavailable');assert.deepEqual(f.audio,[true,false]);
    }
});
test('error after opening cannot award a completed-view reward',async t=>{
    const f=setup(t),v=await ready(f),one=f.ads.watch('scene');await turn();v.error();v.close({isEnded:true});
    assert.equal(await one,'cancelled');assert.deepEqual(f.audio,[true,false]);
});
test('remote switch off during viewing honours that view then disables new ads',async t=>{
    const f=setup(t),v=await ready(f),one=f.ads.watch('outfit');await turn();f.value={...config(),enabled:false};await f.ads.refresh(true);
    assert.equal(f.ads.busy,true);v.close({isEnded:true});assert.equal(await one,'completed');await turn();
    assert.equal(f.ads.available('outfit'),false);assert.equal(v.destroyed,true);assert.deepEqual(f.audio,[true,false]);
});
test('ID rotation detaches old callbacks and uses the new placement',async t=>{
    const f=setup(t),v=await ready(f),oldClose=[...v.closes][0];f.value={...config(),rewardedVideoAdUnitId:'adunit-fedcba9876543210'};await f.ads.refresh(true);await turn();
    assert.equal(v.destroyed,true);assert.equal(v.closes.size,0);assert.equal(f.ids.at(-1),f.value.rewardedVideoAdUnitId);
    const next=f.ads.watch('scene');await turn();oldClose({isEnded:true});assert.equal(f.ads.busy,true);f.videos.at(-1).close({isEnded:false});assert.equal(await next,'cancelled');
});
test('config fetches are deduplicated and foreground polling is throttled',async t=>{
    const f=setup(t);await Promise.all([f.ads.refresh(),f.ads.refresh(),f.ads.refresh()]);await f.ads.refresh();assert.equal(f.reads,1);
    await f.ads.refresh(true);assert.equal(f.reads,2);
});
test('network errors and timeouts fail open without accepting a late response',async t=>{
    const f=setup(t,config(),{request:20,show:100,watch:100,refresh:0,ttl:300});let resolve;
    f.read=()=>new Promise(r=>{resolve=r;});await f.ads.refresh();assert.equal(f.ads.available('outfit'),false);resolve(config());await turn();assert.equal(f.videos.length,0);
    f.read=()=>Promise.reject(Error('offline'));await f.ads.refresh();assert.equal(f.ads.busy,false);assert.equal(f.videos.length,0);
});
test('an expired enabled configuration never stays active indefinitely',async t=>{
    const f=setup(t,config(),{request:100,show:100,watch:100,refresh:0,ttl:25});const v=await ready(f);await new Promise(r=>setTimeout(r,40));
    assert.equal(f.ads.available('outfit'),false);assert.equal(v.destroyed,true);
});
test('hanging show and missing close callbacks cannot leave audio suspended',async t=>{
    const f=setup(t,config(),{request:100,show:15,watch:25,refresh:0,ttl:300}),v=await ready(f);v.showImpl=()=>new Promise(()=>{});
    assert.equal(await f.ads.watch('scene'),'unavailable');assert.deepEqual(f.audio,[true,false]);await turn();
    assert.equal(await f.ads.watch('scene'),'cancelled');assert.deepEqual(f.audio,[true,false,true,false]);
});
test('component teardown settles a pending request and rejects late completions',async t=>{
    const f=setup(t),v=await ready(f),oldClose=[...v.closes][0],one=f.ads.watch('outfit');await turn();f.ads.destroy();oldClose({isEnded:true});
    assert.equal(await one,'cancelled');assert.equal(v.closes.size,0);assert.equal(v.destroyed,true);assert.deepEqual(f.audio,[true,false]);
});
test('cosmetic ownership preserves prior selection, survives reload, and tolerates corrupt storage',()=>{
    const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)},valid=new Set(['outfit:classic','outfit:scarf','scene:camp']);
    const one=new CosmeticAccess(storage,valid,['outfit:classic','scene:camp']);assert(one.has('scene:camp'));one.grant('outfit:scarf');one.grant('unknown');
    const two=new CosmeticAccess(storage,valid,[]);assert(two.has('outfit:scarf'));assert(!two.has('unknown'));
    data.set('ice.cosmetics.v23','broken');assert.doesNotThrow(()=>new CosmeticAccess(storage,valid,['outfit:classic']));
    const broken=new CosmeticAccess({getItem(){throw Error();},setItem(){throw Error();}},valid,['outfit:classic']);broken.grant('outfit:scarf');assert(broken.has('outfit:scarf'));
});
test('WeChat adapter reads only the configured document using the linked environment',async()=>{
    const calls=[],settings={appId,envId:'ice-prod-123',collection:'ice_ad_config',document:'main'},wx={
        getAccountInfoSync:()=>({miniProgram:{appId}}),createRewardedVideoAd:arg=>{calls.push(arg);return new Video();},cloud:{
            init:arg=>{calls.push(arg);},database:arg=>{calls.push(arg);return {collection:name=>{assert.equal(name,settings.collection);return {doc:id=>{assert.equal(id,settings.document);return {get:async()=>({data:config()})};}};}};}
        }
    };
    assert.equal(weChatAdPlatform(wx,{...settings,envId:''}),null);const adapter=weChatAdPlatform(wx,settings);await adapter.readConfig();await adapter.readConfig();adapter.createVideo('adunit-12345678');
    assert.deepEqual(calls,[{env:settings.envId,traceUser:false},{env:settings.envId},{env:settings.envId},{adUnitId:'adunit-12345678'}]);
    wx.getAccountInfoSync=()=>({miniProgram:{appId:'wrong'}});assert.equal(weChatAdPlatform(wx,settings),null);
});
