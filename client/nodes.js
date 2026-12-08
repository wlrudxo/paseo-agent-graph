import {ui, displayDefaults} from '../shared/profile.js';
import { modelStyle, nodeRole, nodeState } from './presentation.js';
export { modelStyle, nodeRole, nodeState } from './presentation.js';
import { questionRed } from './colors';
const ns = 'http://www.w3.org/2000/svg';
function element(tag, attrs = {}) {
  const el = document.createElementNS(ns, tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, String(value));
  return el;
}
export function questionBadgeGeometry(radius, scale) {
  const size = Math.max(9 / scale, radius * .74);
  return {size, offset: -(radius + size * .8) / Math.SQRT2};
}

export function positionUnreadDot(dot, node, scale) {
  // Radius of the blue fill in screen pixels; the white stroke extends 1px outside it.
  const radiusPx = Math.min(8, Math.max(5, node.radius * scale * .35));
  const distance = node.radius + 1;
  const angle = -42 * Math.PI / 180;
  let x = Math.cos(angle) * distance;
  if (node.agent.waiting) {
    const {size, offset} = questionBadgeGeometry(node.radius, scale);
    const questionRight = offset + size * 1.08; // includes half the question outline
    x = Math.max(x, questionRight + (radiusPx + 2) / scale);
  }
  dot.setAttribute('cx', x);
  dot.setAttribute('cy', Math.sin(angle) * distance);
  dot.setAttribute('r', radiusPx / scale);
}

export function renderNode(glyph, node, light = true) {
  const { company, tier } = modelStyle(node.agent.model, node.agent.provider), role = nodeRole(node.agent, node.settings), state = nodeState(node.agent), r = node.radius;
  const signature = [company, node.agent.provider, node.agent.model, tier, role, state, node.agent.waiting, r.toFixed(2), light ? 'L' : 'D'].join(':');
  if (glyph.getAttribute('data-style') === signature) return;
  glyph.setAttribute('data-style', signature);
  glyph.replaceChildren();
  const settings = node.settings || displayDefaults;
  const provider = [company, node.agent.provider, node.agent.model].join(' ').toLowerCase();
  const key = ['claude','gpt','gemini'].includes(company) ? company : /claude|anthropic/.test(provider) ? 'claude' : /codex|openai|gpt/.test(provider) ? 'gpt'
    : /gemini|google/.test(provider) ? 'gemini' : 'other';
  const base = settings[key];
  const main = settings.colored ? base : light ? '#77828A' : '#99A7B6';
  glyph.append(element('circle', {class:'halo', r:r + 2.5, fill:'var(--graph-bg)'}));
  glyph.append(element('circle', {class:'hover-aura', r:r + 5}));
  const attrs = {class:'disc', stroke:main, 'stroke-width':1.35, fill:main,
    'fill-opacity':tier === 'flagship' ? 1 : tier === 'light' ? 0 : .38};
  if (role === 'featured') {
    const points = Array.from({length:6}, (_, i) => {
      const angle = i * Math.PI / 3;
      return [r * Math.cos(angle), r * Math.sin(angle)].join(',');
    });
    glyph.append(element('polygon', {...attrs, points:points.join(' ')}));
  } else {
    glyph.append(element('circle', {...attrs, r}));
    if (role === 'branch') glyph.append(element('circle', {r:r+2.4, fill:'none', stroke:main, 'stroke-width':1}));
  }
  if (state === 'running') glyph.append(element('circle', {class:'orbit', stroke:light ? '#268ae0' : '#5caaf6', r:r + 4, pathLength:100}));
  if (node.agent.waiting) {
    const badge = element('g', {class:'question-badge'});
    badge.append(element('circle', {r:10, fill:questionRed, stroke:'var(--graph-bg)', 'stroke-width':1.6}));
    badge.append(element('path', {d:'M0,-5.3 V.9 M0,5 v.2', fill:'none', stroke:'white', 'stroke-width':2.65, 'stroke-linecap':'round'}));
    const title = element('title');
    title.textContent = ui.waiting;
    badge.append(title);
    glyph.append(badge);
  }
  if (state === 'unread') {
    glyph.append(element('circle', {class:'unread-dot', fill:'#3589E8', stroke:'#fff',
      'stroke-width':2, 'vector-effect':'non-scaling-stroke', 'paint-order':'stroke fill'}));
  }
}

// Reserve the largest decoration, so status/hover changes do not move labels.
export function labelOuterRadius(node) {
  return node.radius + 5;
}
