// Native loading music starts before Creator or the first touch is available.
module.exports=function startOpeningMusic(){
    let player,closed=false,hidden=false,interrupted=false,retry=null,attempts=0;
    const bridge=globalThis.__islandBootAudio={heard:false,gesture:false,nativeAutoplay:true,playing:false,lastError:null,release};
    function muted(){try{const music=wx.getStorageSync('ice.music.v22');return(music||wx.getStorageSync('ice.sound.v10'))==='off';}catch{return false;}}
    function clearRetry(){if(retry!==null){clearTimeout(retry);retry=null;}}
    function queueRetry(){
        clearRetry();
        if(!closed&&!hidden&&!interrupted&&!bridge.playing&&!muted()&&attempts<8){
            retry=setTimeout(()=>{retry=null;start();},600);
        }
    }
    function start(){
        if(closed||hidden||interrupted||bridge.playing||muted())return;
        try{
            if(!player){
                player=wx.createInnerAudioContext();
                player.volume=.58;player.loop=true;player.autoplay=true;
                player.onPlay(()=>{
                    if(closed||hidden||interrupted||muted()){player?.pause();return;}
                    bridge.heard=true;bridge.playing=true;attempts=0;clearRetry();
                });
                player.onCanplay(()=>{if(!bridge.playing){attempts=0;start();}});
                player.onError(error=>{bridge.lastError=error?.errMsg||String(error);bridge.playing=false;queueRetry();});
                player.onPause(()=>{bridge.playing=false;});
                player.onStop(()=>{bridge.playing=false;});
                player.src='__INTRO_URL__';
            }
            attempts++;player.play();queueRetry();
        }catch(error){bridge.lastError=String(error);queueRetry();}
    }
    function touch(){bridge.gesture=true;attempts=0;start();}
    function pause(){clearRetry();bridge.playing=false;if(player)player.pause();}
    function hide(){hidden=true;pause();}
    function show(){hidden=false;attempts=0;start();}
    function interruptionBegin(){interrupted=true;pause();}
    function interruptionEnd(){interrupted=false;attempts=0;start();}
    function release(){
        if(closed)return;
        closed=true;clearRetry();bridge.playing=false;
        wx.offTouchStart?.(touch);wx.offHide?.(hide);wx.offShow?.(show);
        wx.offAudioInterruptionBegin?.(interruptionBegin);wx.offAudioInterruptionEnd?.(interruptionEnd);
        if(player){player.stop();player.destroy();player=null;}
    }
    // Respect the in-game mute switch, while allowing iOS media playback when
    // the hardware ringer is silent.
    try{wx.setInnerAudioOption?.({obeyMuteSwitch:false,mixWithOther:true});}catch{}
    wx.onTouchStart?.(touch);wx.onHide?.(hide);wx.onShow?.(show);
    wx.onAudioInterruptionBegin?.(interruptionBegin);wx.onAudioInterruptionEnd?.(interruptionEnd);
    start();return bridge;
};
