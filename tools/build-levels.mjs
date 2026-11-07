/** Restore the reviewed V5 campaign. Authoring is offline; no art files are written. */
import fs from 'node:fs';import {createRequire} from 'node:module';const require=createRequire(import.meta.url),R=require('../.puzzle-build/PuzzleRules.js');
const c=R.validateCatalog(JSON.parse(fs.readFileSync('tools/level-designs-v5.json','utf8')));
for(const l of c.levels){let s=R.initialState(l);for(const a of l.witness){const t=R.transition(s,a);if(!t.changed)throw Error(l.id+': invalid witness');s=t.state;}if(!R.won(s))throw Error(l.id+': incomplete witness');}
fs.writeFileSync('assets/resources/levels/catalog.json',JSON.stringify(c,null,2)+'\n');console.log('Restored '+c.levels.length+' reviewed mixed-direction levels; art untouched.');
