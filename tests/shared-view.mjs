import assert from 'node:assert/strict';
import {bundle} from './browser-bundle.mjs';
const {chromium} = await import(process.argv[2]);
const browser = await chromium.launch({channel:'chrome',headless:true});
try {
  const context = await browser.newContext({viewport:{width:1920,height:900}});
  context.setDefaultTimeout(7000);
  await context.route('http://graph.test/', route=>route.fulfill({contentType:'text/html',
    body:'<meta charset=utf-8><style>body{margin:0}section{margin-left:auto;width:800px;height:850px}</style><section id="a"></section><section id="b" style="display:none"></section>'}));
  async function setup(page, initialWidth=800) {
    page.on('pageerror',console.error);
    await page.goto('http://graph.test/');
    await page.addScriptTag({content:bundle.outputFiles[0].text});
    await page.locator('#a').evaluate((el,w)=>{el.style.width=w+'px'},initialWidth);
    await page.evaluate(()=>{
      window.rows = ['Orchestrator','Design Lead','Examples','Data','Review'].map((name,i)=>({name,id:String(i),ref:{id:String(i)},status:'idle',parent:i?'0':undefined}));
      window.mount = (id,host='sample-host')=>{
        const ctrl = Graph.mount(document.getElementById(id),()=>{},()=>{},{surface0:'#ffffff',foreground:'#171717'},()=>{},undefined,host);
        ctrl.update(rows);
        return ctrl;
      };
      window.state = id=>{
        const el=document.getElementById(id);
        return [el.querySelector('svg[role=group]').getAttribute('viewBox'),el.querySelector('.camera').getAttribute('transform'),
          ...Array.from(el.querySelectorAll('.node'),n=>n.getAttribute('transform'))];
      };
      window.first=mount('a');
    });
  }
  const one=await context.newPage();
  await setup(one);
  await one.waitForFunction(()=>testSimulation.alpha()<testSimulation.alphaMin());
  const two=await context.newPage();
  await setup(two,180);
  await two.locator('#a').evaluate(el=>{el.style.width='800px'});
  const diameters = page => page.locator('#a .node .disc').evaluateAll(
    nodes=>nodes.map(node=>Number(node.getBoundingClientRect().width.toFixed(2))));
  assert.deepEqual(await diameters(two),await diameters(one),'same size after different initial widths');
  const radii=await two.evaluate(()=>testSimulation.nodes().map(n=>Number(n.radius.toFixed(2))));
  assert.deepEqual(radii,[22.1,12.92,10.2,10.2,10.2],'preferred large hub, lead and worker radii');
  const state=(page,id='a')=>page.evaluate(id=>state(id),id);
  assert.deepEqual(await state(one),await state(two));
  await one.evaluate(()=>{window.second=mount('b');});
  const canvas=one.locator('#a svg[role=group]');
  await canvas.hover({position:{x:80,y:70}});
  await one.mouse.wheel(0,-80);
  await one.waitForFunction(()=>!state('a')[1].includes('scale(1)'));
  await one.mouse.down();await one.mouse.move(1290,160,{steps:7});await one.mouse.up();
  const camera=await state(one);
  await two.waitForFunction(expected=>JSON.stringify(state('a'))===JSON.stringify(expected),camera);
  const node=await one.locator('#a .node .disc').first().boundingBox();
  const x=node.x+node.width/2,y=node.y+node.height/2;
  await one.mouse.move(x,y);await one.mouse.down();await one.mouse.move(x+55,y+35,{steps:8});
  await one.waitForTimeout(80);
  assert.deepEqual(await state(two),camera,'no drag tick transmitted');
  await one.mouse.up();
  await two.waitForFunction(before=>state('a')[2]!==before,camera[2]);
  await one.evaluate(()=>{document.querySelector('#a').style.display='none';document.querySelector('#b').style.display='block';});
  await one.waitForFunction(()=>document.querySelector('#b .camera'));
  const restored=await state(one,'b');
  await two.waitForFunction(expected=>JSON.stringify(state('a'))===JSON.stringify(expected),restored);
  await one.waitForTimeout(400);
  assert.deepEqual(await state(one,'b'),restored,'hidden panel restored without motion');
  await two.locator('#a svg[role=group]').hover({position:{x:50,y:40}});
  await two.mouse.wheel(0,75);
  await one.waitForFunction(old=>state('b')[1]!==old,restored[1]);
  assert.deepEqual(await state(one,'b'),await state(two));
  await one.evaluate(()=>{first.dispose();document.querySelector('#a').style.display='block';window.first=mount('a');});
  assert.deepEqual(await state(one),await state(two),'remount');
  // Both panels now share one document. The browser sends no native storage event here.
  await one.locator('#a svg[role=group]').hover({position:{x:25,y:40}});
  const previousCamera=(await state(one))[1];
  await one.mouse.wheel(0,-90);
  await one.waitForFunction(before=>state('b')[1]!==before,previousCamera);
  assert.deepEqual(await state(one,'b'),await state(one));

  await one.evaluate(()=>{document.querySelector('#b').style.display='none';});
  await one.locator('#a .graph-settings > summary').click();
  await one.getByRole('button',{name:'Use current width ratio',exact:true}).click();
  await one.locator('#a .graph-settings > summary').click();
  const badge=one.locator('#a output');
  assert.equal(await badge.isVisible(),false);
  await one.evaluate(()=>{document.body.style.cursor='col-resize';document.querySelector('#a').style.width='848px';});
  await badge.waitFor({state:'visible'});
  assert.match(await badge.innerText(),/44.2% · 848px \/ 41.7%/);
  await one.evaluate(()=>document.querySelector('#a').style.width='803px');
  await one.waitForFunction(()=>getComputedStyle(document.querySelector('#a output')).color==='rgb(22, 115, 61)');
  if(process.argv[3])await one.locator('#a').screenshot({path:process.argv[3]});
  await one.evaluate(()=>{window.dispatchEvent(new PointerEvent('pointerup'));document.body.style.cursor='';});
  assert.equal(await badge.isVisible(),false);
  console.log('Two windows + two workspace panels: wheel, pan, release-only drag, restore, remount and width guide passed');
} finally {await browser.close();}

