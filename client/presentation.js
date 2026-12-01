import {ui, modelStyle, smartLabel, displayDefaults} from '../shared/profile.js';
export {modelStyle, smartLabel};
export function nodeRole(node, settings = node.settings || displayDefaults) {
  const title = node.agent.name || '';
  if (settings.prefix && title.startsWith(settings.prefix)) return 'featured';
  if ((settings.word && title.includes(settings.word)) ||
      [...node.neighbors].some(other => other.agent.parent === node.agent.id)) return 'branch';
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
  const nodes = withUnread(rows).map(agent => ({agent, neighbors: new Set()}));
  connectNodes(nodes);
  const groups = [
    ...['featured','branch','leaf'].map(id => [id, settings[id] || displayDefaults[id], 'role']),
    ['running', ui.running, 'status'], ['unread', ui.unread, 'status'], ['idle', ui.idle, 'status'], ['closed', ui.closed, 'status'],
  ].map(([id, label, kind]) => ({id, label, kind, ids: []}));
  for (const n of nodes) {
    groups.find(g => g.id === nodeRole(n, settings)).ids.push(n.agent.id);
    const status = n.agent.status.toLowerCase();
    groups.find(g => g.id === (status === 'running' ? 'running' : status === 'closed' ? 'closed' : 'idle')).ids.push(n.agent.id);
    if (n.agent.unread) groups.find(g => g.id === 'unread').ids.push(n.agent.id);
  }
  return groups;
}

// Both the count chips and the layout use these exact parent edges.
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
