#!/usr/bin/env node
'use strict';
// Real-browser window isolation and reuse verification.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawn}=require('node:child_process');
const PLUGIN=path.join(os.homedir(),'.dsh','profiles','desktop','node_modules','dsh-computer-use-win');
const ELECTRON='F:\\Tools\\DeepSeek Harness\\DeepSeek Harness.exe';
const OUT=path.join('D:\\Coding\\Axns6666\\dsh-control-pc-win','dist','viewport','evidence');
function mcp(child,id,method,params){return new Promise((resolve,reject)=>{let pending='';const timer=setTimeout(()=>reject(Error('timeout '+method)),60000);const onData=d=>{pending+=d;let i;while((i=pending.indexOf('\n'))>=0){const line=pending.slice(0,i);pending=pending.slice(i+1);let m;try{m=JSON.parse(line)}catch{continue}if(m.id===id){clearTimeout(timer);child.stdout.off('data',onData);m.error?reject(Error(JSON.stringify(m.error))):resolve(m.result)}}};child.stdout.on('data',onData);child.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n')})}
function parse(r){const t=r?.content?.find(c=>c.type==='text')?.text||'';try{return {ok:!r.isError,data:JSON.parse(t)}}catch{return {ok:!r.isError,data:{raw:t.slice(0,1000)}}}}
async function main(){
 const env={...process.env,ELECTRON_RUN_AS_NODE:'1',WCU_DSH_HOST:'1',WCU_IMAGE_MODE:'file',WCU_BROWSER_HEADLESS:'0',WCU_BROWSER_ENABLED:'1',WCU_COMPUTER_USE_ENABLED:'1'};delete env.NODE_OPTIONS;
 const child=spawn(ELECTRON,[path.join(PLUGIN,'mcp','server.mjs')],{stdio:['pipe','pipe','pipe'],env});let id=1;const cases=[];
 try{
  await mcp(child,id++,'initialize',{protocolVersion:'2024-11-05',capabilities:{},clientInfo:{name:'window-reuse',version:'1'}});
  child.stdin.write(JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized'})+'\n');
  const open=async(label,width,height,mode)=>{const r=parse(await mcp(child,id++,'tools/call',{name:'windows_computer_use_set_value',arguments:{elementId:'dsh:new-tab',value:'about:blank',viewport:{width,height,mode},observeAfter:'none'}}));const vp=r.data?.viewport;cases.push({label,width,height,mode,ok:r.ok&&vp?.status==='applied_verified',status:vp?.status,windowId:vp?.actual?.windowId,reused:vp?.reused,attempts:vp?.attempts,tabId:r.data?.opened?.id});};
  await open('first-isolated',1500,850,'isolated');
  await open('reuse-same-size',1500,850,'reuse_matching');
  await open('different-size-isolated',1280,720,'isolated');
  const summary={at:new Date().toISOString(),sameWindowReused:cases[1].windowId===cases[0].windowId&&cases[1].reused===true,differentWindowIsolated:cases[2].windowId!==cases[0].windowId,cases};
  fs.mkdirSync(OUT,{recursive:true});fs.writeFileSync(path.join(OUT,'window-reuse.json'),JSON.stringify(summary,null,2));console.log(JSON.stringify(summary,null,2));
 }finally{child.kill();}
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
