import type {getPaseoClient} from '@getpaseo/plugin/client';

export type PaseoApi = ReturnType<typeof getPaseoClient>;
export type PaseoAgent = Awaited<ReturnType<PaseoApi['agents']['list']>>['entries'][number]['agent'];

// SDK 0.16.2 client/refs.js keys use JSON.stringify([hostId, id]).
export type AgentMetadata = { title: string | null; parent: string | undefined; removed?: boolean };
export function agentMetadata(agent: Pick<PaseoAgent, 'title' | 'labels'>, hostId: string): AgentMetadata {
  const parentId = agent.labels?.["paseo.parent-agent-id"]?.trim();
  const parentHost = agent.labels?.["paseo.parent-server-id"]?.trim() || hostId;
  return { title: agent.title, parent: parentId ? JSON.stringify([parentHost, parentId]) : undefined };
}
export function applyMetadata<T extends {ref: {id: string}; name: string; parent?: string}>(row: T, metadata: ReadonlyMap<string, AgentMetadata>): T {
  const latest = metadata.get(row.ref.id);
  return latest ? {...row, name: latest.title || row.ref.id, parent: latest.parent} : row;
}

// Closed agents can retain stale app-directory snapshots; use the owned live list.
export function watchMetadata(api: PaseoApi, hostId: string, publish: (id: string, metadata: AgentMetadata) => void, options: { visible?: () => boolean; refreshMs?: number } = {}) {
  let stopped = false;
  const knownIds = new Set<string>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let release: (() => void) | undefined;
  let unsubscribe: (() => void) | undefined;
  function stop() {
    stopped = true;
    clearTimeout(timer);
    unsubscribe?.(); unsubscribe = undefined;
    release?.(); release = undefined;
  }
  const receive = (entries: {agent: PaseoAgent}[]) => {
    if (!stopped) for (const entry of entries) {
      knownIds.add(entry.agent.id);
      publish(entry.agent.id, agentMetadata(entry.agent, hostId));
    }
  };
  // Metadata-only changes on closed agents are not always emitted by daemon 0.16.2.
  async function refresh() {
    try {
      if (!stopped && (options.visible?.() ?? true)) {
        let cursor: string | undefined;
        const present = new Set<string>();
        do {
          const page = await api.agents.list({filter:{includeArchived:false},page:{limit:100,...(cursor ? {cursor} : {})}});
          for (const entry of page.entries) present.add(entry.agent.id);
          receive(page.entries); cursor = page.pageInfo.nextCursor ?? undefined;
        } while (cursor && !stopped);
        // Reconcile only after all pages succeed: a partial page is not a removal.
        if (!stopped) for (const id of knownIds) if (!present.has(id)) {
          knownIds.delete(id);
          publish(id, {title:null, parent:undefined, removed:true});
        }
      }
    } catch (error) {
      if (!stopped) console.warn('agent-graph metadata refresh', error);
    } finally {
      if (!stopped) timer = setTimeout(refresh, options.refreshMs ?? 5000);
    }
  }
  async function start() {
    const first = await api.agents.list({filter:{includeArchived:false},page:{limit:100},subscribe:{}});
    release = () => { void first.subscription.release(); };
    if (stopped) { stop(); return; }
    receive(first.entries);
    unsubscribe = first.subscription.subscribe({
      snapshot: snapshot => receive(snapshot.entries),
      update: message => {
        if (!stopped && message.type === 'agent_update' && message.payload.kind === 'upsert') {
          receive([{agent:message.payload.agent}]);
        }
      },
      error: error => console.warn('agent-graph metadata subscription', error),
    });
    let cursor = first.pageInfo.nextCursor;
    while (cursor && !stopped) {
      const page = await api.agents.list({filter:{includeArchived:false},page:{limit:100,cursor}});
      receive(page.entries); cursor = page.pageInfo.nextCursor;
    }
    if (!stopped) timer = setTimeout(refresh, options.refreshMs ?? 5000);
  }
  void start().catch(error => {
    if (!stopped) console.warn('agent-graph metadata', error);
    stop();
  });
  return stop;
}
