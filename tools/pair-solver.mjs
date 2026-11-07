// Offline verifier only. BigInt does not enter Cocos/mobile bundles.
export const bitCount=m=>{let n=0;while(m){m&=m-1;n++;}return n;};
const directions=['south','east','north','west'],delta={south:[1,0],east:[0,1],north:[-1,0],west:[0,-1]};
export function pairModel(l){const bits=l.penguins.map((_,i)=>1n<<BigInt(i));return{bits,all:(1n<<BigInt(bits.length))-1n,block:l.penguins.map(p=>l.penguins.reduce((mask,q,i)=>{const[dr,dc]=delta[p.direction],ahead=dr?p.col===q.col&&(q.row-p.row)*dr>0:p.row===q.row&&(q.col-p.col)*dc>0;return ahead?mask|bits[i]:mask;},0n)),colors:l.penguins.map(p=>1<<directions.indexOf(p.den))};}
export function solvePairs(m,rem=m.all,queue=0,budget=200000){const seen=new Set();let limited=false;
 function dfs(r,q,path){if(!r)return q===0?path:null;if(bitCount(q)>=3)return null;const key=r.toString(36)+'.'+q;if(seen.has(key))return null;if(seen.size>=budget){limited=true;return null;}seen.add(key);
 const free=m.bits.map((b,i)=>r&b&&!(m.block[i]&r)?i:-1).filter(i=>i>=0).sort((a,b)=>Number(!!(q&m.colors[b]))-Number(!!(q&m.colors[a])));
 for(const i of free){const answer=dfs(r^m.bits[i],q^m.colors[i],[...path,i]);if(answer)return answer;if(limited)return null;}return null;
 }const path=dfs(rem,queue,[]);return{status:path?'solved':limited?'budget':'exhausted',path,visited:seen.size};}
