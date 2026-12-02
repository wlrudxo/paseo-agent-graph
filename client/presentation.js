import {ui, modelStyle, smartLabel, displayDefaults} from '../shared/profile.js';
export {modelStyle, smartLabel};
export function nodeRole(agent, settings = displayDefaults) {
  if (agent.role === 'hub') return 'featured';
  if (agent.role === 'lead') return 'branch';
  if (agent.role) return 'leaf';

  const title = agent.name || '';
  if (settings.prefix && title === settings.prefix) return 'featured';
  if (settings.word && title.includes(settings.word)) return 'branch';
  return 'leaf';
}
export function nodeState(agent) {
  const status = agent.status.toLowerCase();
  return status === 'running' ? 'running' : agent.unread ? 'unread' : 'idle';
}

export function withUnread(rows) {
  const byId = new Map(rows.map(a => [a.id, a]));
  return rows.map(a => {
    const parent = byId.get(a.parent);
    const finished = a.status !== 'running' && a.reason === 'finished';
    const unread = a.parent ? finished && (!parent || Date.parse(parent.updated) <= Date.parse(a.updated)) : a.status !== 'running' && a.attention;
    return {...a, unread};
  });
}

export function classificationGroups(rows, settings = displayDefaults) {
  const groups = [
    ...['featured','branch','leaf'].map(id => [id, settings[id] || displayDefaults[id], 'role']),
    ['running', ui.running, 'status'], ['unread', ui.unread, 'status'], ['idle', ui.idle, 'status'], ['closed', ui.closed, 'status'],
  ].map(([id, label, kind]) => ({id, label, kind, ids: []}));
  for (const agent of withUnread(rows)) {
    groups.find(g => g.id === nodeRole(agent, settings)).ids.push(agent.id);
    const status = agent.status.toLowerCase();
    groups.find(g => g.id === (status === 'running' ? 'running' : status === 'closed' ? 'closed' : 'idle')).ids.push(agent.id);
    if (agent.unread) groups.find(g => g.id === 'unread').ids.push(agent.id);
  }
  return groups;
}

export function connectNodes(nodes) {
  const index = new Map(nodes.map(n => [n.agent.id, n]));
  const links = [];
  for (const n of nodes) n.neighbors.clear();
  for (const n of nodes) {
    const parent = index.get(n.agent.parent);
    if (!parent || parent === n) continue;
    parent.neighbors.add(n);
    n.neighbors.add(parent);
    links.push({source: parent, target: n});
  }
  return {index, links};
}
export function stateLabel(status) {
  return {running: ui.running, closed: ui.closed, permission: ui.permission, error: ui.error}[status.toLowerCase()] || ui.idle;
}
