import fs from 'node:fs';import crypto from 'node:crypto';import {createRequire} from 'node:module';const require=createRequire(import.meta.url),R=require('../.puzzle-build/PuzzleRules.js');
const base=JSON.parse(fs.readFileSync('docs/audit/refined-v5.json')),strategy=JSON.parse(fs.readFileSync('docs/audit/deep-strategy-v5.json'));
const specs=[
 ['b',288,'双环错位'],['s',2,'先走还是先转'],['b',236,'箱子不是出口'],['s',0,'借一个停靠点'],['s',34,'冰墙两侧'],
 ['b',332,'交叉口留白'],['s',10,'暂时别回家'],['s',50,'打开回程路'],['s',100,'前后两盘棋'],['s',132,'最后的转身'],
 ['s',25,'三环交错'],['s',89,'错一步的距离'],['s',121,'穿过中间那条路'],['s',30,'借位开门'],['s',62,'换位之后'],
 ['s',44,'两道冰锁'],['s',45,'让路有先后'],['s',55,'反向迷局'],['b',306,'三环推演'],['b',263,'冰海终局']
];
const levels=[],proofs=[];
for(const [i,[source,id,name]]of specs.entries()){
 const c=(source==='s'?strategy:base).find(c=>c.level.id==='candidate-'+id);if(!c)throw Error('Missing '+id);
 const l=structuredClone(c.level);l.id='challenge-'+String(i+1).padStart(2,'0');l.name=name;l.chapter=i<6?'错位与借路':i<13?'转身的代价':'冰海推演';
 let state=R.initialState(l),firstPrep,counts={},uses={};
 for(const a of l.witness){const t=R.transition(state,a);if(!t.changed)throw Error('Witness');if(t.reason!=='exit'&&!firstPrep)firstPrep={a,p:a.type==='tap'?state.penguins.find(p=>p.id===a.id):null,reason:t.reason};counts[t.reason]=(counts[t.reason]??0)+1;if(a.type==='tap')uses[a.id]=(uses[a.id]??0)+1;state=t.state;}
 if(!R.won(state))throw Error('No win');
 l.structure=['四向均衡','交错停靠',...(l.reversals?['反转前后顺序']:['推箱开路'])];
 const p=firstPrep.p;
 l.hints=[l.reversals?'先观察反转后会被石头挡住的伙伴，再决定离场顺序。':'先留出交叉路口的停靠位，箱子推到哪里比推几次更重要。',
 p?`可先留意第 ${p.row+1} 行、第 ${p.col+1} 列的企鹅：${firstPrep.reason==='push'?'它能改变木箱位置。':firstPrep.reason==='break'?'它面前的冰块可以打开通道。':'它可以先移动到停靠点。'}`:'先观察所有企鹅的朝向与石头的关系。'];
 levels.push(l);proofs.push({id:l.id,initialHash:crypto.createHash('sha256').update(JSON.stringify(R.initialState(l))).digest('hex'),source:source+'-'+id,minimumPreparation:c.minimumPreparation,minimumSearchVisited:c.minimumSearchVisited,witnessReasons:counts,repeatPenguins:Object.values(uses).filter(n=>n>1).length,authoredWithoutFollowing:true});
}
R.validateCatalog({version:1,levels});fs.writeFileSync('tools/level-designs-v5.json',JSON.stringify({version:1,levels},null,2)+'\n');fs.writeFileSync('assets/resources/levels/catalog.json',JSON.stringify({version:1,levels},null,2)+'\n');fs.writeFileSync('docs/audit/preparation-proofs-v5.json',JSON.stringify(proofs,null,2)+'\n');
console.log(levels.map((l,i)=>[l.id,l.name,l.penguins.length,l.witness.length,proofs[i].minimumPreparation]));
