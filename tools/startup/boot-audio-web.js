(() => {
    const hint=document.getElementById('boot-music');
    let context, buffer, source, gain, released=false;
    const bridge=window.__islandBootAudio={heard:false,gesture:false,release};
    function muted(){try{return(localStorage.getItem('ice.music.v22')??localStorage.getItem('ice.sound.v10'))==='off';}catch{return false;}}
    async function start(gesture) {
        if(gesture)bridge.gesture=true;
        if(released||bridge.heard||muted()||document.hidden)return;
        try{
            const Audio=window.AudioContext||window.webkitAudioContext;
            if(!Audio)return;
            context ||= new Audio();
            const ctx=context;
            if(gesture&&ctx.state!=='running')await ctx.resume();
            buffer ||= fetch('__INTRO_URL__').then(r=>{if(!r.ok)throw Error('Opening sound');return r.arrayBuffer();}).then(data=>ctx.decodeAudioData(data));
            const decoded=await buffer;
            if(released||bridge.heard||document.hidden||muted()||ctx.state!=='running')return;
            gain=ctx.createGain();gain.gain.value=.56;gain.connect(ctx.destination);
            source=ctx.createBufferSource();source.buffer=decoded;source.loop=true;source.connect(gain);
            source.start();bridge.heard=true;if(hint)hint.hidden=true;
        }catch{buffer=undefined;}
    }
    function touch(){void start(true);}
    function visibility(){
        if(document.hidden){if(context?.state==='running')void context.suspend().catch(()=>{});}
        else if(!released&&!muted()){
            if(bridge.heard&&context?.state==='suspended')void context.resume().catch(()=>{});
            else if(!bridge.heard)void start(bridge.gesture);
        }
    }
    function release(){
        if(released)return;
        released=true;
        window.removeEventListener('pointerdown',touch,true);window.removeEventListener('keydown',touch,true);
        document.removeEventListener('visibilitychange',visibility);
        window.removeEventListener('pagehide',release);
        if(hint)hint.hidden=true;
        if(gain&&context&&source){
            gain.gain.linearRampToValueAtTime(0,context.currentTime+.12);
            try{source.stop(context.currentTime+.13);}catch{}
        }
        if(context)setTimeout(()=>{if(context.state!=='closed')void context.close().catch(()=>{});},150);
    }
    if(hint)hint.hidden=muted();
    window.addEventListener('pointerdown',touch,true);window.addEventListener('keydown',touch,true);
    document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',release);
    void start(false);
})();
