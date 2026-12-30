#!/usr/bin/env node
'use strict';
// Compatibility calibration acceptance on the installed plugin (separate from native viewport path).
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawn,spawnSync}=require('node:child_process');
const PLUGIN=process.env.DSH_VIEWPORT_PLUGIN||path.join(os.homedir(),'.dsh','profiles','desktop','node_modules','dsh-computer-use-win');
const ELECTRON=process.env.DSH_VIEWPORT_ELECTRON||'F:\\Tools\\DeepSeek Harness\\DeepSeek Harness.exe';
const PROJECT=process.env.DSH_VIEWPORT_PROJECT||'D:\\Coding\\Axns8888\\skill-repo';
const OUT=path.join('D:\\Coding\\Axns6666\\dsh-control-pc-win','dist','viewport','evidence');
function mcp(child,id,method,params){return new Promise((resolve,reject)=>{let pending='';const timer=setTimeout(()=>reject(Error('timeout '+method)),60000);const onData=d=>{pending+=d;let i;while((i=pending.indexOf('\n'))>=0){const line=pending.slice(0,i);pending=pending.slice(i+1);let m;try{m=JSON.parse(line)}catch{continue}if(m.id===id){clearTimeout(timer);child.stdout.off('data',onData);m.error?reject(Error(JSON.stringify(m.error))):resolve(m.result)}}};child.stdout.on('data',onData);child.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n')})}
function parse(r){const t=r?.content?.find(c=>c.type==='text')?.text||'';try{return {ok:!r.isError,data:JSON.parse(t)}}catch{return {ok:!r.isError,data:{raw:t.slice(0,1000)}}}}
async function main(){
 fs.mkdirSync(OUT,{recursive:true});
 const serve=spawn(process.execPath,[path.join(PROJECT,'skills','dsh-browser-execution','viewport.cjs'),'serve','--project',PROJECT],{stdio:['ignore','pipe','pipe']});
 let launcher=null;
 const firstLine=await new Promise((resolve,reject)=>{let buf='';const t=setTimeout(()=>reject(Error('serve timeout')),15000);serve.stdout.on('data',d=>{buf+=d;const i=buf.indexOf('\n');if(i>=0){clearTimeout(t);resolve(buf.slice(0,i))}});serve.once('error',reject)});
 try{launcher=JSON.parse(firstLine).launcher}catch(e){serve.kill();throw Error('serve launcher parse failed: '+firstLine)}
 const env={...process.env,ELECTRON_RUN_AS_NODE:'1',WCU_DSH_HOST:'1',WCU_IMAGE_MODE:'file',WCU_BROWSER_HEADLESS:'0',WCU_BROWSER_ENABLED:'1',WCU_COMPUTER_USE_ENABLED:'1'};delete env.NODE_OPTIONS;
 const child=spawn(ELECTRON,[path.join(PLUGIN,'mcp','server.mjs')],{stdio:['pipe','pipe','pipe'],env});
 let id=1;
 try{
  await mcp(child,id++,'initialize',{protocolVersion:'2024-11-05',capabilities:{},clientInfo:{name:'compat-calibration',version:'1'}});
  child.stdin.write(JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized'})+'\n');
  const opened=parse(await mcp(child,id++,'tools/call',{name:'windows_computer_use_set_value',arguments:{elementId:'dsh:new-tab',value:launcher,observeAfter:'none'}}));
  const entryId=opened.data?.opened?.id;
  if(!entryId)throw Error('calibration entry not opened: '+JSON.stringify(opened.data).slice(0,500));
  const found=parse(await mcp(child,id++,'tools/call',{name:'windows_computer_use_find',arguments:{browserTab:entryId,query:'新建验收窗口'}}));
  const text=JSON.stringify(found.data);
  const btn=found.data?.results?.[0]?.id ? [null,found.data.results[0].id] : null;
  let clickRes=null;
  if(btn)clickRes=parse(await mcp(child,id++,'tools/call',{name:'windows_computer_use_click',arguments:{browserTab:entryId,elementId:btn[1]}}));
  let childCheck=null;
  if(btn&&clickRes?.ok){
    await new Promise(r=>setTimeout(r,2200));
    const wins=parse(await mcp(child,id++,'tools/call',{name:'windows_computer_use_list_windows',arguments:{}}));
    const allTabs=(wins.data?.browserLane?.browsers||[]).flatMap(b=>b.tabs||[]);
    const childTab=allTabs.find(t=>t.id!==entryId&&(t.url||'').includes('/0'));
    if(childTab){const read=parse(await mcp(child,id++,'tools/call',{name:'windows_computer_use_find',arguments:{browserTab:childTab.id,query:'校准通过'}}));childCheck={tabId:childTab.id,url:childTab.url,read:read.data?.results||[],raw:read.data?.raw||null};}else{childCheck={noChildTab:true,tabs:allTabs.map(t=>({id:t.id,url:t.url}))};}
  }
  const out={at:new Date().toISOString(),entryId,launcher,plainNewTabViewport:opened.data?.viewport??{status:'unspecified'},buttonFound:Boolean(btn),clickOk:Boolean(clickRes?.ok),childCheck,treeSnippet:text.slice(0,1200)};
  fs.writeFileSync(path.join(OUT,'compat-calibration.json'),JSON.stringify(out,null,2));
  console.log(JSON.stringify(out,null,2));
 }finally{child.kill();serve.kill();}
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
