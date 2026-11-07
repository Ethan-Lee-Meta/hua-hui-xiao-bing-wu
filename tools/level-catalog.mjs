/** All write commands modify only the chosen catalog JSON. They never touch art or scenes. */
import fs from 'node:fs';import path from 'node:path';import {createRequire} from 'node:module';const require=createRequire(import.meta.url);const R=require('../.puzzle-build/PuzzleRules.js'),{solve}=require('../.puzzle-build/PuzzleSolver.js');
const args=process.argv.slice(2);let file='assets/resources/levels/catalog.json';const at=args.indexOf('--file');if(at>=0){file=args[at+1];args.splice(at,2);}const [cmd='list',id,newId]=args;const c=R.validateCatalog(JSON.parse(fs.readFileSync(file,'utf8')));const index=c.levels.findIndex(l=>l.id===id);
function checkDensity(){c.levels.forEach((l,i)=>{if(i&&l.mode==='pair-rescue'&&l.penguins.length<Math.ceil(l.rows*l.cols*2/3))throw Error(l.id+': pair campaign requires two thirds occupancy from level 2');});}
function save(){R.validateCatalog(c);checkDensity();const tmp=file+'.tmp';fs.writeFileSync(tmp,JSON.stringify(c,null,2)+'\n');fs.renameSync(tmp,file);console.log(`Saved ${c.levels.length} levels to ${path.resolve(file)}; art unchanged.`);}
if(cmd==='list')for(const l of c.levels)console.log(l.id,l.name,`${l.cols}×${l.rows}`,l.penguins.length);
else if(cmd==='check'){checkDensity();for(const l of c.levels){let s=R.initialState(l);for(const a of l.witness){const t=R.transition(s,a);if(!t.changed)throw Error(l.id+': illegal witness');s=t.state;}if(!R.won(s))throw Error(l.id+': incomplete witness');}console.log('All levels and complete witnesses are valid.');}
else if(index<0)throw Error('Unknown level id');
else if(cmd==='clone'){if(!newId||c.levels.some(l=>l.id===newId))throw Error('Provide a unique new stable id');const l=structuredClone(c.levels[index]);l.id=newId;l.name+=' · 副本';c.levels.push(l);save();}
else if(cmd==='remove'){if(c.levels.length===1)throw Error('Keep at least one level');c.levels.splice(index,1);save();}
else if(cmd==='solve'){const r=solve(R.initialState(c.levels[index]),{maxStates:200000,maxMs:5000});if(r.status!=='solved')throw Error(`Search ${r.status}, visited ${r.visited}; file not changed`);c.levels[index].witness=r.actions;save();}
else throw Error('Commands: list, check, clone <id> <new-id>, remove <id>, solve <id> [--file path]');
