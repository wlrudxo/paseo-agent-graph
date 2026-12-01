import {ui, protectedId, protectedTitle, protectedMessage, moveLabel} from '../shared/profile.js';
export function createNodeMenu(container, open, archive, removed) {
  let menu = null, busy = false;
  const close = () => { menu?.remove(); menu=null; };
  const outside = event => { if(menu && !menu.contains(event.target)) close(); };
  const key = event => { if(menu && event.key==='Escape'){event.preventDefault();close()} };
  document.addEventListener('pointerdown',outside);
  document.addEventListener('keydown',key);
  return {
    async show(agent,x,y,protectedNode) {
      close(); if(busy)return;
      menu=document.createElement('div'); const card=menu;
      card.setAttribute('role','menu');card.setAttribute('aria-label',ui.nodeMenu);
      card.style.cssText='position:absolute;z-index:20;min-width:150px;max-width:360px;padding:6px;border:1px solid #c8d2dc;border-radius:7px;background:var(--graph-bg);color:var(--graph-ink);box-shadow:0 3px 14px #0002;font:12px sans-serif';
      const rect=container.getBoundingClientRect();card.style.left=Math.max(4,Math.min(x-rect.left,rect.width-170))+'px';card.style.top=Math.max(4,Math.min(y-rect.top,rect.height-160))+'px';container.append(card);
      function message(text){const el=document.createElement('div');el.textContent=text;el.style.cssText='padding:7px;line-height:1.6';card.append(el)}
      function button(text,action,disabled=false){const el=document.createElement('button');el.textContent=text;el.disabled=disabled;el.setAttribute('role','menuitem');el.style.cssText='display:block;width:100%;text-align:left;border:0;border-radius:4px;background:transparent;color:inherit;padding:7px;cursor:pointer';if(disabled)el.style.opacity='.4';el.onclick=action;card.append(el);return el}
      async function perform(mode,confirmedRunning){
        if(busy)return;busy=true;card.querySelectorAll('button').forEach(b=>b.disabled=true);
        try{const result=await archive({id:agent.ref.id,mode,confirmedRunning});removed(result.removed);busy=false;close()}
        catch(error){busy=false;card.replaceChildren();message(String(error.message || error));button(ui.close,close)}
      }
      button(ui.open,()=>{close();open(agent.ref)});
      button(ui.copyId,async()=>{try{await navigator.clipboard.writeText(agent.ref.id);close()}catch{message(ui.copyFailed)}});
      button(ui.archive,async()=>{
        if(busy)return;busy=true;
        try{
          const info=await archive({id:agent.ref.id,mode:'inspect'});busy=false;if(menu!==card)return;
          if(info.protected){message(protectedMessage);return}
          if(!info.children && !info.running){await perform('single',false);return}
          card.replaceChildren();
          if(info.children)message(ui.children(info.children));
          if(info.children)message(ui.childTabs);
          if(info.running)message(ui.stopRunning);
          if (info.children) {
            if (protectedTitle || protectedId) button(moveLabel, () => perform('move', info.running));
            button(ui.archiveAll, () => perform('all', info.running));
          } else {
            button(ui.archive, () => perform('single', true));
          }
          button(ui.cancel,close);
        }catch(error){busy=false;if(menu===card)message(String(error.message || error))}
      },protectedNode);
    },
    close,
    dispose(){busy=false;close();document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',key)},
  };
}
