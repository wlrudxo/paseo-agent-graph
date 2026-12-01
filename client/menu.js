import {protectedId, protectedTitle, protectedMessage, moveLabel} from '../shared/profile.js';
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
      card.setAttribute('role','menu');card.setAttribute('aria-label','노드 메뉴');
      card.style.cssText='position:absolute;z-index:20;min-width:150px;max-width:360px;padding:6px;border:1px solid #c8d2dc;border-radius:7px;background:var(--graph-bg);color:var(--graph-ink);box-shadow:0 3px 14px #0002;font:12px sans-serif';
      const rect=container.getBoundingClientRect();card.style.left=Math.max(4,Math.min(x-rect.left,rect.width-170))+'px';card.style.top=Math.max(4,Math.min(y-rect.top,rect.height-160))+'px';container.append(card);
      function message(text){const el=document.createElement('div');el.textContent=text;el.style.cssText='padding:7px;line-height:1.6';card.append(el)}
      function button(text,action,disabled=false){const el=document.createElement('button');el.textContent=text;el.disabled=disabled;el.setAttribute('role','menuitem');el.style.cssText='display:block;width:100%;text-align:left;border:0;border-radius:4px;background:transparent;color:inherit;padding:7px;cursor:pointer';if(disabled)el.style.opacity='.4';el.onclick=action;card.append(el);return el}
      async function perform(mode,confirmedRunning){
        if(busy)return;busy=true;card.querySelectorAll('button').forEach(b=>b.disabled=true);
        try{const result=await archive({id:agent.ref.id,mode,confirmedRunning});removed(result.removed);busy=false;close()}
        catch(error){busy=false;card.replaceChildren();message(String(error.message || error));button('닫기',close)}
      }
      button('대화 열기',()=>{close();open(agent.ref)});
      button('ID 복사',async()=>{try{await navigator.clipboard.writeText(agent.ref.id);close()}catch{message('ID 복사에 실패했습니다.')}});
      button('보관',async()=>{
        if(busy)return;busy=true;
        try{
          const info=await archive({id:agent.ref.id,mode:'inspect'});busy=false;if(menu!==card)return;
          if(info.protected){message(protectedMessage);return}
          if(!info.children && !info.running){await perform('single',false);return}
          card.replaceChildren();
          if(info.children)message(`자식 ${info.children}개: 같은 작업공간은 함께 보관, 다른 작업공간은 연결만 끊김`);
          if(info.children)message('열린 자식 탭은 기본 보관에서 분리될 수 있습니다. 모두 보관은 하위 세션을 직접 보관합니다.');
          if(info.running)message('실행 중인 세션을 보관하면 중단됩니다.');
          if (info.children) {
            if (protectedTitle || protectedId) button(moveLabel, () => perform('move', info.running));
            button('모두 보관', () => perform('all', info.running));
          } else {
            button('보관', () => perform('single', true));
          }
          button('취소',close);
        }catch(error){busy=false;if(menu===card)message(String(error.message || error))}
      },protectedNode);
    },
    close,
    dispose(){busy=false;close();document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',key)},
  };
}
