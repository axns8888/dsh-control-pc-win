import {readFile,writeFile} from 'node:fs/promises';import {McpTestClient} from './mcp-test-client.mjs';import path from 'node:path';
const version=JSON.parse(await readFile(new URL('../package.json',import.meta.url))).version,modes=[],componentModes=[];
const measure=async(label,extraEnv)=>{
 const env={...process.env,DSHCW_SETTINGS_JSON:'{}',...extraEnv};delete env.DSHCW_ENABLED_TOOLS;
 const client=new McpTestClient(process.execPath,[path.resolve(import.meta.dirname,'../mcp/server.mjs')],{env});
 try{const init=await client.init(),{tools}=await client.request('tools/list'),serialized=JSON.stringify({tools});return {mode:label,tools:tools.length,utf16CodeUnits:serialized.length,utf8Bytes:Buffer.byteLength(serialized),instructionsUtf16CodeUnits:(init.instructions??'').length};}finally{client.close();}
};
for(const mode of ['full','lite','lazy'])modes.push(await measure(mode,{DSHCW_TOOL_MODE:mode,DSHCW_COMPUTER_USE_ENABLED:'1',DSHCW_BROWSER_ENABLED:'1'}));
for(const [label,extraEnv] of [
 ['browserOnly',{DSHCW_TOOL_MODE:'full',DSHCW_COMPUTER_USE_ENABLED:'0',DSHCW_BROWSER_ENABLED:'1',DSHCW_SETTINGS_JSON:JSON.stringify({computerUseEnabled:false,browserEnabled:true})}],
 ['browserOnlyLazy',{DSHCW_TOOL_MODE:'lazy',DSHCW_COMPUTER_USE_ENABLED:'0',DSHCW_BROWSER_ENABLED:'1',DSHCW_SETTINGS_JSON:JSON.stringify({computerUseEnabled:false,browserEnabled:true})}],
 ['desktopOnly',{DSHCW_TOOL_MODE:'full',DSHCW_COMPUTER_USE_ENABLED:'1',DSHCW_BROWSER_ENABLED:'0',DSHCW_SETTINGS_JSON:JSON.stringify({computerUseEnabled:true,browserEnabled:false})}],
 ['disabled',{DSHCW_TOOL_MODE:'full',DSHCW_COMPUTER_USE_ENABLED:'0',DSHCW_BROWSER_ENABLED:'0',DSHCW_SETTINGS_JSON:JSON.stringify({computerUseEnabled:false,browserEnabled:false})}]
])componentModes.push(await measure(label,extraEnv));
const report={version,measurement:'JSON.stringify({tools: tools/list.tools}); instructions measured separately; no token estimate',modes,componentModes};
if(process.argv.includes('--write'))await writeFile(new URL('../docs/tool-context-sizes.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
