import {readFile} from 'node:fs/promises';
import {build} from 'esbuild';
// Pass the local Playwright module URL; no browser installation or desktop UI is used.
export const bundle=await build({entryPoints:['client/web.js'],bundle:true,write:false,format:'iife',globalName:'Graph',plugins:[{name:'test-browser',setup(b){
 b.onResolve({filter:/^react-native$/},()=>({path:'rn',namespace:'shim'}));
 b.onLoad({filter:/.*/,namespace:'shim'},()=>({contents:"export const Platform={OS:'web'}"}));
 b.onLoad({filter:/physics\.js$/},async args=>({contents:(await readFile(args.path,'utf8')).replace('return configure(forceSimulation', 'return globalThis.testSimulation=configure(forceSimulation'),loader:'js'}));
}}]});
