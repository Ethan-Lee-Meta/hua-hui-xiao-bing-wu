import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const baselinePath='docs/audit/size-v3-baseline.json';
const baseline=fs.existsSync(baselinePath)?JSON.parse(fs.readFileSync(baselinePath,'utf8')):null;
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const reference=new Set((fs.existsSync('assets/art-reference')?walk('assets/art-reference'):[]).filter(f=>f.endsWith('.png')).map(hash));
const report={date:new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai'}).format(new Date()),unit:'bytes',budgetBytes:4194304,budgetLabel:'4 MiB local export cap',baselineWebBytes:baseline?.totalBytes??null,builds:{}};
for(const target of ['web-mobile','wechatgame']){
    const root='build/'+target;if(!fs.existsSync(root))continue;
    const files=walk(root),total=files.reduce((sum,f)=>sum+fs.statSync(f).size,0);
    for(const f of files.filter(f=>/\.(png|jpg)$/.test(f)))if(reference.has(hash(f)))throw Error('Reference art leaked: '+f);
    const native=files.filter(f=>/\.(png|jpg)$/.test(f)).reduce((n,f)=>n+fs.statSync(f).size,0);
    report.builds[target]={totalBytes:total,textureBytes:native,fileCount:files.length,referenceArtExcluded:true,under4000000:total<4000000,under4194304:total<4194304};
    if(total>=4194304)throw Error(target+' exceeds 4 MiB local export budget');
}
if(!Object.keys(report.builds).length)throw Error('Run Creator build first; no release build directory found');
report.webReductionPercent=baseline&&report.builds['web-mobile']?Number((100*(1-report.builds['web-mobile'].totalBytes/baseline.totalBytes)).toFixed(2)):null;
const original='assets/art-reference/island/main-scene.png';
report.originalArtUnchanged=fs.existsSync(original)?hash(original)==='cc66ec1f1920fe0229140de11b74086f418055c9fce5721a0fa686b37375e263':null;
if(report.originalArtUnchanged===false)throw Error('Original art changed');
report.wechatAppId=report.builds['wechatgame']?JSON.parse(fs.readFileSync('build/wechatgame/project.config.json','utf8')).appid:null;
report.wechatStatus='Local export size only; preview upload and phone verification are recorded separately in the version audit';
fs.mkdirSync('docs/audit',{recursive:true});
const major=JSON.parse(fs.readFileSync('package.json','utf8')).version.split('.')[0];
fs.writeFileSync(`docs/audit/size-v${major}.json`,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
