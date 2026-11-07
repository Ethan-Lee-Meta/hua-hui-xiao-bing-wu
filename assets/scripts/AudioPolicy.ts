import {Motion} from './PenguinPersonality';
import {SOUND_BANK,SoundId} from './SoundBank';
export type Cue='tap'|'open'|'close'|'ready'|'level'|'depart'|'brake'|'seat'|'junction'|'gate_close'|'pair'|'home'|'combo'|'hint'|'full'|'undo'|'restart'|'outfit'|'house'|'launch'|'spark'|'win'|'result'|'bump'|'chirp'|'rustle'|'sneeze'|'doze'|'hop'|'cuddle'|'snowball'|'dance'|'dizzy'|'grumpy'|'blink';
export const MOTION_SOUND:Record<Motion,Cue>={
 blink:'blink',look:'chirp',shiver:'rustle',stretch:'chirp',hop:'hop',preen:'rustle',doze:'doze',shuffle:'rustle',flap:'rustle',tilt:'chirp',sneeze:'sneeze',balance:'hop',bow:'chirp',wiggle:'rustle',peek:'chirp',cheer:'dance',
 greet:'chirp',lookTogether:'chirp',nudge:'bump',cuddle:'cuddle',snowball:'snowball',playful:'chirp',highFive:'hop',mirror:'dance',whisper:'chirp',passFish:'cuddle',leanAway:'bump',dance:'dance',
 recoil:'bump',dizzy:'dizzy',startle:'chirp',snowShake:'rustle',grumpy:'grumpy',apology:'cuddle',rubberBounce:'bump',stumble:'bump',checkFriend:'chirp',brushOff:'rustle'
};
export const VARIANTS:Partial<Record<Cue,SoundId[]>>={tap:['tap_0','tap_1','tap_2'],bump:['bump_0','bump_1','bump_2'],chirp:['chirp_0','chirp_1','chirp_2'],rustle:['rustle_0','rustle_1','rustle_2']};
export function comboClip(count:number):SoundId{return count>=5?'combo5':count===4?'combo4':'combo3';}
export function musicForLevel(_index:number,previous?:SoundId,random:()=>number=Math.random):SoundId{
 const tracks:SoundId[]=['board_music','ready'],pool=tracks.filter(id=>id!==previous);
 return pool[Math.min(pool.length-1,Math.floor(Math.max(0,random())*pool.length))];
}
export const AUDIO_MIX={music:.58,celebrationMusic:.49,slide:.15} as const;
export interface SoundRequest{cue:Cue;clip:SoundId;slot:number;until:number;gain:number;priority:number;ambient:boolean}
/** Pure policy: no playback, timeouts, device APIs, or mutations to gameplay. */
export class AudioPolicy{
 enabled=true;unlocked=false;suspended=false;private lastCue=new Map<Cue,number>();private lastVariant=new Map<Cue,SoundId>();private ambientAt=-99;private hushUntil=0;
 readonly voices:Array<SoundRequest|null>=[null,null,null];
 constructor(private random:()=>number=Math.random){}
 clearVoices():void{this.voices.fill(null);}
 resetScene():void{this.clearVoices();this.lastCue.clear();}
 request(cue:Cue,now:number,ambient=false,comboCount=3):SoundRequest|null{
  if(!this.enabled||!this.unlocked||this.suspended)return null;
  const cooldown=cue==='tap'?.065:cue==='combo'?.65:cue==='bump'?.45:cue==='home'?.22:cue==='launch'?.6:cue==='spark'?.18:cue==='full'?.8:cue==='hint'?.4:.12;
  const replacesAmbient=!ambient&&this.voices.some(v=>v?.cue===cue&&v.ambient&&v.until>now);
  if(!replacesAmbient&&now-(this.lastCue.get(cue)??-99)<cooldown)return null;
  if(ambient&&(now<this.hushUntil||now-this.ambientAt<2.8))return null;
  const priority=ambient?0:cue==='win'?4:cue==='combo'?3:['depart','brake','tap','open','close','launch','spark'].includes(cue)?1:2;
  const active=(type:Cue)=>this.voices.findIndex(v=>v?.cue===type&&v.until>now);
  const celebration=active('combo');
  // A single phrase grows with the streak. Repeated five-plus arrivals do not
  // start overlapping fanfares, and short home tones leave the phrase clear.
  if(cue==='home'&&celebration>=0)return null;
  if(cue==='combo'&&celebration>=0&&comboClip(comboCount)<=this.voices[celebration]!.clip)return null;
  const collision=active('bump');
  if(cue==='bump'&&collision>=0&&(!this.voices[collision]!.ambient||ambient))return null;
  let slot=cue==='combo'?(celebration>=0?celebration:active('home')):cue==='home'?active('home'):cue==='bump'?collision:-1;
  if(slot<0)slot=this.voices.findIndex(v=>!v||v.until<=now);
  if(slot<0){let min=priority;for(let i=0;i<this.voices.length;i++){const v=this.voices[i]!;if(v.priority<min){min=v.priority;slot=i;}}if(slot<0)return null;}
  const pool=cue==='combo'?[comboClip(comboCount)]:cue==='bump'&&!ambient?['blocked' as SoundId]:VARIANTS[cue]??[cue as SoundId],options=pool.filter(v=>v!==this.lastVariant.get(cue));
  const chosen=options.length?options:pool,clip=chosen[Math.min(chosen.length-1,Math.floor(Math.max(0,this.random())*chosen.length))];
  const gain=ambient?.18:cue==='win'?.72:cue==='combo'?.66:cue==='home'?.54:cue==='bump'?.48:cue==='spark'?.20:cue==='launch'?.23:cue==='depart'?.28:cue==='tap'?.36:.46;
  const r:SoundRequest={cue,clip,slot,until:now+SOUND_BANK[clip]+.06,gain,priority,ambient};this.voices[slot]=r;this.lastCue.set(cue,now);this.lastVariant.set(cue,clip);
  if(ambient)this.ambientAt=now;else this.hushUntil=now+Math.max(cue==='win'?4:1.2,SOUND_BANK[clip]);return r;
 }
}
