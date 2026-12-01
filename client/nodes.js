import {ui, gradients, fills, displayDefaults} from '../shared/profile.js';
import { modelStyle, nodeRole, nodeState } from './presentation.js';
export { modelStyle, nodeRole, nodeState } from './presentation.js';
import { questionRed } from './colors';
let gradientSequence = 0;
const ns = 'http://www.w3.org/2000/svg';
function element(tag, attrs = {}) {
  const el = document.createElementNS(ns, tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, String(value));
  return el;
}
export function addNodeGradients(canvas) {
  const prefix = 'agent-graph-' + ++gradientSequence;
  const defs = element('defs');
  for (const [kind, colors] of gradients) {
    const gradient = element('linearGradient', { id: prefix + '-' + kind, x1: '8%', y1: '8%', x2: '92%', y2: '92%' });
    colors.forEach((color, i) => gradient.append(element('stop', { offset: [10, 52, 92][i] + '%', 'stop-color': color })));
    defs.append(gradient);
  }
  canvas.append(defs);
  return prefix;
}
function polygon(inner, outer, teeth) {
  return Array.from({ length: teeth * 2 }, (_, i) => {
    const angle = i * Math.PI / teeth - Math.PI / 2, r = i % 2 ? inner : outer;
    return (i ? 'L' : 'M') + Math.cos(angle) * r + ',' + Math.sin(angle) * r;
  }).join(' ') + 'Z';
}
export function questionBadgeGeometry(radius, scale) {
  const size = Math.max(9 / scale, radius * .74);
  return {size, offset: -(radius + size * .8) / Math.SQRT2};
}

export function renderNode(glyph, node, gradientPrefix, light = true) {
  const { company, tier } = modelStyle(node.agent.model, node.agent.provider), role = nodeRole(node), state = nodeState(node.agent), r = node.radius;
  const signature = [company, node.agent.provider, node.agent.model, tier, role, state, node.agent.waiting, r.toFixed(2), light ? 'L' : 'D'].join(':');
  if (glyph.getAttribute('data-style') === signature) return;
  glyph.setAttribute('data-style', signature);
  glyph.replaceChildren();
  const settings = node.settings || displayDefaults;
  const provider = [company, node.agent.provider, node.agent.model].join(' ').toLowerCase();
  const key = ['claude','gpt','gemini'].includes(company) ? company : /claude|anthropic/.test(provider) ? 'claude' : /codex|openai|gpt/.test(provider) ? 'gpt'
    : /gemini|google/.test(provider) ? 'gemini' : 'other';
  const base = settings[key];
  const [main, tint] = !settings.colored
    ? (light ? ['#77828A','#D9DEE3'] : ['#99A7B6','#536272'])
    : displayDefaults.colored && base === displayDefaults[key]
      ? fills(key, gradientPrefix, light)
      : [base, 'color-mix(in srgb, ' + base + (light ? ' 32%, white)' : ' 40%, #121820)')];
  glyph.append(element('circle', { class: 'halo', r: r + (role === 'featured' ? 8 : role === 'branch' ? 5.8 : 3.8), fill: 'var(--graph-bg)' }));
  glyph.append(element('circle', { class: 'hover-aura', r: r + (role === 'featured' ? 11.2 : role === 'branch' ? 8.8 : 5.8) }));
  glyph.append(element('circle', { class: 'hover-ring', r: r + (role === 'featured' ? 7.8 : role === 'branch' ? 5.8 : 3) }));
  const body = element('g', { class: 'node-body', opacity: 1 });
  glyph.append(body);
  if (role === 'featured') body.append(element('path', { class: 'role-outline', d: polygon(r + 1.8, r + 5.8, 12), fill: tint, stroke: main, 'stroke-width': 1.45, 'stroke-linejoin': 'round' }));
  if (role === 'branch') body.append(element('circle', { class: 'role-outline', r: r + 3.4, fill: 'none', stroke: main, 'stroke-width': 1.5, opacity: light ? .82 : .88 }));
  body.append(element('circle', { class: 'disc', r, fill: tier === 'light' ? (light ? '#FFFFFF' : '#161B22') : tier === 'standard' ? tint : main,
    stroke: main, 'stroke-width': tier === 'light' ? 1.75 : tier === 'standard' ? 1.95 : 1.15 }));
  if ((tier === 'high' || tier === 'flagship') && r >= 7) {
    body.append(element('circle', { r: r - 1.1, fill: 'none', stroke: '#FFFFFF', 'stroke-width': .75, opacity: .22 }));
  }
  if (tier === 'flagship') body.append(element('path', { class: 'tier-star', d: polygon(Math.max(1.25, r * .18), Math.max(3.1, r * .47), 4), fill: '#FFFFFF', opacity: 1 }));
  if (state === 'running') glyph.append(element('circle', { class: 'orbit', r: r + (role === 'featured' ? 8.4 : role === 'branch' ? 6.4 : 3.6), pathLength: 100 }));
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
    const distance = role === 'featured' ? r + 5 : role === 'branch' ? r + 3.4 : r + .65, angle = -42 * Math.PI / 180;
    glyph.append(element('circle', { class: 'unread-dot', cx: Math.cos(angle) * distance, cy: Math.sin(angle) * distance,
      r: role === 'featured' ? 4.1 : role === 'branch' ? 3.6 : 3.1, fill: light ? '#22C55E' : '#34D399', stroke: 'var(--graph-bg)', 'stroke-width': 1.6 }));
  }
}

// Reserve the largest decoration, so status/hover changes do not move labels.
export function labelOuterRadius(node) {
  const role = nodeRole(node);
  return node.radius + (role === 'featured' ? 10.2 : role === 'branch' ? 8.4 : 5.6);
}
