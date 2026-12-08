// Storage events cross windows. The local event also reaches panels in the same app window.
const legacyKey = 'paseo-agent-graph-positions-v4';
export function viewStore(host, notify) {
  const key = host ? legacyKey + ':' + host : legacyKey;
  function read(keyName = key) {
    try {
      const value = JSON.parse(localStorage.getItem(keyName));
      const box = value?.viewBox?.split(' ').map(Number);
      if (box?.length === 4 && box.every(Number.isFinite) && box[2] > 0 && box[3] > 0 &&
          Number.isFinite(value.zoom) && value.zoom > 0 && Number.isFinite(value.pan?.x) &&
          Number.isFinite(value.pan?.y) && Array.isArray(value.nodes) &&
          value.nodes.every(n => Number.isFinite(n.x) && Number.isFinite(n.y))) return value;
    } catch {}
    return null;
  }
  function changed(event) {
    if (event.key === key) notify();
  }
  window.addEventListener('storage', changed);
  window.addEventListener(key, notify);
  return {
    read, initial() {
      const current = read();
      if (current || !host) return current;
      const old = read(legacyKey);
      return old?.nodes.length && old.nodes.every(n => n.id.startsWith('[' + JSON.stringify(host) + ',')) ? old : null;
    },
    write(value) {
      const data = JSON.stringify(value);
      if (localStorage.getItem(key) === data) return;
      localStorage.setItem(key, data);
      // Native storage events exclude the window that wrote the snapshot.
      window.dispatchEvent(new Event(key));
    },
    dispose() {
      window.removeEventListener('storage', changed);
      window.removeEventListener(key, notify);
    }
  };
}
export function sameTopology(nodes, rows) {
  if (!nodes || nodes.length !== rows.length) return false;
  const parents = new Map(nodes.map(n => [n.id,n.parent]));
  return rows.every(a => parents.has(a.id) && parents.get(a.id) === a.parent);
}

