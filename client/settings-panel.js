import {ui, displayDefaults} from '../shared/profile.js';

export const forceDefaults = {center:1, repulsionV2:.8, link:1, distance:100};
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
  const layout = section(ui.layout);
  for (const [key,name,min,max,step] of [['center',ui.center,0,4,.1],['repulsionV2',ui.repulsion,.1,4,.1],
    ['link',ui.link,.1,3,.1],['distance',ui.distance,30,240,5]]) {
    field(layout,key,name,'range',{min,max,step});
  }
  const roles = section(ui.roles);
  for (const [title, nameKey, ruleKey] of [
    [ui.top, 'featured', 'prefix'],
    [ui.delegating, 'branch', 'word'],
    [ui.task, 'leaf', null],
  ]) {
    const group = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = title;
    group.append(legend);
    roles.append(group);
    field(group, nameKey, ui.name, 'text', {maxLength:48});
    if (ruleKey) field(group, ruleKey, ui.titleRule, 'text', {maxLength:80});
  }
  const colors = section(ui.colors);
  field(colors,'colored',ui.colored,'checkbox');
  for (const [key,name] of [['claude','Claude'],['gpt','GPT/Codex'],['gemini','Gemini'],['other',ui.other]]) {
    field(colors,key,name,'color');
  }
  function button(title, click) {
    const el = document.createElement('button');
    el.textContent = title;
    el.onclick = click;
    controls.append(el);
    return el;
  }
  const reset = button(ui.relayout,()=>{});
  const refresh = button(ui.refresh,async () => {
    refresh.disabled = true;
    try { await actions.refresh(); message.textContent = ''; }
    catch { message.textContent = ui.refreshFailed; }
    finally { refresh.disabled = false; }
  });
  button(ui.defaults,()=>edit({...defaults}));
  const save = button(ui.save,async () => {
    save.disabled = true;
    try { message.textContent = await actions.save() ? ui.saved : ui.saveFailed; }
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
