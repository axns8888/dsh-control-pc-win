#!/usr/bin/env node
'use strict';
// End-to-end project isolation: two projects with different browser configs,
// driven dynamically from each project's .devflow/environment.json.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawn,spawnSync}=require('node:child_process');
const PROJECT=process.env.DSH_VIEWPORT_PROJECT||'D:\\Coding\\Axns8888\\skill-repo';
const PLUGIN=path.join(os.homedir(),'.dsh','profiles','desktop','node_modules','dsh-computer-use-win');
const ELECTRON='F:\\Tools\\DeepSeek Harness\\DeepSeek Harness.exe';
const {saveEnvironment}=require(path.join(PROJECT,'skills','axns-devflow','scripts','lib','portable-environment.cjs'));
const OUT=path.join('D:\\Coding\\Axns6666\\dsh-control-pc-win','dist','viewport','evidence');
function mcp(child,id,method,params){return new Promise((resolve,reject)=>{let pending='';const timer=setTimeout(()=>reject(Error('timeout '+method)),60000);const onData=d=>{pending+=d;let i;while((i=pending.indexOf('\n'))>=0){const line=pending.slice(0,i);pending=pending.slice(i+1);let m;try{m=JSON.parse(line)}catch{continue}if(m.id===id){clearTimeout(timer);child.stdout.off('data',onData);m.error?reject(Error(JSON.stringify(m.error))):resolve(m.result)}}};child.stdout.on('data',onData);child.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n')})}
function parse(r){const t=r?.content?.find(c=>c.type==='text')?.text||'';try{return {ok:!r.isError,data:JSON.parse(t)}}catch{return {ok:!r.isError,data:{raw:t.slice(0,1000)}}}}
function makeProject(name,width,height,enabled){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'viewport-'+name+'-'));
 const preset={id:'proj_'+name,name:'项目 '+name,width,height};
 const browser={version:1,enabled,defaultPreset:preset.id,presets:[preset],matrix:[preset.id],overrides:[]};
 saveEnvironment(dir,{version:1,browser,dsh:{defaultEnabled:false}},'missing');
 return dir;
}
async function main(){
 fs.mkdirSync(OUT,{recursive:true});
 const A=makeProject('a',1600,900,true);
 const B=makeProject('b',1366,768,true);
 const C=makeProject('c',1920,1080,false);
 const env={...process.env,ELECTRON_RUN_AS_NODE:'1',WCU_DSH_HOST:'1',WCU_IMAGE_MODE:'file',WCU_BROWSER_HEADLESS:'0',WCU_BROWSER_ENABLED:'1',WCU_COMPUTER_USE_ENABLED:'1'};delete env.NODE_OPTIONS;
 const child=spawn(ELECTRON,[path.join(PLUGIN,'mcp','server.mjs')],{stdio:['pipe','pipe','pipe'],env});
 let id=1;const results=[];
 try{
  await mcp(child,id++,'initialize',{protocolVersion:'2024-11-05',capabilities:{},clientInfo:{name:'project-isolation',version:'1'}});
  child.stdin.write(JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized'})+'\n');
  for(const [label,dir,expected] of [['projectA',A,{width:1600,height:900}],['projectB',B,{width:1366,height:768}],['projectC-disabled',C,null]]){
   const plan=JSON.parse(spawnSync(process.execPath,[path.join(PROJECT,'skills','dsh-browser-execution','viewport.cjs'),'plan','--project',dir],{encoding:'utf8'}).stdout);
   const args={elementId:'dsh:new-tab',value:'about:blank',observeAfter:'none'};
   if(plan.native)args.viewport=plan.native.viewport;
   const res=parse(await mcp(child,id++,'tools/call',{name:'windows_computer_use_set_value',arguments:args}));
   const vp=res.data?.viewport??null;
   const ok=expected ? (vp?.status==='applied_verified'&&vp?.actual?.width===expected.width&&vp?.actual?.height===expected.height) : (vp?.status==='unspecified');
   results.push({label,project:dir,planEnabled:plan.enabled,planTarget:plan.targets[0],opened:res.data?.opened?.id,viewportStatus:vp?.status,actual:vp?.actual,ok,at:new Date().toISOString()});
  }
  const summary={at:new Date().toISOString(),allOk:results.every(r=>r.ok),results};
  fs.writeFileSync(path.join(OUT,'project-isolation.json'),JSON.stringify(summary,null,2));
  console.log(JSON.stringify(summary,null,2));
 }finally{child.kill();for(const d of [A,B,C])fs.rmSync(d,{recursive:true,force:true});}
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
