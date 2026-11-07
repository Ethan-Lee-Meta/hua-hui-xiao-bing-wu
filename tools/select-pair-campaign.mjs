import fs from 'node:fs';import crypto from 'node:crypto';import{createRequire}from'node:module';const require=createRequire(import.meta.url),R=require('../.puzzle-build/PuzzleRules.js');
const specs=[
[0,18,'一起回家'],[1,2406,'三席的次序'],[1,568,'先留一个空位'],[1,2722,'同伴在后排'],
[2,1678,'交叉口的约定'],[2,2805,'远处的搭档'],[2,2909,'两色占席'],
[3,649,'先解里层'],[3,1525,'错开的归途'],[3,2709,'窄路接力'],
[4,258,'四方接应'],[4,3181,'藏在箭头后'],[4,1986,'一席定顺序'],
[5,2778,'长路短席'],[5,2340,'双路相锁'],[5,2232,'先放谁回来'],
[6,2264,'满场调度'],[6,141,'远近呼应'],[6,708,'四屋连环'],[6,629,'冰岛总调度']];
const selected=JSON.parse(fs.readFileSync(new URL('./selected-pair-designs.json',import.meta.url)));
const levels=[],proofs=[];
for(const [i,[g,id,name]]of specs.entries()){
 const c=selected.find(c=>c.level.id===`pair-candidate-${g}-${id}`);if(!c)throw Error('Missing '+g+'/'+id);
 const l=structuredClone(c.level);l.id='rescue-'+String(i+1).padStart(2,'0');l.name=name;l.chapter=i<4?'看见同伴':i<10?'交叉接应':i<16?'一席之间':'冰岛调度';
 const first=l.penguins.find(p=>p.id===l.witness[0].id),emblem=R.DIRECTIONS.indexOf(first.den)+1;
 l.hints=[i===0?'看脚边箭头，路线清空才能出场；同号徽记两只一起回家。':i<7?'能出场不等于适合先出场，先找能够接上配对的解锁链。':i<14?'接应区已有两种徽记时，要先找到可解锁的同号伙伴。':'先沿箭头检查深处的同伴，用有限接应位分段解开路线。',`可先留意第 ${first.row+1} 行、第 ${first.col+1} 列的 ${emblem} 号伙伴，再追踪它的同号搭档。`];
 let s=R.initialState(l),maxWaiting=0,pairs=0;const before=JSON.stringify(s);
 for(const action of l.witness){const t=R.transition(s,action);if(!t.changed)throw Error(l.id+' blocked witness');s=t.state;maxWaiting=Math.max(maxWaiting,s.waiting.length);if(R.queueFull(s))throw Error(l.id+' full');if(t.paired)pairs++;}
 if(!R.won(s))throw Error(l.id+' incomplete');
 levels.push(l);proofs.push({id:l.id,name,source:c.level.id,initialHash:crypto.createHash('sha256').update(before).digest('hex'),rows:l.rows,cols:l.cols,gridCells:l.rows*l.cols,penguins:l.penguins.length,requiredMinimum:i?Math.ceil(l.rows*l.cols*2/3):null,density:l.penguins.length/(l.rows*l.cols),directionCounts:Object.fromEntries(R.DIRECTIONS.map(d=>[d,l.penguins.filter(p=>p.direction===d).length])),homeCounts:Object.fromEntries(R.DIRECTIONS.map(d=>[d,l.penguins.filter(p=>p.den===d).length])),witnessLength:l.witness.length,maxWaitingInSolution:maxWaiting,pairs,...c.metrics,humanDifficulty:'not measured; greedy simulations are not player win rates'});
}
R.validateCatalog({version:1,levels});fs.writeFileSync('assets/resources/levels/catalog.json',JSON.stringify({version:1,levels},null,2)+'\n');fs.writeFileSync('docs/audit/pair-campaign-v8.json',JSON.stringify(proofs,null,2)+'\n');
console.log(proofs.map(p=>({id:p.id,grid:`${p.cols}x${p.rows}`,n:p.penguins,density:(p.density*100).toFixed(1)+'%',exits:p.initialFree,depth:p.blockingDepth,greedy:p.matchingGreedyWins+'/60'})));
