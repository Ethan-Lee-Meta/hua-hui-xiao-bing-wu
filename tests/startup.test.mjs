import test from'node:test';import assert from'node:assert/strict';import fs from'node:fs';import vm from'node:vm';
test('WeChat loading animation draws the real atlas image and restores shared GL state',async()=>{
 const bytes=fs.readFileSync('assets/resources/elements/penguins.png'),width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20),draws=[],flips=[],texts=[],image={width,height};
 const health=JSON.parse(fs.readFileSync('tools/startup/health-advice.json','utf8'));
 Object.defineProperty(image,'src',{set(value){assert.equal(value,'boot-penguins.png');assert.equal(typeof image.onload,'function');queueMicrotask(()=>image.onload());}});
 const context={save(){},restore(){},translate(){},scale(){},beginPath(){},arc(){},fill(){},fillText(...args){texts.push(args);},fillRect(){},rotate(){},drawImage(...args){draws.push(args);}};
 const gl=new Proxy({UNPACK_FLIP_Y_WEBGL:77,pixelStorei(...args){flips.push(args);}}, {get(target,key){if(key in target)return target[key];return()=>({});}});
 const sandbox={exports:{},Date,Math,Promise,Float32Array,requestAnimationFrame:()=>1,cancelAnimationFrame(){},canvas:{width:540,height:960,getContext:()=>gl},wx:{createImage:()=>image,createCanvas:()=>({getContext:()=>context})}};
 sandbox.wx.getStorageSync=()=> 'off';
 const boot={module:{exports:{}},wx:sandbox.wx};vm.runInNewContext(fs.readFileSync('tools/startup/boot-audio-wx.js','utf8'),boot);
 sandbox.require=name=>{if(name==='./health-advice')return health;assert.equal(name,'./boot-audio');return boot.module.exports;};
 vm.runInNewContext(fs.readFileSync('tools/startup/first-screen.js','utf8'),sandbox);await sandbox.exports.start();assert.ok(draws.length);assert.equal(draws[0][0],image);const[,sx,sy,sw,sh]=draws[0];assert.ok(sx>=0&&sy>=0&&sx+sw<=width&&sy+sh<=height);
 assert.deepEqual(texts.slice(-5).map(t=>t[0]),[health.title,...health.lines]);assert.ok(texts.slice(-5).every(t=>t[1]===270&&t[2]>=722&&t[2]<880));
 await sandbox.exports.end();assert.equal(flips.at(-1)[1],false);
});
