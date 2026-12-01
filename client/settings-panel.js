import {displayDefaults} from '../shared/profile.js';

export const forceDefaults = {center:1, repulsion:1, link:1, distance:100};
export const defaults = {...displayDefaults, ...forceDefaults};

export function settingsPanel(controls, edit, actions) {
  const inputs = new Map();
  function section(title) {
    const group = document.createElement('details');
    const heading = document.createElement('summary');
    heading.textContent = title;
    group.append(heading);
    controls.append(group);
    return group;
  }
  function field(group, key, name, type, props = {}) {
    const label = document.createElement('label');
    const caption = document.createElement('span');
    caption.textContent = name;
    const input = document.createElement('input');
    Object.assign(input, {type}, props);
    input.setAttribute('aria-label', name);
    input.oninput = () => edit({[key]: type === 'checkbox' ? input.checked :
      type === 'range' ? Number(input.value) : input.value});
    inputs.set(key, {input, caption, name});
    label.append(caption, input);
    group.append(label);
  }
  const layout = section('배치');
  for (const [key,name,min,max,step] of [['center','중심 인력',0,4,.1],['repulsion','반발력',.1,4,.1],
    ['link','링크 힘',.1,3,.1],['distance','링크 거리',30,240,5]]) {
    field(layout,key,name,'range',{min,max,step});
  }
  const roles = section('역할');
  for (const [key,name] of [['featured','중심 이름'],['prefix','제목 시작'],['branch','중간 이름'],
    ['word','제목에 포함'],['leaf','말단 이름']]) {
    field(roles,key,name,'text',{maxLength:key === 'prefix' || key === 'word' ? 80 : 48});
  }
  const colors = section('모델 색');
  field(colors,'colored','공급자별 색 사용','checkbox');
  for (const [key,name] of [['claude','Claude'],['gpt','GPT/Codex'],['gemini','Gemini'],['other','기타']]) {
    field(colors,key,name,'color');
  }
  function button(title, click) {
    const el = document.createElement('button');
    el.textContent = title;
    el.onclick = click;
    controls.append(el);
    return el;
  }
  const reset = button('배치 다시',()=>{});
  const refresh = button('새로고침',async () => {
    refresh.disabled = true;
    try { await actions.refresh(); message.textContent = ''; }
    catch { message.textContent = '새로고침 실패'; }
    finally { refresh.disabled = false; }
  });
  button('기본값으로',()=>edit({...defaults}));
  const save = button('저장',async () => {
    save.disabled = true;
    try { message.textContent = await actions.save() ? '저장됨' : '저장 실패 · 다시 확인해 줘'; }
    finally { save.disabled = false; }
  });
  const message = document.createElement('div');
  message.setAttribute('role','status');
  controls.append(message);
  return {reset, sync(values) {
    message.textContent = '';
    for (const [key,{input,caption,name}] of inputs) {
      if (input.type === 'checkbox') input.checked = values[key];
      else if (input.value !== String(values[key])) input.value = values[key];
      if (input.type === 'range') caption.textContent = name + ' ' + values[key];
      if (input.type === 'color') input.disabled = !values.colored;
    }
  }};
}
