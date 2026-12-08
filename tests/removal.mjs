import assert from 'node:assert/strict';
import {bundle} from './browser-bundle.mjs';
const {chromium}=await import(process.argv[2]);
const browser=await chromium.launch({headless:true,channel:'chrome'});
try{
 const page=await browser.newPage();
 await page.route('http://graph.test/',r=>r.fulfill({contentType:'text/html',body:'<div id="graph" style="width:730px;height:920px"></div>'}));
 await page.goto('http://graph.test/');await page.addScriptTag({content:bundle.outputFiles[0].text});
 await page.evaluate(()=>{
  window.rows=Array.from({length:7},(_,i)=>({id:'n'+i,ref:{id:'n'+i},name:'Node'+i,parent:i?'n0':undefined,status:'idle'}));
  window.controller=Graph.mount(document.querySelector('#graph'),()=>{},()=>{},{surface0:'#fff',foreground:'#111',border:'#ddd'},async()=>({}));controller.update(rows);
 });
 await page.waitForFunction(()=>testSimulation.alpha()<testSimulation.alphaMin());
 const result=await page.evaluate(async()=>{
  const positions=()=>Object.fromEntries(testSimulation.nodes().map(n=>[n.agent.id,[n.x,n.y]]));
  const before=positions();const original=testSimulation;
  controller.update(rows.map(n=>({...n,name:n.name+' renamed',status:'closed'})));
  const unchanged=JSON.stringify(before)===JSON.stringify(positions()) && original===testSimulation;
  const pinned=testSimulation.nodes().find(n=>n.agent.id==='n1');pinned.fx=pinned.x;pinned.fy=pinned.y;
  controller.update(rows.slice(0,-1));
  const alpha=testSimulation.alpha();
  await new Promise(r=>setTimeout(r,600));
  const after=positions();const movement=Object.keys(after).filter(id=>id!=='n1').map(id=>Math.hypot(after[id][0]-before[id][0],after[id][1]-before[id][1]));
  const pinnedStill=after.n1[0]===before.n1[0]&&after.n1[1]===before.n1[1];
  const visibleNodes=document.querySelectorAll('g.node').length;
  controller.dispose();return {unchanged,alpha,pinnedStill,visibleNodes,maxMovement:Math.max(...movement)};
 });
 assert.equal(result.unchanged,true);assert.equal(result.pinnedStill,true);assert.equal(result.visibleNodes,6);assert(result.alpha>0.1);assert(result.maxMovement>0.1);
 console.log(JSON.stringify(result));
}finally{await browser.close()}
