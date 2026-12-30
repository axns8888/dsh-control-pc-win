#!/usr/bin/env node
'use strict';
// End-to-end Devflow handoff: viewport.cjs plan -> live MCP dispatch -> viewport.cjs verify.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawn,spawnSync}=require('node:child_process');
const PROJECT=process.env.DSH_VIEWPORT_PROJECT||'D:\\Coding\\Axns8888\\skill-repo';
const PLUGIN=process.env.DSH_VIEWPORT_PLUGIN||path.join(os.homedir(),'.dsh','profiles','desktop','node_modules','dsh-control-windows');
const ELECTRON='F:\\Tools\\DeepSeek Harness\\DeepSeek Harness.exe';
const OUT=path.join('D:\\Coding\\Axns6666\\dsh-control-pc-win','dist','viewport','evidence');
const VIEWPORT=path.join(PROJECT,'skills','dsh-browser-execution','viewport.cjs');
function mcp(child,id,method,params){return new Promise((resolve,reject)=>{let pending='';const timer=setTimeout(()=>reject(Error('timeout '+method)),60000);const onData=d=>{pending+=d;let i;while((i=pending.indexOf('\n'))>=0){const line=pending.slice(0,i);pending=pending.slice(i+1);let m;try{m=JSON.parse(line)}catch{continue}if(m.id===id){clearTimeout(timer);child.stdout.off('data',onData);m.error?reject(Error(JSON.stringify(m.error))):resolve(m.result)}}};child.stdout.on('data',onData);child.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n')})}
function parse(r){const t=r?.content?.find(c=>c.type==='text')?.text||'';try{return JSON.parse(t)}catch{return {raw:t.slice(0,1000)}}}
async function main(){
 fs.mkdirSync(OUT,{recursive:true});
 const plan=JSON.parse(spawnSync(process.execPath,[VIEWPORT,'plan','--project',PROJECT],{encoding:'utf8'}).stdout);
 if(!plan.enabled||!plan.native)throw Error('Devflow plan did not produce a native descriptor');
 const env={...process.env,ELECTRON_RUN_AS_NODE:'1',DSHCW_DSH_HOST:'1',DSHCW_IMAGE_MODE:'file',DSHCW_BROWSER_HEADLESS:'0',DSHCW_BROWSER_ENABLED:'1',DSHCW_COMPUTER_USE_ENABLED:'1'};delete env.NODE_OPTIONS;
 const child=spawn(ELECTRON,[path.join(PLUGIN,'mcp','server.mjs')],{stdio:['pipe','pipe','pipe'],env});let id=1;
 try{
  await mcp(child,id++,'initialize',{protocolVersion:'2024-11-05',capabilities:{},clientInfo:{name:'devflow-handoff',version:'1'}});
  child.stdin.write(JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized'})+'\n');
  const listed=await mcp(child,id++,'tools/list',{});
  const names=new Set((listed.tools||[]).map(t=>t.name));
  const tool=plan.native.toolCandidates.find(name=>names.has(name.replace(/^mcp__[a-z0-9]+__/i,''))&&names.has(name.split('__')[2]));
  const short=tool?tool.split('__')[2]:null;
  if(!short||!names.has(short))throw Error('no matching set_value tool in installed plugin; candidates='+JSON.stringify(plan.native.toolCandidates));
  const args={elementId:plan.native.elementId,value:'about:blank',viewport:plan.native.viewport,observeAfter:'none'};
  const raw=await mcp(child,id++,'tools/call',{name:short,arguments:args});
  const result=parse(raw);
  const verify=spawnSync(process.execPath,[VIEWPORT,'verify','--project',PROJECT,'--result',JSON.stringify({...result,isError:Boolean(raw.isError)})],{encoding:'utf8'});
  const verifyJson=JSON.parse(verify.stdout.trim().split(/\r?\n/)[0]);
  const out={at:new Date().toISOString(),plugin:PLUGIN,planNativeTool:plan.native.tool,dispatchedTool:short,target:plan.native.viewport,resultOk:!raw.isError&&result.ok,viewportStatus:result.viewport?.status,actual:result.viewport?.actual,opened:result.opened?.id,verifyExitCode:verify.status,verify:verifyJson};
  fs.writeFileSync(path.join(OUT,'devflow-handoff.json'),JSON.stringify(out,null,2));
  console.log(JSON.stringify(out,null,2));
  if(verify.status!==0)process.exitCode=1;
 }finally{child.kill();}
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
