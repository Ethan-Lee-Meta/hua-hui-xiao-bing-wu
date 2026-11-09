import fs from 'node:fs';import path from 'node:path';
import {packWebAudio} from './pack-web-audio.mjs';
const healthAdvice=JSON.parse(fs.readFileSync('tools/startup/health-advice.json','utf8'));
const escapeHtml=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const healthNotice='<section class="boot-health" aria-labelledby="boot-health-title"><h2 id="boot-health-title">'+escapeHtml(healthAdvice.title)+'</h2>'+healthAdvice.lines.map(line=>'<p>'+escapeHtml(line)+'</p>').join('')+'</section>';
function nativeFile(root,source) {
 const {uuid}=JSON.parse(fs.readFileSync(source+'.meta','utf8')),dir='assets/resources/native/'+uuid.slice(0,2);
 const name=fs.readdirSync(path.join(root,dir)).find(file=>file.startsWith(uuid+'.')&&(file.endsWith(path.extname(source))||file.endsWith('.dat')));
 if(!name)throw Error('Missing startup asset '+source);
 return dir+'/'+name;
}
const targets=process.argv.slice(2);for(const target of targets.length?targets:['web-mobile','wechatgame']){
 const root='build/'+target;if(!fs.existsSync(root))continue;
 if(target==='web-mobile'){
  const file=root+'/index.html';let html=fs.readFileSync(file,'utf8');
  const penguin=nativeFile(root,'assets/resources/elements/penguins.png');
  const intro=nativeFile(root,'assets/resources/audio/ready.mp3').replace(/\.mp3$/,'.dat');
  const bootAudio=fs.readFileSync('tools/startup/boot-audio-web.js','utf8').replace('__INTRO_URL__',intro);
  const splash=fs.readFileSync('tools/startup/boot-v12.html','utf8').replace('__PENGUIN_DATA__',penguin).replace('__BOOT_AUDIO__',()=>bootAudio).replace('__HEALTH_NOTICE__',()=>healthNotice);
  if(html.includes('guigui-boot-style'))html=html.replace(/<style id="guigui-boot-style">[\s\S]*?<\/script>/,()=>splash);
  else html=html.replace('<body>',()=>'<body>\n'+splash);
  html=html.replace(/<title>.*?<\/title>/,'<title>滑回小冰屋</title>');if(!html.includes('guigui-favicon'))html=html.replace('</head>','<link id="guigui-favicon" rel="icon" href="data:,">\n</head>');if(!html.includes("console.error(err);window.__islandLoadFailed"))html=html.replace("console.error(err);","console.error(err);window.__islandLoadFailed?.(err);");fs.writeFileSync(file,html);
  let js=fs.readFileSync(root+'/index.js','utf8');if(!js.includes('__islandProgress')){js=js.replace("application = new Application();","application = new Application(); window.__islandProgress?.(.18,'正在准备冰场…');").replace('return application.init(engine);',"window.__islandProgress?.(.55,'正在唤醒伙伴…');return application.init(engine);").replace('return application.start();',"window.__islandProgress?.(.8,'正在点亮冰屋…');return application.start();").replace('console.error(err);','console.error(err);window.__islandLoadFailed?.(err);');fs.writeFileSync(root+'/index.js',js);}
  fs.writeFileSync(root+'/index.js',packWebAudio(root,js));
  // The small immutable pipeline blob can travel with settings, avoiding an
  // additional binary HTTP request while preserving the exact renderer bytes.
  const settingsFile=root+'/src/settings.json',settings=JSON.parse(fs.readFileSync(settingsFile,'utf8')),effectFile=root+'/src/effect.bin';
  if(fs.existsSync(effectFile)&&settings.rendering){settings.rendering.effectSettingsPath='data:application/octet-stream;base64,'+fs.readFileSync(effectFile).toString('base64');fs.writeFileSync(settingsFile,JSON.stringify(settings)+'\n');}
  const css=root+'/style.css';let style=fs.readFileSync(css,'utf8');if(!style.includes('guigui-ocean'))fs.appendFileSync(css,'\n/* guigui-ocean */\nhtml,body{background:#1469a9;}\n');
 }else if(target==='wechatgame'){
  fs.writeFileSync(root+'/health-advice.js','module.exports='+JSON.stringify(healthAdvice)+';\n');
  const intro=nativeFile(root,'assets/resources/audio/ready.mp3');fs.writeFileSync(root+'/boot-audio.js',fs.readFileSync('tools/startup/boot-audio-wx.js','utf8').replace('__INTRO_URL__',intro));
  fs.copyFileSync('tools/startup/first-screen.js',root+'/first-screen.js');fs.copyFileSync('assets/resources/elements/penguins.png',root+'/boot-penguins.png');let js=fs.readFileSync(root+'/game.js','utf8');if(!js.includes('firstScreen.fail'))js=js.replace('console.error(err);','console.error(err);firstScreen.fail();');fs.writeFileSync(root+'/game.js',js);
  const file=root+'/project.config.json',config=JSON.parse(fs.readFileSync(file));config.projectname='滑回小冰屋';fs.writeFileSync(file,JSON.stringify(config,null,2)+'\n');
  // Only protect the game's own bundle. Cocos' entry and adapters load modules dynamically.
  const gameBundle='assets/main/index.js';
  if(!fs.statSync(path.join(root,gameBundle)).isFile())throw Error('Missing WeChat game bundle '+gameBundle);
  const fortifyConfig={
   watermark:{name:'水印保护',files:[gameBundle]},
   obfuscation:{name:'代码混淆',tasks:[{level:1,files:[gameBundle]}]}
  };
  const fortifyFile=path.join(root,'code.fortify.config.json');
  // Rebuilding must not silently override a protection policy changed in DevTools.
  const fortifyJson=JSON.stringify(fortifyConfig,null,2)+'\n';
  if(!fs.existsSync(fortifyFile))fs.writeFileSync(fortifyFile,fortifyJson,{flag:'wx'});
 }
 console.log('Branded '+target);
}
