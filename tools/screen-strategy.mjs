import fs from 'node:fs';import {createRequire} from 'node:module';import {minPreparation} from './min-preparation.mjs';const require=createRequire(import.meta.url),R=require('../.puzzle-build/PuzzleRules.js');
const candidates=JSON.parse(fs.readFileSync('docs/audit/candidates-strategy-v5.json')),screened=[];
for(const c of candidates){const result=minPreparation(R.initialState(c.level),{maxStates:120000,maxMs:1800});
 if(result.status==='solved'){c.minimumPreparation=result.minimumPreparation;c.level.witness=result.actions;c.minimumSearchVisited=result.visited;screened.push(c);console.log(c.level.id,'n',c.level.penguins.length,'reverse',c.level.reversals,'minimum',result.minimumPreparation,'dead',c.metrics.dead,'nodes',result.visited);}
 else console.log(c.level.id,result.status,result.visited);
 fs.writeFileSync('docs/audit/screened-strategy-v5.json',JSON.stringify(screened,null,2));
}
