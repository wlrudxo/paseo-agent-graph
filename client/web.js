import {viewStore, sameTopology} from './shared-view.js';
import {widthGuide} from './width-guide.js';
import { Platform } from 'react-native';
import { createNodeMenu } from './menu.js';
import {settingsPanel, defaults, forceDefaults} from './settings-panel.js';
import {ui, protectedId, protectedTitle} from '../shared/profile.js';
import { runningColor } from './colors';
import { modelStyle, smartLabel, withUnread, connectNodes, stateLabel } from './presentation.js';
import { renderNode, positionUnreadDot, questionBadgeGeometry, nodeRole, nodeState, labelOuterRadius } from './nodes.js';
import { createSimulation, configure } from './physics.js';
function graphLayout(agents, previous, width=520, height=850, settings=defaults) {
  const sorted = [...agents].sort((a,b)=>a.id.localeCompare(b.id));
  const old = new Map(previous?.nodes.map(n=>[n.agent.id,n]) || []);
  const golden = Math.PI*(3-Math.sqrt(5));
  const nodes = sorted.map((agent,i)=>{
    const prior=old.get(agent.id), chars=Array.from(agent.name || agent.id);
    return {agent, settings, label:smartLabel(agent.name || agent.id),
      x:prior?.x ?? Math.cos(i*golden)*Math.sqrt(i)*34,
      y:prior?.y ?? Math.sin(i*golden)*Math.sqrt(i)*64,
      vx:0, vy:0, fx:prior?.fx, fy:prior?.fy, neighbors:new Set()};
  });
  const {index, links}=connectNodes(nodes);
  for(const n of nodes){
    const role=nodeRole(n.agent,settings),base=4+2*Math.pow(n.neighbors.size,.76);
    n.baseRadius=Math.min(24,role==='featured'?Math.max(13,base):role==='branch'?Math.max(7.6,base):base);
    n.radius=1.7*n.baseRadius;
  }
  const children=new Map(nodes.map(n=>[n,[]]));
  for(const {source,target} of links)children.get(source).push(target);
  const visited=new Set();
  function weight(n,path=new Set()){
    if(path.has(n))return 1;
    return Math.max(1,children.get(n).reduce((sum,c)=>sum+weight(c,new Set([...path,n])),0));
  }
  const roots=nodes.filter(n=>!index.has(n.agent.parent));
  roots.sort((a,b)=>weight(b)-weight(a));
  const radius=Math.max(150,(nodes.length?weight(roots[0] || nodes[0]):1)*11);
  function place(n,start,end,depth,originX=0,originY=0,baseRadius=radius){
    if(visited.has(n))return;
    visited.add(n);
    const angle=(start+end)/2,ring=depth===0?0:baseRadius+(depth-1)*130;
    n.anchorX=originX+Math.cos(angle)*ring;n.anchorY=originY+Math.sin(angle)*ring;
    if(!old.has(n.agent.id)){n.x=n.anchorX;n.y=n.anchorY}
    const kids=children.get(n),total=kids.reduce((sum,c)=>sum+weight(c),0);
    let cursor=start;
    for(const child of kids){
      const span=(end-start)*weight(child)/total;
      place(child,cursor,cursor+span,depth+1,originX,originY,baseRadius);cursor+=span;
    }
  }
  let offset=0;
  for(const root of roots){
    const before=new Set(visited);
    place(root,-Math.PI,Math.PI,0,0,0,Math.max(110,weight(root)*11));
    const group=nodes.filter(n=>visited.has(n)&&!before.has(n));
    const vertical=height>=width,axis=vertical?'anchorY':'anchorX';
    const low=Math.min(...group.map(n=>n[axis]-n.radius));
    const high=Math.max(...group.map(n=>n[axis]+n.radius));
    for(const n of group){
      n[axis]+=offset-low;
      if(!old.has(n.agent.id)){n.x=n.anchorX;n.y=n.anchorY}
    }
    offset+=high-low+70;
  }
  const detached=nodes.filter(n=>!visited.has(n));
  detached.forEach((n,i)=>{
    const angle=2*Math.PI*i/Math.max(1,detached.length);
    n.anchorX=Math.cos(angle)*(radius+300);n.anchorY=Math.sin(angle)*(radius+300);
    if(!old.has(n.agent.id)){n.x=n.anchorX;n.y=n.anchorY}
  });
  if(nodes.length){
    const left=Math.min(...nodes.map(n=>n.x-24)),right=Math.max(...nodes.map(n=>n.x+24));
    const top=Math.min(...nodes.map(n=>n.y-24)),bottom=Math.max(...nodes.map(n=>n.y+38));
    const w=Math.max(190,(right-left)/.85),h=Math.max(190,(bottom-top)/.85);
    return {nodes,links,viewBox:[(left+right-w)/2,(top+bottom-h)/2,w,h].join(' ')};
  }
  const span=Math.max(190,Math.sqrt(nodes.length)*86);
  return {nodes,links,viewBox:[-span/2,-span*.8,span,span*1.6].join(' ')};
}

const ns='http://www.w3.org/2000/svg';
function svgEl(tag,attrs={}) {
  const node=document.createElementNS(ns,tag);
  for(const [key,value] of Object.entries(attrs))node.setAttribute(key,String(value));
  return node;
}

function formatTime(value){
  const date=new Date(value);
  if(Number.isNaN(+date))return '';
  return (date.getMonth()+1)+'/'+date.getDate()+'('+ui.weekdays[date.getDay()]+') '+String(date.getHours()).padStart(2,'0')+':'+String(date.getMinutes()).padStart(2,'0');
}
export function mount(container,open,details,colors,archive,actions={refresh:async()=>{},save:async()=>false,edit:(_values)=>{}}, host=''){
  if(Platform.OS!=='web')return;
  container.classList.add('paseo-force');
  container.style.setProperty('--graph-ink',colors.foreground);
  const light=runningColor(colors.surface0)==='#268ae0';
  // Paseo agent-stream/view.tsx container uses theme.colors.surface0.
  container.style.setProperty('--graph-bg',colors.surface0);
  container.style.background='var(--graph-bg)';
  container.style.setProperty('--graph-edge',light?'#d5d5d3':'#404044');
  container.style.setProperty('--graph-edge-trunk',light?'#a7a7a5':'#666669');
  container.style.setProperty('--graph-ink-featured',light?'#0F172A':'#F8FAFC');
  container.style.setProperty('--graph-ink-branch',light?'#1E293B':'#E2E8F0');
  container.style.setProperty('--graph-ink-leaf',light?'#475569':'#94A3B8');
  container.style.setProperty('--graph-cobalt',light?'#3B6CE8':'#82A5FF');
  container.style.setProperty('--graph-label-focus',light?'#1D4ED8':'#ABC2FF');
  container.style.setProperty('--graph-label-neighbor',light?'#1E3A8A':'#BDD0FF');
  const style=document.createElement('style');
  style.textContent=".paseo-force svg{width:100%;height:100%;display:block;touch-action:none;user-select:none;cursor:default}.paseo-force svg:active{cursor:default}.paseo-force .edge{stroke:var(--graph-edge);stroke-width:.9;stroke-linecap:round}.paseo-force .edge.trunk{stroke:var(--graph-edge-trunk);stroke-width:1.25}.paseo-force .node .orbit{fill:none;stroke-width:1.55;stroke-linecap:round;stroke-dasharray:58 42;animation:paseo-graph-spin .75s linear infinite;transform-box:fill-box;transform-origin:center}.paseo-force .node-label{paint-order:stroke;stroke:var(--graph-bg);stroke-width:3.6px;stroke-linejoin:round;pointer-events:none;fill:var(--graph-ink);font:12px Pretendard,\"Segoe UI\",\"Malgun Gothic\",sans-serif}.paseo-force .node-label.role-featured{font-weight:700;fill:var(--graph-ink-featured)}.paseo-force .node-label.role-branch{font-weight:600;fill:var(--graph-ink-branch)}.paseo-force .node-label.role-leaf{font-weight:400;fill:var(--graph-ink-leaf)}.paseo-force .node{cursor:default;outline:none}.paseo-force .node:focus{outline:none}.paseo-force .node:active{cursor:default}.paseo-force .node.faded{opacity:.42}.paseo-force .edge.faded{opacity:.28}.paseo-force .edge.nearby{stroke:var(--graph-cobalt);stroke-width:2.35;opacity:.95}.paseo-force .node-label.nearby{font-weight:650;fill:var(--graph-label-neighbor)}.paseo-force .node-label.focal{font-weight:700;fill:var(--graph-label-focus)}.paseo-force .node-label.faded{opacity:.42}";
  style.textContent+='.paseo-force .hover-aura{display:none}.paseo-force .node.nearby .hover-aura{display:block;fill:var(--graph-cobalt);opacity:.16}.paseo-force .node.focal .hover-aura{opacity:.20}';
  style.textContent+='@keyframes paseo-graph-spin{to{transform:rotate(360deg)}}.paseo-force.paused .node.running .orbit{animation-play-state:paused}.paseo-force button:hover,.paseo-force summary:hover{background:var(--graph-hover)!important}.paseo-force summary{list-style:none}';
  container.style.setProperty('--graph-hover',colors.surface2 || '#88888822');
  function visibility(){container.classList.toggle('paused',document.hidden || container.clientWidth<=0 || container.clientHeight<=0)}
  visibility();
  let legacy = {};
  try {
    const old = JSON.parse(localStorage.getItem('paseo-agent-graph-forces-v3') || '{}');
    for (const key of Object.keys(forceDefaults)) if (Number.isFinite(old[key])) legacy[key] = old[key];
  } catch {}
  let settings = {...defaults, ...legacy};
  container.style.position='relative';
  const toolbar=document.createElement('div');
  toolbar.style.cssText='position:absolute;right:8px;top:8px;z-index:2;display:flex;align-items:flex-start;gap:5px';
  const fitButton=document.createElement('button');
  fitButton.title=ui.fit;fitButton.setAttribute('aria-label',ui.fit);
  fitButton.style.cssText='border:0;border-radius:5px;background:var(--graph-bg);color:var(--graph-ink);padding:6px;cursor:pointer';
  // Lucide Maximize; license retained in client/vendor/LUCIDE-LICENSE.txt.
  const icon=svgEl('svg',{viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':2,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':true});
  icon.style.cssText='width:16px;height:16px;cursor:inherit';
  for(const d of ['M8 3H5a2 2 0 0 0-2 2v3','M21 8V5a2 2 0 0 0-2-2h-3','M3 16v3a2 2 0 0 0 2 2h3','M16 21h3a2 2 0 0 0 2-2v-3'])icon.append(svgEl('path',{d}));
  fitButton.append(icon);
  const controls=document.createElement('details');
  controls.style.cssText='background:var(--graph-bg);color:var(--graph-ink);border-radius:6px;padding:6px;font:12px sans-serif';
  const toggle=document.createElement('summary');toggle.textContent='⚙';toggle.setAttribute('aria-label',ui.settings);toggle.title=ui.settings;toggle.style.cursor='pointer';controls.append(toggle);
  let settle=()=>{};
  controls.className='graph-settings';
  style.textContent += `
    .graph-settings{max-height:calc(100% - 16px);overflow:auto}
    .graph-settings[open]{box-shadow:0 2px 12px #0003;border:1px solid var(--graph-edge)}
    .graph-settings details{padding:4px;border-bottom:1px solid var(--graph-edge)}
    .graph-settings details summary{cursor:pointer;list-style:revert;padding:3px}
    .graph-settings fieldset{border:0;margin:3px 0;padding:0}
    .graph-settings legend{font-weight:600;padding:2px 3px}
    .graph-settings label{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:3px}
    .graph-settings input:not([type=checkbox]){width:92px;box-sizing:border-box}
    .graph-settings input[type=color]{height:20px}
    .graph-settings button{background:var(--graph-bg);color:var(--graph-ink);border:0;padding:4px;cursor:pointer}
    .graph-settings button:disabled{opacity:.45}`;
  toolbar.style.maxHeight='calc(100% - 16px)';
  const panel=settingsPanel(controls, patch=>{
    controller.configure({...settings,...patch});
    actions.edit(settings);
  },actions);
  panel.sync(settings);
  const reset=panel.reset;
  toolbar.append(fitButton,controls);
  container.style.setProperty('--graph-match',light ? '#16733d' : '#78dca2');
  const guide=widthGuide(container,controls);
  let pendingRows=null, writing=false, moving=false, dragging=false;
  const store=viewStore(host,()=>{
    if(writing || dragging)return;
    if(visible())restore(store.read());
    else {simulation?.stop();moving=false}
  });
  let saved=store.initial();
  function visible(){return !document.hidden && container.clientWidth>0 && container.clientHeight>0}
  function save(){
    if(!graph)return;
    saved={zoom,pan,viewBox:graph.viewBox,nodes:graph.nodes.map(n=>({id:n.agent.id,parent:n.agent.parent,x:n.x,y:n.y}))};
    writing=true;
    try {store.write(saved)} finally {writing=false}
  }
  function restore(value){
    if(!value || !graph || !sameTopology(value.nodes,graph.nodes.map(n=>n.agent)))return;
    const byId=new Map(value.nodes.map(n=>[n.id,n]));
    simulation?.alphaTarget(0).stop();moving=false;
    cancelAnimationFrame(fitAnimation);fitPending=false;
    for(const n of graph.nodes){
      const pos=byId.get(n.agent.id);
      n.x=pos.x;n.y=pos.y;n.vx=0;n.vy=0;
    }
    saved=value;zoom=value.zoom;pan=value.pan;graph.viewBox=value.viewBox;
    frame.ownerSVGElement.setAttribute('viewBox',graph.viewBox);
    repaint();camera();
  }
  const hideTip=()=>details(null);
  const nodeMenu=createNodeMenu(container,open,archive,ids=>{
    const archivedIds=new Set(ids);
    controller.update(graph.nodes.map(n=>n.agent).filter(a=>!archivedIds.has(a.ref.id)));
  });
let fitPending=!saved,graph,zoom=saved?.zoom || 1,pan=saved?.pan || {x:0,y:0},frame,simulation,resize,fitAnimation=0;
let repaint=()=>{},updateLabels=()=>{},updateMetadata=()=>{},highlightedIds=null;
function camera(){
  if(frame)frame.setAttribute('transform','translate('+pan.x+' '+pan.y+') scale('+zoom+')');
  updateLabels();
}
function drawGraph(mobile) {
  moving=false;dragging=false;simulation?.stop();cancelAnimationFrame(fitAnimation);
  hideTip();nodeMenu.close();
  container.querySelector(':scope > svg')?.remove();
  const canvas=svgEl('svg',{viewBox:graph.viewBox,role:'group','aria-label':ui.graphDescription});
  fitButton.onclick=()=>{
    if(!graph.nodes.length || container.clientWidth<=0 || container.clientHeight<=0)return;
    cancelAnimationFrame(fitAnimation);fitPending=false;
    const {x:left,y:top,width,height}=frame.getBBox();
    const right=left+width,bottom=top+height;
    const matrix=canvas.getScreenCTM(),rect=canvas.getBoundingClientRect();
    const center=new DOMPoint(rect.left+rect.width/2,rect.top+rect.height/2).matrixTransform(matrix.inverse());
    const targetZoom=Math.min(.9*rect.width/(right-left),.9*rect.height/(bottom-top),1.5)/matrix.a;
    const targetPan={x:center.x-(left+right)*targetZoom/2,y:center.y-(top+bottom)*targetZoom/2};
    const startZoom=zoom,startPan={...pan},start=performance.now();
    function move(now){
      const t=Math.min(1,(now-start)/200),ease=t*t*(3-2*t);
      zoom=startZoom+(targetZoom-startZoom)*ease;
      pan={x:startPan.x+(targetPan.x-startPan.x)*ease,y:startPan.y+(targetPan.y-startPan.y)*ease};
      camera();
      if(t<1)fitAnimation=requestAnimationFrame(move);
      else{fitAnimation=0;save()}
    }
    fitAnimation=requestAnimationFrame(move);
  };
  frame=svgEl('g',{class:'camera'});canvas.append(frame);
  const edgeLayer=svgEl('g'),nodeLayer=svgEl('g'),labelLayer=svgEl('g',{class:'labels'});frame.append(edgeLayer,nodeLayer,labelLayer);
  const edges=graph.links.map(link=>{
    const el=svgEl('line',{class:'edge'});edgeLayer.append(el);return {...link,el};
  });
  let hovered=null,drag=null;
  function showDetails(node) {
    const agent=node.agent;
    details({name:agent.name,role:settings[nodeRole(node.agent,settings)],status:stateLabel(agent.status),
      model:agent.model,tier:ui.tiers[modelStyle(agent.model, agent.provider).tier],workspace:agent.workspace,updated:formatTime(agent.updated)});
  }
  const views=graph.nodes.map(n=>{
    const a=n.agent,status=a.status.toLowerCase();
    const el=svgEl('g',{class:'node '+nodeState(a),tabindex:0,role:'button','aria-label':a.name});
    el.style.pointerEvents='none';
    const glyph=svgEl('g',{class:'glyph'});
    renderNode(glyph,n,light);el.append(glyph);
    const label=svgEl('text',{class:'node-label',y:labelOuterRadius(n)+4,'text-anchor':'middle'});
    label.textContent=n.label;labelLayer.append(label);nodeLayer.append(el);
    el.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();open(n.agent.ref)}};
    function enter(){
      if(drag)return;
      hovered=n;updateLabels();
      showDetails(n);
    }
    function leave(){if(hovered===n){hovered=null;hideTip();updateLabels()}}
    el.onfocus=enter;el.onblur=leave;
    return {n,el,glyph,label,enter,leave};
  });
  updateMetadata=()=>{
    for(const {n,el,glyph,label} of views){
      const a=n.agent;
      el.setAttribute('class','node '+nodeState(a));
      el.setAttribute('aria-label',a.name);
      renderNode(glyph,n,light);
      const chars=Array.from(a.name || a.id);
      label.textContent=smartLabel(a.name || a.id);
    }
    updateLabels();
    if(hovered)showDetails(hovered);
  };
  updateLabels=()=>{
    const scale=canvas.getScreenCTM()?.a*zoom;
    if(!Number.isFinite(scale) || scale<=0)return;
    const occupied = views.map(({n}) => ({x:n.x-n.radius,y:n.y-n.radius,w:2*n.radius,h:2*n.radius}));
    for(const {n,el,glyph,label} of views){
      if(n.agent.waiting){
        const {size,offset}=questionBadgeGeometry(n.radius,scale);
        glyph.querySelector('.question-badge').setAttribute('transform',`translate(${offset},${offset}) scale(${size/10})`);
      }
      if(nodeState(n.agent)==='unread')positionUnreadDot(glyph.querySelector('.unread-dot'),n,scale);
      const role=nodeRole(n.agent,settings);
      const focal=highlightedIds ? highlightedIds.has(n.agent.id) : hovered===n;
      const nearby=highlightedIds ? focal : hovered===n || hovered?.neighbors.has(n);
      const active=highlightedIds!==null || !!hovered;
      el.classList.toggle('faded',active && !nearby);
      el.classList.toggle('nearby',!!nearby);
      el.classList.toggle('focal',focal);
      label.classList.toggle('role-featured',role==='featured');
      label.classList.toggle('role-branch',role==='branch');
      label.classList.toggle('role-leaf',role==='leaf');
      label.classList.toggle('nearby',!!nearby);
      label.classList.toggle('focal',focal);
      label.classList.toggle('faded',active && !nearby);
      const targetPx=role==='featured'?17:role==='branch'?15:13;
      label.style.fontSize=Math.max(targetPx,targetPx/scale)+'px';
      label.style.strokeWidth=(2/scale)+'px';
      label.style.display=nearby || role!=='leaf' || n.agent.waiting || nodeState(n.agent)!=='idle' || n.neighbors.size>=3 || scale>=1.05/(1+.055*n.neighbors.size)?'':'none';
      if(label.style.display!=='none'){
        label.setAttribute('x',0);
        label.setAttribute('y',0);
        const {width:w,height:h,y:ascent} = label.getBBox();
        const gap = labelOuterRadius(n) + 2/scale;
        const offsets = [[0,gap+h/2],[gap+w/2,0],[-gap-w/2,0],[0,-gap-h/2]];
        let best, lowest = Infinity;
        for (const [cx,cy] of offsets) {
          const x=n.x+cx-w/2, y=n.y+cy-h/2;
          const overlap=occupied.reduce((sum,b)=>sum+
            Math.max(0,Math.min(x+w,b.x+b.w)-Math.max(x,b.x)) *
            Math.max(0,Math.min(y+h,b.y+b.h)-Math.max(y,b.y)),0);
          if(overlap < lowest){best={x,y,w,h};lowest=overlap}
          if(!overlap)break;
        }
        occupied.push(best);
        label.setAttribute('x',best.x+w/2-n.x);
        label.setAttribute('y',best.y-ascent-n.y);
      }
    }
    for(const {el,source,target} of edges){
      const trunk=nodeRole(source.agent,settings)!=='leaf' && nodeRole(target.agent,settings)!=='leaf';
      const connected=highlightedIds ? highlightedIds.has(source.agent.id) && highlightedIds.has(target.agent.id) : hovered===source || hovered===target;
      el.classList.toggle('trunk',trunk);
      el.classList.toggle('faded',(highlightedIds!==null || !!hovered) && !connected);
      el.classList.toggle('nearby',connected);
      if(connected)edgeLayer.append(el);
    }
  };
  function paint(){
    for(const {el,source,target} of edges){
      const dx=target.x-source.x,dy=target.y-source.y,distance=Math.max(1,Math.hypot(dx,dy));
      el.setAttribute('x1',source.x+dx*(source.radius+3)/distance);el.setAttribute('y1',source.y+dy*(source.radius+3)/distance);
      el.setAttribute('x2',target.x-dx*(target.radius+3)/distance);el.setAttribute('y2',target.y-dy*(target.radius+3)/distance);
    }
    for(const {n,el,label} of views){const transform='translate('+n.x+' '+n.y+')';el.setAttribute('transform',transform);label.setAttribute('transform',transform);}
  }
  repaint=paint;
  function finish(){
      moving=false;
      updateLabels();
      if(fitPending && graph.nodes.length){
        const {x:left,y:top,width,height}=frame.getBBox();
        const right=left+width,bottom=top+height;
        const w=(right-left)/.85,h=(bottom-top)/.85;
        graph.viewBox=[(left+right-w)/2,(top+bottom-h)/2,w,h].join(' ');
        canvas.setAttribute('viewBox',graph.viewBox);zoom=1;pan={x:0,y:0};camera();fitPending=false;
      }
      save();
  }
  simulation=createSimulation(graph,settings).on('tick',paint).on('end',finish);
  const wake=()=>{moving=true;simulation.alpha(.35).restart()};
  settle=()=>{configure(simulation,graph,settings);wake()};
  reset.onclick=()=>{
    saved=null;fitPending=true;
    graph=graphLayout(graph.nodes.map(n=>n.agent),null,container.clientWidth,container.clientHeight,settings);zoom=1;pan={x:0,y:0};
    drawGraph(new Set(graph.nodes.map(n=>n.agent.id)));
  };
  const point=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(canvas.getScreenCTM().inverse());
  function hit(e){
    const p=point(e);
    const x=(p.x-pan.x)/zoom, y=(p.y-pan.y)/zoom, scale=canvas.getScreenCTM().a*zoom;
    return graph.nodes.find(n=>Math.hypot(x-n.x,y-n.y)<=n.radius) || graph.nodes.find(n=>{
      if(!n.agent.waiting)return false;
      const {size,offset}=questionBadgeGeometry(n.radius,scale);
      return Math.hypot(x-n.x-offset,y-n.y-offset)<=size;
    });
  }
  canvas.oncontextmenu=e=>{e.preventDefault();const n=hit(e);if(n){hideTip();nodeMenu.show(n.agent,e.clientX,e.clientY,n.agent.ref.id===protectedId || (!!protectedTitle && n.agent.name===protectedTitle))}else nodeMenu.close()};
  canvas.onpointerleave=()=>{hovered=null;hideTip();updateLabels();canvas.style.cursor='default'};
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();hideTip();fitPending=false;cancelAnimationFrame(fitAnimation);
    const p=point(e),next=Math.max(.35,Math.min(10,zoom*Math.exp(-Math.sign(e.deltaY)*.18)));
    pan={x:p.x-(p.x-pan.x)*next/zoom,y:p.y-(p.y-pan.y)*next/zoom};zoom=next;camera();if(!dragging)save();else drag.moved=true;
  },{passive:false});
  canvas.onpointerdown=e=>{
    if(e.button!==0 || drag)return;

    cancelAnimationFrame(fitAnimation);
    const node=hit(e);
    dragging=true;
    if(node){moving=true;node.fx=node.x;node.fy=node.y;simulation.alphaTarget(.3).restart()}
    drag={x:e.clientX,y:e.clientY,moved:false,id:e.pointerId,node,point:point(e),start:node?{x:node.x,y:node.y}:{...pan}};
    hovered=null;hideTip();updateLabels();canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
    if(!drag){
      const node=hit(e);
      if(hovered!==node){hovered=null;hideTip();updateLabels();views.find(v=>v.n===node)?.enter();}
      canvas.style.cursor=node?'pointer':'default';
      return;
    }
    if(drag.id!==e.pointerId)return;
    if(!drag.moved && Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4)return;
    drag.moved=true;fitPending=false;
    const p=point(e),dx=p.x-drag.point.x,dy=p.y-drag.point.y;
    if(drag.node){
      drag.node.fx=drag.start.x+dx/zoom;drag.node.fy=drag.start.y+dy/zoom;
    }else{pan={x:drag.start.x+dx,y:drag.start.y+dy};camera()}
  };
  canvas.onpointerup=e=>{if(drag?.id===e.pointerId && drag.node && !drag.moved)open(drag.node.agent.ref)};
  canvas.onlostpointercapture=()=>{
    if(drag?.node){drag.node.fx=null;drag.node.fy=null;simulation.alphaTarget(0)}
    if(drag?.moved)save();
    drag=null;dragging=false;
  };
  container.insertBefore(canvas,toolbar);camera();paint();

  if(mobile?.size && views.length)wake();
}


  const controller={
    configure(values){
      const next={...defaults,...legacy,...values};
      if (Object.keys(defaults).every(key=>settings[key]===next[key])) return;
      const forceChanged=Object.keys(forceDefaults).some(key=>settings[key]!==next[key]);
      settings=next;
      panel.sync(settings);
      if (graph) {
        const prior=graph;
        graph=graphLayout(prior.nodes.map(n=>n.agent),prior,container.clientWidth,container.clientHeight,settings);
        graph.viewBox=prior.viewBox;
        drawGraph();
        if(forceChanged && visible()) settle();
      }
    },
    highlight(ids){highlightedIds=ids===null ? null : new Set(ids);if(ids!==null)hideTip();updateLabels()},
    update(rows){
      if(!visible()){pendingRows=rows;return}
      pendingRows=null;
      if(!rows.length && !graph)return;
      const current=new Map(graph?.nodes.map(n=>[n.agent.id,n]) || []);
      rows=withUnread(rows);
      if(graph && current.size===rows.length && rows.every(a=>{
        const old=current.get(a.id)?.agent;
        return old && old.parent===a.parent && nodeRole(old,settings)===nodeRole(a,settings);
      })){
        for(const a of rows)current.get(a.id).agent=a;
        updateMetadata();
        return;
      }
      const latest=store.read() || saved;
      const exact=sameTopology(latest?.nodes,rows);
      const prior=graph || (latest && {viewBox:latest.viewBox,nodes:latest.nodes.map(n=>({...n,agent:n}))});
      if(!graph && latest){zoom=latest.zoom;pan=latest.pan;fitPending=false}
      const before=new Map(prior?.nodes.map(n=>[n.agent.id,n]) || []);
      const remaining=new Set(rows.map(a=>a.id));
      const removed=[...before.keys()].some(id=>!remaining.has(id));
      const mobile=new Set(removed ? remaining : []);
      for(const a of rows){
        const old=before.get(a.id);
        if(!old)mobile.add(a.id);
      }
      graph=graphLayout(rows,prior,container.clientWidth,container.clientHeight,settings);
      if(prior)graph.viewBox=prior.viewBox;
      drawGraph(exact ? null : mobile);
      if(exact)restore(latest);
      else save();
    },
    dispose(){if(moving && !dragging)save();store.dispose();guide.dispose();nodeMenu.dispose();document.removeEventListener('visibilitychange',onVisibility);pendingRows=null;simulation?.stop();cancelAnimationFrame(fitAnimation);resize?.disconnect();container.replaceChildren()}
  };
  let wasVisible=visible();
  function onVisibility(){
    visibility();
    const shown=visible();
    if(!shown && wasVisible){
      if(moving && !dragging)save();
      simulation?.alphaTarget(0).stop();moving=false;
      cancelAnimationFrame(fitAnimation);
    }
    if(shown && !wasVisible)restore(store.read());
    wasVisible=shown;
    if(shown && pendingRows)controller.update(pendingRows);
  }
  document.addEventListener('visibilitychange',onVisibility);
  resize=new ResizeObserver(()=>{
    onVisibility();guide.resize();
    if(visible())updateLabels();
  });
  resize.observe(container);
  container.append(style,toolbar);
  return controller;
}
