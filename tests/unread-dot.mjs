import assert from 'node:assert/strict';
import {bundle} from './browser-bundle.mjs';
const {chromium} = await import(process.argv[2]);
const browser = await chromium.launch({channel:'chrome',headless:true});
try {
  const page = await browser.newPage();
  await page.route('http://graph.test/', r => r.fulfill({contentType:'text/html',
    body:'<div id="graph" style="width:800px;height:600px"></div>'}));
  await page.goto('http://graph.test/');
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  const samples = await page.evaluate(() => {
    const id='worker', graph=document.querySelector('#graph');
    const agent={id,ref:{id},name:'Review',status:'idle',attention:true,waiting:true};
    const key='paseo-agent-graph-positions-v4:test';
    const snapshot={nodes:[{id,x:0,y:0}],pan:{x:0,y:0},viewBox:'-400 -300 800 600',zoom:1};
    localStorage.setItem(key,JSON.stringify(snapshot));
    const ctrl=Graph.mount(graph,()=>{},()=>{},{surface0:'#18181b',foreground:'#fff'},()=>{},undefined,'test');
    ctrl.update([agent]);
    const samples=[.35,1,3,10].map(zoom=>{
      localStorage.setItem(key,JSON.stringify({...snapshot,zoom}));
      window.dispatchEvent(new Event(key));
      const dot=graph.querySelector('.unread-dot'), badge=graph.querySelector('.question-badge circle');
      const blue=dot.getBoundingClientRect(), red=badge.getBoundingClientRect();
      const style=getComputedStyle(dot);
      return {diameter:blue.width, gap:blue.left-1-(red.right+red.width*.04),
        stroke:style.stroke, effect:style.vectorEffect, order:style.paintOrder};
    });
    ctrl.dispose();
    return samples;
  });
  for(const sample of samples){
    assert.ok(sample.diameter>=9.99 && sample.diameter<=16.01);
    assert.ok(sample.gap>=.99, 'separate the painted edges of both badges');
    assert.equal(sample.stroke,'rgb(255, 255, 255)');
    assert.equal(sample.effect,'non-scaling-stroke');
    assert.match(sample.order,/^stroke/);
  }
  assert.ok(Math.abs(samples[0].diameter-10)<.01);
  assert.ok(samples[2].diameter>10 && samples[2].diameter<16);
  assert.ok(Math.abs(samples.at(-1).diameter-16)<.01);
  console.log('Unread blue diameters at four zoom levels:',samples.map(s=>s.diameter.toFixed(1)).join(', '));
} finally {await browser.close();}
